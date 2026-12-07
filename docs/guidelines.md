# 社区守则与治理（L73 · 1.73.0）

社区栏目新增 **社区守则与治理** `/guidelines/`：守则按章节逐条写清楚，说明怎么举报、怎么处理，并公开每月的治理数据。
这一版的思路与测试来自预备但未上线的旧 L65 分支，按 1.59–1.72 的新结构重做。

- **页面**：`/guidelines/` 是列表（守则章节 + 治理透明度看板 + 举报表单）；`/guidelines/:slug/` 预渲染为章节全文（条文、示例、处理方式、本章记录）。没有 JS 也能读完守则。
- **规则**：`@blog/core/guidelines-core`：`checkReport` 检查举报表单（地址、理由；选「其他」必须写说明），`dashboard` 把各章的月度记录汇总成看板（收到举报、已删除、已警告、不成立、处理率）；web 与 worker 共用一份源码。示例全部虚构。
- **本机状态**：演示站不会发送举报，检查通过后只保存在这台设备上，显示为「已提交（仅本机）」，可以撤回。
- **1.66 结构**：视图 `guidelines-view` 按路由懒加载，举报脚本 `guidelines-client` 只在守则页加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目。
- **接口**：`GET /api/guidelines`、`GET /api/guidelines/:slug`；站长 `GET /api/admin/guidelines`（含草稿）、`PUT / DELETE /api/admin/guidelines/:slug`。
- **数据**：D1 迁移 `0056_guidelines.sql`（只做加法，接在 0055 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
