# 树洞（L70 · 1.70.0）

社区栏目新增 **树洞** `/treehole/`：匿名说说心里话，不署名、不留联系方式，审核通过才公开。
这一版的思路与测试来自 2026-11-09 预备但未上线的旧 L62 分支，按 1.59–1.69 的新结构重做。

- **页面**：`/treehole/` 是公开纸条列表（标题、心情、抱抱数）和「写纸条」入口；`/treehole/:slug/` 预渲染为纸条全文与匿名回应。没有 JS 也完整。
- **规则**：`@blog/core/treehole-core`：`moderate` 挡住手机号、邮箱、微信号、网址等可识别信息，`checkNote` 检查一整张纸条；纸条不署名、不收联系方式；演示站只收虚构内容。web 与 worker 共用一份源码。
- **审核**：新纸条一律先是草稿，就是审核队列；站长在通用内容后台通过后才公开。写纸条时在本机暂存待审核内容，可以撤回。
- **抱抱**：只存在本机（localStorage），没有账号、没有网络请求。
- **1.66 结构**：视图 `treehole-view` 按路由懒加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目（字段中文名补 `mood`、`hugs`）；栏目图标 `lock`（社区栏目内不重复）。
- **接口**：`GET /api/treehole`、`GET /api/treehole/:slug`；站长 `GET /api/admin/treehole`（含草稿）、`PUT / DELETE /api/admin/treehole/:slug`。
- **数据**：D1 迁移 `0053_treehole.sql`（只做加法，接在 0052 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
