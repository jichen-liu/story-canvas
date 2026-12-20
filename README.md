# Story Canvas

本地优先的网文策划工作台。无限画布上摆人物卡、情节节点、伏笔、境界、功法、宝物，连好线，让 AI 按你的设定写正文。

所有内容存在你自己电脑上的一个 `.json` 文件里，AI 请求直接从本机发出，不经过任何中间服务器。

## 它能干什么

**画布侧**

- 无限画布，九类实体：人物、势力、地点、情节、伏笔、章节、境界、功法、宝物
- 实体之间拉线连关系，连线有流向动画和标签
- 一致性自查：伏笔状态矛盾、定稿缺章末钩子、章号重复、人物缺说话腔、境界缺突破条件、功法缺弊病、宝物缺代价
- 导出：情节大纲 / 正文 / 人物表 / 伏笔表 / 完整设定集（Markdown、纯文本、Word）

**写作侧**

- 三栏正文编辑器，按番茄长篇的口径统计字数（含标点，不含空白）
- 思路框：先让 AI 把这段拆成「承接 / 顺序 / 关键台词 / 收束」四步，再照着写
- 选中段落 → 润色 / 扩写 / 精简 / 改写，按光标位置插回，不会顺手替你写结尾
- 一键补到达标字数，AI 点评（反转、亮点、建议，建议可多选一起改）
- 本地 AI 味检测：情绪直给、解释性副词、书面连接词、句长过匀等 8 类特征打分
- 设定圣经：境界、功法、宝物、势力、地点、人物压成一段常驻设定，每次请求自动带上，防止 AI 写崩设定

**推剧情 Agent**

按主线 / 关系 / 伏笔 / 意外四个方向出方案，可以只加到画布，也可以直接起稿。

## 快速开始

需要 Node.js 18 以上。

```bash
npm install
npm run start        # 构建并启动桌面端
```

开发模式（改代码热更新）：

```bash
npm run dev:vite     # 终端一
npm run dev:app      # 终端二
```

打包安装包：

```bash
npm run dist         # 产物在 release/
```

## 配置 AI

点顶栏「更多 → AI 设置」，选一家服务商，填自己的 Key 就能用（内置 DeepSeek、通义千问、Kimi、智谱、硅基流动、OpenAI 预设）。任何 OpenAI 兼容接口都行，也可以手填：

| 字段 | 说明 |
|---|---|
| 接口地址 | 填到 `/v1` 一级，例如 `https://api.deepseek.com/v1` |
| API Key | 你自己的 key |
| 模型名 | 接口支持的模型 id，例如 `deepseek-chat` |

设置里有「测试连接」，能当场验证地址、Key、模型名三项是否对得上。

用本地网关（LM Studio / Ollama / 自建代理）时，地址填 `http://127.0.0.1:端口/v1`，Key 一般留空。

Key 只存在本机，不写进项目文件，也不上传；本软件不内置任何厂商密钥，默认请求直接从你电脑发到服务商。

## 作者中转（激活码 + 额度）

`server/` 里是一个零依赖的 OpenAI 兼容中转站。作者自己部署一套，买家就不用去申请 Key：填中转地址 + 激活码就能写，作者按 token 额度收费。

买家侧：AI 设置 → 选「作者中转」→ 接口地址填作者给的中转地址（到 `/v1` 一级），激活码填在 Key 那一栏。不需要改任何协议。

### 部署

```bash
copy server\config.example.json server\config.json   # 填上游 Key 和管理令牌
npm run server                                        # 或 node server/index.cjs
```

然后打开 `http://127.0.0.1:8787/admin`，输入 `adminToken`，就能生成激活码、充值、停用、看用量。

| 配置项 | 说明 |
|---|---|
| `port` / `host` | 监听端口和地址，默认 `8787` / `0.0.0.0` |
| `adminToken` | 管理页和 `/admin/api/*` 的令牌，必须改掉；不填会随机生成并打印在启动日志 |
| `dataFile` | 激活码数据文件，默认 `server/data/codes.json`，备份它等于备份全部激活码 |
| `defaultModel` | 请求没带 model 时用的模型 |
| `rateLimitPerMinute` | 单个激活码每分钟请求上限，默认 30，设 0 关闭 |
| `upstreams` | 上游服务商数组，每项 `{id,name,baseUrl,apiKey,models}`，按 `models` 把模型名路由到对应上游 |
| `streamUsage` | 流式请求是否向上游要 `usage`（老网关不认会自动去掉重试一次） |

也可以用环境变量覆盖：`PORT`、`HOST`、`ADMIN_TOKEN`、`DATA_FILE`、`DEFAULT_MODEL`、`RATE_LIMIT`、`UPSTREAM_TIMEOUT_MS`、`CONFIG_FILE`，以及用 `UPSTREAMS_JSON` 直接塞整段上游配置（容器部署时可以不落密钥文件）。

### 计费口径

额度单位是 token。优先按上游返回的 `usage.total_tokens` 扣；上游没给 usage 时按字数估算（约 1.6 字 / token）。流式请求在整段结束后一次性扣减，扣完为止。

### 上线注意

完整部署步骤（systemd、Nginx、HTTPS、SSE 关缓冲、备份、故障对照）见 [server/DEPLOY.md](server/DEPLOY.md)。

- 前面挂 Nginx / Caddy 开 HTTPS。SSE 必须关缓冲，否则客户端要等到全部生成完才看到字：
  `proxy_buffering off; proxy_read_timeout 300s; proxy_http_version 1.1;`
- `server/config.json` 和 `server/data/` 已经在 `.gitignore` 里，别把上游 Key 提交上去。
- 一个码被到处转发时，直接在管理页停用即可；想按人卖就一个买家一个码。
- 进程重启不会丢额度：数据是实时落盘的 JSON（写临时文件再改名，断电不会写坏）。

## 数据在哪

- 项目：你自己选路径的单个 `.json`，建议放进书的文件夹里一起备份
- 设置、素材库、技能开关：本机 localStorage

## 已知限制

- 只支持 OpenAI 兼容协议，没做 Anthropic 原生协议
- 没做多项目同时打开
- 没有云同步、没有协作

## 许可证

MIT，见 [LICENSE](LICENSE)。核心功能永久免费，商用请保留版权声明。

## 仓库与推送

私有仓库：https://github.com/chenchenxuxu1314/story-canvas

新机器拉代码：

```bash
git clone https://github.com/chenchenxuxu1314/story-canvas.git
cd story-canvas
npm install
```

日常提交推送（在 `story-canvas` 目录里）：

```bash
git add -A
git commit -m "改了什么"
git push
```

第一次推之前要先登录一次 GitHub，任选其一：

```bash
gh auth login                 # 浏览器或 token 登录，装 GitHub CLI 后用
git config --global user.name "你的名字"
git config --global user.email "你的邮箱"
```

用 token 登录的话（浏览器授权在部分网络下不通）：

```powershell
Get-Content "$env:TEMP\token.txt" | & "C:\Program Files\GitHub CLI\gh.exe" auth login --with-token
gh auth setup-git
```

注意事项：

- `server/config.json`（含上游 Key）、`server/data/`（激活码与额度）、`node_modules/`、`dist/`、`release/` 都在 `.gitignore` 里，`git add -A` 不会带上它们，别用 `git add -f` 强行提交。
- 打包产物不进仓库，发版时用 `npm run dist` 在本地生成，产物在 `release/`。
- 小说正文、卖货资料、激活码文档放在仓库目录之外（`d:\小说\五雷轰顶我传成了个笑话\` 下），不随代码上传。

