# 自动开发日志草稿（L112 / v1.112.0，里程碑）

Motionary、Sigilrail 每发一个正式版本（GitHub Release），博客后台就多一篇写好的「开发日志」草稿；**只存草稿，从不自动发布**，发布还是站长自己在编辑器、文章列表或 MCP 的 `publish_post` 里点。

## 怎么工作

- Worker 已有的定时触发器（每 15 分钟）里加了任务 `devlog`（`worker/src/devlog.ts`）。每个关注的仓库**每小时最多查一次** GitHub：`GET /repos/{owner}/{repo}/releases?per_page=30`，带 ETag，没有新版本时 GitHub 回 304。
- 关注的仓库在 D1 表 `devlog_sources`（迁移 `0091_devlog.sql` 种下 `HarrisonCN/Motionary` 和 `HarrisonCN/sigilrail`）。每个版本的处理记录在 `devlog_releases`，主键 `(repo, tag)`：**一个版本只处理一次**，草稿被删掉也不会重新生成。
- **第一次检查**一个仓库时只记下已有的版本（状态 `baseline`），不给上线前的旧版本补一堆草稿。旧版本想要一篇：后台「自动开发日志」里点「生成草稿」，或 MCP `draft_devlog`。
- 预发布（`prerelease`、`-rc` / `-beta` 标签）和 GitHub 上的草稿 Release 跳过。
- 一次补发很多版本时，每个仓库每次最多生成 3 篇，剩下的下个小时接着生成。
- 草稿：分类和系列都是「开发日志」，slug `devlog-<项目>-<版本>`（例如 `devlog-motionary-18-6-0`）。slug 已被别的文章占用时跳过（状态 `exists`），不覆盖。
- GitHub 出错（限流、网络）只记在那个仓库上（后台能看到原因），不让定时任务报失败，下个小时自动重试。

## 1.112.1：GitHub 限流时改读订阅源

上线后发现：Cloudflare Workers 的出口 IP 是很多网站共用的，GitHub 公开 API「每个 IP 每小时 60 次」的额度常被同一出口的别的网站用完（我们自己每小时只用 2 次）。2026-12-20 和 12-22 起，Motionary 的检查连续报「GitHub 限流」，18.8.0 因此没生成草稿。

修法（仍然不需要任何密钥）：API 失败（限流、出错）时，改读 `https://github.com/<owner>/<repo>/releases.atom`。订阅源不走 API 额度，有标签、发布名、发布时间和渲染好的正文；`@blog/core/devlog-core` 的 `parseReleasesFeed` / `htmlToMd` 把正文转回 Markdown，之后的生成规则完全一样。订阅源不标预发布，靠标签名（`-rc` / `-beta`…）跳过。两边都失败才记错误，错误里写明两边的原因。手动「生成草稿」（`draft_devlog`）也走同一个备用来源。

上线后的第一次检查会把漏掉的 18.8.0 当作新版本，自动补一篇草稿（照旧只存草稿）。

## 正文怎么写

生成规则在 `packages/core/src/devlog-core.ts`（纯函数，web 与 worker 共用）：

- **没配 AI（默认）**：中文开头（哪天发的、接在哪一版之后、有没有不兼容改动、只在 GitHub 发布、新增了哪些组件）+ 按小节整理的更新要点（新增 / 改动 / 修复 / 测试 / 体积…，小节名译成中文，要点保留发布说明原文，不机器翻译）+ 链接（英文原文、与上一版的对比、仓库）。读不准的事实不写。
- **配了 AI**（Worker 变量 `AI_PROVIDER=openai-compatible` + `AI_API_URL` + `AI_API_KEY`，可选 `AI_MODEL`；与 L20 AI 辅助共用这套配置）：正文交给模型写成中文，要求只根据发布说明写、不编造；标题、摘要、标签和链接仍由规则生成。模型输出太短、中文太少或带脚本时退回默认版本。
- 也可以在 Claude 里通过连接器润色：`get_post` 读草稿，`update_post` 改正文，确认后再 `publish_post`。

## 站长能看到 / 做什么

- 后台 › 内容 › **自动开发日志**：关注的仓库、上次检查时间和错误、最近 40 个版本（草稿待审 / 已发布 / 草稿已删除 / 上线前就有），「审稿」打开编辑器，「现在检查」立刻查一次，「生成草稿」给旧版本补一篇。
- 接口（站长登录或站长令牌）：`GET /api/admin/devlog`、`POST /api/admin/devlog/sync`、`POST /api/admin/devlog/draft {repo, tag?}`。
- MCP 工具（站长）：`list_devlog_releases`（只读）、`sync_devlogs`、`draft_devlog`。都只写草稿。

## 需要配置什么

**什么都不用配**：两个仓库都是公开的。公开 API 的额度是按出口 IP 算的，可能被共用 IP 的别的网站用完，这时自动改读订阅源（见上）。

可选：`wrangler secret put GITHUB_TOKEN`（一个不需要任何权限的 GitHub 令牌）提高额度；以后关注私有仓库时需要它有那个仓库的只读权限。

## 测试

- `web/test/devlog-core.test.ts`：版本与 slug、正式版判断、发布说明解析（小节、续行、代码块）、事实（组件、不兼容、只在 GitHub）、草稿的标题 / 摘要 / 正文 / 链接、AI 正文的验收。
- `web/test/admin-devlog.test.ts`：后台面板渲染（转义、只给 GitHub 链接、审稿与生成按钮）与演示 mock。
- `worker/test/devlog.test.ts`：假 GitHub / 假 AI 服务器：首次只记录、同一小时不重复请求、304、新版本 → 草稿且不公开、删掉不重生、slug 冲突不覆盖、每次最多 3 篇、GitHub 出错不让 cron 失败、AI 正文与退回、后台接口与 MCP 工具。
- D1 迁移 0091 只做加法（两张新表 + 两行种子）。
