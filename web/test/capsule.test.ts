/**
 * L79 / v1.79.0 时间胶囊：
 * - capsule-core（web = worker 同一份）：字段表校验（虚构声明、开启日期晚于写信日期、时区在枚举内）、开启时刻按时区算（0 点整即开）、剩余天数、
 *   公开视图（没到开启时间：正文清空、只留封面）、给日历用的 .ics；
 * - 演示 mock 与 Worker 同形状：GET /api/capsule（摘要带 sealed）、/api/capsule/:slug（没开启就没有正文）、站长 PUT / DELETE /api/admin/capsule/:slug（站长看得到全文）；
 * - 新路由 /capsule/（专题 › 时间胶囊）与 /capsule/:slug/：没开启只显示封面和开启时间，开启后显示全文，转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/capsule-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/capsule-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item => ({ ...structuredClone({
  "slug": "last-year-wishes",
  "title": "去年的愿望清单",
  "summary": "虚构示例：已经开启的信，可以直接读。",
  "fictional": true,
  "date": "2025-12-01",
  "status": "published",
  "author": "小满",
  "opens": "2026-06-01",
  "zone": "cn",
  "cover": "封面：夹着车票的小笔记本",
  "letter": "去年的我写下三个愿望：学会骑自行车上桥、把阳台的薄荷养活、每个月给外婆打一次电话。\n现在回头看，前两个做到了，第三个还在努力。\n谢谢那时候的自己没有把愿望写得太大。"
}), slug: 'test-x', status: 'published', ...over }) as unknown as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);
const NOW = Date.UTC(2026, 11, 7, 12);

describe('capsule-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态、时区、正文长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toContain('date');
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ zone: 'mars' as never }))).toEqual(['zone']);
    expect(paths(base({ letter: '' }))).toEqual(['letter']);
    expect(paths(base({ letter: 'x'.repeat(601) }))).toEqual(['letter']);
    expect(paths(base({ cover: 'x'.repeat(41) }))).toEqual(['cover']);
    expect(paths(base({ opens: '2026-13-40' }))).toEqual(['opens']);
    expect(paths(base({ opens: '2027-02-30' }))).toEqual(['opens']);
    expect(C.isRealDay('2028-02-29')).toBe(true);
    expect(C.isRealDay('2027-02-29')).toBe(false);
  });
  it('开启日期必须晚于写信日期', () => {
    expect(paths(base({ date: '2026-06-01', opens: '2026-06-01' }))).toEqual(['opens']);
    expect(paths(base({ date: '2026-06-02', opens: '2026-06-01' }))).toEqual(['opens']);
    expect(paths(base({ date: '2026-06-01', opens: '2026-06-02' }))).toEqual([]);
  });
  it('开启时刻按时区算：北京时间前一天 16:00 UTC、UTC 当天 0 点、东京前一天 15:00 UTC；0 点整即开', () => {
    expect(C.opensAt('2027-06-20', 'cn')).toBe(Date.UTC(2027, 5, 19, 16));
    expect(C.opensAt('2027-06-20', 'utc')).toBe(Date.UTC(2027, 5, 20, 0));
    expect(C.opensAt('2027-06-20', 'jp')).toBe(Date.UTC(2027, 5, 19, 15));
    const t = C.opensAt('2027-06-20', 'cn');
    expect(C.isOpen('2027-06-20', 'cn', t - 1)).toBe(false);
    expect(C.isOpen('2027-06-20', 'cn', t)).toBe(true);
    expect(C.isOpen('2027-06-20', 'utc', t)).toBe(false); // 同一刻，对 UTC 的信来说还没到
    expect(C.isOpen('2027-06-20', 'jp', t)).toBe(true);
  });
  it('剩余天数：不足一天算一天；已开启是 0', () => {
    const t = C.opensAt('2027-06-20', 'cn');
    expect(C.daysLeft('2027-06-20', 'cn', t - 1)).toBe(1);
    expect(C.daysLeft('2027-06-20', 'cn', t - 86_400_000)).toBe(1);
    expect(C.daysLeft('2027-06-20', 'cn', t - 86_400_001)).toBe(2);
    expect(C.daysLeft('2027-06-20', 'cn', t)).toBe(0);
    expect(C.daysLeft('2027-06-20', 'cn', t + 5 * 86_400_000)).toBe(0);
  });
  it('开启时间的文字', () => {
    expect(C.opensLabel('2027-06-20', 'cn')).toBe('2027-06-20 0 点（北京时间）');
    expect(C.opensLabel('2027-06-20', 'utc')).toBe('2027-06-20 0 点（协调世界时）');
    expect(C.opensLabel('2027-06-20', 'jp')).toBe('2027-06-20 0 点（东京时间）');
  });
  it('公开视图：没到开启时间正文清空、其余原样；开启后全文；不改原对象', () => {
    const it = base({ opens: '2027-06-20', zone: 'cn', letter: '秘密内容' });
    const sealed = C.publicItem(it, NOW);
    expect(sealed).toMatchObject({ sealed: true, letter: '', cover: it.cover, opens: '2027-06-20' });
    expect(JSON.stringify(sealed)).not.toContain('秘密内容');
    const t = C.opensAt('2027-06-20', 'cn');
    expect(C.publicItem(it, t - 1).letter).toBe('');
    expect(C.publicItem(it, t)).toMatchObject({ sealed: false, letter: '秘密内容' });
    expect(it.letter).toBe('秘密内容');
    expect(it.sealed).toBeUndefined();
  });
  it('.ics：整天事件、CRLF、转义逗号分号换行、不含信的正文', () => {
    const ics = C.buildIcs({ slug: 'a-b', title: '你好, 世界;', opens: '2027-12-31', zone: 'cn' }, 'https://x.test/capsule/a-b/', Date.UTC(2026, 11, 7, 12, 30, 5));
    expect(ics).toBe(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//TheBLOG//capsule//ZH',
        'CALSCALE:GREGORIAN',
        'BEGIN:VEVENT',
        'UID:capsule-a-b@theblog',
        'DTSTAMP:20261207T123005Z',
        'DTSTART;VALUE=DATE:20271231',
        'DTEND;VALUE=DATE:20280101',
        'SUMMARY:时间胶囊开启：你好\\, 世界\\;',
        'DESCRIPTION:2027-12-31 0 点（北京时间）开启，去读这封信。',
        'URL:https://x.test/capsule/a-b/',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
      ].join('\r\n'),
    );
    expect(ics.endsWith('\r\n')).toBe(true);
  });
  it('摘要与排序', () => {
    expect(summarize(base(), NOW)).toMatchObject({ slug: 'test-x', author: '小满', opens: '2026-06-01', zone: 'cn', sealed: false });
    expect(summarize(base({ opens: '2099-01-01' }), NOW).sealed).toBe(true);
    expect('letter' in summarize(base(), NOW)).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；专题 › 时间胶囊', () => {
    expect(parseRoute('/capsule/')).toEqual({ name: 'capsules' });
    expect(parseRoute('/capsule/next-winter/')).toEqual({ name: 'capsuleletter', slug: 'next-winter' });
    expect(routePath({ name: 'capsuleletter', slug: 'x' } as never)).toBe('/capsule/x/');
    expect(sectionOf('capsules' as never)?.id).toBe('curation');
    expect(findEntry('curation', 'capsules' as never)?.href).toBe('/capsule/');
  });
  it('详情页（没开启）：只有封面和开启时间，没有正文；交互区默认隐藏', () => {
    const it = C.publicItem(base({ opens: '2027-06-20', letter: '不能出现的正文', cover: '<b>封面</b>' }), NOW);
    const p = renderRoute({ name: 'capsuleletter', slug: 'test-x' } as never, site, { capsuleletter: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('还没到开启时间');
    expect(p.main).toContain('&lt;b&gt;封面&lt;/b&gt;');
    expect(p.main).not.toContain('<b>封面</b>');
    expect(p.main).toContain('2027-06-20 0 点（北京时间）');
    expect(p.main).not.toContain('不能出现的正文');
    expect(p.main).toContain('data-capsule="test-x"');
    expect(p.main).toContain('data-opens="2027-06-20"');
    expect(p.main).toContain('data-zone="cn"');
    expect(p.main).toContain('data-cp-tools hidden');
  });
  it('详情页（已开启）：全文分段并转义，没有倒计时区', () => {
    const it = C.publicItem(base({ letter: '第一段<i>x</i>\n第二段' }), NOW);
    const p = renderRoute({ name: 'capsuleletter', slug: 'test-x' } as never, site, { capsuleletter: it } as never);
    expect(p.main).toContain('<p>第一段&lt;i&gt;x&lt;/i&gt;</p>');
    expect(p.main).toContain('<p>第二段</p>');
    expect(p.main).not.toContain('<i>x</i>');
    expect(p.main).not.toContain('还没到开启时间');
    expect(p.main).not.toContain('data-cp-tools');
  });
  it('列表页：「还没到期」在前（开启早的先），「已开启」在后；没开启的卡片用封面当简介；空列表与 404', () => {
    const a = summarize(base({ slug: 'late', opens: '2030-01-01', cover: '晚封面' }), NOW);
    const b = summarize(base({ slug: 'soon', opens: '2027-01-01', cover: '早封面' }), NOW);
    const c = summarize(base({ slug: 'done' }), NOW);
    const l = renderRoute({ name: 'capsules' } as never, site, { capsules: [a, c, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(3);
    expect(l.main.indexOf('>还没到期<')).toBeLessThan(l.main.indexOf('>已开启<'));
    expect(l.main.indexOf('/capsule/soon/')).toBeLessThan(l.main.indexOf('/capsule/late/'));
    expect(l.main.indexOf('/capsule/late/')).toBeLessThan(l.main.indexOf('/capsule/done/'));
    expect(l.main).toContain('早封面');
    expect(l.main).toContain('data-capsules');
    expect(l.main).toContain('data-opens="2027-01-01"');
    expect(renderRoute({ name: 'capsules' } as never, site, { capsules: [] } as never).main).toContain('还没有胶囊。');
    expect(renderRoute({ name: 'capsuleletter', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/capsule', () => {
  const api = (now = NOW) => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(now) });
  it('示例：已发布按写信日期倒序；摘要带 sealed 且没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/capsule');
    const l = r.body as { capsules: { slug: string; sealed: boolean }[] };
    expect(l.capsules.map((x) => `${x.slug}:${x.sealed}`)).toEqual(['next-winter:true', 'graduation-day:true', 'decade-neighbour:true', 'small-goals:false', 'last-year-wishes:false']);
    expect(JSON.stringify(r.body)).not.toContain('红烧肉');
    expect((await b.handle('GET', '/api/capsule/draft-capsule')).status).toBe(404);
  });
  it('没到开启时间：公开详情没有正文；到了时间（北京时间 0 点整）才有；站长随时看得到全文', async () => {
    const sealed = await api().handle('GET', '/api/capsule/graduation-day');
    expect(sealed.status).toBe(200);
    expect((sealed.body as any).capsule).toMatchObject({ sealed: true, letter: '', opens: '2027-06-20' });
    expect(JSON.stringify(sealed.body)).not.toContain('图书馆');
    const t = C.opensAt('2027-06-20', 'cn');
    expect(((await api(t - 1).handle('GET', '/api/capsule/graduation-day')).body as any).capsule.sealed).toBe(true);
    const open = (await api(t).handle('GET', '/api/capsule/graduation-day')).body as any;
    expect(open.capsule.sealed).toBe(false);
    expect(open.capsule.letter).toContain('图书馆');
    const b = api();
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    const full = (await b.handle('GET', '/api/admin/capsule/graduation-day', undefined, adm)).body as any;
    expect(full.capsule.letter).toContain('图书馆');
    expect(full.capsule.sealed).toBeUndefined();
  });
  it('示例全部合法且虚构；站长 PUT / DELETE；非站长 401；校验失败 400（开启日期不晚于写信日期）', async () => {
    const b = api();
    for (const s of ['next-winter', 'last-year-wishes']) {
      const it = ((await b.handle('GET', `/api/capsule/${s}`)).body as { capsule: Item }).capsule;
      expect(it.fictional).toBe(true);
    }
    expect((await b.handle('PUT', '/api/admin/capsule/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/capsule/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/capsule/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/capsule/test-x', base({ date: '2026-06-01', opens: '2026-06-01' }), adm)).status).toBe(400);
    expect((await b.handle('DELETE', '/api/admin/capsule/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/capsule/test-x')).status).toBe(404);
  });
});
