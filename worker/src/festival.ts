/**
 * L91 节日勋章：节日期间登录（或已登录的好朋友打开网站）领一枚节日版小勋章，永久保存。
 *
 * - 发不发由服务器按此刻的真实时间决定（datesOnEarth：UTC-12 到 UTC+14 任何一地还在过节就算），改本地时钟没用；
 * - 一人一个节日一年一枚（主键 member_id + festival_id + year），重复领取不报错也不重复发；
 * - 勋章把领取时的节日名字和边框样式存下来，站长之后改名或删掉节日，已发的勋章不变。
 */
import type { Env } from './env';
import { json } from './http';
import { badgeFestivalNow, badgeYear, frameOf, type FestivalBadge, type FestivalLike } from '@blog/core/festival-core';
import { getCommunity, rateLimit, requireMember } from './community';

interface Row { festival_id: string; name: string; year: number; frame: FestivalBadge['frame']; granted_at: string }
const toBadge = (r: Row): FestivalBadge => ({ festivalId: r.festival_id, name: r.name, year: r.year, frame: r.frame, grantedAt: r.granted_at });

export async function listFestivalBadges(env: Env, memberId: number): Promise<FestivalBadge[]> {
  const { results } = await env.DB.prepare('SELECT festival_id, name, year, frame, granted_at FROM festival_badges WHERE member_id = ? ORDER BY granted_at DESC').bind(memberId).all<Row>();
  return results.map(toBadge);
}

/** 此刻在过节就发一枚（已有则不变）。返回这次的节日勋章（新发或已有），不在节日里返回 null。 */
export async function grantFestivalBadge(env: Env, memberId: number, now = new Date()): Promise<{ badge: FestivalBadge; granted: boolean } | null> {
  const hit = badgeFestivalNow((await getCommunity(env, 'festivals')) as FestivalLike[], now);
  if (!hit) return null;
  const { festival: f, start } = hit;
  const year = badgeYear(start);
  const res = await env.DB.prepare('INSERT OR IGNORE INTO festival_badges (member_id, festival_id, year, name, frame, granted_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(memberId, f.id, year, f.name, frameOf(f), now.toISOString())
    .run();
  const row = await env.DB.prepare('SELECT festival_id, name, year, frame, granted_at FROM festival_badges WHERE member_id = ? AND festival_id = ? AND year = ?').bind(memberId, f.id, year).first<Row>();
  return row ? { badge: toBadge(row), granted: (res.meta?.changes ?? 0) > 0 } : null;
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
    return json({ granted: r?.granted ?? false, badge: r?.badge ?? null, badges: await listFestivalBadges(env, me.id).catch(() => []) }, { headers: NO_STORE });
  }
  return null;
}
