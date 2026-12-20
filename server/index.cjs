// Story Canvas 中转服务：OpenAI 兼容接口 + 激活码 + token 额度
// 零依赖，Node 18 以上直接跑：node server/index.cjs
// 客户端把「接口地址」填成 http://你的域名/v1，「API Key」填激活码即可，协议不用改。
const http = require('http')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { Store } = require('./store.cjs')

const ROOT = __dirname
const VERSION = '1.0.0'

/* ------------------------------ 配置 ------------------------------ */

function loadConfig() {
  const configFile = process.env.CONFIG_FILE
    ? path.resolve(process.env.CONFIG_FILE)
    : path.join(ROOT, 'config.json')

  let fileConfig = {}
  try {
    // 记事本另存的 JSON 可能带 BOM，先去掉再解析
    const raw = fs.readFileSync(configFile, 'utf-8').replace(/^\uFEFF/, '')
    fileConfig = JSON.parse(raw)
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[config] ${configFile} 解析失败：${err.message}`)
  }

  let upstreams = Array.isArray(fileConfig.upstreams) ? fileConfig.upstreams : []
  // 部署在容器里时，可以直接用环境变量塞上游配置，避免往镜像里写密钥文件
  if (process.env.UPSTREAMS_JSON) {
    try {
      const parsed = JSON.parse(process.env.UPSTREAMS_JSON)
      if (Array.isArray(parsed)) upstreams = parsed
    } catch (err) {
      console.warn(`[config] UPSTREAMS_JSON 解析失败：${err.message}`)
    }
  }

  return {
    port: Number(process.env.PORT || fileConfig.port || 8787),
    host: process.env.HOST || fileConfig.host || '0.0.0.0',
    adminToken: process.env.ADMIN_TOKEN || fileConfig.adminToken || '',
    dataFile: path.resolve(ROOT, process.env.DATA_FILE || fileConfig.dataFile || 'data/codes.json'),
    defaultModel: process.env.DEFAULT_MODEL || fileConfig.defaultModel || '',
    rateLimitPerMinute: Number(process.env.RATE_LIMIT || fileConfig.rateLimitPerMinute || 30),
    timeoutMs: Number(process.env.UPSTREAM_TIMEOUT_MS || fileConfig.timeoutMs || 180000),
    streamUsage: fileConfig.streamUsage !== false,
    upstreams: upstreams
      .filter((u) => u && u.baseUrl && u.apiKey)
      .map((u) => ({
        id: String(u.id || u.baseUrl),
        name: String(u.name || u.id || '上游'),
        baseUrl: String(u.baseUrl).replace(/\/+$/, ''),
        apiKey: String(u.apiKey),
        models: Array.isArray(u.models) ? u.models.map(String) : []
      }))
  }
}

const config = loadConfig()
const store = new Store(config.dataFile)

if (!config.adminToken) {
  config.adminToken = crypto.randomBytes(12).toString('base64url')
  console.warn('[config] 没有配置 adminToken，本次随机生成（重启会变）：')
  console.warn(`         管理令牌：${config.adminToken}`)
}

if (!config.upstreams.length) {
  console.warn('[config] 没有可用的上游服务商，请在 server/config.json 里填 upstreams（见 config.example.json）')
}

/* ------------------------------ 小工具 ------------------------------ */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-admin-token',
  'Access-Control-Expose-Headers': 'X-Quota-Remaining'
}

function sendJSON(res, status, payload, extra) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...CORS,
    ...(extra || {})
  })
  res.end(body)
}

// 错误体保持 OpenAI 的 {error:{message}} 结构，客户端原样就能显示
function sendError(res, status, message, extra) {
  sendJSON(
    res,
    status,
    { error: { message, type: status === 401 ? 'invalid_request_error' : 'relay_error', code: status } },
    extra
  )
}

function readBody(req, limit = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
    req.on('error', reject)
  })
}

function readCode(req) {
  const header = String(req.headers.authorization || '')
  const matched = /^Bearer\s+(.+)$/i.exec(header)
  return matched ? matched[1].trim() : ''
}

// 中文里 1 token 大约 1.5~1.8 个字，这里保守取 1.6
function estimateTokens(text) {
  return Math.ceil(String(text || '').length / 1.6)
}

function messagesText(messages) {
  if (!Array.isArray(messages)) return ''
  return messages
    .map((item) => {
      const content = item && item.content
      if (typeof content === 'string') return content
      if (Array.isArray(content)) {
        return content.map((part) => (part && typeof part.text === 'string' ? part.text : '')).join('')
      }
      return ''
    })
    .join('\n')
}

function pickUpstream(model) {
  const list = config.upstreams
  if (!list.length) return null
  const exact = list.find((u) => u.models.includes(model))
  if (exact) return exact
  return list.find((u) => u.models.length === 0) || list[0]
}

// 每个激活码每分钟最多 N 次，防止有人拿一个码跑脚本
const hits = new Map()
function tooFast(code) {
  const limit = config.rateLimitPerMinute
  if (!limit || limit <= 0) return false
  const now = Date.now()
  const list = (hits.get(code) || []).filter((t) => now - t < 60000)
  list.push(now)
  hits.set(code, list)
  return list.length > limit
}
const pruneTimer = setInterval(() => {
  const now = Date.now()
  for (const [code, list] of hits) {
    const kept = list.filter((t) => now - t < 60000)
    if (kept.length) hits.set(code, kept)
    else hits.delete(code)
  }
}, 60000)
if (pruneTimer.unref) pruneTimer.unref()

function isAdmin(req, url) {
  const given = String(req.headers['x-admin-token'] || url.searchParams.get('token') || '')
  if (!given) return false
  const a = Buffer.from(given)
  const b = Buffer.from(config.adminToken)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

function quotaHeaders(rec) {
  return { 'X-Quota-Remaining': String(store.remaining(rec)) }
}

/* ------------------------------ 中转核心 ------------------------------ */

async function handleChat(req, res) {
  let rawBody = ''
  try {
    rawBody = await readBody(req)
  } catch (err) {
    return sendError(res, 413, err.message || '请求体读取失败')
  }

  const code = readCode(req)
  if (!code) {
    return sendError(res, 401, '缺少激活码：请在 AI 设置里把激活码填到 API Key 一栏')
  }
  const rec = store.get(code)
  if (!rec) return sendError(res, 401, '激活码无效，请检查是否复制完整')

  const state = store.statusOf(rec)
  if (state === 'disabled') return sendError(res, 403, '激活码已被停用，请联系作者')
  if (state === 'expired') return sendError(res, 403, '激活码已过期，请联系作者续期')
  if (state === 'empty') return sendError(res, 402, '额度已用完，请联系作者充值')
  if (tooFast(rec.code)) return sendError(res, 429, '请求太频繁了，歇一分钟再试')

  let body
  try {
    body = JSON.parse(rawBody)
  } catch (_err) {
    return sendError(res, 400, '请求体不是合法 JSON')
  }
  if (!body || !Array.isArray(body.messages) || !body.messages.length) {
    return sendError(res, 400, '请求体缺少 messages')
  }

  const promptTokens = estimateTokens(messagesText(body.messages))
  // 连「输入都塞不下」的请求直接挡掉，避免只花 1 点额度就白嫖一次超长生成
  if (promptTokens + 200 > store.remaining(rec)) {
    return sendError(res, 402, '剩余额度不足以完成这次请求，请联系作者充值')
  }

  const upstream = pickUpstream(body.model)
  if (!upstream) {
    return sendError(res, 503, '服务端还没有配置上游模型，请联系作者')
  }

  const isStream = body.stream === true
  const payload = { ...body, model: body.model || config.defaultModel || (upstream.models[0] || '') }
  delete payload.stream_options
  if (isStream && config.streamUsage) payload.stream_options = { include_usage: true }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.timeoutMs)
  res.on('close', () => {
    if (!res.writableEnded) controller.abort()
  })

  const callUpstream = () =>
    fetch(`${upstream.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${upstream.apiKey}`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    })

  let upstreamRes = null
  // 流式过程中被打断时也要按已产出的内容记账，防止靠反复断流白嫖
  let streamOutput = ''
  let streamUsage = 0
  let streamStarted = false
  let charged = false
  try {
    upstreamRes = await callUpstream()
    if (!upstreamRes.ok && payload.stream_options) {
      const text = await upstreamRes.text()
      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        // 有些网关不认 stream_options，去掉再试一次
        delete payload.stream_options
        upstreamRes = await callUpstream()
        if (!upstreamRes.ok) {
          const retryText = await upstreamRes.text()
          return sendError(res, 502, `上游接口异常（${upstreamRes.status}）：${retryText.slice(0, 200)}`)
        }
      } else {
        return sendError(res, 502, `上游接口异常（${upstreamRes.status}）：${text.slice(0, 200)}`)
      }
    }
    if (!upstreamRes.ok) {
      const text = await upstreamRes.text()
      return sendError(res, 502, `上游接口异常（${upstreamRes.status}）：${text.slice(0, 200)}`)
    }

    if (!isStream) {
      const text = await upstreamRes.text()
      let usageTokens = 0
      let content = ''
      try {
        const data = JSON.parse(text)
        if (data && data.usage && Number(data.usage.total_tokens)) {
          usageTokens = Number(data.usage.total_tokens)
        }
        const choice = data && data.choices && data.choices[0]
        content = (choice && choice.message && choice.message.content) || ''
      } catch (_err) {
        return sendError(res, 502, '上游返回的不是合法 JSON')
      }
      const tokens = usageTokens || promptTokens + estimateTokens(content)
      const after = store.charge(rec.code, tokens, payload.model)
      charged = true
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(text),
        ...CORS,
        ...quotaHeaders(rec)
      })
      res.end(text)
      console.log(
        `[chat] ${rec.code} ${payload.model} ${tokens} tokens，剩余 ${after ? after.remaining : '?'}`
      )
      return
    }

    // 流式：原样转发，同时攒文本估算用量
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...CORS,
      ...quotaHeaders(rec)
    })
    streamStarted = true
    const decoder = new TextDecoder()
    let buffer = ''
    for await (const chunk of upstreamRes.body) {
      if (res.writableEnded) break
      res.write(chunk)
      buffer += decoder.decode(chunk, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const data = trimmed.slice(5).trim()
        if (!data || data === '[DONE]') continue
        try {
          const json = JSON.parse(data)
          if (json.usage && Number(json.usage.total_tokens)) streamUsage = Number(json.usage.total_tokens)
          const delta = json.choices && json.choices[0] && json.choices[0].delta
          if (delta && typeof delta.content === 'string') streamOutput += delta.content
        } catch (_err) {
          // 单个分片坏了不影响整体
        }
      }
    }
    if (!res.writableEnded) res.end()
    const tokens = streamUsage || promptTokens + estimateTokens(streamOutput)
    const after = store.charge(rec.code, tokens, payload.model)
    charged = true
    console.log(
      `[chat] ${rec.code} ${payload.model} 流式 ${tokens} tokens，剩余 ${after ? after.remaining : '?'}`
    )
  } catch (err) {
    const aborted = controller.signal.aborted
    // 已经吐出内容再断开：按已产出的部分正常扣费
    if (!charged && streamStarted) {
      const tokens = streamUsage || promptTokens + estimateTokens(streamOutput)
      store.charge(rec.code, tokens, payload.model)
    }
    if (!res.headersSent) {
      sendError(res, 499, aborted ? '请求已中止' : `上游连接失败：${String(err && err.message ? err.message : err)}`)
    } else if (!res.writableEnded) {
      res.end()
    }
  } finally {
    clearTimeout(timer)
  }
}

/* ------------------------------ 管理接口 ------------------------------ */

function recordView(rec) {
  return {
    ...rec,
    remaining: store.remaining(rec),
    status: store.statusOf(rec)
  }
}

async function handleAdmin(req, res, url) {
  if (url.pathname === '/admin' || url.pathname === '/admin/') {
    try {
      const html = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf-8')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(html)
    } catch (err) {
      sendJSON(res, 500, { error: `管理页打不开：${err.message}` })
    }
    return
  }

  if (!isAdmin(req, url)) {
    return sendError(res, 401, '管理令牌不正确')
  }

  if (url.pathname === '/admin/api/stats' && req.method === 'GET') {
    return sendJSON(res, 200, store.stats())
  }

  if (url.pathname === '/admin/api/codes' && req.method === 'GET') {
    return sendJSON(res, 200, { codes: store.list(url.searchParams.get('q') || '') })
  }

  if (req.method !== 'POST') return sendError(res, 405, '不支持的请求方法')

  let body = {}
  try {
    body = JSON.parse((await readBody(req)) || '{}')
  } catch (_err) {
    return sendError(res, 400, '请求体不是合法 JSON')
  }

  switch (url.pathname) {
    case '/admin/api/codes/create': {
      const count = Number(body.count) || 1
      const quotaWan = Number(body.quotaWan) || 0
      if (quotaWan <= 0) return sendError(res, 400, '额度必须大于 0（单位：万 tokens）')
      const created = store.create({
        count,
        quota: quotaWan * 10000,
        note: body.note || '',
        days: Number(body.days) || 0
      })
      console.log(`[admin] 生成 ${created.length} 个激活码，每个 ${quotaWan} 万 tokens`)
      return sendJSON(res, 200, { created: created.map(recordView) })
    }
    case '/admin/api/codes/topup': {
      const addWan = Number(body.addWan) || 0
      if (addWan <= 0) return sendError(res, 400, '充值额度必须大于 0')
      const rec = store.topup(body.code, addWan * 10000)
      if (!rec) return sendError(res, 404, '激活码不存在')
      return sendJSON(res, 200, recordView(rec))
    }
    case '/admin/api/codes/toggle': {
      const rec = store.setDisabled(body.code, body.disabled)
      if (!rec) return sendError(res, 404, '激活码不存在')
      return sendJSON(res, 200, recordView(rec))
    }
    case '/admin/api/codes/reset': {
      const rec = store.resetUsed(body.code)
      if (!rec) return sendError(res, 404, '激活码不存在')
      return sendJSON(res, 200, recordView(rec))
    }
    case '/admin/api/codes/delete': {
      const ok = store.remove(body.code)
      if (!ok) return sendError(res, 404, '激活码不存在')
      return sendJSON(res, 200, { ok: true })
    }
    default:
      return sendError(res, 404, '接口不存在')
  }
}

/* ------------------------------ 路由 ------------------------------ */

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    res.end()
    return
  }

  if (url.pathname === '/healthz') {
    return sendJSON(res, 200, {
      ok: true,
      service: 'story-canvas-relay',
      version: VERSION,
      upstreams: config.upstreams.map((u) => u.id)
    })
  }

  if (url.pathname === '/' || url.pathname === '/v1') {
    return sendJSON(res, 200, {
      service: 'Story Canvas 中转站',
      version: VERSION,
      usage: '把「接口地址」填成 本服务地址 + /v1，API Key 填激活码',
      endpoints: ['/v1/chat/completions', '/v1/models', '/healthz', '/admin']
    })
  }

  if (url.pathname === '/v1/models' && req.method === 'GET') {
    const seen = new Set()
    const data = []
    for (const upstream of config.upstreams) {
      for (const model of upstream.models) {
        if (seen.has(model)) continue
        seen.add(model)
        data.push({ id: model, object: 'model', owned_by: upstream.id })
      }
    }
    return sendJSON(res, 200, { object: 'list', data })
  }

  if (url.pathname === '/v1/chat/completions') {
    if (req.method !== 'POST') return sendError(res, 405, '只支持 POST')
    return handleChat(req, res)
  }

  if (url.pathname.startsWith('/admin')) {
    return handleAdmin(req, res, url)
  }

  return sendError(res, 404, '接口不存在')
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error('[server] 未捕获错误：', err)
    if (!res.headersSent) sendError(res, 500, '服务器内部错误')
    else if (!res.writableEnded) res.end()
  })
})

server.listen(config.port, config.host, () => {
  console.log('')
  console.log(`Story Canvas 中转站 v${VERSION}`)
  console.log(`  接口地址   http://<你的域名或IP>:${config.port}/v1`)
  console.log(`  管理页面   http://127.0.0.1:${config.port}/admin`)
  console.log(`  数据文件   ${config.dataFile}`)
  console.log(
    `  上游服务商 ${config.upstreams.length ? config.upstreams.map((u) => u.name).join('、') : '未配置'}`
  )
  console.log(`  单码限速   ${config.rateLimitPerMinute} 次/分钟`)
  console.log('')
})

function shutdown() {
  store.flush()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 1500).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
