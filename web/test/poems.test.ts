/**
 * L106 / v1.106.0 诗歌角：
 * - poems-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 情绪 / 韵脚枚举、1–12 节、日期不倒退）、意象统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/poems（只有已发布）、/api/poems/:slug、站长 PUT / DELETE；
 * - 新路由 /poems/（社区 › 诗歌角）与 /poems/:slug/：转义、诗节、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/poems-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/poems-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', couplet: '雨落在窗台（虚构）', imagery: '一小时', felt: '先写眼前的东西。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一首诗',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    theme: '窗边的雨',
    place: '旧书桌',
    category: 'modern',
    mood: 'gentle',
    rhyme: 'free',
    intro: '写下这首诗想讲什么。',
    fit: '适合想读短诗的人。',
    stanzas: [entry(), entry({ date: '2026-10-21', couplet: '玻璃上的水痕（虚构）', imagery: '一小时' }), entry({ date: '2026-11-10', couplet: '灯亮了（虚构）', imagery: '灯光' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, verses: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('poems-core', () => {
  it('合法条目通过；12 节也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ stanzas: Array.from({ length: 12 }, () => entry()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 情绪 / 韵脚、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ mood: 'loud' as never }))).toEqual(['mood']);
    expect(paths(base({ rhyme: 'sad' as never }))).toEqual(['rhyme']);
    expect(paths(base({ theme: 'x'.repeat(41) }))).toEqual(['theme']);
    expect(paths(base({ place: '' }))).toEqual(['place']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ fit: 'x'.repeat(121) }))).toEqual(['fit']);
  });
  it('诗节：1–12 节、日期格式、诗句 / 意象 / 感受长度、日期不能倒退', () => {
    expect(paths(base({ stanzas: [] as never }))).toEqual(['stanzas']);
    expect(paths(base({ stanzas: Array.from({ length: 13 }, () => entry()) as never }))).toEqual(['stanzas']);
    expect(paths(base({ stanzas: [entry({ date: '2026/10/01' })] as never }))).toEqual(['stanzas.0.date']);
    expect(paths(base({ stanzas: [entry({ couplet: '' })] as never }))).toEqual(['stanzas.0.couplet']);
    expect(paths(base({ stanzas: [entry({ imagery: 'x'.repeat(41) })] as never }))).toEqual(['stanzas.0.imagery']);
    expect(paths(base({ stanzas: [entry({ felt: 'x'.repeat(81) })] as never }))).toEqual(['stanzas.0.felt']);
    expect(paths(base({ stanzas: [entry({ date: '2026-10-05' }), entry({ date: '2026-10-05' }), entry({ date: '2026-10-01' })] as never }))).toEqual(['stanzas.2.date']);
    expect(C.stanzaOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('意象（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.images(it_.stanzas)).toEqual(['一小时', '灯光']);
    expect(C.spanDays(it_.stanzas)).toBe(40);
    expect(C.spanDays([entry()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.stanzaLine(it_.stanzas)).toBe('累计 2 条意象，跨度 40 天，最近一次 2026-11-10');
    expect(C.stanzaLine([entry({ couplet: '读书' })])).toBe('累计 1 条意象，最近一次 2026-10-01');
  });
  it('摘要有篇数、意象的条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', theme: '窗边的雨', mood: 'gentle', category: 'modern', stanzas: 3, images: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('fit' in s).toBe(false);
    expect(C.poemsLine(s)).toBe('窗边的雨 · 旧书桌 · 温柔 · 3 节诗');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机收藏清单：解析坏数据、去重、非法地址丢弃', () => {
    expect(C.parseSaves(null)).toEqual([]);
    expect(C.parseSaves('not json')).toEqual([]);
    expect(C.parseSaves('{"a":1}')).toEqual([]);
    expect(C.parseSaves('["a-1","Bad Key","a-1",3,"b"]')).toEqual(['a-1', 'b']);
    expect(C.parseSaves(JSON.stringify(Array.from({ length: 60 }, (_, i) => `s${i}`)))).toHaveLength(50);
  });
  it('加入 / 取消：保序、不改原数组、上限 50、非法地址不变', () => {
    const a = C.toggleSave([], 'q1');
    expect(a).toEqual(['q1']);
    const b = C.toggleSave(a, 'q2');
    expect(b).toEqual(['q1', 'q2']);
    expect(a).toEqual(['q1']);
    expect(C.toggleSave(b, 'q1')).toEqual(['q2']);
    expect(C.toggleSave(b, 'Bad')).toBe(b);
    const full = Array.from({ length: 50 }, (_, i) => `s${i}`);
    expect(C.toggleSave(full, 'new')).toBe(full);
    expect(C.toggleSave(full, 's3')).toHaveLength(49);
  });
  it('读出与卡片标签', () => {
    expect(C.saveLine([], 'q')).toBe('还没收藏：喜欢就点「收藏」。');
    expect(C.saveLine(['a', 'b'], 'q')).toBe('你的清单有 2 条，这一条还没收藏。');
    expect(C.saveLine(['a', 'q'], 'q')).toBe('你的清单有 2 条，这一条排在第 2 位。');
    expect(C.saveChip(['q'], 'q')).toBe('已收藏');
    expect(C.saveChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 诗歌角', () => {
    expect(parseRoute('/poems/')).toEqual({ name: 'poems' });
    expect(parseRoute('/poems/commute-corner-cafe/')).toEqual({ name: 'poemsitem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'poemsitem', slug: 'x' } as never)).toBe('/poems/x/');
    expect(sectionOf('poems' as never)?.id).toBe('community');
    expect(findEntry('community', 'poems' as never)?.href).toBe('/poems/');
  });
  it('详情：转义；诗节按节编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'poemsitem', slug: 'test-x' } as never, site, { poemsitem: base({ intro: '说明<i>x', fit: '规则<b>', theme: '主题<u>', stanzas: [entry({ couplet: '城<s>' }), entry({ date: '2026-10-09', felt: '一句<q>话', imagery: '量<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('主题&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-poemsitem="test-x"');
    expect((p.main.match(/class="pm-entry"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-pm-want hidden');
    expect(p.main).toContain('情绪：温柔');
    expect(p.main).toContain('韵脚：自由');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带主题 / 来处 / 情绪 / 篇数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', mood: 'calm', category: 'haiku' }));
    const l = renderRoute({ name: 'poems' } as never, site, { poems: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('窗边的雨 · 旧书桌 · 温柔 · 3 节诗 · 现代诗 · 最近一次 2026-11-10');
    expect(l.main).toContain('宁静 · 3 节诗 · 俳句');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-poems');
    expect(l.main).toContain('data-pm-chip="one"');
    expect(renderRoute({ name: 'poems' } as never, site, { poems: [] } as never).main).toContain('还没有诗。');
    expect(renderRoute({ name: 'poemsitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/poems', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/poems');
    const l = r.body as { verses: { slug: string; stanzas: number; images: number; last: string }[] };
    expect(l.verses.map((x) => x.slug)).toEqual(['rain-window', 'autumn-night', 'spring-pond']);
    expect(l.verses[0]).toMatchObject({ stanzas: 3, images: 3, last: '2026-11-03' });
    expect(l.verses[1]).toMatchObject({ stanzas: 3, images: 3, last: '2026-11-09' });
    expect(l.verses[2]).toMatchObject({ stanzas: 2, images: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/poems/draft-poem')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/poems')).body as { verses: { slug: string }[] };
    for (const s of list.verses) expect(validateItem(((await b.handle('GET', `/api/poems/${s.slug}`)).body as { verse: Item }).verse).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/poems/rain-window')).body as { verse: Item };
    expect(d.verse.fictional).toBe(true);
    expect(d.verse.stanzas).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/poems/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/poems/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/poems/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/poems/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/poems/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/poems/test-x', base({ stanzas: [entry({ date: '2026-11-01' }), entry()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/poems', undefined, adm)).body as any).verses.map((x: any) => x.slug)).toContain('draft-poem');
    expect((await b.handle('DELETE', '/api/admin/poems/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/poems/test-x', undefined, adm)).status).toBe(404);
  });
});
