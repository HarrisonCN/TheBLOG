/**
 * L103 / v1.103.0 小账：
 * - trips-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 花费档 / 出行方式枚举、1–12 天、日期不倒退）、花费统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/trips（只有已发布）、/api/trips/:slug、站长 PUT / DELETE；
 * - 新路由 /trips/（社区 › 旅行小账）与 /trips/:slug/：转义、行程、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/trips-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/trips-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const day = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', spot: '老街早市（虚构）', spend: '免费，风很大', warn: '提前订票更便宜。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一份小账',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    dest: '周末短途',
    stay: '青年旅舍',
    category: 'city',
    budget: 'normal',
    ride: 'car',
    intro: '写下这次旅行想讲什么。',
    fit: '适合短途的人。',
    legs: [day(), day({ date: '2026-10-21', spot: '海边步道（虚构）', spend: '免费，风很大' }), day({ date: '2026-11-10', spot: '返程火车站（虚构）', spend: '车票 46 元' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, journeys: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('trips-core', () => {
  it('合法条目通过；12 天也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ legs: Array.from({ length: 12 }, () => day()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 花费档 / 出行方式、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ budget: 'loud' as never }))).toEqual(['budget']);
    expect(paths(base({ ride: 'sad' as never }))).toEqual(['ride']);
    expect(paths(base({ dest: 'x'.repeat(41) }))).toEqual(['dest']);
    expect(paths(base({ stay: '' }))).toEqual(['stay']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ fit: 'x'.repeat(121) }))).toEqual(['fit']);
  });
  it('行程：1–12 天、日期格式、去了哪 / 花费 / 避坑提示长度、日期不能倒退', () => {
    expect(paths(base({ legs: [] as never }))).toEqual(['legs']);
    expect(paths(base({ legs: Array.from({ length: 13 }, () => day()) as never }))).toEqual(['legs']);
    expect(paths(base({ legs: [day({ date: '2026/10/01' })] as never }))).toEqual(['legs.0.date']);
    expect(paths(base({ legs: [day({ spot: '' })] as never }))).toEqual(['legs.0.spot']);
    expect(paths(base({ legs: [day({ spend: 'x'.repeat(41) })] as never }))).toEqual(['legs.0.spend']);
    expect(paths(base({ legs: [day({ warn: 'x'.repeat(81) })] as never }))).toEqual(['legs.0.warn']);
    expect(paths(base({ legs: [day({ date: '2026-10-05' }), day({ date: '2026-10-05' }), day({ date: '2026-10-01' })] as never }))).toEqual(['legs.2.date']);
    expect(C.dayOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一天');
  });
  it('花费（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.spends(it_.legs)).toEqual(['免费，风很大', '车票 46 元']);
    expect(C.spanDays(it_.legs)).toBe(40);
    expect(C.spanDays([day()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.dayLine(it_.legs)).toBe('累计 2 条花费，跨度 40 天，最近一天 2026-11-10');
    expect(C.dayLine([day({ spot: '读书' })])).toBe('累计 1 条花费，最近一天 2026-10-01');
  });
  it('摘要有天数、花费条数和最近一天、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', dest: '周末短途', budget: 'normal', category: 'city', legs: 3, spends: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('fit' in s).toBe(false);
    expect(C.tripsLine(s)).toBe('周末短途 · 青年旅舍 · 适中 · 3 天行程');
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
  it('路由往返；社区 › 旅行小账', () => {
    expect(parseRoute('/trips/')).toEqual({ name: 'trips' });
    expect(parseRoute('/trips/commute-corner-cafe/')).toEqual({ name: 'tripsitem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'tripsitem', slug: 'x' } as never)).toBe('/trips/x/');
    expect(sectionOf('trips' as never)?.id).toBe('community');
    expect(findEntry('community', 'trips' as never)?.href).toBe('/trips/');
  });
  it('详情：转义；行程按天编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'tripsitem', slug: 'test-x' } as never, site, { tripsitem: base({ intro: '说明<i>x', fit: '规则<b>', dest: '目的地<u>', legs: [day({ spot: '城<s>' }), day({ date: '2026-10-09', warn: '一句<q>话', spend: '花费<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('目的地&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-tripsitem="test-x"');
    expect((p.main.match(/class="tp-day"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-tp-want hidden');
    expect(p.main).toContain('花费档：适中');
    expect(p.main).toContain('出行方式：自驾');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带目的地 / 住处 / 花费档 / 天数 / 最近一天；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', budget: 'thrifty', category: 'food' }));
    const l = renderRoute({ name: 'trips' } as never, site, { trips: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('周末短途 · 青年旅舍 · 适中 · 3 天行程 · 城市 · 最近一天 2026-11-10');
    expect(l.main).toContain('省钱 · 3 天行程 · 美食');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-trips');
    expect(l.main).toContain('data-tp-chip="one"');
    expect(renderRoute({ name: 'trips' } as never, site, { trips: [] } as never).main).toContain('还没有小账。');
    expect(renderRoute({ name: 'tripsitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/trips', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/trips');
    const l = r.body as { journeys: { slug: string; legs: number; spends: number; last: string }[] };
    expect(l.journeys.map((x) => x.slug)).toEqual(['city-trip', 'food-trip', 'nature-trip']);
    expect(l.journeys[0]).toMatchObject({ legs: 3, spends: 3, last: '2026-11-03' });
    expect(l.journeys[1]).toMatchObject({ legs: 3, spends: 3, last: '2026-11-09' });
    expect(l.journeys[2]).toMatchObject({ legs: 2, spends: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/trips/draft-trip')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/trips')).body as { journeys: { slug: string }[] };
    for (const s of list.journeys) expect(validateItem(((await b.handle('GET', `/api/trips/${s.slug}`)).body as { journey: Item }).journey).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/trips/city-trip')).body as { journey: Item };
    expect(d.journey.fictional).toBe(true);
    expect(d.journey.legs).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/trips/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/trips/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/trips/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/trips/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/trips/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/trips/test-x', base({ legs: [day({ date: '2026-11-01' }), day()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/trips', undefined, adm)).body as any).journeys.map((x: any) => x.slug)).toContain('draft-trip');
    expect((await b.handle('DELETE', '/api/admin/trips/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/trips/test-x', undefined, adm)).status).toBe(404);
  });
});
