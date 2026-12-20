import { countWords } from './wordcount.js'

function numOf(n) {  const raw = (n.data && n.data.no) || n.title || ''
  const m = String(raw).match(/\d+/)
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER
}

const tail = (s, n) => {
  const t = String(s || '').trim()
  return t.length > n ? t.slice(t.length - n) : t
}

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n) + '…' : t
}

const CN_NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }

function cnNumber(s) {
  if (s === '十') return 10
  const teen = String(s).match(/^十([一二三四五六七八九])$/)
  if (teen) return 10 + CN_NUM[teen[1]]
  const tens = String(s).match(/^([一二三四五六七八九])十([一二三四五六七八九])?$/)
  if (tens) return CN_NUM[tens[1]] * 10 + (tens[2] ? CN_NUM[tens[2]] : 0)
  return CN_NUM[s] || 0
}

function rankOf(raw) {
  const s = String(raw || '').trim()
  const digit = s.match(/\d+/)
  if (digit) return Number(digit[0])
  const cn = s.match(/[一二三四五六七八九十]+/)
  return cn ? cnNumber(cn[0]) || Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER
}

function bibleLine(title, bits) {
  const body = bits.filter(Boolean).join('｜')
  return body ? `- ${title}：${body}` : `- ${title}`
}

// 设定圣经：把项目里的境界 / 功法 / 宝物 / 势力 / 地点 / 人物压成一段常驻设定，附在每次请求里
export function buildBible(project, compact) {
  const nodes = (project && project.nodes) || []
  if (!nodes.length) return ''
  const cut = (s, n) => clip(s, compact ? Math.round(n * 0.6) : n)
  const of = (t) => nodes.filter((n) => n.type === t)
  const cap = compact ? 6 : 12

  const blocks = []

  const realms = of('realm').sort((a, b) => rankOf((a.data || {}).order) - rankOf((b.data || {}).order))
  if (realms.length) {
    blocks.push(
      '境界体系（由低到高，不可乱序、不可自创境界名）：\n' +
        realms
          .slice(0, 16)
          .map((n) => {
            const d = n.data || {}
            return bibleLine(n.title, [
              d.order,
              d.core && cut(d.core, 30),
              d.breakthrough && `突破：${cut(d.breakthrough, 40)}`,
              d.lifespan && `寿元${d.lifespan}`
            ])
          })
          .join('\n')
    )
  }

  const techniques = of('technique')
  if (techniques.length) {
    blocks.push(
      '功法：\n' +
        techniques
          .slice(0, cap)
          .map((n) => {
            const d = n.data || {}
            return bibleLine(`${n.title}${d.grade ? `（${d.grade}${d.element ? '·' + d.element : ''}）` : ''}`, [
              d.effect && `效果：${cut(d.effect, 40)}`,
              d.flaw && `弊病：${cut(d.flaw, 24)}`,
              d.level && `对应境界：${d.level}`
            ])
          })
          .join('\n')
    )
  }

  const items = of('item')
  if (items.length) {
    blocks.push(
      '宝物：\n' +
        items
          .slice(0, cap)
          .map((n) => {
            const d = n.data || {}
            return bibleLine(`${n.title}${d.grade ? `（${d.grade}${d.form ? '·' + d.form : ''}）` : ''}`, [
              d.effect && `效果：${cut(d.effect, 36)}`,
              d.cost && `代价：${cut(d.cost, 24)}`,
              d.owner && `归属：${d.owner}`
            ])
          })
          .join('\n')
    )
  }

  const fingers = of('goldenfinger')
  if (fingers.length) {
    blocks.push(
      '金手指（主角的能力，规则和代价都不能写错）：\n' +
        fingers
          .slice(0, 6)
          .map((n) => {
            const d = n.data || {}
            return bibleLine(n.title, [
              d.type,
              d.rule && `规则：${cut(d.rule, 40)}`,
              d.grow && `成长：${cut(d.grow, 28)}`,
              d.cost && `代价：${cut(d.cost, 28)}`
            ])
          })
          .join('\n')
    )
  }

  const factions = of('faction')
  if (factions.length) {
    blocks.push(
      '势力：\n' +
        factions
          .slice(0, cap)
          .map((n) => {
            const d = n.data || {}
            return bibleLine(n.title, [
              d.stance && `立场：${cut(d.stance, 20)}`,
              d.leader && `掌权者：${d.leader}`,
              d.relation && `与主角：${cut(d.relation, 24)}`,
              d.resource && `底牌：${cut(d.resource, 24)}`
            ])
          })
          .join('\n')
    )
  }

  const locations = of('location')
  if (locations.length) {
    blocks.push(
      '地点：\n' +
        locations
          .slice(0, cap)
          .map((n) => {
            const d = n.data || {}
            return bibleLine(n.title, [
              d.owner && `所属：${d.owner}`,
              d.danger && `危险度：${d.danger}`,
              d.feature && cut(d.feature, 36)
            ])
          })
          .join('\n')
    )
  }

  const characters = of('character')
  if (characters.length) {
    blocks.push(
      '人物（身份、境界、腔调都要对得上）：\n' +
        characters
          .slice(0, cap)
          .map((n) => {
            const d = n.data || {}
            return bibleLine(n.title, [
              d.role,
              d.faction && `属${d.faction}`,
              d.realm && `境界：${d.realm}`,
              Array.isArray(d.tags) && d.tags.length ? d.tags.join('、') : '',
              d.persona && `性格：${cut(d.persona, 30)}`,
              d.voice && `腔调：${cut(d.voice, 30)}`,
              d.goal && `目标：${cut(d.goal, 24)}`
            ])
          })
          .join('\n')
    )
  }

  if (!blocks.length) return ''
  const body = blocks.join('\n')
  return `【世界设定·不可违背】\n${body.length > 4000 ? body.slice(0, 4000) + '\n…（设定过长，已截断）' : body}`
}

