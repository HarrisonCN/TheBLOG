/**
 * L80 / v1.80.0 社区导航（里程碑）：
 * - explore-core（web = worker 同一份）：字段表校验（虚构声明、3–8 站、每一站必须是站内已登记的栏目入口且不重复、用时 5–120 分钟）、
 *   1.67 起新增栏目的一览（版本连续：1.67–1.80 每个版本恰好一个，没有缺口和重复）、按兴趣排序、本机兴趣的读出；
 * - 每个新增栏目的入口路径都能解析成已注册的路由，并在 site-map 里有入口；
 * - 演示 mock 与 Worker 同形状：GET /api/explore、/api/explore/:slug、站长 PUT / DELETE /api/admin/explore/:slug；
 * - 新路由 /explore/（社区 › 社区导航）与 /explore/:slug/：路线卡片 + 新增栏目一览、详情（依次逛）、转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/explore-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/explore-core';
import { CONTENT_SECTIONS } from '@blog/core/content-sections';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item => ({ ...structuredClone({
  "slug": "first-week",
  "title": "新人第一周",
  "summary": "虚构示例：刚来的第一周，按这个顺序逛一圈。",
  "fictional": true,
  "date": "2026-12-07",
  "status": "published",
  "interest": "social",
  "minutes": 30,
  "stops": [
    {
      "id": "s1",
      "path": "/members/",
      "why": "先看看别人的主页，想想自己的怎么写。"
    },
    {
      "id": "s2",
      "path": "/guidelines/",
      "why": "读一遍社区守则，知道哪些事不用担心。"
    },
    {
      "id": "s3",
      "path": "/local/",
      "why": "找到离你最近的分版。"
    },
    {
      "id": "s4",
      "path": "/swap/",
      "why": "看看有没有能互相帮忙的小事。"
    }
  ]
}), slug: 'test-x', status: 'published', ...over }) as unknown as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('explore-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态、方向、用时', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toEqual(['date']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ interest: 'x' as never }))).toEqual(['interest']);
    expect(paths(base({ minutes: 4 }))).toEqual(['minutes']);
    expect(paths(base({ minutes: 121 }))).toEqual(['minutes']);
    expect(paths(base({ minutes: 10.5 }))).toEqual(['minutes']);
  });
  it('站点：3–8 站、编号唯一、栏目入口必须已登记且不重复、理由不超长', () => {
    const s = base().stops;
    expect(paths(base({ stops: s.slice(0, 2) }))).toEqual(['stops']);
    expect(paths(base({ stops: Array.from({ length: 9 }, (_, i) => ({ id: 's' + i, path: '/habits/', why: 'x' })) }))).toContain('stops');
    expect(paths(base({ stops: [s[0]!, s[1]!, { ...s[2]!, id: s[0]!.id }] }))).toEqual(['stops.2.id']);
    expect(paths(base({ stops: [s[0]!, s[1]!, { ...s[2]!, path: '/nope/' }] }))).toEqual(['stops.2.path']);
    expect(paths(base({ stops: [s[0]!, s[1]!, { ...s[2]!, path: s[0]!.path }] }))).toEqual(['stops.2.path']);
    expect(paths(base({ stops: [s[0]!, s[1]!, { ...s[2]!, why: 'x'.repeat(81) }] }))).toEqual(['stops.2.why']);
  });
  it('1.67 起新增的栏目：版本连续、每个版本恰好一个、都带字段表', () => {
    const list = C.newSections();
    // 1.82：1.81（粒子成员卡片）改进的是成员主页，没有新增栏目——登记在 NO_SECTION_RELEASES，不算缺口；别的缺口照样报
    expect(list.map((s) => s.since)).toEqual([...Array.from({ length: 14 }, (_, i) => `1.${67 + i}`), '1.82', '1.83', '1.84', '1.85', '1.86', '1.87', '1.88', '1.89', '1.90', '1.96', '1.97', '1.98', '1.99', '1.100', '1.101', '1.102', '1.103', '1.104', '1.105', '1.106', '1.107', '1.108', '1.109', '1.114', '1.115', '1.116', '1.117', '1.118', '1.119']);
    expect(Object.keys(C.NO_SECTION_RELEASES)).toEqual(['1.81', '1.91', '1.92', '1.93', '1.94', '1.95', '1.110', '1.111', '1.112', '1.113']); // 1.114 起：1.111 号没有发布，登记为不算缺口； 1.113 作品展示（开源项目页）；1.112 自动开发日志草稿（不新增内容栏目）；1.110 为你推荐（/for-you/ 个性化推荐页，不新增内容栏目）； 1.91 节日边框与勋章、1.92 Claude 连接器、1.93 Motionary 18 全站动效、1.94 内置节日日历、1.95 账号安全修补也没有新增栏目
    expect(C.versionGaps(list, Object.keys(C.NO_SECTION_RELEASES))).toEqual({ missing: [], duplicated: [] });
    expect(C.versionGaps(list)).toEqual({ missing: ['1.81', '1.91', '1.92', '1.93', '1.94', '1.95', '1.110', '1.111', '1.112', '1.113'], duplicated: [] });
    for (const v of Object.keys(C.NO_SECTION_RELEASES)) expect(list.some((s) => s.since === v), v).toBe(false);
    expect(list[0]).toMatchObject({ key: 'profiles', path: '/members/', since: '1.67' });
    expect(list.at(-1)).toMatchObject({ key: 'papers', path: '/papers/', since: '1.119' });
    for (const s of list) expect(CONTENT_SECTIONS.find((c) => c.key === s.key)?.schema, s.key).toBe(true);
  });
  it('版本缺口与重复都能被发现', () => {
    expect(C.versionGaps([{ since: '1.67' }, { since: '1.69' }, { since: '1.69' }, { since: '1.72' }])).toEqual({ missing: ['1.68', '1.70', '1.71'], duplicated: ['1.69'] });
    expect(C.versionGaps([])).toEqual({ missing: [], duplicated: [] });
    expect(C.newSections('1.79').map((s) => s.since)).toEqual(['1.79', '1.80', '1.82', '1.83', '1.84', '1.85', '1.86', '1.87', '1.88', '1.89', '1.90', '1.96', '1.97', '1.98', '1.99', '1.100', '1.101', '1.102', '1.103', '1.104', '1.105', '1.106', '1.107', '1.108', '1.109', '1.114', '1.115', '1.116', '1.117', '1.118', '1.119']);
    expect(C.versionGaps([{ since: '1.80' }, { since: '1.82' }, { since: '1.84' }], ['1.81'])).toEqual({ missing: ['1.83'], duplicated: [] });
  });
  it('每个新增栏目的入口路径都是已注册的路由，并在 site-map 里有入口', () => {
    for (const s of C.newSections()) {
      const r = parseRoute(s.path);
      expect(r.name, s.path).not.toBe('notfound');
      const sec = sectionOf(r.name as never);
      expect(sec, s.path).toBeTruthy();
      expect(findEntry(sec!.id, r.name as never)?.href, s.path).toBe(s.path);
      expect(C.SECTION_PATHS).toContain(s.path);
      expect(C.labelOf(s.path)).toBe(s.label);
    }
    expect(C.labelOf('/nope/')).toBe('/nope/');
  });
  it('本机兴趣：只留合法方向并去重；再点一次取消；按兴趣排序（选中的在前、其余保持原顺序）', () => {
    expect(C.parseInterests(['life', 'life', 'x', 5, 'write'])).toEqual(['life', 'write']);
    expect(C.parseInterests('nope')).toEqual([]);
    expect(C.parseInterests(null)).toEqual([]);
    expect(C.toggleInterest(['life'], 'write')).toEqual(['life', 'write']);
    expect(C.toggleInterest(['life', 'write'], 'life')).toEqual(['write']);
    const l = [{ n: 'a', interest: 'social' }, { n: 'b', interest: 'life' }, { n: 'c', interest: 'write' }, { n: 'd', interest: 'life' }] as { n: string; interest: C.Interest }[];
    expect(C.rankRoutes(l, []).map((x) => x.n)).toEqual(['a', 'b', 'c', 'd']);
    expect(C.rankRoutes(l, ['life']).map((x) => x.n)).toEqual(['b', 'd', 'a', 'c']);
    expect(C.rankRoutes(l, ['write', 'life']).map((x) => x.n)).toEqual(['b', 'c', 'd', 'a']);
    expect(C.INTEREST_KEY).toBe('ck:explore:interests');
  });
  it('摘要与排序', () => {
    expect(summarize(base())).toMatchObject({ slug: 'test-x', interest: 'social', minutes: 30, stops: 4, first: '成员主页与成就' });
    expect(sortItems([base({ slug: 'a', date: '2026-01-01' }), base({ slug: 'b', date: '2026-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 社区导航', () => {
    expect(parseRoute('/explore/')).toEqual({ name: 'explore' });
    expect(parseRoute('/explore/first-week/')).toEqual({ name: 'exploreroute', slug: 'first-week' });
    expect(routePath({ name: 'exploreroute', slug: 'x' } as never)).toBe('/explore/x/');
    expect(sectionOf('explore' as never)?.id).toBe('community');
    expect(findEntry('community', 'explore' as never)?.href).toBe('/explore/');
  });
  it('详情页：虚构声明、转义、每一站是真实栏目的链接、顺序不变', () => {
    const it = base({ summary: '<b>简介</b>' });
    it.stops[0]!.why = '<i>理由</i>';
    const p = renderRoute({ name: 'exploreroute', slug: 'test-x' } as never, site, { exploreroute: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('&lt;b&gt;简介&lt;/b&gt;');
    expect(p.main).not.toContain('<b>简介</b>');
    expect(p.main).toContain('&lt;i&gt;理由&lt;/i&gt;');
    expect(p.main).toContain('data-exploreroute="test-x"');
    expect([...p.main.matchAll(/data-stop="(\w+)"/g)].map((m) => m[1])).toEqual(['s1', 's2', 's3', 's4']);
    expect(p.main).toContain('/members/');
    expect(p.main).toContain('成员主页与成就');
    expect(p.main).toContain('/swap/');
  });
  it('列表页：路线卡片带方向；新增栏目一览 43 项、版本从 1.67 到 1.119（1.81 没有新增栏目，页面写明）；交互区默认隐藏；空列表与 404', () => {
    const l = renderRoute({ name: 'explore' } as never, site, { explore: [summarize(base()), summarize(base({ slug: 'u', interest: 'life' }))] } as never);
    expect(l.main).toContain('/explore/test-x/');
    expect(l.main).toContain('data-interest="social"');
    expect(l.main).toContain('data-interest="life"');
    expect(l.main).toContain('认识人 · 约 30 分钟 · 4 站 · 从「成员主页与成就」开始');
    expect((l.main.match(/data-since="/g) ?? []).length).toBe(43);
    expect(l.main.indexOf('data-since="1.67"')).toBeLessThan(l.main.indexOf('data-since="1.119"'));
    expect(l.main).toContain('1.81 粒子成员卡片');
    expect(l.main).not.toContain('每个版本新增一个栏目，从');
    expect(l.main).toContain('data-ex-chips hidden');
    expect(l.main).toContain('data-explore');
    expect(renderRoute({ name: 'explore' } as never, site, { explore: [] } as never).main).toContain('还没有路线。');
    expect(renderRoute({ name: 'exploreroute', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/explore', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 7, 12)) });
  it('示例：已发布按日期倒序、全部合法且虚构、草稿不公开', async () => {
    const b = api();
    const l = (await b.handle('GET', '/api/explore')).body as { routes: { slug: string }[] };
    expect(l.routes.map((x) => x.slug)).toEqual(['first-week', 'daily-rituals', 'write-to-future', 'build-knowledge']);
    for (const s of l.routes) {
      const it = ((await b.handle('GET', `/api/explore/${s.slug}`)).body as { route: Item }).route;
      expect(validateItem(it).issues).toEqual([]);
      expect(it.fictional).toBe(true);
    }
    expect((await b.handle('GET', '/api/explore/draft-route')).status).toBe(404);
  });
  it('站长 PUT / DELETE；非站长 401；校验失败 400（栏目入口未登记）', async () => {
    const b = api();
    expect((await b.handle('PUT', '/api/admin/explore/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/explore/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/explore/test-x')).status).toBe(200);
    const s = base().stops;
    expect((await b.handle('PUT', '/api/admin/explore/test-x', base({ stops: [s[0]!, s[1]!, { ...s[2]!, path: '/nope/' }] }), adm)).status).toBe(400);
    expect((await b.handle('DELETE', '/api/admin/explore/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/explore/test-x')).status).toBe(404);
  });
});
