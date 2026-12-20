import { useMemo, useState } from 'react'
import { TYPES } from '../schema.js'

const EXTRA_LABELS = {
  body: '正文',
  summary: '章节摘要',
  note: '本章要点',
  avoid: '忌',
  tags: '标签',
  title: '标题',
  subtitle: '副标题'
}

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function labelOf(type, key) {
  if (EXTRA_LABELS[key]) return EXTRA_LABELS[key]
  const meta = TYPES[type]
  const found = meta && meta.fields.find((f) => f.key === key)
  return found ? found.label : key
}

function countIn(text, find, caseSensitive) {
  if (!text) return 0
  const hay = caseSensitive ? text : text.toLowerCase()
  const needle = caseSensitive ? find : find.toLowerCase()
  if (!needle) return 0
  return hay.split(needle).length - 1
}

function collect(project, find, caseSensitive, onlyBody) {
  const hits = []
  if (!find) return hits
  for (const node of project.nodes) {
    const push = (key, value, count) => {
      if (!count) return
      hits.push({
        nodeId: node.id,
        nodeTitle: node.title,
        nodeType: node.type,
        key,
        label: labelOf(node.type, key),
        value,
        count
      })
    }
    if (!onlyBody) {
      push('title', node.title || '', countIn(node.title, find, caseSensitive))
      push('subtitle', node.subtitle || '', countIn(node.subtitle, find, caseSensitive))
    }
    const data = node.data || {}
    for (const [key, value] of Object.entries(data)) {
      if (onlyBody && key !== 'body') continue
      if (typeof value === 'string') {
        push(key, value, countIn(value, find, caseSensitive))
      } else if (Array.isArray(value)) {
        const arr = value.filter((v) => typeof v === 'string')
        const count = arr.reduce((sum, v) => sum + countIn(v, find, caseSensitive), 0)
        if (count) push(key, arr.join('、'), count)
      }
    }
  }
  return hits
}

function replaceText(text, re, replacement) {
  return String(text).replace(re, replacement)
}

function applyReplace(project, find, replacement, caseSensitive, target) {
  const re = new RegExp(escapeRe(find), caseSensitive ? 'g' : 'gi')
  let total = 0
  const touched = (nodeId, key) => !target || (target.nodeId === nodeId && target.key === key)
  const nodes = project.nodes.map((node) => {
    let next = node
    const patch = {}
    if (touched(node.id, 'title') && countIn(node.title, find, caseSensitive)) {
      const value = replaceText(node.title, re, replacement)
      total += countIn(node.title, find, caseSensitive)
      patch.title = value
    }
    if (touched(node.id, 'subtitle') && countIn(node.subtitle, find, caseSensitive)) {
      const value = replaceText(node.subtitle, re, replacement)
      total += countIn(node.subtitle, find, caseSensitive)
      patch.subtitle = value
    }
    const data = node.data || {}
    let dataChanged = false
    const nextData = { ...data }
    for (const [key, value] of Object.entries(data)) {
      if (!touched(node.id, key)) continue
      if (typeof value === 'string' && countIn(value, find, caseSensitive)) {
        total += countIn(value, find, caseSensitive)
        nextData[key] = replaceText(value, re, replacement)
        dataChanged = true
      } else if (Array.isArray(value)) {
        let arrChanged = false
        const nextArr = value.map((v) => {
          if (typeof v !== 'string' || !countIn(v, find, caseSensitive)) return v
          total += countIn(v, find, caseSensitive)
          arrChanged = true
          return replaceText(v, re, replacement)
        })
        if (arrChanged) {
          nextData[key] = nextArr
          dataChanged = true
        }
      }
    }
    if (Object.keys(patch).length || dataChanged) {
      next = { ...node, ...patch, ...(dataChanged ? { data: nextData } : {}) }
    }
    return next
  })
  return { nodes, total }
}

