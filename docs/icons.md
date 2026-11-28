# 图标体系（1.59.0）

全站图标都在 `web/src/icons.ts`（24 × 24 描边 SVG，本仓库原创绘制），出现时描入、悬停 / 聚焦时动一下（`web/src/icon-motion.ts`）。
1.59 之前 97 个栏目 / 入口位置只用了 48 种图标，22 种被重复使用（`message` 一个就用了 6 次），1.33–1.58 新增的 26 个栏目里有 22 个
和别的入口共用图标；App 图标是用 `<text>` + `system-ui` 排的「W」，各平台字形不一样。这一版按设计稿重画，并加了单测守住。

## 规则

1. **画布与留白**：24 × 24，内容放进 20 × 20 活动区（四周留白 2）。参考形：圆 Ø20、方 18、竖 16 × 20、横 20 × 16。
2. **描边**：`stroke-width` 1.8、圆头圆角、只用 `currentColor`、不填色；实心圆点用 `h.01` 的零长线段画（这样也能描入）。
3. **留缝**：两条描边之间至少留 1（16px 下约 0.7px）。
4. **能描入**：`icon()` 给每段子路径加 `pathLength="1"`，按书写顺序描入；一个图标最多 5 段。
5. **同族同形**：对话类共用一个气泡（`question` 问号、`critique` 星、`message` 文字行），日历类共用一个日历框（`calendar`、`calendarPhoto`）。
6. **不重复**：同一栏目里入口图标不重复；栏目本身和它的首页入口可以同图标。
7. **有动作**：site-map 用到的图标都在 `icon-motion.ts` 的 `TABLE` 里有自己的悬停动作（其余图标用默认的 `pop`）。

## 1.59 新增 / 改动的图标

| 栏目 | 入口 → 图标 |
|---|---|
| 摄影 | 色彩研究 `swatch` · 作品幕后 `light` · 修图前后 `split` · 照片日历 `calendarPhoto` · 视觉杂志 `magazine` · 沉浸式展厅 `hall` · 构图辅助线 `thirds` · 扫街路线 `route` · 毕业作品集 `stack` · 影集 `story` |
| 社区 | 问答区 `question` · 话题广场 `hash` · 作品点评 `critique` · 留言与便签 `note` · 兴趣圈子 `circles` · 关注与动态流 `pulse` · 接龙写作 `relay` · 活动与聚会 `ticket` · 52 周挑战 `target` · 投票与小测验 `bars` · 社区动态 `feed` |
| 专题 | 读书会 `bookOpen` · 课程笔记 `cap` · 术语表 `glossary` · 摄影人访谈 `mic` · 书摘 `quote` |
| 工具 | 曝光计算器 `exposure` · 景深计算器 `depth` · 胶片记录 `film` · 拍摄清单 `clipboard` · EXIF 查看器 `inspect` |
| 文章 · 技术 · 关于 | 系列连载 `layers` · 更新日志 `commit` · 使用指南 `signpost` · 隐私说明 `eyeOff` |

- `book` 整体上移 1 个单位：原来底边画到 y = 23，和别的图标并排时低半截。
- 「专属徽章」卡片的 `kicker('award', …)` 引用了不存在的图标，`icon()` 一直悄悄把它换成 `link`；改为 `verified`。
- `feed`（社区动态）不在最初的设计稿里：设计稿漏了它和「小组」共用 `users`，单测发现后补画。

## 类型与单测

- `icons.ts` 的路径表是 `as const satisfies Record<string, string>`，`IconName` 是真正的字面量联合；`site-map.ts` 的
  `icon` 字段用 `IconName`，写错名字在编译期报错。`icon()` 仍接受任意字符串，给数据驱动的名字（徽章、书影音类型…）用，
  不认识的名字回退成 `link`。`hasIcon()`、`ICON_NAMES`、`hasIconMotion()` 供单测使用。
- `web/test/icons.test.ts`：site-map 图标存在且同一栏目内不重复；源码里字面量 `icon('…')` / `kicker('…')` 的名字都存在；
  site-map 图标都有悬停动作；每个图标的坐标都在 24 × 24 画布里；App 图标见下。

## App 图标（方向 A「路径 W」）

- 几何只有一份：`web/scripts/app-icons.mjs`（蓝底 `#2563eb` 圆角 14 + 白色 6.5 描边 W，路径 `M15 21l8 23 9-17 9 17 8-23`）。
- `node web/scripts/app-icons.mjs` 用 Playwright（`PW_DIR` 或全局）导出并写回 `web/public/`：`favicon.svg`、`favicon.ico`（32，内嵌 PNG）、
  `icons/icon-192.png`、`icons/icon-512.png`、`icons/icon-512-maskable.png`（满版；W 外缘半径 23.5，在 40% 安全圈 25.6 以内）、
  `icons/apple-touch-icon.png`（180，满版，iOS 自己切圆角）。生成的文件提交进仓库，构建不需要 Playwright；
  `--check` 只检查 `favicon.svg` 是否与几何一致（单测也查）。
- HTML 入口同时给 `favicon.ico`（`sizes="32x32"`）和 `favicon.svg`；预渲染的 `apple-touch-icon` 指向 180 的那张。
- 不另做深色版：蓝底在深色标签栏 `#0b111c` 上对比度 3.6:1。

## 没有做（如实记录）

- **平台图标**（`github` / `wechat` / `weibo` / `xiaohongshu` 等）仍是手描近似形，`xLogo` 和 `close` 仍是同一个叉：
  要么换成各平台官方提供的素材（按各自品牌规范），要么统一成「通用图标 + 平台名」，留给后续版本决定。
- **按尺寸档补偿描边**（16px 用 2.1、32px 用 1.6…）和**栏目色色块**（橙、绿两色的图标色要调深一档才到 3:1）只在设计稿里，
  还没有进 CSS。
- `flag` 旗面里的小星（2 个单位宽）16px 下看不清，没有改。
