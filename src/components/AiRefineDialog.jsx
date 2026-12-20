import { useEffect, useRef, useState } from 'react'
import { buildRefineMessages } from '../prose.js'
import { streamGenerate } from '../ai.js'
import { countWords } from '../wordcount.js'

export default function AiRefineDialog({
  project,
  chapter,
  body,
  selected,
  mode,
  title,
  note,
  skills,
  settings,
  onReplace,
  onClose,
  onOpenSettings
}) {
  const srcLen = countWords(selected)
  const [targetLen, setTargetLen] = useState(
    mode === 'expand' ? Math.round(srcLen * 1.8) : mode === 'condense' ? Math.round(srcLen * 0.65) : srcLen
  )
  const [feedback, setFeedback] = useState('')
  const [history, setHistory] = useState([])
  const [state, setState] = useState({ status: 'loading' })
  const [runId, setRunId] = useState(0)
  const abortRef = useRef('')
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const callApi = async (messages) => {
    let acc = ''
    const res = await streamGenerate({
      settings,
      messages,
      onDelta: (d) => {
        acc += d
        if (aliveRef.current) setState({ status: 'streaming', text: acc })
      },
      onRequestId: (id) => {
        abortRef.current = id
      }
    })
    if (!res.ok && res.error === '已停止生成' && acc.trim()) return { ok: true, text: acc }
    return res
  }

  const stop = () => {
    if (abortRef.current && window.api && window.api.aiAbort) {
      window.api.aiAbort({ id: abortRef.current })
    }
  }

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    const messages = buildRefineMessages({
      project,
      chapter,
      body,
      selected,
      mode,
      targetLen,
      extraNote: note,
      rules: (skills || []).map((s) => s.prompt)
    })
    setHistory(messages)
    callApi(messages)
      .then((res) => {
        if (!alive) return
        if (!res.ok) {
          setState({ status: 'error', error: res.error })
          return
        }
        setState({ status: 'done', text: String(res.text || '').trim() })
      })
      .catch((err) => {
        if (alive) setState({ status: 'error', error: String(err) })
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId])

  const sendFeedback = async () => {
    if (!feedback.trim() || state.status !== 'done') return
    const next = [
      ...history,
      { role: 'assistant', content: state.text },
      { role: 'user', content: `按下面的意见改，其它保持不变：${feedback.trim()}` }
    ]
    setHistory(next)
    setFeedback('')
    setState({ status: 'loading' })
    try {
      const res = await callApi(next)
      if (!aliveRef.current) return
      if (!res.ok) {
        setState({ status: 'error', error: res.error })
        return
      }
      setState({ status: 'done', text: String(res.text || '').trim() })
    } catch (err) {
      setState({ status: 'error', error: String(err) })
    }
  }

  const after = state.status === 'done' ? countWords(state.text) : 0

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">
            {title} · {chapter.title}
          </span>
          {skills && skills.length ? <span className="skill-chip">{skills.length} 个技能生效</span> : null}
          {state.status === 'loading' || state.status === 'streaming' ? (
            <button className="btn-ghost" onClick={stop}>
              停止
            </button>
          ) : null}
          <button className="btn-ghost" onClick={onOpenSettings}>
            设置
          </button>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          <div className="refine-top">
            <span className="hint">原文 {srcLen} 字</span>            <span className="hint">目标</span>
            <input
              className="ws-target"
              type="number"
              min="20"
              step="50"
              value={targetLen}
              onChange={(e) => setTargetLen(Number(e.target.value) || srcLen)}
              title="这次处理的目标字数"
            />
            <span className="hint">字</span>
            <span className="hint">改完点「重新生成」按新字数来</span>
          </div>

          <div className="refine-cols">
            <div>
              <p className="hint">原文</p>
              <textarea className="ai-raw" rows={11} readOnly value={selected} />
            </div>
            <div>
              <p className="hint">
                {state.status === 'done'
                  ? `结果 · ${after} 字`
                  : state.status === 'streaming'
                    ? `结果 · ${countWords(state.text)} 字（生成中）`
                    : '结果'}
              </p>
              {state.status === 'loading' ? (
                <textarea className="ai-raw" rows={11} readOnly value="正在改，稍等…" />
              ) : null}
              {state.status === 'streaming' ? (
                <textarea className="ai-raw" rows={11} readOnly value={state.text} />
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
              {state.status === 'done' ? (
                <textarea
                  className="ai-raw"
                  rows={11}
                  value={state.text}
                  onChange={(e) => setState({ status: 'done', text: e.target.value })}
                />
              ) : null}
            </div>
          </div>

          <div className="refine-fb">
            <input
              value={feedback}
              placeholder="不满意就在这里直接说，它会照着改：小萝莉还没出场，删掉；对话太长，只留一句"
              onChange={(e) => setFeedback(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') sendFeedback()
              }}
            />
            <button className="btn" disabled={!feedback.trim() || state.status !== 'done'} onClick={sendFeedback}>
              按这个改
            </button>
          </div>
        </div>

        <div className="dialog-foot">
          <span className="hint">结果可以直接改，改完再替换。</span>
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button
            className="btn"
            disabled={state.status !== 'done'}
            onClick={() => navigator.clipboard.writeText(state.text)}
          >
            复制
          </button>
          <button className="btn" disabled={state.status !== 'done'} onClick={() => setRunId((n) => n + 1)}>
            重新生成
          </button>
          <button
            className="btn primary"
            disabled={state.status !== 'done'}
            onClick={() => {
              onReplace(state.text)
              onClose()
            }}
          >
            替换选中
          </button>
        </div>
      </div>
    </div>
  )
}
