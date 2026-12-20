const RULES = [
  {
    id: 'emotion',
    label: '情绪直给',
    re: /(感到|觉得|心中充满|内心涌起|一阵|满是)(愤怒|悲伤|恐惧|喜悦|震惊|失落|无力|委屈|焦急|欣慰)/g,
    tip: '把「他感到愤怒」换成手在抖、话变短、动作变狠。情绪写后果，别写名字。',
    weight: 12
  },
  {
    id: 'adverb',
    label: '解释性副词',
    re: /(缓缓|轻轻|淡淡|默默|静静|深深|微微|慢慢|悄悄)地/g,
    tip: '这层副词是给动作打补丁。删掉之后动作若还看得懂，就该删。',
    weight: 12
  },
  {
    id: 'connect',
    label: '书面连接词',
    re: /(然而|因此|从而|使得|不仅|而且|与此同时|不知不觉|总而言之)/g,
    tip: '人物在心里不会说「因此」。转折靠事件，不靠连词。',
    weight: 10
  },
  {
    id: 'seem',
    label: '仿佛似乎',
    re: /(仿佛|似乎|好像|宛如|恍若)/g,
    tip: '这是不敢下判断的写法。要么写实，要么留白。',
    weight: 8
  },
  {
    id: 'explain',
    label: '事后解释',
    re: /(他知道|她明白|他意识到|他懂了|这一刻|从这一刻起|或许这|也许这)/g,
    tip: '主角刚做完事就来一句解释，读者的判断被抢走了。删。',
    weight: 14
  },
  {
    id: 'dialogtag',
    label: '对话标签单调',
    re: /(说道|问道|答道|回道|低声说|淡淡道|沉声道|开口道)/g,
    tip: '连续几句都是「某某说道」，换动作、换沉默、换不接话。',
    weight: 10
  },
  {
    id: 'dash',
    label: '破折号与省略号',
    re: /——|……/g,
    tip: '一段里三次以上，就是节奏靠符号撑着。',
    weight: 6
  }
]

function paragraphs(text) {
  return String(text || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function stdRatio(nums) {
  if (nums.length < 3) return 1
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length
  if (mean === 0) return 1
  const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length
  return Math.sqrt(variance) / mean
}

export function detectAITaste(raw) {
  const text = String(raw || '')
  const chars = (text.match(/[^\s]/g) || []).length
  if (chars < 200) {
    return { ready: false, chars }
  }

  const findings = []
  let score = 0

  for (const rule of RULES) {
    const matches = text.match(rule.re) || []
    if (matches.length === 0) continue
    const density = (matches.length / chars) * 1000
    if (density < 0.6 && matches.length < 3) continue
    const sample = matches.slice(0, 4).join('、')
    const gain = Math.min(rule.weight, Math.round(density * 4) + 3)
    score += gain
    findings.push({
      id: rule.id,
      label: rule.label,
      count: matches.length,
      sample,
      tip: rule.tip
    })
  }

  const paras = paragraphs(text)
  if (paras.length >= 5) {
    const lens = paras.map((p) => (p.match(/[^\s]/g) || []).length)
    const ratio = stdRatio(lens)
    if (ratio < 0.32) {
      score += 10
      findings.push({
        id: 'para',
        label: '段落长度过于均匀',
        count: paras.length,
        sample: `每段约 ${Math.round(lens.reduce((a, b) => a + b, 0) / lens.length)} 字`,
        tip: '真人会一段三行、一段一句话。刻意拆一段，或让某段只留一句。'
      })
    }
  }

  const sentences = text.split(/[。！？!?]/).map((s) => s.trim()).filter((s) => s.length > 1)
  if (sentences.length >= 8) {
    const lens = sentences.map((s) => (s.match(/[^\s]/g) || []).length)
    if (stdRatio(lens) < 0.42) {
      score += 8
      findings.push({
        id: 'sentence',
        label: '句子长短太齐',
        count: sentences.length,
        sample: `平均 ${Math.round(lens.reduce((a, b) => a + b, 0) / lens.length)} 字一句`,
        tip: '把其中两句并成长句，或者砍成一个词。参差才像人写的。'
      })
    }
  }

  score = Math.max(0, Math.min(100, score))
  const level = score >= 60 ? '机器味重' : score >= 35 ? '有点平' : '像人写的'

  return { ready: true, chars, score, level, findings }
}
