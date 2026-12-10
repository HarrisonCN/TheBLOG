# 线上自习室（L86 · 1.86.0）

社区栏目新增 **线上自习室** `/study/`：番茄钟共学房间。每个人在自己的页面里计时、勾选今日目标，专注时长只记在自己的浏览器里。演示站的房主、自习室和目标全部虚构；没有实时语音或视频，不收集任何联系方式；举报与审核沿用 [社区守则](guidelines.md)（`/guidelines/`）。

- **页面**：`/study/` 是自习室卡片列表（房主、科目、番茄钟安排）；`/study/:slug/` 给开放时段、番茄钟安排与总时长、今日目标清单。没有 JS 也能读完全部内容。
- **番茄钟**：专注与休息交替、最后一轮不休息（`phases`）；按开始时刻推算当前阶段和剩余秒数（`tickAt`），切到别的标签页再回来也不会走偏；中途放弃已专注的整分钟保留，不重复计。
- **校验**：科目 `read` / `code` / `lang` / `exam` / `write`；每轮专注 15–90 分钟、休息 3–30 分钟、1–8 轮、整场不超过 8 小时；今日目标最多 5 条。
- **只在本机**：专注记录（键 `ck:study:log`，日期 → 分钟，一天最多 1440）与目标勾选（键 `ck:study:goals:<slug>`）；列表页显示今日、近 7 天和连续天数，数据坏了当作空记录。
- **1.66 结构**：视图 `study-view` 按路由懒加载，`study-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/study`（键 `rooms`）、`GET /api/study/:slug`（键 `room`）；站长 `GET /api/admin/study`（含草稿）、`GET / PUT / DELETE /api/admin/study/:slug`。
- **数据**：D1 迁移 `0068_study.sql`（只做加法，接在 0067 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
