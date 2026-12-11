# 新人引导（L89 · 1.89.0）

社区栏目新增 **新人引导** `/welcome/`：新成员的上手清单。每份引导 3–8 步，每步带一句说明、大约几分钟，以及去哪一页的站内链接；还有一位「结伴人」的一句话。读者可以在每一步前勾选，页面显示完成进度和剩余时间，进度只记在自己的浏览器里，不上传、不统计。演示站的带路人、结伴人和内容全部虚构；遇到问题按 [社区守则](guidelines.md)（`/guidelines/`）。

- **页面**：`/welcome/` 是引导卡片列表（带路人、适合谁、步骤数、总用时）；`/welcome/:slug/` 有简介、结伴人的话、按顺序的步骤。没有 JS 也能读完并点链接。
- **适合谁**：`reader`（先看看）/ `writer`（想写点什么）/ `talker`（想找人聊）/ `helper`（想帮点忙）。
- **步骤去向**：只能指向已上线的站内页面白名单 `PLACES`（社区守则、使用指南、发现、新增栏目一览、成员、话题串、兴趣小组、问答、笔友信、留言板、线下聚会、加入社区），不接受外链。
- **完成进度**：`toggleStep` / `clearDone` / `progress` / `restMinutes` / `progressLine`；序号去重升序，越界和坏数据丢弃，不改原对象；全部完成显示「全部完成，欢迎加入！」。
- **校验**：虚构声明；带路人、结伴人昵称 ≤ 12 字；简介 ≤ 200 字；结伴人一句话 ≤ 80 字；步骤标题 ≤ 30 字、说明 ≤ 120 字、1–30 分钟。
- **只在本机**：键 `ck:welcome:done`（引导地址 → 已完成的步骤序号）；列表页在做过的引导上显示「已完成 2/5」。
- **1.66 结构**：视图 `welcome-view` 按路由懒加载，`welcome-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/guides`（键 `guides`，摘要含步骤数与总用时、不含步骤）、`GET /api/guides/:slug`（键 `guide`）；站长 `GET /api/admin/guides`（含草稿）、`GET / PUT / DELETE /api/admin/guides/:slug`。
- **数据**：D1 迁移 `0071_welcome.sql`（只做加法，接在 0070 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
