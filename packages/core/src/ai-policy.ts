/**
 * 1.65：AI 爬虫策略与给 AI 读的文件（预渲染时生成；后台「展示设置 → AI 与爬虫」、MCP update_settings 都改同一份设置）。
 *
 * - robots.txt：搜索引擎照常；AI 训练类爬虫（GPTBot、ClaudeBot、Google-Extended……）默认不允许，
 *   AI 问答 / 搜索类爬虫（OAI-SearchBot、Claude-SearchBot、PerplexityBot、用户发起的抓取……）默认允许——
 *   这样不被拿去训练，但仍能在 AI 回答里被引用。并写上 Cloudflare 的 Content Signals
 *   （search / ai-input / ai-train，见 https://contentsignals.org/）。robots.txt 是君子协定，爬虫自愿遵守。
 * - Markdown 副本：每篇文章、每个内容栏目条目的页面旁边放一份 index.md（llms.txt v2 的约定），
 *   页面 <head> 用 <link rel="alternate" type="text/markdown"> 指向它。
 * - llms.txt：站点简介 + 文章与栏目条目的 Markdown 链接（可在设置里关掉）。
 * 这个模块只放设置的类型、默认值与补齐函数（前台也要用，保持很小）；生成文件的代码在 ai-files.ts（只有预渲染与后台用）。
 */
export interface AiPolicy {
  /** 允许 AI 训练类爬虫（默认 false） */
  train: boolean;
  /** 允许 AI 问答 / 搜索类爬虫（默认 true；关掉后 AI 回答里也不会引用本站） */
  answer: boolean;
  /** 生成 /llms.txt（默认 true） */
  llmsTxt: boolean;
}
export const DEFAULT_AI_POLICY: AiPolicy = { train: false, answer: true, llmsTxt: true };

export function normalizeAiPolicy(v: unknown): AiPolicy {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof AiPolicy, unknown>>;
  const pick = (k: keyof AiPolicy) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : DEFAULT_AI_POLICY[k]);
  return { train: pick('train'), answer: pick('answer'), llmsTxt: pick('llmsTxt') };
}