function linkedPlots(project, chapterId, direct) {
  const ids = new Set()
  for (const e of project.edges) {
    if (e.source === chapterId) ids.add(e.target)
    if (e.target === chapterId) ids.add(e.source)
  }
  const plots = project.nodes.filter((n) => ids.has(n.id) && n.type === 'plot')
  if (plots.length) return plots
  return direct ? [direct] : []
}

function castOf(project, plots) {
  const ids = new Set()
  for (const e of project.edges) {
    const a = plots.some((p) => p.id === e.source)
    const b = plots.some((p) => p.id === e.target)
    if (a) ids.add(e.target)
    if (b) ids.add(e.source)
  }
  return project.nodes.filter((n) => ids.has(n.id) && n.type === 'character')
}

function styleSample(project, currentId) {
  const chapters = project.nodes
    .filter((n) => n.type === 'chapter' && n.id !== currentId)
    .filter((n) => String((n.data || {}).body || '').trim().length > 300)
    .sort((a, b) => numOf(a) - numOf(b))
  if (!chapters.length) return ''
  const last = chapters[chapters.length - 1]
  return `【${last.title}节选】\n${tail(last.data.body, 900)}`
}

// 前情提要：把前面几章的摘要串起来，避免 AI 写到后面忘了前面发生过什么
export function previousRecap(project, chapter, count = 3) {
  const current = numOf(chapter)
  const items = project.nodes
    .filter((n) => n.type === 'chapter' && n.id !== chapter.id)
    .filter((n) => numOf(n) < current)
    .sort((a, b) => numOf(a) - numOf(b))
    .slice(-count)
  const lines = items
    .map((n) => {
      const d = n.data || {}
      const summary = String(d.summary || '').trim()
      const fallback = String(d.note || '').trim() || clip(d.body, 90)
      const text = summary || fallback
      return text ? `- ${n.title}：${text}` : ''
    })
    .filter(Boolean)
  if (!lines.length) return ''
  return `前情提要（已经发生过的事，不要重复写，也不要和它矛盾）：\n${lines.join('\n')}`
}

// 让 AI 用一百字左右概括这一章，存进章节的 summary，后面写新章时当作前情提要
export function buildSummaryMessages({ project, chapter, body, rules }) {
  const d = chapter.data || {}
  const parts = []
  parts.push(`作品：${project.name || '未命名'}`)
  parts.push(`章节：${chapter.title}`)
  if (d.note) parts.push(`本章要点：${d.note}`)
  parts.push(`正文：\n${String(body || '').slice(0, 8000)}`)
  parts.push(
    [
      '任务：给这一章写一段前情提要，八十到一百二十字。',
      '要求：',
      '1. 只写已经发生的事：谁做了什么，结果是什么，留下了什么悬念。',
      '2. 按时间顺序，一到三句话，不分段。',
      '3. 不评价、不抒情、不许出现「本章」「这一章」「接下来」这类字眼。',
      '4. 人名、地名、境界名必须和正文一致。',
      '5. 直接输出这段文字，不要标题、不要解释。'
    ].join('\n')
  )
  const system = [
    '你是中文网络小说的连载助手，擅长把一章内容压成让人一眼看懂的前情提要。只输出提要本身。',
    ...(Array.isArray(rules) && rules.length ? rules : [])
  ].join('\n')
  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') }
  ]
}


