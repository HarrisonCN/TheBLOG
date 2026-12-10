# 正反方辩论（L88 · 1.88.0）

社区栏目新增 **正反方辩论** `/debates/`：一个辩题，正方、反方两栏发言。读之前先选一次自己的立场，读完再选一次，页面告诉你立场有没有变。投票只记在自己的浏览器里，不上传、不统计。演示站的出题人、昵称和发言全部虚构；举报与审核沿用 [社区守则](guidelines.md)（`/guidelines/`）。

- **页面**：`/debates/` 是辩题卡片列表（出题人、主题、正反方发言数）；`/debates/:slug/` 有辩题、背景、两栏发言（默认按时间，新的在前）。没有 JS 也能读完全部内容。
- **排序**：`sortPosts` 按时间（新的在前）或按赞同（多的在前，一样多新的在前，再一样保持原顺序），不改原数组。
- **立场投票**：`voteBefore` / `voteAfter` / `clearVote`；读后投票必须先有读前；重投读前会清掉读后；`shiftLine` 给出「没变」或「从 A 变成 B」。
- **校验**：主题 `life` / `tech` / `study` / `community`；辩题 ≤ 60 字；2–12 条发言，每条立场 `pro` / `con`、昵称 ≤ 12 字、内容 ≤ 200 字、日期、赞同数 0–999；正反方各至少一条。
- **只在本机**：投票（键 `ck:debate:votes`，辩题地址 → 读前 / 读后立场）；列表页在投过的辩题上显示「读前 → 读后」；数据坏了当作空记录。
- **1.66 结构**：视图 `debate-view` 按路由懒加载，`debate-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/debates`（键 `debates`，摘要含正反方发言数、不含发言）、`GET /api/debates/:slug`（键 `debate`）；站长 `GET /api/admin/debates`（含草稿）、`GET / PUT / DELETE /api/admin/debates/:slug`。
- **数据**：D1 迁移 `0070_debate.sql`（只做加法，接在 0069 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
