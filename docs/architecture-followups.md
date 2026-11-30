# 架构整理（P2）进度与后续

## 1.14.1 已完成
- **设计令牌文件** `web/src/styles/tokens.css`：字体（`@font-face`）+ 浅色 / 深色 CSS 变量，从 `styles.css` 抽出，`main.ts` / `admin.ts` 第一行导入。构建产物 CSS 与拆分前逐字节一致（css 185219 B / gzip 43872 B），像素对比与基线一致。
- **截图对比工具稳定化**：同一构建两次截图差异从最高 3.4% 降到 ≤0.0042%（图片改 eager + 逐屏滚动触发懒加载、等待 `img.decode()` 与字体、初始化时冻结动画 / reveal、`animations: 'disabled'`、隐藏光标、固定时钟与随机数）。

## 后续（未在 1.14.1 发布，原因如下）
1. **`render.ts` / `admin.ts` 按功能拆模块**（content / photography / community / music / admin 各功能）。已试做 `render.ts → render/{core,content,photography,community}.ts`（`render.ts` 保留路由分发并 `export *`，类型检查与单测通过），但 Rollup 在共享 chunk（music-core）里的模块排列变化让 JS gzip 增加约 550 B（+0.19%，首屏 +0.33%），违反"包体不增长"门槛，因此回退。下一步：用 `manualChunks` 固定 render 相关模块的 chunk 与顺序，或在拆分同时清理死代码抵消。
2. **CSS 分层 `@layer tokens, base, components, features, utilities`**：未分层规则永远压过分层规则，`admin.css` 与 Motionary 注入样式目前都是未分层的。迁移时需让二者保持现有优先级（放进最后一层或保持未分层），并以 390/1280 × 浅/深 像素对比 ≤ 0.01% 为门槛。
3. **死 CSS 清理**：用 Playwright CSS coverage 跑全部页面（390/1280 × 浅/深 + 后台），只删除从未命中且未在 TS 字符串中出现的选择器。

## 行为说明
- **RSS / JSON Feed 不再限条数**：自 1.14.1 起 `/rss.xml`、`/feed.json` 默认包含全部已发布文章（与站点地图一致，配合分页游标与摘要索引）。这是有意保留的行为；文章量很大时 feed 体积随之增长，如需上限可在后续版本加 `?limit=`。

## 1.43.0 性能预算调整与后续
- **现状**：1.36 起的内容栏目（`scaffold` 生成的列表 / 详情路由）都在 `render.ts` 里静态导入视图，视图又导入 `*-core.ts`（含只在演示 mock / Worker 用到的 `validateItem`），所以每个栏目给首屏 JS 加约 2 KB gzip。1.43.0 首屏 JS 196.3 KB 超过 195 KB 预算，预算调为 215 KB（见 docs/quality.md）。
- **后续**：① 内容栏目视图改为按路由懒加载（`needs()` 增加视图模块，`main.ts` / 预渲染在取数据时一起 `import()`），单测改为先加载视图；② 把 `validateItem` 拆到 `*-validate.ts`（web 与 worker 仍逐字相同），首屏只带展示用的纯函数。目标是首屏 JS 回到 195 KB 以内后把预算降回去。

## 1.52.0 性能预算再次调整与后续
- **现状**：1.51 起的社区 / 专题栏目共用 `ck-view.ts` 骨架，但每个栏目的视图与展示用核心函数仍随 `render.ts` 静态进首屏（实测每个约 +2.0 KB gzip），演示 mock 的示例数据进懒加载块（每个约 +1.3 KB）。1.52.0 首屏 JS 216.8 KB 超过 215 KB，预算按 1.65 预测值 +3% 调为 250 / 52 / 150 / 690 KB（见 docs/quality.md、scripts/perf-budget.json）。
- **后续（1.65 之后优先）**：① 内容栏目视图按路由懒加载（`needs()` 带上视图模块，`main.ts` / 预渲染取数据时一起 `import()`，单测先加载视图）；② 演示 mock 按栏目拆分懒加载块；目标是首屏 JS 回到 215 KB 以内后把预算降回去。

