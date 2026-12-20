const cell = (v) =>
  String(v == null ? '' : v)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim()

const show = (v) => {
  const s = cell(v)
  return s ? s : '—'
}

function table(headers, rows) {
  if (rows.length === 0) return '_暂无数据_'
  const head = `| ${headers.join(' | ')} |`
  const sep = `| ${headers.map(() => '---').join(' | ')} |`
  const body = rows.map((r) => `| ${r.map(show).join(' | ')} |`).join('\n')
  return [head, sep, body].join('\n')
}

function chapterIndex(node) {
  const m = String((node.data && node.data.chapter) || '').match(/\d+/)
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER
}

function connectedNames(project, node, filterTypes) {
  const names = []
  for (const edge of project.edges) {
    const otherId = edge.source === node.id ? edge.target : edge.target === node.id ? edge.source : null
    if (!otherId) continue
    const other = project.nodes.find((n) => n.id === otherId)
    if (!other) continue
    if (filterTypes && !filterTypes.includes(other.type)) continue
    names.push(`${other.title}（${edge.label}）`)
  }
  return names
}

function ofType(project, type) {
  return project.nodes.filter((n) => n.type === type)
}

export function buildCharacterTable(project) {
  const headers = ['名称', '身份', '势力', '境界 / 能力', '性格', '说话腔', '目标', '秘密', '弱点 / 代价']
  const rows = ofType(project, 'character').map((n) => {
    const d = n.data || {}
    return [n.title, d.role, d.faction, d.realm, d.persona, d.voice, d.goal, d.secret, d.weak]
  })
  return table(headers, rows)
}

export function buildForeshadowTable(project) {
  const headers = ['伏笔', '状态', '埋设章', '回收章', '关联', '内容']
  const rows = ofType(project, 'foreshadow').map((n) => {
    const d = n.data || {}
    return [n.title, d.status, d.planted, d.payoffAt, d.link, d.content]
  })
  return table(headers, rows)
}

export function buildOutline(project) {
  const plots = ofType(project, 'plot').slice().sort((a, b) => chapterIndex(a) - chapterIndex(b))
  if (plots.length === 0) return '_暂无情节节点_'

  return plots
    .map((n) => {
      const d = n.data || {}
      const lines = []
      const head = [d.chapter, n.title].filter(Boolean).join(' · ')
      lines.push(`### ${head || n.title}`)
      if (d.kind) lines.push(`- 类型：${d.kind}`)
      if (d.goal) lines.push(`- 目标：${d.goal}`)
      if (d.obstacle) lines.push(`- 阻碍：${d.obstacle}`)
      if (d.twist) lines.push(`- 反转：${d.twist}`)
      if (d.payoff) lines.push(`- 爽点：${d.payoff}`)
      if (d.hook) lines.push(`- 章末钩子：${d.hook}`)
      const cast = connectedNames(project, n, ['character'])
      if (cast.length) lines.push(`- 出场：${cast.join('、')}`)
      const hooks = connectedNames(project, n, ['foreshadow'])
      if (hooks.length) lines.push(`- 相关伏笔：${hooks.join('、')}`)
      if (d.status) lines.push(`- 状态：${d.status}`)
      return lines.join('\n')
    })
    .join('\n\n')
}

export function buildWorld(project) {
  const parts = []

  const factions = ofType(project, 'faction')
  if (factions.length) {
    parts.push('## 势力')
    parts.push(
      table(
        ['名称', '立场', '资源 / 底牌', '掌权者', '与主角关系'],
        factions.map((n) => {
          const d = n.data || {}
          return [n.title, d.stance, d.resource, d.leader, d.relation]
        })
      )
    )
  }

  const locations = ofType(project, 'location')
  if (locations.length) {
    parts.push('## 地点')
    parts.push(
      table(
        ['名称', '所属', '危险度', '特色 / 规则', '首次出现'],
        locations.map((n) => {
          const d = n.data || {}
          return [n.title, d.owner, d.danger, d.feature, d.firstSeen]
        })
      )
    )
  }

  const realms = ofType(project, 'realm').slice().sort((a, b) => {
    const x = Number(String((a.data || {}).order || '').replace(/\D/g, '')) || 999
    const y = Number(String((b.data || {}).order || '').replace(/\D/g, '')) || 999
    return x - y
  })
  if (realms.length) {
    parts.push('## 境界')
    parts.push(
      table(
        ['名称', '层级', '核心特征', '突破条件', '寿元', '代表人物'],
        realms.map((n) => {
          const d = n.data || {}
          return [n.title, d.order, d.core, d.breakthrough, d.lifespan, d.rep]
        })
      )
    )
  }

  const techniques = ofType(project, 'technique')
  if (techniques.length) {
    parts.push('## 功法')
    parts.push(
      table(
        ['名称', '品阶', '属性', '修炼条件', '效果', '弊病 / 代价', '对应境界'],
        techniques.map((n) => {
          const d = n.data || {}
          return [n.title, d.grade, d.element, d.requirement, d.effect, d.flaw, d.level]
        })
      )
    )
  }

  const items = ofType(project, 'item')
  if (items.length) {
    parts.push('## 宝物')
    parts.push(
      table(
        ['名称', '品阶', '形态', '效果', '代价 / 次数', '归属', '首次出现'],
        items.map((n) => {
          const d = n.data || {}
          return [n.title, d.grade, d.form, d.effect, d.cost, d.owner, d.firstSeen]
        })
      )
    )
  }

  const fingers = ofType(project, 'goldenfinger')
  if (fingers.length) {
    parts.push('## 金手指')
    parts.push(
      table(
        ['名称', '流派', '规则', '成长', '代价', '适合题材', '忌'],
        fingers.map((n) => {
          const d = n.data || {}
          return [n.title, d.type, d.rule, d.grow, d.cost, d.fit, d.avoid]
        })
      )
    )
  }

  const chapters = ofType(project, 'chapter')
  if (chapters.length) {
    parts.push('## 章节')
    parts.push(
      table(
        ['章号', '标题', '字数', '状态', '要点'],
        chapters.map((n) => {
          const d = n.data || {}
          return [d.no, n.title, d.words, d.status, d.note]
        })
      )
    )
  }

  return parts.join('\n\n')
}

