/**
 * L96 / v1.96.0 图书漂流：
 * - bookdrift-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 方式 / 品相枚举、1–12 站、日期不倒退）、城市统计、在路上的天数、
 *   一行文字、本机「我想接力」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/bookdrifts（只有已发布）、/api/bookdrifts/:slug、站长 PUT / DELETE；
 * - 新路由 /bookdrift/（社区 › 图书漂流）与 /bookdrift/:slug/：转义、漂流记录、接力区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/bookdrift-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/bookdrift-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const hop = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', city: '北京', holder: '松子', note: '第一站。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一本书的接力',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    book: '小王子',
    bookAuthor: '圣埃克苏佩里',
    genre: 'novel',
    mode: 'relay',
    condition: 'good',
    intro: '推荐理由。',
    rules: '两周内寄出。',
    hops: [hop(), hop({ date: '2026-10-21', city: '天津', holder: '海鸥' }), hop({ date: '2026-11-10', city: '北京', holder: '青禾' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('bookdrift-core', () => {
  it('合法条目通过；12 站也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ hops: Array.from({ length: 12 }, () => hop()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 方式 / 品相、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ genre: 'poem' as never }))).toEqual(['genre']);
    expect(paths(base({ mode: 'sell' as never }))).toEqual(['mode']);
    expect(paths(base({ condition: 'broken' as never }))).toEqual(['condition']);
    expect(paths(base({ book: 'x'.repeat(41) }))).toEqual(['book']);
    expect(paths(base({ bookAuthor: '' }))).toEqual(['bookAuthor']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ rules: 'x'.repeat(121) }))).toEqual(['rules']);
  });
  it('漂流记录：1–12 站、日期格式、城市 / 持书人 / 一句话长度、日期不能倒退', () => {
    expect(paths(base({ hops: [] as never }))).toEqual(['hops']);
    expect(paths(base({ hops: Array.from({ length: 13 }, () => hop()) as never }))).toEqual(['hops']);
    expect(paths(base({ hops: [hop({ date: '2026/10/01' })] as never }))).toEqual(['hops.0.date']);
    expect(paths(base({ hops: [hop({ city: '' })] as never }))).toEqual(['hops.0.city']);
    expect(paths(base({ hops: [hop({ holder: 'x'.repeat(13) })] as never }))).toEqual(['hops.0.holder']);
    expect(paths(base({ hops: [hop({ note: 'x'.repeat(81) })] as never }))).toEqual(['hops.0.note']);
    expect(paths(base({ hops: [hop({ date: '2026-10-05' }), hop({ date: '2026-10-05' }), hop({ date: '2026-10-01' })] as never }))).toEqual(['hops.2.date']);
    expect(C.hopOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一站');
  });
  it('城市（去重保序）、在路上的天数、路线读出', () => {
    const it_ = base();
    expect(C.cities(it_.hops)).toEqual(['北京', '天津']);
    expect(C.daysOnRoad(it_.hops)).toBe(40);
    expect(C.daysOnRoad([hop()])).toBe(0);
    expect(C.daysOnRoad([])).toBe(0);
    expect(C.routeLine(it_.hops)).toBe('经过 2 座城市，在路上 40 天，现在在北京');
    expect(C.routeLine([hop({ city: '成都' })])).toBe('经过 1 座城市，现在在成都');
  });
  it('摘要有站数、城市数和现在在哪、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', book: '小王子', mode: 'relay', genre: 'novel', hops: 3, cities: 2, now: '北京' });
    expect('intro' in s).toBe(false);
    expect('rules' in s).toBe(false);
    expect(C.driftLine(s)).toBe('《小王子》· 圣埃克苏佩里 · 接力 · 漂了 3 站');
    expect(C.allGenres([{ genre: 'a' }, { genre: 'b' }, { genre: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机接力单：解析坏数据、去重、非法地址丢弃', () => {
    expect(C.parseWants(null)).toEqual([]);
    expect(C.parseWants('not json')).toEqual([]);
    expect(C.parseWants('{"a":1}')).toEqual([]);
    expect(C.parseWants('["a-1","Bad Key","a-1",3,"b"]')).toEqual(['a-1', 'b']);
    expect(C.parseWants(JSON.stringify(Array.from({ length: 60 }, (_, i) => `s${i}`)))).toHaveLength(50);
  });
  it('加入 / 取消：保序、不改原数组、上限 50、非法地址不变', () => {
    const a = C.toggleWant([], 'q1');
    expect(a).toEqual(['q1']);
    const b = C.toggleWant(a, 'q2');
    expect(b).toEqual(['q1', 'q2']);
    expect(a).toEqual(['q1']);
    expect(C.toggleWant(b, 'q1')).toEqual(['q2']);
    expect(C.toggleWant(b, 'Bad')).toBe(b);
    const full = Array.from({ length: 50 }, (_, i) => `s${i}`);
    expect(C.toggleWant(full, 'new')).toBe(full);
    expect(C.toggleWant(full, 's3')).toHaveLength(49);
  });
  it('读出与卡片标签', () => {
    expect(C.wantLine([], 'q')).toBe('还没加入：想接着读就点「我想接力」。');
    expect(C.wantLine(['a', 'b'], 'q')).toBe('你想接力 2 本，这一本还没加入。');
    expect(C.wantLine(['a', 'q'], 'q')).toBe('你想接力 2 本，这一本排在你的第 2 位。');
    expect(C.wantChip(['q'], 'q')).toBe('我想接力');
    expect(C.wantChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 图书漂流', () => {
    expect(parseRoute('/bookdrift/')).toEqual({ name: 'bookdrift' });
    expect(parseRoute('/bookdrift/little-prince-relay/')).toEqual({ name: 'bookdriftitem', slug: 'little-prince-relay' });
    expect(routePath({ name: 'bookdriftitem', slug: 'x' } as never)).toBe('/bookdrift/x/');
    expect(sectionOf('bookdrift' as never)?.id).toBe('community');
    expect(findEntry('community', 'bookdrift' as never)?.href).toBe('/bookdrift/');
  });
  it('详情：转义；漂流记录按站编号、带日期；接力区默认隐藏；不留地址的提醒指向社区守则', () => {
    const p = renderRoute({ name: 'bookdriftitem', slug: 'test-x' } as never, site, { bookdriftitem: base({ intro: '说明<i>x', rules: '规则<b>', book: '书<u>', hops: [hop({ city: '城<s>' }), hop({ date: '2026-10-09', note: '一句<q>话' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('书&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-bookdriftitem="test-x"');
    expect((p.main.match(/class="dr-hop"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-dr-want hidden');
    expect(p.main).toContain('漂流方式：接力');
    expect(p.main).toContain('品相：品相良好');
    expect(p.main).toContain('在路上 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面留地址和电话');
  });
  it('列表页：卡片带书名 / 作者 / 方式 / 站数 / 现在在哪；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', mode: 'give', genre: 'science' }));
    const l = renderRoute({ name: 'bookdrift' } as never, site, { bookdrift: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('《小王子》· 圣埃克苏佩里 · 接力 · 漂了 3 站 · 小说 · 现在在北京');
    expect(l.main).toContain('送出 · 漂了 3 站 · 科普');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-bookdrift');
    expect(l.main).toContain('data-dr-chip="one"');
    expect(renderRoute({ name: 'bookdrift' } as never, site, { bookdrift: [] } as never).main).toContain('还没有漂流书。');
    expect(renderRoute({ name: 'bookdriftitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/bookdrifts', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/bookdrifts');
    const l = r.body as { drifts: { slug: string; hops: number; cities: number; now: string }[] };
    expect(l.drifts.map((x) => x.slug)).toEqual(['little-prince-relay', 'science-pocketbook', 'essay-lend']);
    expect(l.drifts[0]).toMatchObject({ hops: 4, cities: 4, now: '南京' });
    expect(l.drifts[2]).toMatchObject({ hops: 4, cities: 3, now: '杭州' });
    expect(JSON.stringify(r.body)).not.toContain('小狐狸');
    expect((await b.handle('GET', '/api/bookdrifts/draft-drift')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/bookdrifts')).body as { drifts: { slug: string }[] };
    for (const s of list.drifts) expect(validateItem(((await b.handle('GET', `/api/bookdrifts/${s.slug}`)).body as { drift: Item }).drift).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/bookdrifts/little-prince-relay')).body as { drift: Item };
    expect(d.drift.fictional).toBe(true);
    expect(d.drift.hops).toHaveLength(4);
    expect((await b.handle('PUT', '/api/admin/bookdrifts/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/bookdrifts/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/bookdrifts/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/bookdrifts/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/bookdrifts/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/bookdrifts/test-x', base({ hops: [hop({ date: '2026-11-01' }), hop()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/bookdrifts', undefined, adm)).body as any).drifts.map((x: any) => x.slug)).toContain('draft-drift');
    expect((await b.handle('DELETE', '/api/admin/bookdrifts/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/bookdrifts/test-x', undefined, adm)).status).toBe(404);
  });
});
