const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs/promises')

// 独立数据目录，避免与其它 Electron 程序抢占同一个缓存锁
app.setName('StoryCanvas')
app.setPath('userData', path.join(app.getPath('appData'), 'StoryCanvas'))

let win = null

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#ffffff',
    title: 'Story Canvas',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL
  if (devUrl) {
    win.loadURL(devUrl)
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('project:open', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '打开项目',
    filters: [{ name: 'Story Canvas 项目', extensions: ['json'] }],
    properties: ['openFile']
  })
  if (result.canceled || result.filePaths.length === 0) return null
  const filePath = result.filePaths[0]
  const raw = await fs.readFile(filePath, 'utf-8')
  // 用记事本改过的项目文件可能带 BOM，去掉再解析
  return { filePath, data: JSON.parse(raw.replace(/^\uFEFF/, '')) }
})

ipcMain.handle('project:save', async (_event, { filePath, data }) => {
  let target = filePath
  if (!target) {
    const result = await dialog.showSaveDialog(win, {
      title: '保存项目',
      defaultPath: `${data.name || 'story-project'}.json`,
      filters: [{ name: 'Story Canvas 项目', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return null
    target = result.filePath
  }
  await fs.writeFile(target, JSON.stringify(data, null, 2), 'utf-8')
  return { filePath: target }
})

ipcMain.handle('file:saveText', async (_event, { defaultPath, content }) => {
  const result = await dialog.showSaveDialog(win, {
    title: '导出',
    defaultPath,
    filters: [
      { name: 'Markdown', extensions: ['md'] },
      { name: '纯文本', extensions: ['txt'] }
    ]
  })
  if (result.canceled || !result.filePath) return null
  await fs.writeFile(result.filePath, content, 'utf-8')
  return { filePath: result.filePath }
})

ipcMain.handle('file:saveBuffer', async (_event, { defaultPath, base64 }) => {
  const result = await dialog.showSaveDialog(win, {
    title: '导出 Word',
    defaultPath,
    filters: [{ name: 'Word 文档', extensions: ['docx'] }]
  })
  if (result.canceled || !result.filePath) return null
  await fs.writeFile(result.filePath, Buffer.from(String(base64 || ''), 'base64'))
  return { filePath: result.filePath }
})

// 正在进行的流式请求，按请求 id 存 AbortController，方便用户中途喊停
const streamJobs = new Map()

function buildRequest({ baseUrl, apiKey, model, messages, stream }) {
  const url = `${String(baseUrl).replace(/\/+$/, '')}/chat/completions`
  return {
    url,
    init: {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
      },
      body: JSON.stringify({ model, messages, temperature: 0.85, ...(stream ? { stream: true } : {}) })
    }
  }
}

// 接口报错转成人话：中转站返回的中文提示直接透传，其它服务商保留原文
function httpErrorText(status, text) {
  let message = ''
  try {
    const data = JSON.parse(text)
    if (data && data.error && typeof data.error.message === 'string') message = data.error.message
    else if (data && typeof data.message === 'string') message = data.message
  } catch (_e) {
    message = ''
  }
  const fallback = {
    401: '激活码或 API Key 不正确，请检查设置',
    402: '额度已用完，请联系作者充值',
    403: '激活码已停用或过期，请联系作者',
    404: '接口地址不对，检查是否填到了 /v1 这一级',
    429: '请求太频繁或余额不足，稍后再试'
  }[status]
  return `接口返回 ${status}：${message || fallback || String(text || '').slice(0, 300)}`
}

// 中转站会在响应头里回剩余额度，取出来给设置页显示
function readRemaining(res) {
  const raw = res.headers.get('x-quota-remaining')
  if (raw === null) return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

ipcMain.handle('ai:stream', async (event, { id, baseUrl, apiKey, model, messages }) => {
  if (!baseUrl || !model) return { ok: false, error: '还没有配置接口地址和模型' }
  const controller = new AbortController()
  if (id) streamJobs.set(id, controller)
  let timer = null
  try {
    const { url, init } = buildRequest({ baseUrl, apiKey, model, messages, stream: true })
    timer = setTimeout(() => controller.abort(), 300000)
    const res = await fetch(url, { ...init, signal: controller.signal })
    if (!res.ok) {
      const text = await res.text()
      return { ok: false, error: httpErrorText(res.status, text) }
    }
    const contentType = String(res.headers.get('content-type') || '')
    const remaining = readRemaining(res)
    // 有些网关不认 stream:true，直接回一整个 JSON，这里兼容一下
    if (contentType.includes('application/json')) {
      const text = await res.text()
      const data = JSON.parse(text)
      const content = data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : ''
      if (!content) return { ok: false, error: '接口没有返回内容' }
      if (id) event.sender.send('ai:chunk', { id, delta: content })
      return { ok: true, text: content, remaining }
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let full = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const raw of lines) {
        const line = raw.trim()
        if (!line.startsWith('data:')) continue
        const payload = line.slice(5).trim()
        if (!payload || payload === '[DONE]') continue
        try {
          const json = JSON.parse(payload)
          const choice = json.choices && json.choices[0]
          const delta = (choice && (choice.delta || choice.message) && (choice.delta || choice.message).content) || ''
          if (delta) {
            full += delta
            if (id) event.sender.send('ai:chunk', { id, delta })
          }
        } catch (_e) {
          // 单个分片解析失败不算致命，跳过
        }
      }
    }
    if (!full) return { ok: false, error: '接口没有返回内容' }
    return { ok: true, text: full, remaining }
  } catch (err) {
    const aborted = controller.signal.aborted
    return { ok: false, error: aborted ? '已停止生成' : String(err && err.message ? err.message : err) }
  } finally {
    if (timer) clearTimeout(timer)
    if (id) streamJobs.delete(id)
  }
})

ipcMain.handle('ai:abort', async (_event, { id }) => {
  const controller = streamJobs.get(id)
  if (!controller) return false
  controller.abort()
  streamJobs.delete(id)
  return true
})

ipcMain.handle('ai:generate', async (_event, { baseUrl, apiKey, model, messages }) => {
  if (!baseUrl || !model) return { ok: false, error: '还没有配置接口地址和模型' }
  const url = `${String(baseUrl).replace(/\/+$/, '')}/chat/completions`
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
      },
      body: JSON.stringify({ model, messages, temperature: 0.85 }),
      signal: AbortSignal.timeout(120000)
    })
    const text = await res.text()
    if (!res.ok) {
      return { ok: false, error: httpErrorText(res.status, text) }
    }
    const remaining = readRemaining(res)
    const data = JSON.parse(text)
    const content = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : ''
    if (!content) return { ok: false, error: '接口没有返回内容' }
    return { ok: true, text: content, remaining }
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) }
  }
})
