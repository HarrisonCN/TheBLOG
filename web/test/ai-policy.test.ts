/**
 * 1.65：AI 爬虫策略（@blog/core/ai-policy）与给 AI 读的文件（@blog/core/ai-files，预渲染与后台预览共用）
 * - robots.txt：Content Signals 一行；训练 / 问答两组爬虫按设置出现，每组都以 Disallow 结尾；后台目录不让抓；
 * - Markdown 副本：每个栏目的每条演示种子都能转成可读的 Markdown（标题、栏目、图片绝对地址，没有 undefined / [object Object]）；
 * - 字段中文名覆盖 49 个栏目里出现的所有键；
 * - llms.txt：H1、引用块、H2 分组、链接行、Optional；
 * - 详情路由 → 内容栏目的对照与前端登记表一致。
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_AI_POLICY, normalizeAiPolicy, type AiPolicy } from '@blog/core/ai-policy';
import { AI_ANSWER_CRAWLERS, AI_TRAINING_CRAWLERS, itemMarkdown, llmsTxt, postMarkdown, robotsTxt } from '@blog/core/ai-files';
import { CONTENT_SECTIONS, CONTENT_SECTION_KEYS } from '@blog/core/content-sections';
import { CONTENT_TEMPLATES } from '@blog/core/content-templates';
import { LABELS } from '@blog/core/content-labels';
import { CONTENT_WEB } from '../src/content-web';
import { sectionForRoute } from '../src/agent-files';
import { SEEDS } from './content-templates.test';

/** 按 RFC 9309 把 robots.txt 分组：连续的 User-agent 行开一组，之后的规则属于这组。 */
function groups(txt: string): { agents: string[]; rules: string[] }[] {
  const out: { agents: string[]; rules: string[] }[] = [];
  let cur: { agents: string[]; rules: string[] } | null = null;
  for (const raw of txt.split('\n')) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const [k, ...v] = line.split(':');
    const key = k!.trim().toLowerCase();
    const val = v.join(':').trim();
    if (key === 'user-agent') {
      if (!cur || cur.rules.length) out.push((cur = { agents: [], rules: [] }));
      cur.agents.push(val);
    } else if (key !== 'sitemap') cur!.rules.push(`${key}: ${val}`);
  }
  return out;
}

describe('AI 爬虫策略', () => {
  it('默认：不允许训练、允许问答、生成 llms.txt；normalizeAiPolicy 补齐缺失与错误类型', () => {
    expect(DEFAULT_AI_POLICY).toEqual({ train: false, answer: true, llmsTxt: true });
    expect(normalizeAiPolicy(undefined)).toEqual(DEFAULT_AI_POLICY);
    expect(normalizeAiPolicy({ train: true, answer: 'no', llmsTxt: 0 })).toEqual({ train: true, answer: true, llmsTxt: true });
  });

  it('两组爬虫名单：不重复、互不相交、都是合法的 user-agent 令牌', () => {
    const all = [...AI_TRAINING_CRAWLERS, ...AI_ANSWER_CRAWLERS].map((c) => c.agent);
    expect(new Set(all).size).toBe(all.length);
    for (const a of all) expect(a).toMatch(/^[A-Za-z][A-Za-z0-9-]*$/);
    expect(AI_TRAINING_CRAWLERS.map((c) => c.agent)).toEqual(expect.arrayContaining(['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot']));
    expect(AI_ANSWER_CRAWLERS.map((c) => c.agent)).toEqual(expect.arrayContaining(['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot']));
  });

  it('robots.txt：四种组合的 Content Signals 与分组', () => {
    const cases: [AiPolicy, string, boolean, boolean][] = [
      [{ train: false, answer: true, llmsTxt: true }, 'search=yes, ai-input=yes, ai-train=no', true, false],
      [{ train: true, answer: true, llmsTxt: true }, 'search=yes, ai-input=yes, ai-train=yes', false, false],
      [{ train: false, answer: false, llmsTxt: false }, 'search=yes, ai-input=no, ai-train=no', true, true],
      [{ train: true, answer: false, llmsTxt: true }, 'search=yes, ai-input=no, ai-train=yes', false, true],
    ];
    for (const [policy, signal, trainBlocked, answerBlocked] of cases) {
      const txt = robotsTxt(policy, { base: '/TheBLOG/', sitemap: 'https://x.example/TheBLOG/sitemap.xml' });
      const g = groups(txt);
      expect(g[0]!.agents).toEqual(['*']);
      expect(g[0]!.rules).toEqual([`content-signal: ${signal}`, 'allow: /TheBLOG/', 'disallow: /TheBLOG/admin/']);
      const blocked = (list: readonly { agent: string }[]) => g.some((x) => list.every((c) => x.agents.includes(c.agent)) && x.rules.join() === 'disallow: /TheBLOG/');
      expect(blocked(AI_TRAINING_CRAWLERS), JSON.stringify(policy)).toBe(trainBlocked);
      expect(blocked(AI_ANSWER_CRAWLERS), JSON.stringify(policy)).toBe(answerBlocked);
      for (const x of g) expect(x.rules.length, JSON.stringify(x)).toBeGreaterThan(0);
      expect(txt.trimEnd().endsWith('Sitemap: https://x.example/TheBLOG/sitemap.xml')).toBe(true);
      // 普通搜索引擎没有被单独拦
      expect(txt).not.toMatch(/User-agent: (Googlebot|Bingbot|Applebot)\s*$/m);
    }
    expect(robotsTxt(DEFAULT_AI_POLICY, { base: '/' })).not.toContain('Sitemap:');
  });
});

