/**
 * L108 / v1.108.0 实习求职经验：
 * - careers-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 阶段 / 结果枚举、1–12 个环节、日期不倒退）、收获统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/careers（只有已发布）、/api/careers/:slug、站长 PUT / DELETE；
 * - 新路由 /careers/（社区 › 实习求职经验）与 /careers/:slug/：转义、环节、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/careers-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/careers-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', doing: '投递简历（虚构）', lesson: '一小时', felt: '每段经历只留一个重点。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一份求职经历',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    role: '产品实习生',
    field: '互联网行业',
    category: 'product',
    stage: 'campus',
    result: 'waiting',
    intro: '写下这次求职想讲什么。',
    fit: '适合想参考的人。',
    steps: [entry(), entry({ date: '2026-10-21', doing: '笔试与作业（虚构）', lesson: '一小时' }), entry({ date: '2026-11-10', doing: '面试与复盘（虚构）', lesson: '复盘' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, tales: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('careers-core', () => {
  it('合法条目通过；12 个环节也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ steps: Array.from({ length: 12 }, () => entry()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 阶段 / 结果、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poetry' as never }))).toEqual(['category']);
    expect(paths(base({ stage: 'loud' as never }))).toEqual(['stage']);
    expect(paths(base({ result: 'sad' as never }))).toEqual(['result']);
    expect(paths(base({ role: 'x'.repeat(41) }))).toEqual(['role']);
    expect(paths(base({ field: '' }))).toEqual(['field']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ fit: 'x'.repeat(121) }))).toEqual(['fit']);
  });
  it('环节：1–12 个环节、日期格式、任务 / 收获 / 感受长度、日期不能倒退', () => {
    expect(paths(base({ steps: [] as never }))).toEqual(['steps']);
    expect(paths(base({ steps: Array.from({ length: 13 }, () => entry()) as never }))).toEqual(['steps']);
    expect(paths(base({ steps: [entry({ date: '2026/10/01' })] as never }))).toEqual(['steps.0.date']);
    expect(paths(base({ steps: [entry({ doing: '' })] as never }))).toEqual(['steps.0.doing']);
    expect(paths(base({ steps: [entry({ lesson: 'x'.repeat(41) })] as never }))).toEqual(['steps.0.lesson']);
    expect(paths(base({ steps: [entry({ felt: 'x'.repeat(81) })] as never }))).toEqual(['steps.0.felt']);
    expect(paths(base({ steps: [entry({ date: '2026-10-05' }), entry({ date: '2026-10-05' }), entry({ date: '2026-10-01' })] as never }))).toEqual(['steps.2.date']);
    expect(C.stepOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('收获（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.lessons(it_.steps)).toEqual(['一小时', '复盘']);
    expect(C.spanDays(it_.steps)).toBe(40);
    expect(C.spanDays([entry()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.stepLine(it_.steps)).toBe('累计 2 条收获，跨度 40 天，最近一次 2026-11-10');
    expect(C.stepLine([entry({ doing: '读书' })])).toBe('累计 1 条收获，最近一次 2026-10-01');
  });
  it('摘要有篇数、收获的条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', role: '产品实习生', stage: 'campus', category: 'product', steps: 3, lessons: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('fit' in s).toBe(false);
    expect(C.careersLine(s)).toBe('产品实习生 · 互联网行业 · 校招 · 3 个环节');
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
  it('路由往返；社区 › 实习求职经验', () => {
    expect(parseRoute('/careers/')).toEqual({ name: 'careers' });
    expect(parseRoute('/careers/commute-corner-cafe/')).toEqual({ name: 'careersitem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'careersitem', slug: 'x' } as never)).toBe('/careers/x/');
    expect(sectionOf('careers' as never)?.id).toBe('community');
    expect(findEntry('community', 'careers' as never)?.href).toBe('/careers/');
  });
  it('详情：转义；环节按序编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'careersitem', slug: 'test-x' } as never, site, { careersitem: base({ intro: '说明<i>x', fit: '规则<b>', role: '岗位<u>', steps: [entry({ doing: '城<s>' }), entry({ date: '2026-10-09', felt: '一句<q>话', lesson: '量<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('岗位&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-careersitem="test-x"');
    expect((p.main.match(/class="cr-entry"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-cr-want hidden');
    expect(p.main).toContain('阶段：校招');
    expect(p.main).toContain('结果：等待');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带岗位 / 行业 / 阶段 / 环节数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', stage: 'intern', category: 'ops' }));
    const l = renderRoute({ name: 'careers' } as never, site, { careers: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('产品实习生 · 互联网行业 · 校招 · 3 个环节 · 产品 · 最近一次 2026-11-10');
    expect(l.main).toContain('实习 · 3 个环节 · 运营');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-careers');
    expect(l.main).toContain('data-cr-chip="one"');
    expect(renderRoute({ name: 'careers' } as never, site, { careers: [] } as never).main).toContain('还没有求职经历。');
    expect(renderRoute({ name: 'careersitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/careers', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/careers');
    const l = r.body as { tales: { slug: string; steps: number; lessons: number; last: string }[] };
    expect(l.tales.map((x) => x.slug)).toEqual(['intern-product', 'campus-tech', 'switch-ops']);
    expect(l.tales[0]).toMatchObject({ steps: 3, lessons: 3, last: '2026-11-03' });
    expect(l.tales[1]).toMatchObject({ steps: 3, lessons: 3, last: '2026-11-09' });
    expect(l.tales[2]).toMatchObject({ steps: 2, lessons: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/careers/draft-tale')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/careers')).body as { tales: { slug: string }[] };
    for (const s of list.tales) expect(validateItem(((await b.handle('GET', `/api/careers/${s.slug}`)).body as { tale: Item }).tale).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/careers/intern-product')).body as { tale: Item };
    expect(d.tale.fictional).toBe(true);
    expect(d.tale.steps).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/careers/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/careers/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/careers/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/careers/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/careers/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/careers/test-x', base({ steps: [entry({ date: '2026-11-01' }), entry()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/careers', undefined, adm)).body as any).tales.map((x: any) => x.slug)).toContain('draft-tale');
    expect((await b.handle('DELETE', '/api/admin/careers/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/careers/test-x', undefined, adm)).status).toBe(404);
  });
});
