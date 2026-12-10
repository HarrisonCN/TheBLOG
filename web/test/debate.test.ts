/**
 * L88 / v1.88.0 正反方辩论：
 * - debate-core（web = worker 同一份）：字段表校验（虚构声明、主题枚举、辩题、2–12 条发言、正反方各至少一条）、发言排序、本机立场投票与前后对比；
 * - 演示 mock 与 Worker 同形状：GET /api/debates（只有已发布）、/api/debates/:slug、站长 PUT / DELETE；
 * - 新路由 /debates/（社区 › 正反方辩论）与 /debates/:slug/：转义、两栏发言（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/debate-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/debate-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const post = (over: Record<string, unknown> = {}) => ({ side: 'pro', name: '夏至', text: '一条理由。', date: '2026-12-01', agree: 3, ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '笔记手写还是打字',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    topic: 'study',
    motion: '手写比打字好',
    intro: '背景。',
    posts: [post(), post({ side: 'con', name: '北辰', date: '2026-12-02', agree: 5 })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('debate-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ posts: Array.from({ length: 12 }, (_, i) => post({ side: i % 2 ? 'con' : 'pro' })) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、主题、辩题与简介长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ topic: 'dance' as never }))).toEqual(['topic']);
    expect(paths(base({ motion: '' }))).toEqual(['motion']);
    expect(paths(base({ motion: 'x'.repeat(61) }))).toEqual(['motion']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
  });
  it('发言：数量 2–12、立场枚举、昵称与内容长度、日期格式、赞同数范围', () => {
    expect(paths(base({ posts: [post()] as never }))).toEqual(['posts']);
    expect(paths(base({ posts: Array.from({ length: 13 }, (_, i) => post({ side: i % 2 ? 'con' : 'pro' })) as never }))).toEqual(['posts']);
    expect(paths(base({ posts: [post({ side: 'mid' }), post({ side: 'con' })] as never }))).toEqual(['posts.0.side']);
    expect(paths(base({ posts: [post({ name: '' }), post({ side: 'con' })] as never }))).toEqual(['posts.0.name']);
    expect(paths(base({ posts: [post({ text: 'x'.repeat(201) }), post({ side: 'con' })] as never }))).toEqual(['posts.0.text']);
    expect(paths(base({ posts: [post({ date: '12/01' }), post({ side: 'con' })] as never }))).toEqual(['posts.0.date']);
    expect(paths(base({ posts: [post({ agree: -1 }), post({ side: 'con' })] as never }))).toEqual(['posts.0.agree']);
    expect(paths(base({ posts: [post({ agree: 1000 }), post({ side: 'con' })] as never }))).toEqual(['posts.0.agree']);
  });
  it('正方和反方各至少一条发言', () => {
    expect(paths(base({ posts: [post(), post()] as never }))).toEqual(['posts']);
    expect(paths(base({ posts: [post({ side: 'con' }), post({ side: 'con' })] as never }))).toEqual(['posts']);
  });
  it('摘要有正反方发言数、没有发言与简介；一行文字；主题排序；公开与排序', () => {
    const s = summarize(base({ posts: [post(), post(), post({ side: 'con' })] as never }));
    expect(s).toMatchObject({ author: '松子', topic: 'study', motion: '手写比打字好', pro: 2, con: 1 });
    expect('posts' in s).toBe(false);
    expect('intro' in s).toBe(false);
    expect(C.debateLine(s)).toBe('松子 · 学习 · 正方 2 · 反方 1');
    expect(C.allTopics([{ topic: 'a' }, { topic: 'b' }, { topic: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('发言排序：按时间新的在前；按赞同多的在前、一样多新的在前、再一样保持原顺序；不改原数组', () => {
    const ps = [
      { id: 'a', date: '2026-12-01', agree: 5 },
      { id: 'b', date: '2026-12-03', agree: 5 },
      { id: 'c', date: '2026-12-02', agree: 9 },
      { id: 'd', date: '2026-12-03', agree: 5 },
    ];
    const copy = [...ps];
    expect(C.sortPosts(ps, 'time').map((x) => x.id)).toEqual(['b', 'd', 'c', 'a']);
    expect(C.sortPosts(ps, 'agree').map((x) => x.id)).toEqual(['c', 'b', 'd', 'a']);
    expect(ps).toEqual(copy);
    expect(C.bySide([{ side: 'pro' as const }, { side: 'con' as const }], 'con')).toEqual([{ side: 'con' }]);
  });
  it('本机投票：解析坏数据、读前读后、重投读前清掉读后、读后需要先有读前、清除', () => {
    expect(C.parseVotes(null)).toEqual({});
    expect(C.parseVotes('not json')).toEqual({});
    expect(C.parseVotes('[1]')).toEqual({});
    expect(C.parseVotes('{"a-1":{"before":"pro","after":"con"},"b":{"before":"unsure"},"Bad Key":{"before":"pro"},"c":{"before":"x"},"d":{"before":"pro","after":"zzz"},"e":null}')).toEqual({ 'a-1': { before: 'pro', after: 'con' }, b: { before: 'unsure' }, d: { before: 'pro' } });
    const a = C.voteBefore({}, 'q1', 'pro');
    expect(a).toEqual({ q1: { before: 'pro' } });
    const b = C.voteAfter(a, 'q1', 'con');
    expect(b).toEqual({ q1: { before: 'pro', after: 'con' } });
    expect(C.voteBefore(b, 'q1', 'unsure')).toEqual({ q1: { before: 'unsure' } });
    expect(C.voteAfter({}, 'q1', 'con')).toEqual({});
    expect(C.voteBefore(a, 'q1', 'x' as never)).toBe(a);
    expect(C.clearVote(b, 'q1')).toEqual({});
    expect(C.clearVote(b, 'zz')).toEqual(b);
  });
  it('前后对比文字', () => {
    expect(C.shiftLine(undefined)).toBe('');
    expect(C.shiftLine({ before: 'pro' })).toContain('读完发言后再投一次');
    expect(C.shiftLine({ before: 'pro', after: 'pro' })).toBe('读完之后，你的立场没有变：还是「正方」。');
    expect(C.shiftLine({ before: 'unsure', after: 'con' })).toBe('读完之后，你的立场从「还没想好」变成了「反方」。');
    expect(C.voteChip({ before: 'pro' })).toBe('读前：正方');
    expect(C.voteChip({ before: 'pro', after: 'con' })).toBe('读前：正方 → 读后：反方');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 正反方辩论', () => {
    expect(parseRoute('/debates/')).toEqual({ name: 'debates' });
    expect(parseRoute('/debates/handwriting-vs-typing/')).toEqual({ name: 'debateitem', slug: 'handwriting-vs-typing' });
    expect(routePath({ name: 'debateitem', slug: 'x' } as never)).toBe('/debates/x/');
    expect(sectionOf('debates' as never)?.id).toBe('community');
    expect(findEntry('community', 'debates' as never)?.href).toBe('/debates/');
  });
  it('详情：转义；正反两栏、默认按时间；投票区默认隐藏；指向社区守则', () => {
    const p = renderRoute({ name: 'debateitem', slug: 'test-x' } as never, site, { debateitem: base({ motion: '辩<b>题', intro: '说明<i>x', posts: [post({ text: '理由<u>1', name: '<n>', date: '2026-12-01' }), post({ text: '理由2', date: '2026-12-05', agree: 9 }), post({ side: 'con', text: '反<s>1' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('辩&lt;b&gt;题');
    expect(p.main).not.toContain('<b>题');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('理由&lt;u&gt;1');
    expect(p.main).toContain('&lt;n&gt;');
    expect(p.main).toContain('反&lt;s&gt;1');
    expect(p.main).not.toContain('<s>1');
    expect(p.main).toContain('data-debateitem="test-x"');
    expect(p.main).toContain('data-db-posts="pro"');
    expect(p.main).toContain('data-db-posts="con"');
    expect(p.main.indexOf('理由2')).toBeLessThan(p.main.indexOf('理由&lt;u&gt;1'));
    expect(p.main).toContain('data-agree="9"');
    expect(p.main).toContain('data-db-vote hidden');
    expect(p.main).toContain('data-db-after hidden');
    expect(p.main).toContain('data-db-sort hidden');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('正方 <span');
  });
  it('列表页：卡片带出题人 / 主题 / 正反方发言数；立场默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', topic: 'tech', author: '北辰' }));
    const l = renderRoute({ name: 'debates' } as never, site, { debates: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('松子 · 学习 · 正方 1 · 反方 1');
    expect(l.main).toContain('北辰 · 科技 · 正方 1 · 反方 1');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-debates');
    expect(l.main).toContain('data-db-chip="one" hidden');
    expect(renderRoute({ name: 'debates' } as never, site, { debates: [] } as never).main).toContain('还没有辩题。');
    expect(renderRoute({ name: 'debateitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/debates', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有发言；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/debates');
    const l = r.body as { debates: { slug: string; pro: number; con: number }[] };
    expect(l.debates.map((x) => x.slug)).toEqual(['handwriting-vs-typing', 'cooking-at-home', 'notifications-off', 'welcome-newcomers']);
    expect(l.debates[0]).toMatchObject({ pro: 3, con: 2 });
    expect(JSON.stringify(r.body)).not.toContain('逐字抄');
    expect((await b.handle('GET', '/api/debates/draft-debate')).status).toBe(404);
  });
  it('详情含发言并通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/debates')).body as { debates: { slug: string }[] };
    for (const s of list.debates) expect(validateItem(((await b.handle('GET', `/api/debates/${s.slug}`)).body as { debate: Item }).debate).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/debates/handwriting-vs-typing')).body as { debate: Item };
    expect(d.debate.fictional).toBe(true);
    expect(d.debate.posts).toHaveLength(5);
    expect((await b.handle('PUT', '/api/admin/debates/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/debates/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/debates/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/debates/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/debates/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/debates/test-x', base({ posts: [] }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/debates', undefined, adm)).body as any).debates.map((x: any) => x.slug)).toContain('draft-debate');
    expect((await b.handle('DELETE', '/api/admin/debates/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/debates/test-x', undefined, adm)).status).toBe(404);
  });
});
