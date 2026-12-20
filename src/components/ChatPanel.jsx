import { useEffect, useRef, useState } from 'react'
import { buildChatMessages, parseChatReply, describeOps } from '../chat.js'
import { streamGenerate } from '../ai.js'

const EXAMPLES = [
  '帮我加三个人物，连到「雷劫穿越」这条情节上',
  '这个世界的雷劫为什么一直追着主角？给我三个自洽的解释',
  '把云岚宗那条线的势力立场改成和主角敌对，并补两处伏笔'
]

export default function ChatPanel({
  open,
  project,
  selected,
  settings,
  onApplyOps,
  onOpenSettings,
  onClose
}) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const aliveRef = useRef(true)
  const listRef = useRef(null)
  const abortRef = useRef('')
  const seqRef = useRef(0)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages])

  const patchMessage = (id, patch) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)))

  const send = async (text) => {
    const content = String(text || input).trim()
    if (!content || busy) return
    if (!settings || !settings.baseUrl || !settings.model) {
      setErr('先在 AI 设置里填接口地址和模型')
      return
    }
    setErr('')
    setInput('')
    setBusy(true)

    const history = messages
      .filter((m) => m.content && !m.error)
      .map((m) => ({ role: m.role, content: m.content }))
      .slice(-8)

    seqRef.current += 1
    const replyId = `a_${seqRef.current}`
    setMessages((prev) => [
      ...prev,
      { id: `u_${seqRef.current}`, role: 'user', content },
      { id: replyId, role: 'assistant', content: '', streaming: true }
    ])

    try {
      const res = await streamGenerate({
        settings,
        messages: buildChatMessages({ project, selected, history, input: content }),
        onDelta: (d) => {
          if (!aliveRef.current) return
          setMessages((prev) =>
            prev.map((m) => (m.id === replyId ? { ...m, content: m.content + d } : m))
          )
        },
        onRequestId: (id) => {
          abortRef.current = id
        }
      })
      if (!aliveRef.current) return
      if (!res || !res.ok) {
        patchMessage(replyId, {
          streaming: false,
          error: (res && res.error) || '生成失败',
          content: ''
        })
        return
      }
      const parsed = parseChatReply(res.text)
      patchMessage(replyId, {
        streaming: false,
        content: parsed.reply || '（没有说清楚，换个说法再试一次）',
        ops: parsed.ops
      })
    } catch (e) {
      if (aliveRef.current) patchMessage(replyId, { streaming: false, error: String(e), content: '' })
    } finally {
      if (aliveRef.current) setBusy(false)
    }
  }

  const stop = () => {
    if (abortRef.current && window.api && window.api.aiAbort) {
      window.api.aiAbort({ id: abortRef.current })
    }
  }

  const run = (message) => {
    const res = onApplyOps(message.ops || [])
    const parts = []
    if (res.added) parts.push(`新建 ${res.added}`)
    if (res.edges) parts.push(`连线 ${res.edges}`)
    if (res.updated) parts.push(`修改 ${res.updated}`)
    if (res.deleted) parts.push(`删除 ${res.deleted}`)
    if (res.failed) parts.push(`跳过 ${res.failed}`)
    patchMessage(message.id, { applied: true, ignored: false, appliedText: parts.join(' · ') || '没有可执行的改动' })
  }

  if (!open) return null

  return (
    <aside className="chat-drawer is-open">
      <div className="chat-head">
        <span className="chat-title">
          <span className="chat-dot" />
          AI 对话
        </span>
        <span className="chat-sub">说一句话就能改画布</span>
        <button
          className="btn-ghost"
          onClick={() => {
            setMessages([])
            setErr('')
          }}
        >
          清空
        </button>
        <button className="btn-ghost" onClick={onClose}>
          收起
        </button>
      </div>

      <div className="chat-body" ref={listRef}>
        {messages.length === 0 ? (
          <div className="chat-empty">
            <p className="chat-empty-title">可以这样跟它说</p>
            {EXAMPLES.map((ex) => (
              <button key={ex} className="chat-example" onClick={() => send(ex)}>
                {ex}
              </button>
            ))}
            <p className="hint">
              它会读你画布上的设定和节点；要改画布时，会先把改动列出来，你点执行才真正生效。
            </p>
          </div>
        ) : null}

        {messages.map((m) => (
          <div key={m.id} className={m.role === 'user' ? 'chat-msg user' : 'chat-msg ai'}>
            <div className="chat-bubble">
              {m.error ? <span className="chat-error">{m.error}</span> : m.content || (m.streaming ? '…' : '')}
            </div>
            {m.ops && m.ops.length ? (
              <div className="chat-ops">
                <div className="chat-ops-head">
                  <span>准备做这些改动</span>
                  <span className="chat-ops-count">{m.ops.length} 步</span>
                </div>
                {describeOps(m.ops, project).map((d, i) => (
                  <div className="chat-op" key={i}>
                    <span className={`chat-op-kind k-${d.kind}`}>{d.kind}</span>
                    <span className="chat-op-text">{d.text}</span>
                  </div>
                ))}
                {m.applied ? (
                  <p className="chat-op-done">已执行：{m.appliedText}</p>
                ) : m.ignored ? (
                  <p className="chat-op-done">已忽略</p>
                ) : (
                  <div className="chat-ops-actions">
                    <button className="btn primary" onClick={() => run(m)}>
                      执行
                    </button>
                    <button className="btn" onClick={() => patchMessage(m.id, { ignored: true })}>
                      忽略
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ))}
        {err ? <p className="chat-error">{err}</p> : null}
      </div>

      <div className="chat-foot">
        <textarea
          rows={3}
          value={input}
          placeholder="比如：帮我加三个人物，并把他们都连到「雷劫穿越」上"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
        />
        <div className="chat-foot-row">
          <span className="hint">
            {selected ? `选中：${selected.title}` : '未选中节点'} · Enter 发送
          </span>
          {busy ? (
            <button className="btn" onClick={stop}>
              停止
            </button>
          ) : null}
          <button className="btn" onClick={onOpenSettings}>
            设置
          </button>
          <button className="btn primary" disabled={busy || !input.trim()} onClick={() => send()}>
            {busy ? '思考中…' : '发送'}
          </button>
        </div>
      </div>
    </aside>
  )
}
