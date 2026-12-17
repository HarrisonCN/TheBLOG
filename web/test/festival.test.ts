/** L91 节日卡片边框与节日勋章：农历换算、节日判断、勋章渲染、演示 mock 发勋章。 */
import { describe, expect, it } from 'vitest';
import { activeOn, badgeFestivalNow, DEFAULT_FESTIVALS, festivalStart, frameOf, lunarToSolar, occurrencesAround, validFestivalDate, withOccurrences } from '@blog/core/festival-core';
import { activeFestival, festivalFrame, type Festival } from '../src/demo/community-types';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_OTP } from '../src/demo/seed';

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
  it('内置日历：圣诞 3 天、春节从除夕起 8 天、中秋 3 天', () => {
    const on = (d: string) => activeOn(DEFAULT_FESTIVALS, d)?.festival.id ?? null;
    expect(on('2026-12-17')).toBeNull();
    expect(on('2026-12-24')).toBe('christmas');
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
    expect(mine.badges).toEqual([expect.objectContaining({ festivalId: 'christmas', year: 2026, frame: 'xmas' })]);
    const c = (await api.handle('POST', '/api/members/me/festival-badges/claim', {}, h)).body as { granted: boolean; badges: unknown[] };
    expect(c.granted).toBe(false);
    expect(c.badges).toHaveLength(1);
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
