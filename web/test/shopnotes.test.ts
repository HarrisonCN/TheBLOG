/**
 * L97 / v1.97.0 探店笔记：
 * - shopnotes-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 方式 / 品相枚举、1–12 次、日期不倒退）、城市统计、在路上的天数、
 *   一行文字、本机「想去清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/shopnotes（只有已发布）、/api/shopnotes/:slug、站长 PUT / DELETE；
 * - 新路由 /shopnotes/（社区 › 探店笔记）与 /shopnotes/:slug/：转义、到店记录、想去区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/shopnotes-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/shopnotes-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const visit = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', dish: '牛肉面', who: '松子', note: '第一次。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一家店的探店笔记',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    venue: '转角咖啡',
    area: '老城区',
    category: 'cafe',
    price: 'mid',
    vibe: 'quiet',
    intro: '推荐理由。',
    tips: '两周内寄出。',
    visits: [visit(), visit({ date: '2026-10-21', dish: '葱油拌面', who: '海鸥' }), visit({ date: '2026-11-10', dish: '牛肉面', who: '青禾' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('shopnotes-core', () => {
  it('合法条目通过；12 次也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ visits: Array.from({ length: 12 }, () => visit()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 方式 / 品相、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ price: 'sell' as never }))).toEqual(['price']);
    expect(paths(base({ vibe: 'broken' as never }))).toEqual(['vibe']);
    expect(paths(base({ venue: 'x'.repeat(41) }))).toEqual(['venue']);
    expect(paths(base({ area: '' }))).toEqual(['area']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ tips: 'x'.repeat(121) }))).toEqual(['tips']);
  });
  it('到店记录：1–12 次、日期格式、点了什么 / 同行 / 一句话长度、日期不能倒退', () => {
    expect(paths(base({ visits: [] as never }))).toEqual(['visits']);
    expect(paths(base({ visits: Array.from({ length: 13 }, () => visit()) as never }))).toEqual(['visits']);
    expect(paths(base({ visits: [visit({ date: '2026/10/01' })] as never }))).toEqual(['visits.0.date']);
    expect(paths(base({ visits: [visit({ dish: '' })] as never }))).toEqual(['visits.0.dish']);
    expect(paths(base({ visits: [visit({ who: 'x'.repeat(13) })] as never }))).toEqual(['visits.0.who']);
    expect(paths(base({ visits: [visit({ note: 'x'.repeat(81) })] as never }))).toEqual(['visits.0.note']);
    expect(paths(base({ visits: [visit({ date: '2026-10-05' }), visit({ date: '2026-10-05' }), visit({ date: '2026-10-01' })] as never }))).toEqual(['visits.2.date']);
    expect(C.visitOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('城市（去重保序）、在路上的天数、路线读出', () => {
    const it_ = base();
    expect(C.dishes(it_.visits)).toEqual(['牛肉面', '葱油拌面']);
    expect(C.spanDays(it_.visits)).toBe(40);
    expect(C.spanDays([visit()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.visitLine(it_.visits)).toBe('点过 2 样，跨度 40 天，最近一次 2026-11-10');
    expect(C.visitLine([visit({ dish: '热可可' })])).toBe('点过 1 样，最近一次 2026-10-01');
  });
  it('摘要有次数、点过几样和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', venue: '转角咖啡', price: 'mid', category: 'cafe', visits: 3, dishes: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('tips' in s).toBe(false);
    expect(C.shopLine(s)).toBe('转角咖啡 · 老城区 · 人均 30–80 · 去了 3 次');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机想去清单：解析坏数据、去重、非法地址丢弃', () => {
    expect(C.parseWishes(null)).toEqual([]);
    expect(C.parseWishes('not json')).toEqual([]);
    expect(C.parseWishes('{"a":1}')).toEqual([]);
    expect(C.parseWishes('["a-1","Bad Key","a-1",3,"b"]')).toEqual(['a-1', 'b']);
    expect(C.parseWishes(JSON.stringify(Array.from({ length: 60 }, (_, i) => `s${i}`)))).toHaveLength(50);
  });
  it('加入 / 取消：保序、不改原数组、上限 50、非法地址不变', () => {
    const a = C.toggleWish([], 'q1');
    expect(a).toEqual(['q1']);
    const b = C.toggleWish(a, 'q2');
    expect(b).toEqual(['q1', 'q2']);
    expect(a).toEqual(['q1']);
    expect(C.toggleWish(b, 'q1')).toEqual(['q2']);
    expect(C.toggleWish(b, 'Bad')).toBe(b);
    const full = Array.from({ length: 50 }, (_, i) => `s${i}`);
    expect(C.toggleWish(full, 'new')).toBe(full);
    expect(C.toggleWish(full, 's3')).toHaveLength(49);
  });
  it('读出与卡片标签', () => {
    expect(C.wishLine([], 'q')).toBe('还没加入：想去就点「我想去」。');
    expect(C.wishLine(['a', 'b'], 'q')).toBe('你想去 2 家，这一家还没加入。');
    expect(C.wishLine(['a', 'q'], 'q')).toBe('你想去 2 家，这一家排在你的第 2 位。');
    expect(C.wishChip(['q'], 'q')).toBe('我想去');
    expect(C.wishChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 探店笔记', () => {
    expect(parseRoute('/shopnotes/')).toEqual({ name: 'shopnotes' });
    expect(parseRoute('/shopnotes/quiet-corner-cafe/')).toEqual({ name: 'shopnoteitem', slug: 'quiet-corner-cafe' });
    expect(routePath({ name: 'shopnoteitem', slug: 'x' } as never)).toBe('/shopnotes/x/');
    expect(sectionOf('shopnotes' as never)?.id).toBe('community');
    expect(findEntry('community', 'shopnotes' as never)?.href).toBe('/shopnotes/');
  });
  it('详情：转义；到店记录按次编号、带日期；想去区默认隐藏；不留地址的提醒指向社区守则', () => {
    const p = renderRoute({ name: 'shopnoteitem', slug: 'test-x' } as never, site, { shopnoteitem: base({ intro: '说明<i>x', tips: '规则<b>', venue: '店<u>', visits: [visit({ dish: '城<s>' }), visit({ date: '2026-10-09', note: '一句<q>话' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('店&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-shopnoteitem="test-x"');
    expect((p.main.match(/class="sn-visit"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-sn-want hidden');
    expect(p.main).toContain('人均：人均 30–80');
    expect(p.main).toContain('氛围：安静');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面留地址和电话');
  });
  it('列表页：卡片带店名 / 街区 / 人均 / 次数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', price: 'low', category: 'snack' }));
    const l = renderRoute({ name: 'shopnotes' } as never, site, { shopnotes: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('转角咖啡 · 老城区 · 人均 30–80 · 去了 3 次 · 咖啡茶饮 · 最近一次 2026-11-10');
    expect(l.main).toContain('人均 30 以下 · 去了 3 次 · 小吃甜点');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-shopnotes');
    expect(l.main).toContain('data-sn-chip="one"');
    expect(renderRoute({ name: 'shopnotes' } as never, site, { shopnotes: [] } as never).main).toContain('还没有探店笔记。');
    expect(renderRoute({ name: 'shopnoteitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/shopnotes', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/shopnotes');
    const l = r.body as { places: { slug: string; visits: number; dishes: number; last: string }[] };
    expect(l.places.map((x) => x.slug)).toEqual(['quiet-corner-cafe', 'noodle-house-notes', 'bakery-takeaway']);
    expect(l.places[0]).toMatchObject({ visits: 3, dishes: 3, last: '2026-11-21' });
    expect(l.places[1]).toMatchObject({ visits: 4, dishes: 3, last: '2026-12-05' });
    expect(l.places[2]).toMatchObject({ visits: 2, dishes: 2, last: '2026-11-29' });
    expect(JSON.stringify(r.body)).not.toContain('肉桂卷');
    expect((await b.handle('GET', '/api/shopnotes/draft-place')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/shopnotes')).body as { places: { slug: string }[] };
    for (const s of list.places) expect(validateItem(((await b.handle('GET', `/api/shopnotes/${s.slug}`)).body as { place: Item }).place).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/shopnotes/quiet-corner-cafe')).body as { place: Item };
    expect(d.place.fictional).toBe(true);
    expect(d.place.visits).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/shopnotes/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/shopnotes/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/shopnotes/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/shopnotes/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/shopnotes/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/shopnotes/test-x', base({ visits: [visit({ date: '2026-02-01' }), visit()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/shopnotes', undefined, adm)).body as any).places.map((x: any) => x.slug)).toContain('draft-place');
    expect((await b.handle('DELETE', '/api/admin/shopnotes/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/shopnotes/test-x', undefined, adm)).status).toBe(404);
  });
});
