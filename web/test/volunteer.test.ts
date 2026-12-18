/**
 * L107 / v1.107.0 志愿与公益：
 * - volunteer-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 节奏 / 物资枚举、1–12 个班次、日期不倒退）、技能统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/volunteer（只有已发布）、/api/volunteer/:slug、站长 PUT / DELETE；
 * - 新路由 /volunteer/（社区 › 志愿与公益）与 /volunteer/:slug/：转义、班次、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/volunteer-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/volunteer-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findShift, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', task: '集合与分组（虚构）', skill: '一小时', felt: '先把安全说明听完。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一次志愿活动',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    cause: '窗边的雨',
    place: '社区河岸',
    category: 'community',
    pace: 'steady',
    bring: 'self',
    intro: '写下这次志愿想讲什么。',
    fit: '适合想试试的人。',
    shifts: [entry(), entry({ date: '2026-10-21', task: '沿岸捡拾（虚构）', skill: '一小时' }), entry({ date: '2026-11-10', task: '称重登记（虚构）', skill: '记录' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, gigs: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('volunteer-core', () => {
  it('合法条目通过；12 个班次也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ shifts: Array.from({ length: 12 }, () => entry()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 节奏 / 物资、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poetry' as never }))).toEqual(['category']);
    expect(paths(base({ pace: 'loud' as never }))).toEqual(['pace']);
    expect(paths(base({ bring: 'sad' as never }))).toEqual(['bring']);
    expect(paths(base({ cause: 'x'.repeat(41) }))).toEqual(['cause']);
    expect(paths(base({ place: '' }))).toEqual(['place']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ fit: 'x'.repeat(121) }))).toEqual(['fit']);
  });
  it('班次：1–12 个班次、日期格式、任务 / 技能 / 感受长度、日期不能倒退', () => {
    expect(paths(base({ shifts: [] as never }))).toEqual(['shifts']);
    expect(paths(base({ shifts: Array.from({ length: 13 }, () => entry()) as never }))).toEqual(['shifts']);
    expect(paths(base({ shifts: [entry({ date: '2026/10/01' })] as never }))).toEqual(['shifts.0.date']);
    expect(paths(base({ shifts: [entry({ task: '' })] as never }))).toEqual(['shifts.0.task']);
    expect(paths(base({ shifts: [entry({ skill: 'x'.repeat(41) })] as never }))).toEqual(['shifts.0.skill']);
    expect(paths(base({ shifts: [entry({ felt: 'x'.repeat(81) })] as never }))).toEqual(['shifts.0.felt']);
    expect(paths(base({ shifts: [entry({ date: '2026-10-05' }), entry({ date: '2026-10-05' }), entry({ date: '2026-10-01' })] as never }))).toEqual(['shifts.2.date']);
    expect(C.shiftOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('技能（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.skills(it_.shifts)).toEqual(['一小时', '记录']);
    expect(C.spanDays(it_.shifts)).toBe(40);
    expect(C.spanDays([entry()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.shiftLine(it_.shifts)).toBe('累计 2 条技能，跨度 40 天，最近一次 2026-11-10');
    expect(C.shiftLine([entry({ task: '读书' })])).toBe('累计 1 条技能，最近一次 2026-10-01');
  });
  it('摘要有篇数、技能的条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', cause: '窗边的雨', pace: 'steady', category: 'community', shifts: 3, skills: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('fit' in s).toBe(false);
    expect(C.volunteerLine(s)).toBe('窗边的雨 · 社区河岸 · 平稳 · 3 个班次');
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
  it('路由往返；社区 › 志愿与公益', () => {
    expect(parseRoute('/volunteer/')).toEqual({ name: 'volunteer' });
    expect(parseRoute('/volunteer/commute-corner-cafe/')).toEqual({ name: 'volunteeritem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'volunteeritem', slug: 'x' } as never)).toBe('/volunteer/x/');
    expect(sectionOf('volunteer' as never)?.id).toBe('community');
    expect(findShift('community', 'volunteer' as never)?.href).toBe('/volunteer/');
  });
  it('详情：转义；班次按序编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'volunteeritem', slug: 'test-x' } as never, site, { volunteeritem: base({ intro: '说明<i>x', fit: '规则<b>', cause: '事由<u>', shifts: [entry({ task: '城<s>' }), entry({ date: '2026-10-09', felt: '一句<q>话', skill: '量<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('事由&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-volunteeritem="test-x"');
    expect((p.main.match(/class="vl-entry"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-vl-want hidden');
    expect(p.main).toContain('节奏：平稳');
    expect(p.main).toContain('物资：自备');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带事由 / 地点 / 节奏 / 班次数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', pace: 'light', category: 'green' }));
    const l = renderRoute({ name: 'volunteer' } as never, site, { volunteer: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('窗边的雨 · 社区河岸 · 平稳 · 3 个班次 · 社区 · 最近一次 2026-11-10');
    expect(l.main).toContain('轻松 · 3 个班次 · 环保');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-volunteer');
    expect(l.main).toContain('data-vl-chip="one"');
    expect(renderRoute({ name: 'volunteer' } as never, site, { volunteer: [] } as never).main).toContain('还没有志愿活动。');
    expect(renderRoute({ name: 'volunteeritem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/volunteer', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/volunteer');
    const l = r.body as { gigs: { slug: string; shifts: number; skills: number; last: string }[] };
    expect(l.gigs.map((x) => x.slug)).toEqual(['river-cleanup', 'elder-visit', 'shelter-walk']);
    expect(l.gigs[0]).toMatchObject({ shifts: 3, skills: 3, last: '2026-11-03' });
    expect(l.gigs[1]).toMatchObject({ shifts: 3, skills: 3, last: '2026-11-09' });
    expect(l.gigs[2]).toMatchObject({ shifts: 2, skills: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/volunteer/draft-gig')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/volunteer')).body as { gigs: { slug: string }[] };
    for (const s of list.gigs) expect(validateItem(((await b.handle('GET', `/api/volunteer/${s.slug}`)).body as { gig: Item }).gig).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/volunteer/river-cleanup')).body as { gig: Item };
    expect(d.gig.fictional).toBe(true);
    expect(d.gig.shifts).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/volunteer/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/volunteer/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/volunteer/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/volunteer/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/volunteer/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/volunteer/test-x', base({ shifts: [entry({ date: '2026-11-01' }), entry()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/volunteer', undefined, adm)).body as any).gigs.map((x: any) => x.slug)).toContain('draft-gig');
    expect((await b.handle('DELETE', '/api/admin/volunteer/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/volunteer/test-x', undefined, adm)).status).toBe(404);
  });
});
