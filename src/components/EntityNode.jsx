import { Handle, Position } from '@xyflow/react'
import { TYPES, entitySubtitle } from '../schema.js'

export default function EntityNode({ data, selected }) {
  const entity = data.entity
  const meta = TYPES[entity.type]
  const sub = entitySubtitle(entity)
  return (
    <div className={`entity-node${selected ? ' is-selected' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <div className="entity-head">
        <span className="entity-badge" style={{ background: meta.accent }}>
          {meta.label}
        </span>
        <span className="entity-title">{entity.title}</span>
      </div>
      {sub ? <div className="entity-sub">{sub}</div> : null}
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
