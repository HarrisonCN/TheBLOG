# 平台质量基线（L32 / v1.32.0）

从 1.32.0 起，每个版本都要过下面四道关。CI 自动跑前三道；第四道（生产验收）在发版后手动跑并记录在 release 说明里。

## 1. 权限矩阵

`worker/test/permissions.test.ts`（Miniflare D1）：

| 对象 | 请求方式 | 期望 |
|---|---|---|
| 每个后台路由 `/api/admin/*`（从 `worker/src` 自动收集：`index.ts` 的后台分支 + 所有 `routeAdmin*` 函数里的 `sub === '/…'`） | 匿名 GET / POST / PUT / DELETE | 401 |
| 同上 | 会员 Bearer 令牌 | 401 / 403（会员不是站长） |
| 同上 | 站长 cookie，写操作不带 CSRF | 403 |
| 会员接口清单（资料、作品、关注、通知、收藏、私信、订阅、MCP 令牌、AI 建议、小组、账号安全…） | 匿名 / 伪造令牌 | 401 |
| 公开接口（主页、作品流、开放 API、小组列表） | 匿名 GET | 响应里没有邮箱 |

新增后台路由会自动进矩阵；新增 `/me/…` 会员子路由而没登记在清单里，「登记守卫」测试会失败。
1.32.0 首次运行时矩阵全部通过（没有发现越权路由），基线日志见发版记录。

## 2. 性能预算

`node scripts/perf-budget.mjs`（CI check 任务在 `build:demo` 之后运行），预算在 `scripts/perf-budget.json`，按 gzip 计：

| 项 | 1.31.0 基线 | 预算 |
|---|---|---|
| 首屏 JS（入口 + modulepreload） | 168.0 KB | 195 KB（1.60.0 起降回；1.52.0 起 250，1.43.0 起 215，原 195） |
| 首屏 CSS | 37.7 KB | 48 KB（1.43.0 起；原 45） |
| 最大懒加载块 | 100.6 KB | 160 KB（1.85.0 起；1.52.0 起 150，1.43.0 起 130，原 120） |
| JS 总量 | 530.0 KB | 850 KB（1.85.0 起；1.76.0 起 810，1.70.0 起 760，1.66.0 起 730，1.63.0 起 710，1.52.0 起 690，原 620） |

超预算 CI 失败。调高预算必须在 PR 里写明原因（新功能放进懒加载块通常就不会碰到首屏预算）。

**1.43.0 调整记录**：首屏 JS 实测 196.3 KB 超过 195 KB。1.36 起每个内容栏目的页面模板与共享核心都随路由表静态打包进首屏（每栏目约 +2 KB gzip），1.44–1.50 还计划 7 个栏目，因此把首屏 JS / 首屏 CSS / 最大懒加载块预算调到 215 / 48 / 130 KB（≈ 当前实测 +10%，JS 总量 620 KB 不变；1.50 预构建实测 212.4 / 44.4 / 123.5 / 606.5 KB，均在新预算内）。没有在本版做懒加载：`renderRoute` 是同步函数，预渲染与单测都直接调用，改成按路由懒加载需要一条异步渲染路径，代价不小。对应的优化（内容栏目视图按路由懒加载）记在 [architecture-followups.md](architecture-followups.md)。

**1.52.0 调整记录**：首屏 JS 实测 216.8 KB 超过 215 KB（1.52 预构建：首屏 JS 216.8 / 首屏 CSS 44.8 / 最大懒加载块 125.7 / JS 总量 615.2 KB）。1.51–1.65 计划每个版本新增一个社区 / 专题栏目，视图仍随路由表静态进首屏，实测每个栏目约 +2.0 KB 首屏、+1.3 KB 演示 mock 懒加载块（示例数据）、+4.5 KB JS 总量。按 1.65 的预测值（首屏 ≈ 243、懒加载块 ≈ 143、总量 ≈ 674、CSS ≈ 48 KB）留约 3% 余量，预算调为首屏 JS 250 / 首屏 CSS 52 / 最大懒加载块 150 / JS 总量 690 KB。这次调整是一次性覆盖 1.52–1.65 的计划内增长，不是放松门槛：每个版本仍在 CI 里实测，超出就失败。按路由懒加载内容栏目视图仍是首要后续工作（[architecture-followups.md](architecture-followups.md)）。

