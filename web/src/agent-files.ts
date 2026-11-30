/**
 * 1.65：预渲染用的「给 AI 读的文件」入口（只进 scripts/prerender.mjs 的 SSR 构建，不进浏览器包）。
 * robots.txt / llms.txt / Markdown 副本的生成都在 @blog/core/ai-files；这里补上「详情路由 → 内容栏目」的对照。
 */
import { CONTENT_SECTIONS, type ContentSectionKey } from '@blog/core/content-sections';
import { CONTENT_WEB } from './content-web';

export { normalizeAiPolicy } from '@blog/core/ai-policy';
export { itemMarkdown, llmsTxt, postMarkdown, robotsTxt } from '@blog/core/ai-files';
export { CONTENT_SECTIONS };

/** 详情路由名（例如 term、thread）→ 内容栏目；不是内容栏目详情页时 undefined。 */
export function sectionForRoute(name: string): (typeof CONTENT_SECTIONS)[number] | undefined {
  const key = (Object.keys(CONTENT_WEB) as ContentSectionKey[]).find((k) => CONTENT_WEB[k].detail === name);
  return key ? CONTENT_SECTIONS.find((s) => s.key === key) : undefined;
}
