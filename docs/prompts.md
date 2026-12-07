# 每日一问（L77 · 1.77.0）

专题栏目新增 **每日一问** `/prompts/`：每天一个话题，看示例回答、翻往期归档，也可以把自己的回答写在本机。演示站的昵称和回答全部虚构。

- **页面**：`/prompts/` 按月份归档列出往期题目（新的在前）；`/prompts/<日期>/`（例如 `/prompts/2026-12-07/`）预渲染为当天的题目、提示和示例回答。地址就是日期，可以直接分享。没有 JS 也能读完。
- **规则**：`@blog/core/prompts-core` 校验地址必须等于日期、回答编号不能重复、回答日期不能早于题目的日期、回答不超过 200 字。
- **北京时间日界**：`shanghaiDay` 按 UTC+8 算「今天」（每天 0 点换题）；`pickToday` 取不晚于今天的最近一题；`phase` 区分今天 / 往期 / 还没到。
- **本机状态**：JS 加载后列表页标出「今日一问」、显示答过几题和连续几天（`streak`，今天没答就从昨天数起）；题目页可以写回答草稿（最多 200 字）并保存到本机，保存后这一天记为答过。只保存在这台设备（键 `ck:prompts:done`、`ck:prompts:draft:<日期>`，坏数据会被丢掉）。没有网络请求，没有计时器。
- **1.66 结构**：视图 `prompts-view` 按路由懒加载，`prompts-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用；Markdown 副本与 llms.txt 覆盖新栏目。
- **接口**：`GET /api/prompts`、`GET /api/prompts/:slug`；站长 `GET /api/admin/prompts`（含草稿）、`PUT / DELETE /api/admin/prompts/:slug`。
- **数据**：D1 迁移 `0060_prompts.sql`（只做加法，接在 0059 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
