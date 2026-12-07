# 同城与校园（L76 · 1.76.0）

社区栏目新增 **同城与校园** `/local/`：按城市和学校分版，每个分版有推荐榜和本地帖，找到身边的人和好去处。演示站的地名全部虚构。

- **页面**：`/local/` 按「城市」「校园」分组列出分版；`/local/:slug/` 预渲染为推荐榜（按票数）和本地帖（最新在前）。没有 JS 也能读完。
- **虚构地点**：`@blog/core/local-core` 校验地名必须带「虚构」二字（例如「青禾市（虚构）」），写不进真实地名；帖子编号、推荐编号各自不能重复。
- **本机状态**：JS 加载后可以把某个分版设为「我的分版」（回到列表页置顶）、给推荐投一票（再点取消，总票数 = 基础票数 + 本机一票）、按类别筛选推荐、按标签筛选本地帖；只保存在这台设备（键 `ck:local:home`、`ck:local:votes:<slug>`，坏数据会被丢掉）。没有网络请求，没有计时器。
- **规则**：`filterPosts`、`rankRecs`（同票按名称的字符编码排序）、`parseVotes`、`toggleVote`、`parseHome`；web 与 worker 共用一份源码。
- **1.66 结构**：视图 `local-view` 按路由懒加载，`local-client` 只在分版页加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目。
- **接口**：`GET /api/local`、`GET /api/local/:slug`；站长 `GET /api/admin/local`（含草稿）、`PUT / DELETE /api/admin/local/:slug`。
- **数据**：D1 迁移 `0059_local.sql`（只做加法，接在 0058 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
