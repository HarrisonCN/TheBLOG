/**
 * L104 / v1.104.0 运动记录：
 * - fitness-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 强度 / 时段枚举、1–12 组、日期不倒退）、量统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/fitness（只有已发布）、/api/fitness/:slug、站长 PUT / DELETE；
 * - 新路由 /fitness/（社区 › 运动记录）与 /fitness/:slug/：转义、训练、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/fitness-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/fitness-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const round = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', move: '热身快走（虚构）', reps: '5 公里', felt: '先走再跑，别急。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一份运动记录',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    aim: '周末慢跑',
    place: '小区绿道',
    category: 'run',
    intensity: 'steady',
    slot: 'noon',
    intro: '写下这次运动想讲什么。',
    fit: '适合短途的人。',
    sets: [round(), round({ date: '2026-10-21', move: '慢跑（虚构）', reps: '5 公里' }), round({ date: '2026-11-10', move: '拉伸放松（虚构）', reps: '8 分钟' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, workouts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('fitness-core', () => {
  it('合法条目通过；12 组也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ sets: Array.from({ length: 12 }, () => round()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 强度 / 时段、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ intensity: 'loud' as never }))).toEqual(['intensity']);
    expect(paths(base({ slot: 'sad' as never }))).toEqual(['slot']);
    expect(paths(base({ aim: 'x'.repeat(41) }))).toEqual(['aim']);
    expect(paths(base({ place: '' }))).toEqual(['place']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ fit: 'x'.repeat(121) }))).toEqual(['fit']);
  });
  it('训练：1–12 组、日期格式、动作 / 量 / 感受长度、日期不能倒退', () => {
    expect(paths(base({ sets: [] as never }))).toEqual(['sets']);
    expect(paths(base({ sets: Array.from({ length: 13 }, () => round()) as never }))).toEqual(['sets']);
    expect(paths(base({ sets: [round({ date: '2026/10/01' })] as never }))).toEqual(['sets.0.date']);
    expect(paths(base({ sets: [round({ move: '' })] as never }))).toEqual(['sets.0.move']);
    expect(paths(base({ sets: [round({ reps: 'x'.repeat(41) })] as never }))).toEqual(['sets.0.reps']);
    expect(paths(base({ sets: [round({ felt: 'x'.repeat(81) })] as never }))).toEqual(['sets.0.felt']);
    expect(paths(base({ sets: [round({ date: '2026-10-05' }), round({ date: '2026-10-05' }), round({ date: '2026-10-01' })] as never }))).toEqual(['sets.2.date']);
    expect(C.roundOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('量（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.amounts(it_.sets)).toEqual(['5 公里', '8 分钟']);
    expect(C.spanRounds(it_.sets)).toBe(40);
    expect(C.spanRounds([round()])).toBe(0);
    expect(C.spanRounds([])).toBe(0);
    expect(C.roundLine(it_.sets)).toBe('累计 2 条量，跨度 40 天，最近一次 2026-11-10');
    expect(C.roundLine([round({ move: '读书' })])).toBe('累计 1 条量，最近一次 2026-10-01');
  });
  it('摘要有天数、量的条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', aim: '周末慢跑', intensity: 'steady', category: 'run', sets: 3, amounts: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('fit' in s).toBe(false);
    expect(C.fitnessLine(s)).toBe('周末慢跑 · 小区绿道 · 适中 · 3 组训练');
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
  it('路由往返；社区 › 运动记录', () => {
    expect(parseRoute('/fitness/')).toEqual({ name: 'fitness' });
    expect(parseRoute('/fitness/commute-corner-cafe/')).toEqual({ name: 'fitnessitem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'fitnessitem', slug: 'x' } as never)).toBe('/fitness/x/');
    expect(sectionOf('fitness' as never)?.id).toBe('community');
    expect(findEntry('community', 'fitness' as never)?.href).toBe('/fitness/');
  });
  it('详情：转义；训练按组编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'fitnessitem', slug: 'test-x' } as never, site, { fitnessitem: base({ intro: '说明<i>x', fit: '规则<b>', aim: '目标<u>', sets: [round({ move: '城<s>' }), round({ date: '2026-10-09', felt: '一句<q>话', reps: '量<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('目标&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-fitnessitem="test-x"');
    expect((p.main.match(/class="ft-round"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-ft-want hidden');
    expect(p.main).toContain('强度：适中');
    expect(p.main).toContain('时段：午间');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带目标 / 地点 / 强度 / 组数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', intensity: 'easy', category: 'flex' }));
    const l = renderRoute({ name: 'fitness' } as never, site, { fitness: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('周末慢跑 · 小区绿道 · 适中 · 3 组训练 · 跑步 · 最近一次 2026-11-10');
    expect(l.main).toContain('轻松 · 3 组训练 · 拉伸');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-fitness');
    expect(l.main).toContain('data-ft-chip="one"');
    expect(renderRoute({ name: 'fitness' } as never, site, { fitness: [] } as never).main).toContain('还没有运动记录。');
    expect(renderRoute({ name: 'fitnessitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/fitness', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/fitness');
    const l = r.body as { workouts: { slug: string; sets: number; amounts: number; last: string }[] };
    expect(l.workouts.map((x) => x.slug)).toEqual(['morning-run', 'strength-log', 'ball-log']);
    expect(l.workouts[0]).toMatchObject({ sets: 3, amounts: 3, last: '2026-11-03' });
    expect(l.workouts[1]).toMatchObject({ sets: 3, amounts: 3, last: '2026-11-09' });
    expect(l.workouts[2]).toMatchObject({ sets: 2, amounts: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/fitness/draft-log')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/fitness')).body as { workouts: { slug: string }[] };
    for (const s of list.workouts) expect(validateItem(((await b.handle('GET', `/api/fitness/${s.slug}`)).body as { workout: Item }).workout).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/fitness/morning-run')).body as { workout: Item };
    expect(d.workout.fictional).toBe(true);
    expect(d.workout.sets).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/fitness/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/fitness/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/fitness/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/fitness/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/fitness/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/fitness/test-x', base({ sets: [round({ date: '2026-11-01' }), round()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/fitness', undefined, adm)).body as any).workouts.map((x: any) => x.slug)).toContain('draft-log');
    expect((await b.handle('DELETE', '/api/admin/fitness/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/fitness/test-x', undefined, adm)).status).toBe(404);
  });
});
