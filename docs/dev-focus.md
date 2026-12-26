# 开发者定位（2026-12）

博客现在写动效工具（Motionary）、AI 安全工具（Sigilrail）和 3D 世界（虚幻引擎仙侠游戏、Minecraft 模组、VRChat 场景），不再以摄影为主。

## 摄影栏目收起
- `web/src/site-map.ts`：栏目和条目多了 `topic` 字段，`HIDDEN_TOPICS` 里的主题（现在是 `photo`）不进导航、手机菜单、⌘K、首页「逛逛别的栏目」、全部栏目页和 sitemap。
- 路由、预渲染和后台数据都没动：旧链接（/works/、/gallery/、/gear/ ……）直接打开照样能看。没有数据库迁移。
- 想重新打开：把 `'photo'` 从 `HIDDEN_TOPICS` 里删掉。
- 「项目」栏目（原「技术」）挪到「文章」后面。

## 能玩的演示（/opensource/#lab）
- `labBand()`（sections-view.ts）在开源项目页放试玩区（1.113 起在作品展示下面）：Motionary 组件、Sigilrail 一次调用的演示动画、3D 小场景。
- 3D 小场景在 `web/src/lab3d.ts`：Canvas 2D 手写的小渲染器，不依赖 three.js；mo18.ts 在它快进入视口时才 `import('./lab3d')`，不进首屏。
- 动效关掉（`data-motion="off"`）时只显示一句说明；「减少动态效果」时 3D 只画静止的一帧。
