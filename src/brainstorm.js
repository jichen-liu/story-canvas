function numOf(n) {
  const raw = (n.data && n.data.no) || n.title || ''
  const m = String(raw).match(/\d+/)
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER
}

export function buildAdvanceMessages({ project, rules }) {
  const plots = project.nodes
    .filter((n) => n.type === 'plot')
    .sort((a, b) => numOf(a) - numOf(b))
  const recent = plots.slice(-6)
  const titles = plots.map((p) => p.title).slice(-30)

  const chars = project.nodes
    .filter((n) => n.type === 'character')
    .slice(0, 8)
    .map((c) => {
      const d = c.data || {}
      const bits = []
      if (d.role) bits.push(d.role)
      if (Array.isArray(d.tags) && d.tags.length) bits.push(d.tags.join('、'))
      if (d.goal) bits.push(`目标：${d.goal}`)
      if (d.secret) bits.push(`秘密：${d.secret}`)
      return `- ${c.title}：${bits.join('；')}`
    })

  const open = project.nodes.filter(
    (n) => n.type === 'foreshadow' && (n.data || {}).status === '未回收'
  )

  const parts = []
  parts.push(`作品：${project.name || '未命名'}`)
  if (recent.length) {
    parts.push(
      `最近的情节（按顺序）：\n${recent
        .map((p) => {
          const d = p.data || {}
          const line = [`- ${p.title}`]
          if (d.goal) line.push(`目标：${d.goal}`)
          if (d.twist) line.push(`反转：${d.twist}`)
          if (d.hook) line.push(`钩子：${d.hook}`)
          return line.join('｜')
        })
        .join('\n')}`
    )
  }
  if (chars.length) parts.push(`主要人物：\n${chars.join('\n')}`)
  if (open.length) {
    parts.push(`未回收的伏笔：\n${open.map((n) => `- ${n.title}`).join('\n')}`)
  }
  if (titles.length) parts.push(`已经写过的情节（不要重复这些）：\n${titles.join('、')}`)

  parts.push(
    [
      '任务：给出接下来可以写的 4 个剧情方案，方向必须各不相同，且不能重复上面已经写过的情节。',
      '输出严格的 JSON，不要代码块，不要多余文字，格式：',
      '{"options":[{"title":"不超过10字的情节名","event":"一句话说清发生了什么","why":"为什么现在该写这个","payoff":"爽点","twist":"反转","hook":"章末钩子","cast":["涉及的人名"]}]}',
      '要求：',
      '1. 四条分别走：主线推进、人物关系、回收伏笔、出乎意料的一条。',
      '2. 每条都要有代价或后患，不许写成一路顺利。',
      '3. twist 必须是真正的翻转，不许把「发现敌人很强」当反转。',
      '4. hook 必须制造新问题，不许总结。',
      '5. cast 只能填上面人物里出现过的名字。'
    ].join('\n')
  )

  const system = [
    '你是中文玄幻长篇的策划，擅长做局和反转。给方案要具体、能落地，不写空话。只输出 JSON。',
    ...(Array.isArray(rules) && rules.length ? rules : [])
  ].join('\n')

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') }
  ]
}

export function parseOptions(raw) {
  const text = String(raw || '').trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try {
      const obj = JSON.parse(text.slice(start, end + 1))
      if (Array.isArray(obj.options)) return obj.options
    } catch {
      /* 落到纯文本 */
    }
  }
  return null
}