**1.60.0 调整记录**：内容栏目（1.33–1.58 的 26 个）视图改为按路由懒加载（`web/src/route-views.ts`；`renderRoute` 仍是同步函数，调用方先 `await loadRouteView(route)`，预渲染与单测一次性 `loadAllRouteViews()`），`render.ts` 不再为 slug 正则静态导入各 core（`web/src/route-slugs.ts`）。演示站实测：首屏 JS 227.1 → **184.7 KB**，低于最初的 195 KB，首屏 JS 预算降回 **195 KB**；首屏 CSS 45.7 / 最大懒加载块 131.7 KB 不变；JS 总量 636.9 → 676.1 KB（块数 79 → 132：每个栏目的视图、core、页面脚本各成一块，按块分别 gzip 的开销），总量预算 690 KB 不变。试过把每个栏目的视图与页面脚本合成一块，rolldown 的分组会把依赖一并拉进去，有两个栏目块被首屏预加载（首屏 194.9 KB），已撤回。

**1.63.0 调整记录**：JS 总量实测 693.8 KB 超过 690 KB（1.62.0 基线 677.4 KB / 128 块 → 693.8 KB / 130 块，+16.4 KB）。新增的通用内容后台：`admin-content` 懒加载块 11.8 KB（表单、结构模板、预览，只有站长后台加载）；后台要在浏览器里实时校验，26 个栏目 core 的校验函数不再被摇掉，共用 core 块合计 +4.2 KB（前台进栏目时多下载这几百字节）；admin 块 +0.2、rolldown 运行时 +0.2。首屏 JS 186.5 → 186.7 KB、首屏 CSS、最大懒加载块不变。JS 总量预算调为 **710 KB**（≈ 实测 +2.3%），其余不变。

**1.66.0 调整记录**：JS 总量实测 713.1 KB 超过 710 KB（1.65.0 基线 696.3 KB → 713.1 KB，+16.8 KB）。照片来源凭证用官方 `@contentauth/c2pa-web`：`c2pa-client` 懒加载块 13.0 KB（只有上传带凭证的照片时加载；另有约 9 MB 的 WASM 文件，不计入 JS），上传时的容器嗅探与摘要 `c2pa-read` 懒加载块 1.6 KB；页面上的「内容凭证」小标签与影集里凭证摘要的校验在共用块里，首屏 JS 186.8 → 188.3 KB。第一次把嗅探和摘要放在同一个 core 模块里时它们被分进了前台共用块（首屏 189.5 KB），拆成 `content-credentials`（校验与说明）和 `c2pa-read`（按需加载）后回到 188.3 KB。JS 总量预算调为 **730 KB**（≈ 实测 +2.4%），其余不变。

## 3. 浏览器矩阵

`scripts/browser-e2e.mjs`，CI `browser` 任务在 **chromium / firefox / webkit** 三个引擎里各跑一遍演示站：

- 页面：首页、文章、归档、作品、社区、小组、工具、曝光计算器、搜索、关于、加入、隐私、全部栏目、使用指南 `/guide/`、404。
- 视口：1280 浅色、390 深色（`prefers-reduced-motion: reduce`）。另有 l32 E2E 检查缩放重排：1280 的 200%（640 px）与 WCAG 1.4.10 的 320 px 下使用指南、首页、关于无横向溢出。
- 每页检查：axe（wcag2a + wcag2aa）严重 / 致命问题为 0、无横向溢出、无页面报错、「跳到正文」链接指向 `<main id="main">`、main 里恰好一个 h1。

本地：`PW_DIR=<装了 playwright 与 axe-core 的目录> node scripts/browser-e2e.mjs --browser firefox`。

