# 链接分享（L69 · 1.69.0）

社区栏目新增 **链接分享** `/bookmarks/`：大家分享的好链接——一句话推荐、标签和讨论，点赞只记在本机。
这一版的思路与测试来自 2026-11-09 预备但未上线的旧 L61 分支，按 1.59–1.68 的新结构重做。

- **页面**：`/bookmarks/` 是链接列表（标题、站点域名、分享者、标签、点赞数、讨论数），JS 加载后可切换排序；`/bookmarks/:slug/` 预渲染为推荐语与讨论，外链带 `nofollow ugc`。没有 JS 也完整。
- **规则**：`@blog/core/bookmarks-core`：地址必须是 https；标签 1–4 个；推荐语 1–4 段；讨论 0–50 条；演示站只收虚构内容。`hostOf`、`sortLinks` 为纯函数，web 与 worker 共用一份源码。
- **点赞**：只存在本机（localStorage），没有账号、没有网络请求。
- **1.66 结构**：视图 `bookmarks-view` 按路由懒加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目（字段中文名补 `sharer`、`comments`）；栏目图标 `external`（社区栏目内不重复）。
- **接口**：`GET /api/bookmarks`、`GET /api/bookmarks/:slug`；站长 `GET /api/admin/bookmarks`（含草稿）、`PUT / DELETE /api/admin/bookmarks/:slug`。
- **数据**：D1 迁移 `0052_bookmarks.sql`（只做加法，接在 0051 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