const REFINE_TASKS = {
  polish: {
    title: '润色',
    task: '润色下面这段。保留原来的意思、情节和人物动作，只改表达。去掉套话、书面腔和解释性副词，让动作和对话更实。字数控制在原文的 0.9 到 1.1 倍。',
    rule: '不要增加新情节，不要改变事实，不要换人名地名。起止位置必须和原文一致：原文在哪句开始，结果就从哪句开始；原文在哪句停，结果就在哪句停。'
  },
  expand: {
    title: '扩写',
    task: '只把下面这一段本身写细：加动作、加环境、加身体反应，让节奏慢下来。不要往后推进情节，不要交代这段之后发生的任何事。字数扩到原文的 1.6 到 2 倍，少于 1.5 倍算不合格。',
    rule: '只能就现有内容展开，不许新增人物、不许新增转折。开头和结尾必须与原文同一位置对齐——原文最后一句是动作，结果最后一句也必须是同一件事的动作，不许顺势往下写，不许补一个收束。'
  },
  condense: {
    title: '精简',
    task: '把下面这段压短。去掉重复的修饰、删掉可以交给读者脑补的部分。字数压到原文的 0.6 到 0.7 倍。',
    rule: '保留所有关键信息和动作，不许删掉对话里的信息点。起止位置必须和原文一致，不许顺手把结尾也写了。'
  },
  rewrite: {
    title: '改写',
    task: '用另一种方式重写下面这段。句子更短，语气更冷，少用形容词。意思不变，读起来更硬。',
    rule: '不许改变发生了什么，只换说法。起止位置必须和原文一致，不许加结尾。'
  }
}

export function buildRefineMessages({ project, chapter, body, selected, mode, rules, targetLen, extraNote }) {
  const conf = REFINE_TASKS[mode] || REFINE_TASKS.polish
  const start = Math.max(0, body.indexOf(selected))
  const before = start > 0 ? tail(body.slice(0, start), 400) : ''
  const afterFull = start >= 0 ? String(body.slice(start + selected.length)).trim() : ''
  const after = afterFull.slice(0, 80)

  const parts = []
  parts.push(`作品：${project.name || '未命名'}`)
  parts.push(`章节：${chapter.title}`)
  const bible = buildBible(project, true)
  if (bible) parts.push(bible)
  if (before) parts.push(`前文（仅供衔接，不要改写）：\n${before}`)
  parts.push(`需要处理的部分：\n${selected}`)
  if (after) {
    parts.push(
      `后文紧接着的这一句（只用来对齐结尾，不许提前写它的内容，不许让里面的人物提前出场）：\n${after}`
    )
  }
  parts.push(
    [
      `任务：${conf.task}`,
      `限制：${conf.rule}`,
      extraNote
        ? `额外要求，本次必须照做，优先于上面的倍数要求：${String(extraNote).trim()}`
        : '',
      targetLen
        ? `目标字数：${targetLen} 字左右，误差不超过一成。`
        : '目标字数：按上面的倍数要求。',
      '其他要求：',
      '1. 只输出处理后的正文，不要解释、不要标注、不要带「修改后」这类字样。',
      '2. 保持原有的人称和叙事视角。',
      '3. 禁止书面连接词（然而、因此、使得）和解释性副词（缓缓地、淡淡地、深深地）。',
      '4. 对话保留原来的说话腔，不要改成一种腔调。',
      '5. 这是一次局部替换，不是写结尾。禁止出现把段落关掉的句子：于是他明白了、从这一刻起、这一夜注定、一切才刚刚开始、他不知道的是。',
      '6. 不要重复前面已写过的内容，也不要提前写出后面要发生的事。',
      '7. 不许提前使用后文里出现的人物、道具、事件、台词。这一段的出场人物只能是原文这一段里已经出现过的。',
      after
        ? '8. 后面还有正文，你的处理结果必须能直接接回后面那段，最后一句不要落下把话说死的钩子。'
        : '8. 这一段位于全章末尾，可以自然停住，但不要写总结性的感慨句。'
    ].join('\n')
  )

  const system = [
    '你是中文网络小说编辑，擅长改稿不改意。只输出正文，不写任何说明。',
    ...(Array.isArray(rules) && rules.length ? rules : [])
  ].join('\n')

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') }
  ]
}

