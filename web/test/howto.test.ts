/**
 * L99 / v1.99.0 经验帖：
 * - howto-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 难度 / 效果枚举、1–12 步、日期不倒退）、收获统计、跨度天数、
 *   一行文字、本机「有用清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/howto（只有已发布）、/api/howto/:slug、站长 PUT / DELETE；
 * - 新路由 /howto/（社区 › 经验帖）与 /howto/:slug/：转义、做法记录、「有用」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/howto-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/howto-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const step = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', method: '清空滚筒并擦橡胶圈', outcome: '异味明显变淡', tip: '每月做一次。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一篇经验帖',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    topic: '洗衣机除味',
    scene: '厨房与阳台',
    category: 'home',
    effort: 'medium',
    verdict: 'mixed',
    intro: '写作理由。',
    pitfall: '别一次倒太多清洁剂。',
    steps: [step(), step({ date: '2026-10-21', method: '加半杯白醋空转一次', outcome: '除味效果更持久' }), step({ date: '2026-11-10', method: '敞开门晾干', outcome: '异味明显变淡' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('howto-core', () => {
  it('合法条目通过；12 步也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ steps: Array.from({ length: 12 }, () => step()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 难度 / 效果、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ effort: 'sprint' as never }))).toEqual(['effort']);
    expect(paths(base({ verdict: 'sad' as never }))).toEqual(['verdict']);
    expect(paths(base({ topic: 'x'.repeat(41) }))).toEqual(['topic']);
    expect(paths(base({ scene: '' }))).toEqual(['scene']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ pitfall: 'x'.repeat(121) }))).toEqual(['pitfall']);
  });
  it('做法记录：1–12 步、日期格式、怎么做 / 结果 / 小贴士长度、日期不能倒退', () => {
    expect(paths(base({ steps: [] as never }))).toEqual(['steps']);
    expect(paths(base({ steps: Array.from({ length: 13 }, () => step()) as never }))).toEqual(['steps']);
    expect(paths(base({ steps: [step({ date: '2026/10/01' })] as never }))).toEqual(['steps.0.date']);
    expect(paths(base({ steps: [step({ method: '' })] as never }))).toEqual(['steps.0.method']);
    expect(paths(base({ steps: [step({ outcome: 'x'.repeat(41) })] as never }))).toEqual(['steps.0.outcome']);
    expect(paths(base({ steps: [step({ tip: 'x'.repeat(81) })] as never }))).toEqual(['steps.0.tip']);
    expect(paths(base({ steps: [step({ date: '2026-10-05' }), step({ date: '2026-10-05' }), step({ date: '2026-10-01' })] as never }))).toEqual(['steps.2.date']);
    expect(C.stepOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('结果（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.outcomes(it_.steps)).toEqual(['异味明显变淡', '除味效果更持久']);
    expect(C.spanDays(it_.steps)).toBe(40);
    expect(C.spanDays([step()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.stepLine(it_.steps)).toBe('累计 2 条结果，跨度 40 天，最近一次 2026-11-10');
    expect(C.stepLine([step({ method: '读书' })])).toBe('累计 1 条结果，最近一次 2026-10-01');
  });
  it('摘要有步数、结果条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', topic: '洗衣机除味', effort: 'medium', category: 'home', steps: 3, outcomes: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('pitfall' in s).toBe(false);
    expect(C.howtoLine(s)).toBe('洗衣机除味 · 家居 · 适中 · 3 步做法');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机有用清单：解析坏数据、去重、非法地址丢弃', () => {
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
    expect(C.saveLine([], 'q')).toBe('还没加入：觉得有用就点「有用」。');
    expect(C.saveLine(['a', 'b'], 'q')).toBe('你的清单有 2 篇，这一篇还没加入。');
    expect(C.saveLine(['a', 'q'], 'q')).toBe('你的清单有 2 篇，这一篇排在第 2 位。');
    expect(C.saveChip(['q'], 'q')).toBe('已加入');
    expect(C.saveChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 经验帖', () => {
    expect(parseRoute('/howto/')).toEqual({ name: 'howto' });
    expect(parseRoute('/howto/quiet-corner-cafe/')).toEqual({ name: 'howtoitem', slug: 'quiet-corner-cafe' });
    expect(routePath({ name: 'howtoitem', slug: 'x' } as never)).toBe('/howto/x/');
    expect(sectionOf('howto' as never)?.id).toBe('community');
    expect(findEntry('community', 'howto' as never)?.href).toBe('/howto/');
  });
  it('详情：转义；做法记录按步编号、带日期；「有用」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'howtoitem', slug: 'test-x' } as never, site, { howtoitem: base({ intro: '说明<i>x', pitfall: '规则<b>', topic: '主题<u>', steps: [step({ method: '城<s>' }), step({ date: '2026-10-09', tip: '一句<q>话', outcome: '收获<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('主题&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-howtoitem="test-x"');
    expect((p.main.match(/class="ht-step"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-ht-want hidden');
    expect(p.main).toContain('难度：适中');
    expect(p.main).toContain('效果：因人而异');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带主题 / 场景 / 难度 / 步数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', effort: 'easy', category: 'work' }));
    const l = renderRoute({ name: 'howto' } as never, site, { howto: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('洗衣机除味 · 家居 · 适中 · 3 步做法 · 学习 · 最近一次 2026-11-10');
    expect(l.main).toContain('容易 · 3 步做法 · 职场');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-howto');
    expect(l.main).toContain('data-ht-chip="one"');
    expect(renderRoute({ name: 'howto' } as never, site, { howto: [] } as never).main).toContain('还没有经验帖。');
    expect(renderRoute({ name: 'howtoitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/howto', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/howto');
    const l = r.body as { posts: { slug: string; steps: number; outcomes: number; last: string }[] };
    expect(l.posts.map((x) => x.slug)).toEqual(['exam-prep-howto', 'side-project-howto', 'life-rhythm-howto']);
    expect(l.posts[0]).toMatchObject({ steps: 3, outcomes: 3, last: '2026-11-29' });
    expect(l.posts[1]).toMatchObject({ steps: 4, outcomes: 4, last: '2026-12-06' });
    expect(l.posts[2]).toMatchObject({ steps: 2, outcomes: 2, last: '2026-11-29' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/howto/draft-post')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/howto')).body as { posts: { slug: string }[] };
    for (const s of list.posts) expect(validateItem(((await b.handle('GET', `/api/howto/${s.slug}`)).body as { post: Item }).post).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/howto/exam-prep-howto')).body as { post: Item };
    expect(d.post.fictional).toBe(true);
    expect(d.post.steps).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/howto/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/howto/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/howto/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/howto/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/howto/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/howto/test-x', base({ steps: [step({ date: '2026-11-01' }), step()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/howto', undefined, adm)).body as any).posts.map((x: any) => x.slug)).toContain('draft-post');
    expect((await b.handle('DELETE', '/api/admin/howto/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/howto/test-x', undefined, adm)).status).toBe(404);
  });
});
