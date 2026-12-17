/**
 * L91 节日勋章：节日期间登录（或已登录的好朋友打开网站）领一枚节日版小勋章，永久保存。
 *
 * - L92：同一天撞上几个节日（或美国选举日的「见证者」勋章）就都发，每次最多 6 枚；
 * - 发不发由服务器按此刻的真实时间决定（datesOnEarth：UTC-12 到 UTC+14 任何一地还在过节就算），改本地时钟没用；
 * - 一人一个节日一年一枚（主键 member_id + festival_id + year），重复领取不报错也不重复发；
 * - 勋章把领取时的节日名字和边框样式存下来，站长之后改名或删掉节日，已发的勋章不变。
 */
import type { Env } from './env';
import { json } from './http';
import { badgeFestivalsNow, badgeId, badgeName, badgeYear, frameOf, type FestivalBadge } from '@blog/core/festival-core';
import { rateLimit, requireMember, siteFestivals } from './community';

interface Row { festival_id: string; name: string; year: number; frame: FestivalBadge['frame']; granted_at: string }
const toBadge = (r: Row): FestivalBadge => ({ festivalId: r.festival_id, name: r.name, year: r.year, frame: r.frame, grantedAt: r.granted_at });

export async function listFestivalBadges(env: Env, memberId: number): Promise<FestivalBadge[]> {
  const { results } = await env.DB.prepare('SELECT festival_id, name, year, frame, granted_at FROM festival_badges WHERE member_id = ? ORDER BY granted_at DESC').bind(memberId).all<Row>();
  return results.map(toBadge);
}

/** 此刻在过的节日（L92：撞在同一天的几个节日都发，见证者勋章也在这里）每个发一枚（已有则不变）。
 * 返回这次的勋章（新发或已有；新发的排前面）和是否有新发的；不在节日里返回 null。 */
export async function grantFestivalBadge(env: Env, memberId: number, now = new Date()): Promise<{ badge: FestivalBadge; granted: boolean; fresh: FestivalBadge[] } | null> {
  const hits = badgeFestivalsNow(await siteFestivals(env), now);
  if (!hits.length) return null;
  const fresh: FestivalBadge[] = [];
  const kept: FestivalBadge[] = [];
  for (const { festival: f, start } of hits.slice(0, 6)) {
    const year = badgeYear(start);
    const res = await env.DB.prepare('INSERT OR IGNORE INTO festival_badges (member_id, festival_id, year, name, frame, granted_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(memberId, badgeId(f.id), year, badgeName(f, start), frameOf(f), now.toISOString())
      .run();
    const row = await env.DB.prepare('SELECT festival_id, name, year, frame, granted_at FROM festival_badges WHERE member_id = ? AND festival_id = ? AND year = ?').bind(memberId, badgeId(f.id), year).first<Row>();
    if (row) ((res.meta?.changes ?? 0) > 0 ? fresh : kept).push(toBadge(row));
  }
  const badge = fresh[0] ?? kept[0];
  return badge ? { badge, granted: fresh.length > 0, fresh } : null;
}

/** 登录时顺手发：任何失败（比如还没跑 0073 迁移）都不影响登录。 */
export async function grantOnLogin(env: Env, memberId: number): Promise<void> {
  await grantFestivalBadge(env, memberId).catch(() => undefined);
}

const NO_STORE = { 'cache-control': 'no-store' };

/** /api/members/me/festival-badges（GET 列表）与 /claim（POST 领取）；不匹配返回 null。 */
export async function routeFestivalBadges(req: Request, env: Env, path: string): Promise<Response | null> {
  if (path === '/api/members/me/festival-badges' && (req.method === 'GET' || req.method === 'HEAD')) {
    const me = await requireMember(req, env);
    return json({ badges: await listFestivalBadges(env, me.id).catch(() => []) }, { headers: NO_STORE }); // 还没跑 0073 迁移时返回空
  }
  if (path === '/api/members/me/festival-badges/claim' && req.method === 'POST') {
    const me = await requireMember(req, env);
    await rateLimit(env, 'fest-claim', String(me.id), 30, 3600);
    const r = await grantFestivalBadge(env, me.id).catch(() => null);
    return json({ granted: r?.granted ?? false, badge: r?.badge ?? null, fresh: r?.fresh ?? [], badges: await listFestivalBadges(env, me.id).catch(() => []) }, { headers: NO_STORE });
  }
  return null;
}
