/**
 * L84 / v1.84.0 游戏组队：
 * - squads-core（web = worker 同一份）：字段表校验（虚构声明、平台 / 段位 / 时区在枚举内、人数 2–10、已有人数不超过队伍人数、开始时间是真实存在的钟点）；
 *   时区换算（北京 / 纽约 / 悉尼 / 夏令时）、状态（招募中 / 已满员 / 开始时间一到自动关闭）、还有多久开始；
 * - 演示 mock 与 Worker 同形状：GET /api/squads（只有已发布）、/api/squads/:slug、站长 PUT / DELETE；
 * - 新路由 /squads/（社区 › 游戏组队）与 /squads/:slug/：转义、时间按帖子写的时区显示、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/squads-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/squads-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '星落战场：周末双排',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    game: '星落战场',
    platform: 'pc',
    rank: 'mid',
    slots: 4,
    joined: 2,
    tz: 'Asia/Shanghai',
    startsAt: '2026-12-19T21:00',
    intro: '想找会报点的队友。',
    rules: '不甩锅；准时收工',
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);
const utc = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);

describe('squads-core', () => {
  it('合法条目通过；队伍约定可以没有', () => {
    expect(validateItem(base()).issues).toEqual([]);
    const { rules: _r, ...none } = base();
    expect(validateItem(none).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、平台、段位、时区、人数、已有人数、时间格式、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ game: '' }))).toEqual(['game']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ platform: 'vr' as never }))).toEqual(['platform']);
    expect(paths(base({ rank: 'god' as never }))).toEqual(['rank']);
    expect(paths(base({ tz: 'Mars/Base' as never }))).toEqual(['tz']);
    expect(paths(base({ slots: 1 }))).toEqual(['slots']);
    expect(paths(base({ slots: 11 }))).toEqual(['slots']);
    expect(paths(base({ joined: 0 }))).toEqual(['joined']);
    expect(paths(base({ startsAt: '2026-12-19 21:00' }))).toEqual(['startsAt']);
    expect(paths(base({ intro: '' }))).toEqual(['intro']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ rules: 'x'.repeat(301) }))).toEqual(['rules']);
  });
  it('已有人数不能超过队伍人数；开始时间必须是真实存在的钟点（2 月 30 日、25 点都不行）', () => {
    expect(paths(base({ slots: 3, joined: 4 }))).toEqual(['joined']);
    expect(paths(base({ slots: 3, joined: 3 }))).toEqual([]);
    expect(paths(base({ startsAt: '2026-02-30T20:00' }))).toEqual(['startsAt']);
    expect(paths(base({ startsAt: '2026-12-19T25:00' }))).toEqual(['startsAt']);
  });
  it('时区换算：北京 / 东京 / 纽约冬令时 / 悉尼夏令时 / 伦敦夏令时', () => {
    expect(C.toInstant('2026-12-19T21:00', 'Asia/Shanghai')).toBe(utc(2026, 12, 19, 13));
    expect(C.toInstant('2026-12-19T21:00', 'Asia/Tokyo')).toBe(utc(2026, 12, 19, 12));
    expect(C.toInstant('2026-12-19T21:00', 'America/New_York')).toBe(utc(2026, 12, 20, 2));
    expect(C.toInstant('2026-12-19T21:00', 'Australia/Sydney')).toBe(utc(2026, 12, 19, 10));
    expect(C.toInstant('2026-07-01T20:00', 'Europe/London')).toBe(utc(2026, 7, 1, 19));
    expect(C.toInstant('2026-07-01T20:00', 'Europe/Amsterdam')).toBe(utc(2026, 7, 1, 18));
    expect(C.toInstant('bad', 'Asia/Shanghai')).toBeNull();
    expect(C.toInstant('2026-12-19T21:00', 'Mars/Base')).toBeNull();
  });
  it('换成任何时区的写法：同一个时刻在北京和阿姆斯特丹', () => {
    const ms = C.toInstant('2026-12-19T21:00', 'Asia/Shanghai')!;
    expect(C.formatIn(ms, 'Asia/Shanghai')).toBe('12月19日 21:00');
    expect(C.formatIn(ms, 'Europe/Amsterdam')).toBe('12月19日 14:00');
    expect(C.formatIn(ms, 'America/Los_Angeles')).toBe('12月19日 05:00');
    expect(C.startLine(base())).toBe('12月19日 21:00（北京时间）');
    expect(C.localLine(base(), 'Europe/Amsterdam')).toBe('12月19日 14:00（Europe/Amsterdam）');
    expect(C.startLine(base({ startsAt: 'bad' }))).toBe('');
  });
  it('状态：招募中 → 满员 → 开始时间一到自动关闭（那一刻起就是已结束）', () => {
    const it = base();
    const t = utc(2026, 12, 19, 13);
    expect(C.stateOf(it, t - 1)).toBe('open');
    expect(C.stateOf(it, t)).toBe('closed');
    expect(C.stateOf(it, t + 86400000)).toBe('closed');
    expect(C.stateOf(base({ slots: 4, joined: 4 }), t - 1)).toBe('full');
    expect(C.stateOf(base({ slots: 4, joined: 4 }), t)).toBe('closed');
    expect(C.stateOf(base({ startsAt: 'bad' }), 0)).toBe('closed');
    expect(C.seatsLeft(it)).toBe(2);
    expect(C.seatsLeft(base({ slots: 2, joined: 2 }))).toBe(0);
    expect(C.stateLabel(it, t - 1)).toBe('招募中 · 还差 2 人');
    expect(C.stateLabel(base({ joined: 4 }), t - 1)).toBe('已满员');
    expect(C.stateLabel(it, t)).toBe('已结束');
    expect(C.STATE_LABEL.open).toBe('招募中');
  });
  it('还有多久开始：天 + 小时、小时 + 分钟、分钟；已开始给空串', () => {
    const t = utc(2026, 12, 19, 13);
    expect(C.untilLabel(base(), t - (3 * 1440 + 2 * 60) * 60000)).toBe('3 天 2 小时');
    expect(C.untilLabel(base(), t - 2 * 86400000)).toBe('2 天');
    expect(C.untilLabel(base(), t - (90 * 60000))).toBe('1 小时 30 分钟');
    expect(C.untilLabel(base(), t - 45 * 60000)).toBe('45 分钟');
    expect(C.untilLabel(base(), t - 1000)).toBe('1 分钟');
    expect(C.untilLabel(base(), t)).toBe('');
  });
  it('游戏名统计、摘要不含队伍说明、公开与排序', () => {
    expect(C.allGames([{ game: 'a' }, { game: 'b' }, { game: 'b' }])).toEqual(['b', 'a']);
    const s = summarize(base());
    expect(s).toMatchObject({ game: '星落战场', slots: 4, joined: 2, tz: 'Asia/Shanghai', startsAt: '2026-12-19T21:00' });
    expect('intro' in s).toBe(false);
    expect('rules' in s).toBe(false);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 游戏组队', () => {
    expect(parseRoute('/squads/')).toEqual({ name: 'squads' });
    expect(parseRoute('/squads/starfall-duo-night/')).toEqual({ name: 'squaditem', slug: 'starfall-duo-night' });
    expect(routePath({ name: 'squaditem', slug: 'x' } as never)).toBe('/squads/x/');
    expect(sectionOf('squads' as never)?.id).toBe('community');
    expect(findEntry('community', 'squads' as never)?.href).toBe('/squads/');
  });
  it('详情页：队伍说明与约定逐条列出；开始时间按帖子写的时区；状态与本地时间容器默认空 / 隐藏；转义', () => {
    const it = base({ intro: '说明<b>x</b>', rules: '不甩锅；准时收工<i>' });
    const p = renderRoute({ name: 'squaditem', slug: 'test-x' } as never, site, { squaditem: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;b&gt;x&lt;/b&gt;');
    expect(p.main).not.toContain('<b>x</b>');
    expect(p.main).toContain('<li>不甩锅</li>');
    expect(p.main).toContain('<li>准时收工&lt;i&gt;</li>');
    expect(p.main).toContain('12月19日 21:00（北京时间）');
    expect(p.main).toContain('data-sq-at="2026-12-19T13:00:00.000Z"');
    expect(p.main).toContain('data-squaditem="test-x"');
    expect(p.main).toContain('data-sq-local hidden');
    expect(p.main).toContain('data-sq-like');
    expect(p.main).toContain('不收集任何联系方式');
  });
  it('详情页没有约定时不出现约定一节', () => {
    const { rules: _r, ...it } = base();
    const p = renderRoute({ name: 'squaditem', slug: 'test-x' } as never, site, { squaditem: it } as never);
    expect(p.main).not.toContain('队伍约定');
  });
  it('列表页：卡片带游戏 / 平台 / 段位 / 人数 / 开始时间；状态容器默认空；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', platform: 'mobile', rank: 'new', tz: 'America/New_York' }));
    const l = renderRoute({ name: 'squads' } as never, site, { squads: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('星落战场 · 电脑 · 中段 · 2 / 4 人 · 12月19日 21:00（北京时间）');
    expect(l.main).toContain('星落战场 · 手机 · 新手 · 2 / 4 人 · 12月19日 21:00（纽约时间）');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-squads');
    expect(l.main).toContain('data-sq-filter hidden');
    expect(l.main).not.toContain('说明');
    expect(renderRoute({ name: 'squads' } as never, site, { squads: [] } as never).main).toContain('还没有组队帖。');
    expect(renderRoute({ name: 'squaditem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/squads', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按发帖日期倒序；摘要没有说明和约定；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/squads');
    const l = r.body as { squads: { slug: string }[] };
    expect(l.squads.map((x) => x.slug)).toEqual(['starfall-duo-night', 'harbor-raid-squad', 'pocket-garden-co-op', 'orbit-rally-weekend', 'cloud-kitchen-party']);
    expect(JSON.stringify(r.body)).not.toContain('不互相指责');
    expect((await b.handle('GET', '/api/squads/draft-squad')).status).toBe(404);
  });
  it('详情含队伍约定；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const d = (await b.handle('GET', '/api/squads/starfall-duo-night')).body as { squad: Item };
    expect(d.squad.fictional).toBe(true);
    expect(d.squad.rules).toContain('不互相指责');
    expect((await b.handle('PUT', '/api/admin/squads/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/squads/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/squads/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/squads/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/squads/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/squads/test-x', base({ slots: 2, joined: 3 }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/squads', undefined, adm)).body as any).squads.map((x: any) => x.slug)).toContain('draft-squad');
    expect((await b.handle('DELETE', '/api/admin/squads/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/squads/test-x', undefined, adm)).status).toBe(404);
  });
});
