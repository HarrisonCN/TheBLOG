# 趣味测验（L87 · 1.87.0）

社区栏目新增 **趣味测验** `/quiz/`：社区出题的选择题。交卷后即时判分、标出每题对错并展开解析；成绩只记在自己的浏览器里，不上传、不排行。演示站的出题人和题目全部虚构；不收集任何个人信息；举报与审核沿用 [社区守则](guidelines.md)（`/guidelines/`）。

- **页面**：`/quiz/` 是测验卡片列表（出题人、主题、题数）；`/quiz/:slug/` 列出简介和每道题的选项。每题下面有「看答案与解析」折叠，没有 JS 也能读完全部内容。
- **判分**：`grade` 按选项序号比对，没作答不得分并单独计数；`verdict` 给评语（全对 / 八成以上 / 过半 / 其他）；`shareText` 生成可复制的成绩文字，不含个人信息。
- **校验**：主题 `general` / `science` / `language` / `life` / `tech`；1–10 道题，每题题干 ≤ 80 字、2–4 个互不重复的选项、答案序号必须在选项范围内、解析 ≤ 120 字。
- **只在本机**：成绩（键 `ck:quiz:best`，测验地址 → 最好成绩与作答次数；最好成绩取得分率更高者）；列表页在做过的测验卡片上显示最好成绩；数据坏了当作空记录。
- **1.66 结构**：视图 `quiz-view` 按路由懒加载，`quiz-client` 只在这两类页面加载；登记到 `content-sections` / `content-registry`，通用内容后台与 MCP 内容工具直接可用。
- **接口**：`GET /api/quiz`（键 `quizzes`，摘要含题数、不含题目）、`GET /api/quiz/:slug`（键 `quiz`）；站长 `GET /api/admin/quiz`（含草稿）、`GET / PUT / DELETE /api/admin/quiz/:slug`。
- **数据**：D1 迁移 `0069_quiz.sql`（只做加法，接在 0068 之后）；正式库迁移与 Cloudflare 部署 = SKIPPED-verifiable。
