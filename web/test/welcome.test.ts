/**
 * L89 / v1.89.0 新人引导：
 * - welcome-core（web = worker 同一份）：字段表校验（虚构声明、适合谁枚举、3–8 个步骤、站内页面白名单、分钟范围）、用时合计、本机完成进度（解析、勾选、清除、进度文字）；
 * - 演示 mock 与 Worker 同形状：GET /api/guides（只有已发布）、/api/guides/:slug、站长 PUT / DELETE；
 * - 新路由 /welcome/（社区 › 新人引导）与 /welcome/:slug/：转义、步骤与链接（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/welcome-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/welcome-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const step = (over: Record<string, unknown> = {}) => ({ title: '读守则', text: '三分钟。', path: '/guidelines/', minutes: 3, ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '第一次来',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    audience: 'reader',
    intro: '背景。',
    buddy: '夏至',
    buddyLine: '慢慢来。',
    steps: [step(), step({ title: '看指南', path: '/guide/', minutes: 4 }), step({ title: '去发现', path: '/discover/', minutes: 5 })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('welcome-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ steps: Array.from({ length: 8 }, () => step()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、适合谁、简介与结伴人长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ audience: 'dance' as never }))).toEqual(['audience']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ buddy: '' }))).toEqual(['buddy']);
    expect(paths(base({ buddyLine: 'x'.repeat(81) }))).toEqual(['buddyLine']);
  });
  it('步骤：数量 3–8、标题与说明长度、站内页面白名单、分钟 1–30', () => {
    expect(paths(base({ steps: [step(), step()] as never }))).toEqual(['steps']);
    expect(paths(base({ steps: Array.from({ length: 9 }, () => step()) as never }))).toEqual(['steps']);
    const three = (o: Record<string, unknown>) => [step(o), step(), step()] as never;
    expect(paths(base({ steps: three({ title: '' }) }))).toEqual(['steps.0.title']);
    expect(paths(base({ steps: three({ title: 'x'.repeat(31) }) }))).toEqual(['steps.0.title']);
    expect(paths(base({ steps: three({ text: 'x'.repeat(121) }) }))).toEqual(['steps.0.text']);
    expect(paths(base({ steps: three({ path: '/nope/' }) }))).toEqual(['steps.0.path']);
    expect(paths(base({ steps: three({ path: 'https://evil.example/' }) }))).toEqual(['steps.0.path']);
    expect(paths(base({ steps: three({ minutes: 0 }) }))).toEqual(['steps.0.minutes']);
    expect(paths(base({ steps: three({ minutes: 31 }) }))).toEqual(['steps.0.minutes']);
  });
  it('白名单里的页面都有名字；未知路径原样返回', () => {
    for (const p of Object.keys(C.PLACES)) expect(C.placeName(p)).not.toBe(p);
    expect(C.placeName('/x/')).toBe('/x/');
  });
  it('摘要有步骤数和用时、没有步骤与简介；一行文字；适合谁排序；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', audience: 'reader', steps: 3, minutes: 12 });
    expect('steps' in s && typeof (s as { steps: unknown }).steps === 'number').toBe(true);
    expect('intro' in s).toBe(false);
    expect('buddy' in s).toBe(false);
    expect(C.guideLine(s)).toBe('松子 · 先看看 · 3 步 · 约 12 分钟');
    expect(C.totalMinutes([])).toBe(0);
    expect(C.allAudiences([{ audience: 'a' }, { audience: 'b' }, { audience: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机进度：解析坏数据、序号去重排序、越界与非整数丢弃', () => {
    expect(C.parseDone(null)).toEqual({});
    expect(C.parseDone('not json')).toEqual({});
    expect(C.parseDone('[1]')).toEqual({});
    expect(C.parseDone('{"a-1":[2,0,2,1],"Bad Key":[0],"b":[],"c":"x","d":[-1,1.5,8,"1",3],"e":null}')).toEqual({ 'a-1': [0, 1, 2], d: [3] });
  });
  it('勾选 / 取消：升序、范围检查、取消到没有时删掉整条、不改原对象', () => {
    const a = C.toggleStep({}, 'q1', 2, 5);
    expect(a).toEqual({ q1: [2] });
    const b = C.toggleStep(a, 'q1', 0, 5);
    expect(b).toEqual({ q1: [0, 2] });
    expect(a).toEqual({ q1: [2] });
    expect(C.toggleStep(b, 'q1', 2, 5)).toEqual({ q1: [0] });
    expect(C.toggleStep({ q1: [0] }, 'q1', 0, 5)).toEqual({});
    expect(C.toggleStep(b, 'q1', 5, 5)).toBe(b);
    expect(C.toggleStep(b, 'q1', -1, 5)).toBe(b);
    expect(C.toggleStep(b, 'q1', 1.5, 5)).toBe(b);
    expect(C.clearDone(b, 'q1')).toEqual({});
    expect(C.clearDone(b, 'zz')).toEqual(b);
  });
  it('进度、剩余时间与文字', () => {
    expect(C.progress({}, 'q', 4)).toEqual({ done: 0, total: 4, pct: 0 });
    expect(C.progress({ q: [0, 1, 7] }, 'q', 4)).toEqual({ done: 2, total: 4, pct: 50 });
    expect(C.progress({ q: [0, 1, 2] }, 'q', 3)).toEqual({ done: 3, total: 3, pct: 100 });
    expect(C.progress({}, 'q', 0)).toEqual({ done: 0, total: 0, pct: 0 });
    const st = [{ minutes: 3 }, { minutes: 4 }, { minutes: 5 }];
    expect(C.restMinutes(st, [])).toBe(12);
    expect(C.restMinutes(st, [1])).toBe(8);
    expect(C.restMinutes(st, [0, 1, 2])).toBe(0);
    expect(C.progressLine({ done: 1, total: 3 }, 9)).toBe('已完成 1 / 3 步，还要约 9 分钟');
    expect(C.progressLine({ done: 3, total: 3 }, 0)).toBe('全部完成，欢迎加入！');
    expect(C.doneChip({ done: 0, total: 3 })).toBe('');
    expect(C.doneChip({ done: 2, total: 5 })).toBe('已完成 2/5');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 新人引导', () => {
    expect(parseRoute('/welcome/')).toEqual({ name: 'welcome' });
    expect(parseRoute('/welcome/first-visit/')).toEqual({ name: 'welcomeitem', slug: 'first-visit' });
    expect(routePath({ name: 'welcomeitem', slug: 'x' } as never)).toBe('/welcome/x/');
    expect(sectionOf('welcome' as never)?.id).toBe('community');
    expect(findEntry('community', 'welcome' as never)?.href).toBe('/welcome/');
  });
  it('详情：转义；步骤按顺序、带站内链接；进度区默认隐藏；指向社区守则', () => {
    const p = renderRoute({ name: 'welcomeitem', slug: 'test-x' } as never, site, { welcomeitem: base({ intro: '说明<i>x', buddy: '<n>', buddyLine: '一句<b>话', steps: [step({ title: '标<u>1' }), step({ title: '第二步', path: '/guide/' }), step({ title: '第三步', path: '/qa/' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('&lt;n&gt;');
    expect(p.main).toContain('一句&lt;b&gt;话');
    expect(p.main).toContain('标&lt;u&gt;1');
    expect(p.main).not.toContain('<u>1');
    expect(p.main).toContain('data-welcomeitem="test-x"');
    expect(p.main).toContain('data-total="3"');
    expect(p.main.indexOf('标&lt;u&gt;1')).toBeLessThan(p.main.indexOf('第二步'));
    expect(p.main.indexOf('第二步')).toBeLessThan(p.main.indexOf('第三步'));
    expect(p.main).toContain('href="/guide/"');
    expect(p.main).toContain('去「问答」');
    expect((p.main.match(/data-wl-box="/g) ?? []).length).toBe(3);
    expect(p.main).toContain('data-wl-prog hidden');
    expect(p.main).toContain('class="wl-check" hidden');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('共 3 步，大约 9 分钟');
  });
  it('列表页：卡片带带路人 / 适合谁 / 步骤数与用时；进度默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', audience: 'writer', author: '北辰' }));
    const l = renderRoute({ name: 'welcome' } as never, site, { welcome: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('松子 · 先看看 · 3 步 · 约 12 分钟');
    expect(l.main).toContain('北辰 · 想写点什么 · 3 步 · 约 12 分钟');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-welcome');
    expect(l.main).toContain('data-wl-chip="one"');
    expect(renderRoute({ name: 'welcome' } as never, site, { welcome: [] } as never).main).toContain('还没有引导。');
    expect(renderRoute({ name: 'welcomeitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/guides', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有步骤正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/guides');
    const l = r.body as { guides: { slug: string; steps: number; minutes: number }[] };
    expect(l.guides.map((x) => x.slug)).toEqual(['first-visit', 'first-post', 'find-friends', 'lend-a-hand']);
    expect(l.guides[0]).toMatchObject({ steps: 4, minutes: 15 });
    expect(JSON.stringify(r.body)).not.toContain('大概三分钟');
    expect((await b.handle('GET', '/api/guides/draft-guide')).status).toBe(404);
  });
  it('详情含步骤并通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/guides')).body as { guides: { slug: string }[] };
    for (const s of list.guides) expect(validateItem(((await b.handle('GET', `/api/guides/${s.slug}`)).body as { guide: Item }).guide).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/guides/first-visit')).body as { guide: Item };
    expect(d.guide.fictional).toBe(true);
    expect(d.guide.steps).toHaveLength(4);
    expect((await b.handle('PUT', '/api/admin/guides/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/guides/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/guides/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/guides/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/guides/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/guides/test-x', base({ steps: [] }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/guides', undefined, adm)).body as any).guides.map((x: any) => x.slug)).toContain('draft-guide');
    expect((await b.handle('DELETE', '/api/admin/guides/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/guides/test-x', undefined, adm)).status).toBe(404);
  });
});
