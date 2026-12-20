export const TYPES = {
  character: {
    label: '人物',
    accent: '#2563eb',
    fields: [
      { key: 'role', label: '身份', kind: 'text' },
      { key: 'faction', label: '所属势力', kind: 'text' },
      { key: 'realm', label: '境界 / 能力', kind: 'text' },
      { key: 'tags', label: '性格标签', kind: 'tags' },
      { key: 'persona', label: '性格', kind: 'textarea' },
      { key: 'voice', label: '说话腔', kind: 'textarea' },
      { key: 'goal', label: '目标', kind: 'text' },
      { key: 'secret', label: '秘密', kind: 'text' },
      { key: 'weak', label: '弱点 / 代价', kind: 'text' }
    ]
  },
  faction: {
    label: '势力',
    accent: '#7c3aed',
    fields: [
      { key: 'stance', label: '立场', kind: 'text' },
      { key: 'resource', label: '资源 / 底牌', kind: 'text' },
      { key: 'leader', label: '掌权者', kind: 'text' },
      { key: 'relation', label: '与主角关系', kind: 'text' }
    ]
  },
  location: {
    label: '地点',
    accent: '#0d9488',
    fields: [
      { key: 'owner', label: '所属', kind: 'text' },
      { key: 'danger', label: '危险度', kind: 'select', options: ['低', '中', '高', '极危'] },
      { key: 'feature', label: '特色 / 规则', kind: 'textarea' },
      { key: 'firstSeen', label: '首次出现', kind: 'text' }
    ]
  },
  plot: {
    label: '情节',
    accent: '#ea580c',
    fields: [
      {
        key: 'kind',
        label: '类型',
        kind: 'select',
        options: ['开篇', '入门考核', '秘境', '宗门大比', '夺宝', '追杀', '日常', '反转', '卷末高潮']
      },
      { key: 'goal', label: '目标', kind: 'text' },
      { key: 'obstacle', label: '阻碍', kind: 'text' },
      { key: 'twist', label: '反转', kind: 'text' },
      { key: 'payoff', label: '爽点', kind: 'text' },
      { key: 'hook', label: '章末钩子', kind: 'text' },
      { key: 'chapter', label: '对应章节', kind: 'text' },
      { key: 'status', label: '状态', kind: 'select', options: ['未写', '细纲', '草稿', '已定稿'] }
    ]
  },
  foreshadow: {
    label: '伏笔',
    accent: '#db2777',
    fields: [
      { key: 'content', label: '内容', kind: 'textarea' },
      { key: 'planted', label: '埋设章', kind: 'text' },
      { key: 'payoffAt', label: '回收章', kind: 'text' },
      { key: 'status', label: '状态', kind: 'select', options: ['未回收', '已回收', '已废弃'] },
      { key: 'link', label: '关联人物 / 物品', kind: 'text' }
    ]
  },
  chapter: {
    label: '章节',
    accent: '#475569',
    fields: [
      { key: 'no', label: '章号', kind: 'text' },
      { key: 'words', label: '字数', kind: 'text' },
      { key: 'status', label: '状态', kind: 'select', options: ['未写', '草稿', '已定稿'] },
      { key: 'note', label: '本章要点', kind: 'textarea' }
    ]
  },
  realm: {
    label: '境界',
    accent: '#b45309',
    fields: [
      { key: 'order', label: '层级（第几境）', kind: 'text' },
      { key: 'core', label: '核心特征', kind: 'text' },
      { key: 'breakthrough', label: '突破条件', kind: 'textarea' },
      { key: 'lifespan', label: '寿元', kind: 'text' },
      { key: 'rep', label: '代表人物', kind: 'text' }
    ]
  },
  technique: {
    label: '功法',
    accent: '#059669',
    fields: [
      { key: 'grade', label: '品阶', kind: 'select', options: ['凡阶', '黄阶', '玄阶', '地阶', '天阶'] },
      { key: 'element', label: '属性', kind: 'text' },
      { key: 'requirement', label: '修炼条件', kind: 'textarea' },
      { key: 'effect', label: '效果', kind: 'textarea' },
      { key: 'flaw', label: '弊病 / 代价', kind: 'textarea' },
      { key: 'level', label: '对应境界', kind: 'text' }
    ]
  },
  item: {
    label: '宝物',
    accent: '#c026d3',
    fields: [
      { key: 'grade', label: '品阶', kind: 'select', options: ['凡品', '法器', '灵器', '宝器', '仙器'] },
      { key: 'form', label: '形态', kind: 'text' },
      { key: 'effect', label: '效果', kind: 'textarea' },
      { key: 'cost', label: '代价 / 次数', kind: 'textarea' },
      { key: 'owner', label: '归属', kind: 'text' },
      { key: 'firstSeen', label: '首次出现', kind: 'text' }
    ]
  },
  goldenfinger: {
    label: '金手指',
    accent: '#f59e0b',
    fields: [
      { key: 'type', label: '流派', kind: 'text' },
      { key: 'rule', label: '规则', kind: 'textarea' },
      { key: 'grow', label: '成长', kind: 'textarea' },
      { key: 'cost', label: '代价', kind: 'textarea' },
      { key: 'fit', label: '适合题材', kind: 'text' },
      { key: 'avoid', label: '忌', kind: 'textarea' }
    ]
  }
}