function snippet(text, find, caseSensitive) {
  const body = String(text || '').replace(/\s+/g, ' ').trim()
  const hay = caseSensitive ? body : body.toLowerCase()
  const needle = caseSensitive ? find : find.toLowerCase()
  const at = hay.indexOf(needle)
  if (at < 0) return body.slice(0, 80)
  const start = Math.max(0, at - 24)
  return `${start > 0 ? '…' : ''}${body.slice(start, at + find.length + 40)}`
}

export default function SearchDialog({ project, onApply, onClose }) {
  const [find, setFind] = useState('')
  const [replacement, setReplacement] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [onlyBody, setOnlyBody] = useState(false)
  const [msg, setMsg] = useState('')

  const hits = useMemo(
    () => (find ? collect(project, find, caseSensitive, onlyBody) : []),
    [project, find, caseSensitive, onlyBody]
  )
  const total = hits.reduce((sum, h) => sum + h.count, 0)

  const replaceAll = () => {
    if (!find) return
    if (!replacement && !window.confirm(`把「${find}」全部删掉（共 ${total} 处）？`)) return
    const res = applyReplace(project, find, replacement, caseSensitive, null)
    onApply(res.nodes)
    setMsg(`已替换 ${res.total} 处`)
  }

  const replaceOne = (hit) => {
    const res = applyReplace(project, find, replacement, caseSensitive, {
      nodeId: hit.nodeId,
      key: hit.key
    })
    onApply(res.nodes)
    setMsg(`「${hit.nodeTitle}」的${hit.label}已替换 ${res.total} 处`)
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog wide-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">全文查找替换</span>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          <div className="sr-bar">
            <input
              className="sr-input"
              value={find}
              placeholder="要查找的词，比如人物名、地名、境界名"
              onChange={(e) => {
                setFind(e.target.value)
                setMsg('')
              }}
              autoFocus
            />
            <input
              className="sr-input"
              value={replacement}
              placeholder="替换成（留空就是删掉）"
              onChange={(e) => setReplacement(e.target.value)}
            />
          </div>
          <div className="sr-opts">
            <label>
              <input
                type="checkbox"
                checked={caseSensitive}
                onChange={(e) => setCaseSensitive(e.target.checked)}
              />
              区分大小写
            </label>
            <label>
              <input
                type="checkbox"
                checked={onlyBody}
                onChange={(e) => setOnlyBody(e.target.checked)}
              />
              只搜正文
            </label>
            <span className="hint">
              {find ? `${hits.length} 个字段命中，共 ${total} 处` : '输入关键词开始查找'}
            </span>
            {msg ? <span className="hint sr-msg">{msg}</span> : null}
          </div>

          <div className="sr-list">
            {hits.length === 0 ? (
              <p className="hint">{find ? '没有找到。' : '查找范围包括所有节点的标题和全部设定字段，以及章节正文和摘要。'}</p>
            ) : (
              hits.map((hit) => (
                <div className="sr-row" key={`${hit.nodeId}_${hit.key}`}>
                  <div className="sr-row-main">
                    <div className="sr-row-head">
                      <strong>{hit.nodeTitle}</strong>
                      <span className="sr-tag">{TYPES[hit.nodeType] ? TYPES[hit.nodeType].label : hit.nodeType}</span>
                      <span className="sr-tag">{hit.label}</span>
                      <span className="sr-count">{hit.count} 处</span>
                    </div>
                    <div className="sr-text">{snippet(hit.value, find, caseSensitive)}</div>
                  </div>
                  <button className="btn" onClick={() => replaceOne(hit)}>
                    替换此处
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="dialog-foot">
          <span className="hint">替换只改当前画布，记得保存。</span>
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            关闭
          </button>
          <button className="btn primary" disabled={!hits.length} onClick={replaceAll}>
            全部替换{total ? `（${total} 处）` : ''}
          </button>
        </div>
      </div>
    </div>
  )
}