describe('Markdown 副本', () => {
  it('文章：标题、简介、元信息、封面、正文', () => {
    const md = postMarkdown({ title: '桂林夜游', summary: '等风停。\n第二行', contentMd: '## 小节\n\n正文', date: '2026-09-02T10:00:00Z', category: '摄影', tags: ['夜景', '旅行'], url: 'https://b.example/posts/a/', cover: 'https://b.example/c.webp' });
    expect(md).toBe('# 桂林夜游\n\n> 等风停。 第二行\n\n- 日期：2026-09-02\n- 分类：摄影\n- 标签：夜景、旅行\n- 原文：https://b.example/posts/a/\n\n![](https://b.example/c.webp)\n\n## 小节\n\n正文\n');
  });

  it('49 个栏目的每条种子都能转成可读的 Markdown；相对图片按 abs 补全', () => {
    const abs = (s: string) => (s.startsWith('/') ? `https://b.example${s}` : s);
    for (const s of CONTENT_SECTIONS) {
      for (const item of SEEDS[s.key]() as Record<string, unknown>[]) {
        const md = itemMarkdown({ label: s.label, url: `https://b.example${s.path}${item.slug}/`, item, abs });
        const where = `${s.key}/${item.slug}`;
        expect(md.startsWith('# '), where).toBe(true);
        expect(md, where).toContain(`- 栏目：${s.label}`);
        expect(md, where).toContain(`- 原文：https://b.example${s.path}${item.slug}/`);
        expect(md, where).not.toMatch(/undefined|\[object Object\]|NaN/);
        expect(md, where).not.toMatch(/\n{3,}/);
        for (const m of md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) expect(m[1], where).toMatch(/^https?:\/\//);
      }
    }
  });

  it('字段中文名覆盖 49 个栏目里出现过的每个键', () => {
    const missing = new Set<string>();
    const walk = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object')
        for (const [k, x] of Object.entries(v)) {
          if (!LABELS[k]) missing.add(k);
          walk(x);
        }
    };
    for (const k of CONTENT_SECTION_KEYS) walk(CONTENT_TEMPLATES[k].shape);
    expect([...missing]).toEqual([]);
  });
});

describe('llms.txt', () => {
  it('H1 站名、引用块简介、文章与栏目的 H2 分组、Optional；没有条目的栏目不出现', () => {
    const txt = llmsTxt({
      title: 'Winston Blog',
      description: '记录生活',
      siteUrl: 'https://b.example/',
      posts: [{ title: '欢迎 [新]', url: 'https://b.example/posts/welcome/index.md', summary: '第一篇\n多行' }],
      sections: [
        { label: '术语表', url: 'https://b.example/glossary/', items: [{ title: '光圈', url: 'https://b.example/glossary/aperture/index.md' }] },
        { label: '空栏目', url: 'https://b.example/empty/', items: [] },
      ],
      optional: [{ title: 'RSS', url: 'https://b.example/rss.xml' }],
    });
    const lines = txt.split('\n');
    expect(lines[0]).toBe('# Winston Blog');
    expect(lines[2]).toBe('> 记录生活');
    expect(txt).toContain('## 文章\n\n- [欢迎 新](https://b.example/posts/welcome/index.md): 第一篇 多行\n');
    expect(txt).toContain('## 术语表\n\n栏目首页：https://b.example/glossary/\n\n- [光圈](https://b.example/glossary/aperture/index.md)\n');
    expect(txt).not.toContain('空栏目');
    expect(txt).toContain('## Optional\n\n- [RSS](https://b.example/rss.xml)');
  });
});

describe('预渲染入口 agent-files', () => {
  it('详情路由 → 内容栏目与前端登记表一致；文章等其他路由不是内容栏目', () => {
    for (const k of CONTENT_SECTION_KEYS) expect(sectionForRoute(CONTENT_WEB[k].detail)?.key, k).toBe(k);
    for (const r of ['post', 'home', 'tag', 'album']) expect(sectionForRoute(r)).toBeUndefined();
  });
});
