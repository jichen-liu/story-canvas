import { useState } from 'react'
import { TYPES } from '../schema.js'
import { useLibrary, setLibrary } from '../libraryStore.js'

export default function Inspector({ entity, onPatch, onField, onDelete, onAI }) {
  const lib = useLibrary()
  const [tagOpen, setTagOpen] = useState(false)
  const [tagDraft, setTagDraft] = useState('')

  const commitTag = (key, value) => {
    const name = tagDraft.trim()
    setTagOpen(false)
    setTagDraft('')
    if (!name) return
    const known = (lib.tags || []).includes(name)
    if (!known) setLibrary({ ...lib, tags: [...(lib.tags || []), name] })
    const list = Array.isArray(value) ? value : []
    if (!list.includes(name)) onField(key, [...list, name])
  }

  if (!entity) {
    return (
      <aside className="inspector">
        <div className="insp-empty">
          <p>选中一个节点开始编辑</p>
          <p className="hint">左侧分组旁的 + 新建实体；从节点左右两侧的小圆点拖出连线。</p>
        </div>
      </aside>
    )
  }

  const meta = TYPES[entity.type]
  const aiReady = onAI && (entity.type === 'plot' || entity.type === 'character')

  return (
    <aside className="inspector">
      <div className="insp-head">
        <span className="entity-badge" style={{ background: meta.accent }}>
          {meta.label}
        </span>
        <span className="insp-title">{entity.title || '未命名'}</span>
        <div className="insp-actions">
          {aiReady ? (
            <button className="btn-ghost" onClick={onAI}>
              AI 扩写
            </button>
          ) : null}
          <button className="btn-ghost danger" onClick={onDelete}>
            删除
          </button>
        </div>
      </div>

      <label className="field">
        <span className="field-label">名称</span>
        <input value={entity.title} onChange={(e) => onPatch({ title: e.target.value })} />
      </label>

      <label className="field">
        <span className="field-label">副标题（留空则自动生成）</span>
        <input value={entity.subtitle} onChange={(e) => onPatch({ subtitle: e.target.value })} />
      </label>

      {meta.fields.map((f) => {
        const value = entity.data[f.key] || ''
        return (
          <label className="field" key={f.key}>
            <span className="field-label">{f.label}</span>
            {f.kind === 'tags' ? (
              <div className="tag-wrap">
                {(lib.tags || []).map((t) => {
                  const list = Array.isArray(value) ? value : []
                  const on = list.includes(t)
                  return (
                    <span
                      key={t}
                      className={on ? 'tag on' : 'tag'}
                      onClick={() => onField(f.key, on ? list.filter((x) => x !== t) : [...list, t])}
                    >
                      {t}
                    </span>
                  )
                })}
                {tagOpen ? (
                  <input
                    className="tag tag-input"
                    autoFocus
                    value={tagDraft}
                    placeholder="新标签"
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitTag(f.key, value)
                      if (e.key === 'Escape') {
                        setTagOpen(false)
                        setTagDraft('')
                      }
                    }}
                    onBlur={() => commitTag(f.key, value)}
                  />
                ) : (
                  <span className="tag tag-add" title="新增标签" onClick={() => setTagOpen(true)}>
                    +
                  </span>
                )}
              </div>
            ) : f.kind === 'textarea' ? (
              <textarea rows={2} value={value} onChange={(e) => onField(f.key, e.target.value)} />
            ) : f.kind === 'select' ? (
              <select value={value} onChange={(e) => onField(f.key, e.target.value)}>
                <option value="">—</option>
                {f.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : (
              <input value={value} onChange={(e) => onField(f.key, e.target.value)} />
            )}
          </label>
        )
      })}
    </aside>
  )
}
