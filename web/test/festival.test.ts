/** L91 节日卡片边框与节日勋章：农历换算、节日判断、勋章渲染、演示 mock 发勋章；L93 美国节日、节气、选举见证者、内置日历。 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { activeOn, badgeFestivalNow, badgeFestivalsNow, badgeName, BUILTIN_FESTIVALS, DEFAULT_FESTIVALS, effectiveFestivals, electionDay, festivalStart, frameOf, lunarToSolar, occurrencesAround, validFestivalDate, withOccurrences } from '@blog/core/festival-core';
import { festivalBanner, festivalTile } from '../src/render';
import { activeFestival, festivalFrame, type Festival } from '../src/demo/community-types';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_OTP } from '../src/demo/seed';

const EMPTY_MSG = '<span></span></span>'; // festivalText 的祝福语为空

describe('农历换算（对照香港天文台历表）', () => {
  it('春节 / 中秋 / 端午 / 七夕', () => {
    const cny: Record<number, string> = { 2024: '2024-02-10', 2025: '2025-01-29', 2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2030: '2030-02-03', 2033: '2033-01-31' };
    for (const [y, d] of Object.entries(cny)) expect(lunarToSolar(Number(y), 1, 1)).toBe(d);
    expect(festivalStart('L08-15', 2026)).toBe('2026-09-25');
    expect(festivalStart('L08-15', 2027)).toBe('2027-09-15');
    expect(festivalStart('L05-05', 2027)).toBe('2027-06-09');
    expect(festivalStart('L07-07', 2026)).toBe('2026-08-19');
    expect(festivalStart('L01-15', 2027)).toBe('2027-02-20');
    // 除夕 = 腊月最后一天（小月自动取廿九）
    expect(festivalStart('L12-30', 2026)).toBe('2027-02-05');
    expect(festivalStart('L12-30', 2025)).toBe('2026-02-16');
  });
  it('日期校验与 2 月 29 日', () => {
    for (const ok of ['12-24', '2027-02-06', 'L08-15', 'L12-30', '02-29']) expect(validFestivalDate(ok)).toBe(true);
    for (const bad of ['13-01', '02-30', 'L13-01', 'L08-31', 'L00-01', '2026/10/01', '13-45x']) expect(validFestivalDate(bad)).toBe(false);
    expect(festivalStart('02-29', 2027)).toBe('2027-02-28');
    expect(festivalStart('02-29', 2028)).toBe('2028-02-29');
    expect(occurrencesAround('2027-02-06', 2026)).toEqual(['2027-02-06']);
  });
});

describe('今天在过哪个节日', () => {
  it('内置日历：平安夜、圣诞 2 天、春节从除夕起 8 天、中秋 3 天', () => {
    const on = (d: string) => activeOn(DEFAULT_FESTIVALS, d)?.festival.id ?? null;
    expect(on('2026-12-17')).toBeNull();
    expect(on('2026-12-24')).toBe('christmas-eve');
    expect(on('2026-12-25')).toBe('christmas');
    expect(on('2026-12-26')).toBe('christmas');
    expect(on('2026-12-27')).toBeNull();
    expect(on('2027-02-05')).toBe('spring');
    expect(on('2027-02-12')).toBe('spring');
    expect(on('2027-02-14')).toBe('valentine');
    expect(on('2027-02-20')).toBe('lantern');
    expect(on('2027-09-17')).toBe('mid-autumn');
    expect(on('2027-01-01')).toBe('new-year');
  });
  it('前端用服务端换算好的 occurrences 判断（农历节日不用带历表）', () => {
    const list = withOccurrences(DEFAULT_FESTIVALS, '2027-03-01') as Festival[];
    expect(activeFestival(list, new Date(2027, 8, 15, 12))?.id).toBe('mid-autumn');
    expect(activeFestival(list, new Date(2027, 8, 18, 12))).toBeNull();
    // 没有 occurrences 的旧数据照旧按 MM-DD 判断；L 日期没有 occurrences 时不误判
    expect(activeFestival([{ id: 'x', name: 'x', date: '12-24', days: 3, theme: 'xmas', message: '' }], new Date(2026, 11, 25))?.id).toBe('x');
    expect(activeFestival([{ id: 'x', name: 'x', date: 'L08-15', days: 3, theme: 'lunar', message: '' }], new Date(2026, 8, 25))).toBeNull();
  });
  it('边框：不填 frame 时按横幅主题', () => {
    expect(frameOf({ theme: 'xmas' })).toBe('xmas');
    expect(frameOf({ theme: 'lunar', frame: 'moon' })).toBe('moon');
    expect(festivalFrame({ theme: 'halloween' })).toBe('halloween');
    expect(festivalFrame({ theme: 'fireworks' })).toBe('fireworks');
  });
  it('发勋章按「地球上任一处还在过节」判断，改本地时钟没用', () => {
    const xmas = [{ id: 'christmas', name: '圣诞节', date: '12-24', days: 3, theme: 'xmas' as const }];
    expect(badgeFestivalNow(xmas, new Date('2026-12-23T11:00:00Z'))?.start).toBe('2026-12-24'); // UTC+14 已经 24 号
    expect(badgeFestivalNow(xmas, new Date('2026-12-27T11:00:00Z'))?.start).toBe('2026-12-24'); // UTC-12 还在 26 号
    expect(badgeFestivalNow(xmas, new Date('2026-12-28T13:00:00Z'))).toBeNull();
    expect(badgeFestivalNow([{ ...xmas[0]!, badge: false }], new Date('2026-12-25T00:00:00Z'))).toBeNull();
  });
});

describe('演示站：节日勋章', () => {
  it('节日期间登录领一枚，重复领取不重复发；公开主页能看到', async () => {
    const api = new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date('2026-12-25T08:00:00Z') });
    const fest = (await api.handle('GET', '/api/festivals')).body as { festivals: Festival[] };
    expect(fest.festivals.find((f) => f.id === 'mid-autumn')?.occurrences).toContain('2026-09-25');
    await api.handle('POST', '/api/members/register', { name: '雪人', email: 'snow@example.com' });
    const v = (await api.handle('POST', '/api/members/verify', { email: 'snow@example.com', code: DEMO_OTP })).body as { token: string };
    const h = { authorization: `Bearer ${v.token}` };
    const mine = (await api.handle('GET', '/api/members/me/festival-badges', undefined, h)).body as { badges: { festivalId: string; year: number; frame: string }[] };
    // 12-25 08:00 UTC：UTC-12 还是平安夜，所以平安夜和圣诞节（演示站自己写的 12-24 起 3 天）两枚都发
    expect(mine.badges).toEqual(
      expect.arrayContaining([expect.objectContaining({ festivalId: 'christmas', year: 2026, frame: 'xmas' }), expect.objectContaining({ festivalId: 'christmas-eve', name: '平安夜', year: 2026 })]),
    );
    expect(mine.badges).toHaveLength(2);
    const c = (await api.handle('POST', '/api/members/me/festival-badges/claim', {}, h)).body as { granted: boolean; badges: unknown[] };
    expect(c.granted).toBe(false);
    expect(c.badges).toHaveLength(2);
  });
  it('农历日期 / 边框可以在后台保存，错误的被拒', async () => {
    const api = new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date('2026-10-09T12:00:00Z') });
    const { DEMO_PASSWORD } = await import('../src/demo/seed');
    const csrf = ((await api.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as { csrfToken: string }).csrfToken;
    const put = (festivals: unknown[]) => api.handle('PUT', '/api/admin/festivals', { festivals }, { 'x-csrf-token': csrf });
    expect((await put([{ id: 'm', name: '中秋', date: 'L08-15', theme: 'lunar', frame: 'moon', badge: false }])).status).toBe(200);
    expect((await put([{ id: 'm', name: '中秋', date: 'L08-32', theme: 'lunar' }])).status).toBe(400);
    expect((await put([{ id: 'm', name: '中秋', date: '08-15', theme: 'lunar', frame: 'neon' }])).status).toBe(400);
  });
});

describe('L93 节日扩充：第几个星期几、节气、美国选举日', () => {
  it('美国节日按第几个星期几换算', () => {
    expect(festivalStart('N11-4-4', 2026)).toBe('2026-11-26'); // 感恩节
    expect(festivalStart('N11-4-4', 2027)).toBe('2027-11-25');
    expect(festivalStart('N05-L-1', 2026)).toBe('2026-05-25'); // 阵亡将士纪念日：5 月最后一个星期一
    expect(festivalStart('N05-L-1', 2027)).toBe('2027-05-31');
    expect(festivalStart('N09-1-1', 2027)).toBe('2027-09-06'); // 美国劳动节
    expect(festivalStart('N01-3-1', 2027)).toBe('2027-01-18'); // 马丁·路德·金纪念日
    expect(festivalStart('N02-3-1', 2027)).toBe('2027-02-15'); // 总统日
    expect(festivalStart('N05-2-0', 2027)).toBe('2027-05-09'); // 母亲节
    expect(festivalStart('N06-3-0', 2027)).toBe('2027-06-20'); // 父亲节
    expect(festivalStart('N02-5-0', 2027)).toBeNull(); // 2027 年 2 月没有第 5 个星期日
    for (const ok of ['N11-4-4', 'N05-L-1', 'S冬至', 'S立春', 'S清明', 'E']) expect(validFestivalDate(ok)).toBe(true);
    for (const bad of ['N13-1-1', 'N11-6-4', 'N11-4-7', 'S春分', 'S', 'EE']) expect(validFestivalDate(bad)).toBe(false);
  });
  it('节气（北京时间）2000–2100', () => {
    expect(festivalStart('S冬至', 2026)).toBe('2026-12-22');
    expect(festivalStart('S冬至', 2021)).toBe('2021-12-21');
    expect(festivalStart('S冬至', 2054)).toBe('2054-12-22');
    expect(festivalStart('S立春', 2027)).toBe('2027-02-04');
    expect(festivalStart('S立春', 2013)).toBe('2013-02-04');
    expect(festivalStart('S清明', 2027)).toBe('2027-04-05');
    expect(festivalStart('S清明', 2071)).toBe('2071-04-05');
    expect(festivalStart('S清明', 1999)).toBeNull();
    expect(festivalStart('S清明', 2101)).toBeNull();
  });
  it('美国联邦选举日只在偶数年，勋章名字按年份分大选 / 中期选举', () => {
    expect(electionDay(2026)).toBe('2026-11-03');
    expect(electionDay(2028)).toBe('2028-11-07');
    expect(electionDay(2030)).toBe('2030-11-05');
    expect(electionDay(2027)).toBeNull();
    const e = BUILTIN_FESTIVALS.find((f) => f.id === 'us-election')!;
    expect(e.kind).toBe('witness');
    expect(badgeName(e, '2028-11-07')).toBe('2028 美国大选见证者');
    expect(badgeName(e, '2030-11-05')).toBe('2030 美国中期选举见证者');
  });
  it('内置日历：站长写的排前面、同 id / 同名覆盖；可以关掉；选举日可以指定', () => {
    const mine = [{ id: 'christmas', name: '圣诞节', date: '12-24', days: 3, theme: 'xmas' as const }];
    const list = effectiveFestivals(mine);
    expect(list).toContain(mine[0]);
    expect(list.indexOf(mine[0]!)).toBeGreaterThan(list.findIndex((f) => f.id === 'christmas-eve')); // 1 天的平安夜排在 3 天的圣诞前面
    expect(list.filter((f) => f.id === 'christmas')).toHaveLength(1);
    expect(list.some((f) => f.id === 'christmas-eve')).toBe(true);
    expect(effectiveFestivals(mine, { builtin: false })).toEqual(mine);
    expect(effectiveFestivals([], { off: ['thanksgiving'] }).some((f) => f.id === 'thanksgiving')).toBe(false);
    const fixed = effectiveFestivals([], { electionDate: '2027-03-02' }).find((f) => f.id === 'us-election')!;
    expect(fixed.date).toBe('2027-03-02');
    // 撞在同一天：短的先出（中秋 3 天排在国庆 7 天前面）
    const ids = effectiveFestivals([]).map((f) => f.id);
    expect(ids.indexOf('mid-autumn')).toBeLessThan(ids.indexOf('national'));
  });
  it('同一天撞上几个节日都发勋章；见证者不出边框和横幅', () => {
    const all = effectiveFestivals([]);
    const hits = badgeFestivalsNow(all, new Date('2025-10-06T04:00:00Z')).map((h) => h.festival.id); // 2025 中秋正好在国庆假期里
    expect(hits).toEqual(expect.arrayContaining(['mid-autumn', 'national']));
    const elect = badgeFestivalsNow(all, new Date('2028-11-07T18:00:00Z')).map((h) => h.festival.id);
    expect(elect).toContain('us-election');
    const pub = withOccurrences(all, '2028-11-01') as Festival[];
    // 选举日：activeFestival 照常返回（好领勋章）；没有祝福语，横幅和瓷砖由 styles.css 的 :has(span:empty) 藏起来
    const w = activeFestival(pub, new Date(2028, 10, 7, 12));
    expect(w?.id).toBe('us-election');
    expect(festivalBanner(w)).toContain(EMPTY_MSG);
    expect(festivalTile(pub, new Date(2028, 10, 7, 12))).toContain(EMPTY_MSG);
    // 访客电脑上的日期：感恩节当天显示感恩节边框
    expect(activeFestival(pub, new Date(2028, 10, 23, 9))?.id).toBe('thanksgiving');
  });
  it('纪念日只换边框，不出横幅和瓷砖', () => {
    for (const f of BUILTIN_FESTIVALS.filter((x) => x.frame === 'solemn' || x.kind === 'witness')) expect(f.message, f.id).toBe('');
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    expect(css).toContain(':is(.festival, .fest-tile):has(.fest-msg > span:empty) { display: none; }');
    const memorial = withOccurrences(BUILTIN_FESTIVALS.filter((f) => f.id === 'memorial-day'), '2027-05-01') as Festival[];
    expect(festivalBanner(memorial[0]!)).toContain(EMPTY_MSG);
    expect(festivalTile(memorial, new Date(2027, 4, 31, 10))).toContain(EMPTY_MSG);
    const tg = withOccurrences(BUILTIN_FESTIVALS.filter((f) => f.id === 'thanksgiving'), '2027-05-01') as Festival[];
    expect(festivalBanner(tg[0]!)).toContain('感恩节');
  });
  it('演示站：选举日登录领「见证者」勋章，后台能改内置日历', async () => {
    const api = new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date('2028-11-07T20:00:00Z') });
    await api.handle('POST', '/api/members/register', { name: '路人', email: 'w@example.com' });
    const v = (await api.handle('POST', '/api/members/verify', { email: 'w@example.com', code: DEMO_OTP })).body as { token: string };
    const mine = (await api.handle('GET', '/api/members/me/festival-badges', undefined, { authorization: `Bearer ${v.token}` })).body as { badges: { festivalId: string; name: string; frame: string }[] };
    expect(mine.badges).toEqual([expect.objectContaining({ festivalId: 'us-election', name: '2028 美国大选见证者', frame: 'civic' })]);
    const { DEMO_PASSWORD } = await import('../src/demo/seed');
    const csrf = ((await api.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as { csrfToken: string }).csrfToken;
    const h = { 'x-csrf-token': csrf };
    const got = (await api.handle('GET', '/api/admin/festival-calendar', undefined, h)).body as { builtins: unknown[] };
    expect(got.builtins.length).toBe(BUILTIN_FESTIVALS.length);
    expect((await api.handle('PUT', '/api/admin/festival-calendar', { calendar: { builtin: true, off: ['us-election', 'nope'], electionDate: '' } }, h)).status).toBe(200);
    const pub = (await api.handle('GET', '/api/festivals')).body as { festivals: Festival[] };
    expect(pub.festivals.some((f) => f.id === 'us-election')).toBe(false);
    expect((await api.handle('PUT', '/api/admin/festival-calendar', { calendar: { electionDate: '2028-13-01' } }, h)).status).toBe(400);
  });
});