**CI 运行环境（hotfix，2026-11-09）**：`browser` 任务固定在 `runs-on: ubuntu-24.04`。GitHub 把 `ubuntu-latest` 切到 Ubuntu 26.04 后，v1.54.0（a9e3e2b）的 main CI 里 `browser (webkit)` 在「Install Playwright + axe-core」一步失败：playwright 1.47.2 的 `install --with-deps webkit` 需要 libicu74、libxml2、libvpx9、libx264-164，26.04 没有这些包（重跑一次同样失败，不是偶发，也没有任何测试被执行）。测试与门槛未改动；`check` 任务仍用 `ubuntu-latest`。之后升级 Playwright 时一并评估放开固定。

**1.62.0 解除固定**：browser 任务的 Playwright 升到 1.65.1（官方支持 Ubuntu 26.04）、axe-core 升到 4.14.1，`runs-on` 回到 `ubuntu-latest`；`web/test/toolchain.test.ts` 守住「不再固定旧 Ubuntu、Playwright ≥ 1.65、axe-core 钉精确版本」。

## 4. 验收清单（每个版本）

1. 先写测试，保留失败日志（fail-before）。
2. Worker + Web 单元测试、类型检查、`npm run version:check` 全绿。
3. 新功能的 E2E 在 1280 浅色与 390 深色各跑一遍，axe 0。
4. 全量回归（历次版本的 E2E）全部通过。
5. PR 的 CI（check + browser ×3）全绿 → squash merge → GitHub Release `vX.Y.0` → `chore-freeze-1XY` 分支。
6. 线上：`build.json` 版本与提交一致、`scripts/ops/smoke.mjs --expect-version` 通过、新功能 E2E 在线上 1280 浅色与 390 深色通过、axe 0。

### SKIPPED-verifiable

没有 Cloudflare 凭据，所以真实 Worker / D1 / R2 / Durable Object / Cron 部署、灾备演练（真实恢复 D1 备份）、真实设备（iOS Safari、Android Chrome）只用 Miniflare 单元测试、演示站 mock 与 Playwright 引擎验证，标记为 **SKIPPED-verifiable**：代码随版本发布，但要在第一次真实部署后才能验证。

**1.70.0 调整记录**：JS 总量实测 730.5 KB 超过 730 KB（1.69.0 基线 725.3 KB → 730.5 KB，+5.2 KB）。树洞栏目的视图、客户端、共用 core 与演示 mock 各是一个按路由懒加载的块；首屏 JS 189.9 / 195 KB 未动。JS 总量预算 **730 → 760 KB**，其余不变。

**1.76.0 调整记录**：JS 总量实测 764.4 KB 超过 760 KB（1.75.0 基线 758.4 KB → 764.4 KB，+6.0 KB）。同城与校园栏目的视图、客户端、共用 core 与演示 mock 各是一个按路由懒加载的块；首屏 JS 192.4 / 195 KB、首屏 CSS 47.2 / 52、最大懒加载块 141.5 / 150 均未动。JS 总量预算 **760 → 810 KB**（1.80 的预测 ≈ 787 加约 3% 余量），首屏 JS 195 不调高。

**1.85.0 调整记录**：JS 总量实测 810.7 KB 超过 810 KB（1.84.0 基线 806.5 KB → 810.7 KB），最大懒加载块实测 150.7 KB 超过 150 KB（1.84.0 为 149.9 KB，聚合的栏目客户端块 `client-*.js` +0.8 KB）。心愿墙的视图、客户端、共用 core 与演示 mock 各是一个按路由懒加载的块；首屏 JS 192.9 / 195 KB、首屏 CSS 48 / 52 均未动。JS 总量预算 **810 → 850 KB**（1.86–1.90 五个栏目的预测 ≈ 837 加约 1.5% 余量），最大懒加载块预算 **150 → 160 KB**（预测 ≈ 155 加约 3%），首屏 JS 195 不调高。
