/**
 * L76 / v1.76.0 同城与校园：
 * - local-core（web = worker 同一份）：字段表校验（虚构声明、地名必须带「虚构」、帖子与推荐编号唯一）、按标签筛选、推荐榜排序（基础票数 + 本机一票）、本机记录读出；
 * - 演示 mock 与 Worker 同形状：GET /api/local、/api/local/:slug、站长 PUT / DELETE /api/admin/local/:slug；
 * - 新路由 /local/（社区 › 同城与校园）与 /local/:slug/：按城市 / 校园分组的列表、详情（推荐榜、本地帖）、转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/local-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/local-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item => ({ ...structuredClone({
  "slug": "qinghe-city",
  "title": "青禾市",
  "summary": "虚构的江边小城：通勤、早餐和周末去哪儿。",
  "fictional": true,
  "date": "2026-11-22",
  "status": "published",
  "kind": "city",
  "place": "青禾市（虚构）",
  "posts": [
    {
      "id": "p1",
      "author": "阿禾",
      "day": "2026-12-03",
      "tag": "ask",
      "text": "有人知道江边步道晚上几点关灯吗？想晚饭后散步。"
    },
    {
      "id": "p2",
      "author": "小满",
      "day": "2026-12-01",
      "tag": "share",
      "text": "新开的早餐摊在渡口旁边，豆浆很稠，七点前去不用排队。"
    },
    {
      "id": "p3",
      "author": "夏至",
      "day": "2026-11-29",
      "tag": "event",
      "text": "周六下午两点江边落叶清扫，带手套就行，结束后一起喝茶。"
    },
    {
      "id": "p4",
      "author": "木木",
      "day": "2026-11-25",
      "tag": "trade",
      "text": "出一台九成新的小电风扇，换一本旧书就行。"
    }
  ],
  "recs": [
    {
      "id": "r1",
      "name": "渡口豆浆铺",
      "cat": "eat",
      "note": "豆浆现磨，早上七点前不用排队。",
      "votes": 86
    },
    {
      "id": "r2",
      "name": "江边步道",
      "cat": "walk",
      "note": "全程平整，晚上有灯，适合饭后走一圈。",
      "votes": 132
    },
    {
      "id": "r3",
      "name": "老街修鞋摊",
      "cat": "service",
      "note": "手艺好，补一只鞋跟只要几分钟。",
      "votes": 41
    },
    {
      "id": "r4",
      "name": "河湾图书角",
      "cat": "study",
      "note": "安静，有插座，周末下午人少。",
      "votes": 58
    }
  ]
}), slug: 'test-x', status: 'published', ...over }) as unknown as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('local-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态、类型', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toEqual(['date']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ kind: 'town' as never }))).toEqual(['kind']);
  });
  it('地名必须带「虚构」二字（示例地点全部是编的）', () => {
    expect(paths(base({ place: '青禾市' }))).toEqual(['place']);
    expect(paths(base({ place: '青禾市（虚构）' }))).toEqual([]);
    expect(C.isFictionalPlace('明德大学（虚构）')).toBe(true);
    expect(C.isFictionalPlace('北京')).toBe(false);
  });
  it('帖子与推荐：编号唯一、1–12 条、标签与类别在枚举内、日期有效、票数是整数', () => {
    const p = base().posts[0]!;
    const r = base().recs[0]!;
    expect(paths(base({ posts: [p, p] }))).toEqual(['posts.1.id']);
    expect(paths(base({ recs: [r, r] }))).toEqual(['recs.1.id']);
    expect(paths(base({ posts: [] }))).toEqual(['posts']);
    expect(paths(base({ recs: [] }))).toEqual(['recs']);
    expect(paths(base({ posts: [{ ...p, tag: 'x' as never }] }))).toEqual(['posts.0.tag']);
    expect(paths(base({ posts: [{ ...p, day: '12-03' }] }))).toEqual(['posts.0.day']);
    expect(paths(base({ recs: [{ ...r, cat: 'x' as never }] }))).toEqual(['recs.0.cat']);
    expect(paths(base({ recs: [{ ...r, votes: -1 }] }))).toEqual(['recs.0.votes']);
    expect(paths(base({ recs: [{ ...r, votes: 1.5 }] }))).toEqual(['recs.0.votes']);
  });
  it('本地帖筛选：按标签、最新在前、同一天按编号', () => {
    const posts = [
      { id: 'b', author: '甲', day: '2026-12-01', tag: 'ask', text: 'x' },
      { id: 'a', author: '甲', day: '2026-12-01', tag: 'share', text: 'x' },
      { id: 'c', author: '甲', day: '2026-12-03', tag: 'ask', text: 'x' },
    ] as C.Post[];
    expect(C.filterPosts(posts, '').map((p) => p.id)).toEqual(['c', 'a', 'b']);
    expect(C.filterPosts(posts, 'ask').map((p) => p.id)).toEqual(['c', 'b']);
    expect(C.filterPosts(posts, 'event')).toEqual([]);
  });
  it('推荐榜：总票数 = 基础票数 + 本机一票；票数多的在前，同票按名称；可按类别筛选', () => {
    const recs = [
      { id: 'a', name: '乙店', cat: 'eat', note: '', votes: 10 },
      { id: 'b', name: '甲店', cat: 'eat', note: '', votes: 10 },
      { id: 'c', name: '步道', cat: 'walk', note: '', votes: 5 },
    ] as C.Rec[];
    expect(C.rankRecs(recs, '', new Set()).map((r) => r.id)).toEqual(['a', 'b', 'c']); // 同票按名称的字符编码排（乙 U+4E59 在甲 U+7532 前）
    const m = C.rankRecs(recs, '', new Set(['a', 'c']));
    expect(m.map((r) => `${r.id}:${r.total}:${r.mine}`)).toEqual(['a:11:true', 'b:10:false', 'c:6:true']);
    expect(C.rankRecs(recs, 'walk', new Set()).map((r) => r.id)).toEqual(['c']);
  });
  it('本机记录：投票读出去重并丢掉未知编号；再点一次取消；我的分版只认存在的地址', () => {
    expect(C.parseVotes(['a', 'a', 'zzz', 5, 'b'], ['a', 'b'])).toEqual(['a', 'b']);
    expect(C.parseVotes('nope', ['a'])).toEqual([]);
    expect(C.parseVotes(null, ['a'])).toEqual([]);
    expect(C.toggleVote(['a'], 'b')).toEqual(['a', 'b']);
    expect(C.toggleVote(['a', 'b'], 'a')).toEqual(['b']);
    expect(C.parseHome('x', ['x', 'y'])).toBe('x');
    expect(C.parseHome('z', ['x', 'y'])).toBe('');
    expect(C.parseHome(5, ['x'])).toBe('');
    expect(C.VOTE_KEY('a')).toBe('ck:local:votes:a');
    expect(C.HOME_KEY).toBe('ck:local:home');
  });
  it('摘要与排序', () => {
    expect(summarize(base())).toMatchObject({ slug: 'test-x', kind: 'city', place: '青禾市（虚构）', posts: 4, recs: 4, latest: '2026-12-03' });
    expect(sortItems([base({ slug: 'a', date: '2026-01-01' }), base({ slug: 'b', date: '2026-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 同城与校园', () => {
    expect(parseRoute('/local/')).toEqual({ name: 'local' });
    expect(parseRoute('/local/qinghe-city/')).toEqual({ name: 'localboard', slug: 'qinghe-city' });
    expect(routePath({ name: 'localboard', slug: 'x' } as never)).toBe('/local/x/');
    expect(sectionOf('local' as never)?.id).toBe('community');
    expect(findEntry('community', 'local' as never)?.href).toBe('/local/');
  });
  it('详情页：虚构声明、转义、推荐榜按票数、本地帖最新在前、交互区默认隐藏', () => {
    const it = base({ summary: '<b>简介</b>' });
    it.posts[0]!.text = '<i>帖子</i>';
    it.recs[0]!.name = '<u>店</u>';
    const p = renderRoute({ name: 'localboard', slug: 'test-x' } as never, site, { localboard: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('&lt;b&gt;简介&lt;/b&gt;');
    expect(p.main).not.toContain('<b>简介</b>');
    expect(p.main).toContain('&lt;i&gt;帖子&lt;/i&gt;');
    expect(p.main).toContain('&lt;u&gt;店&lt;/u&gt;');
    expect(p.main).not.toContain('<u>店</u>');
    expect(p.main).toContain('data-localboard="test-x"');
    const order = [...p.main.matchAll(/data-rec="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['r2', 'r1', 'r4', 'r3']);
    const postOrder = [...p.main.matchAll(/data-post="(\w+)"/g)].map((m) => m[1]);
    expect(postOrder).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(p.main).toContain('data-lc-home hidden');
    expect(p.main).toContain('data-lc-cats hidden');
    expect(p.main).toContain('data-lc-tags hidden');
  });
  it('列表页：按城市 / 校园分组；空列表与 404', () => {
    const l = renderRoute({ name: 'local' } as never, site, { local: [summarize(base()), summarize(base({ slug: 'u', kind: 'campus', place: '明德大学（虚构）' }))] } as never);
    expect(l.main).toContain('/local/test-x/');
    expect(l.main).toContain('/local/u/');
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main.indexOf('>城市<')).toBeLessThan(l.main.indexOf('>校园<'));
    expect(l.main).toContain('城市 · 青禾市（虚构） · 4 条本地帖 · 4 个推荐 · 2026-12-03 最近更新');
    expect(l.main).toContain('data-lc-mine hidden');
    expect(l.main).toContain('data-localboards');
    const one = renderRoute({ name: 'local' } as never, site, { local: [summarize(base())] } as never);
    expect(one.main).not.toContain('>校园<');
    expect(renderRoute({ name: 'local' } as never, site, { local: [] } as never).main).toContain('还没有分版。');
    expect(renderRoute({ name: 'localboard', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/local', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 7, 12)) });
  it('示例：已发布按日期倒序、全部合法且虚构（地名带「虚构」）、草稿不公开', async () => {
    const b = api();
    const l = (await b.handle('GET', '/api/local')).body as { boards: { slug: string }[] };
    expect(l.boards.map((x) => x.slug)).toEqual(['qinghe-city', 'mingde-campus', 'lakeside-city']);
    for (const s of l.boards) {
      const it = ((await b.handle('GET', `/api/local/${s.slug}`)).body as { board: Item }).board;
      expect(validateItem(it).issues).toEqual([]);
      expect(it.fictional).toBe(true);
      expect(C.isFictionalPlace(it.place)).toBe(true);
    }
    expect((await b.handle('GET', '/api/local/draft-board')).status).toBe(404);
  });
  it('站长 PUT / DELETE；非站长 401；校验失败 400（地名没有「虚构」）', async () => {
    const b = api();
    expect((await b.handle('PUT', '/api/admin/local/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/local/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/local/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/local/test-x', base({ place: '真实城市' }), adm)).status).toBe(400);
    expect((await b.handle('DELETE', '/api/admin/local/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/local/test-x')).status).toBe(404);
  });
});
