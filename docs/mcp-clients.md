# 用 Claude / Cursor 管理博客（MCP）

博客 Worker 自带一个 MCP 端点：`https://<你的域名>/mcp`（本地：`http://127.0.0.1:8787/mcp`）。

- 传输：Streamable HTTP（无状态，JSON 响应；`GET /mcp` 返回 405，属规范允许的行为）
- 协议版本（1.59 起两个时代同时服务，按请求体分流，规则与官方 TypeScript SDK v2 一致）：
  - **`2026-07-28`**（无状态核心）：没有 `initialize` 握手。每个请求在 `params._meta` 里带
    `io.modelcontextprotocol/protocolVersion` 和 `io.modelcontextprotocol/clientCapabilities`，HTTP 上必须带
    `MCP-Protocol-Version`、`Mcp-Method`（`tools/call` 还要 `Mcp-Name`，值可用 `=?base64?…?=` 编码）。
    `server/discover` 列出支持的修订、能力和说明；每个结果带 `resultType: "complete"` 和
    `_meta["io.modelcontextprotocol/serverInfo"]`，`tools/list` / `server/discover` 带缓存提示
    `ttlMs: 300000`、`cacheScope: "private"`（工具表随令牌作用域不同）。请求头和请求体对不上 → HTTP 400 +
    `-32020`；不支持的修订 → HTTP 400 + `-32022`（`data.supported` 列出可用修订）。这个修订删掉的方法
    （`initialize`、`ping` 等）按未知方法处理（`-32601`），批量请求里不能有 2026 请求。
  - **`2025-11-25`、`2025-06-18`、`2025-03-26`、`2024-11-05`**（握手修订）：`initialize` → `tools/list` /
    `tools/call`，和以前一样；老客户端不用改。
- 官方 TypeScript SDK v2（`@modelcontextprotocol/client`）默认走握手修订；要用 2026 修订，构造时传
  `versionNegotiation: { mode: 'auto' }`（先探测 `server/discover`，不行再回退）或 `{ mode: { pin: '2026-07-28' } }`。
  `npm run e2e` 两种都跑。
- 鉴权：`Authorization: Bearer <API token>`。Worker 里只存 token 的 SHA-256（`API_TOKEN_HASH`），明文 token 只交给客户端或网关。
  1.92 起还支持 **OAuth 2.1**（MCP 授权规范）：Claude 网页 / 桌面 / 手机的「自定义连接器」只填地址，站长在授权页输入后台密码（和二次验证码）后连上，见 [mcp-oauth.md](mcp-oauth.md)。
- 浏览器发来的跨站请求（`Origin` 不是本站且不在 `ALLOWED_ORIGINS`）会被拒绝（防 DNS rebinding）。

## 工具

| 工具 | 作用 | 备注 |
|---|---|---|
| `list_posts` | 列出文章（含草稿） | `status` = draft / published / all，`tag`、`limit`、`offset` |
| `get_post` | 按 slug 读取全文 | 含 Markdown |
| `create_post` | 新建文章 | 默认草稿；`status: "published"` 立即发布 |
| `update_post` | 修改文章 | 只传要改的字段；`newSlug` 可重命名 |
| `delete_post` | 永久删除 | `destructiveHint: true` |
| `publish_post` | 发布 / 撤回 | `published: false` 撤回为草稿 |
| `get_profile` / `update_profile` | 「关于」资料 | 局部更新 |
| `get_settings` / `update_settings` | 展示设置 | 主题、区块、精选、动效强度；1.65 起 `ai`（AI 爬虫策略，见 [ai-crawlers.md](ai-crawlers.md)） |
| `upload_image` | 上传图片到 R2 | base64，≤ 5 MB，PNG/JPEG/WebP/GIF/AVIF；返回可插入正文的 Markdown |
| `list_content` / `get_content` | 内容栏目（1.33–1.58 的 26 个）的条目列表 / 完整 JSON | 1.63 起；`section` 选栏目（`glossary`、`threads`…），含草稿 |
| `upsert_content` / `delete_content` | 整份写入 / 删除一个内容栏目条目 | 与站长后台、`/api/admin` 同一份校验；失败返回逐项问题。见 [content-admin.md](content-admin.md) |

## 1.64 起的扩展能力

三项都按 MCP 规范的扩展声明（`server/discover` / `initialize` 的 `capabilities`：`resources`、`extensions["io.modelcontextprotocol/ui"]`、`extensions["io.modelcontextprotocol/skills"]`），
不支持的客户端照旧只用工具，行为不变。

### 删除 / 覆盖前确认（2026-07-28 多轮请求 + elicitation）