export function buildReviewMessages({ project, chapter, body, plots, rules }) {
  const d = chapter.data || {}
  const plotLines = (plots || [])
    .map((p) => {
      const pd = p.data || {}
      const bits = []
      if (pd.goal) bits.push(`目标：${pd.goal}`)
      if (pd.obstacle) bits.push(`阻碍：${pd.obstacle}`)
      if (pd.twist) bits.push(`预设反转：${pd.twist}`)
      if (pd.payoff) bits.push(`预设爽点：${pd.payoff}`)
      if (pd.hook) bits.push(`预设钩子：${pd.hook}`)
      return `- ${p.title}｜${bits.join('；')}`
    })
    .join('\n')

  const parts = []
  parts.push(`作品：${project.name || '未命名'}`)
  parts.push(`章节：${chapter.title}`)
  if (d.note) parts.push(`本章要点：${d.note}`)
  const bible = buildBible(project, true)
  if (bible) parts.push(bible)
  if (plotLines) parts.push(`细纲：\n${plotLines}`)
  parts.push(`正文：\n${String(body || '').slice(0, 6000)}`)
  parts.push(
    [
      '任务：以网文责编的口吻评审这一章。',
      '输出严格的 JSON，不要代码块，不要多余文字，格式：',
      '{"twist":["反转一","反转二"],"twistPass":"达标 或 部分达标 或 未达标","twistNote":"为什么","highlights":["亮点一","亮点二"],"comment":"整体评价","suggestions":["建议一","建议二","建议三"]}',
      '要求：',
      '1. twist 必须两点，写这一章实际发生的反转，没有就写「无明显反转」。',
      '2. highlights 最多三点，必须指出具体是哪一段、哪句话起作用。',
      '3. 每条不超过 45 字，禁止「情节精彩」「文笔流畅」这类空话。',
      '4. suggestions 必须可执行，例如「删掉第三段的解释句」「把长老的反应提前一段」。',
      '5. 评价按番茄长篇连载标准：章末有没有钩子、反转是否够劲、信息是否交代清楚。'
    ].join('\n')
  )

  const system = [
    '你是中文网络小说的责任编辑，评审直给，不客套，只说具体问题。只输出 JSON。',
    ...(Array.isArray(rules) && rules.length ? rules : [])
  ].join('\n')

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') }
  ]
}

export const REFINE_MODES = Object.entries(REFINE_TASKS).map(([key, v]) => ({ key, title: v.title }))

export function buildPlanMessages({ project, chapter, body, idea, plots, rules }) {
  const d = chapter.data || {}
  const tailText = tail(body, 800)
  const plotLines = (plots || [])
    .map((p) => {
      const pd = p.data || {}
      return `- ${p.title}${pd.goal ? `｜目标：${pd.goal}` : ''}${pd.hook ? `｜钩子：${pd.hook}` : ''}`
    })
    .join('\n')

  const parts = []
  parts.push(`作品：${project.name || '未命名'}`)
  parts.push(`章节：${chapter.title}`)
  if (plotLines) parts.push(`本章细纲：\n${plotLines}`)

  const recap = previousRecap(project, chapter)
  if (recap) parts.push(recap)
  const bible = buildBible(project, true)
  if (bible) parts.push(bible)
  if (tailText) parts.push(`已经写到的最后一段：\n${tailText}`)
  parts.push(`作者给的思路：\n${String(idea || '').trim()}`)
  parts.push(
    [
      '任务：先别写正文，只把这一段拆成可执行的步骤。',
      '输出四行，每行以固定标签开头，不要编号，不要解释：',
      '承接：上一段停在哪里，这一段第一句要接什么',
      '顺序：这一段按顺序发生哪三到四个动作，用「→」隔开',
      '关键台词：谁说哪句话，这句话起什么作用',
      '收束：这一段最后一句停在哪里，不许把话说死',
      '每条不超过 40 字。必须严格来自作者的思路，不许自己加新情节。'
    ].join('\n')
  )

  const system = [
    '你是中文网络小说的分场编剧，只做拆解，不写正文。输出干净的四行。',
    ...(Array.isArray(rules) && rules.length ? rules : [])
  ].join('\n')

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') }
  ]
}

