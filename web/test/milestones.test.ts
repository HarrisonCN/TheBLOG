/**
 * L100 / v1.100.0 里程碑：
 * - milestones-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 分量 / 心情枚举、1–12 段、日期不倒退）、收获统计、跨度天数、
 *   一行文字、本机「鼓掌清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/milestones（只有已发布）、/api/milestones/:slug、站长 PUT / DELETE；
 * - 新路由 /milestones/（社区 › 里程碑墙）与 /milestones/:slug/：转义、经过记录、「鼓掌」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/milestones-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/milestones-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const step = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', did: '先跑一分钟走两分钟', felt: '喘得没那么厉害', plan: '每周只加一点。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一条里程碑',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    theme: '跑完十公里',
    scene: '城市公园',
    category: 'health',
    size: 'medium',
    mood: 'relieved',
    intro: '写下为什么这件事重要。',
    thanks: '一起晨跑的邻居。',
    steps: [step(), step({ date: '2026-10-21', did: '每周多跑一公里', felt: '喘得没那么厉害' }), step({ date: '2026-11-10', did: '跑完拉伸十分钟', felt: '喘得没那么厉害' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, marks: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('milestones-core', () => {
  it('合法条目通过；12 段也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ steps: Array.from({ length: 12 }, () => step()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 分量 / 心情、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ size: 'sprint' as never }))).toEqual(['size']);
    expect(paths(base({ mood: 'sad' as never }))).toEqual(['mood']);
    expect(paths(base({ theme: 'x'.repeat(41) }))).toEqual(['theme']);
    expect(paths(base({ scene: '' }))).toEqual(['scene']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ thanks: 'x'.repeat(121) }))).toEqual(['thanks']);
  });
  it('经过记录：1–12 段、日期格式、做了什么 / 感受 / 下一步长度、日期不能倒退', () => {
    expect(paths(base({ steps: [] as never }))).toEqual(['steps']);
    expect(paths(base({ steps: Array.from({ length: 13 }, () => step()) as never }))).toEqual(['steps']);
    expect(paths(base({ steps: [step({ date: '2026/10/01' })] as never }))).toEqual(['steps.0.date']);
    expect(paths(base({ steps: [step({ did: '' })] as never }))).toEqual(['steps.0.did']);
    expect(paths(base({ steps: [step({ felt: 'x'.repeat(41) })] as never }))).toEqual(['steps.0.felt']);
    expect(paths(base({ steps: [step({ plan: 'x'.repeat(81) })] as never }))).toEqual(['steps.0.plan']);
    expect(paths(base({ steps: [step({ date: '2026-10-05' }), step({ date: '2026-10-05' }), step({ date: '2026-10-01' })] as never }))).toEqual(['steps.2.date']);
    expect(C.stepOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('感受（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.feelings(it_.steps)).toEqual(['喘得没那么厉害', '喘得没那么厉害']);
    expect(C.spanDays(it_.steps)).toBe(40);
    expect(C.spanDays([step()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.stepLine(it_.steps)).toBe('累计 2 条感受，跨度 40 天，最近一次 2026-11-10');
    expect(C.stepLine([step({ did: '读书' })])).toBe('累计 1 条感受，最近一次 2026-10-01');
  });
  it('摘要有段数、感受条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', theme: '跑完十公里', size: 'medium', category: 'health', steps: 3, feelings: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('thanks' in s).toBe(false);
    expect(C.milestonesLine(s)).toBe('跑完十公里 · 城市公园 · 中等 · 3 段经过');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机鼓掌清单：解析坏数据、去重、非法地址丢弃', () => {
    expect(C.parseCheers(null)).toEqual([]);
    expect(C.parseCheers('not json')).toEqual([]);
    expect(C.parseCheers('{"a":1}')).toEqual([]);
    expect(C.parseCheers('["a-1","Bad Key","a-1",3,"b"]')).toEqual(['a-1', 'b']);
    expect(C.parseCheers(JSON.stringify(Array.from({ length: 60 }, (_, i) => `s${i}`)))).toHaveLength(50);
  });
  it('加入 / 取消：保序、不改原数组、上限 50、非法地址不变', () => {
    const a = C.toggleCheer([], 'q1');
    expect(a).toEqual(['q1']);
    const b = C.toggleCheer(a, 'q2');
    expect(b).toEqual(['q1', 'q2']);
    expect(a).toEqual(['q1']);
    expect(C.toggleCheer(b, 'q1')).toEqual(['q2']);
    expect(C.toggleCheer(b, 'Bad')).toBe(b);
    const full = Array.from({ length: 50 }, (_, i) => `s${i}`);
    expect(C.toggleCheer(full, 'new')).toBe(full);
    expect(C.toggleCheer(full, 's3')).toHaveLength(49);
  });
  it('读出与卡片标签', () => {
    expect(C.cheerLine([], 'q')).toBe('还没鼓掌：想为它喝彩就点「鼓掌」。');
    expect(C.cheerLine(['a', 'b'], 'q')).toBe('你的清单有 2 条，这一条还没鼓掌。');
    expect(C.cheerLine(['a', 'q'], 'q')).toBe('你的清单有 2 条，这一条排在第 2 位。');
    expect(C.cheerChip(['q'], 'q')).toBe('已鼓掌');
    expect(C.cheerChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 里程碑墙', () => {
    expect(parseRoute('/milestones/')).toEqual({ name: 'milestones' });
    expect(parseRoute('/milestones/quiet-corner-cafe/')).toEqual({ name: 'milestoneitem', slug: 'quiet-corner-cafe' });
    expect(routePath({ name: 'milestoneitem', slug: 'x' } as never)).toBe('/milestones/x/');
    expect(sectionOf('milestones' as never)?.id).toBe('community');
    expect(findEntry('community', 'milestones' as never)?.href).toBe('/milestones/');
  });
  it('详情：转义；经过记录按段编号、带日期；「鼓掌」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'milestoneitem', slug: 'test-x' } as never, site, { milestoneitem: base({ intro: '说明<i>x', thanks: '规则<b>', theme: '主题<u>', steps: [step({ did: '城<s>' }), step({ date: '2026-10-09', plan: '一句<q>话', felt: '收获<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('主题&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-milestoneitem="test-x"');
    expect((p.main.match(/class="mw-step"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-mw-want hidden');
    expect(p.main).toContain('分量：中等');
    expect(p.main).toContain('心情：松了口气');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带主题 / 场景 / 分量 / 段数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', size: 'small', category: 'work' }));
    const l = renderRoute({ name: 'milestones' } as never, site, { milestones: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('跑完十公里 · 城市公园 · 中等 · 3 段经过 · 健康 · 最近一次 2026-11-10');
    expect(l.main).toContain('小事 · 3 段经过 · 职场');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-milestones');
    expect(l.main).toContain('data-mw-chip="one"');
    expect(renderRoute({ name: 'milestones' } as never, site, { milestones: [] } as never).main).toContain('还没有里程碑。');
    expect(renderRoute({ name: 'milestoneitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/milestones', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/milestones');
    const l = r.body as { marks: { slug: string; steps: number; feelings: number; last: string }[] };
    expect(l.marks.map((x) => x.slug)).toEqual(['first-10k', 'first-talk', 'first-class']);
    expect(l.marks[0]).toMatchObject({ steps: 3, feelings: 3, last: '2026-11-03' });
    expect(l.marks[1]).toMatchObject({ steps: 3, feelings: 3, last: '2026-11-09' });
    expect(l.marks[2]).toMatchObject({ steps: 2, feelings: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/milestones/draft-mark')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/milestones')).body as { marks: { slug: string }[] };
    for (const s of list.marks) expect(validateItem(((await b.handle('GET', `/api/milestones/${s.slug}`)).body as { mark: Item }).mark).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/milestones/first-10k')).body as { mark: Item };
    expect(d.mark.fictional).toBe(true);
    expect(d.mark.steps).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/milestones/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/milestones/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/milestones/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/milestones/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/milestones/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/milestones/test-x', base({ steps: [step({ date: '2026-11-01' }), step()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/milestones', undefined, adm)).body as any).marks.map((x: any) => x.slug)).toContain('draft-mark');
    expect((await b.handle('DELETE', '/api/admin/milestones/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/milestones/test-x', undefined, adm)).status).toBe(404);
  });
});