## 1.60.0 内容栏目视图按路由懒加载（已完成）
- 1.43 / 1.52 两次记下的首要性能工作：26 个内容栏目的视图改为按路由 `import()`（`web/src/route-views.ts`），`render.ts` 对各 core 只剩 `import type`（slug 正则在 `web/src/route-slugs.ts`，单测校验与 core 逐一相同）。`renderRoute` 保持同步：`main.ts` 在取数据时并行 `loadRouteView`，预渲染与单测（vitest `setupFiles`）一次性 `loadAllRouteViews()`，漏了加载时 `view()` 直接报错。
- 结果：首屏 JS 227.1 → 184.7 KB，预算降回 195 KB（见 docs/quality.md）。
- 原后续 ②「`validateItem` 拆到 `*-validate.ts`」不再需要：core 已经不在首屏。③「演示 mock 按栏目拆分懒加载块」没做：mock 只在演示站加载，最大懒加载块 131.7 / 150 KB。
- 仍可做：同一栏目的视图与页面脚本合成一块能把 JS 总量降约 12 KB，但 rolldown 的分组默认把依赖一并拉进去，需要 `includeDependenciesRecursively: false` 配合 `strictExecutionOrder`，等有把握时再做。

## 1.61.0 共享核心包（已完成）
- web 与 worker 共用的 50 个纯函数模块（47 个 `*-core.ts` + `content-kit`、`exif`、`note-style`、`badge-design`）从 `web/src` 与 `worker/src` 的两份副本合并成 npm workspace 包 `packages/core`（`@blog/core`，`exports: { "./*": "./src/*.ts" }`，直接以 TypeScript 源码被 Vite / wrangler / vitest 解析；预渲染的 SSR 构建把链接的 workspace 包一起打包）。
- `git mv` 保留了 worker 那份的历史；web 那份删除。web、worker、测试与演示 mock 的 412 处相对导入改为 `@blog/core/<模块>`；47 处「两份逐字相同」断言删除（其中 8 处同块里的迁移检查保留），换成 `web/test/core-package.test.ts` 守住：不再有同名副本、不再用相对路径引用、包内只引包内文件、版本与根一致。
- 包自己的 `tsconfig` 按 Cloudflare Workers 的类型检查（比浏览器 DOM 更严）；`npm run typecheck` 先查 `@blog/core` 再查 worker / web；`scripts/changelog.mjs --check` 把 `packages/core` 的版本与锁文件一并核对。
- 各功能文档里「web 与 worker 逐字相同」的说法是写那一版时的情况，没有逐篇改；以 README 与本文件为准。

## 1.62.0 工具链（已完成）与后续
- CI browser 任务：Playwright 1.47.2 → 1.65.1、axe-core 4.14.0 → 4.14.1，回到 `ubuntu-latest`（2026-11-09 起为 webkit 依赖固定在 24.04）。
- 小版本 / 补丁：vite 8.3.4 → 8.4.0、wrangler 4.149.0 → 4.169.0、@cloudflare/workers-types → 5.20261129.1、zod 4.6.5 → 4.6.7、marked 18.1.0 → 18.3.0、dompurify 3.4.16 → 3.5.0。
- **没做的大版本**（各自单独一版，先读迁移说明）：vitest 4 → 5、happy-dom 20 → 21、TypeScript 5.9 → 7（Go 实现，编译器 API / 插件生态变化最大）；@types/node 保持 22（与 Node 22 运行时一致）。

## 1.63.0 通用内容后台（已完成）与后续
- 26 个内容栏目登记在 `packages/core/src/content-sections.ts`（键、site-map 入口、接口路径、响应键、大小上限）；`worker/src/content-registry.ts` 接上各栏目的 `routeAdmin`，`index.ts` 的 26 段站长路由改成遍历，MCP 内容工具（`worker/src/content-mcp.ts`）也走同一张表。web 侧 `content-web.ts` 登记详情路由、校验函数与字段表（按需加载），`admin-content.ts` 是后台界面。见 [content-admin.md](content-admin.md)。
- 后续：① 预览改在 iframe 里加载前台样式表渲染（现在沿用后台的基础样式，个别栏目专用样式缺失，看起来比前台朴素）；② 导入改为服务端批量接口（现在逐条 PUT，不是事务）；③ 1.33–1.50 的 18 个栏目没有 content-kit 字段表（1.51 起的 8 个才有），表单按数据结构生成，没有字数上限提示和枚举下拉（校验照常）；给它们补字段表后表单会自动用上。

