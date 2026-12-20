import { useState } from 'react'

// 通用素材卡列表：第一个字段当标题，其余当行；支持复制、编辑、删除、新增
export default function LibCards({ items, fields, onChange, addLabel, emptyItem, onCopy, action }) {
  const [editing, setEditing] = useState(-1)

  const update = (i, next) => onChange(items.map((it, k) => (k === i ? next : it)))
  const remove = (i) => {
    onChange(items.filter((_, k) => k !== i))
    setEditing(-1)
  }
  const add = () => {
    onChange([{ ...emptyItem }, ...items])
    setEditing(0)
  }

  const text = (it) =>
    [`【${it[fields[0].key] || ''}】`, ...fields.slice(1).map((f) => (it[f.key] ? `${f.label}：${it[f.key]}` : ''))]
      .filter(Boolean)
      .join('\n')

  return (
    <>
      <button className="ws-mini lib-add" onClick={add}>
        + {addLabel || '新增一条'}
      </button>

      {(items || []).map((it, i) =>
        editing === i ? (
          <div key={i} className="lib-card editing">
            {fields.map((f) => (
              <input
                key={f.key}
                className="lib-input"
                value={it[f.key] || ''}
                placeholder={f.placeholder || f.label}
                onChange={(e) => update(i, { ...it, [f.key]: e.target.value })}
              />
            ))}
            <div className="lib-edit-foot">
              <button className="ws-mini" onClick={() => remove(i)}>
                删除
              </button>
              <div className="spacer" />
              <button className="ws-mini" onClick={() => setEditing(-1)}>
                完成
              </button>
            </div>
          </div>
        ) : (
          <div key={i} className="lib-card" onClick={() => onCopy(text(it))}>
            <div className="lib-card-head">
              <strong>{it[fields[0].key]}</strong>
              {action ? (
                <span
                  className="lib-copy"
                  onClick={(e) => {
                    e.stopPropagation()
                    action.onClick(it)
                  }}
                >
                  {action.label}
                </span>
              ) : null}
              <span
                className="lib-copy"
                onClick={(e) => {
                  e.stopPropagation()
                  setEditing(i)
                }}
              >
                编辑
              </span>
            </div>
            <div className="lib-rows">
              {fields
                .slice(1)
                .filter((f) => it[f.key])
                .map((f) => (
                  <div key={f.key} className="lib-row">
                    <span className="lib-k">{f.label}</span>
                    <span className="lib-v">{it[f.key]}</span>
                  </div>
                ))}
            </div>
          </div>
        )
      )}
    </>
  )
}