export function buildProseMessages(project, chapter, existingText, rules, target, idea, plan) {
  const d = chapter.data || {}
  const plots = linkedPlots(project, chapter.id)
  const cast = castOf(project, plots)
  const goal = Number(target) > 0 ? Number(target) : Number(project.targetWords) || 3000
  const done = countWords(existingText)
  const gap = Math.max(0, goal - done)

  const parts = []
  parts.push(`作品：${project.name || '未命名'}`)
  const titleLine = `本章：${chapter.title}${
    d.no && !String(chapter.title).includes(String(d.no)) ? `（第${d.no}章）` : ''
  }`
  parts.push(titleLine)
  if (d.note) parts.push(`本章要点：${d.note}`)

  const recap = previousRecap(project, chapter)
  if (recap) parts.push(recap)

  const bible = buildBible(project)
  if (bible) parts.push(bible)

  if (plots.length) {
    parts.push(
      '本章要写的戏：\n' +
        plots
          .map((p) => {
            const pd = p.data || {}
            const lines = [`- ${p.title}`]
            if (pd.goal) lines.push(`  目标：${pd.goal}`)
            if (pd.obstacle) lines.push(`  阻碍：${pd.obstacle}`)
            if (pd.twist) lines.push(`  反转：${pd.twist}`)
            if (pd.payoff) lines.push(`  爽点：${pd.payoff}`)
            if (pd.hook) lines.push(`  章末钩子：${pd.hook}`)
            return lines.join('\n')
          })
          .join('\n')
    )
  } else {
    parts.push('本章没有关联的情节节点，请按本章要点自行组织。')
  }

  if (cast.length) {
    parts.push(
      '出场人物：\n' +
        cast
          .map((c) => {
            const cd = c.data || {}
            const bits = []
            if (cd.role) bits.push(`身份：${cd.role}`)
            if (Array.isArray(cd.tags) && cd.tags.length) bits.push(`性格标签：${cd.tags.join('、')}`)
            if (cd.persona) bits.push(`性格：${cd.persona}`)
            if (cd.voice) bits.push(`说话腔：${cd.voice}`)
            if (cd.goal) bits.push(`目标：${cd.goal}`)
            if (cd.secret) bits.push(`秘密：${cd.secret}`)
            return `- ${c.title}：${bits.join('；')}`
          })
          .join('\n')
    )
  }

  const open = project.nodes
    .filter((n) => n.type === 'foreshadow' && (n.data || {}).status === '未回收')
    .slice(0, 5)
  if (open.length) {
    parts.push(`未回收伏笔（本章不必全用，但别写反）：\n${open.map((n) => `- ${n.title}`).join('\n')}`)
  }

  const sample = styleSample(project, chapter.id)
  if (sample) parts.push(`文风样本，照这个语气和节奏写：\n${sample}`)

  if (existingText && existingText.trim()) {
    parts.push(`已经写好的内容（接着往下写，不要重复）：\n${tail(existingText, 1200)}`)
  }

  if (plan && String(plan).trim()) {
    parts.push(
      `写作计划（必须逐条落实，顺序不能乱，不许自己增删步骤）：\n${String(plan).trim()}`
    )
  }
  if (idea && String(idea).trim()) {
    parts.push(
      `本次必须照着下面这段思路写，不许换方向、不许省掉其中任何一步：\n${String(idea).trim()}\n如果这段思路和上面的细纲冲突，以思路为准。`
    )
  }

  const task = existingText && existingText.trim() ? '续写下面的情节' : '写出本章开头'
  const take = gap > 0 ? Math.min(1300, Math.max(800, Math.round(gap / 2))) : 1000
  parts.push(
    [
      `全章目标 ${goal} 字，现在已写 ${done} 字，还差 ${gap} 字。`,
      `任务：${task}，本次写 ${Math.max(700, take - 150)} 到 ${take + 150} 字。`,
      '要求：',
      '1. 只输出正文，不要标题、不要章节号、不要任何解释和括号备注。',
      '2. 直接从上一句的情绪和场景接下去，不要重新交代背景。',
      '3. 短句为主，段落长短错落，允许一句话成段。',
      '4. 对话必须有动作或神态垫着，不要连着几段都是「他说」「她问」。',
      '5. 禁止书面连接词（然而、因此、使得）和解释性副词（缓缓地、淡淡地、深深地）。',
      '6. 不写总结句，不写「他明白了」「这一刻」这类事后解释。',
      '7. 不编造与上面设定冲突的人名、地名、境界。',
      '8. 不要写结尾收束，留出后面继续写的空间。',
      '9. 第一句必须直接承接上文最后一句，不许重新交代场景、时间、人物来历。',
      '10. 只写计划里列出的动作，不许自己加支线、加新人物、加回忆。',
      '11. 严格遵守上面的世界设定：境界高低、功法效果、宝物代价、势力立场、人物身份都不能写错；设定里没写的东西不要自己发明。'
    ].join('\n')
  )

  const system = [
    '你是中文网络小说写手，写仙侠玄幻，文风干净利落，能用动作交代情绪。只输出正文，不写解释。',
    ...(Array.isArray(rules) && rules.length ? rules : [])
  ].join('\n')

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') }
  ]
}