function header(project, subtitle) {
  return `# ${project.name || '未命名项目'}\n\n> ${subtitle}\n\n> 由 Story Canvas 导出于 ${new Date().toLocaleString('zh-CN')}`
}

export function exportCharacters(project) {
  const content = [header(project, '人物表'), '## 人物', buildCharacterTable(project)].join('\n\n')
  return { filename: `${project.name || 'project'}-人物表.md`, content }
}

export function exportForeshadows(project) {
  const content = [header(project, '伏笔表'), '## 伏笔', buildForeshadowTable(project)].join('\n\n')
  return { filename: `${project.name || 'project'}-伏笔表.md`, content }
}

export function exportOutline(project) {
  const content = [header(project, '情节大纲'), '## 情节大纲', buildOutline(project)].join('\n\n')
  return { filename: `${project.name || 'project'}-大纲.md`, content }
}

export function exportAll(project) {  const blocks = [header(project, '完整设定集')]

  const characters = ofType(project, 'character')
  if (characters.length) {
    blocks.push('## 人物')
    blocks.push(buildCharacterTable(project))
  }

  const world = buildWorld(project)
  if (world) blocks.push(world)

  blocks.push('## 情节大纲')
  blocks.push(buildOutline(project))

  const foreshadows = ofType(project, 'foreshadow')
  if (foreshadows.length) {
    blocks.push('## 伏笔')
    blocks.push(buildForeshadowTable(project))
  }

  return { filename: `${project.name || 'project'}-设定集.md`, content: blocks.join('\n\n') }
}

function chapterNo(node) {
  const raw = (node.data && node.data.no) || node.title || ''
  const m = String(raw).match(/\d+/)
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER
}

function manuscriptBody(project) {
  const chapters = ofType(project, 'chapter')
    .slice()
    .sort((a, b) => chapterNo(a) - chapterNo(b))
    .filter((n) => String((n.data || {}).body || '').trim())

  return chapters.length
    ? chapters.map((n) => `## ${n.title}\n\n${n.data.body.trim()}`).join('\n\n')
    : '_暂无正文_'
}

export function exportManuscript(project) {
  return {
    filename: `${project.name || 'project'}-正文.md`,
    content: [header(project, '正文'), manuscriptBody(project)].join('\n\n')
  }
}

function toBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer)
  const chunk = 0x8000
  let bin = ''
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

// 把导出的 Markdown 转成 Word：标题、列表、引用、表格都保留
async function markdownToDocx(markdown) {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, HeadingLevel } =
    await import('docx')

  const lines = String(markdown || '').split(/\r?\n/)
  const children = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trim()

    if (!line) {
      i += 1
      continue
    }

    if (line.startsWith('|')) {
      const block = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        block.push(lines[i].trim())
        i += 1
      }
      const rows = block
        .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
        .map((l) =>
          l
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim())
        )
      if (rows.length) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: rows.map(
              (cells, r) =>
                new TableRow({
                  tableHeader: r === 0,
                  children: cells.map(
                    (c) =>
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: c, bold: r === 0, size: 20 })] })]
                      })
                  )
                })
            )
          })
        )
        children.push(new Paragraph({ children: [] }))
      }
      continue
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/)
    if (heading) {
      const level =
        heading[1].length === 1
          ? HeadingLevel.HEADING_1
          : heading[1].length === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3
      children.push(new Paragraph({ heading: level, children: [new TextRun({ text: heading[2] })] }))
      i += 1
      continue
    }

    if (line.startsWith('> ')) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line.slice(2), italics: true, color: '888888', size: 18 })]
        })
      )
      i += 1
      continue
    }

    if (line.startsWith('- ')) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: line.slice(2) })] }))
      i += 1
      continue
    }

    children.push(new Paragraph({ children: [new TextRun({ text: line })] }))
    i += 1
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: '微软雅黑', size: 22 },
          paragraph: { spacing: { line: 360 } }
        }
      }
    },
    sections: [{ children }]
  })

  const blob = await Packer.toBlob(doc)
  return toBase64(await blob.arrayBuffer())
}

export async function exportManuscriptDocx(project) {
  const body = manuscriptBody(project)
  const md = `# ${project.name || '未命名项目'}\n\n${body}`
  return {
    filename: `${project.name || 'project'}-正文.docx`,
    base64: await markdownToDocx(md)
  }
}

export async function exportAllDocx(project) {
  const { content } = exportAll(project)
  return {
    filename: `${project.name || 'project'}-设定集.docx`,
    base64: await markdownToDocx(content)
  }
}

export const EXPORTERS = {
  outline: { label: '情节大纲', run: exportOutline },
  manuscript: { label: '正文', run: exportManuscript },
  manuscriptDocx: { label: '正文（Word）', run: exportManuscriptDocx },
  characters: { label: '人物表', run: exportCharacters },
  foreshadows: { label: '伏笔表', run: exportForeshadows },
  all: { label: '全部（设定集）', run: exportAll },
  allDocx: { label: '设定集（Word）', run: exportAllDocx }
}
