# 推荐清单（L78 · 1.78.0）

专题栏目新增 **推荐清单** `/lists/`：成员整理的书、影视、音乐、工具和好物清单，可以收藏喜欢的，也可以按自己的喜好调整条目顺序。演示站的整理人、条目名称和好物全部虚构。

- **页面**：`/lists/` 按类别（书 / 影视 / 音乐 / 工具 / 好物）分组列出清单；`/lists/:slug/` 预渲染为一份清单（3–12 项，按整理人排的顺序）和每项的推荐理由。没有 JS 也能读完。
- **规则**：`@blog/core/lists-core` 校验条目编号不能重复、同一份清单里条目名称不能重复、条目数 3–12、理由不超过 100 字。
- **本机状态**：JS 加载后可以收藏清单（回到列表页顶部显示「我收藏的清单」）、把条目上移 / 下移成自己的顺序（可一键还原原顺序）；只保存在这台设备（键 `ck:lists:fav`、`ck:lists:order:<slug>`，坏数据会被丢掉；清单后来新增的条目补在最后）。没有网络请求，没有计时器。
- **纯函数**：`readFav` / `parseFav` / `toggleFav`、`parseOrder` / `moveEntry` / `isOriginal` / `arrange`；web 与 worker 共用一份源码。
- **1.66 结构**：视图 `lists-view` 按路由懒加载，`lists-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目。
- **接口**：`GET /api/lists`、`GET /api/lists/:slug`；站长 `GET /api/admin/lists`（含草稿）、`PUT / DELETE /api/admin/lists/:slug`。
- **数据**：D1 迁移 `0061_lists.sql`（只做加法，接在 0060 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
