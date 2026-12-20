# 中转服务部署清单

按顺序做完即可。命令以 Ubuntu 22.04 / Debian 12 为准，`ai.example.com` 和 `你的服务器IP` 换成你自己的。

服务是零依赖的，不需要 `npm install`，只要 Node 18+。整台机器 1 核 1G 就够跑。

---

## 选型与采购（还没买服务器的话先看这节）

### 结论

先买**香港轻量服务器**起步，卖稳了再迁国内备案机。备案要 1–3 周，不值得让它挡住第一单；香港到大陆 40–80ms 的延迟，对逐字输出的体感几乎没有差别。

### 三种方案对照

| 方案 | 备案 | 大陆延迟 | 年成本（约） | 适合 |
|---|---|---|---|---|
| 香港轻量 2核2G | 免 | 40–80ms | ¥300–600 | 起步、先跑通 |
| 国内轻量 2核2G | 要（1–3 周） | 15–30ms | 首年 ¥100–200，续费 ¥300+ | 长期主力 |
| 海外 VPS（Vultr 等） | 免 | 150ms+ | $60–100 | 不推荐给大陆买家 |

配置不用高：API 中转只吃 CPU 不吃内存，1核1G 都能跑，2核2G 更稳。带宽 2–3Mbps、月流量 1TB，对几十个买家绰绰有余。

### 采购清单

1. **服务器**：阿里云或腾讯云「轻量应用服务器」→ 地域选**中国香港** → 2核2G → Ubuntu 22.04 → 约 ¥24–40/月
2. **域名**：同一家买 `.com`，首年 ¥60–90。名字取中性技术向的，别叫 `xx-ai-api.com` 这类一眼看出是代理站的
3. **解析**：域名控制台加一条 A 记录 `ai` → 服务器公网 IP，`ping ai.你的域名.com` 能出这个 IP 就算好了
4. **安全组**：只放行 22、80、443，其余全关
5. 然后从下面第 0 节开始照做，第 4 节用 certbot 签证书，签完验一次 `certbot renew --dry-run`

首年总预算约 **¥400–600**（服务器 + 域名，流量包含在套餐里）。

### 三个必须知道的坑

- **别买国内机器又不备案。** 国内未备案服务器的 80/443 会被服务商直接拦，只能退化成 `http://IP:8787` 发客户——明文传输激活码、还容易被扫，体验和口碑都吃亏。要么香港，要么老实备案。
- **备案用途别写「AI 服务 / API 中转」。** 个人备案原则上不能做经营性网站，写「个人技术博客」之类更稳。商品页放闲鱼/淘宝，服务器只提供接口、不挂销售页，风险低很多。
- **别在同一台机器上放网页版聊天页。** 只留 API 和管理页（带 IP 白名单），暴露面越小越不容易被投诉或扫描。

---

## 0. 前置准备

- [ ] 一台云服务器（国内机器要备案；没备案就用香港/新加坡）
- [ ] 域名一条 A 记录：`ai.example.com` → `你的服务器IP`，`ping ai.example.com` 能出这个 IP
- [ ] 上游 Key 余额够（DeepSeek 后台能看到余额）
- [ ] 本地确认 `server/config.json` 里的上游 Key 能用（本机 `npm run server` 先测一次）

---

## 1. 装 Node 20

```bash
apt update && apt install -y curl ufw nginx

# NodeSource 装 Node 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

node -v   # 应输出 v20.x
```

---

## 2. 放代码和数据目录

服务只需要三个文件，直接把本机 `server/` 下的传上去：

```bash
# 服务器上
mkdir -p /opt/story-relay /etc/story-relay /var/lib/story-relay
useradd -r -s /usr/sbin/nologin relay || true
chown -R relay:relay /var/lib/story-relay

# 本机执行（在 story-canvas 目录）
scp server/index.cjs server/store.cjs server/admin.html root@你的服务器IP:/opt/story-relay/
```

### 生产配置

在服务器上创建 `/etc/story-relay/config.json`（**不要放 /opt，避免跟着代码一起被覆盖**）：