## 1.64.0 MCP 扩展能力（已完成）与后续
- 删除 / 覆盖前确认、MCP Apps 预览卡片、技能 `blog-content` 三项见 [mcp-clients.md](mcp-clients.md)。`CONTENT_SECTIONS` 加了公开路径 `path`（web 的路由表单测逐一核对），
  新建模板 `content-templates` 从 web 移到 `@blog/core`（MCP 技能说明也用它）；预览视图 `mcp-app-preview` 放在 core，worker 返回它、web 的 happy-dom 单测跑它的脚本。
- **没做：Tasks 扩展**（批量导入 / 导出变成后台长任务）。官方 TypeScript SDK 2.4 把 Tasks 标为 2025-11-25 的旧词汇、对 2026 修订没有运行时，
  没有官方客户端能验收；Worker 上的长任务还要 Durable Object 或 Queues 保存进度。等 SDK 支持后与「导入改为服务端批量接口」一起做。
- 后续：① OAuth 2.0 / OIDC 授权（2026 修订支持；现在是静态 Bearer 令牌 + 分级令牌）；② 预览卡片目前只覆盖单条，列表（`list_content`）可以再做一个视图；
  ③ 确认提示里带上条目标题（现在只写地址），需要先读一次。

## 1.65.0 AI 爬虫策略与 Markdown 副本（已完成）与后续
- 设置 `ai`（`@blog/core/ai-policy`：类型、默认值、补齐，前台也用，保持很小）；robots.txt / llms.txt / Markdown 副本的生成在 `@blog/core/ai-files`，
  只进预渲染（`web/src/agent-files.ts` 是 SSR 入口）与后台的 robots.txt 预览。第一次放在一个模块里时 rolldown 把爬虫名单分进了前台共用块（首屏 +0.9 KB），
  拆成两个模块后回到 +0.1 KB。字段中文名从 `web/src/content-form.ts` 移到 `@blog/core/content-labels`，补齐了 95 个键。
- 预渲染里每个详情页都经过同一个 `emit()`，Markdown 副本在那里生成：文章取 `ex.post`，内容栏目按详情路由找到栏目、在取到的数据里找 `slug` 相同的对象。
- 后续：① 设置改了以后自动触发一次 Pages 构建（现在要等下次部署）；② 名单随各家新爬虫更新时，可以考虑从 Cloudflare 的已知爬虫列表生成；
  ③ 想强制拦截时在 Cloudflare 的 WAF / Bot 管理里配，robots.txt 只是声明。

## 1.66.0 照片来源凭证（已完成）与后续
- 读取与验证在浏览器里（`web/src/photo-upload.ts` → `web/src/c2pa-client.ts`，官方 `@contentauth/c2pa-web` 0.17.2）：先用 `@blog/core/c2pa-read` 的 `hasC2pa` 嗅探，
  有内嵌凭证才加载库与 WASM；`Context` 关掉远程 manifest 与 OCSP。摘要类型、校验与说明在 `@blog/core/content-credentials`（影集校验与页面都用，保持很小）。
- CSP：正式站 `script-src` 加 `'wasm-unsafe-eval'`、加 `worker-src 'self' blob:`。
- 后续：① 保留原文件（站长可选，需要确认文件与凭证里都没有位置，服务端 `storeImage` 相应放行）；② 核对 C2PA 信任列表（需要网络与 CSP）；
  ③ 会员作品保存与显示凭证；④ 正文图片（Markdown）目前不保存凭证。
- 依赖审计：加入 c2pa-web 前后 `npm audit` 都是同样 3 个问题，都在开发依赖（vitest 4 的 @vitest/mocker、happy-dom 20），与这一版无关；修复要和 vitest / happy-dom 的大版本升级一起评估。

