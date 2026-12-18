/**
 * L101 / v1.101.0 搭子帖：
 * - studybuddy-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 节奏 / 方式枚举、1–12 次、日期不倒退）、收获统计、跨度天数、
 *   一行文字、本机「想约清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/studybuddy（只有已发布）、/api/studybuddy/:slug、站长 PUT / DELETE；
 * - 新路由 /studybuddy/（社区 › 学习搭子）与 /studybuddy/:slug/：转义、碰面记录、「想约」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/studybuddy-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/studybuddy-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const step = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', did: '先对齐每周的学习计划', gain: '发现自己漏了两个知识点', plan: '下次带上错题表。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一条搭子帖',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    subject: '备考',
    place: '线上自习室',
    category: 'exam',
    pace: 'steady',
    mode: 'chat',
    intro: '写下想一起学什么。',
    offer: '整理好的错题表。',
    steps: [step(), step({ date: '2026-10-21', did: '共读一章并互相提问', gain: '互相提问后记得更牢' }), step({ date: '2026-11-10', did: '做一套模拟题', gain: '时间分配心里有数了' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, pacts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('studybuddy-core', () => {
  it('合法条目通过；12 次也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ steps: Array.from({ length: 12 }, () => step()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 节奏 / 方式、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ pace: 'fast' as never }))).toEqual(['pace']);
    expect(paths(base({ mode: 'sad' as never }))).toEqual(['mode']);
    expect(paths(base({ subject: 'x'.repeat(41) }))).toEqual(['subject']);
    expect(paths(base({ place: '' }))).toEqual(['place']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ offer: 'x'.repeat(121) }))).toEqual(['offer']);
  });
  it('碰面记录：1–12 次、日期格式、学了什么 / 收获 / 下次打算长度、日期不能倒退', () => {
    expect(paths(base({ steps: [] as never }))).toEqual(['steps']);
    expect(paths(base({ steps: Array.from({ length: 13 }, () => step()) as never }))).toEqual(['steps']);
    expect(paths(base({ steps: [step({ date: '2026/10/01' })] as never }))).toEqual(['steps.0.date']);
    expect(paths(base({ steps: [step({ did: '' })] as never }))).toEqual(['steps.0.did']);
    expect(paths(base({ steps: [step({ gain: 'x'.repeat(41) })] as never }))).toEqual(['steps.0.gain']);
    expect(paths(base({ steps: [step({ plan: 'x'.repeat(81) })] as never }))).toEqual(['steps.0.plan']);
    expect(paths(base({ steps: [step({ date: '2026-10-05' }), step({ date: '2026-10-05' }), step({ date: '2026-10-01' })] as never }))).toEqual(['steps.2.date']);
    expect(C.stepOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('收获（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.gains(it_.steps)).toEqual(['发现自己漏了两个知识点', '互相提问后记得更牢', '时间分配心里有数了']);
    expect(C.spanDays(it_.steps)).toBe(40);
    expect(C.spanDays([step()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.stepLine(it_.steps)).toBe('累计 3 条收获，跨度 40 天，最近一次 2026-11-10');
    expect(C.stepLine([step({ did: '读书' })])).toBe('累计 1 条收获，最近一次 2026-10-01');
  });
  it('摘要有次数、收获条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', subject: '备考', pace: 'steady', category: 'exam', steps: 3, gains: 3, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('offer' in s).toBe(false);
    expect(C.studybuddyLine(s)).toBe('备考 · 线上自习室 · 稳步 · 3 次碰面');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机想约清单：解析坏数据、去重、非法地址丢弃', () => {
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
    expect(C.wantLine([], 'q')).toBe('还没想约：想一起学就点「想约」。');
    expect(C.wantLine(['a', 'b'], 'q')).toBe('你的清单有 2 条，这一条还没想约。');
    expect(C.wantLine(['a', 'q'], 'q')).toBe('你的清单有 2 条，这一条排在第 2 位。');
    expect(C.wantChip(['q'], 'q')).toBe('已想约');
    expect(C.wantChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 学习搭子', () => {
    expect(parseRoute('/studybuddy/')).toEqual({ name: 'studybuddy' });
    expect(parseRoute('/studybuddy/quiet-corner-cafe/')).toEqual({ name: 'studybuddyitem', slug: 'quiet-corner-cafe' });
    expect(routePath({ name: 'studybuddyitem', slug: 'x' } as never)).toBe('/studybuddy/x/');
    expect(sectionOf('studybuddy' as never)?.id).toBe('community');
    expect(findEntry('community', 'studybuddy' as never)?.href).toBe('/studybuddy/');
  });
  it('详情：转义；碰面记录按次编号、带日期；「想约」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'studybuddyitem', slug: 'test-x' } as never, site, { studybuddyitem: base({ intro: '说明<i>x', offer: '规则<b>', subject: '主题<u>', steps: [step({ did: '城<s>' }), step({ date: '2026-10-09', plan: '一句<q>话', gain: '收获<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('主题&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-studybuddyitem="test-x"');
    expect((p.main.match(/class="sb-step"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-sb-want hidden');
    expect(p.main).toContain('节奏：稳步');
    expect(p.main).toContain('方式：边学边聊');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带主题 / 场合 / 节奏 / 次数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', pace: 'relaxed', category: 'code' }));
    const l = renderRoute({ name: 'studybuddy' } as never, site, { studybuddy: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('备考 · 线上自习室 · 稳步 · 3 次碰面 · 考试 · 最近一次 2026-11-10');
    expect(l.main).toContain('轻松 · 3 次碰面 · 编程');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-studybuddy');
    expect(l.main).toContain('data-sb-chip="one"');
    expect(renderRoute({ name: 'studybuddy' } as never, site, { studybuddy: [] } as never).main).toContain('还没有搭子帖。');
    expect(renderRoute({ name: 'studybuddyitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/studybuddy', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/studybuddy');
    const l = r.body as { pacts: { slug: string; steps: number; gains: number; last: string }[] };
    expect(l.pacts.map((x) => x.slug)).toEqual(['exam-buddy', 'code-buddy', 'lang-buddy']);
    expect(l.pacts[0]).toMatchObject({ steps: 3, gains: 3, last: '2026-11-03' });
    expect(l.pacts[1]).toMatchObject({ steps: 3, gains: 3, last: '2026-11-09' });
    expect(l.pacts[2]).toMatchObject({ steps: 2, gains: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/studybuddy/draft-pact')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/studybuddy')).body as { pacts: { slug: string }[] };
    for (const s of list.pacts) expect(validateItem(((await b.handle('GET', `/api/studybuddy/${s.slug}`)).body as { pact: Item }).pact).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/studybuddy/exam-buddy')).body as { pact: Item };
    expect(d.pact.fictional).toBe(true);
    expect(d.pact.steps).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/studybuddy/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/studybuddy/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/studybuddy/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/studybuddy/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/studybuddy/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/studybuddy/test-x', base({ steps: [step({ date: '2026-11-01' }), step()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/studybuddy', undefined, adm)).body as any).pacts.map((x: any) => x.slug)).toContain('draft-pact');
    expect((await b.handle('DELETE', '/api/admin/studybuddy/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/studybuddy/test-x', undefined, adm)).status).toBe(404);
  });
});
