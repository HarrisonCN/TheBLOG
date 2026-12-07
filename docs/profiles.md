# 成员主页与成就（L67 · 1.67.0，个人主页 2.0）

社区栏目新增 **成员主页与成就** `/members/`：社区成员的主页，展示简介、参与数据和按公开规则自动点亮的成就徽章。
这一版的思路与测试来自 2026-11-09 预备但未上线的旧 L59 分支（PR #60，已关闭），按 1.59–1.66 的新结构重做。

- **页面**：`/members/` 是成员卡片（加入日期、已获得成就数）；`/members/:slug/` 预渲染为简介、所在地（粗略，虚构）、参与数据（帖子、回答、被采纳、参加活动、最长连续天数）、外部链接（只允许 https，`rel="noopener nofollow ugc"`）和成就墙。没有 JS 也完整。
- **成就规则**：8 枚成就（第一帖、笔耕不辍、热心解答、最佳答案、聚会达人、连续七天、月度常客、老朋友），规则写在 `@blog/core/profiles-core` 的 `BADGES`，按数据自动计算；未获得的显示进度条（`<progress>`，带 `aria-label`）和「还差 N」。入站天数按主页更新日期计算，保证预渲染稳定。
- **交互**：JS 加载后成员页出现「只看已获得」，列表页出现排序（最近更新 / 成就最多 / 最早加入）；只在页面里隐藏、重排，没有网络请求。
- **1.66 结构**：核心在 `packages/core/src/profiles-core.ts`（`@blog/core/profiles-core`，web 与 worker 共用一份）；视图 `profiles-view` 走 `web/src/route-views.ts` 按路由懒加载（首屏 JS 188.3 → 188.6 KB，预算 195 不变）；登记到 `content-sections`（core）与 `content-registry`（worker），通用内容后台与 MCP `list/get/upsert/delete_content` 直接可用，字段表进 MCP 技能说明；Markdown 副本与 llms.txt 覆盖新栏目（字段中文名补了 joined / city / stats / meetups / streak / links）；栏目图标 `verified`（社区栏目内不重复）。
- **接口**：`GET /api/profiles`、`GET /api/profiles/:slug`；站长 `GET /api/admin/profiles`（含草稿）、`PUT / DELETE /api/admin/profiles/:slug`。演示站 mock 与 Worker 同形状（接口用 /api/profiles，避开已有的 /api/members 账号接口与 /api/admin/members 成员管理）；这是独立于登录账号的展示型主页（真实账号数据自动统计 SKIPPED）。
- **数据**：D1 迁移 `0050_members.sql`（只做加法，接在 0049 之后；`EXPECTED_MIGRATION` 同步为 0050_members）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。示例成员全部虚构。
