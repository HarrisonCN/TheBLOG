# 游戏组队（L84 · 1.84.0）

社区栏目新增 **游戏组队** `/squads/`：按游戏、平台和段位找队友，开始时间自动换算成读者的时区，开始时间一到帖子自动关闭。演示站的游戏名、队伍和说明全部虚构，不收集任何联系方式。

- **页面**：`/squads/` 是组队帖列表，每张卡片写着游戏、平台、段位、已有 / 需要人数和开始时间（按帖子写的时区）；`/squads/:slug/` 给队伍说明、逐条列出的队伍约定和开始时间。没有 JS 也能读完全部内容。
- **时区换算**：帖子里的开始时间是「某个时区的钟点」（北京、东京、伦敦、阿姆斯特丹、纽约、洛杉矶、悉尼之一）。`@blog/core/squads-core` 的 `toInstant` 用 `Intl` 把它换成绝对时刻（夏令时按当天的偏移），`formatIn` 再换成任何时区的写法；JS 加载后详情页多一行「你的本地时间」。
- **自动关闭**：状态只由「现在」推出来，不写进数据库：开始时间之前是「招募中 · 还差 N 人」或「已满员」，开始时间那一刻起是「已结束」（`stateOf` / `stateLabel` / `untilLabel`，没有计时器）。列表页可勾选「只看招募中」。
- **只在本机**：「我感兴趣」只存在 localStorage（键 `ck:squads:<slug>`）。
- **校验**：平台 `pc` / `console` / `mobile`、段位 `any` / `new` / `mid` / `high`、队伍人数 2–10、已有人数 1–10 且不超过队伍人数、开始时间必须是真实存在的钟点（2 月 30 日不行）。
- **1.66 结构**：视图 `squads-view` 按路由懒加载，`squads-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **首屏瘦身**：⌘K 的页面关键词从 `site-map.ts` 搬到懒加载的 `site-keywords.ts`（面板第一次打开时随搜索索引一起加载），首屏 JS 194.9 → 192.1 KB；之后新栏目的关键词也写在这里。
- **接口**：`GET /api/squads`、`GET /api/squads/:slug`；站长 `GET /api/admin/squads`（含草稿）、`GET / PUT / DELETE /api/admin/squads/:slug`。
- **数据**：D1 迁移 `0066_squads.sql`（只做加法，接在 0065 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