- 带 `destructiveHint` 的工具执行前先请用户确认：`delete_post`、`delete_content`、`update_friends` / `update_gallery` / `update_favorites` / `update_section`（整表替换）、
  `revoke_badge`、`set_festivals`、`set_festival_calendar`、`set_projects`、`delete_my_work`（作者令牌删自己的作品）；`moderate_guestbook` / `moderate_sticky_note` / `moderate_inbox` 只有 `action: "delete"` 时确认。
- 条件：2026 修订的请求，且客户端在 `_meta["io.modelcontextprotocol/clientCapabilities"]` 里声明了表单式 `elicitation`（`{}` 或 `{ form: {} }`）。
- 过程：`tools/call` 先返回 `resultType: "input_required"`，`inputRequests.confirm` 是一个 `elicitation/create` 表单（一个 `confirm` 布尔字段，提示里写明删什么）；
  客户端带 `inputResponses.confirm` 重试同一个调用。`action: "accept"` 且 `confirm: true` 才执行；拒绝、取消、没勾选都返回
  `structuredContent: { cancelled: true, action }`，不执行，审计记录 `not_confirmed:<action>`。
- 官方 TypeScript SDK v2 会自动完成这一轮：构造 `Client` 时声明 `capabilities: { elicitation: { form: {} } }`，再
  `client.setRequestHandler('elicitation/create', …)` 返回用户的选择即可（`npm run e2e` 里有拒绝与确认两种）。
- 没有这项能力的客户端（包括所有 2025 握手修订的客户端）照旧直接执行，由宿主按 `destructiveHint` 自己弹确认。

### 预览卡片（MCP Apps）

- `get_post`、`get_content`、`upsert_content` 的工具定义带 `_meta.ui.resourceUri: "ui://winston-blog/preview.html"`。
- `resources/read` 返回自包含的 HTML（`text/html;profile=mcp-app`，内联样式与脚本，不加载外部脚本）；`_meta.ui.csp.resourceDomains`
  只放行站点（`SITE_URL`）与 Worker 自己的 origin（R2 图片在 `/api/` 下）。宿主把它放进沙箱 iframe，按 MCP Apps 协议
  （`ui/initialize` → `ui/notifications/tool-result`）把工具结果交给它，显示标题、状态、日期、简介、封面和字段概览。
- 已发布的条目在结果里带 `url`（`SITE_URL` + 栏目公开路径，文章是 `/posts/<slug>/`），卡片上的「在站点打开」经 `ui/open-link` 交给宿主打开；
  没配置 `SITE_URL` 时不带链接。数据一律当文字显示，不执行其中的 HTML。
- 验收：单测在 happy-dom 里按协议跑视图脚本；另用官方 `@modelcontextprotocol/ext-apps` 2.0.4 的 `AppBridge`（宿主端）在 Chromium 的沙箱 iframe 里
  验证了握手、主题、渲染、`ui/open-link`、`size-changed`、`ui/resource-teardown`（浅色 / 深色，无页面报错）。

### 技能 `blog-content`（Skills over MCP，SEP-2640）

- `skills/list` / `skills/get` 列出一个技能 `skill://winston-blog/blog-content/SKILL.md`；文件用 `resources/read` 读取，每个文件带 `sha256:` 摘要与字节数，
  客户端（例如官方 `SkillsClient`）读的时候逐一校验。
- 内容：`SKILL.md` 讲工作流程（先读后写、整份写回、新内容先存草稿、slug 规则、按校验问题逐条修正、可选字段整个省略、删除要确认），
  另有 26 份 `references/<栏目>.md`：参数、公开路径、字段说明——有字段表的 8 个栏目直接用字段表（类型、长度、枚举、必填 / 可选），
  其余用新建模板（`@blog/core/content-templates`）列出数据结构。
- 只对站长令牌（admin 作用域）可见；其他令牌的 `resources/list` 只有预览视图。
- Tasks 扩展这一版没有做：官方 SDK 2.4 对 2026 修订还没有 Tasks 的运行时，没法用官方客户端验收；Worker 上的长任务还需要 Durable Object 或队列。
  见 [architecture-followups.md](architecture-followups.md)。

## 方式零（1.92 起，推荐给 Claude）：自定义连接器 + OAuth

不用生成、复制任何令牌：

1. Claude（网页 claude.ai、桌面或手机 App）→ 设置 → 连接器（Connectors）→ 添加自定义连接器（Add custom connector）。
2. 名字随便填（例如「我的博客」），地址填 `https://<你的域名>/mcp`，高级设置里的 OAuth Client ID / Secret 留空。
3. 点「连接」→ 跳到博客的授权页：核对「完成后返回 claude.ai」，输入后台密码（开了二次验证还要验证码），权限选「站长（全部工具）」，点「允许连接」。
4. 回到 Claude，就能说「帮我写一篇关于 … 的文章，先存成草稿」。发布、删除、改设置之前，服务端说明会要求 Claude 先问你。

