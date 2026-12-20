import { useMemo, useState } from 'react'
import { countWords } from '../wordcount.js'

const LIST_KEY = 'story-canvas-backups'
const AUTO_KEY = 'story-canvas-backup'
const MAX = 12

function readList() {
  try {
    const raw = localStorage.getItem(LIST_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch (_e) {
    return []
  }
}

function stat(project) {
  const nodes = (project && project.nodes) || []
  const chapters = nodes.filter((n) => n.type === 'chapter')
  const words = chapters.reduce((sum, c) => {
    const d = c.data || {}
    return sum + (typeof d.words === 'number' ? d.words : countWords(d.body))
  }, 0)
  return { nodes: nodes.length, chapters: chapters.length, words }
}

function fmtTime(ms) {
  if (!ms) return '时间未知'
  const d = new Date(ms)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function pushBackup(project, filePath) {
  const list = readList()
  const s = stat(project)
  const item = {
    id: `bk_${Date.now().toString(36)}`,
    at: Date.now(),
    name: project.name || '未命名',
    filePath: filePath || '',
    nodes: s.nodes,
    chapters: s.chapters,
    words: s.words,
    project
  }
  const next = [item, ...list].slice(0, MAX)
  localStorage.setItem(LIST_KEY, JSON.stringify(next))
  return next
}

export function listBackups() {
  return readList()
}

export default function BackupDialog({ project, filePath, onRestore, onClose }) {
  const [list, setList] = useState(readList)
  const [msg, setMsg] = useState('')

  const auto = useMemo(() => {
    try {
      const raw = localStorage.getItem(AUTO_KEY)
      if (!raw) return null
      const saved = JSON.parse(raw)
      if (!saved || !saved.project) return null
      const s = stat(saved.project)
      return {
        at: saved.savedAt,
        filePath: saved.filePath || '',
        name: saved.project.name || '未命名',
        ...s,
        project: saved.project
      }
    } catch (_e) {
      return null
    }
  }, [list])

  const backupNow = () => {
    try {
      setList(pushBackup(project, filePath))
      setMsg('已备份当前进度')
    } catch (_e) {
      setMsg('备份失败：本地存储空间不够，先导出一次项目文件再试')
    }
  }

  const remove = (id) => {
    const next = list.filter((x) => x.id !== id)
    setList(next)
    try {
      localStorage.setItem(LIST_KEY, JSON.stringify(next))
    } catch (_e) {
      // 写不进去也不影响当前会话
    }
  }

  const restore = (item, fromFile) => {
    if (!item) return
    const ok = window.confirm(`恢复「${item.name || '未命名'}」（${fmtTime(item.at)}）？当前画布会被替换，建议先点「立即备份」。`)
    if (!ok) return
    onRestore(item.project, fromFile || '')
    onClose()
  }

  const rows = [
    auto
      ? {
          id: 'auto',
          at: auto.at,
          name: auto.name,
          nodes: auto.nodes,
          chapters: auto.chapters,
          words: auto.words,
          filePath: auto.filePath,
          project: auto.project,
          auto: true
        }
      : null,
    ...list
  ].filter(Boolean)

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog wide-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">备份与恢复</span>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          <p className="hint">
            每次改动后会自动存一份最近进度（浏览器本地），另外可以手动打快照。恢复只影响当前画布，不会动磁盘上的文件，直到你手动保存。
          </p>
          {msg ? <p className="hint">{msg}</p> : null}
          <div className="bk-toolbar">
            <button className="btn" onClick={backupNow}>
              立即备份当前
            </button>
            <span className="hint">最多保留 {MAX} 份手动备份</span>
          </div>
          {rows.length === 0 ? (
            <p className="hint">还没有任何备份。</p>
          ) : (
            <div className="bk-list">
              {rows.map((item) => (
                <div className="bk-row" key={item.id}>
                  <div className="bk-main">
                    <div className="bk-title">
                      {item.name}
                      {item.auto ? <span className="bk-tag">最近自动保存</span> : null}
                    </div>
                    <div className="bk-meta">
                      {fmtTime(item.at)} · {item.nodes} 个节点 · {item.chapters} 章 · {item.words} 字
                      {item.filePath ? ` · ${String(item.filePath).split(/[\\/]/).pop()}` : ''}
                    </div>
                  </div>
                  <button className="btn" onClick={() => restore(item, item.filePath)}>
                    恢复
                  </button>
                  {item.auto ? null : (
                    <button className="btn-ghost danger" onClick={() => remove(item.id)}>
                      删除
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dialog-foot">
          <span className="hint">恢复前会先确认一次。</span>
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}
