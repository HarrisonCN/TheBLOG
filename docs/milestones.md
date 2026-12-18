# 里程碑墙（L100 · 1.100.0）

社区栏目新增 **里程碑墙** `/milestones/`：个人的大小里程碑——怎么走到这一步、想感谢谁。每条有里程碑主题、场景（只写泛称）、类别（健康 / 学习 / 职场 / 创作 / 其他）、分量（小事 / 中等 / 大事）、心情（自豪 / 松了口气 / 有点累）、为什么这件事重要和想感谢的人，以及 1–12 段经过（日期、做了什么、感受、下一步）。读者可以点「鼓掌」把里程碑加进自己的清单，页面读出「你的清单有 3 条，这一条排在第 2 位」；清单只记在自己的浏览器里，不上传、不发给任何人。演示站的主题、作者昵称和内容全部虚构；写里程碑前按 [社区守则](guidelines.md)（`/guidelines/`），不在公开页面写私人电话、住址，感谢的人只写泛称。

本版是第 100 版。计划表里 L100 原是「探索页」，但 `/explore/` 社区导航已经存在（导览路线与新增栏目一览），没有备选——所以改做一个新栏目「里程碑墙」，与 `/year/` 年度回顾（按年汇总）、`/retro/` 每周复盘（按周记录）、`/habits/` 打卡（每天一件小事）不同：这里记的是一件事走到终点的那一刻。

- **页面**：`/milestones/` 是里程碑卡片（主题、场景、分量、段数、类别、最近一次）；`/milestones/:slug/` 有为什么重要、类别 / 分量 / 心情、想感谢的人、按段编号的经过和「累计 3 条感受，跨度 1 天，最近一次 …」。没有 JS 也能读完。
- **枚举**：类别 `health` / `study` / `work` / `create` / `other`；分量 `small` / `medium` / `big`；心情 `proud` / `relieved` / `tired`。
- **校验**：虚构声明；作者昵称 ≤ 12 字；主题 ≤ 40、场景 ≤ 30；原因 ≤ 200、想感谢的人 ≤ 120；经过 1–12 段，日期 `YYYY-MM-DD`，做了什么 ≤ 40、感受 ≤ 40、下一步 ≤ 80，**日期不能倒退**（`stepOrderIssues`，同一天可以）。
- **统计**：`feelings`（感受，按第一次出现去重）、`spanDays`、`stepLine`、`milestonesLine`。
- **只在本机**：键 `ck:milestones:cheers`（里程碑地址列表，按加入顺序，去重，最多 50 条）；`toggleCheer` 不改原数组，坏数据丢弃；列表页给清单里的里程碑标「已鼓掌」。
- **新增栏目一览**：`/explore/` 列出 1.100，共 28 项。
- **1.66 结构**：视图 `milestones-view` 按路由懒加载，`milestones-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/milestones`（键 `marks`，摘要含段数、感受条数和最近一次、不含正文）、`GET /api/milestones/:slug`（键 `mark`）；站长 `GET /api/admin/milestones`（含草稿）、`GET / PUT / DELETE /api/admin/milestones/:slug`。
- **数据**：D1 迁移 `0080_milestones.sql`（只做加法，接在 0079 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
