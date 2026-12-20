// 生成「一个客户一份」的激活码 Word 文档
// 用法：node server/tools/make-docs.cjs [--addr https://你的域名/v1] [--out 输出目录] [--limit 20]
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

const ROOT = path.resolve(__dirname, '..')
const args = process.argv.slice(2)
function arg(name, fallback) {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}

const RELAY_ADDR = arg('addr', '（部署后填写，例如 https://ai.你的域名.com/v1）')
const OUT_DIR = path.resolve(arg('out', path.resolve(__dirname, '..', '..', '..', '激活码文档')))
const LIMIT = Number(arg('limit', 0)) || 0

const dataFile = path.join(ROOT, 'data', 'codes.json')
if (!fs.existsSync(dataFile)) {
  console.error(`找不到 ${dataFile}，先运行 npm run server 生成激活码`)
  process.exit(1)
}
const data = JSON.parse(fs.readFileSync(dataFile, 'utf-8').replace(/^\uFEFF/, ''))
let codes = Object.values(data.codes || {}).sort((a, b) => a.createdAt - b.createdAt)
if (LIMIT > 0) codes = codes.slice(0, LIMIT)
if (!codes.length) {
  console.error('数据文件里没有激活码')
  process.exit(1)
}

const BLACK = '1C2333'
const GREY = '6B7488'
const BLUE = '3B6EF6'
const CARD_BG = 'F3F6FF'
const CARD_BORDER = 'C9D8FF'

function run(text, opts = {}) {
  return new TextRun({
    text,
    font: { ascii: 'Microsoft YaHei', hAnsi: 'Microsoft YaHei', eastAsia: '微软雅黑' },
    size: 21,
    color: BLACK,
    ...opts
  })
}

function para(children, opts = {}) {
  return new Paragraph({
    children: Array.isArray(children) ? children : [children],
    spacing: { after: 120 },
    ...opts
  })
}

function cell(children, opts = {}) {
  return new TableCell({
    children: Array.isArray(children) ? children : [children],
    margins: { top: 160, bottom: 160, left: 200, right: 200 },
    verticalAlign: VerticalAlign.CENTER,
    ...opts
  })
}

const noBorder = {
  top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  right: { style: BorderStyle.NONE, size: 0, color: 'auto' }
}

function buildDoc(rec, index) {
  const quotaWan = Math.round(rec.quota / 10000)
  const expiry = rec.expiresAt
    ? `有效至 ${new Date(rec.expiresAt).toLocaleDateString('zh-CN')}`
    : '永久有效'

  const step = (n, text, extra) =>
    new Paragraph({
      spacing: { after: 140 },
      children: [
        run(`${n}. ${text}`, { bold: true }),
        ...(extra || [])
      ]
    })

  return new Document({
    creator: 'Story Canvas',
    title: `Story Canvas 激活码 ${rec.code}`,
    description: '激活码与设置说明',
    styles: {
      default: {
        document: {
          run: {
            font: {
              ascii: 'Microsoft YaHei',
              hAnsi: 'Microsoft YaHei',
              eastAsia: '微软雅黑'
            },
            size: 21,
            color: BLACK
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: { margin: { top: 1080, bottom: 1080, left: 1100, right: 1100 } }
        },
        children: [
          new Paragraph({
            spacing: { after: 40 },
            children: [run('STORY CANVAS · 激活码', { size: 16, color: BLUE, bold: true, characterSpacing: 40 })]
          }),
          new Paragraph({
            spacing: { after: 80 },
            children: [run('你的专属激活码', { size: 40, bold: true })]
          }),
          new Paragraph({
            spacing: { after: 320 },
            children: [
              run('感谢购买。这份文档只属于你一个人，激活码请不要转发给他人，否则额度会被别人用掉。', {
                color: GREY,
                size: 19
              })
            ]
          }),

          // 激活码卡片
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { type: ShadingType.CLEAR, fill: CARD_BG, color: 'auto' },
                    margins: { top: 320, bottom: 320, left: 200, right: 200 },
                    verticalAlign: VerticalAlign.CENTER,
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 8, color: CARD_BORDER },
                      bottom: { style: BorderStyle.SINGLE, size: 8, color: CARD_BORDER },
                      left: { style: BorderStyle.SINGLE, size: 8, color: CARD_BORDER },
                      right: { style: BorderStyle.SINGLE, size: 8, color: CARD_BORDER }
                    },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 60 },
                        children: [
                          run(rec.code, {
                            bold: true,
                            size: 44,
                            color: '2A56C6',
                            characterSpacing: 60,
                            font: { ascii: 'Consolas', hAnsi: 'Consolas', eastAsia: '微软雅黑' }
                          })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          run(`额度 ${quotaWan} 万 tokens · ${expiry} · 编号 ${String(index).padStart(2, '0')}`, {
                            size: 17,
                            color: GREY
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          new Paragraph({ spacing: { after: 360 }, children: [run('')] }),

          new Paragraph({
            spacing: { after: 160 },
            children: [run('怎么用', { size: 26, bold: true })]
          }),

          step(1, '打开 Story Canvas，点顶栏「更多 → AI 设置」。'),
          step(2, '服务商这一栏选「作者中转」。'),
          step(3, '接口地址填：', [
            run(RELAY_ADDR, { bold: true, color: BLUE }),
            run('，API Key 那一栏填上面的激活码。')
          ]),
          step(4, '模型保持 deepseek-chat，点「测试连接」，显示「连通正常」就说明通了。'),
          step(5, '关掉设置开始写。写正文、AI 对话、点评都走这份额度，按实际用量扣。'),

          new Paragraph({
            spacing: { before: 200, after: 120 },
            children: [run('几个说明', { size: 26, bold: true })]
          }),
          para([
            run(
              '· 额度是 token，' +
                quotaWan +
                ' 万 tokens 大约能写 ' +
                Math.round(quotaWan * 0.3) +
                ' 万字（按一章 2500–3000 字、含润色重写估算）。',
              { size: 19 }
            )
          ]),
          para([run('· 额度用完后不会清零，找我充值即可继续用同一个码。', { size: 19 })]),
          para([run('· 激活码不绑设备，换电脑重新填一次即可；但别分享给别人。', { size: 19 })]),
          para([run('· 提示「激活码无效」：多半是复制时少了横杠或多了空格，重新粘贴一次。', { size: 19 })]),
          para([run('· 提示「额度已用完」或「激活码已停用」：直接找我。', { size: 19 })]),

          new Paragraph({ spacing: { before: 400 }, children: [run('')] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'E3E8F4' } },
            rows: [
              new TableRow({
                children: [
                  cell(
                    new Paragraph({
                      children: [run('祝写得顺。任何问题，随时找我。', { color: GREY, size: 18 })]
                    }),
                    { borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'E3E8F4' }, bottom: noBorder.bottom, left: noBorder.left, right: noBorder.right } }
                  )
                ]
              })
            ]
          })
        ]
      }
    ]
  })
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  let done = 0
  for (let i = 0; i < codes.length; i += 1) {
    const rec = codes[i]
    const doc = buildDoc(rec, i + 1)
    const buffer = await Packer.toBuffer(doc)
    const fileName = `激活码-${String(i + 1).padStart(2, '0')}-${rec.code}.docx`
    fs.writeFileSync(path.join(OUT_DIR, fileName), buffer)
    done += 1
  }
  console.log(`已生成 ${done} 份文档：${OUT_DIR}`)
  console.log(`服务地址：${RELAY_ADDR}`)
}

main().catch((err) => {
  console.error('生成失败：', err)
  process.exit(1)
})
