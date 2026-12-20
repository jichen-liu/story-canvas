import { useEffect, useMemo, useState } from 'react'
import AiDetectDialog from './AiDetectDialog.jsx'
import AiWriteDialog from './AiWriteDialog.jsx'
import LibraryDialog from './LibraryDialog.jsx'
import AiRefineDialog from './AiRefineDialog.jsx'
import AiReviewDialog from './AiReviewDialog.jsx'
import { REFINE_MODES, buildSummaryMessages } from '../prose.js'
import { countWords } from '../wordcount.js'

const numOf = (n) => {
  const m = String((n.data && n.data.no) || '').match(/\d+/)
  if (m) return Number(m[0])
  const m2 = String(n.title || '').match(/\d+/)
  return m2 ? Number(m2[0]) : Number.MAX_SAFE_INTEGER
}

export default function WriteView({
  project,
  chapterId,
  onSelect,
  onChange,
  onAdd,
  onDelete,
  settings,
  skills,
  onOpenSettings,
  onTargetChange,
  draft,
  onDraftConsumed,
  onAddScene,
  onAddGoldfinger,
  onAddVillain
}) {
  const [detectOpen, setDetectOpen] = useState(false)
  const [libOpen, setLibOpen] = useState(false)
  const [sel, setSel] = useState(null)
  const [refine, setRefine] = useState(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [fixNote, setFixNote] = useState('')
  const [idea, setIdea] = useState('')
  const [caret, setCaret] = useState(null)

  useEffect(() => {
    setIdea('')
    setSel(null)
    setCaret(null)
  }, [chapterId])

  useEffect(() => {
    if (!draft || !chapterId) return
    if (draft.chapterId !== chapterId) return
    setIdea(draft.idea || '')
    setWriteOpen(true)
    if (onDraftConsumed) onDraftConsumed()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, chapterId])
  const [writeOpen, setWriteOpen] = useState(false)
  const chapters = useMemo(
    () => project.nodes.filter((n) => n.type === 'chapter').slice().sort((a, b) => numOf(a) - numOf(b)),
    [project.nodes]
  )

  const totalWords = useMemo(
    () =>
      chapters.reduce((sum, c) => {
        const cached = (c.data || {}).words
        return sum + (typeof cached === 'number' ? cached : countWords((c.data || {}).body))
      }, 0),
    [chapters]
  )

  const current = chapters.find((c) => c.id === chapterId) || chapters[0] || null

  const clues = useMemo(() => {
    if (!current) return []
    return project.edges
      .map((e) => {
        const otherId = e.source === current.id ? e.target : e.target === current.id ? e.source : null
        return otherId ? project.nodes.find((n) => n.id === otherId) : null
      })
      .filter((n) => n && n.type === 'plot')
  }, [project.edges, project.nodes, current])

  const body = (current && current.data && current.data.body) || ''
  const words = countWords(body)
  const target = Number(project.targetWords) || 3000
  const percent = target > 0 ? Math.min(100, Math.round((words / target) * 100)) : 0

  const summary = (current && current.data && current.data.summary) || ''
  const [summarizing, setSummarizing] = useState(false)
  const [recapMsg, setRecapMsg] = useState('')

  const prevChapter = useMemo(() => {
    if (!current) return null
    const earlier = chapters.filter((c) => numOf(c) < numOf(current))
    return earlier.length ? earlier[earlier.length - 1] : null
  }, [chapters, current])

  const prevRecap = useMemo(() => {
    if (!prevChapter) return ''
    const d = prevChapter.data || {}
    return String(d.summary || d.note || '').trim()
  }, [prevChapter])

  const makeSummary = async () => {
    if (!current || !body.trim() || summarizing) return
    if (!window.api || !window.api.aiGenerate) {
      setRecapMsg('摘要生成只能在桌面端用')
      return
    }
    if (!settings || !settings.baseUrl || !settings.model) {
      setRecapMsg('先填 AI 设置')
      onOpenSettings()
      return
    }
    setSummarizing(true)
    setRecapMsg('')
    try {
      const res = await window.api.aiGenerate({
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
        messages: buildSummaryMessages({
          project,
          chapter: current,
          body,
          rules: (skills || []).map((s) => s.prompt)
        })
      })
      if (!res || !res.ok) {
        setRecapMsg((res && res.error) || '生成失败')
        return
      }
      const text = String(res.text || '').replace(/\s*\n+\s*/g, ' ').trim()
      onChange(current.id, { summary: text })
      setRecapMsg('已存下，写下一章时自动带上')
    } catch (err) {
      setRecapMsg(String(err))
    } finally {
      setSummarizing(false)
    }
  }

  return (
    <main className="write-view">
      <aside className="ws-list">
        <div className="ws-list-head">
          <span>章节 · {totalWords} 字</span>
          <button className="group-add" title="新建章节" onClick={onAdd}>
            +
          </button>
        </div>
        <div className="ws-list-body">
          {chapters.length === 0 ? <p className="hint ws-empty">还没有章节，点 + 新建一章。</p> : null}
          {chapters.map((c) => {
            const cached = (c.data || {}).words
            const w = typeof cached === 'number' ? cached : countWords((c.data || {}).body)
            return (
              <button
                key={c.id}
                className={c.id === (current && current.id) ? 'ws-item is-on' : 'ws-item'}
                onClick={() => onSelect(c.id)}
              >
                <span className="ws-item-title">{c.title}</span>
                <span className="ws-item-meta">
                  {(c.data || {}).status || '未写'} · {w} 字
                </span>
              </button>
            )
          })}
        </div>
      </aside>

      {current ? (
        <section className="ws-main">
          <div className="ws-head">
            <input
              className="ws-title"
              value={current.title}
              onChange={(e) => onChange(current.id, { title: e.target.value })}
            />
            <select
              className="ws-status"
              value={(current.data || {}).status || ''}
              onChange={(e) => onChange(current.id, { status: e.target.value })}
            >
              <option value="">未写</option>
              <option value="草稿">草稿</option>
              <option value="已定稿">已定稿</option>
            </select>
            <input
              className="ws-target"
              type="number"
              min="500"
              step="100"
              value={target}
              onChange={(e) => onTargetChange(Number(e.target.value) || 3000)}
              title="每章目标字数"
            />
            <span className={words >= target ? 'ws-count ok' : 'ws-count'}>
              {words} / {target} 字
            </span>
            <button className="btn-ghost" onClick={() => setLibOpen(true)}>
              参考库
            </button>
            <button className="btn-ghost" onClick={() => setDetectOpen(true)}>
              AI 味检测
            </button>
            <button className="btn-ghost" onClick={() => setWriteOpen(true)}>
              AI 写
            </button>
            <button className="btn-ghost danger" onClick={() => onDelete(current.id)}>
              删除
            </button>
          </div>
          <div className="ws-progress">
            <span
              className={words >= target ? 'ws-bar is-full' : 'ws-bar'}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="ws-idea">
            <textarea
              rows={2}
              value={idea}
              placeholder="这一段想怎么走？写清思路，比如：陈默装听不懂，让长老自己把话说满，最后用一句反问收尾。AI 会照这个思路写，文风沿用上一章。"
              onChange={(e) => setIdea(e.target.value)}
            />
            <button className="btn-ghost" disabled={!idea.trim()} onClick={() => setWriteOpen(true)}>
              按思路写
            </button>
          </div>
          {sel ? (
            <div className="ws-sel-bar">
              <span className="ws-sel-num">已选 {countWords(sel.text)} 字</span>
              {REFINE_MODES.map((m) => (
                <button key={m.key} className="ws-mini" onClick={() => setRefine(m.key)}>
                  {m.title}
                </button>
              ))}
              <span className="hint">AI 只处理选中的这一段</span>
            </div>
          ) : null}
          <textarea
            className="ws-editor"
            value={body}
            placeholder="从这里开始写。写完把状态改成已定稿，再去检查面板过一遍。"
            onChange={(e) => onChange(current.id, { body: e.target.value })}
            onSelect={(e) => {
              const el = e.target
              const s = el.selectionStart
              const en = el.selectionEnd
              setCaret(s)
              if (en - s >= 8) setSel({ start: s, end: en, text: body.slice(s, en) })
              else setSel(null)
            }}
            onClick={(e) => setCaret(e.target.selectionStart)}
            onKeyUp={(e) => setCaret(e.target.selectionStart)}
          />
        </section>
      ) : (
        <section className="ws-main">
          <div className="insp-empty">
            <p>还没有章节</p>
            <p className="hint">点左上角的 + 新建第一章。章节会自动出现在画布的「章节」分组里，也能连到情节节点。</p>
            <button className="btn primary" onClick={onAdd}>
              新建第一章
            </button>
          </div>
        </section>
      )}

      <aside className="ws-clues">
        <div className="ws-clues-head">
          <span>前情提要</span>
          {current ? (
            <button className="ws-mini" disabled={!body.trim() || summarizing} onClick={makeSummary}>
              {summarizing ? '生成中…' : 'AI 生成'}
            </button>
          ) : null}
        </div>
        {current ? (
          <div className="clue-block">
            <textarea
              className="recap-box"
              rows={4}
              value={summary}
              placeholder="这一章发生了什么，一两句话说清。写下一章时会自动带上，AI 就不会忘事。"
              onChange={(e) => onChange(current.id, { summary: e.target.value })}
            />
            {recapMsg ? <div className="hint">{recapMsg}</div> : null}
          </div>
        ) : null}
        {prevChapter && prevRecap ? (
          <div className="clue-block">
            <div className="clue-label">上一章 · {prevChapter.title}</div>
            <div className="clue-text">{prevRecap}</div>
          </div>
        ) : null}

        <div className="ws-clues-head">
          <span>本章线索</span>
          {current ? (
            <button className="ws-mini" onClick={() => setReviewOpen(true)}>
              AI 点评
            </button>
          ) : null}
        </div>
        {current && (current.data || {}).note ? (
          <div className="clue-block">
            <div className="clue-label">本章要点</div>
            <div className="clue-text">{current.data.note}</div>
          </div>
        ) : null}
        {clues.length === 0 ? (
          <p className="hint">这一章还没连到情节节点。回到画布，把章节和情节连起来，这里就会显示目标、反转和钩子。</p>
        ) : (
          clues.map((p) => (
            <div className="clue-block" key={p.id}>
              <div className="clue-title">{p.title}</div>
              {(p.data || {}).goal ? (
                <div className="clue-row">
                  <span className="clue-label">目标</span>
                  <span className="clue-text">{p.data.goal}</span>
                </div>
              ) : null}
              {(p.data || {}).obstacle ? (
                <div className="clue-row">
                  <span className="clue-label">阻碍</span>
                  <span className="clue-text">{p.data.obstacle}</span>
                </div>
              ) : null}
              {(p.data || {}).twist ? (
                <div className="clue-row">
                  <span className="clue-label">反转</span>
                  <span className="clue-text">{p.data.twist}</span>
                </div>
              ) : null}
              {(p.data || {}).hook ? (
                <div className="clue-row hook">
                  <span className="clue-label">钩子</span>
                  <span className="clue-text">{p.data.hook}</span>
                </div>
              ) : null}
            </div>
          ))
        )}
      </aside>

      {reviewOpen && current ? (
        <AiReviewDialog
          project={project}
          chapter={current}
          body={body}
          plots={clues}
          skills={skills}
          settings={settings}
          onOpenSettings={onOpenSettings}
          onApplySuggestion={(s) => {
            setReviewOpen(false)
            setFixNote(s)
          }}
          onClose={() => setReviewOpen(false)}
        />
      ) : null}

      {fixNote && current ? (
        <AiRefineDialog
          project={project}
          chapter={current}
          body={body}
          selected={body}
          mode="polish"
          title="按建议改整章"
          note={fixNote}
          targetLen={countWords(body)}
          skills={skills}
          settings={settings}
          onOpenSettings={onOpenSettings}
          onClose={() => setFixNote('')}
          onReplace={(text) => {
            onChange(current.id, { body: text })
            setFixNote('')
          }}
        />
      ) : null}

      {refine && sel && current ? (
        <AiRefineDialog
          project={project}
          chapter={current}
          body={body}
          selected={sel.text}
          mode={refine}
          title={(REFINE_MODES.find((m) => m.key === refine) || {}).title || '润色'}
          skills={skills}
          settings={settings}
          onOpenSettings={onOpenSettings}
          onClose={() => setRefine(null)}
          onReplace={(text) => {
            onChange(current.id, { body: body.slice(0, sel.start) + text + body.slice(sel.end) })
            setSel(null)
          }}
        />
      ) : null}

      {libOpen ? (
        <LibraryDialog
          onClose={() => setLibOpen(false)}
          onAddScene={onAddScene}
          onAddGoldfinger={onAddGoldfinger}
          onAddVillain={onAddVillain}
        />
      ) : null}

      {detectOpen && current ? (
        <AiDetectDialog text={body} title={current.title} onClose={() => setDetectOpen(false)} />
      ) : null}

      {writeOpen && current ? (
        <AiWriteDialog
          project={project}
          chapter={current}
          existing={body}
          skills={skills}
          settings={settings}
          target={target}
          words={words}
          idea={idea}
          plots={clues}
          onOpenSettings={onOpenSettings}
          onClose={() => setWriteOpen(false)}
          onInsert={(text) => {
            const at = sel ? sel.start : caret === null ? body.length : caret
            const end = sel ? sel.end : at
            onChange(current.id, { body: body.slice(0, at) + text + body.slice(end) })
            setSel(null)
          }}
          insertLabel={
            sel ? '替换选中' : caret !== null && caret < body.length ? '插入到光标处' : '接在末尾'
          }
          onReplace={(text) => onChange(current.id, { body: text })}
        />
      ) : null}
    </main>
  )
}