Claude Code 也能这样连：`claude mcp add --transport http blog https://<你的域名>/mcp`，然后在 `/mcp` 里选它点 Authenticate。
已连接的应用在后台「二次验证」页能看到、能撤销。细节和安全设计见 [mcp-oauth.md](mcp-oauth.md)。

## 方式一：客户端直连 Worker

生成 token：

```bash
node worker/scripts/hash-secret.mjs token
# TOKEN（交给客户端）: blog_xxxxxxxx
# API_TOKEN_HASH: 3f2a…   → cd worker && npx wrangler secret put API_TOKEN_HASH
```

**Claude Code**

```bash
claude mcp add --transport http blog https://blog.example.com/mcp --header "Authorization: Bearer blog_xxxxxxxx"
```

**Claude Desktop**（用 [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) 桥接成 stdio；`${BLOG_AUTH}` 由 mcp-remote 从 env 展开，冒号后不留空格可避免部分客户端的参数转义问题）

```json
{
  "mcpServers": {
    "blog": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://blog.example.com/mcp", "--header", "Authorization:${BLOG_AUTH}"],
      "env": { "BLOG_AUTH": "Bearer blog_xxxxxxxx" }
    }
  }
}
```

**Cursor**（`~/.cursor/mcp.json` 或项目内 `.cursor/mcp.json`）

```json
{ "mcpServers": { "blog": { "url": "https://blog.example.com/mcp", "headers": { "Authorization": "Bearer blog_xxxxxxxx" } } } }
```

## 方式二：经由 Sigilrail（原 mcp-gateway）

[Sigilrail](https://www.npmjs.com/package/@winstonsayno/sigilrail)（`@winstonsayno/sigilrail` 18，原名 `@winstonsayno/mcp-gateway`，旧包名仍同步发布；Node ≥ 24）是 Node 服务，不能跑在 Workers 里——把它跑在本机或服务器上，把博客作为 HTTP 上游接入，就能和其他 MCP 服务器一起统一鉴权、限流、审计。

示例配置：[`gateway/gateway.config.yaml`](../gateway/gateway.config.yaml)（config schema `version: 13`，`transport: streamable-http`，`headers.Authorization` 用 `${BLOG_MCP_TOKEN}` 从环境变量注入）。CI 用 Node 24 跑 `validate --strict`。

```bash
npx @winstonsayno/sigilrail@18 gen-key       # key 给客户端，hash 填进 auth.apiKeys
# 编辑 gateway.config.yaml：servers[0].url 改成你的 https://<域名>/mcp
export BLOG_MCP_TOKEN=blog_xxxxxxxx            # 博客 token 只留在网关这一侧
npx @winstonsayno/sigilrail@18 validate --strict -c gateway/gateway.config.yaml
npx @winstonsayno/sigilrail@18 start -c gateway/gateway.config.yaml
```

**从 v11 升级**：v17 起只读 schema v13，并要求 Node 24。用网关自带的迁移命令（每步留一份 `.bak`，`config rollback` 可撤销）：

```bash
npx @winstonsayno/sigilrail@18 config migrate --to v12 --in-place -c gateway/gateway.config.yaml
npx @winstonsayno/sigilrail@18 config migrate --to v13 --in-place -c gateway/gateway.config.yaml
```

本仓库的示例迁移时只有 `version` 一行变化。暂时不能升 Node 24：固定 `@winstonsayno/mcp-gateway@v14-lts`（14.9.x 维护线），保留 v12 配置。

然后客户端连网关：

```bash
claude mcp add --transport http gateway http://localhost:4000/mcp --header "Authorization: Bearer <gateway key>"
```

```json
{ "mcpServers": { "gateway": { "url": "http://localhost:4000/mcp", "headers": { "Authorization": "Bearer <gateway key>" } } } }
```

或者走网关的 REST：

```bash
curl -H "Authorization: Bearer <gateway key>" http://localhost:4000/api/v1/tools
curl -X POST http://localhost:4000/api/v1/tools/call -H "Authorization: Bearer <gateway key>" \
  -H "Content-Type: application/json" -d '{"tool":"list_posts","arguments":{"status":"all"}}'
```

## 安全提示

- token 等同后台权限（可删除文章）。泄露时：生成新 token → `wrangler secret put API_TOKEN_HASH`（可先用逗号同时放新旧两个哈希，切换完再删旧的）。
- 不要把 token 写进前端代码或提交到仓库。
