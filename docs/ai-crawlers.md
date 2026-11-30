# AI 爬虫策略、Markdown 副本与 llms.txt（L65 · 1.65.0）

目标：**不被拿去训练模型，但仍能在 AI 的回答里被引用**；同时给 AI 和代理一份干净的 Markdown，而不是让它们去解析 HTML。

## 设置

后台「展示设置 → AI 与爬虫」（也可以用 MCP `update_settings` 的 `ai` 字段，或 `PUT /api/admin/settings`）：

| 设置 | 默认 | 作用 |
|---|---|---|
| 允许 AI 问答 / 搜索引用（`ai.answer`） | 开 | ChatGPT 搜索、Claude、Perplexity 等抓取后在回答里带上本站链接 |
| 允许拿去训练 AI 模型（`ai.train`） | 关 | GPTBot、ClaudeBot、Google-Extended 等训练用爬虫 |
| 生成 llms.txt（`ai.llmsTxt`） | 开 | 给 AI 的站点目录 |

设置存在 `settings` 单行 JSON 里（旧数据读出来自动补默认值），不需要数据库迁移。**保存后下次构建生效**：这些文件都是预渲染时写出的静态文件。
表单下面的「robots.txt 预览」按当前勾选实时显示将要生成的内容。

## robots.txt

```
User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Disallow: /admin/

# AI 训练：不允许
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: Meta-ExternalAgent
User-agent: Bytespider
Disallow: /

Sitemap: https://<站点>/sitemap.xml
```

- **Content Signals**（Cloudflare 提出，见 contentsignals.org）：`search` 搜索索引、`ai-input` AI 实时问答 / 引用（RAG、grounding）、`ai-train` 训练模型。`search` 始终是 `yes`。
- **两组爬虫**（名单在 `packages/core/src/ai-files.ts`）：
  - 训练：GPTBot（OpenAI）、ClaudeBot（Anthropic）、Google-Extended（Gemini 训练与 grounding 的控制令牌，不影响 Google 搜索）、
    Applebot-Extended（Apple 的控制令牌，不影响 Applebot 搜索）、CCBot（Common Crawl）、Meta-ExternalAgent、Bytespider。
  - 问答 / 搜索 / 用户发起的抓取：OAI-SearchBot、ChatGPT-User、Claude-SearchBot、Claude-User、PerplexityBot、Perplexity-User、DuckAssistBot、MistralAI-User。
  - 只有「不允许」的那组会写进 robots.txt（单独成组时，它们不再看 `*` 组的规则）。普通搜索引擎（Googlebot、Bingbot……）不受影响。
- 限制：robots.txt 是君子协定，靠爬虫自愿遵守；用户发起的抓取（ChatGPT-User 等）有的不看 robots.txt。要强制拦截得在 Cloudflare 的 WAF / Bot 管理里做。
  Google 的 AI 概览由 Googlebot 抓取，没法单独关掉而不影响搜索。名单会随各家发布新爬虫变化，改 `ai-files.ts` 即可。

## Markdown 副本

- 每篇文章、每个内容栏目条目（26 个栏目）的页面旁边都有一份 `index.md`（例如 `/posts/<slug>/index.md`、`/glossary/<slug>/index.md`），
  页面 `<head>` 里用 `<link rel="alternate" type="text/markdown" title="Markdown" href="…/index.md">` 指向它（llms.txt v2 的约定）。
- 文章：标题、简介、日期 / 分类 / 标签 / 原文链接、封面，然后是原始 Markdown 正文。
- 栏目条目：从结构化 JSON 通用转换——标题、简介、栏目 / 日期 / 原文，短字段列成「中文名：值」，长文字成段，对象数组按小标题展开，
  图片写成 `![替代文字](绝对地址)`（R2 上的 `/api/…` 图片用 API 的地址）。字段中文名在 `packages/core/src/content-labels.ts`（后台表单也用），
  单测保证 26 个栏目里出现过的每个键都有中文名。
- 只生成已发布的内容（预渲染本来就只拿得到已发布的）。

## llms.txt

`/llms.txt`（llmstxt.org 格式）：H1 站名、引用块简介、「文章」与每个栏目的 H2 分组，链接都指向上面的 Markdown 副本；`Optional` 里是 RSS 与站点地图。
需要站点绝对地址（`BLOG_SITE_URL`；演示站固定为 GitHub Pages 地址）。几家大模型厂商目前都没有承诺读取 llms.txt，所以做成可关的开关。

## 验收

- 单测：robots.txt 四种组合（按 RFC 9309 分组检查）、两组名单不重复不相交、26 个栏目每条演示种子的 Markdown、字段中文名全覆盖、llms.txt 结构、
  设置的默认值 / 旧数据补齐 / 部分更新 / 校验（Worker REST、MCP、演示 mock）。
- `npm run e2e`：用 MCP 关掉「问答」→ 正式构建 → robots.txt 写出两组与 `ai-input=no`，文章有 `index.md` 和 `<link rel="alternate">`，llms.txt 列出它。
- 浏览器：后台设置表单（1280 浅色 / 390 深色）勾选后预览立即更新、保存后重新打开保持、axe 0 个严重问题；演示站的 robots.txt、llms.txt、`index.md` 都能访问。

## 没做

- Cloudflare 的 Search for Agents（`/.well-known/search`，2026-11-25 公测、12 月 1 日起按 AI Search 计费）：目前没有证据表明主流 AI 会用它，暂不开。
- Worker 按 `Accept: text/markdown` 返回 Markdown（Cloudflare 的 Markdown for Agents）：页面是 Pages 上的静态文件，已经有 `index.md`。
- Pay per crawl / 按次收费：需要 Cloudflare 托管的域名与付费功能，个人博客暂不需要。
