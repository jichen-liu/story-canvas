import { TYPES } from './schema.js'
import { countWords } from './wordcount.js'

const ORDER = { error: 0, warn: 1, info: 2 }

function text(v) {
  return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim()
}

/**
 * 对项目做结构与逻辑自查。规则针对网文长篇最常见的翻车点：
 * 伏笔埋了忘收、定稿章缺钩子、角色说话腔没定、章号撞车、孤立设定。
 */
export function runChecks(project) {
  const issues = []
  const nodes = project.nodes || []
  const edges = project.edges || []

  const add = (level, title, detail, nodeId) => {
    issues.push({ id: `c${issues.length}`, level, title, detail, nodeId })
  }

  const linkedIds = new Set()
  for (const e of edges) {
    linkedIds.add(e.source)
    linkedIds.add(e.target)
  }

  // 1. 名称与重名
  const seenName = new Map()
  for (const n of nodes) {
    const name = text(n.title)
    if (!name) {
      add('error', '实体没有名称', `${TYPES[n.type].label}节点缺少名称，导出时会变成空白`, n.id)
      continue
    }
    const key = `${n.type}:${name}`
    if (seenName.has(key)) {
      add('warn', `重名：${name}`, `两个${TYPES[n.type].label}用了同一个名字，正文里容易指代不清`, n.id)
    } else {
      seenName.set(key, n.id)
    }
  }

  // 2. 伏笔
  for (const n of nodes) {
    if (n.type !== 'foreshadow') continue
    const d = n.data || {}
    const status = text(d.status)
    if (status === '未回收' && text(d.payoffAt)) {
      add('error', `伏笔状态矛盾：${n.title}`, '状态是「未回收」，却已经填了回收章', n.id)
    }
    if (status === '已回收' && !text(d.payoffAt)) {
      add('error', `伏笔缺回收章：${n.title}`, '状态是「已回收」，但没写回收章，后面查不了账', n.id)
    }
    if (!text(d.planted)) {
      add('warn', `伏笔没写埋设章：${n.title}`, '埋设章为空，时间一长就说不清是几时埋的', n.id)
    }
    if (status === '未回收' && !text(d.content)) {
      add('warn', `伏笔内容为空：${n.title}`, '只写了标题，回收时容易忘原本埋的是什么', n.id)
    }
    if (!linkedIds.has(n.id)) {
      add('info', `伏笔没挂到情节：${n.title}`, '没有任何连线，回收时可能想不起该在哪一章用', n.id)
    }
  }

  // 3. 情节
  for (const n of nodes) {
    if (n.type !== 'plot') continue
    const d = n.data || {}
    const status = text(d.status)
    if (!text(d.chapter) && status !== '未写') {
      add('warn', `情节没定章节：${n.title}`, '没有对应章节，大纲排不出先后顺序', n.id)
    }
    if (status === '已定稿') {
      if (!text(d.hook)) add('error', `定稿缺章末钩子：${n.title}`, '你的规矩是每章结尾必须有钩子', n.id)
      if (!text(d.goal)) add('warn', `定稿缺目标：${n.title}`, '没有场景目标，容易写成流水账', n.id)
      if (!text(d.obstacle)) add('warn', `定稿缺阻碍：${n.title}`, '没有阻碍就没有冲突', n.id)
    }
    if (status === '细纲' && !text(d.twist)) {
      add('info', `细纲缺反转：${n.title}`, '按三章一小反转的节奏，这里应该安排一个反转', n.id)
    }
  }

  // 4. 人物
  for (const n of nodes) {
    if (n.type !== 'character') continue
    const d = n.data || {}
    if (!text(d.voice)) add('info', `人物缺说话腔：${n.title}`, '没定腔调，对白容易几个角色一个味', n.id)
    if (!text(d.goal)) add('info', `人物缺目标：${n.title}`, '没有目标的人物不会主动行动', n.id)
  }

  // 5. 章节
  const chapterNo = new Map()
  for (const n of nodes) {
    if (n.type !== 'chapter') continue
    const no = text(n.data && n.data.no)
    if (!no) {
      add('warn', `章节没写章号：${n.title}`, '', n.id)
    } else if (chapterNo.has(no)) {
      add('error', `章号重复：${no}`, `「${chapterNo.get(no)}」和「${n.title}」用了同一个章号`, n.id)
    } else {
      chapterNo.set(no, n.title)
    }
    if (text(n.data && n.data.status) === '已定稿' && !text(n.data && n.data.body)) {
      add('error', `定稿章没有正文：${n.title}`, '状态是已定稿，正文却是空的', n.id)
    }
    if (text(n.data && n.data.status) === '已定稿' && text(n.data && n.data.body)) {
      const goal = Number(project.targetWords) || 3000
      const len = countWords(n.data.body)
      if (len < goal * 0.85) {
        add('warn', `字数不足：${n.title}`, `定稿 ${len} 字，目标 ${goal} 字`, n.id)
      }
    }
  }

  // 5. 修炼体系：境界、功法、宝物
  for (const n of nodes) {
    const d = n.data || {}
    if (n.type === 'realm') {
      if (!text(d.core)) add('warn', `境界缺核心特征：${n.title}`, '没写这一境和上一境的差别，写战斗时无从下手', n.id)
      if (!text(d.breakthrough)) add('warn', `境界缺突破条件：${n.title}`, '不写怎么突破，后面只能靠「忽然悟了」糊过去', n.id)
    }
    if (n.type === 'technique') {
      if (!text(d.flaw)) add('warn', `功法没有代价：${n.title}`, '只写效果不写弊病，主角会越打越顺，读者会腻', n.id)
      if (!text(d.effect)) add('info', `功法缺效果：${n.title}`, '没写能干什么，连不上具体战斗场面', n.id)
    }
    if (n.type === 'item') {
      if (text(d.effect) && !text(d.cost)) {
        add('warn', `宝物没有代价：${n.title}`, '有作用却没用几次的限制，后面容易变成想用就用', n.id)
      }
      if (!text(d.owner)) add('info', `宝物没写归属：${n.title}`, '不知道在谁手上，后续争夺写起来会含糊', n.id)
    }
  }

  // 6. 孤立节点
  for (const n of nodes) {
    if (linkedIds.has(n.id)) continue
    if (n.type === 'chapter') continue
    add('info', `孤立节点：${n.title}`, '没有和其他实体连线，确认是否漏挂关系', n.id)
  }

  issues.sort((a, b) => ORDER[a.level] - ORDER[b.level])
  return issues
}

export function summarize(issues) {
  return {
    error: issues.filter((i) => i.level === 'error').length,
    warn: issues.filter((i) => i.level === 'warn').length,
    info: issues.filter((i) => i.level === 'info').length
  }
}
