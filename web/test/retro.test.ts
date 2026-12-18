/**
 * L98 / v1.98.0 每周复盘：
 * - retro-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 强度 / 心情枚举、1–12 周、日期不倒退）、收获统计、跨度天数、
 *   一行文字、本机「复盘收藏」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/retro（只有已发布）、/api/retro/:slug、站长 PUT / DELETE；
 * - 新路由 /retro/（社区 › 每周复盘）与 /retro/:slug/：转义、复盘记录、收藏区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/retro-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/retro-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const week = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', done: '过完第一章', learned: '概念最要紧', next: '做错题分类。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一本复盘册',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    goal: '备考复盘',
    scope: '学习',
    category: 'study',
    pace: 'steady',
    mood: 'tough',
    intro: '推荐理由。',
    reminder: '周三前别排满。',
    weeks: [week(), week({ date: '2026-10-21', done: '做两套模拟题', learned: '时间分配要练' }), week({ date: '2026-11-10', done: '补薄弱章节', learned: '概念最要紧' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('retro-core', () => {
  it('合法条目通过；12 周也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ weeks: Array.from({ length: 12 }, () => week()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 强度 / 心情、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ pace: 'sprint' as never }))).toEqual(['pace']);
    expect(paths(base({ mood: 'sad' as never }))).toEqual(['mood']);
    expect(paths(base({ goal: 'x'.repeat(41) }))).toEqual(['goal']);
    expect(paths(base({ scope: '' }))).toEqual(['scope']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ reminder: 'x'.repeat(121) }))).toEqual(['reminder']);
  });
  it('复盘记录：1–12 周、日期格式、做了什么 / 收获 / 下周打算长度、日期不能倒退', () => {
    expect(paths(base({ weeks: [] as never }))).toEqual(['weeks']);
    expect(paths(base({ weeks: Array.from({ length: 13 }, () => week()) as never }))).toEqual(['weeks']);
    expect(paths(base({ weeks: [week({ date: '2026/10/01' })] as never }))).toEqual(['weeks.0.date']);
    expect(paths(base({ weeks: [week({ done: '' })] as never }))).toEqual(['weeks.0.done']);
    expect(paths(base({ weeks: [week({ learned: 'x'.repeat(41) })] as never }))).toEqual(['weeks.0.learned']);
    expect(paths(base({ weeks: [week({ next: 'x'.repeat(81) })] as never }))).toEqual(['weeks.0.next']);
    expect(paths(base({ weeks: [week({ date: '2026-10-05' }), week({ date: '2026-10-05' }), week({ date: '2026-10-01' })] as never }))).toEqual(['weeks.2.date']);
    expect(C.weekOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('收获（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.learnings(it_.weeks)).toEqual(['概念最要紧', '时间分配要练']);
    expect(C.spanDays(it_.weeks)).toBe(40);
    expect(C.spanDays([week()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.weekLine(it_.weeks)).toBe('累计 2 条收获，跨度 40 天，最近一次 2026-11-10');
    expect(C.weekLine([week({ done: '读书' })])).toBe('累计 1 条收获，最近一次 2026-10-01');
  });
  it('摘要有周数、收获条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', goal: '备考复盘', pace: 'steady', category: 'study', weeks: 3, learnings: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('reminder' in s).toBe(false);
    expect(C.retroLine(s)).toBe('备考复盘 · 学习 · 稳定 · 复盘 3 周');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机复盘收藏：解析坏数据、去重、非法地址丢弃', () => {
    expect(C.parseFollows(null)).toEqual([]);
    expect(C.parseFollows('not json')).toEqual([]);
    expect(C.parseFollows('{"a":1}')).toEqual([]);
    expect(C.parseFollows('["a-1","Bad Key","a-1",3,"b"]')).toEqual(['a-1', 'b']);
    expect(C.parseFollows(JSON.stringify(Array.from({ length: 60 }, (_, i) => `s${i}`)))).toHaveLength(50);
  });
  it('加入 / 取消：保序、不改原数组、上限 50、非法地址不变', () => {
    const a = C.toggleFollow([], 'q1');
    expect(a).toEqual(['q1']);
    const b = C.toggleFollow(a, 'q2');
    expect(b).toEqual(['q1', 'q2']);
    expect(a).toEqual(['q1']);
    expect(C.toggleFollow(b, 'q1')).toEqual(['q2']);
    expect(C.toggleFollow(b, 'Bad')).toBe(b);
    const full = Array.from({ length: 50 }, (_, i) => `s${i}`);
    expect(C.toggleFollow(full, 'new')).toBe(full);
    expect(C.toggleFollow(full, 's3')).toHaveLength(49);
  });
  it('读出与卡片标签', () => {
    expect(C.followLine([], 'q')).toBe('还没收藏：想参考就点「收藏」。');
    expect(C.followLine(['a', 'b'], 'q')).toBe('你收藏了 2 本，这一本还没收藏。');
    expect(C.followLine(['a', 'q'], 'q')).toBe('你收藏了 2 本，这一本排在你的第 2 位。');
    expect(C.followChip(['q'], 'q')).toBe('已收藏');
    expect(C.followChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 每周复盘', () => {
    expect(parseRoute('/retro/')).toEqual({ name: 'retro' });
    expect(parseRoute('/retro/quiet-corner-cafe/')).toEqual({ name: 'retroitem', slug: 'quiet-corner-cafe' });
    expect(routePath({ name: 'retroitem', slug: 'x' } as never)).toBe('/retro/x/');
    expect(sectionOf('retro' as never)?.id).toBe('community');
    expect(findEntry('community', 'retro' as never)?.href).toBe('/retro/');
  });
  it('详情：转义；复盘记录按周编号、带日期；收藏区默认隐藏；不留地址的提醒指向社区守则', () => {
    const p = renderRoute({ name: 'retroitem', slug: 'test-x' } as never, site, { retroitem: base({ intro: '说明<i>x', reminder: '规则<b>', goal: '主题<u>', weeks: [week({ done: '城<s>' }), week({ date: '2026-10-09', next: '一句<q>话', learned: '收获<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('主题&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-retroitem="test-x"');
    expect((p.main.match(/class="rt-week"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-rt-want hidden');
    expect(p.main).toContain('投入：稳定');
    expect(p.main).toContain('心情：有点难');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带主题 / 范围 / 强度 / 周数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', pace: 'light', category: 'work' }));
    const l = renderRoute({ name: 'retro' } as never, site, { retro: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('备考复盘 · 学习 · 稳定 · 复盘 3 周 · 学习 · 最近一次 2026-11-10');
    expect(l.main).toContain('轻松 · 复盘 3 周 · 工作');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-retro');
    expect(l.main).toContain('data-rt-chip="one"');
    expect(renderRoute({ name: 'retro' } as never, site, { retro: [] } as never).main).toContain('还没有复盘册。');
    expect(renderRoute({ name: 'retroitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/retro', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/retro');
    const l = r.body as { notebooks: { slug: string; weeks: number; learnings: number; last: string }[] };
    expect(l.notebooks.map((x) => x.slug)).toEqual(['exam-prep-retro', 'side-project-retro', 'life-rhythm-retro']);
    expect(l.notebooks[0]).toMatchObject({ weeks: 3, learnings: 3, last: '2026-11-29' });
    expect(l.notebooks[1]).toMatchObject({ weeks: 4, learnings: 4, last: '2026-12-06' });
    expect(l.notebooks[2]).toMatchObject({ weeks: 2, learnings: 2, last: '2026-11-29' });
    expect(JSON.stringify(r.body)).not.toContain('把错题按原因分三类');
    expect((await b.handle('GET', '/api/retro/draft-notebook')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/retro')).body as { notebooks: { slug: string }[] };
    for (const s of list.notebooks) expect(validateItem(((await b.handle('GET', `/api/retro/${s.slug}`)).body as { notebook: Item }).notebook).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/retro/exam-prep-retro')).body as { notebook: Item };
    expect(d.notebook.fictional).toBe(true);
    expect(d.notebook.weeks).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/retro/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/retro/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/retro/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/retro/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/retro/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/retro/test-x', base({ weeks: [week({ date: '2026-11-01' }), week()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/retro', undefined, adm)).body as any).notebooks.map((x: any) => x.slug)).toContain('draft-notebook');
    expect((await b.handle('DELETE', '/api/admin/retro/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/retro/test-x', undefined, adm)).status).toBe(404);
  });
});
