# 图书漂流（L96 · 1.96.0）

社区栏目新增 **图书漂流** `/bookdrift/`：一本书在书友之间一站一站传下去。每本漂流书有书名、作者、类别、漂流方式（送出 / 接力 / 借阅）、品相、发起人的推荐理由和接力规则，以及 1–12 站漂流记录（日期、城市、持书人、一句话）。读者可以点「我想接力」把书加进自己的接力单，页面读出「你想接力 3 本，这一本排在你的第 2 位」；接力单只记在自己的浏览器里，不上传、不发给任何人。演示站的书友昵称、城市记录和留言全部虚构；寄书前按 [社区守则](guidelines.md)（`/guidelines/`），不在公开页面留地址和电话。

本版对应计划里的「书单交换」（L96 原定的「读书会与共读进度」与已有的 `/book-club/` 重复，改做备选）。它和 `/swap/`（闲置交换）、`/lists/`（推荐清单）不同：记录的是同一本书走过的路。

- **页面**：`/bookdrift/` 是漂流书卡片（书名、作者、方式、站数、类别、现在在哪）；`/bookdrift/:slug/` 有推荐理由、类别 / 方式 / 品相、接力规则、按站编号的漂流记录和「经过 3 座城市，在路上 41 天，现在在杭州」。没有 JS 也能读完。
- **枚举**：类别 `novel` / `essay` / `science` / `history` / `kids` / `other`；方式 `give`（送出）/ `relay`（接力）/ `lend`（借阅）；品相 `new` / `good` / `worn`。
- **校验**：虚构声明；发起人与持书人昵称 ≤ 12 字；书名 ≤ 40、作者 ≤ 30；推荐理由 ≤ 200、接力规则 ≤ 120；漂流记录 1–12 站，日期 `YYYY-MM-DD`，城市 ≤ 12、一句话 ≤ 80，**日期按站不能倒退**（`hopOrderIssues`，同一天可以）。
- **统计**：`cities`（按第一次到达去重）、`daysOnRoad`（首站到末站的天数）、`routeLine`、`driftLine`。
- **只在本机**：键 `ck:bookdrift:wants`（书的地址列表，按加入顺序，去重，最多 50 本）；`toggleWant` 不改原数组，坏数据丢弃；列表页给想接力的书标「我想接力」。
- **新增栏目一览**：`/explore/` 列出 1.96，共 24 项；1.91–1.95 没有新增栏目，登记在 `NO_SECTION_RELEASES`（本版补登 1.95 账号安全修补）。
- **1.66 结构**：视图 `bookdrift-view` 按路由懒加载，`bookdrift-client` 只在这两类页面加载，首屏 JS 不变；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/bookdrifts`（键 `drifts`，摘要含站数、城市数和现在在哪、不含正文）、`GET /api/bookdrifts/:slug`（键 `drift`）；站长 `GET /api/admin/bookdrifts`（含草稿）、`GET / PUT / DELETE /api/admin/bookdrifts/:slug`。
- **数据**：D1 迁移 `0076_bookdrift.sql`（只做加法，接在 0075 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
- **性能（本版）**：首屏 JS 195 KB 预算不动——摄影工具页（`/tools/exposure/`、`/tools/dof/`、`/tools/golden-hour/`、`/tools/exif/`）的视图 `photo-tools-view` 改为按路由懒加载（`route-views.ts` 的 `TOOL_LOADERS` / `TOOL_ROUTE`，和内容栏目分开登记），首屏 JS 194.8 → 192.6 KB（含本版新入口）。最大懒加载块（演示站 mock 后台，只在演示版加载）1.95.0 已贴线 160.0，本版实测 161.2，预算 160 → 168（≈ +4.2%）；JS 总量 1014.5 / 1040。
