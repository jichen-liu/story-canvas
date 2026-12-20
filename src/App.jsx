import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ReactFlow, Background, Controls, MiniMap } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  LAYERS,
  TYPES,
  emptyProject,
  newEntity,
  normalizeProject,
  sampleProject,
  uid
} from './schema.js'
import { runChecks } from './checks.js'
import { EXPORTERS } from './exporters.js'
import { TEMPLATES } from './templates/index.js'
import { isConfigured, loadSettings, saveSettings } from './ai.js'
import { SKILLS } from './skills.js'
import { countWords } from './wordcount.js'
import EntityNode from './components/EntityNode.jsx'
import Sidebar from './components/Sidebar.jsx'
import Inspector from './components/Inspector.jsx'
import CheckPanel from './components/CheckPanel.jsx'
import AiDialog from './components/AiDialog.jsx'
import SettingsDialog from './components/SettingsDialog.jsx'
import WriteView from './components/WriteView.jsx'
import PlotAdvanceDialog from './components/PlotAdvanceDialog.jsx'
import FlowEdge from './components/FlowEdge.jsx'
import SearchDialog from './components/SearchDialog.jsx'
import BackupDialog from './components/BackupDialog.jsx'
import ChatPanel from './components/ChatPanel.jsx'
import { applyCanvasOps } from './chat.js'

const nodeTypes = { entity: EntityNode }
const edgeTypes = { flow: FlowEdge }
const BACKUP_KEY = 'story-canvas-backup'

function restore() {
  try {
    const raw = localStorage.getItem(BACKUP_KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      if (saved && saved.project && Array.isArray(saved.project.nodes) && saved.project.nodes.length) {
        return {
          project: normalizeProject(saved.project),
          filePath: saved.filePath || null
        }
      }
    }
  } catch (_e) {
    // 备份损坏时退回示例项目
  }
  return { project: sampleProject(), filePath: null }
}