export const TYPE_ORDER = [
  'character',
  'faction',
  'location',
  'realm',
  'technique',
  'item',
  'goldenfinger',
  'plot',
  'foreshadow',
  'chapter'
]

export const LAYERS = [
  { id: 'all', label: '全部' },
  { id: 'character', label: '人物层', types: ['character', 'faction'] },
  { id: 'realm', label: '境界', types: ['realm'] },
  { id: 'technique', label: '功法', types: ['technique'] },
  { id: 'item', label: '宝物', types: ['item'] },
  { id: 'goldenfinger', label: '金手指', types: ['goldenfinger'] },
  { id: 'plot', label: '情节层', types: ['plot', 'chapter', 'location'] },
  { id: 'foreshadow', label: '伏笔层', types: ['foreshadow'] }
]

export function uid(prefix = 'n') {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function newEntity(type, index = 0) {
  const meta = TYPES[type]
  return {
    id: uid(),
    type,
    title: `新${meta.label}`,
    subtitle: '',
    x: 160 + (index % 4) * 280,
    y: 140 + Math.floor(index / 4) * 180,
    data: {}
  }
}

export function entitySubtitle(entity) {
  if (entity.subtitle) return entity.subtitle
  const d = entity.data || {}
  if (entity.type === 'character') return [d.role, d.faction].filter(Boolean).join(' · ')
  if (entity.type === 'plot') return [d.kind, d.chapter, d.status].filter(Boolean).join(' · ')
  if (entity.type === 'foreshadow') return [d.status, d.planted ? `埋于${d.planted}` : ''].filter(Boolean).join(' · ')
  if (entity.type === 'chapter') return [d.no, d.status].filter(Boolean).join(' · ')
  if (entity.type === 'location') return [d.owner, d.danger].filter(Boolean).join(' · ')
  if (entity.type === 'faction') return [d.stance].filter(Boolean).join(' · ')
  if (entity.type === 'realm') return [d.order, d.core].filter(Boolean).join(' · ')
  if (entity.type === 'technique') return [d.grade, d.element].filter(Boolean).join(' · ')
  if (entity.type === 'item') return [d.grade, d.owner].filter(Boolean).join(' · ')
  if (entity.type === 'goldenfinger') return [d.type, d.fit].filter(Boolean).join(' · ')
  return ''
}

export function emptyProject() {
  return { name: '未命名项目', version: 1, targetWords: 3000, nodes: [], edges: [] }
}

export function normalizeProject(raw) {
  const base = emptyProject()
  if (!raw || typeof raw !== 'object') return base
  return {
    name: raw.name || base.name,
    version: raw.version || 1,
    targetWords: Number(raw.targetWords) > 0 ? Number(raw.targetWords) : base.targetWords,
    nodes: Array.isArray(raw.nodes)
      ? raw.nodes.map((n) => ({
          id: n.id || uid(),
          type: TYPES[n.type] ? n.type : 'plot',
          title: n.title || '未命名',
          subtitle: n.subtitle || '',
          x: Number.isFinite(n.x) ? n.x : 160,
          y: Number.isFinite(n.y) ? n.y : 140,
          data: n.data && typeof n.data === 'object' ? n.data : {}
        }))
      : [],
    edges: Array.isArray(raw.edges)
      ? raw.edges
          .filter((e) => e && e.source && e.target)
          .map((e) => ({
            id: e.id || uid('e'),
            source: e.source,
            target: e.target,
            label: e.label || '关联'
          }))
      : []
  }
}

export function sampleProject() {
  return normalizeProject({
    name: '五雷轰顶（示例）',
    nodes: [
      {
        id: 'n_chenmo',
        type: 'character',
        title: '陈默',
        x: 120,
        y: 160,
        data: {
          role: '主角',
          faction: '云天宗（被误认）',
          realm: '无修为，身负雷劫',
          persona: '倒霉、嘴硬、只想苟',
          voice: '短句，爱自嘲，遇事先怂后刚',
          goal: '活下去，顺便搞清楚雷为什么劈他',
          secret: '其实什么都没做'
        }
      },
      {
        id: 'n_system',
        type: 'character',
        title: '雷龙小萝莉',
        x: 470,
        y: 150,
        data: {
          role: '系统',
          realm: '九霄神雷所化，三千七百岁',
          persona: '奶凶、端着架子、一戳就炸',
          voice: '一本正经念规则，被夸就脸红',
          goal: '统计风险，逼宿主别作死'
        }
      },
      {
        id: 'n_yuntian',
        type: 'faction',
        title: '云天宗',
        x: 120,
        y: 420,
        data: { stance: '畏惧并供奉', leader: '掌门', relation: '把陈默当成渡劫老祖' }
      },
      {
        id: 'n_grass',
        type: 'location',
        title: '牛粪草地',
        x: 470,
        y: 420,
        data: { owner: '云天宗山门外', danger: '低', feature: '一头老黄牛，草叶被雷须扫过会焦' }
      },
      {
        id: 'n_plot1',
        type: 'plot',
        title: '雷劫穿越',
        x: 810,
        y: 160,
        data: {
          kind: '开篇',
          goal: '让主角在三十秒内完成穿越与误认',
          obstacle: '雷把他劈进牛粪',
          twist: '系统是条雷龙，落地成了小萝莉',
          payoff: '掌门跪拜前辈',
          hook: '声望上升、风险上升、第二声雷响起',
          chapter: '第1章',
          status: '已定稿'
        }
      },
      {
        id: 'n_plot2',
        type: 'plot',
        title: '上山被误解',
        x: 1080,
        y: 160,
        data: {
          kind: '日常',
          goal: '把陈默请上山，先安顿下来',
          obstacle: '陈默每句解释都像高人在敲打',
          payoff: '全宗上下把他当老祖供着',
          hook: '入门考核名单上出现了陈默的名字',
          chapter: '第2章',
          status: '细纲'
        }
      },
      {
        id: 'n_ch1',
        type: 'chapter',
        title: '第1章',
        x: 120,
        y: 700,
        data: {
          no: '1',
          status: '草稿',
          note: '前三秒雷劫；现代部分只交代情绪；章末三重钩子'
        }
      },
      {
        id: 'n_fg1',        type: 'foreshadow',
        title: '第二声雷',
        x: 810,
        y: 420,
        data: { content: '真正的雷劫还没结束，第二声雷在章末响起', planted: '第1章', status: '未回收' }
      }
    ],
    edges: [
      { id: 'e1', source: 'n_chenmo', target: 'n_system', label: '绑定' },
      { id: 'e2', source: 'n_chenmo', target: 'n_yuntian', label: '被误认' },
      { id: 'e3', source: 'n_chenmo', target: 'n_grass', label: '落点' },
      { id: 'e4', source: 'n_plot1', target: 'n_chenmo', label: '主角' },
      { id: 'e6', source: 'n_plot1', target: 'n_plot2', label: '后续' },
      { id: 'e7', source: 'n_plot1', target: 'n_ch1', label: '成文' },
      { id: 'e5', source: 'n_fg1', target: 'n_plot1', label: '钩子' }
    ]
  })
}
