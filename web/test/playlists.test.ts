/**
 * L102 / v1.102.0 歌单：
 * - playlists-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 热度 / 时刻枚举、1–12 首、日期不倒退）、感觉统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/playlists（只有已发布）、/api/playlists/:slug、站长 PUT / DELETE；
 * - 新路由 /playlists/（社区 › 歌单分享）与 /playlists/:slug/：转义、曲目、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/playlists-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/playlists-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const track = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', song: '晨光小调（虚构）', vibe: '脚步不自觉变快', next: '接一首更快的。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一张歌单',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    theme: '通勤',
    scene: '地铁车厢',
    category: 'pop',
    energy: 'mid',
    moment: 'desk',
    intro: '写下这张歌单想讲什么。',
    pitch: '适合通勤的人。',
    tracks: [track(), track({ date: '2026-10-21', song: '步行街（虚构）', vibe: '脚步不自觉变快' }), track({ date: '2026-11-10', song: '准点到站（虚构）', vibe: '脚步不自觉变快' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, mixes: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('playlists-core', () => {
  it('合法条目通过；12 首也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ tracks: Array.from({ length: 12 }, () => track()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 热度 / 时刻、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ energy: 'lively' as never }))).toEqual(['energy']);
    expect(paths(base({ moment: 'sad' as never }))).toEqual(['moment']);
    expect(paths(base({ theme: 'x'.repeat(41) }))).toEqual(['theme']);
    expect(paths(base({ scene: '' }))).toEqual(['scene']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ pitch: 'x'.repeat(121) }))).toEqual(['pitch']);
  });
  it('曲目：1–12 首、日期格式、曲名 / 感觉 / 接着听长度、日期不能倒退', () => {
    expect(paths(base({ tracks: [] as never }))).toEqual(['tracks']);
    expect(paths(base({ tracks: Array.from({ length: 13 }, () => track()) as never }))).toEqual(['tracks']);
    expect(paths(base({ tracks: [track({ date: '2026/10/01' })] as never }))).toEqual(['tracks.0.date']);
    expect(paths(base({ tracks: [track({ song: '' })] as never }))).toEqual(['tracks.0.song']);
    expect(paths(base({ tracks: [track({ vibe: 'x'.repeat(41) })] as never }))).toEqual(['tracks.0.vibe']);
    expect(paths(base({ tracks: [track({ next: 'x'.repeat(81) })] as never }))).toEqual(['tracks.0.next']);
    expect(paths(base({ tracks: [track({ date: '2026-10-05' }), track({ date: '2026-10-05' }), track({ date: '2026-10-01' })] as never }))).toEqual(['tracks.2.date']);
    expect(C.trackOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('感觉（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.vibes(it_.tracks)).toEqual(['脚步不自觉变快', '脚步不自觉变快']);
    expect(C.spanDays(it_.tracks)).toBe(40);
    expect(C.spanDays([track()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.trackLine(it_.tracks)).toBe('累计 2 条感觉，跨度 40 天，最近一首 2026-11-10');
    expect(C.trackLine([track({ song: '读书' })])).toBe('累计 1 条感觉，最近一首 2026-10-01');
  });
  it('摘要有首数、感觉条数和最近一首、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', theme: '通勤', energy: 'mid', category: 'pop', tracks: 3, vibes: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('pitch' in s).toBe(false);
    expect(C.playlistsLine(s)).toBe('通勤 · 地铁车厢 · 适中 · 3 首曲目');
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
  it('路由往返；社区 › 歌单分享', () => {
    expect(parseRoute('/playlists/')).toEqual({ name: 'playlists' });
    expect(parseRoute('/playlists/commute-corner-cafe/')).toEqual({ name: 'playlistsitem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'playlistsitem', slug: 'x' } as never)).toBe('/playlists/x/');
    expect(sectionOf('playlists' as never)?.id).toBe('community');
    expect(findEntry('community', 'playlists' as never)?.href).toBe('/playlists/');
  });
  it('详情：转义；曲目按首编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'playlistsitem', slug: 'test-x' } as never, site, { playlistsitem: base({ intro: '说明<i>x', pitch: '规则<b>', theme: '主题<u>', tracks: [track({ song: '城<s>' }), track({ date: '2026-10-09', next: '一句<q>话', vibe: '感觉<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('主题&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-playlistsitem="test-x"');
    expect((p.main.match(/class="pl-track"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-pl-want hidden');
    expect(p.main).toContain('热度：适中');
    expect(p.main).toContain('时刻：伏案');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带主题 / 场景 / 热度 / 首数 / 最近一首；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', energy: 'calm', category: 'light' }));
    const l = renderRoute({ name: 'playlists' } as never, site, { playlists: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('通勤 · 地铁车厢 · 适中 · 3 首曲目 · 流行 · 最近一首 2026-11-10');
    expect(l.main).toContain('舒缓 · 3 首曲目 · 轻音乐');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-playlists');
    expect(l.main).toContain('data-pl-chip="one"');
    expect(renderRoute({ name: 'playlists' } as never, site, { playlists: [] } as never).main).toContain('还没有歌单。');
    expect(renderRoute({ name: 'playlistsitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/playlists', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/playlists');
    const l = r.body as { mixes: { slug: string; tracks: number; vibes: number; last: string }[] };
    expect(l.mixes.map((x) => x.slug)).toEqual(['commute-mix', 'desk-mix', 'rainy-mix']);
    expect(l.mixes[0]).toMatchObject({ tracks: 3, vibes: 3, last: '2026-11-03' });
    expect(l.mixes[1]).toMatchObject({ tracks: 3, vibes: 3, last: '2026-11-09' });
    expect(l.mixes[2]).toMatchObject({ tracks: 2, vibes: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/playlists/draft-mix')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/playlists')).body as { mixes: { slug: string }[] };
    for (const s of list.mixes) expect(validateItem(((await b.handle('GET', `/api/playlists/${s.slug}`)).body as { mix: Item }).mix).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/playlists/commute-mix')).body as { mix: Item };
    expect(d.mix.fictional).toBe(true);
    expect(d.mix.tracks).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/playlists/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/playlists/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/playlists/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/playlists/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/playlists/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/playlists/test-x', base({ tracks: [track({ date: '2026-11-01' }), track()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/playlists', undefined, adm)).body as any).mixes.map((x: any) => x.slug)).toContain('draft-mix');
    expect((await b.handle('DELETE', '/api/admin/playlists/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/playlists/test-x', undefined, adm)).status).toBe(404);
  });
});
