# 笔友信（L82 · 1.82.0）

社区栏目新增 **笔友信** `/penpals/`：慢慢写信交朋友。按兴趣找笔友，信按距离走几天才送到，公开信箱和私信分开。演示站的笔名、地名和信的内容全部虚构。

- **页面**：`/penpals/` 是公开信箱，分「在路上」和「已送达」两组，每张卡片写着笔名、寄出地 → 收信地、预计（或已经）送达的日期和兴趣；`/penpals/:slug/` 在途的信只显示路线、距离、兴趣和预计送达，送达后显示全文（分段、转义）。没有 JS 也能读完。
- **在途延迟送达**：`@blog/core/penpals-core` 的 `transitDays` 按距离算路上要几天（500 公里以内 1 天，之后每 500 公里多 1 天，最多 14 天），`arrivesOn` / `arrivesAt` 给出送达日（北京时间 0 点整送达）。`publicItem` 在送达前把正文清空并标 `inTransit: true`；Worker 的公开接口都经过它（摘要里根本没有正文），站长接口才给全文。
  诚实说明：演示站是纯静态页面，示例数据为了让后台演示可用也打在懒加载的 JS 里——这是演示 mock 的限制，真正的保密靠 Worker 公开接口不下发正文。静态站送达后需要重新构建才会把信放进预渲染页面。
- **公开信箱与私信分开**：每封信有 `box`（`open` 公开信箱 / `private` 私信）。`isPublic` 只放行「已发布 + 公开信箱」；私信在公开接口、预渲染页面、Markdown 副本和 llms.txt 里都不存在（404），只有站长接口看得到。
- **按兴趣配对**：每封信写 1–5 个兴趣。JS 加载后列表页顶部出现兴趣按钮（出现多的在前），点选后两组信都按共同兴趣多少重新排序，并标出「共同兴趣 N 个」（`matchScore` 忽略大小写与首尾空格，`rankByInterests` 一样多时保持原顺序）。选中的兴趣只存在 localStorage（键 `ck:penpals:mine`，只保留页面上出现过的兴趣）。没有网络请求，没有计时器。
- **校验**：笔名 ≤ 20 字、寄出地 / 收信地 ≤ 20 字、距离 0–20000 的整数公里、兴趣 1–5 个、正文 ≤ 800 字；寄出地和收信地相同时距离不超过 50 公里。
- **1.66 结构**：视图 `penpals-view` 按路由懒加载，`penpals-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/penpals`、`GET /api/penpals/:slug`；站长 `GET /api/admin/penpals`（含草稿与私信）、`GET / PUT / DELETE /api/admin/penpals/:slug`。
- **数据**：D1 迁移 `0064_penpals.sql`（只做加法，接在 0063 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
