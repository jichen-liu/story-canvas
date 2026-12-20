import { TYPES } from './schema.js'
import { buildBible } from './prose.js'

export const AI_FIELDS = {
  plot: ['goal', 'obstacle', 'twist', 'payoff', 'hook'],
  character: ['persona', 'voice', 'goal', 'weak']
}

export function fieldLabel(type, key) {
  const meta = TYPES[type]
  const found = meta && meta.fields.find((f) => f.key === key)
  return found ? found.label : key
}

function briefCharacter(n) {
  const d = n.data || {}
  return [
    d.role && `身份：${d.role}`,
    d.faction && `势力：${d.faction}`,
    Array.isArray(d.tags) && d.tags.length ? `性格标签：${d.tags.join('、')}` : '',
    d.persona && `性格：${d.persona}`,
    d.voice && `说话腔：${d.voice}`,
    d.goal && `目标：${d.goal}`,
    d.secret && `秘密：${d.secret}`
  ]
    .filter(Boolean)
    .join('；')
}

function briefOther(n) {
  const d = n.data || {}
  if (n.type === 'character') return briefCharacter(n)
  if (n.type === 'faction') return [d.stance, d.relation].filter(Boolean).join('；')
  if (n.type === 'location') return [d.feature, d.danger].filter(Boolean).join('；')
  return ''
}

function chapterIndex(n) {
  const m = String((n.data && n.data.chapter) || '').match(/\d+/)
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER
}

function briefPlot(n) {
  const d = n.data || {}
  const head = [d.chapter, n.title].filter(Boolean).join(' ')
  const bits = []
  if (d.goal) bits.push(`目标：${d.goal}`)
  if (d.hook) bits.push(`钩子：${d.hook}`)
  return bits.length ? `${head}（${bits.join('；')}）` : head
}

export function buildMessages(project, node, extraRules) {
  const type = node.type === 'character' ? 'character' : 'plot'
  const fields = AI_FIELDS[type]
  const labels = fields.map((k) => `${k}=${fieldLabel(type, k)}`).join('，')

  const relationLines = []
  for (const edge of project.edges) {
    const otherId = edge.source === node.id ? edge.target : edge.target === node.id ? edge.source : null
    if (!otherId) continue
    const other = project.nodes.find((n) => n.id === otherId)
    if (!other || other.id === node.id) continue
    if (other.type === 'plot' || other.type === 'chapter') continue
    const brief = briefOther(other)
    relationLines.push(
      `- ${TYPES[other.type].label}「${other.title}」${edge.label ? `（${edge.label}）` : ''}${brief ? '：' + brief : ''}`
    )
  }

  const plots = project.nodes
    .filter((n) => n.type === 'plot')
    .slice()
    .sort((a, b) => chapterIndex(a) - chapterIndex(b))
  const idx = plots.findIndex((n) => n.id === node.id)
  const nearby =
    idx >= 0
      ? plots.slice(Math.max(0, idx - 2), idx).concat(plots.slice(idx + 1, idx + 3))
      : plots.slice(0, 4)

  const openForeshadows = project.nodes
    .filter((n) => n.type === 'foreshadow' && (n.data || {}).status === '未回收')
    .slice(0, 6)

  const currentLines = (TYPES[node.type].fields || [])
    .filter((f) => (node.data || {})[f.key])
    .map((f) => `- ${f.label}：${node.data[f.key]}`)

  const parts = []
  parts.push(`作品：${project.name || '未命名'}`)
  parts.push(
    `当前节点：${TYPES[node.type].label}「${node.title}」` +
      ((node.data || {}).chapter ? `（${node.data.chapter}）` : '')
  )
  if (currentLines.length) parts.push(`已有内容：\n${currentLines.join('\n')}`)
  const bible = buildBible(project, true)
  if (bible) parts.push(bible)
  if (relationLines.length) parts.push(`相关设定：\n${relationLines.join('\n')}`)
  if (nearby.length) parts.push(`前后情节：\n${nearby.map((n) => '- ' + briefPlot(n)).join('\n')}`)
  if (openForeshadows.length) {
    parts.push(
      `未回收伏笔：\n${openForeshadows
        .map((n) => `- ${n.title}${(n.data || {}).planted ? `（埋于${n.data.planted}）` : ''}`)
        .join('\n')}`
    )
  }

  parts.push(`请补全以下字段，键名必须原样使用：${labels}`)
  parts.push(
    [
      '要求：',
      '1. 只输出一个 JSON 对象，不要任何解释、不要代码块标记。',
      '2. 每个值是一句话，不超过 40 个字，句子直接，不堆形容词。',
      '3. 钩子必须是新增的悬念，不能复述已有内容。',
      '4. 不要出现「本章将」「于是」「接下来」这类说明性措辞。',
      '5. 不要编造与已有设定冲突的人物、境界或地名。'
    ].join('\n')
  )

  const system = [
    '你是中文网络小说的细纲助手，擅长写仙侠与玄幻。你只输出 JSON，不写解释。文字要有信息量，不写套话。',
    ...(Array.isArray(extraRules) && extraRules.length ? extraRules : [])
  ].join('\n')

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') }
  ]
}

export function parseResult(text) {
  if (!text) return { ok: false }
  let body = String(text).trim()
  body = body.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return { ok: false }
  try {
    const data = JSON.parse(body.slice(start, end + 1))
    if (!data || typeof data !== 'object') return { ok: false }
    return { ok: true, data }
  } catch (_e) {
    return { ok: false }
  }
}

export const AI_STORAGE_KEY = 'story-canvas-ai'

export function loadSettings() {
  try {
    const raw = localStorage.getItem(AI_STORAGE_KEY)
    if (!raw) return { baseUrl: '', apiKey: '', model: '' }
    const parsed = JSON.parse(raw)
    return {
      baseUrl: parsed.baseUrl || '',
      apiKey: parsed.apiKey || '',
      model: parsed.model || ''
    }
  } catch (_e) {
    return { baseUrl: '', apiKey: '', model: '' }
  }
}

export function saveSettings(settings) {
  localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(settings))
}

export function isConfigured(settings) {
  return Boolean(settings.baseUrl && settings.model)
}

// 流式生成：边收边回调 onDelta，返回和 aiGenerate 一样的 { ok, text }
export async function streamGenerate({ settings, messages, onDelta, onRequestId }) {
  if (!window.api) return { ok: false, error: '只能在桌面端使用 AI' }
  if (!window.api.aiStream) {
    const res = await window.api.aiGenerate({
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      model: settings.model,
      messages
    })
    if (res && res.ok && onDelta) onDelta(res.text)
    return res
  }
  const id = `ai_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  if (onRequestId) onRequestId(id)
  const off = window.api.onAiChunk((payload) => {
    if (payload && payload.id === id && payload.delta && onDelta) onDelta(payload.delta)
  })
  try {
    const res = await window.api.aiStream({
      id,
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      model: settings.model,
      messages
    })
    return res || { ok: false, error: '没有拿到返回内容' }
  } finally {
    off()
  }
}

