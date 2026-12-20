import { useEffect, useState } from 'react'
import { buildReviewMessages } from '../prose.js'

function parseReview(raw) {
  const text = String(raw || '').trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try {
      const obj = JSON.parse(text.slice(start, end + 1))
      return {
        twist: Array.isArray(obj.twist) ? obj.twist : [],
        twistPass: String(obj.twistPass || ''),
        twistNote: String(obj.twistNote || ''),
        highlights: Array.isArray(obj.highlights) ? obj.highlights : [],
        comment: String(obj.comment || ''),
        suggestions: Array.isArray(obj.suggestions) ? obj.suggestions : []
      }
    } catch {
      /* 解析不了就当纯文本展示 */
    }
  }
  return { raw: text }
}

export default function AiReviewDialog({
  project,
  chapter,
  body,
  plots,
  skills,
  settings,
  onApplySuggestion,
  onClose,
  onOpenSettings
}) {
  const [state, setState] = useState({ status: 'loading' })
  const [runId, setRunId] = useState(0)
  const [picked, setPicked] = useState([])

  const toggle = (s) =>
    setPicked((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    const messages = buildReviewMessages({
      project,
      chapter,
      body,
      plots,
      rules: (skills || []).map((s) => s.prompt)
    })
    window.api
      .aiGenerate({
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
        messages
      })
      .then((res) => {
        if (!alive) return
        if (!res.ok) {
          setState({ status: 'error', error: res.error })
          return
        }
        setState({ status: 'done', review: parseReview(res.text) })
      })
      .catch((err) => {
        if (alive) setState({ status: 'error', error: String(err) })
      })
    return () => {
      alive = false
    }
  }, [runId])

  const r = state.review || {}
  const passClass =
    r.twistPass === '达标' ? 'pass-ok' : r.twistPass === '未达标' ? 'pass-no' : 'pass-mid'

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">章节点评 · {chapter.title}</span>
          {skills && skills.length ? <span className="skill-chip">{skills.length} 个技能生效</span> : null}
          <button className="btn-ghost" onClick={onOpenSettings}>
            设置
          </button>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          {state.status === 'loading' ? <p className="hint">正在读稿，可能要等半分钟。</p> : null}

          {state.status === 'error' ? (
            <div className="ai-error">
              <p>{state.error}</p>
              <div className="row-actions">
                <button className="btn" onClick={() => setRunId((n) => n + 1)}>
                  重试
                </button>
                <button className="btn" onClick={onOpenSettings}>
                  检查设置
                </button>
              </div>
            </div>
          ) : null}

          {state.status === 'done' && r.raw ? (
            <textarea className="ai-raw" rows={16} readOnly value={r.raw} />
          ) : null}

          {state.status === 'done' && !r.raw ? (
            <div className="rv">
              <div className="rv-block">
                <div className="rv-head">
                  <span className="rv-label">反转</span>
                  {r.twistPass ? <span className={'rv-pass ' + passClass}>{r.twistPass}</span> : null}
                </div>
                {(r.twist || []).map((t, i) => (
                  <div key={i} className="rv-item">
                    <span className="rv-num">{i + 1}</span>
                    <span>{t}</span>
                  </div>
                ))}
                {r.twistNote ? <div className="rv-note">{r.twistNote}</div> : null}
              </div>

              {r.highlights && r.highlights.length ? (
                <div className="rv-block">
                  <div className="rv-head">
                    <span className="rv-label">亮点</span>
                  </div>
                  {r.highlights.map((h, i) => (
                    <div key={i} className="rv-item">
                      <span className="rv-num">{i + 1}</span>
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              ) : null}

              {r.comment ? (
                <div className="rv-block">
                  <div className="rv-head">
                    <span className="rv-label">整体</span>
                  </div>
                  <div className="rv-text">{r.comment}</div>
                </div>
              ) : null}

              {r.suggestions && r.suggestions.length ? (
                <div className="rv-block">
                  <div className="rv-head">
                    <span className="rv-label">建议</span>
                    <span className="rv-hintline">点一下选中，可多选</span>
                    <div className="spacer" />
                    <button
                      className="ws-mini"
                      onClick={() =>
                        setPicked(picked.length === r.suggestions.length ? [] : [...r.suggestions])
                      }
                    >
                      {picked.length === r.suggestions.length ? '取消全选' : '全选'}
                    </button>
                  </div>
                  {r.suggestions.map((s, i) => (
                    <div
                      key={i}
                      className={'rv-item pick' + (picked.includes(s) ? ' on' : '')}
                      onClick={() => toggle(s)}
                    >
                      <span className="rv-check">{picked.includes(s) ? '✓' : ''}</span>
                      <span className="rv-num">{i + 1}</span>
                      <span style={{ flex: 1 }}>{s}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="dialog-foot">
          <span className="hint">点评只是参考，最终判断在你。</span>
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            关闭
          </button>
          <button
            className="btn primary"
            disabled={!picked.length || !String(body || '').trim()}
            onClick={() => onApplySuggestion(picked.join('；'))}
          >
            {picked.length ? `按选中的 ${picked.length} 条改` : '按选中的改'}
          </button>
          <button
            className="btn"
            disabled={state.status !== 'done'}
            onClick={() => setRunId((n) => n + 1)}
          >
            重新点评
          </button>
        </div>
      </div>
    </div>
  )
}
