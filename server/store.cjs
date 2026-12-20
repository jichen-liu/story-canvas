// 激活码与额度存储：单文件 JSON，写入走「临时文件 + 改名」，断电不会写坏
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

// 去掉容易看错的 I O 0 1，买家手抄也不会错
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_LOG = 5000

function formatCode(raw) {
  const parts = String(raw || '').match(/.{1,4}/g)
  return parts ? parts.join('-') : ''
}

// 用户复制激活码时可能带空格、小写、中文标点，统一成 ABCD-EFGH-JKLM-NPQR
function normalizeCode(input) {
  const raw = String(input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  return formatCode(raw)
}

function randomCode() {
  const bytes = crypto.randomBytes(16)
  let raw = ''
  for (let i = 0; i < 16; i += 1) raw += ALPHABET[bytes[i] % ALPHABET.length]
  return formatCode(raw)
}

class Store {
  constructor(file) {
    this.file = file
    this.data = { version: 1, codes: {}, log: [] }
    this.timer = null
    this.load()
  }

  load() {
    try {
      // 兼容被 Windows 工具改过、带 BOM 的数据文件
      const raw = fs.readFileSync(this.file, 'utf-8').replace(/^\uFEFF/, '')
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && parsed.codes) {
        this.data = {
          version: 1,
          codes: parsed.codes,
          log: Array.isArray(parsed.log) ? parsed.log : []
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.error(`[store] 读取 ${this.file} 失败，按空库启动：${err.message}`)
      }
    }
  }

  saveNow() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    const tmp = `${this.file}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf-8')
    fs.renameSync(tmp, this.file)
  }

  // 合并短时间内的多次改动，避免每个请求都落盘；进程退出前会强制写一次
  save() {
    if (this.timer) return
    this.timer = setTimeout(() => {
      this.timer = null
      try {
        this.saveNow()
      } catch (err) {
        console.error(`[store] 写入失败：${err.message}`)
      }
    }, 800)
    if (this.timer.unref) this.timer.unref()
  }

  flush() {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    try {
      this.saveNow()
    } catch (err) {
      console.error(`[store] 写入失败：${err.message}`)
    }
  }

  create({ count = 1, quota = 0, note = '', days = 0 }) {
    const now = Date.now()
    const created = []
    const total = Math.min(200, Math.max(1, Math.round(Number(count) || 1)))
    for (let i = 0; i < total; i += 1) {
      let code = randomCode()
      while (this.data.codes[code]) code = randomCode()
      const record = {
        code,
        note: String(note || '').slice(0, 80),
        quota: Math.max(0, Math.round(Number(quota) || 0)),
        used: 0,
        requests: 0,
        createdAt: now,
        expiresAt: Number(days) > 0 ? now + Number(days) * 86400000 : 0,
        disabled: false,
        lastUsedAt: 0
      }
      this.data.codes[code] = record
      created.push(record)
    }
    this.save()
    return created
  }

  get(code) {
    const key = normalizeCode(code)
    return key ? this.data.codes[key] || null : null
  }

  remaining(rec) {
    return Math.max(0, Math.round(rec.quota - rec.used))
  }

  statusOf(rec, now = Date.now()) {
    if (rec.disabled) return 'disabled'
    if (rec.expiresAt && now > rec.expiresAt) return 'expired'
    if (rec.quota - rec.used <= 0) return 'empty'
    return 'ok'
  }

  topup(code, tokens) {
    const rec = this.get(code)
    if (!rec) return null
    rec.quota += Math.max(0, Math.round(Number(tokens) || 0))
    this.save()
    return rec
  }

  setDisabled(code, disabled) {
    const rec = this.get(code)
    if (!rec) return null
    rec.disabled = Boolean(disabled)
    this.save()
    return rec
  }

  resetUsed(code) {
    const rec = this.get(code)
    if (!rec) return null
    rec.used = 0
    this.save()
    return rec
  }

  remove(code) {
    const key = normalizeCode(code)
    if (!key || !this.data.codes[key]) return false
    delete this.data.codes[key]
    this.save()
    return true
  }

  // 扣额度：tokens 由上游 usage 或本地估算得出
  charge(code, tokens, model) {
    const rec = this.get(code)
    if (!rec) return null
    const cost = Math.max(1, Math.round(Number(tokens) || 0))
    rec.used += cost
    rec.requests += 1
    rec.lastUsedAt = Date.now()
    this.data.log.push({ at: Date.now(), code: rec.code, model: String(model || ''), tokens: cost })
    if (this.data.log.length > MAX_LOG) {
      this.data.log.splice(0, this.data.log.length - MAX_LOG)
    }
    this.save()
    return { cost, remaining: this.remaining(rec) }
  }

  list(keyword) {
    const kw = String(keyword || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
    const all = Object.values(this.data.codes)
    const filtered = kw
      ? all.filter((rec) => rec.code.includes(formatCode(kw)) || String(rec.note).toUpperCase().includes(kw))
      : all
    return filtered
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((rec) => ({
        ...rec,
        remaining: this.remaining(rec),
        status: this.statusOf(rec)
      }))
  }

  stats() {
    const now = new Date()
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    let totalQuota = 0
    let totalUsed = 0
    let active = 0
    let todayRequests = 0
    let todayTokens = 0
    for (const rec of Object.values(this.data.codes)) {
      totalQuota += rec.quota
      totalUsed += rec.used
      if (this.statusOf(rec) === 'ok') active += 1
    }
    for (const entry of this.data.log) {
      if (entry.at >= dayStart) {
        todayRequests += 1
        todayTokens += entry.tokens || 0
      }
    }
    return {
      total: Object.keys(this.data.codes).length,
      active,
      totalQuota,
      totalUsed,
      todayRequests,
      todayTokens,
      recent: this.data.log.slice(-8).reverse()
    }
  }
}

module.exports = { Store, normalizeCode }
