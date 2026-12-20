import { useEffect, useMemo, useRef, useState } from 'react'
import { buildProseMessages, buildPlanMessages } from '../prose.js'
import { streamGenerate } from '../ai.js'
import { countWords } from '../wordcount.js'

const MAX_ROUNDS = 3

export default function AiWriteDialog({
  project,
  chapter,
  existing,
  plots,
  skills,
  settings,
  target,
  words,
  idea,
  insertLabel,
  onInsert,
  onReplace,
  onClose,
  onOpenSettings
}) {
  const [parts, setParts] = useState([])
  const [state, setState] = useState({ status: 'loading' })
  const [auto, setAuto] = useState(false)
  const [runId, setRunId] = useState(0)
  const [plan, setPlan] = useState('')
  const [live, setLive] = useState('')
  const planRef = useRef('')
  const historyRef = useRef([])
  const abortRef = useRef('')
  const [feedback, setFeedback] = useState('')
  const aliveRef = useRef(true)

  const hasText = Boolean(existing && existing.trim())
  const goal = Number(target) || 3000
  const full = useMemo(() => parts.join('\n\n'), [parts])
  const nowWords = (Number(words) || 0) + countWords(full)
  const gap = Math.max(0, goal - nowWords)

  const base = useMemo(() => [existing || '', ...parts].filter(Boolean).join('\n\n'), [existing, parts])

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  useEffect(() => {
    let alive = true

    const run = async () => {
      const rulePrompts = (skills || []).map((s) => s.prompt)
      const call = (messages) =>
        window.api.aiGenerate({
          baseUrl: settings.baseUrl,
          apiKey: settings.apiKey,
          model: settings.model,
          messages
        })
      // 正文用流式，句子一句一句滚出来，等不及的时候能点停止保住已生成的部分
      const stream = async (messages) => {
        let acc = ''
        setLive('')
        const res = await streamGenerate({
          settings,
          messages,
          onDelta: (d) => {
            acc += d
            if (alive) setLive(acc)
          },
          onRequestId: (id) => {
            abortRef.current = id
          }
        })
        if (alive) setLive('')
        if (!res.ok && res.error === '已停止生成' && acc.trim()) return { ok: true, text: acc }
        return res
      }

      try {
        setState({ status: idea && !planRef.current ? 'planning' : 'loading' })

        if (idea && String(idea).trim() && !planRef.current) {
          const planRes = await call(
            buildPlanMessages({ project, chapter, body: base, idea, plots, rules: rulePrompts })
          )
          if (!alive) return
          if (planRes.ok) {
            const planText = String(planRes.text || '').trim()
            planRef.current = planText
            setPlan(planText)
          }
          setState({ status: 'loading' })
        }

        const messages = buildProseMessages(project, chapter, base, rulePrompts, target, idea, planRef.current)
        const res = await stream(messages)
        if (!alive) return
        if (!res.ok) {
          setState({ status: 'error', error: res.error })
          return
        }
        const text = String(res.text || '').trim()
        const nextParts = [...parts, text]
        historyRef.current = messages
        setParts(nextParts)
        setState({ status: 'done', text })

        if (auto) {
          const total = (Number(words) || 0) + countWords(nextParts.join(''))
          if (nextParts.length < MAX_ROUNDS && total < goal * 0.95) {
            setTimeout(() => {
              if (aliveRef.current) setRunId((n) => n + 1)
            }, 400)
          }
        }
      } catch (err) {
        if (alive) setState({ status: 'error', error: String(err) })
      }
    }

    run()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId])

  const continueAuto = () => {
    setAuto(true)
    setRunId((n) => n + 1)
  }

  const sendFeedback = async () => {
    const note = feedback.trim()
    if (!note || !parts.length) return
    setFeedback('')
    setState({ status: 'loading' })
    const next = [
      ...(historyRef.current || []),
      { role: 'assistant', content: full },
      {
        role: 'user',
        content: `上面这一版有问题。按下面的意见重写这一段，其它要求全部保持不变：\n${note}`
      }
    ]
    try {
      let acc = ''
      setLive('')
      const res = await streamGenerate({
        settings,
        messages: next,
        onDelta: (d) => {
          acc += d
          if (aliveRef.current) setLive(acc)
        },
        onRequestId: (id) => {
          abortRef.current = id
        }
      })
      setLive('')
      if (!res.ok && !(res.error === '已停止生成' && acc.trim())) {
        setState({ status: 'error', error: res.error })
        return
      }
      const text = String((res.ok ? res.text : acc) || '').trim()
      historyRef.current = next
      setParts([text])
      setState({ status: 'done', text })
    } catch (err) {
      setState({ status: 'error', error: String(err) })
    }
  }

  const stop = () => {
    if (abortRef.current && window.api && window.api.aiAbort) {
      window.api.aiAbort({ id: abortRef.current })
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">
            AI 写正文 · {chapter.title}
            {hasText ? '（续写）' : '（起稿）'}
          </span>
          {skills && skills.length ? <span className="skill-chip">{skills.length} 个技能生效</span> : null}
          {state.status === 'loading' ? (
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
          <p className="hint">
            目标 {goal} 字，现在 {nowWords} 字，还差 {gap} 字。
            {parts.length ? ` 已生成 ${parts.length} 段。` : ''}
            {auto ? ' 自动补写中，达标或满 3 段会停。' : ''}
          </p>
          {idea && String(idea).trim() ? (
            <p className="hint">按思路写：{String(idea).trim().slice(0, 80)}{String(idea).trim().length > 80 ? '…' : ''}</p>
          ) : null}

          {state.status === 'planning' ? (
            <p className="hint">先把这一步拆开来看：接哪、做什么、停在哪。</p>
          ) : null}
          {state.status === 'loading' ? (
            <p className="hint">正在写第 {parts.length + 1} 段，可能要等半分钟到两分钟。</p>
          ) : null}

          {plan ? (
            <details className="plan-box">
              <summary>这一步的拆解（AI 先想再写）</summary>
              <pre>{plan}</pre>
            </details>
          ) : null}

          {live ? (
            <div className="ai-live">
              <p className="hint">正在生成，边写边显示（{countWords(live)} 字）</p>
              <textarea className="ai-raw" rows={12} readOnly value={(parts.length ? full + '\n\n' : '') + live} />
            </div>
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

          {parts.length ? (
            <>
              <textarea className="ai-raw" rows={16} readOnly value={full} />
              <p className="hint">
                这是草稿，不是成稿。先通读一遍再插入，觉得不对就重试——同一段多生成几次，挑最像人写的。
              </p>
              <div className="refine-fb">
                <input
                  value={feedback}
                  placeholder="哪里不对直接打字说：小萝莉这时候还没出现，删掉她；或者：句子太长，拆短"
                  onChange={(e) => setFeedback(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') sendFeedback()
                  }}
                />
                <button
                  className="btn"
                  disabled={!feedback.trim() || state.status === 'loading'}
                  onClick={sendFeedback}
                >
                  按这个改
                </button>
              </div>
            </>
          ) : null}
        </div>

        <div className="dialog-foot">
          {parts.length ? <span className="hint">{nowWords} / {goal} 字</span> : null}
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            取消
          </button>
          {parts.length ? (
            <button className="btn" onClick={() => navigator.clipboard.writeText(full)}>
              复制
            </button>
          ) : null}
          {parts.length && hasText ? (
            <button
              className="btn"
              onClick={() => {
                onReplace(full)
                onClose()
              }}
            >
              替换全文
            </button>
          ) : null}
          {state.status === 'done' && gap > 0 && parts.length < MAX_ROUNDS ? (
            <button className="btn" onClick={continueAuto}>
              自动补到达标
            </button>
          ) : null}
          <button
            className="btn primary"
            disabled={!parts.length}
            onClick={() => {
              onInsert(full)
              onClose()
            }}
          >
            {insertLabel || (hasText ? '接在末尾' : '插入正文')}
          </button>
        </div>
      </div>
    </div>
  )
}
