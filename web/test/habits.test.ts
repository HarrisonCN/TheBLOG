/**
 * L74 / v1.74.0 习惯打卡：
 * - habits-core（web = worker 同一份）：字段表校验（虚构声明、开始日、补卡设置、参与者日期）、Asia/Shanghai 日界、连续天数、打卡与补卡规则、排行；
 * - 演示 mock 与 Worker 同形状：GET /api/habits、/api/habits/:slug、站长 PUT / DELETE /api/admin/habits/:slug；
 * - 新路由 /habits/（社区 › 习惯打卡）与 /habits/:slug/：列表卡片、详情（规则、排行、本机打卡区）、转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/habits-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/habits-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item => ({ ...structuredClone({
  "slug": "morning-walk",
  "title": "21 天晨走",
  "summary": "每天早上出门走 20 分钟，不看手机，21 天养成习惯。",
  "fictional": true,
  "date": "2026-11-14",
  "status": "published",
  "start": "2026-11-16",
  "days": 21,
  "rule": "每天早上出门走满 20 分钟，回来后在这里打卡。",
  "makeupLimit": 2,
  "makeupWindow": 2,
  "tips": [
    "前三天只求出门，不追求走多远。",
    "天气不好就在楼道或商场里走，同样算数。",
    "约一个邻居一起走，更容易坚持。"
  ],
  "members": [
    {
      "name": "阿禾",
      "dates": [
        "2026-11-16",
        "2026-11-17",
        "2026-11-18",
        "2026-11-19",
        "2026-11-20",
        "2026-11-23",
        "2026-11-24",
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06"
      ]
    },
    {
      "name": "小满",
      "dates": [
        "2026-11-16",
        "2026-11-17",
        "2026-11-19",
        "2026-11-20",
        "2026-11-21",
        "2026-11-22",
        "2026-11-23",
        "2026-11-24",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06"
      ]
    },
    {
      "name": "夏至",
      "dates": [
        "2026-11-16",
        "2026-11-17",
        "2026-11-18",
        "2026-11-19",
        "2026-11-20",
        "2026-11-21",
        "2026-11-22",
        "2026-11-23",
        "2026-11-24",
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29"
      ]
    },
    {
      "name": "木木",
      "dates": [
        "2026-11-24",
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06"
      ]
    }
  ]
}), slug: 'test-x', status: 'published', ...over }) as unknown as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);
const cfg = { start: '2026-11-16', days: 21, makeupLimit: 2, makeupWindow: 2 };
const rec = (days: string[], makeups: string[] = []) => ({ days, makeups });

describe('habits-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toEqual(['date']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
  });
  it('本栏目规则：开始日有效、天数 7–100、补卡设置前后一致、打卡日期在挑战期内且有效、昵称不重复', () => {
    expect(paths(base({ start: '2026-02-30' }))).toContain('start');
    expect(paths(base({ days: 6 }))).toEqual(['days']);
    expect(paths(base({ days: 101 }))).toEqual(['days']);
    expect(paths(base({ makeupLimit: 6 }))).toEqual(['makeupLimit']);
    expect(paths(base({ makeupLimit: 2, makeupWindow: 0 }))).toEqual(['makeupWindow']);
    expect(paths(base({ makeupLimit: 0, makeupWindow: 2 }))).toEqual(['makeupWindow']);
    expect(paths(base({ makeupLimit: 0, makeupWindow: 0 }))).toEqual([]);
    const m = base().members[0]!;
    expect(paths(base({ members: [m, { ...m }] }))).toEqual(['members.1.name']);
    expect(paths(base({ members: [{ ...m, dates: ['2026-11-15'] }] }))).toEqual(['members.0.dates.0']);
    expect(paths(base({ members: [{ ...m, dates: ['2026-12-07'] }] }))).toEqual(['members.0.dates.0']);
    expect(paths(base({ members: [{ ...m, dates: ['2026-11-3x'] }] }))).toEqual(['members.0.dates.0']);
    expect(paths(base({ members: [] }))).toEqual(['members']);
  });
  it('摘要与排序', () => {
    expect(summarize(base())).toMatchObject({ slug: 'test-x', title: base().title, start: '2026-11-16', days: 21, members: 4, makeupLimit: 2 });
    expect(sortItems([base({ slug: 'a', date: '2026-01-01' }), base({ slug: 'b', date: '2026-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('Asia/Shanghai 日界：UTC 16:00 就是北京时间的第二天', () => {
    expect(C.shDay(new Date(Date.UTC(2026, 10, 16, 15, 59, 59)))).toBe('2026-11-16');
    expect(C.shDay(new Date(Date.UTC(2026, 10, 16, 16, 0, 0)))).toBe('2026-11-17');
    expect(C.shDay(new Date(Date.UTC(2026, 11, 31, 16, 0, 0)))).toBe('2027-01-01');
    expect(C.addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(C.addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(C.offset('2026-11-16', '2026-12-07')).toBe(21);
    expect(C.validDay('2026-02-29')).toBe(false);
    expect(C.validDay('2028-02-29')).toBe(true);
  });
  it('连续天数：最长、当前（今天没打卡从昨天往回数）、断了归零', () => {
    expect(C.longest([])).toBe(0);
    expect(C.longest(['2026-11-16', '2026-11-17', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-17'])).toBe(3);
    expect(C.current(['2026-11-20', '2026-11-21', '2026-11-22'], '2026-11-22')).toBe(3);
    expect(C.current(['2026-11-20', '2026-11-21'], '2026-11-22')).toBe(2);
    expect(C.current(['2026-11-19', '2026-11-20'], '2026-11-22')).toBe(0);
    expect(C.current(['2026-11-20', 'bad', '2026-11-21'], '2026-11-21')).toBe(2);
  });
  it('挑战阶段与结束日', () => {
    expect(C.endDay(cfg)).toBe('2026-12-06');
    expect(C.stage(cfg, '2026-11-15')).toEqual({ s: 'before', n: 0 });
    expect(C.stage(cfg, '2026-11-16')).toEqual({ s: 'on', n: 1 });
    expect(C.stage(cfg, '2026-12-06')).toEqual({ s: 'on', n: 21 });
    expect(C.stage(cfg, '2026-12-07')).toEqual({ s: 'after', n: 21 });
  });
  it('打卡：只在挑战期内、同一天只算一次', () => {
    expect(C.checkIn(rec([]), cfg, '2026-11-15').error).toBe('挑战还没开始');
    expect(C.checkIn(rec([]), cfg, '2026-12-07').error).toBe('挑战已经结束');
    const a = C.checkIn(rec([]), cfg, '2026-11-17');
    expect(a.rec.days).toEqual(['2026-11-17']);
    expect(C.checkIn(a.rec, cfg, '2026-11-17').error).toBe('今天已经打过卡了');
  });
  it('补卡：次数、可补天数、挑战期、今天与未来、已打过卡', () => {
    const today = '2026-11-20';
    expect(C.makeupOptions(rec([]), cfg, today)).toEqual(['2026-11-19', '2026-11-18']);
    expect(C.makeupOptions(rec(['2026-11-19']), cfg, today)).toEqual(['2026-11-18']);
    expect(C.makeupOptions(rec([]), cfg, '2026-11-16')).toEqual([]);
    expect(C.makeupOptions(rec([]), cfg, '2026-11-17')).toEqual(['2026-11-16']);
    const a = C.makeUp(rec([]), cfg, today, '2026-11-19');
    expect(a.rec).toEqual(rec(['2026-11-19'], ['2026-11-19']));
    expect(C.makeupsLeft(a.rec, cfg)).toBe(1);
    const b = C.makeUp(a.rec, cfg, today, '2026-11-18');
    expect(C.makeupsLeft(b.rec, cfg)).toBe(0);
    expect(C.makeUp(b.rec, cfg, '2026-11-21', '2026-11-20').error).toMatch(/补卡次数已用完/);
    expect(C.makeUp(rec([]), cfg, today, '2026-11-17').error).toBe('只能补最近 2 天');
    expect(C.makeUp(rec([]), cfg, today, '2026-11-20').error).toMatch(/今天以前/);
    expect(C.makeUp(rec([]), cfg, today, '2026-11-21').error).toMatch(/今天以前/);
    expect(C.makeUp(rec([]), cfg, '2026-11-17', '2026-11-15').error).toBe('这一天不在挑战期内');
    expect(C.makeUp(rec(['2026-11-19']), cfg, today, '2026-11-19').error).toBe('这一天已经打过卡了');
    expect(C.makeUp(rec([]), { ...cfg, makeupLimit: 0, makeupWindow: 0 }, today, '2026-11-19').error).toBe('这个挑战不能补卡');
  });
  it('本机记录读出：丢掉坏格式、挑战期外、未来的日子；makeups 必须在 days 里', () => {
    const r = C.parseRec({ days: ['2026-11-17', '2026-11-17', 'x', 5, '2026-11-01', '2026-11-25', '2026-12-30'], makeups: ['2026-11-17', '2026-11-18', 'y'] }, cfg, '2026-11-24');
    expect(r).toEqual({ days: ['2026-11-17'], makeups: ['2026-11-17'] });
    expect(C.parseRec(null, cfg, '2026-11-24')).toEqual({ days: [], makeups: [] });
    expect(C.parseRec([], cfg, '2026-11-24')).toEqual({ days: [], makeups: [] });
    expect(C.HABIT_KEY('a')).toBe('ck:habits:a');
  });
  it('参与者排行：打卡多的在前，其次最长连续，再按昵称；完成率取整', () => {
    const s = C.standings([
      { name: 'b', dates: ['2026-11-16', '2026-11-17'] },
      { name: 'a', dates: ['2026-11-16', '2026-11-18'] },
      { name: 'c', dates: ['2026-11-16', '2026-11-17', '2026-11-18'] },
    ], 7);
    expect(s.map((x) => `${x.name}:${x.total}:${x.best}:${x.rate}`)).toEqual(['c:3:3:43', 'b:2:2:29', 'a:2:1:29']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 习惯打卡', () => {
    expect(parseRoute('/habits/')).toEqual({ name: 'habits' });
    expect(parseRoute('/habits/morning-walk/')).toEqual({ name: 'habit', slug: 'morning-walk' });
    expect(routePath({ name: 'habit', slug: 'x' } as never)).toBe('/habits/x/');
    expect(sectionOf('habits' as never)?.id).toBe('community');
    expect(findEntry('community', 'habits' as never)?.href).toBe('/habits/');
  });
  it('详情页：虚构声明、简介转义、规则、排行表、本机打卡区默认隐藏', () => {
    const p = renderRoute({ name: 'habit', slug: 'test-x' } as never, site, { habit: base({ summary: '<b>简介</b>' }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('&lt;b&gt;简介&lt;/b&gt;');
    expect(p.main).not.toContain('<b>简介</b>');
    expect(p.main).toContain('data-habit="test-x" data-hb-start="2026-11-16" data-hb-days="21" data-hb-limit="2" data-hb-window="2"');
    expect(p.main).toContain('可以补卡 2 次，每次只能补最近 2 天内漏掉的日子');
    expect((p.main.match(/<tr><th scope="row">/g) ?? []).length).toBe(4);
    expect(p.main).toMatch(/<tr><th scope="row">阿禾<\/th><td>19<\/td><td>14<\/td><td>90%<\/td><\/tr>/);
    expect(p.main).toContain('data-hb-me hidden');
  });
  it('列表页卡片；空列表与 404', () => {
    const l = renderRoute({ name: 'habits' } as never, site, { habits: [summarize(base())] } as never);
    expect(l.main).toContain('/habits/test-x/');
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(1);
    expect(l.main).toContain('2026-11-16 起 · 21 天 · 4 人参加 · 可补卡 2 次');
    expect(renderRoute({ name: 'habits' } as never, site, { habits: [] } as never).main).toContain('还没有挑战。');
    expect(renderRoute({ name: 'habit', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/habits', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 7, 12)) });
  it('示例：已发布按日期倒序、全部合法且虚构、草稿不公开', async () => {
    const b = api();
    const l = (await b.handle('GET', '/api/habits')).body as { habits: { slug: string }[] };
    expect(l.habits.map((x) => x.slug)).toEqual(['early-bed', 'morning-walk', 'read-20']);
    for (const s of l.habits) {
      const it = ((await b.handle('GET', `/api/habits/${s.slug}`)).body as { habit: Item }).habit;
      expect(validateItem(it).issues).toEqual([]);
      expect(it.fictional).toBe(true);
    }
    expect((await b.handle('GET', '/api/habits/water-8')).status).toBe(404);
  });
  it('站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    expect((await b.handle('PUT', '/api/admin/habits/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/habits/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/habits/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/habits/test-x', { ...base(), makeupLimit: 2, makeupWindow: 0 }, adm)).status).toBe(400);
    expect((await b.handle('DELETE', '/api/admin/habits/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/habits/test-x')).status).toBe(404);
  });
});
