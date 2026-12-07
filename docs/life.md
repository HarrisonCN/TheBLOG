# 生活专栏（L72 · 1.72.0）

专题栏目新增 **生活专栏** `/life/`：家常菜谱和旅行笔记，菜谱能按人数换算用量，游记按天排好行程。
这一版的思路与测试来自预备但未上线的旧 L64 分支，按 1.59–1.71 的新结构重做。

- **页面**：`/life/` 是列表（筛选：菜谱 / 游记）；`/life/:slug/` 预渲染为全文（菜谱：食材表、步骤；游记：按天行程）。没有 JS 也完整。
- **规则**：`@blog/core/life-core`：菜谱必须有份数、用时、食材、步骤；游记不能有菜谱字段；`scaleAmount` 按人数换算用量，`byDay` 把行程按天分组；web 与 worker 共用一份源码。演示站只收虚构内容。
- **本机状态**：换算人数和步骤勾选只存在本机（localStorage / 页面内），没有账号、没有网络请求。
- **1.66 结构**：视图 `life-view` 按路由懒加载，换算脚本 `life-client` 只在菜谱页加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目（字段中文名补 `servings`、`minutes`、`ingredients`、`amount`、`unit`）；栏目图标 `heart`（全站入口里不重复）。
- **接口**：`GET /api/life`、`GET /api/life/:slug`；站长 `GET /api/admin/life`（含草稿）、`PUT / DELETE /api/admin/life/:slug`。
- **数据**：D1 迁移 `0055_life.sql`（只做加法，接在 0054 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
