/**
 * L109 / v1.109.0 线下约局：
 * - pickup-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 频率 / 席位枚举、1–12 场、日期不倒退）、物品统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/pickup（只有已发布）、/api/pickup/:slug、站长 PUT / DELETE；
 * - 新路由 /pickup/（社区 › 线下约局）与 /pickup/:slug/：转义、场次、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/pickup-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/pickup-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', play: '第一场：卡坦岛（虚构）', bring: '一小时', felt: '新手先讲五分钟规则。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一场约局',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    activity: '窗边的雨',
    area: '校园周边',
    category: 'board',
    rhythm: 'weekly',
    seats: 'few',
    intro: '写下这场约局想讲什么。',
    fit: '适合想来试试的人。',
    meets: [entry(), entry({ date: '2026-10-21', play: '第二场：换新手局（虚构）', bring: '一小时' }), entry({ date: '2026-11-10', play: '第三场：收尾聊天（虚构）', bring: '回顾' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, games: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('pickup-core', () => {
  it('合法条目通过；12 场也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ meets: Array.from({ length: 12 }, () => entry()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 频率 / 席位、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poetry' as never }))).toEqual(['category']);
    expect(paths(base({ rhythm: 'loud' as never }))).toEqual(['rhythm']);
    expect(paths(base({ seats: 'sad' as never }))).toEqual(['seats']);
    expect(paths(base({ activity: 'x'.repeat(41) }))).toEqual(['activity']);
    expect(paths(base({ area: '' }))).toEqual(['area']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ fit: 'x'.repeat(121) }))).toEqual(['fit']);
  });
  it('场次：1–12 场、日期格式、玩什么 / 带什么 / 感受长度、日期不能倒退', () => {
    expect(paths(base({ meets: [] as never }))).toEqual(['meets']);
    expect(paths(base({ meets: Array.from({ length: 13 }, () => entry()) as never }))).toEqual(['meets']);
    expect(paths(base({ meets: [entry({ date: '2026/10/01' })] as never }))).toEqual(['meets.0.date']);
    expect(paths(base({ meets: [entry({ play: '' })] as never }))).toEqual(['meets.0.play']);
    expect(paths(base({ meets: [entry({ bring: 'x'.repeat(41) })] as never }))).toEqual(['meets.0.bring']);
    expect(paths(base({ meets: [entry({ felt: 'x'.repeat(81) })] as never }))).toEqual(['meets.0.felt']);
    expect(paths(base({ meets: [entry({ date: '2026-10-05' }), entry({ date: '2026-10-05' }), entry({ date: '2026-10-01' })] as never }))).toEqual(['meets.2.date']);
    expect(C.meetOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('物品（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.brings(it_.meets)).toEqual(['一小时', '回顾']);
    expect(C.spanDays(it_.meets)).toBe(40);
    expect(C.spanDays([entry()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.meetLine(it_.meets)).toBe('累计 2 样要带的，跨度 40 天，最近一次 2026-11-10');
    expect(C.meetLine([entry({ play: '读书' })])).toBe('累计 1 样要带的，最近一次 2026-10-01');
  });
  it('摘要有篇数、物品的样数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', activity: '窗边的雨', rhythm: 'weekly', category: 'board', meets: 3, brings: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('fit' in s).toBe(false);
    expect(C.pickupLine(s)).toBe('窗边的雨 · 校园周边 · 每周 · 3 场');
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
  it('路由往返；社区 › 线下约局', () => {
    expect(parseRoute('/pickup/')).toEqual({ name: 'pickup' });
    expect(parseRoute('/pickup/commute-corner-cafe/')).toEqual({ name: 'pickupitem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'pickupitem', slug: 'x' } as never)).toBe('/pickup/x/');
    expect(sectionOf('pickup' as never)?.id).toBe('community');
    expect(findEntry('community', 'pickup' as never)?.href).toBe('/pickup/');
  });
  it('详情：转义；场次按序编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'pickupitem', slug: 'test-x' } as never, site, { pickupitem: base({ intro: '说明<i>x', fit: '规则<b>', activity: '玩什么<u>', meets: [entry({ play: '城<s>' }), entry({ date: '2026-10-09', felt: '一句<q>话', bring: '量<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('玩什么&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-pickupitem="test-x"');
    expect((p.main.match(/class="pk-entry"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-pk-want hidden');
    expect(p.main).toContain('频率：每周');
    expect(p.main).toContain('席位：快满了');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带玩什么 / 区域 / 频率 / 场次数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', rhythm: 'once', category: 'food' }));
    const l = renderRoute({ name: 'pickup' } as never, site, { pickup: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('窗边的雨 · 校园周边 · 每周 · 3 场 · 桌游 · 最近一次 2026-11-10');
    expect(l.main).toContain('单次 · 3 场 · 吃喝');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-pickup');
    expect(l.main).toContain('data-pk-chip="one"');
    expect(renderRoute({ name: 'pickup' } as never, site, { pickup: [] } as never).main).toContain('还没有约局。');
    expect(renderRoute({ name: 'pickupitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/pickup', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/pickup');
    const l = r.body as { games: { slug: string; meets: number; brings: number; last: string }[] };
    expect(l.games.map((x) => x.slug)).toEqual(['pickup-board', 'pickup-run', 'pickup-food']);
    expect(l.games[0]).toMatchObject({ meets: 3, brings: 3, last: '2026-11-03' });
    expect(l.games[1]).toMatchObject({ meets: 3, brings: 3, last: '2026-11-09' });
    expect(l.games[2]).toMatchObject({ meets: 2, brings: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/pickup/draft-game')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/pickup')).body as { games: { slug: string }[] };
    for (const s of list.games) expect(validateItem(((await b.handle('GET', `/api/pickup/${s.slug}`)).body as { game: Item }).game).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/pickup/pickup-board')).body as { game: Item };
    expect(d.game.fictional).toBe(true);
    expect(d.game.meets).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/pickup/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/pickup/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/pickup/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/pickup/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/pickup/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/pickup/test-x', base({ meets: [entry({ date: '2026-11-01' }), entry()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/pickup', undefined, adm)).body as any).games.map((x: any) => x.slug)).toContain('draft-game');
    expect((await b.handle('DELETE', '/api/admin/pickup/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/pickup/test-x', undefined, adm)).status).toBe(404);
  });
});
