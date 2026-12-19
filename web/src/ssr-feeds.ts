/**
 * 预渲染（scripts/prerender.mjs）生成订阅源要用的纯函数。以前从 render.ts 重新导出，会把整个 open-core 拖进浏览器首屏；
 * 现在单独作为预渲染的 SSR 入口，浏览器端不会导入这个文件。
 */
export { atomFeed, buildFeed, feedPath, shareTags, FEED_FILE, FEED_TYPES } from '@blog/core/open-core';
