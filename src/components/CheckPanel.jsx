import { summarize } from '../checks.js'

const LEVEL_LABEL = { error: '必须改', warn: '建议改', info: '可优化' }

export default function CheckPanel({ issues, onPick }) {
  if (issues.length === 0) {
    return (
      <div className="insp-empty">
        <p>没有发现问题</p>
        <p className="hint">改动任意实体后会自动重新检查。</p>
      </div>
    )
  }

  const stat = summarize(issues)

  return (
    <div className="check-wrap">
      <div className="check-stat">
        <span className="stat error">{stat.error} 必须改</span>
        <span className="stat warn">{stat.warn} 建议改</span>
        <span className="stat info">{stat.info} 可优化</span>
      </div>
      <div className="check-list">
        {issues.map((issue) => (
          <button
            key={issue.id}
            className={`check-item ${issue.level}`}
            onClick={() => onPick(issue)}
            disabled={!issue.nodeId}
            title={issue.detail || issue.title}
          >
            <span className={`check-level ${issue.level}`}>{LEVEL_LABEL[issue.level]}</span>
            <span className="check-body">
              <span className="check-title">{issue.title}</span>
              {issue.detail ? <span className="check-detail">{issue.detail}</span> : null}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
