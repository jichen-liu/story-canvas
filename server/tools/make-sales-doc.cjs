// 生成卖货资料 Word（定价 / 商品页文案 / 发货售后话术）
// 用法：node server/tools/make-sales-doc.cjs [输出路径]
const fs = require('fs')
const path = require('path')
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
  VerticalAlign
} = require('docx')

const OUT = path.resolve(
  process.argv[2] || path.resolve(__dirname, '..', '..', '..', '卖货资料', '卖货文案-定价与话术.docx')
)

const INK = '1C2333'
const GREY = '6B7488'
const BLUE = '2A56C6'
const FILL = 'F3F6FF'
const LINE = 'DCE3F2'
const FONT = { ascii: 'Microsoft YaHei', hAnsi: 'Microsoft YaHei', eastAsia: '微软雅黑' }

function t(text, o = {}) {
  return new TextRun({ text, font: FONT, size: 21, color: INK, ...o })
}

function p(children, o = {}) {
  return new Paragraph({
    children: Array.isArray(children) ? children : [children],
    spacing: { after: 130, line: 300 },
    ...o
  })
}

function h(text, level) {
  const size = level === 1 ? 32 : level === 2 ? 25 : 22
  return new Paragraph({
    spacing: { before: level === 1 ? 320 : 260, after: 140 },
    children: [t(text, { size, bold: true, color: level === 3 ? INK : BLUE })]
  })
}

const bullets = (lines) => lines.map((line) => p([t('· ' + line, { size: 20 })], { spacing: { after: 80, line: 290 } }))

function cellContent(text, o = {}) {
  const lines = Array.isArray(text) ? text : [text]
  return lines.map(
    (line) =>
      new Paragraph({
        children: Array.isArray(line) ? line : [t(line, { size: 18, ...(o.run || {}) })],
        alignment: o.align || AlignmentType.LEFT
      })
  )
}

function table(rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0)
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: LINE },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE },
      left: { style: BorderStyle.SINGLE, size: 4, color: LINE },
      right: { style: BorderStyle.SINGLE, size: 4, color: LINE },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: LINE },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: LINE }
    },
    rows: rows.map(
      (row, rowIndex) =>
        new TableRow({
          tableHeader: rowIndex === 0,
          children: row.map((cellText, i) =>
            new TableCell({
              width: { size: (widths[i] / total) * 100, type: WidthType.PERCENTAGE },
              margins: { top: 110, bottom: 110, left: 130, right: 130 },
              verticalAlign: VerticalAlign.CENTER,
              shading: rowIndex === 0 ? { type: ShadingType.CLEAR, fill: FILL, color: 'auto' } : undefined,
              children: cellContent(cellText, {
                run: rowIndex === 0 ? { bold: true, color: BLUE } : {}
              })
            })
          )
        })
    )
  })
}

const gap = (size = 160) => new Paragraph({ spacing: { after: size }, children: [t('')] })

function quote(text) {
  return new Paragraph({
    spacing: { before: 80, after: 140, line: 300 },
    shading: { type: ShadingType.CLEAR, fill: 'F7F9FE', color: 'auto' },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: '9DB6F5', space: 8 } },
    indent: { left: 160 },
    children: [t(text, { size: 19 })]
  })
}

// 重点结论框：浅蓝底 + 左侧粗线
function noteBox(lines) {
  return lines.map((line, index) =>
    new Paragraph({
      spacing: { before: index === 0 ? 100 : 0, after: index === lines.length - 1 ? 200 : 60, line: 300 },
      shading: { type: ShadingType.CLEAR, fill: 'EDF3FF', color: 'auto' },
      border: { left: { style: BorderStyle.SINGLE, size: 20, color: '5B8DEF', space: 8 } },
      indent: { left: 160, right: 120 },
      children: Array.isArray(line) ? line : [t(line, { size: 20 })]
    })
  )
}

