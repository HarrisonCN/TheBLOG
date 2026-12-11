/**
 * L90 / v1.90.0 年度回顾：
 * - year-core（web = worker 同一份）：字段表校验（虚构声明、年份、气质枚举、3–6 条数据、3–8 件大事、月份范围、站内页面白名单）、按月份排序、最热闹的月份、本机「我也在」（解析、标记、清除、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/years（只有已发布）、/api/years/:slug、站长 PUT / DELETE；
 * - 新路由 /year/（社区 › 年度回顾）与 /year/:slug/：转义、数据与大事按月份、链接（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/year-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/year-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const hl = (over: Record<string, unknown> = {}) => ({ month: 3, title: '线下聚会', text: '周末见面。', path: '/meetups/', ...over });
const stat = (over: Record<string, unknown> = {}) => ({ label: '新成员', value: '312', note: '虚构', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '2026 回顾',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    year: 2026,
    mood: 'warm',
    intro: '背景。',
    stats: [stat(), stat({ label: '话题串' }), stat({ label: '聚会' })],
    highlights: [hl(), hl({ month: 6, title: '问答破百', path: '/qa/' }), hl({ month: 9, title: '笔友信', path: '/penpals/' })],
    thanks: '夏至',
    thanksLine: '谢谢大家。',
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('year-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ highlights: Array.from({ length: 8 }, () => hl()) as never, stats: Array.from({ length: 6 }, () => stat()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、年份、气质、简介与致谢长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ year: 1999 }))).toEqual(['year']);
    expect(paths(base({ year: 2101 }))).toEqual(['year']);
    expect(paths(base({ mood: 'sad' as never }))).toEqual(['mood']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ thanks: '' }))).toEqual(['thanks']);
    expect(paths(base({ thanksLine: 'x'.repeat(81) }))).toEqual(['thanksLine']);
  });
  it('年度数据：数量 3–6、名称 / 数值 / 说明长度', () => {
    expect(paths(base({ stats: [stat(), stat()] as never }))).toEqual(['stats']);
    expect(paths(base({ stats: Array.from({ length: 7 }, () => stat()) as never }))).toEqual(['stats']);
    const three = (o: Record<string, unknown>) => [stat(o), stat(), stat()] as never;
    expect(paths(base({ stats: three({ label: '' }) }))).toEqual(['stats.0.label']);
    expect(paths(base({ stats: three({ value: 'x'.repeat(13) }) }))).toEqual(['stats.0.value']);
    expect(paths(base({ stats: three({ note: 'x'.repeat(41) }) }))).toEqual(['stats.0.note']);
  });
  it('大事：数量 3–8、标题与说明长度、站内页面白名单、月份 1–12', () => {
    expect(paths(base({ highlights: [hl(), hl()] as never }))).toEqual(['highlights']);
    expect(paths(base({ highlights: Array.from({ length: 9 }, () => hl()) as never }))).toEqual(['highlights']);
    const three = (o: Record<string, unknown>) => [hl(o), hl(), hl()] as never;
    expect(paths(base({ highlights: three({ title: '' }) }))).toEqual(['highlights.0.title']);
    expect(paths(base({ highlights: three({ title: 'x'.repeat(31) }) }))).toEqual(['highlights.0.title']);
    expect(paths(base({ highlights: three({ text: 'x'.repeat(121) }) }))).toEqual(['highlights.0.text']);
    expect(paths(base({ highlights: three({ path: '/nope/' }) }))).toEqual(['highlights.0.path']);
    expect(paths(base({ highlights: three({ path: 'https://evil.example/' }) }))).toEqual(['highlights.0.path']);
    expect(paths(base({ highlights: three({ month: 0 }) }))).toEqual(['highlights.0.month']);
    expect(paths(base({ highlights: three({ month: 13 }) }))).toEqual(['highlights.0.month']);
  });
  it('白名单里的页面都有名字；未知路径原样返回；每个页面都是已登记的站内入口', () => {
    for (const p of Object.keys(C.PLACES)) expect(C.placeName(p)).not.toBe(p);
    expect(C.placeName('/x/')).toBe('/x/');
  });
  it('摘要有大事数和数据条数、没有正文；一行文字；月份名；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', year: 2026, mood: 'warm', highlights: 3, stats: 3 });
    expect('intro' in s).toBe(false);
    expect('thanks' in s).toBe(false);
    expect(C.yearLine(s)).toBe('松子 · 2026 年 · 温暖 · 3 件大事');
    expect(C.monthName(7)).toBe('7 月');
    expect(C.allMoods([{ mood: 'a' }, { mood: 'b' }, { mood: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('按月份排序：稳定、不改原数组；最热闹的月份（并列取最早，空给 0）', () => {
    const l = [{ month: 9, t: 'a' }, { month: 3, t: 'b' }, { month: 9, t: 'c' }, { month: 3, t: 'd' }];
    expect(C.byMonth(l).map((x) => x.t)).toEqual(['b', 'd', 'a', 'c']);
    expect(l[0]!.t).toBe('a');
    expect(C.busiestMonth(l)).toBe(3);
    expect(C.busiestMonth([{ month: 5 }, { month: 2 }, { month: 2 }, { month: 5 }, { month: 5 }])).toBe(5);
    expect(C.busiestMonth([])).toBe(0);
  });
  it('本机标记：解析坏数据、序号去重排序、越界与非整数丢弃', () => {
    expect(C.parseDone(null)).toEqual({});
    expect(C.parseDone('not json')).toEqual({});
    expect(C.parseDone('[1]')).toEqual({});
    expect(C.parseDone('{"a-1":[2,0,2,1],"Bad Key":[0],"b":[],"c":"x","d":[-1,1.5,8,"1",3],"e":null}')).toEqual({ 'a-1': [0, 1, 2], d: [3] });
  });
  it('标记 / 取消：升序、范围检查、取消到没有时删掉整条、不改原对象', () => {
    const a = C.toggleHighlight({}, 'q1', 2, 5);
    expect(a).toEqual({ q1: [2] });
    const b = C.toggleHighlight(a, 'q1', 0, 5);
    expect(b).toEqual({ q1: [0, 2] });
    expect(a).toEqual({ q1: [2] });
    expect(C.toggleHighlight(b, 'q1', 2, 5)).toEqual({ q1: [0] });
    expect(C.toggleHighlight({ q1: [0] }, 'q1', 0, 5)).toEqual({});
    expect(C.toggleHighlight(b, 'q1', 5, 5)).toBe(b);
    expect(C.toggleHighlight(b, 'q1', -1, 5)).toBe(b);
    expect(C.toggleHighlight(b, 'q1', 1.5, 5)).toBe(b);
    expect(C.clearDone(b, 'q1')).toEqual({});
    expect(C.clearDone(b, 'zz')).toEqual(b);
  });
  it('件数、百分比与读出', () => {
    expect(C.progress({}, 'q', 4)).toEqual({ done: 0, total: 4, pct: 0 });
    expect(C.progress({ q: [0, 1, 7] }, 'q', 4)).toEqual({ done: 2, total: 4, pct: 50 });
    expect(C.progress({ q: [0, 1, 2] }, 'q', 3)).toEqual({ done: 3, total: 3, pct: 100 });
    expect(C.progress({}, 'q', 0)).toEqual({ done: 0, total: 0, pct: 0 });
    expect(C.mineLine({ done: 0, total: 3 })).toBe('还没标记：哪些大事你也在场？');
    expect(C.mineLine({ done: 1, total: 3 })).toBe('你在其中的 1 / 3 件');
    expect(C.mineLine({ done: 3, total: 3 })).toBe('这一年的每一件你都在，谢谢一路同行！');
    expect(C.doneChip({ done: 0, total: 3 })).toBe('');
    expect(C.doneChip({ done: 2, total: 5 })).toBe('我在 2/5');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 年度回顾', () => {
    expect(parseRoute('/year/')).toEqual({ name: 'year' });
    expect(parseRoute('/year/community-2026/')).toEqual({ name: 'yearitem', slug: 'community-2026' });
    expect(routePath({ name: 'yearitem', slug: 'x' } as never)).toBe('/year/x/');
    expect(sectionOf('year' as never)?.id).toBe('community');
    expect(findEntry('community', 'year' as never)?.href).toBe('/year/');
  });
  it('详情：转义；数据与大事按月份排列、带站内链接；标记区默认隐藏；指向社区守则', () => {
    const p = renderRoute({ name: 'yearitem', slug: 'test-x' } as never, site, { yearitem: base({ intro: '说明<i>x', thanks: '<n>', thanksLine: '一句<b>话', stats: [stat({ label: '标<s>', value: '9<' }), stat(), stat()] as never, highlights: [hl({ month: 9, title: '九月事', path: '/qa/' }), hl({ month: 2, title: '标<u>1' }), hl({ month: 5, title: '五月事', path: '/guide/' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('&lt;n&gt;');
    expect(p.main).toContain('一句&lt;b&gt;话');
    expect(p.main).toContain('标&lt;s&gt;');
    expect(p.main).toContain('9&lt;');
    expect(p.main).toContain('标&lt;u&gt;1');
    expect(p.main).not.toContain('<u>1');
    expect(p.main).toContain('data-yearitem="test-x"');
    expect(p.main).toContain('data-total="3"');
    expect(p.main.indexOf('标&lt;u&gt;1')).toBeLessThan(p.main.indexOf('五月事'));
    expect(p.main.indexOf('五月事')).toBeLessThan(p.main.indexOf('九月事'));
    expect(p.main).toContain('2 月');
    expect(p.main).toContain('href="/guide/"');
    expect(p.main).toContain('去「问答」');
    expect((p.main.match(/data-yr-box="/g) ?? []).length).toBe(3);
    expect(p.main).toContain('data-yr-prog hidden');
    expect(p.main).toContain('class="yr-check" hidden');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('共 3 件大事，2 月最热闹');
    expect((p.main.match(/class="yr-stat"/g) ?? []).length).toBe(3);
  });
  it('列表页：卡片带编辑 / 年份 / 气质 / 大事数；标记默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', mood: 'lively', author: '北辰' }));
    const l = renderRoute({ name: 'year' } as never, site, { year: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('松子 · 2026 年 · 温暖 · 3 件大事');
    expect(l.main).toContain('北辰 · 2026 年 · 热闹 · 3 件大事');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-year');
    expect(l.main).toContain('data-yr-chip="one"');
    expect(renderRoute({ name: 'year' } as never, site, { year: [] } as never).main).toContain('还没有回顾。');
    expect(renderRoute({ name: 'yearitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/years', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/years');
    const l = r.body as { years: { slug: string; highlights: number; stats: number }[] };
    expect(l.years.map((x) => x.slug)).toEqual(['community-2026', 'quiet-corner', 'fresh-faces']);
    expect(l.years[0]).toMatchObject({ highlights: 5, stats: 4 });
    expect(JSON.stringify(r.body)).not.toContain('比去年多了一倍');
    expect((await b.handle('GET', '/api/years/draft-year')).status).toBe(404);
  });
  it('详情含数据与大事并通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/years')).body as { years: { slug: string }[] };
    for (const s of list.years) expect(validateItem(((await b.handle('GET', `/api/years/${s.slug}`)).body as { year: Item }).year).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/years/community-2026')).body as { year: Item };
    expect(d.year.fictional).toBe(true);
    expect(d.year.highlights).toHaveLength(5);
    expect((await b.handle('PUT', '/api/admin/years/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/years/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/years/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/years/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/years/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/years/test-x', base({ highlights: [] }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/years', undefined, adm)).body as any).years.map((x: any) => x.slug)).toContain('draft-year');
    expect((await b.handle('DELETE', '/api/admin/years/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/years/test-x', undefined, adm)).status).toBe(404);
  });
});
