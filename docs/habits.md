# 习惯打卡（L74 · 1.74.0）

社区栏目新增 **习惯打卡** `/habits/`：公开的打卡挑战，每天一件小事，连续天数按北京时间（Asia/Shanghai）算，漏了还能在规则内补卡。

- **页面**：`/habits/` 是挑战列表（起止日、天数、参与人数、能否补卡）；`/habits/:slug/` 预渲染为每日要求、补卡规则、小贴士和参与者排行（打卡天数、最长连续、完成率）。没有 JS 也能读完。
- **规则**：`@blog/core/habits-core`（web 与 worker 同一份源码）：`shDay` 取 Asia/Shanghai 的「今天」（UTC+8，没有夏令时）；`current` / `longest` 算连续天数（今天还没打卡时从昨天往回数，不算断）；`checkIn` 只在挑战期内、同一天只算一次；`makeUp` 受补卡次数和可补天数限制，只能补今天以前、还没打过卡的日子；`standings` 排行；`parseRec` 读本机记录时丢掉坏格式、挑战期外和未来的日子。
- **校验**：挑战 7–100 天；补卡次数 0–5，允许补卡时可补天数 1–3，不允许时必须为 0；参与者昵称不重复，打卡日期必须是有效日期且在挑战期内。示例全部虚构。
- **本机状态**：JS 加载后详情页多出「我的打卡」：今天打卡、补卡、当前 / 最长连续、剩余补卡次数和每天的格子，只保存在这台设备的 localStorage（键 `ck:habits:<slug>`）；清空要点两次。没有网络请求，没有计时器。
- **1.66 结构**：视图 `habits-view` 按路由懒加载，`habits-client` 只在挑战页加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目。
- **接口**：`GET /api/habits`、`GET /api/habits/:slug`；站长 `GET /api/admin/habits`（含草稿）、`PUT / DELETE /api/admin/habits/:slug`。
- **数据**：D1 迁移 `0057_habits.sql`（只做加法，接在 0056 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