```json
{
  "port": 8787,
  "host": "127.0.0.1",
  "adminToken": "换成一串足够乱的令牌",
  "dataFile": "/var/lib/story-relay/codes.json",
  "defaultModel": "deepseek-chat",
  "rateLimitPerMinute": 30,
  "timeoutMs": 180000,
  "streamUsage": true,
  "upstreams": [
    {
      "id": "deepseek",
      "name": "DeepSeek",
      "baseUrl": "https://api.deepseek.com/v1",
      "apiKey": "sk-你的上游密钥",
      "models": ["deepseek-chat", "deepseek-reasoner"]
    }
  ]
}
```

```bash
chown root:relay /etc/story-relay/config.json
chmod 640 /etc/story-relay/config.json      # 只有 root 和 relay 读得到
```

两个要点：

- `host` 必须是 `127.0.0.1`，只让本机 Nginx 访问，8787 不对外。
- `dataFile` 指到 `/var/lib/`，重启、升级代码都不会动到激活码数据。

---

## 3. systemd 守护

创建 `/etc/systemd/system/story-relay.service`：

```ini
[Unit]
Description=Story Canvas AI Relay
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=relay
Group=relay
WorkingDirectory=/opt/story-relay
Environment=NODE_ENV=production
Environment=CONFIG_FILE=/etc/story-relay/config.json
ExecStart=/usr/bin/node /opt/story-relay/index.cjs
Restart=always
RestartSec=3

# 基础加固
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true

[Install]
WantedBy=multi-user.target
```

启动：

```bash
systemctl daemon-reload
systemctl enable --now story-relay
systemctl status story-relay --no-pager
journalctl -u story-relay -n 30 --no-pager     # 看启动日志里有没有打印管理令牌和数据文件路径
```

此时本机应该已经通了：

```bash
curl http://127.0.0.1:8787/healthz
```

---

## 4. Nginx 反代 + HTTPS（SSE 关键在这里）

先拿证书（Nginx 已经装好）：

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d ai.example.com      # 按提示选自动跳转 HTTPS
```

然后把站点配置成下面这样，`/etc/nginx/conf.d/story-relay.conf`：

```nginx
upstream story_relay {
    server 127.0.0.1:8787;
    keepalive 16;
}