export default function App() {
  const [boot] = useState(restore)
  const [project, setProject] = useState(boot.project)
  const [filePath, setFilePath] = useState(boot.filePath)
  const [dirty, setDirty] = useState(false)
  const [layer, setLayer] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [rightTab, setRightTab] = useState('inspect')
  const [exportOpen, setExportOpen] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [settings, setSettings] = useState(loadSettings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [advanceOpen, setAdvanceOpen] = useState(false)
  const [draft, setDraft] = useState(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [view, setView] = useState('canvas')
  const [chapterId, setChapterId] = useState(null)
  const [activeSkills, setActiveSkills] = useState([])
  const [skillOrder, setSkillOrder] = useState(() => {
    const allIds = SKILLS.map((s) => s.id)
    try {
      const raw = localStorage.getItem('story-canvas-skill-order')
      const saved = raw ? JSON.parse(raw) : []
      const kept = Array.isArray(saved) ? saved.filter((id) => allIds.includes(id)) : []
      return kept.concat(allIds.filter((id) => !kept.includes(id)))
    } catch (_e) {
      return allIds
    }
  })
  const [status, setStatus] = useState('')
  const flowRef = useRef(null)

  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 2400)
    return () => clearTimeout(timer)
  }, [status])

  // Ctrl+F 全文查找，Ctrl+J 叫出 AI 对话
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const key = String(e.key).toLowerCase()
      if (key === 'f') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (key === 'j') {
        e.preventDefault()
        setChatOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          BACKUP_KEY,
          JSON.stringify({ project, filePath, savedAt: Date.now() })
        )
      } catch (_e) {
        // 本地备份写不进去就算了，不影响正常使用
      }
      if (filePath && window.api) {
        window.api
          .save({ filePath, data: project })
          .then((res) => {
            if (res) setDirty(false)
          })
          .catch(() => {})
      }
    }, 1500)
    return () => clearTimeout(timer)
  }, [project, filePath])

  const mutate = useCallback((updater) => {
    setProject((p) => updater(p))
    setDirty(true)
  }, [])

  const issues = useMemo(() => runChecks(project), [project])
  const errorCount = issues.filter((i) => i.level === 'error').length

  const visibleNodes = useMemo(() => {
    if (layer === 'all') return project.nodes
    const conf = LAYERS.find((l) => l.id === layer)
    return project.nodes.filter((n) => conf.types.includes(n.type))
  }, [project.nodes, layer])

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes])

  const rfNodes = useMemo(
    () =>
      visibleNodes.map((n) => ({
        id: n.id,
        type: 'entity',
        position: { x: n.x, y: n.y },
        selected: n.id === selectedId,
        data: { entity: n }
      })),
    [visibleNodes, selectedId]
  )

  const rfEdges = useMemo(
    () =>
      project.edges
        .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
        .map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          type: 'flow'
        })),
    [project.edges, visibleIds]
  )

  const onNodesChange = useCallback(
    (changes) => {
      const moved = changes.filter((c) => c.type === 'position' && c.position)
      if (moved.length === 0) return
      const map = new Map(moved.map((c) => [c.id, c.position]))
      mutate((p) => ({
        ...p,
        nodes: p.nodes.map((n) =>
          map.has(n.id) ? { ...n, x: map.get(n.id).x, y: map.get(n.id).y } : n
        )
      }))
    },
    [mutate]
  )

  const onConnect = useCallback(
    (conn) => {
      mutate((p) => ({
        ...p,
        edges: [
          ...p.edges,
          {
            id: `e_${Date.now().toString(36)}`,
            source: conn.source,
            target: conn.target,
            label: '关联'
          }
        ]
      }))
    },
    [mutate]
  )

  const onNodesDelete = useCallback(
    (deleted) => {
      const ids = new Set(deleted.map((d) => d.id))
      mutate((p) => ({
        ...p,
        nodes: p.nodes.filter((n) => !ids.has(n.id)),
        edges: p.edges.filter((e) => !ids.has(e.source) && !ids.has(e.target))
      }))
      setSelectedId((cur) => (cur && ids.has(cur) ? null : cur))
    },
    [mutate]
  )

  const onEdgesDelete = useCallback(
    (deleted) => {
      const ids = new Set(deleted.map((d) => d.id))
      mutate((p) => ({ ...p, edges: p.edges.filter((e) => !ids.has(e.id)) }))
    },
    [mutate]
  )

  const addEntity = useCallback(
    (type) => {
      const sameType = project.nodes.filter((n) => n.type === type).length
      const node = newEntity(type, sameType)
      node.title = `${TYPES[type].label}${sameType + 1}`
      mutate((p) => ({ ...p, nodes: [...p.nodes, node] }))
      setLayer('all')
      setSelectedId(node.id)
      setRightTab('inspect')
    },
    [mutate, project.nodes]
  )

  const patchEntity = useCallback(
    (patch) => {
      if (!selectedId) return
      mutate((p) => ({
        ...p,
        nodes: p.nodes.map((n) => (n.id === selectedId ? { ...n, ...patch } : n))
      }))
    },
    [mutate, selectedId]
  )

  const setField = useCallback(
    (key, value) => {
      if (!selectedId) return
      mutate((p) => ({
        ...p,
        nodes: p.nodes.map((n) =>
          n.id === selectedId ? { ...n, data: { ...n.data, [key]: value } } : n
        )
      }))
    },
    [mutate, selectedId]
  )

  const deleteSelected = useCallback(() => {
    if (!selectedId) return
    const ids = new Set([selectedId])
    mutate((p) => ({
      ...p,
      nodes: p.nodes.filter((n) => !ids.has(n.id)),
      edges: p.edges.filter((e) => !ids.has(e.source) && !ids.has(e.target))
    }))
    setSelectedId(null)
  }, [mutate, selectedId])

  const pickIssue = useCallback(
    (issue) => {
      if (!issue.nodeId) return
      const node = project.nodes.find((n) => n.id === issue.nodeId)
      if (!node) return
      setLayer('all')
      setSelectedId(node.id)
      if (flowRef.current) {
        flowRef.current.setCenter(node.x + 95, node.y + 36, { zoom: 1, duration: 400 })
      }
    },
    [project.nodes]
  )

  const save = useCallback(
    async (saveAs) => {
      if (!window.api) {
        setStatus('浏览器环境无法保存到本地')
        return
      }
      const res = await window.api.save({ filePath: saveAs ? null : filePath, data: project })
      if (res) {
        setFilePath(res.filePath)
        setDirty(false)
        setStatus('已保存')
      }
    },
    [project, filePath]
  )

  const openProject = useCallback(async () => {
    if (!window.api) {
      setStatus('浏览器环境无法读取本地文件')
      return
    }
    const res = await window.api.open()
    if (res) {
      setProject(normalizeProject(res.data))
      setFilePath(res.filePath)
      setDirty(false)
      setSelectedId(null)
      setStatus('已打开')
    }
  }, [])

  const createNew = useCallback(() => {
    setProject(emptyProject())
    setFilePath(null)
    setDirty(false)
    setSelectedId(null)
    setRightTab('inspect')
    setStatus('已新建空项目')
  }, [])

  const loadSample = useCallback(() => {
    setProject(sampleProject())
    setFilePath(null)
    setDirty(true)
    setSelectedId(null)
    setStatus('已载入示例项目')
  }, [])

  const insertTemplate = useCallback(
    (templateId) => {
      setTemplateOpen(false)
      const tpl = TEMPLATES.find((t) => t.id === templateId)
      if (!tpl) return

      const maxX = project.nodes.reduce((m, n) => Math.max(m, n.x), 0)
      const anchorX = project.nodes.length ? maxX + 320 : 160
      const anchorY = 140

      const keyToId = new Map()
      const newNodes = tpl.nodes.map((item) => {
        const id = uid()
        keyToId.set(item.key, id)
        return {
          id,
          type: item.type || 'plot',
          title: item.title,
          subtitle: '',
          x: anchorX + (item.col || 0) * 280,
          y: anchorY + (item.row || 0) * 190,
          data: { ...item.data }
        }
      })

      const newEdges = tpl.edges
        .map((e) => ({
          id: uid('e'),
          source: keyToId.get(e.from),
          target: keyToId.get(e.to),
          label: e.label || '后续'
        }))
        .filter((e) => e.source && e.target)

      mutate((p) => ({
        ...p,
        nodes: [...p.nodes, ...newNodes],
        edges: [...p.edges, ...newEdges]
      }))
      setLayer('all')
      setSelectedId(newNodes[0] ? newNodes[0].id : null)
      setRightTab('inspect')
      setStatus(`已插入「${tpl.name}」：${newNodes.length} 个节点`)
      setTimeout(() => {
        if (flowRef.current) flowRef.current.fitView({ duration: 400, padding: 0.15 })
      }, 60)
    },
    [mutate, project.nodes]
  )

  const addPlotFromIdea = useCallback(
    (opt, write) => {
      const nodes = project.nodes
      const maxX = nodes.reduce((m, n) => Math.max(m, n.x), 0)
      const baseX = nodes.length ? maxX + 320 : 160
      const plotY = 260
      const created = []
      const newEdges = []

      const plotId = uid()
      created.push({
        id: plotId,
        type: 'plot',
        title: opt.title || '新情节',
        subtitle: '',
        x: baseX,
        y: plotY,
        data: {
          kind: '推进',
          goal: opt.event || '',
          obstacle: '',
          twist: opt.twist || '',
          payoff: opt.payoff || '',
          hook: opt.hook || '',
          chapter: '',
          status: '未写'
        }
      })

      const cast = Array.isArray(opt.cast) ? opt.cast.filter(Boolean) : []
      const byName = new Map(
        nodes.filter((n) => n.type === 'character').map((n) => [String(n.title).trim(), n])
      )
      let newChars = 0
      let ci = 0
      for (const raw of cast) {
        const name = String(raw).trim()
        if (!name) continue
        let ch = byName.get(name)
        if (!ch) {
          ch = {
            id: uid(),
            type: 'character',
            title: name,
            subtitle: '',
            x: baseX + ci * 260,
            y: plotY - 210,
            data: { role: '待补', tags: [], persona: '', voice: '', goal: '', secret: '', weak: '' }
          }
          created.push(ch)
          byName.set(name, ch)
          newChars += 1
          ci += 1
        }
        newEdges.push({ id: uid('e'), source: ch.id, target: plotId, label: '出场' })
      }

      const chapters = nodes.filter((n) => n.type === 'chapter')
      const maxNo = chapters.reduce((m, c) => Math.max(m, Number((c.data || {}).no) || 0), 0)
      const no = maxNo + 1
      const chapterId = uid()
      created.push({
        id: chapterId,
        type: 'chapter',
        title: `第${no}章`,
        subtitle: '',
        x: baseX + 60,
        y: plotY + 220,
        data: {
          no: String(no),
          status: '未写',
          note: opt.event || '',
          body: '',
          words: 0,
          hook: opt.hook || ''
        }
      })
      newEdges.push({ id: uid('e'), source: plotId, target: chapterId, label: '成文' })

      const prev = nodes
        .filter((n) => n.type === 'plot')
        .reduce((best, n) => (!best || n.x > best.x ? n : best), null)
      if (prev) newEdges.push({ id: uid('e'), source: prev.id, target: plotId, label: '后续' })

      mutate((p) => ({
        ...p,
        nodes: [...p.nodes, ...created],
        edges: [...p.edges, ...newEdges]
      }))
      if (write) {
        setView('write')
        setChapterId(chapterId)
        setDraft({ chapterId, idea: opt.event || '', title: opt.title || '' })
        setAdvanceOpen(false)
        setStatus(`已建好第${no}章，正在按这个建议起稿`)
        return
      }
      setLayer('all')
      setSelectedId(plotId)
      setRightTab('inspect')
      setAdvanceOpen(false)
      setStatus(
        `已加入：1 情节、${newChars ? `${newChars} 个新人物` : '人物复用已有'}、1 章节，均已连好`
      )
      setTimeout(() => {
        if (flowRef.current) flowRef.current.fitView({ duration: 400, padding: 0.2 })
      }, 60)
    },
    [mutate, project.nodes]
  )

  const doExport = useCallback(
    async (key) => {
      setExportOpen(false)
      if (!window.api) {
        setStatus('浏览器环境无法导出到本地')
        return
      }
      const item = EXPORTERS[key]
      try {
        const out = await item.run(project)
        const res = out.base64
          ? await window.api.saveBuffer({ defaultPath: out.filename, base64: out.base64 })
          : await window.api.saveText({ defaultPath: out.filename, content: out.content })
        if (res) setStatus(`已导出：${res.filePath.split(/[\\/]/).pop()}`)
      } catch (err) {
        setStatus(`导出失败：${String((err && err.message) || err)}`)
      }
    },
    [project]
  )

  const placeLibraryNode = useCallback(
    (type, title, data, hint) => {
      const maxX = project.nodes.reduce((m, n) => Math.max(m, n.x), 0)
      const colX = project.nodes.length ? maxX + 320 : 160
      const inCol = project.nodes.filter((n) => n.x === colX).length
      const node = {
        id: uid(),
        type,
        title: title || '未命名',
        subtitle: '',
        x: colX,
        y: 160 + inCol * 190,
        data
      }
      mutate((p) => ({ ...p, nodes: [...p.nodes, node] }))
      setLayer('all')
      setSelectedId(node.id)
      setRightTab('inspect')
      setStatus(hint)
    },
    [mutate, project.nodes]
  )

  const addSceneToCanvas = useCallback(
    (genre, scene) => {
      if (!genre || !scene) return
      placeLibraryNode(
        'plot',
        scene.name,
        {
          kind: '',
          goal: scene.beat || '',
          obstacle: '',
          twist: '',
          payoff: '',
          hook: scene.hook || '',
          chapter: '',
          status: '未写',
          avoid: scene.avoid || ''
        },
        `已把「${scene.name}」加到画布，可在右侧补目标和钩子`
      )
    },
    [placeLibraryNode]
  )

  const addGoldfingerToCanvas = useCallback(
    (item) => {
      if (!item) return
      placeLibraryNode(
        'goldenfinger',
        item.name,
        {
          type: item.type || '',
          rule: item.rule || '',
          grow: item.grow || '',
          cost: item.cost || '',
          fit: item.fit || '',
          avoid: item.avoid || ''
        },
        `已把金手指「${item.name}」加到画布，设定圣经会带上它`
      )
    },
    [placeLibraryNode]
  )

  const addVillainToCanvas = useCallback(
    (item) => {
      if (!item) return
      placeLibraryNode(
        'character',
        item.name,
        {
          role: item.role || '',
          faction: '',
          realm: '',
          tags: ['反派'],
          persona: item.motive || '',
          voice: item.voice || '',
          goal: item.use || '',
          secret: '',
          weak: '',
          motive: item.motive || '',
          exit: item.exit || '',
          avoid: item.avoid || ''
        },
        `已把反派「${item.name}」加到画布，动机和说话腔都填好了`
      )
    },
    [placeLibraryNode]
  )

  const selected = project.nodes.find((n) => n.id === selectedId) || null
  const fileName = filePath ? filePath.split(/[\\/]/).pop() : '未保存'

  const openAI = useCallback(() => {
    if (!window.api) {
      setStatus('AI 扩写只能在桌面端使用')
      return
    }
    if (!isConfigured(settings)) {
      setSettingsOpen(true)
      setStatus('先填接口地址和模型名')
      return
    }
    if (!selectedId) return
    setAiOpen(true)
  }, [settings, selectedId])

  const applyAI = useCallback(
    (values) => {
      if (!selectedId) return
      mutate((p) => ({
        ...p,
        nodes: p.nodes.map((n) =>
          n.id === selectedId ? { ...n, data: { ...n.data, ...values } } : n
        )
      }))
      setStatus(`已应用 ${Object.keys(values).length} 个字段`)
    },
    [mutate, selectedId]
  )

  const commitSettings = useCallback((next) => {
    setSettings(next)
    saveSettings(next)
    setSettingsOpen(false)
    setStatus('AI 设置已保存')
  }, [])

  const restoreBackup = useCallback((rawProject, rawFilePath) => {
    setProject(normalizeProject(rawProject))
    setFilePath(rawFilePath || null)
    setDirty(true)
    setSelectedId(null)
    setRightTab('inspect')
    setStatus('已恢复备份')
  }, [])

  const applyReplacedNodes = useCallback(
    (nodes) => {
      mutate((p) => ({ ...p, nodes }))
    },
    [mutate]
  )

  const runCanvasOps = useCallback(
    (ops) => {
      const { project: next, result } = applyCanvasOps(project, ops)
      if (result.added || result.edges || result.updated || result.deleted) {
        setProject(next)
        setDirty(true)
        setLayer('all')
        if (result.firstId) setSelectedId(result.firstId)
        const parts = []
        if (result.added) parts.push(`新建 ${result.added}`)
        if (result.edges) parts.push(`连线 ${result.edges}`)
        if (result.updated) parts.push(`修改 ${result.updated}`)
        if (result.deleted) parts.push(`删除 ${result.deleted}`)
        setStatus(`AI 已改画布：${parts.join(' · ')}`)
        if (result.added) {
          setTimeout(() => {
            if (flowRef.current) flowRef.current.fitView({ duration: 400, padding: 0.2 })
          }, 60)
        }
      }
      return result
    },
    [project]
  )

  const updateChapter = useCallback(
    (id, patch) => {
      mutate((p) => ({
        ...p,
        nodes: p.nodes.map((n) => {
          if (n.id !== id) return n
          const { title, ...dataPatch } = patch
          const data = { ...n.data, ...dataPatch }
          if ('body' in dataPatch) {
            data.words = countWords(dataPatch.body)
          }
          return { ...n, title: title === undefined ? n.title : title, data }
        })
      }))
    },
    [mutate]
  )

  const addChapter = useCallback(() => {
    const count = project.nodes.filter((n) => n.type === 'chapter').length
    const no = count + 1
    const node = {
      id: uid(),
      type: 'chapter',
      title: `第${no}章`,
      subtitle: '',
      x: 160 + (count % 4) * 280,
      y: 780 + Math.floor(count / 4) * 180,
      data: { no: String(no), status: '草稿' }
    }
    mutate((p) => ({ ...p, nodes: [...p.nodes, node] }))
    setChapterId(node.id)
    setView('write')
    setStatus(`已新建第${no}章`)
  }, [mutate, project.nodes])

  const toggleSkill = useCallback((id) => {
    setActiveSkills((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  const activeSkillDefs = useMemo(
    () => SKILLS.filter((s) => activeSkills.includes(s.id)),
    [activeSkills]
  )

  const orderedSkills = useMemo(
    () => skillOrder.map((id) => SKILLS.find((s) => s.id === id)).filter(Boolean),
    [skillOrder]
  )

  const reorderSkills = useCallback((fromId, toId) => {
    setSkillOrder((prev) => {
      const next = prev.filter((id) => id !== fromId)
      const at = next.indexOf(toId)
      next.splice(at === -1 ? next.length : at, 0, fromId)
      localStorage.setItem('story-canvas-skill-order', JSON.stringify(next))
      return next
    })
  }, [])

  const deleteChapter = useCallback(    (id) => {
      mutate((p) => ({
        ...p,
        nodes: p.nodes.filter((n) => n.id !== id),
        edges: p.edges.filter((e) => e.source !== id && e.target !== id)
      }))
      setChapterId(null)
    },
    [mutate]
  )

  return (
    <div className="app">
      <header className="topbar">
        <span className="logo">Story Canvas</span>
        <input
          className="project-name"
          value={project.name}
          onChange={(e) => {
            const name = e.target.value
            mutate((p) => ({ ...p, name }))
          }}
        />
        {dirty ? <span className="dirty" title="有未保存的改动" /> : null}

        <div className="layer-tabs view-tabs">
          <button
            className={view === 'canvas' ? 'tab is-on' : 'tab'}
            onClick={() => setView('canvas')}
          >
            画布
          </button>
          <button
            className={view === 'write' ? 'tab is-on' : 'tab'}
            onClick={() => setView('write')}
          >
            正文
          </button>
        </div>

        <div className="spacer" />
        <span className="file-name">{fileName}</span>
        <span className="autosave-hint">{filePath ? '自动保存' : '未保存到文件'}</span>

        <button className="btn" onClick={() => setAdvanceOpen(true)}>
          推剧情
        </button>

        <button className={chatOpen ? 'btn is-open' : 'btn'} onClick={() => setChatOpen((v) => !v)}>
          AI 对话
        </button>

        <div className="menu-wrap">
          <button
            className={templateOpen ? 'btn is-open' : 'btn'}
            onClick={() => setTemplateOpen(!templateOpen)}
          >
            模板
          </button>
          {templateOpen ? (
            <>
              <div className="menu-backdrop" onClick={() => setTemplateOpen(false)} />
              <div className="menu wide">
                {TEMPLATES.map((t) => (
                  <button key={t.id} className="menu-item" onClick={() => insertTemplate(t.id)}>
                    <span className="mi-title">{t.name}</span>
                    <span className="mi-sub">
                      {t.nodes.length} 个节点 · {t.description}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="menu-wrap">
          <button className={exportOpen ? 'btn is-open' : 'btn'} onClick={() => setExportOpen(!exportOpen)}>
            导出
          </button>
          {exportOpen ? (
            <>
              <div className="menu-backdrop" onClick={() => setExportOpen(false)} />
              <div className="menu">
                {Object.entries(EXPORTERS).map(([key, item]) => (
                  <button key={key} className="menu-item" onClick={() => doExport(key)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="menu-wrap">
          <button
            className={toolsOpen ? 'btn is-open' : 'btn'}
            onClick={() => setToolsOpen(!toolsOpen)}
          >
            更多
          </button>
          {toolsOpen ? (
            <>
              <div className="menu-backdrop" onClick={() => setToolsOpen(false)} />
              <div className="menu wide">
                <div className="menu-label">项目</div>
                <button
                  className="menu-item"
                  onClick={() => {
                    setToolsOpen(false)
                    createNew()
                  }}
                >
                  新建项目
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    setToolsOpen(false)
                    openProject()
                  }}
                >
                  打开项目…
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    setToolsOpen(false)
                    loadSample()
                  }}
                >
                  载入示例项目
                </button>

                <div className="menu-label">AI</div>
                <button
                  className="menu-item"
                  onClick={() => {
                    setToolsOpen(false)
                    setSettingsOpen(true)
                  }}
                >
                  AI 设置
                </button>

                <div className="menu-label">工具</div>
                <button
                  className="menu-item"
                  onClick={() => {
                    setToolsOpen(false)
                    setSearchOpen(true)
                  }}
                >
                  <span className="mi-title">全文查找替换</span>
                  <span className="mi-sub">人物名、地名、境界名一次改干净（Ctrl+F）</span>
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    setToolsOpen(false)
                    setBackupOpen(true)
                  }}
                >
                  <span className="mi-title">备份与恢复</span>
                  <span className="mi-sub">找回之前的进度，或手动打一份快照</span>
                </button>
              </div>
            </>
          ) : null}
        </div>

        <button className="btn primary" onClick={() => save(false)}>
          保存
        </button>
      </header>

      {view === 'write' ? (
        <WriteView
          project={project}
          chapterId={chapterId}
          onSelect={setChapterId}
          onChange={updateChapter}
          onAdd={addChapter}
          onDelete={deleteChapter}
          settings={settings}
          skills={activeSkillDefs}
          onOpenSettings={() => setSettingsOpen(true)}
          onTargetChange={(v) => mutate((p) => ({ ...p, targetWords: v }))}
          draft={draft}
          onDraftConsumed={() => setDraft(null)}
          onAddScene={addSceneToCanvas}
          onAddGoldfinger={addGoldfingerToCanvas}
          onAddVillain={addVillainToCanvas}
        />
      ) : (
        <main className="body">
        <Sidebar
          nodes={project.nodes}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onAdd={addEntity}
          activeSkills={activeSkills}
          onToggleSkill={toggleSkill}
          skills={orderedSkills}
          onReorderSkills={reorderSkills}
        />

        <section className="canvas-wrap">
          <div className="canvas-toolbar">
            {LAYERS.map((l) => (
              <button
                key={l.id}
                className={layer === l.id ? 'ctab is-on' : 'ctab'}
                onClick={() => setLayer(l.id)}
              >
                {l.label}
              </button>
            ))}
          </div>
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onInit={(instance) => {
              flowRef.current = instance
            }}
            onNodesChange={onNodesChange}
            onConnect={onConnect}
            onNodesDelete={onNodesDelete}
            onEdgesDelete={onEdgesDelete}
            onNodeClick={(_e, node) => setSelectedId(node.id)}
            onPaneClick={() => setSelectedId(null)}
            fitView
            minZoom={0.2}
            maxZoom={1.8}
            deleteKeyCode={['Delete', 'Backspace']}
          >
            <Background gap={20} size={1} color="#e4e7ec" />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable nodeColor={(n) => TYPES[n.data.entity.type].accent} />
          </ReactFlow>
        </section>

        <aside className="right-col">
          <div className="right-tabs">
            <button
              className={rightTab === 'inspect' ? 'rtab is-on' : 'rtab'}
              onClick={() => setRightTab('inspect')}
            >
              属性
            </button>
            <button
              className={rightTab === 'checks' ? 'rtab is-on' : 'rtab'}
              onClick={() => setRightTab('checks')}
            >
              检查
              {issues.length ? (
                <span className={errorCount ? 'rtab-count is-error' : 'rtab-count'}>
                  {issues.length}
                </span>
              ) : null}
            </button>
          </div>
          <div className="right-body">
            {rightTab === 'inspect' ? (
              <Inspector
                entity={selected}
                onPatch={patchEntity}
                onField={setField}
                onDelete={deleteSelected}
                onAI={openAI}
              />
            ) : (
              <CheckPanel issues={issues} onPick={pickIssue} />
            )}
          </div>
        </aside>
        </main>
      )}

      {settingsOpen ? (
        <SettingsDialog
          settings={settings}
          onSave={commitSettings}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}

      {advanceOpen ? (
        <PlotAdvanceDialog
          project={project}
          settings={settings}
          skills={activeSkillDefs}
          onPick={addPlotFromIdea}
          onClose={() => setAdvanceOpen(false)}
          onOpenSettings={() => {
            setAdvanceOpen(false)
            setSettingsOpen(true)
          }}
        />
      ) : null}

      {aiOpen && selected ? (
        <AiDialog
          node={selected}
          project={project}
          settings={settings}
          skills={activeSkillDefs}
          onApply={applyAI}
          onClose={() => setAiOpen(false)}
          onOpenSettings={() => {
            setAiOpen(false)
            setSettingsOpen(true)
          }}
        />
      ) : null}

      {searchOpen ? (
        <SearchDialog project={project} onApply={applyReplacedNodes} onClose={() => setSearchOpen(false)} />
      ) : null}

      {backupOpen ? (
        <BackupDialog
          project={project}
          filePath={filePath}
          onRestore={restoreBackup}
          onClose={() => setBackupOpen(false)}
        />
      ) : null}

      <ChatPanel
        open={chatOpen}
        project={project}
        selected={selected}
        settings={settings}
        onApplyOps={runCanvasOps}
        onOpenSettings={() => setSettingsOpen(true)}
        onClose={() => setChatOpen(false)}
      />

      {status ? (
        <div className="toast" onClick={() => setStatus('')}>
          {status}
        </div>
      ) : null}
    </div>
  )
}
