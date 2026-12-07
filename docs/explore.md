# 社区导航（L80 · 1.80.0，里程碑）

社区栏目新增 **社区导航** `/explore/`：按兴趣逛社区的导览路线，加上「1.67 起新增的栏目」一览。演示站的路线和推荐理由全部虚构，但每一站都是站内真实存在的栏目入口。

- **页面**：`/explore/` 是路线卡片（方向、预计用时、站数、从哪一站开始）和下面的「1.67 起新增的栏目（14 个）」一览（1.67–1.80，每个版本一个栏目）；`/explore/:slug/` 依次列出路线的每一站（链接到栏目、带推荐理由）。没有 JS 也能读完。
- **规则**：`@blog/core/explore-core` 校验每条路线 3–8 站、站点编号不重复、**每一站必须是 content-sections 里已登记的栏目入口（例如 `/habits/`）且不重复**、预计用时 5–120 分钟的整数。
- **版本连续、路由已注册（单测）**：`newSections()` 取自 content-sections，`versionGaps()` 报告缺口和重复；测试断言 1.67–1.80 每个版本恰好一个栏目、都带字段表，并且每个栏目入口路径都能解析成已注册路由、在 site-map 里有入口、标签与登记表一致。
- **本机状态**：JS 加载后可以选自己的兴趣方向（可多选）：符合的路线排在前面并标注「符合你的兴趣」，也可以只看我的兴趣；只保存在这台设备（键 `ck:explore:interests`，坏数据会被丢掉）。没有网络请求，没有计时器。
- **1.66 结构**：视图 `explore-view` 按路由懒加载，`explore-client` 只在列表页加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目。
- **接口**：`GET /api/explore`、`GET /api/explore/:slug`；站长 `GET /api/admin/explore`（含草稿）、`PUT / DELETE /api/admin/explore/:slug`。
- **数据**：D1 迁移 `0063_explore.sql`（只做加法，接在 0062 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