server {
    listen 80;
    server_name ai.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name ai.example.com;

    ssl_certificate     /etc/letsencrypt/live/ai.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/ai.example.com/privkey.pem;

    client_max_body_size 4m;          # 设定圣经长，别太小

    # ---- 中转接口：必须关缓冲，否则流式会攒到最后才吐 ----
    location /v1/ {
        proxy_pass http://story_relay;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Connection "";

        proxy_buffering off;
        proxy_cache off;
        gzip off;
        chunked_transfer_encoding on;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }

    location = /healthz {
        proxy_pass http://story_relay;
        access_log off;
    }

    # ---- 管理页：只允许自己的 IP ----
    location /admin {
        allow 你的办公IP;        # 家里/公司的公网 IP
        allow 127.0.0.1;
        deny all;

        proxy_pass http://story_relay;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

```bash
nginx -t && systemctl reload nginx
```

四个容易踩的点：

1. `proxy_buffering off` 和 `gzip off` 缺一不可，否则买家那边是「转半天，一下全出来」。
2. `proxy_read_timeout 300s` 要大于服务端 `timeoutMs`（180s），否则长文写到一半被 Nginx 掐断。
3. `location /v1/` 的 `proxy_pass` 结尾**不要**加斜杠，否则路径会被改写。
4. 管理页千万别裸奔在公网上，至少用 `allow/deny` 限 IP；令牌再乱也只是第二道锁。

---

## 5. 防火墙

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
ufw status
```

8787 不要开。服务本身只听 `127.0.0.1`，双保险。

---

## 6. 上线后立刻验四件事

```bash
# 1) 健康检查
curl -s https://ai.example.com/healthz

# 2) 管理页限流是否生效（换一台机器或手机流量访问，应该是 403）
curl -I https://ai.example.com/admin

# 3) 生成一个测试码（在自己电脑的浏览器管理页操作，或临时用 curl）
curl -s https://ai.example.com/admin/api/codes/create \
  -H "x-admin-token: 你的管理令牌" -H "Content-Type: application/json" \
  -d '{"count":1,"quotaWan":1,"note":"上线自测"}'

# 4) 流式是否逐字到达（重点看是不是一点点往外冒）
curl -N https://ai.example.com/v1/chat/completions \
  -H "Authorization: Bearer 测试码" -H "Content-Type: application/json" \
  -d '{"model":"deepseek-chat","stream":true,"messages":[{"role":"user","content":"数到五，每行一个数字"}]}'
```

第 4 条如果内容是一次性唰出来的，回去检查 `proxy_buffering`。

最后用客户端按买家流程走一遍：装软件 → 「作者中转」→ 填 `https://ai.example.com/v1` 和测试码 → 测试连接 → 写一章 → 管理页确认额度减少了。

---

## 7. 数据备份（别跳过）

激活码全在一个 JSON 里，丢了等于所有客户作废。

```bash
mkdir -p /var/backups/story-relay

# 每天 03:10 备份，保留 14 天
cat >/etc/cron.d/story-relay-backup <<'EOF'
10 3 * * * root cp /var/lib/story-relay/codes.json /var/backups/story-relay/codes-$(date +\%F).json
20 3 * * * root find /var/backups/story-relay -name 'codes-*.json' -mtime +14 -delete
EOF

# 立刻手动跑一次，确认文件真的生成
cp /var/lib/story-relay/codes.json /var/backups/story-relay/codes-$(date +%F).json && ls -l /var/backups/story-relay
```

建议再加一层异地：`rclone` 同步到对象存储，或者每天把备份下载到自己电脑。

---

## 8. 日常运维

**看日志 / 实时用量**

```bash
journalctl -u story-relay -f
```

每次请求都会打一行：`[chat] 码 模型 tokens，剩余 xxx`。

**升级代码**

```bash
# 本机
scp server/index.cjs server/store.cjs server/admin.html root@你的服务器IP:/opt/story-relay/
# 服务器
systemctl restart story-relay && curl -s https://ai.example.com/healthz
```

**改配置**（端口、限速、上游 Key）

```bash
vim /etc/story-relay/config.json && systemctl restart story-relay
```

**换管理令牌**：改 `adminToken` → 重启 → 浏览器退出重进。

**续证书**：certbot 会自动续，半年验一次：

```bash
certbot renew --dry-run
```

---

## 9. 故障对照表

| 现象 | 先查什么 |
|---|---|
| 浏览器打开域名 502 | `systemctl status story-relay`；端口是不是 8787；`curl 127.0.0.1:8787/healthz` |
| 客户端报「接口地址不对」 | 地址有没有漏 `/v1`；`/healthz` 用 https 访问通不通 |
| 客户端报 401 | 码复制不完整、被停用；管理页按码查一下 |
| 流式输出卡到最后才出 | Nginx `proxy_buffering off` / `gzip off`；`X-Accel-Buffering` 头有没有被中间层改掉 |
| 长文写一半断 | `proxy_read_timeout` 调到 300s；服务端 `timeoutMs` 180000 |
| 启动报 EACCES | `/var/lib/story-relay` 属主是不是 `relay`；`dataFile` 路径拼写 |
| 报「上游接口异常 401」 | 服务器上 `config.json` 的 `apiKey` 错了或没余额 |
| 管理页 403 | Nginx `allow` 里没加你当前的公网 IP |
| 买家说额度没扣 | 看日志有没有 `[chat]` 行；正常请求一定会打 |

---

## 10. 上线前最后一张勾选表

- [ ] `ping ai.example.com` 解析到服务器 IP
- [ ] `https://ai.example.com/healthz` 返回 `{"ok":true}`
- [ ] 证书有效且 `certbot renew --dry-run` 通过
- [ ] 管理页从外网访问返回 403（只有白名单 IP 能进）
- [ ] 真实上游 Key 能出字，非流式和流式都测过
- [ ] 流式是逐字到达，不是一次性
- [ ] 错误码正常：错码 401、码用完 402、停用 403
- [ ] `/var/lib/story-relay` 属主 `relay`，重启后数据还在
- [ ] 备份 cron 已手动跑过一次，文件存在
- [ ] `config.json` 权限 640，`ls -l` 看不到别人可读
- [ ] 用客户端完整走通「装 → 填 → 测 → 写一章 → 扣额度」
- [ ] 客户文档里的地址已重新生成（`node server/tools/make-docs.cjs --addr https://ai.example.com/v1`）
