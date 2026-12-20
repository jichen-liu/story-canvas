import { TYPES, TYPE_ORDER, uid } from './schema.js'
import { buildBible } from './prose.js'

const label = (type) => (TYPES[type] ? TYPES[type].label : type)

function fieldsSpec() {
  const lines = TYPE_ORDER.filter((t) => TYPES[t]).map((t) => {
    const fields = TYPES[t].fields.map((f) => {
      if (f.kind === 'select') return `${f.key}（${f.options.join('/')}）`
      if (f.kind === 'tags') return `${f.key}（字符串数组）`
      return f.key
    })
    return `- ${t}（${TYPES[t].label}）：${fields.join('、')}`
  })
  lines.push('- chapter（章节）：no、status（未写/草稿/已定稿）、note（本章要点）、body（正文）、summary（前情提要）')
  return lines.join('\n')
}

function nodeLines(project) {
  const nodes = (project.nodes || []).slice(0, 160)
  return nodes
    .map((n) => {
      const d = n.data || {}
      const brief = [
        d.role,
        d.realm && `境界：${d.realm}`,
        d.faction && `属：${d.faction}`,
        d.kind,
        d.status
      ]
        .filter(Boolean)
        .join('｜')
      return `- ${n.id}｜${label(n.type)}｜${n.title}${brief ? '｜' + brief : ''}`
    })
    .join('\n')
}

function selectedDetail(selected) {
  if (!selected) return ''
  const d = selected.data || {}
  const bits = []
  if (TYPES[selected.type]) {
    for (const f of TYPES[selected.type].fields) {
      const v = d[f.key]
      if (Array.isArray(v)) {
        if (v.length) bits.push(`${f.label}：${v.join('、')}`)
      } else if (v) {
        bits.push(`${f.label}：${v}`)
      }
    }
  }
  for (const key of ['body', 'summary']) {
    const v = String(d[key] || '').trim()
    if (v) bits.push(`${key === 'body' ? '正文片段' : '前情提要'}：${v.slice(0, 240)}`)
  }
  return `当前选中：${label(selected.type)}「${selected.title}」（id=${selected.id}）\n${bits.join('\n')}`
}

export function buildChatMessages({ project, selected, history, input }) {
  const parts = []
  parts.push(`作品：${project.name || '未命名'}｜目标每章 ${Number(project.targetWords) || 3000} 字`)
  const bible = buildBible(project, true)
  if (bible) parts.push(bible)
  const list = nodeLines(project)
  parts.push(list ? `画布上已有的节点（id｜类型｜标题）：\n${list}` : '画布现在是空的，还没有任何节点。')
  const detail = selectedDetail(selected)
  if (detail) parts.push(detail)
  parts.push(`可用实体类型和字段：\n${fieldsSpec()}`)
  parts.push(
    [
      '你要做两件事：回答作者的问题；必要时直接给出改画布的操作。',
      '输出规则：',
      '1. 只是回答或给建议：直接输出纯文本，说人话，短句，不超过 120 字，不要客套。',
      '2. 需要动画布：只输出一个 JSON，不要代码块标记，格式：',
      '{"reply":"给作者看的一句话","ops":[ ... ]}',
      'ops 只能有这四种：',
      '{"op":"add_node","type":"character","title":"陈默","data":{"role":"主角"},"ref":"t1"}',
      '{"op":"add_edge","from":"t1","to":"n_xxx","label":"绑定"}',
      '{"op":"update_node","id":"n_xxx","data":{"goal":"新的目标"}}',
      '{"op":"delete_node","id":"n_xxx"}',
      '3. from / to 可以写已有节点的 id，也可以写本次新建时的 ref。',
      '4. 能复用已有节点就不要新建；一次最多加 8 个节点；不确定 id 就先问，不要瞎编。',
      '5. data 里只填你确实知道的信息，不知道的字段直接不写，不要留空字符串。'
    ].join('\n')
  )

  const messages = [
    {
      role: 'system',
      content:
        '你是中文网文创作工具「Story Canvas」里的画布助手，熟悉玄幻、仙侠、都市等番茄长篇写法。你既懂套路也懂落地：能一句话说清问题，也能把想法直接变成画布上的节点和连线。'
    },
    { role: 'user', content: parts.join('\n\n') }
  ]
  for (const m of history || []) {
    if (!m || !m.content) continue
    messages.push({ role: m.role, content: String(m.content).slice(0, 2000) })
  }
  messages.push({ role: 'user', content: String(input || '').trim() })
  return messages
}

// AI 的回复里可能夹着 JSON，也可能就是一段话，这里都兜住
export function parseChatReply(text) {
  const raw = String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim()
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try {
      const data = JSON.parse(raw.slice(start, end + 1))
      if (data && Array.isArray(data.ops)) {
        return {
          reply: String(data.reply || '').trim() || '这是要做的改动，确认后执行。',
          ops: data.ops.filter((op) => op && op.op)
        }
      }
      if (data && typeof data.reply === 'string') {
        return { reply: data.reply.trim(), ops: [] }
      }
    } catch (_e) {
      // 解析不了就当普通回复
    }
  }
  return { reply: raw.trim(), ops: [] }
}

