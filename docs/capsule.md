# 时间胶囊（L79 · 1.79.0）

专题栏目新增 **时间胶囊** `/capsule/`：写给未来的信。到期前只显示封面和开启时间，到期后才能读到全文，还可以下载日历提醒。演示站的写信人和信的内容全部虚构。

- **页面**：`/capsule/` 分「还没到期」（开启早的在前）和「已开启」两组；`/capsule/:slug/` 没到开启时间只有封面一句话和开启时间，已开启显示全文（分段、转义）。没有 JS 也能读完。
- **正文不外泄**：`@blog/core/capsule-core` 的 `publicItem` 在没到开启时间时把 `letter` 清空并标 `sealed: true`；Worker 的公开接口 `GET /api/capsule`、`/api/capsule/:slug` 都经过它（摘要里根本没有正文），站长接口 `GET /api/admin/capsule/:slug` 才给全文。预渲染的页面、Markdown 副本、llms.txt 里没有未开启的信。
  诚实说明：演示站是纯静态页面，示例数据（含未开启的示例信）为了让后台演示可用，同样打在懒加载的 JS 里——这是演示 mock 的限制，真正的保密靠 Worker 公开接口不下发正文。
- **按时区开启**：每封信选一个时区（北京时间 UTC+8 / 协调世界时 UTC / 东京时间 UTC+9，都没有夏令时），开启日期当天 0 点整即开；`opensAt` / `isOpen` / `daysLeft`（不足一天算一天）。开启日期必须是真实存在的日子，并晚于写信日期。
- **日历提醒**：JS 加载后详情页显示倒计时，`buildIcs` 生成整天事件的 .ics（CRLF、转义逗号分号换行，只含标题和开启时间，不含信的正文），在本机用 Blob 下载。没有网络请求，没有计时器，不读写本机存储。
- **1.66 结构**：视图 `capsule-view` 按路由懒加载，`capsule-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目。
- **接口**：`GET /api/capsule`、`GET /api/capsule/:slug`；站长 `GET /api/admin/capsule`（含草稿）、`GET / PUT / DELETE /api/admin/capsule/:slug`。
- **数据**：D1 迁移 `0062_capsule.sql`（只做加法，接在 0061 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。静态站到期后需要重新构建才会把信放进预渲染页面。
