/**
 * L83 / v1.83.0 观影追剧记录：
 * - watchlog-core（web = worker 同一份）：字段表校验（虚构声明、类型在枚举内、电影总集数 1、类型标签至少一个、评分 1–5、防剧透长评可选且不能和短评相同）、
 *   追剧进度纯函数（过滤非法集数、打卡 / 取消、连续看完、下一集、百分比、状态、文字）；
 * - 演示 mock 与 Worker 同形状：GET /api/watchlog（只有已发布，摘要没有剧透正文）、/api/watchlog/:slug（含长评）、站长 PUT / DELETE；
 * - 新路由 /watchlog/（社区 › 观影追剧记录）与 /watchlog/:slug/：长评默认折叠、转义、剧集有打卡格、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/watchlog-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/watchlog-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '灯笼街 24 号',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    kind: 'series',
    year: 2024,
    episodes: 12,
    rating: 4,
    genres: ['群像', '治愈'],
    review: '节奏很慢，但很暖。',
    spoiler: '第七集的转折。\n结尾挂满灯笼。',
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('watchlog-core', () => {
  it('合法条目通过；防剧透长评可以没有', () => {
    expect(validateItem(base()).issues).toEqual([]);
    const { spoiler: _s, ...noSpoiler } = base();
    expect(validateItem(noSpoiler).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态、类型、年份、集数、评分、标签、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toContain('date');
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ kind: 'anime' as never }))).toEqual(['kind']);
    expect(paths(base({ year: 1899 }))).toEqual(['year']);
    expect(paths(base({ episodes: 0 }))).toEqual(['episodes']);
    expect(paths(base({ episodes: 201 }))).toEqual(['episodes']);
    expect(paths(base({ rating: 0 }))).toEqual(['rating']);
    expect(paths(base({ rating: 6 }))).toEqual(['rating']);
    expect(paths(base({ rating: 3.5 }))).toEqual(['rating']);
    expect(paths(base({ genres: [] }))).toEqual(['genres']);
    expect(paths(base({ genres: ['a', 'b', 'c', 'd', 'e'] }))).toEqual(['genres']);
    expect(paths(base({ review: '' }))).toEqual(['review']);
    expect(paths(base({ review: 'x'.repeat(201) }))).toEqual(['review']);
    expect(paths(base({ spoiler: 'x'.repeat(601) }))).toEqual(['spoiler']);
  });
  it('电影的总集数必须是 1；长评不能和短评相同', () => {
    expect(paths(base({ kind: 'movie', episodes: 1 }))).toEqual([]);
    expect(paths(base({ kind: 'movie', episodes: 2 }))).toEqual(['episodes']);
    expect(paths(base({ review: '一样', spoiler: ' 一样 ' }))).toEqual(['spoiler']);
  });
  it('已看集数：只留 1..总数内的整数，去重、升序；坏数据给空', () => {
    expect(C.cleanWatched([3, 1, 1, 0, 13, 2.5, '4', null], 12)).toEqual([1, 3]);
    expect(C.cleanWatched('x', 12)).toEqual([]);
    expect(C.cleanWatched(undefined, 12)).toEqual([]);
  });
  it('打卡与取消：不改原数组；不合法的集数原样（已清洗）返回', () => {
    const w = [1, 2];
    expect(C.toggleEpisode(w, 4, 12)).toEqual([1, 2, 4]);
    expect(C.toggleEpisode([1, 2, 4], 2, 12)).toEqual([1, 4]);
    expect(w).toEqual([1, 2]);
    expect(C.toggleEpisode(w, 13, 12)).toEqual([1, 2]);
    expect(C.toggleEpisode(w, 0, 12)).toEqual([1, 2]);
    expect(C.toggleEpisode(w, 1.5, 12)).toEqual([1, 2]);
  });
  it('连续看完、下一集、百分比、状态', () => {
    expect(C.streakUpTo([1, 2, 3, 5], 12)).toBe(3);
    expect(C.streakUpTo([], 12)).toBe(0);
    expect(C.nextEpisode([1, 2, 3, 5], 12)).toBe(4);
    expect(C.nextEpisode([2], 12)).toBe(1);
    expect(C.nextEpisode([1, 2, 3], 3)).toBeNull();
    expect(C.percent([1, 2, 3], 12)).toBe(25);
    expect(C.percent([1, 2], 3)).toBe(67);
    expect(C.percent([], 0)).toBe(0);
    expect(C.statusOf([], 12)).toBe('todo');
    expect(C.statusOf([1], 12)).toBe('watching');
    expect(C.statusOf([1, 2, 3], 3)).toBe('done');
    expect(C.STATUS_LABEL.watching).toBe('追剧中');
  });
  it('进度文字：剧集与电影', () => {
    expect(C.progressLabel([1, 2, 3], 12, 'series')).toBe('已看 3 / 12 集 · 25% · 下一集第 4 集');
    expect(C.progressLabel([1, 2], 2, 'series')).toBe('已看 2 / 2 集 · 100% · 已看完');
    expect(C.progressLabel([], 1, 'movie')).toBe('还没看');
    expect(C.progressLabel([1], 1, 'movie')).toBe('已看过');
  });
  it('星级、类型标签统计、摘要不含剧透正文、排序', () => {
    expect(C.stars(4)).toBe('★★★★☆');
    expect(C.stars(9)).toBe('★★★★★');
    expect(C.allGenres([{ genres: ['a', 'b'] }, { genres: ['b'] }])).toEqual(['b', 'a']);
    const s = summarize(base());
    expect(s).toMatchObject({ kind: 'series', episodes: 12, hasSpoiler: true });
    expect(JSON.stringify(s)).not.toContain('第七集');
    expect('review' in s).toBe(false);
    expect(summarize(base({ spoiler: undefined })).hasSpoiler).toBe(false);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 观影追剧记录', () => {
    expect(parseRoute('/watchlog/')).toEqual({ name: 'watchlog' });
    expect(parseRoute('/watchlog/lantern-street/')).toEqual({ name: 'watchitem', slug: 'lantern-street' });
    expect(routePath({ name: 'watchitem', slug: 'x' } as never)).toBe('/watchlog/x/');
    expect(sectionOf('watchlog' as never)?.id).toBe('community');
    expect(findEntry('community', 'watchlog' as never)?.href).toBe('/watchlog/');
  });
  it('详情页（剧集）：短评直接显示；长评在默认折叠的 details 里；有打卡格容器（默认隐藏）；转义', () => {
    const it = base({ review: '短评<b>x</b>', spoiler: '剧透<i>y</i>\n第二段' });
    const p = renderRoute({ name: 'watchitem', slug: 'test-x' } as never, site, { watchitem: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('短评&lt;b&gt;x&lt;/b&gt;');
    expect(p.main).not.toContain('<b>x</b>');
    expect(p.main).toMatch(/<details class="wl-spoiler">(?!\s*open)/);
    expect(p.main).toContain('防剧透长评（点开会剧透）');
    expect(p.main).toContain('<p>剧透&lt;i&gt;y&lt;/i&gt;</p>');
    expect(p.main.indexOf('短评')).toBeLessThan(p.main.indexOf('<details'));
    expect(p.main).toContain('data-watchitem="test-x"');
    expect(p.main).toContain('data-total="12"');
    expect(p.main).toContain('data-wl-eps hidden');
    expect(p.main).toContain('共 12 集');
  });
  it('详情页（电影、没有长评）：没有 details，也没有集数格，只有「我看过了」按钮（默认隐藏）', () => {
    const it = base({ kind: 'movie', episodes: 1, spoiler: undefined });
    const p = renderRoute({ name: 'watchitem', slug: 'test-x' } as never, site, { watchitem: it } as never);
    expect(p.main).not.toContain('<details');
    expect(p.main).not.toContain('data-wl-eps');
    expect(p.main).toContain('data-wl-seen');
    expect(p.main).toContain('data-kind="movie"');
  });
  it('列表页：卡片带类型 / 年份 / 星级 / 集数 / 长评标记；进度容器默认空；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', kind: 'movie', episodes: 1, spoiler: undefined }));
    const l = renderRoute({ name: 'watchlog' } as never, site, { watchlog: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('剧集 · 2024 · ★★★★☆ · 共 12 集 · 有防剧透长评');
    expect(l.main).toContain('电影 · 2024 · ★★★★☆ · 群像 / 治愈');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-watchlog');
    expect(l.main).toContain('data-wl-prog');
    expect(l.main).not.toContain('第七集');
    expect(renderRoute({ name: 'watchlog' } as never, site, { watchlog: [] } as never).main).toContain('片单里还没有内容。');
    expect(renderRoute({ name: 'watchitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/watchlog', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按日期倒序；摘要没有长评正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/watchlog');
    const l = r.body as { titles: { slug: string; hasSpoiler: boolean }[] };
    expect(l.titles.map((x) => x.slug)).toEqual(['lantern-street', 'paper-moon', 'signal-lost', 'tiny-orchestra', 'harbor-lights']);
    expect(l.titles.map((x) => x.hasSpoiler)).toEqual([true, true, true, false, true]);
    expect(JSON.stringify(r.body)).not.toContain('面馆');
    expect((await b.handle('GET', '/api/watchlog/draft-title')).status).toBe(404);
  });
  it('详情含长评；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const d = (await b.handle('GET', '/api/watchlog/lantern-street')).body as { title: Item };
    expect(d.title.fictional).toBe(true);
    expect(d.title.spoiler).toContain('面馆');
    expect((await b.handle('PUT', '/api/admin/watchlog/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/watchlog/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/watchlog/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/watchlog/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/watchlog/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/watchlog/test-x', base({ genres: [] }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/watchlog', undefined, adm)).body as any).titles.map((x: any) => x.slug)).toContain('draft-title');
    expect((await b.handle('DELETE', '/api/admin/watchlog/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/watchlog/test-x', undefined, adm)).status).toBe(404);
  });
});