const KNOWN_OPS = ['add_node', 'add_edge', 'update_node', 'delete_node']

export function describeOps(ops, project) {
  const byId = new Map(((project && project.nodes) || []).map((n) => [n.id, n]))
  const refs = new Map()
  for (const op of ops) {
    if (op.op === 'add_node' && op.ref) refs.set(String(op.ref), op.title || `新${label(op.type)}`)
  }
  const nameOf = (key) => {
    const k = String(key || '')
    if (refs.has(k)) return refs.get(k)
    const node = byId.get(k)
    return node ? node.title : k || '（空）'
  }
  return ops.map((op) => {
    if (op.op === 'add_node') {
      return { kind: '新建', text: `${label(op.type)}「${op.title || '未命名'}」` }
    }
    if (op.op === 'add_edge') {
      return { kind: '连线', text: `${nameOf(op.from)} → ${nameOf(op.to)}（${op.label || '关联'}）` }
    }
    if (op.op === 'update_node') {
      const keys = Object.keys(op.data || {})
      return { kind: '修改', text: `${nameOf(op.id)}：改 ${keys.length} 个字段${keys.length ? '（' + keys.join('、') + '）' : ''}` }
    }
    if (op.op === 'delete_node') {
      return { kind: '删除', text: `${nameOf(op.id)}（连带它的连线）` }
    }
    return { kind: '未知', text: String(op.op) }
  })
}

function cleanData(raw) {
  const data = {}
  if (!raw || typeof raw !== 'object') return data
  for (const [key, value] of Object.entries(raw)) {
    if (value === null || value === undefined || value === '') continue
    if (Array.isArray(value)) {
      const arr = value.filter((v) => typeof v === 'string' && v.trim())
      if (arr.length) data[key] = arr
      continue
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      data[key] = typeof value === 'string' ? value.trim() : value
    }
  }
  return data
}

// 把 AI 给的 ops 落到画布上，返回新的项目对象和执行统计
export function applyCanvasOps(project, ops) {
  const nodes = (project.nodes || []).map((n) => ({ ...n }))
  let edges = (project.edges || []).map((e) => ({ ...e }))
  const result = { added: 0, edges: 0, updated: 0, deleted: 0, failed: 0, firstId: null }
  const refs = new Map()
  const byId = () => new Map(nodes.map((n) => [n.id, n]))
  const resolve = (key) => {
    const k = String(key || '')
    if (refs.has(k)) return refs.get(k)
    return byId().has(k) ? k : null
  }

  const maxX = nodes.reduce((m, n) => Math.max(m, n.x), 0)
  const baseX = nodes.length ? maxX + 320 : 160

  // 第一轮先建节点，第二轮再连线，避免 AI 把顺序写反
  const rest = []
  for (const op of ops) {
    if (!op || !KNOWN_OPS.includes(op.op)) {
      result.failed += 1
      continue
    }
    if (op.op !== 'add_node') {
      rest.push(op)
      continue
    }
    if (!TYPES[op.type]) {
      result.failed += 1
      continue
    }
    const index = result.added
    const node = {
      id: uid(),
      type: op.type,
      title: String(op.title || TYPES[op.type].label).trim(),
      subtitle: '',
      x: baseX + Math.floor(index / 4) * 300,
      y: 160 + (index % 4) * 190,
      data: cleanData(op.data)
    }
    nodes.push(node)
    if (op.ref) refs.set(String(op.ref), node.id)
    refs.set(node.title, node.id)
    if (!result.firstId) result.firstId = node.id
    result.added += 1
  }

  for (const op of rest) {
    if (op.op === 'add_edge') {
      const from = resolve(op.from)
      const to = resolve(op.to)
      if (!from || !to || from === to) {
        result.failed += 1
        continue
      }
      const dupe = edges.some((e) => e.source === from && e.target === to && e.label === (op.label || '关联'))
      if (!dupe) {
        edges.push({ id: uid('e'), source: from, target: to, label: String(op.label || '关联') })
        result.edges += 1
      }
      continue
    }
    if (op.op === 'update_node') {
      const id = resolve(op.id)
      const node = id ? nodes.find((n) => n.id === id) : null
      if (!node) {
        result.failed += 1
        continue
      }
      const data = cleanData(op.data)
      node.data = { ...node.data, ...data }
      if (op.title) node.title = String(op.title)
      result.updated += 1
      continue
    }
    if (op.op === 'delete_node') {
      const id = resolve(op.id)
      if (!id) {
        result.failed += 1
        continue
      }
      const at = nodes.findIndex((n) => n.id === id)
      if (at < 0) {
        result.failed += 1
        continue
      }
      nodes.splice(at, 1)
      edges = edges.filter((e) => e.source !== id && e.target !== id)
      result.deleted += 1
    }
  }

  return { project: { ...project, nodes, edges }, result }
}
