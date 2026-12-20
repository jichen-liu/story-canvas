import { useCallback, useEffect, useState } from 'react'
import { AI_FIELDS, buildMessages, fieldLabel, parseResult } from '../ai.js'

export default function AiDialog({ node, project, settings, skills, onApply, onClose, onOpenSettings }) {
  const [state, setState] = useState({ status: 'loading' })
  const [checked, setChecked] = useState({})
  const [runId, setRunId] = useState(0)

  const type = node.type === 'character' ? 'character' : 'plot'
  const fields = AI_FIELDS[type]
  const current = node.data || {}

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    const messages = buildMessages(project, node, (skills || []).map((s) => s.prompt))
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
        const parsed = parseResult(res.text)
        if (!parsed.ok) {
          setState({ status: 'raw', raw: res.text })
          return
        }
        const values = {}
        for (const key of fields) {
          const v = parsed.data[key]
          if (typeof v === 'string' && v.trim()) values[key] = v.trim()
        }
        if (Object.keys(values).length === 0) {
          setState({ status: 'raw', raw: res.text })
          return
        }
        setState({ status: 'done', values })
        setChecked(Object.fromEntries(Object.keys(values).map((k) => [k, true])))
      })
      .catch((err) => {
        if (alive) setState({ status: 'error', error: String(err) })
      })
    return () => {
      alive = false
    }
  }, [runId])

  const toggle = useCallback((key) => {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const applySelected = useCallback(() => {
    if (state.status !== 'done') return
    const picked = {}
    for (const [key, value] of Object.entries(state.values)) {
      if (checked[key]) picked[key] = value
    }
    if (Object.keys(picked).length) onApply(picked)
    onClose()
  }, [state, checked, onApply, onClose])

  const copyRaw = useCallback(() => {
    if (state.raw) navigator.clipboard.writeText(state.raw)
  }, [state])

  const selectedCount =
    state.status === 'done'
      ? Object.keys(state.values).filter((k) => checked[k]).length
      : 0

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">AI 扩写 · {node.title}</span>
          {skills && skills.length ? (
            <span className="skill-chip">{skills.length} 个技能生效</span>
          ) : null}
          <button className="btn-ghost" onClick={onOpenSettings}>
            设置
          </button>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          {state.status === 'loading' ? (
            <p className="hint">正在生成，最长可能等两分钟。</p>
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

          {state.status === 'done'
            ? fields
                .filter((key) => state.values[key])
                .map((key) => (
                  <label key={key} className={checked[key] ? 'ai-row is-on' : 'ai-row'}>
                    <input type="checkbox" checked={Boolean(checked[key])} onChange={() => toggle(key)} />
                    <span className="ai-body">
                      <span className="ai-label">{fieldLabel(type, key)}</span>
                      <span className="ai-value">{state.values[key]}</span>
                      {current[key] && current[key] !== state.values[key] ? (
                        <span className="ai-old">原：{current[key]}</span>
                      ) : null}
                    </span>
                  </label>
                ))
            : null}

          {state.status === 'raw' ? (
            <>
              <p className="hint">模型没有按 JSON 返回，下面是原文，可手动复制。</p>
              <textarea className="ai-raw" rows={12} readOnly value={state.raw} />
            </>
          ) : null}
        </div>

        <div className="dialog-foot">
          {state.status === 'raw' ? (
            <button className="btn" onClick={copyRaw}>
              复制原文
            </button>
          ) : null}
          {state.status === 'error' ? (
            <button className="btn" onClick={() => setRunId((n) => n + 1)}>
              重试
            </button>
          ) : null}
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn primary" disabled={selectedCount === 0} onClick={applySelected}>
            应用所选（{selectedCount}）
          </button>
        </div>
      </div>
    </div>
  )
}
