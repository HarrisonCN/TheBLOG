# 代码片段（L114 / v1.114.0）

项目 › 代码片段，路由 `/snippets/` 与 `/snippets/:slug/`。一份片段一页：语言（Bash / TypeScript / JavaScript / Python / SQL / CSS / JSON / YAML / Go / Rust / 纯文本）、用途（命令行 / Git / 前端 / 数据 / 运维部署 / 其他）、难度（入门 / 常用 / 进阶）、最多 5 个标签、为什么存这段、用之前注意，以及 1–8 段代码（名字、代码、一句话解释）。每段最多 40 行，同一份里名字不能重复；代码原样保留换行和缩进（只去掉首尾空白），按 HTML 转义后放进 `<pre><code class="language-…">`。

与已有栏目不同：「经验帖」/howto/ 是按步骤的做法，「开源项目」/opensource/ 是整个仓库；这里是能直接复制走的几行代码。不挂 `photo` 主题；作为会员可投稿的内容栏目，自动接上 1.112 起的「会员投稿」。

- 数据：D1 表 `snippets`（迁移 0092，整份 JSON）；公开接口 `GET /api/snippets(/:slug)` 只给已发布，摘要只有段数和行数、不带代码；站长用 `/api/admin/snippets/:slug`（校验后整份写入）。键 snips / snip。
- 「复制」：JS 加载后每段显示「复制」按钮，用 `navigator.clipboard.writeText`；剪贴板不可用时选中代码并提示按 Ctrl+C / ⌘C。没有 JS 时代码块照样能选中复制。
- 「收藏清单」只存在读者自己的浏览器（键 `ck:snippets:saves`，最多 50 条），没有网络请求。
- 示例代码、作者昵称和说明全部虚构；不要贴密钥、令牌、内网地址或别人的私有代码。
- 栏目视图、客户端、共用 core、演示 mock 均为懒加载块。
- Cloudflare 部署与 D1 迁移保持 SKIPPED，未部署。
