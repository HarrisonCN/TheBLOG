import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import { testOutbox } from '../src/community';
import { grantFestivalBadge } from '../src/festival';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({ EMAIL_PROVIDER: 'memory' });
  admin = await login(env, '10.9.0.91');
  // L91 的用例只测站长自己写的节日：先关掉 L94 内置日历，免得测试那天正好是内置节日
  const r0 = await setCalendar({ builtin: false });
  expect(r0.status).toBe(200);
});
afterAll(disposeEnv);

const codeFor = (email: string) => /(\d{6})/.exec(testOutbox.filter((m) => m.to === email).at(-1)?.text ?? '')?.[1] ?? '';
async function join(email: string, n: number): Promise<{ token: string; member: { id: number } }> {
  await call(env, '/api/members/register', { body: { name: '节日', email }, headers: { 'cf-connecting-ip': `10.91.0.${n}` } });
  const v = await call(env, '/api/members/verify', { body: { email, code: codeFor(email) } });
  expect(v.status).toBe(200);
  return (await v.json()) as { token: string; member: { id: number } };
}
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const setCalendar = (calendar: unknown) => call(env, '/api/admin/festival-calendar', { method: 'PUT', body: { calendar }, cookie: admin.cookie, csrf: admin.csrf });
const setFestivals = (festivals: unknown[]) => call(env, '/api/admin/festivals', { method: 'PUT', body: { festivals }, cookie: admin.cookie, csrf: admin.csrf });

describe('L91 节日：农历日期 / 边框 / 公开接口', () => {
  it('接受农历 L月-日、frame、badge；拒绝不存在的日子', async () => {
    const ok = await setFestivals([
      { id: 'mid-autumn', name: '中秋节', date: 'L08-15', days: 3, theme: 'lunar', frame: 'moon' },
      { id: 'spring', name: '春节', date: 'L12-30', days: 8, theme: 'lunar', badge: false },
      { id: 'christmas', name: '圣诞节', date: '12-24', days: 3, theme: 'xmas' },
    ]);
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as any).festivals[0]).toMatchObject({ date: 'L08-15', frame: 'moon' });
    for (const date of ['L13-01', 'L00-05', 'L08-31', '13-45', '02-30x']) expect((await setFestivals([{ id: 'x', name: 'x', date, theme: 'lunar' }])).status).toBe(400);
    expect((await setFestivals([{ id: 'x', name: 'x', date: '12-24', theme: 'xmas', frame: 'rainbow' }])).status).toBe(400);
  });

  it('公开接口给每个节日附上换算好的开始日期（农历按香港天文台历表）', async () => {
    const body = (await (await call(env, '/api/festivals')).json()) as any;
    const mid = body.festivals.find((f: any) => f.id === 'mid-autumn');
    const y = new Date().getUTCFullYear();
    expect(mid.occurrences).toHaveLength(3);
    expect(mid.occurrences.map((d: string) => d.slice(0, 4))).toEqual([String(y - 1), String(y), String(y + 1)]);
    const spring = body.festivals.find((f: any) => f.id === 'spring');
    // 除夕（农历腊月最后一天）：2026-02-16、2027-02-05
    expect(spring.occurrences).toEqual(expect.arrayContaining([...(y >= 2026 && y <= 2027 ? ['2026-02-16', '2027-02-05'] : [])]));
    // 管理接口返回原样（不带 occurrences）
    const adm = (await (await call(env, '/api/admin/festivals', { cookie: admin.cookie })).json()) as any;
    expect(adm.festivals[0].occurrences).toBeUndefined();
  });
});

