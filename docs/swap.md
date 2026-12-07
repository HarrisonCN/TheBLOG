# 互助交换（L71 · 1.71.0）

社区栏目新增 **互助交换** `/swap/`：闲置交换、免费送、借用和技能互助，写清楚我能提供什么、我需要什么。
这一版的思路与测试来自 2026-11-09 预备但未上线的旧 L63 分支，按 1.59–1.70 的新结构重做。

- **页面**：`/swap/` 是互助帖列表（筛选：类型、类别、只看进行中）；`/swap/:slug/` 预渲染为帖子全文（想换什么、结果）。没有 JS 也完整。
- **规则**：`@blog/core/swap-core`：类型（提供 / 需要）、类别、方式（交换 / 免费 / 借用）、发布人、大致地区；演示站只收虚构内容。web 与 worker 共用一份源码。
- **我感兴趣**：只存在本机（localStorage），没有账号、没有网络请求。
- **1.66 结构**：视图 `swap-view` 按路由懒加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目（字段中文名补 `cat`、`method`、`owner`、`wants`、`open`、`interested`、`result`）；栏目图标 `shuffle`（社区栏目内不重复）。
- **接口**：`GET /api/swap`、`GET /api/swap/:slug`；站长 `GET /api/admin/swap`（含草稿）、`PUT / DELETE /api/admin/swap/:slug`。
- **数据**：D1 迁移 `0054_swap.sql`（只做加法，接在 0053 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
