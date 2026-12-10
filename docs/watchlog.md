# 观影追剧记录（L83 · 1.83.0）

社区栏目新增 **观影追剧记录** `/watchlog/`：片单、剧集进度、集数打卡、短评，以及默认折叠的防剧透长评。演示站的片名、剧情和评论全部虚构。

- **页面**：`/watchlog/` 是片单，每张卡片写着类型（电影 / 剧集）、年份、星级、总集数、类型标签和是否有防剧透长评；`/watchlog/:slug/` 先给公开短评，再给默认折叠的「防剧透长评（点开会剧透）」`<details>`，最后是追剧进度区。没有 JS 也能读完全部内容。
- **防剧透**：短评和长评是两个字段。短评必须不含剧透（≤ 200 字）；长评可选（≤ 600 字），只在详情页折叠显示，列表摘要和列表页里只有 `hasSpoiler` 标记，没有长评正文；长评不能和短评写成同一段。
- **追剧进度**：`@blog/core/watchlog-core` 的纯函数 `cleanWatched`（只留 1..总集数内的整数、去重升序）、`toggleEpisode`（打卡 / 取消，不改原数组）、`streakUpTo`、`nextEpisode`、`percent`、`statusOf`、`progressLabel`（「已看 3 / 12 集 · 25% · 下一集第 4 集」）。
- **打卡只在本机**：JS 加载后详情页出现集数按钮（电影是「我看过了」），列表页每张卡片显示自己的进度；已看集数只存在 localStorage（键 `ck:watchlog:<slug>`，读出时按总集数过滤，坏数据当空）。没有网络请求，没有计时器。
- **校验**：类型 `movie` / `series`、年份 1900–2100、总集数 1–200（电影必须是 1）、评分 1–5 的整数、类型标签 1–4 个。
- **1.66 结构**：视图 `watchlog-view` 按路由懒加载，`watchlog-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/watchlog`、`GET /api/watchlog/:slug`；站长 `GET /api/admin/watchlog`（含草稿）、`GET / PUT / DELETE /api/admin/watchlog/:slug`。
- **数据**：D1 迁移 `0065_watchlog.sql`（只做加法，接在 0064 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