const doc = new Document({
  creator: 'Story Canvas',
  title: '卖货资料：定价、商品页文案、话术',
  styles: { default: { document: { run: { font: FONT, size: 21, color: INK } } } },
  sections: [
    {
      properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } },
      children: [
        new Paragraph({
          spacing: { after: 40 },
          children: [t('STORY CANVAS · 卖货资料', { size: 16, color: BLUE, bold: true, characterSpacing: 40 })]
        }),
        new Paragraph({
          spacing: { after: 60 },
          children: [t('定价 · 商品页文案 · 发货与售后话术', { size: 38, bold: true })]
        }),
        p([t('2026-12 · 内部使用；发客户前把「你的域名」「联系方式」替换掉', { size: 18, color: GREY })]),
        gap(80),

        h('一、先算成本：每 100 万 tokens 多少钱', 1),
        p([
          t('上游按 DeepSeek 官网价（2026 年 12 月，以官网为准）：输入缓存未命中 ', { size: 20 }),
          t('¥2 / 百万', { bold: true, size: 20 }),
          t('，缓存命中 ', { size: 20 }),
          t('¥0.2 / 百万', { size: 20 }),
          t('，输出 ', { size: 20 }),
          t('¥3 / 百万', { size: 20 }),
          t('。', { size: 20 })
        ]),
        p([t('写小说的调用里，输入（设定圣经 + 前情 + 指令）约占七成，输出占三成。按最坏情况不算缓存命中：', { size: 20 })]),
        table(
          [
            ['项目', '算法', '结果'],
            ['每 100 万 tokens 综合成本', '0.7 × ¥2 + 0.3 × ¥3', '约 ¥2.3'],
            ['保守取值（全按输出价算）', '1 × ¥3', '¥3'],
            ['每 100 万 tokens 卖 ¥19.9', '售价 − 成本', '毛利约 ¥16.9（85%）'],
            ['每 100 万 tokens 卖 ¥12.9（大包价）', '售价 − 成本', '毛利约 ¥10.6（82%）']
          ],
          [34, 38, 28]
        ),
        gap(),
        p([
          t('结论：', { bold: true, size: 20 }),
          t('成本极低，定价空间很大。真正决定价格的是「写一章省一小时」的支付意愿，不是算力成本。别卖太便宜——9.9 以下的档位容易招来期望值低、问题最多的客户。', { size: 20 })
        ]),

        h('二、100 万 tokens 到底能写多少', 1),
        p([
          t('一章 2500–3000 字，AI 每次要读设定 + 前情（约 4000 tokens 输入），再输出一章（约 4500 tokens），单章合计约 ', { size: 20 }),
          t('8000–10000 tokens', { bold: true, size: 20 }),
          t('；润色、扩写、点评另算。', { size: 20 })
        ]),
        p([
          t('所以 100 万 tokens ≈ 100 章 ≈ ', { size: 20 }),
          t('30 万字', { bold: true, size: 20 }),
          t('，反复润色的写法约 25 万字。所有对客材料统一写「约 30 万字（含润色重写）」，别写 40–60 万。', { size: 20 })
        ]),

        h('三、价格表（内部报价用，商品页只挂一档）', 1),
        table(
          [
            ['档位', '额度', '售价', '折合每百万', '上架', '给谁用'],
            ['体验档', '20 万 tokens', '¥6.9', '¥34.5', '不展示', '先试水、怕踩坑的'],
            ['标准档', '100 万 tokens', '¥19.9', '¥19.9', '不展示', '写一本的普通作者'],
            ['加量档', '300 万 tokens', '¥49', '¥16.3', '不展示', '一期连载 / 两本'],
            ['全书档', '1000 万 tokens', '¥129', '¥12.9', '不展示', '工作室、日更作者'],
            ['软件买断', '含 100 万 tokens', '¥69', '—', '不展示', '只要工具、不要订阅感'],
            ['首单捆绑', '软件 + 100 万 tokens', '¥79', '—', '唯一展示', '新客主推，比单买省 9.9']
          ],
          [13, 21, 11, 15, 12, 28]
        ),
        gap(120),
        ...noteBox([
          [t('展示策略（已定）：', { bold: true, size: 20, color: BLUE })],
          [t('商品页只挂 ¥79 首单捆绑一档，一屏一价一个「立即购买」，详情页不出现其他价格。', { size: 20 })],
          [t('其余档位只在两种场景口头报价：客户主动问「能多买点吗」、老客户来充值。理由：档位越多决策越慢；低价档会拉低客群质量，售后成本远高于多赚的那几块。', { size: 20 })]
        ]),
        h('加价与优惠规则', 2),
        ...bullets([
          '老客户二次充值 9 折（管理页备注里标「老客」，人工改价即可）',
          '一次拿 10 个码以上按 7 折给，适合作者群团长 / 小代理',
          '不做「无限额度」「永久免费」的承诺，只承诺额度，不承诺速度',
          '涨价前给老客户留 7 天按原价充值的窗口，别突袭'
        ]),

        h('四、商品页文案（可直接粘贴）', 1),
        h('标题（挑一个）', 3),
        quote('AI 写小说软件｜长篇网文大纲细纲自动生成｜番茄连载可用｜送 100 万 tokens 额度'),
        quote('写网文的 AI 工作台：人物设定 + 章节细纲 + 一键写正文，不用自己配 API'),
        quote('网文作者效率工具｜设定不崩、伏笔不漏、一天三更｜激活即用，无需申请 Key'),

        h('详情页正文', 3),
        p([t('写长篇最累的不是灵感，是三件事：', { size: 20 })]),
        ...bullets([
          '设定记不住：人物说话腔、境界体系、伏笔埋在哪，写到三十章全乱',
          '每次都要重新讲一遍背景：AI 写出来的人物像换了个人',
          '细纲空着，正文写不动，一天憋不出一章'
        ]),
        p([t('这个工具把这三件事一次性解决：', { size: 20, bold: true })]),
        ...bullets([
          '无限画布：人物、势力、地点、情节、伏笔、境界、功法、宝物九类卡片，拉线连关系，一眼看清全书结构',
          '设定圣经：每次请求自动带上境界、功法、人物、伏笔，AI 不会写出「主角突然会飞」这种崩设定',
          '细纲助手：选中情节卡，一键补齐目标 / 障碍 / 反转 / 爽点 / 钩子，五个字段直接能用',
          '一键写正文：按细纲写整章，卡文时还能「补到达标字数」，写完选中段落润色 / 扩写 / 精简',
          '前情提要：自动把前几章摘要带进上下文，第三章不会忘了第一章埋的雷',
          '一致性自查：伏笔没回收、章节没钩子、人物没说话腔，开写前先给你列出来',
          '本地保存：所有内容存在你自己电脑的一个文件里，不上传、不联网也能改'
        ]),
        p([
          t('关于 AI 额度：', { bold: true, size: 20 }),
          t('软件内置中转，不用你去申请 API Key、不用绑外币卡。买激活码 → 填进设置 → 直接写。100 万 tokens 大约能写 30 万字（含润色重写），用完了随时充，额度不清零。', { size: 20 })
        ]),
        p([t('怎么开通（三分钟）：', { bold: true, size: 20 })]),
        ...bullets([
          '下载安装包，装好打开',
          '点「更多 → AI 设置」，服务商选「作者中转」',
          '接口地址填 https://你的域名/v1，API Key 那一栏填激活码',
          '点「测试连接」，显示连通正常就能开始写'
        ]),
        p([
          t('说明：', { bold: true, size: 20 }),
          t('这是本地工具，不是网页版，买断后一直能用；AI 额度单独买，不买也能用画布、设定、导出功能。AI 生成内容请自行修改润色，平台审核风险由作者自负。', { size: 20 })
        ]),

        h('短文案（群 / 朋友圈 / 小红书，150 字内）', 3),
        quote(
          '写长篇最怕设定崩。这个工具把人物、伏笔、境界全摆在画布上，写正文时 AI 自动读你的设定圣经，不会写出主角突然变性格。细纲、整章、润色都能一键来，额度按用量算，不用自己申请 Key。新客 79 含软件 + 100 万字额度。'
        ),

        h('五、发货话术', 1),
        h('自动发货模板（淘宝 / 卡密平台）', 3),
        quote(
          '感谢购买！你的专属激活码：XXXX-XXXX-XXXX-XXXX（额度 100 万 tokens，永久有效）。开通三步：1）打开软件 → 顶栏「更多 → AI 设置」；2）服务商选「作者中转」；3）接口地址填 https://你的域名/v1，API Key 那一栏填上面的激活码，点「测试连接」。详细图文见附件 Word。有问题直接回消息，看到就回。'
        ),
        h('手动发码（微信 / 闲鱼）', 3),
        quote('码发你了，一并给你一份设置文档（附件）。先照文档填，卡在哪一步截图给我，我远程看一眼。码别外传，额度用完随时找我充。'),
        h('拉群 / 加好友（可选）', 3),
        quote('我们有个作者小群，更新和新功能都在群里说，要不要拉你进去？'),

        h('六、售后话术（复制即用）', 1),
        table(
          [
            ['客户说什么', '怎么回'],
            ['激活码无效', '先检查有没有多复制空格、横杠少了一截；把码发我，我这边查一下是不是已经用完了'],
            ['额度用完了', '你这码还剩 X 万 tokens，充 100 万是 19.9，老客 9 折，充完同一个码接着用，不用换'],
            ['测试连接失败', '截个图给我看报错原文：若是「接口地址不对」，看地址是不是漏了 /v1；若是超时，把你网络环境说一下'],
            ['写出来的东西很 AI', '软件里有「AI 味检测」，先跑一遍看是哪类问题；另外把人物说话腔写具体点，比什么提示词都管用'],
            ['能退款吗', '未使用的激活码 7 天内可退；已产生用量的按实际消耗扣减后退剩余部分'],
            ['能不能多人共用一个码', '不建议，额度是共享的，别人用光你就没了；一个码一台主力机最稳']
          ],
          [30, 70]
        ),
        gap(120),
        ...noteBox([
          [t('退款规则（已定）：', { bold: true, size: 20, color: BLUE })],
          [t('① 未使用的激活码，7 天内全额退；② 已产生用量的，按实际消耗扣减后退还剩余部分；③ 退款后激活码停用、剩余额度回收；④ AI 生成内容被平台判定违规，不构成退款理由。', { size: 20 })]
        ]),

        h('七、红线（别踩）', 1),
        ...bullets([
          '不承诺「无限额度」「永久免费」「包过审」——一句都别写进商品页',
          '不写「官方」「正版授权 DeepSeek」，只说自己接了 API',
          '开源协议：项目现在是 MIT，别人可以直接拿去转卖。真要靠它赚钱，建议改成「源码可见、禁止转售」的自定义协议，或在 README 里加商业使用限制',
          '管理令牌和上游 Key 只在服务器上，永远不进安装包、不发客户',
          '客户文档里的服务地址必须等域名上线后重新生成，别发占位地址'
        ]),

        h('八、上架顺序建议', 1),
        p([
          t('先闲鱼 + 作者群试水（零成本、反馈快），商品页只放 ¥79 首单捆绑一档；跑通 10 单再上淘宝（要保证金、要处理退款）；有稳定复购后再做小红书 / 公众号内容引流。记住一条：一屏一价，转化最高。', { size: 20 })
        ])
      ]
    }
  ]
})

fs.mkdirSync(path.dirname(OUT), { recursive: true })
Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(OUT, buffer)
  console.log('已生成：', OUT)
})
