# 心愿墙（L85 · 1.85.0）

社区栏目新增 **心愿墙** `/wishes/`：贴出小心愿，路过的人可以「我来帮忙」认领，实现后许愿人晒出结果。演示站的昵称、心愿和结果全部虚构，不收集任何联系方式；举报与审核沿用 [社区守则](guidelines.md)（`/guidelines/`）。

- **页面**：`/wishes/` 是心愿卡片列表（昵称、分类、大小、待实现 / 已实现，以及「x / y 已实现」统计）；`/wishes/:slug/` 给心愿内容，已实现的心愿多一节「实现后的结果」和帮忙的人。没有 JS 也能读完全部内容。
- **状态**：直接由「是否已实现」推出，不用计时器：待实现 / 已实现（`stateOf` / `STATE_LABEL`）。
- **校验**：分类 `learn` / `make` / `life` / `fun`、大小 `tiny` / `small` / `big`；已实现的心愿必须写结果，待实现的不能带结果或帮忙的人。
- **只在本机**：「我来帮忙」认领只存在 localStorage（键 `ck:wishes:<slug>`），列表里认领过的待实现心愿标「你已认领」；列表可勾选「只看待实现」。
- **1.66 结构**：视图 `wishes-view` 按路由懒加载，`wishes-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/wishes`、`GET /api/wishes/:slug`；站长 `GET /api/admin/wishes`（含草稿）、`GET / PUT / DELETE /api/admin/wishes/:slug`。
- **数据**：D1 迁移 `0067_wishes.sql`（只做加法，接在 0066 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
- **预算**：JS 总量预算 810 → 850 KB、最大懒加载块 150 → 160 KB（实测 810.7 / 150.7），首屏 JS 192.9 / 195 不动，见 [quality.md](quality.md)。
