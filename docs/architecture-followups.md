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

