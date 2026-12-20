import { useEffect, useState } from 'react'
import { buildAdvanceMessages, parseOptions } from '../brainstorm.js'

export default function PlotAdvanceDialog({ project, skills, settings, onPick, onClose, onOpenSettings }) {
  const [state, setState] = useState({ status: 'loading' })
  const [runId, setRunId] = useState(0)

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    const messages = buildAdvanceMessages({
      project,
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
        const options = parseOptions(res.text)
        setState(
          options
            ? { status: 'done', options }
            : { status: 'done', options: null, raw: String(res.text || '') }
        )
      })
      .catch((err) => {
        if (alive) setState({ status: 'error', error: String(err) })
      })
    return () => {
      alive = false
    }
  }, [runId])

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog wide-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">推剧情</span>
          {skills && skills.length ? <span className="skill-chip">{skills.length} 个技能生效</span> : null}
          <button className="btn-ghost" onClick={onOpenSettings}>
            设置
          </button>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          {state.status === 'loading' ? (
            <p className="hint">正在看现有的细纲和人物，推四个方向，可能要等半分钟。</p>
          ) : null}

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

          {state.status === 'done' && state.raw ? (
            <textarea className="ai-raw" rows={16} readOnly value={state.raw} />
          ) : null}

          {state.status === 'done' && state.options ? (
            <div className="opt-list">
              {state.options.map((o, i) => (
                <div key={i} className="opt-card">
                  <div className="opt-head">
                    <span className="opt-title">{o.title || '未命名'}</span>
                    <button className="ws-mini" onClick={() => onPick(o, false)}>
                      只加画布
                    </button>
                    <button className="ws-mini" onClick={() => onPick(o, true)}>
                      选它并起稿
                    </button>
                  </div>
                  <div className="rv-text">{o.event}</div>
                  <div className="opt-rows">
                    {o.why ? (
                      <div className="lib-row">
                        <span className="lib-k">为什么</span>
                        <span className="lib-v">{o.why}</span>
                      </div>
                    ) : null}
                    {o.payoff ? (
                      <div className="lib-row">
                        <span className="lib-k">爽点</span>
                        <span className="lib-v">{o.payoff}</span>
                      </div>
                    ) : null}
                    {o.twist ? (
                      <div className="lib-row">
                        <span className="lib-k">反转</span>
                        <span className="lib-v">{o.twist}</span>
                      </div>
                    ) : null}
                    {o.hook ? (
                      <div className="lib-row">
                        <span className="lib-k">钩子</span>
                        <span className="lib-v">{o.hook}</span>
                      </div>
                    ) : null}
                    {Array.isArray(o.cast) && o.cast.length ? (
                      <div className="lib-row">
                        <span className="lib-k">涉及</span>
                        <span className="lib-v">{o.cast.join('、')}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="dialog-foot">
          <span className="hint">选它会直接建好章节并进入正文起稿；只加画布则先放着。</span>
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            关闭
          </button>
          <button className="btn" disabled={state.status === 'loading'} onClick={() => setRunId((n) => n + 1)}>
            换一批
          </button>
        </div>
      </div>
    </div>
  )
}
