# Motionary 18 全站点缀（1.93）

博客的动效库 Motionary 从 17.17 升到 **18.5.0**（npm 上的最新版），并在全站按需加了 18 个组件。代码在 `web/src/mo18.ts`、样式在 `web/src/mo18.css`。

## 放置方案

| 位置 | 组件 | 做什么 |
| --- | --- | --- |
| 全站提示消息 | `mo-glass-toaster`（液态玻璃提示） | 保存、发表、出错等提示改成液态玻璃卡片，从底部升起；600 ms 内没准备好就用原来的提示 |
| 首页大图轮播 | `mo-glass-button`（透明玻璃） | 「阅读全文」变成会折射背后照片的液态玻璃按钮 |
| 首页 / 关于 · 个人卡 | `mo-odometer` | 文章数、关注者、城市数从 0 滚到真实数字 |
| 首页侧栏 | `mo-border-beam` + `mo-pixel-status` + `mo-agent-run` | 新卡「MCP 写作台」：一道冰蓝光沿卡片边缘绕行，像素小人在写稿，下面演示 AI 通过 /mcp 起草文章的流程（标明是演示） |
| 文章页文末 | `mo-celebrate` | 「读完了，给自己放个小烟花」，冰蓝、钴蓝、白三色纸屑 |
| 归档页头部 | `mo-heatmap` | 近半年每天发布文章数的热力图 |
| 标签页头部 | `mo-tag-cloud` | 最常用的 14 个标签做成浮动标签云，点进原来的标签页 |
| 404 页 | `mo-bunny-state` + `mo-glass-button`（钴蓝玻璃） | 空状态小兔子和玻璃「返回首页」 |
| 关于页头部 | `mo-light-loader`（冰蓝线框地球） | 头部右侧一个慢慢转的地球 |
| 关于页「动效橱窗」 | `mo-tick-gauge`、`mo-jelly-switch`、`mo-drop-control`、`mo-cable-connect`、`mo-peel-button`、`mo-line-loop` ×2、`mo-moment-tile` | 可以直接玩的组件：刻度表显示真实的已发文章数和近 7 个月每月篇数 |
| 页脚 | `mo-glass-button`（透明玻璃） | 「回到顶部」压在雪山图上 |
| 归档日期选择、分页 | 原有 `usa-date-picker`、`usa-pagination` | 组件默认的紫色改成站点的钴蓝 |

## 约束

- **不进首屏**：`mo18.ts` 在页面画完后空闲时才加载，每个组件再在快进入视口（下方 400 px）时才下载自己的入口 `motionary/widgets/<名字>`。首屏 JS 194.8 / 195 KB（`motionary/runtime/text` 同时改为按需加载，抵消了新增的挂载代码）。
- **动效关闭**（站点设置）或系统开启**减少动态效果**时，一个组件都不加、一个块都不下载，页面和 1.91 完全一样。
- **替换类**（玻璃按钮、提示）先等组件注册成功再换，原元素隐藏保留；组件加载失败时原样可用。
- **配色**：只用冰蓝（`#cfe6ff` / `#7cc4ff`）到钴蓝（`#3b82f6` / `#2563eb` / `#1d4ed8`）一种强调色；组件自带的橙色、紫色默认值都覆盖掉；没有紫色渐变、彩虹或霓虹。
- **只改前端**：没有 Worker 和 D1 变化，新前端配旧 Worker 也能用。

## Sigilrail 18

`mcp-gateway` 已改名 **Sigilrail**（npm `@winstonsayno/sigilrail`，命令 `sigilrail`；旧包名仍同步发布）。示例配置 `gateway/gateway.config.yaml`、`docs/mcp-clients.md` 和 CI 都改用 `@winstonsayno/sigilrail@18`；config schema 仍是 v13，配置文件不用改。