describe('L91 节日勋章', () => {
  it('节日期间登录自动领一枚；重复登录 / 领取不重复；不在节日里不发', async () => {
    const today = new Date();
    const yesterday = new Date(Date.now() - 86_400_000);
    await setFestivals([
      { id: 'test-day', name: '测试节', date: ymd(yesterday), days: 4, theme: 'fireworks', frame: 'xmas' },
      { id: 'later', name: '以后', date: `${today.getUTCFullYear() + 2}-01-01`, theme: 'lunar' },
    ]);
    const a = await join('fest-a@example.com', 1);
    const mine = await call(env, '/api/members/me/festival-badges', { token: a.token });
    expect(mine.status).toBe(200);
    const list = ((await mine.json()) as any).badges;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ festivalId: 'test-day', name: '测试节', frame: 'xmas', year: yesterday.getUTCFullYear() });

    const claim = await call(env, '/api/members/me/festival-badges/claim', { method: 'POST', token: a.token, body: {} });
    const c = (await claim.json()) as any;
    expect(claim.status).toBe(200);
    expect(c.granted).toBe(false); // 登录时已经发过
    expect(c.badges).toHaveLength(1);

    // 公开主页也能看到（通过社交 ID 的徽章接口）——这里直接查表确认永久保存：节日删掉后勋章还在
    await setFestivals([]);
    const after = ((await (await call(env, '/api/members/me/festival-badges', { token: a.token })).json()) as any).badges;
    expect(after).toEqual(list);
    const none = (await (await call(env, '/api/members/me/festival-badges/claim', { method: 'POST', token: a.token, body: {} })).json()) as any;
    expect(none).toMatchObject({ granted: false, badge: null });
  });

  it('badge: false 的节日不发；未登录 401', async () => {
    await setFestivals([{ id: 'quiet', name: '安静节', date: ymd(new Date()), days: 2, theme: 'lunar', badge: false }]);
    const b = await join('fest-b@example.com', 2);
    expect(((await (await call(env, '/api/members/me/festival-badges', { token: b.token })).json()) as any).badges).toEqual([]);
    expect((await call(env, '/api/members/me/festival-badges')).status).toBe(401);
    expect((await call(env, '/api/members/me/festival-badges/claim', { method: 'POST', body: {} })).status).toBe(401);
  });

  it('按服务器时间判断：同一个人同一个节日一年一枚，跨年再发一枚', async () => {
    await setFestivals([{ id: 'christmas', name: '圣诞节', date: '12-24', days: 3, theme: 'xmas' }]);
    const c = await join('fest-c@example.com', 3);
    // 登录时按真实时钟自动发勋章：真实日期正好在圣诞期间（12-24 前后，按北京时间算）时 join 已经发过 2026 这一枚。
    // 这条测试只看传入的时间，所以先清掉，免得每年圣诞那几天必挂。
    await env.DB.prepare('DELETE FROM festival_badges WHERE member_id = ?').bind(c.member.id).run();
    const r1 = await grantFestivalBadge(env, c.member.id, new Date('2026-12-24T10:00:00Z'));
    expect(r1).toMatchObject({ granted: true, badge: { festivalId: 'christmas', year: 2026, frame: 'xmas' } });
    expect((await grantFestivalBadge(env, c.member.id, new Date('2026-12-25T10:00:00Z')))?.granted).toBe(false);
    expect(await grantFestivalBadge(env, c.member.id, new Date('2026-12-20T10:00:00Z'))).toBeNull();
    // 12-27 00:30 北京时间 = 12-26 16:30 UTC：西半球还在 26 号，仍然算
    expect((await grantFestivalBadge(env, c.member.id, new Date('2026-12-26T16:30:00Z')))?.badge.year).toBe(2026);
    expect((await grantFestivalBadge(env, c.member.id, new Date('2027-12-24T10:00:00Z')))?.granted).toBe(true);
    const list = ((await (await call(env, '/api/members/me/festival-badges', { token: c.token })).json()) as any).badges;
    expect(list.map((b: any) => b.year).sort()).toEqual([2026, 2027]);
  });
});

describe('L94 内置节日日历与美国选举见证者勋章', () => {
  it('内置日历默认全开：公开接口带上美国节日、节气和选举日；后台可以关掉其中几个', async () => {
    await setFestivals([]);
    expect((await setCalendar({})).status).toBe(200);
    const pub = (await (await call(env, '/api/festivals')).json()) as any;
    const ids = pub.festivals.map((f: any) => f.id);
    for (const id of ['thanksgiving', 'memorial-day', 'christmas-eve', 'dongzhi', 'qingming', 'chongyang', 'us-election']) expect(ids).toContain(id);
    expect(pub.festivals.find((f: any) => f.id === 'thanksgiving').occurrences).toContain('2026-11-26');
    expect(pub.festivals.find((f: any) => f.id === 'dongzhi').occurrences).toContain('2026-12-22');
    expect(pub.festivals.find((f: any) => f.id === 'us-election')).toMatchObject({ kind: 'witness' });
    const r = await setCalendar({ off: ['thanksgiving', 'not-a-festival'] });
    expect(((await r.json()) as any).calendar).toMatchObject({ builtin: true, off: ['thanksgiving'], electionDate: '' });
    expect(((await (await call(env, '/api/festivals')).json()) as any).festivals.some((f: any) => f.id === 'thanksgiving')).toBe(false);
    expect((await setCalendar({ electionDate: '2028-02-30' })).status).toBe(400);
    const admin2 = (await (await call(env, '/api/admin/festival-calendar', { cookie: admin.cookie })).json()) as any;
    expect(admin2.calendar.off).toEqual(['thanksgiving']);
    expect(admin2.builtins.length).toBeGreaterThan(25);
  });

  it('选举日当天登录发「见证者」勋章（名字按年份），不补发；同一天的几个节日都发', async () => {
    await setFestivals([]);
    await setCalendar({});
    const d = await join('fest-d@example.com', 4);
    expect(await grantFestivalBadge(env, d.member.id, new Date('2028-11-01T12:00:00Z'))).toBeNull();
    const r = await grantFestivalBadge(env, d.member.id, new Date('2028-11-07T20:00:00Z'));
    expect(r).toMatchObject({ granted: true, badge: { festivalId: 'us-election', name: '2028 美国大选见证者', year: 2028, frame: 'civic' } });
    expect(await grantFestivalBadge(env, d.member.id, new Date('2028-11-09T00:00:00Z'))).toBeNull(); // 过了选举日不补发
    const mid = await grantFestivalBadge(env, d.member.id, new Date('2030-11-05T20:00:00Z'));
    expect(mid?.badge.name).toBe('2030 美国中期选举见证者');
    // 2025-10-06：中秋在国庆假期里，两枚都发
    const both = await grantFestivalBadge(env, d.member.id, new Date('2025-10-06T04:00:00Z'));
    expect(both?.fresh.map((b) => b.festivalId).sort()).toEqual(['mid-autumn', 'national']);
    // 站长指定选举日后，只在那天发
    await setCalendar({ electionDate: '2027-03-02' });
    expect((await grantFestivalBadge(env, d.member.id, new Date('2027-03-02T18:00:00Z')))?.badge).toMatchObject({ festivalId: 'us-election', name: '2027 美国中期选举见证者' });
    await setCalendar({ builtin: false });
  });
});
