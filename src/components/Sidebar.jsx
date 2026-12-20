import { useState } from 'react'
import { TYPES, TYPE_ORDER } from '../schema.js'

const ORDER_KEY = 'story-canvas-skill-order'

export default function Sidebar({
  nodes,
  selectedId,
  onSelect,
  onAdd,
  activeSkills = [],
  onToggleSkill,
  skills = [],
  onReorderSkills
}) {
  const [tab, setTab] = useState('entities')
  const [query, setQuery] = useState('')
  const [dragId, setDragId] = useState(null)
  const [overId, setOverId] = useState(null)
  const kw = query.trim()

  const dropOn = (targetId) => {
    if (dragId && dragId !== targetId && onReorderSkills) onReorderSkills(dragId, targetId)
    setDragId(null)
    setOverId(null)
  }

  return (
    <aside className="sidebar">
      <div className="side-tabs">
        <button
          className={tab === 'entities' ? 'stab is-on' : 'stab'}
          onClick={() => setTab('entities')}
        >
          实体
        </button>
        <button className={tab === 'skills' ? 'stab is-on' : 'stab'} onClick={() => setTab('skills')}>
          技能
          {activeSkills.length ? <span className="stab-count">{activeSkills.length}</span> : null}
        </button>
      </div>

      {tab === 'entities' ? (
        <>
          <div className="sidebar-top">
            <input
              className="search"
              placeholder="搜索名称"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="sidebar-list">
            {TYPE_ORDER.map((type) => {
              const meta = TYPES[type]
              const items = nodes.filter((n) => n.type === type && (!kw || n.title.includes(kw)))
              return (
                <div className="group" key={type}>
                  <div className="group-head">
                    <span className="group-dot" style={{ background: meta.accent }} />
                    <span className="group-label">{meta.label}</span>
                    <span className="group-count">{items.length}</span>
                    <button className="group-add" title={`新建${meta.label}`} onClick={() => onAdd(type)}>
                      +
                    </button>
                  </div>
                  {items.map((n) => (
                    <button
                      key={n.id}
                      className={n.id === selectedId ? 'item is-on' : 'item'}
                      onClick={() => onSelect(n.id)}
                    >
                      {n.title}
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <div className="sidebar-list skills">
          <p className="hint skills-tip">
            点亮后，这些规则会附加到「AI 扩写」的系统提示里。拖动可调整顺序。
          </p>
          {skills.map((s) => {
            const on = activeSkills.includes(s.id)
            const cls = [
              'skill-card',
              on ? 'is-on' : '',
              dragId === s.id ? 'is-dragging' : '',
              overId === s.id && dragId && dragId !== s.id ? 'is-over' : ''
            ]
              .filter(Boolean)
              .join(' ')
            return (
              <button
                key={s.id}
                className={cls}
                draggable
                onDragStart={(e) => {
                  setDragId(s.id)
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', s.id)
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (overId !== s.id) setOverId(s.id)
                }}
                onDragLeave={() => setOverId((cur) => (cur === s.id ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault()
                  dropOn(s.id)
                }}
                onDragEnd={() => {
                  setDragId(null)
                  setOverId(null)
                }}
                onClick={() => onToggleSkill(s.id)}
              >
                <span className="skill-head">
                  <span className="skill-name">
                    <span className="skill-grip">⠿</span>
                    {s.name}
                  </span>
                  <span className={on ? 'skill-led is-on' : 'skill-led'} />
                </span>
                <span className="skill-hint">{s.hint}</span>
                <span className="skill-trigger">{s.trigger}</span>
              </button>
            )
          })}
        </div>
      )}
    </aside>
  )
}
