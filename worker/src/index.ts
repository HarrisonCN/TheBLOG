import type { Env } from './env';
import { HttpError, errorResponse, json, readJson, withSecurityHeaders } from './http';
import { allowedOrigins, checkOrigin, handleLogin, handleLogout, readSession, requireAdmin, verifyBearer } from './auth';
import { handleMcp } from './mcp';
import { serveImage, uploadFromRequest } from './images';
import { serveAudio, uploadAudioFromRequest } from './audio';
import { CONTENT_KEYS, listQuerySchema, type ContentKey, type ListQuery } from './schema';
import { parsePageQuery, type PageCursor } from '@blog/core/post-page-core';
import type { z } from 'zod';
import * as svc from './service';
import { routeAdmin as communityAdmin, routePublic as communityPublic } from './community';
import { routeReactions } from './reactions';
import { routeAdminComments, routeComments } from './comments';
import { routeSocial } from './social';
import { routeAdminUgc } from './ugc';
import { routeAdminDiscovery } from './discovery';
import { routeAdminStudio } from './studio';
import { routeAdminDm } from './dm';
import { routeAdminOpen, routeOpen, routeOpenSocial, scheduledOpen, verifyMcpToken } from './open';
import { routeMagazinePublic } from './magazine';
import { routeAvPublic } from './av';
import { routeHallsPublic } from './halls';
import { routePublic as routePublicGlossary } from './glossary';
import { routePublic as routePublicRetouch } from './retouch';
import { routePublic as routePublicChecklists } from './checklists';
import { routePublic as routePublicCalendar } from './calendar';
import { routePublic as routePublicCourses } from './courses';
import { routePublic as routePublicCritique } from './critique';
import { routePublic as routePublicWalks } from './walks';
import { routePublic as routePublicColors } from './colors';
import { routePublic as routePublicInterviews } from './interviews';
import { routePublic as routePublicChallenges } from './challenges';
import { routePublic as routePublicFilm } from './film';
import { routePublic as routePublicComposition } from './composition';
import { routePublic as routePublicCalls } from './calls';
import { routePublic as routePublicBehind } from './behind';
import { routePublic as routePublicPortfolio } from './portfolio';
import { routePublic as routePublicCircles } from './circles';
import { routePublic as routePublicQa } from './qa';
import { routePublic as routePublicPolls } from './polls';
import { routePublic as routePublicActivity } from './activity';
import { routePublic as routePublicRelay } from './relay';
import { routePublic as routePublicMeetups } from './meetups';
import { routePublic as routePublicBookclub } from './bookclub';
import { routePublic as routePublicThreads } from './threads';
import { routePublic as routePublicProfiles } from './profiles';
import { routePublic as routePublicWeekly } from './weekly';
import { routePublic as routePublicBookmarks } from './bookmarks';
import { routePublic as routePublicTreehole } from './treehole';
import { routePublic as routePublicSwap } from './swap';
import { routePublic as routePublicLife } from './life';
import { routePublic as routePublicGuidelines } from './guidelines';
import { routePublic as routePublicHabits } from './habits';
import { routePublic as routePublicWiki } from './wiki';
import { routePublic as routePublicLocal } from './local';
import { routePublic as routePublicPrompts } from './prompts';
import { routePublic as routePublicLists } from './lists';
import { routePublic as routePublicCapsule } from './capsule';
import { routePublic as routePublicExplore } from './explore';
import { routePublic as routePublicPenpals } from './penpals';
import { routePublic as routePublicWatchlog } from './watchlog';
import { routePublic as routePublicSquads } from './squads';
import { routePublic as routePublicWishes } from './wishes';
import { routePublic as routePublicStudy } from './study';
import { routePublic as routePublicQuiz } from './quiz';
import { routePublic as routePublicDebate } from './debate';
import { routePublic as routePublicWelcome } from './welcome';
import { routePublic as routePublicYear } from './year';
import { routePublic as routePublicBookdrift } from './bookdrift';
import { routePublic as routePublicShopnotes } from './shopnotes';
import { routePublic as routePublicRetro } from './retro';
import { routePublic as routePublicHowto } from './howto';
import { routePublic as routePublicMilestones } from './milestones';
import { routePublic as routePublicStudybuddy } from './studybuddy';
import { routePublic as routePublicPlaylists } from './playlists';
import { routePublic as routePublicTrips } from './trips';
import { routePublic as routePublicFitness } from './fitness';
import { routePublic as routePublicPets } from './pets';
import { routePublic as routePublicPoems } from './poems';
import { routePublic as routePublicVolunteer } from './volunteer';
import { routePublic as routePublicCareers } from './careers';
import { routePublic as routePublicPickup } from './pickup';
import { routePublic as routePublicSnippets } from './snippets';
import { routePublic as routePublicTil } from './til';
import { routePublic as routePublicUses } from './uses';
import { routePublic as routePublicPostmortems } from './postmortems';
import { routePublic as routePublicGoodfirst } from './goodfirst';
import { routePublic as routePublicPapers } from './papers';
import { CONTENT_ADMIN } from './content-registry';
// @content:wk-imports — L36+ 内容栏目挂载点（scaffold）
import { dispatchEvent, routeAiStudioAdmin, routeAiStudioSocial, routeAp, scheduledWebhooks } from './aistudio';
import { ipKey, rateLimit } from './community';
import { MCP_LIMITS } from '@blog/core/open-core';
import { reportUnhandled, routeAdminOps, routeOps, scheduledOps } from './ops';
import { routeAdminEditor, routeEditorPublic, scheduledEditor } from './editor';
import { adminAudit, adminTotpEnabled, handleSecondFactor, routeAdminSecurity, routeSecurity, scheduledSecurity } from './security';
import { bearerChallenge, routeAdminOAuth, routeOAuth, scheduledOAuth, verifyOAuthToken } from './oauth';
import { routeAdminDevlog, scheduledDevlog } from './devlog';
export { DmHub } from './dm-hub';

const PUBLIC_CACHE = { 'cache-control': 'public, max-age=30, s-maxage=60' };
const NO_STORE = { 'cache-control': 'no-store' };
// 摘要索引：浏览器 / CDN 短缓存，过期后带 If-None-Match 重新验证（304 不重传）
const INDEX_CACHE = { 'cache-control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' };

/** 分页参数：limit / cursor 严格校验（越界 → 400），其余字段走 zod。 */
function pageParams(url: URL, schema: z.ZodType<ListQuery>): { cursor: PageCursor | null; q: ListQuery } {
  const sp = url.searchParams;
  const pq = parsePageQuery(sp.get('limit'), sp.get('cursor'));
  if (!pq.ok) throw new HttpError(400, 'validation_error', '参数校验失败', {}, [{ path: pq.field, message: pq.message }]);
  const rest = Object.fromEntries([...sp].filter(([k]) => k !== 'cursor' && k !== 'limit'));
  const q = svc.validate(schema, rest);
  return { cursor: pq.cursor, q: { ...q, limit: pq.limit } };
}

function corsHeaders(req: Request, env: Env, path: string): Record<string, string> {
  const origin = req.headers.get('origin');
  // 1.92 OAuth：元数据 / 令牌 / 注册 / 撤销接口给任何来源（不带凭据；浏览器里的 MCP 客户端也要能走 OAuth）。授权页不开 CORS。
  if (path.startsWith('/.well-known/oauth-') || path === '/api/oauth/token' || path === '/api/oauth/register' || path === '/api/oauth/revoke') {
    return {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type, authorization, mcp-protocol-version',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-max-age': '600',
    };
  }
  // 公开只读接口：任何来源可读，不带凭据
  if (req.method === 'GET' && path.startsWith('/api/') && !path.startsWith('/api/admin') && !path.startsWith('/api/auth') && !path.startsWith('/api/oauth')) {
    return { 'access-control-allow-origin': '*' };
  }
  if (origin && allowedOrigins(env).includes(origin)) {
    return {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token, authorization, mcp-protocol-version, mcp-session-id',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'access-control-expose-headers': 'mcp-session-id, www-authenticate',
      'access-control-max-age': '600',
      vary: 'Origin',
    };
  }
  return {};
}

const isContentKey = (k: string): k is ContentKey => (CONTENT_KEYS as readonly string[]).includes(k);

type Ctx = { waitUntil(p: Promise<unknown>): void } | undefined;

async function route(req: Request, env: Env, url: URL, ctx?: Ctx): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const m = req.method;
  let match: RegExpExecArray | null;

  // ---------- 1.92 MCP OAuth：授权服务器元数据 / 授权页 / 令牌 / 注册 / 撤销 ----------
  if (path.startsWith('/.well-known/oauth-') || path.startsWith('/api/oauth/')) {
    const oa = await routeOAuth(req, env, path, url);
    if (oa) return oa;
  }

  // ---------- MCP ----------
  if (path === '/mcp') {
    checkOrigin(req, env); // 防 DNS rebinding
    // 站长环境令牌 = admin；L20 会员分层令牌（mcp_…）= 令牌的作用域，按令牌限流
    if (await verifyBearer(req, env)) return handleMcp(req, env);
    const member = await verifyMcpToken(req, env);
    if (member) {
      await rateLimit(env, 'mcp', String(member.tokenId), MCP_LIMITS.callsPerMinute, 60, 'MCP 调用太频繁，请稍后再试');
      return handleMcp(req, env, member);
    }
    // 1.92：OAuth 访问令牌（Claude 连接器等），按授权限流
    const oauth = await verifyOAuthToken(req, env, url);
    if (oauth) {
      await rateLimit(env, 'mcp', `oauth-${oauth.grantId}`, MCP_LIMITS.callsPerMinute, 60, 'MCP 调用太频繁，请稍后再试');
      return handleMcp(req, env, oauth);
    }
    // 401 + RFC 9728 的 resource_metadata：MCP 客户端据此发现授权服务器并发起 OAuth
    const hadToken = /^Bearer\s+\S/i.test(req.headers.get('authorization') ?? '');
    throw new HttpError(401, 'unauthorized', '需要有效的 Bearer token', { 'www-authenticate': bearerChallenge(url, hadToken ? 'invalid_token' : undefined) });
  }

  // ---------- L20 开放网络：Webmention / 订阅源 / 开放接口 / h-entry 页面 / 退订 ----------
  if (path.startsWith('/api/webmention') || path.startsWith('/api/feeds/') || path.startsWith('/api/open/')) {
    const open = await routeOpen(req, env, path, url, ctx);
    if (open) return open;
    throw new HttpError(404, 'not_found', '接口不存在');
  }

  // ---------- L21 运维：健康检查 / 版本 / 公开状态 / 客户端错误上报 ----------
  if (path === '/api/health' || path === '/api/version' || path === '/api/status' || path === '/api/errors') {
    const ops = await routeOps(req, env, path);
    if (ops) return ops;
  }

  // ---------- L24 即将发布（公开，只有标题与时间） ----------
  if (path === '/api/scheduled') {
    const ed = await routeEditorPublic(req, env, path);
    if (ed) return ed;
  }

  // ---------- L33 视觉杂志（公开：只有已发布期刊） ----------
  if (path === '/api/magazine' || path.startsWith('/api/magazine/')) {
    const mg = await routeMagazinePublic(req, env, path);
    if (mg) return mg;
  }

  // ---------- L34 视频与声音（公开：只有已发布作品） ----------
  if (path === '/api/av' || path.startsWith('/api/av/')) {
    const av = await routeAvPublic(req, env, path);
    if (av) return av;
  }

  // ---------- L35 沉浸式展厅（公开：只有已发布展厅） ----------
  if (path === '/api/halls' || path.startsWith('/api/halls/')) {
    const hl = await routeHallsPublic(req, env, path);
    if (hl) return hl;
  }
  // ---------- L36 摄影术语表（公开：只有已发布） ----------
  if (path === '/api/glossary' || path.startsWith('/api/glossary/')) {
    const r36 = await routePublicGlossary(req, env, path);
    if (r36) return r36;
  }
  // ---------- L37 修图前后对比（公开：只有已发布） ----------
  if (path === '/api/retouch' || path.startsWith('/api/retouch/')) {
    const r37 = await routePublicRetouch(req, env, path);
    if (r37) return r37;
  }
  // ---------- L38 拍摄清单（公开：只有已发布） ----------
  if (path === '/api/checklists' || path.startsWith('/api/checklists/')) {
    const r38 = await routePublicChecklists(req, env, path);
    if (r38) return r38;
  }
  // ---------- L39 照片日历（公开：只有已发布） ----------
  if (path === '/api/calendar' || path.startsWith('/api/calendar/')) {
    const r39 = await routePublicCalendar(req, env, path);
    if (r39) return r39;
  }
  // ---------- L40 课程笔记（公开：只有已发布） ----------
  if (path === '/api/courses' || path.startsWith('/api/courses/')) {
    const r40 = await routePublicCourses(req, env, path);
    if (r40) return r40;
  }
  // ---------- L41 作品点评（公开：只有已发布） ----------
  if (path === '/api/critique' || path.startsWith('/api/critique/')) {
    const r41 = await routePublicCritique(req, env, path);
    if (r41) return r41;
  }
  // ---------- L42 扫街路线（公开：只有已发布） ----------
  if (path === '/api/walks' || path.startsWith('/api/walks/')) {
    const r42 = await routePublicWalks(req, env, path);
    if (r42) return r42;
  }
  // ---------- L43 色彩研究（公开：只有已发布） ----------
  if (path === '/api/colors' || path.startsWith('/api/colors/')) {
    const r43 = await routePublicColors(req, env, path);
    if (r43) return r43;
  }
  // ---------- L44 摄影人访谈（公开：只有已发布） ----------
  if (path === '/api/interviews' || path.startsWith('/api/interviews/')) {
    const r44 = await routePublicInterviews(req, env, path);
    if (r44) return r44;
  }
  // ---------- L45 52 周挑战（公开：只有已发布） ----------
  if (path === '/api/challenges' || path.startsWith('/api/challenges/')) {
    const r45 = await routePublicChallenges(req, env, path);
    if (r45) return r45;
  }
  // ---------- L46 胶片记录（公开：只有已发布） ----------
  if (path === '/api/film' || path.startsWith('/api/film/')) {
    const r46 = await routePublicFilm(req, env, path);
    if (r46) return r46;
  }
  // ---------- L47 构图辅助线（公开：只有已发布） ----------
  if (path === '/api/composition' || path.startsWith('/api/composition/')) {
    const r47 = await routePublicComposition(req, env, path);
    if (r47) return r47;
  }
  // ---------- L48 投稿与展览征集（公开：只有已发布） ----------
  if (path === '/api/calls' || path.startsWith('/api/calls/')) {
    const r48 = await routePublicCalls(req, env, path);
    if (r48) return r48;
  }
  // ---------- L49 作品幕后（公开：只有已发布） ----------
  if (path === '/api/behind' || path.startsWith('/api/behind/')) {
    const r49 = await routePublicBehind(req, env, path);
    if (r49) return r49;
  }
  // ---------- L50 毕业作品集（公开：只有已发布） ----------
  if (path === '/api/portfolio' || path.startsWith('/api/portfolio/')) {
    const r50 = await routePublicPortfolio(req, env, path);
    if (r50) return r50;
  }
  // ---------- L51 兴趣圈子（公开：只有已发布） ----------
  if (path === '/api/circles' || path.startsWith('/api/circles/')) {
    const r51 = await routePublicCircles(req, env, path);
    if (r51) return r51;
  }
  // ---------- L52 问答区（公开：只有已发布） ----------
  if (path === '/api/qa' || path.startsWith('/api/qa/')) {
    const r52 = await routePublicQa(req, env, path);
    if (r52) return r52;
  }
  // ---------- L53 投票与小测验（公开：只有已发布） ----------
  if (path === '/api/polls' || path.startsWith('/api/polls/')) {
    const r53 = await routePublicPolls(req, env, path);
    if (r53) return r53;
  }
  // ---------- L54 关注与动态流（公开：只有已发布） ----------
  if (path === '/api/activity' || path.startsWith('/api/activity/')) {
    const r54 = await routePublicActivity(req, env, path);
    if (r54) return r54;
  }
  // ---------- L55 接龙写作（公开：只有已发布） ----------
  if (path === '/api/relay' || path.startsWith('/api/relay/')) {
    const r55 = await routePublicRelay(req, env, path);
    if (r55) return r55;
  }
  // ---------- L56 活动与聚会（公开：只有已发布） ----------
  if (path === '/api/meetups' || path.startsWith('/api/meetups/')) {
    const r56 = await routePublicMeetups(req, env, path);
    if (r56) return r56;
  }
  // ---------- L57 读书会（公开：只有已发布） ----------
  if (path === '/api/book-club' || path.startsWith('/api/book-club/')) {
    const r57 = await routePublicBookclub(req, env, path);
    if (r57) return r57;
  }
  // ---------- L58 话题广场（公开：只有已发布） ----------
  if (path === '/api/threads' || path.startsWith('/api/threads/')) {
    const r58 = await routePublicThreads(req, env, path);
    if (r58) return r58;
  }
  // ---------- L67 个人主页 2.0（公开：只有已发布） ----------
  if (path === '/api/profiles' || path.startsWith('/api/profiles/')) {
    const r67 = await routePublicProfiles(req, env, path);
    if (r67) return r67;
  }
  // ---------- L68 社区周刊（公开：只有已发布） ----------
  if (path === '/api/weekly' || path.startsWith('/api/weekly/')) {
    const r = await routePublicWeekly(req, env, path);
    if (r) return r;
  }
  // ---------- L69 链接分享（公开：只有已发布） ----------
  if (path === '/api/bookmarks' || path.startsWith('/api/bookmarks/')) {
    const r = await routePublicBookmarks(req, env, path);
    if (r) return r;
  }
  // ---------- L70 树洞（公开：只有已发布） ----------
  if (path === '/api/treehole' || path.startsWith('/api/treehole/')) {
    const r = await routePublicTreehole(req, env, path);
    if (r) return r;
  }
  // ---------- L71 互助交换（公开：只有已发布） ----------
  if (path === '/api/swap' || path.startsWith('/api/swap/')) {
    const r = await routePublicSwap(req, env, path);
    if (r) return r;
  }
  // ---------- L72 生活专栏（公开：只有已发布） ----------
  if (path === '/api/life' || path.startsWith('/api/life/')) {
    const r = await routePublicLife(req, env, path);
    if (r) return r;
  }
  // ---------- L73 社区守则与治理（公开：只有已发布） ----------
  if (path === '/api/guidelines' || path.startsWith('/api/guidelines/')) {
    const r = await routePublicGuidelines(req, env, path);
    if (r) return r;
  }
  // ---------- L74 习惯打卡（公开：只有已发布） ----------
  if (path === '/api/habits' || path.startsWith('/api/habits/')) {
    const r = await routePublicHabits(req, env, path);
    if (r) return r;
  }
  // ---------- L75 社区维基（公开：只有已发布） ----------
  if (path === '/api/wiki' || path.startsWith('/api/wiki/')) {
    const r = await routePublicWiki(req, env, path);
    if (r) return r;
  }
  // ---------- L76 同城与校园（公开：只有已发布） ----------
  if (path === '/api/local' || path.startsWith('/api/local/')) {
    const r = await routePublicLocal(req, env, path);
    if (r) return r;
  }
  // ---------- L77 每日一问（公开：只有已发布） ----------
  if (path === '/api/prompts' || path.startsWith('/api/prompts/')) {
    const r = await routePublicPrompts(req, env, path);
    if (r) return r;
  }
  // ---------- L78 推荐清单（公开：只有已发布） ----------
  if (path === '/api/lists' || path.startsWith('/api/lists/')) {
    const r = await routePublicLists(req, env, path);
    if (r) return r;
  }
  // ---------- L79 时间胶囊（公开：只有已发布） ----------
  if (path === '/api/capsule' || path.startsWith('/api/capsule/')) {
    const r = await routePublicCapsule(req, env, path);
    if (r) return r;
  }
  // ---------- L80 社区导航（公开：只有已发布） ----------
  if (path === '/api/explore' || path.startsWith('/api/explore/')) {
    const r = await routePublicExplore(req, env, path);
    if (r) return r;
  }
  // ---------- L82 笔友信（公开：只有已发布） ----------
  if (path === '/api/penpals' || path.startsWith('/api/penpals/')) {
    const r = await routePublicPenpals(req, env, path);
    if (r) return r;
  }
  // ---------- L83 观影追剧记录（公开：只有已发布） ----------
  if (path === '/api/watchlog' || path.startsWith('/api/watchlog/')) {
    const r = await routePublicWatchlog(req, env, path);
    if (r) return r;
  }
  // ---------- L84 游戏组队（公开：只有已发布） ----------
  if (path === '/api/squads' || path.startsWith('/api/squads/')) {
    const r = await routePublicSquads(req, env, path);
    if (r) return r;
  }
  // ---------- L85 心愿墙（公开：只有已发布） ----------
  if (path === '/api/wishes' || path.startsWith('/api/wishes/')) {
    const r = await routePublicWishes(req, env, path);
    if (r) return r;
  }
  // ---------- L86 线上自习室（公开：只有已发布） ----------
  if (path === '/api/study' || path.startsWith('/api/study/')) {
    const r = await routePublicStudy(req, env, path);
    if (r) return r;
  }
  // ---------- L87 趣味测验（公开：只有已发布） ----------
  if (path === '/api/quiz' || path.startsWith('/api/quiz/')) {
    const r = await routePublicQuiz(req, env, path);
    if (r) return r;
  }
  // ---------- L88 正反方辩论（公开：只有已发布） ----------
  if (path === '/api/debates' || path.startsWith('/api/debates/')) {
    const r = await routePublicDebate(req, env, path);
    if (r) return r;
  }
  // ---------- L89 新人引导（公开：只有已发布） ----------
  if (path === '/api/guides' || path.startsWith('/api/guides/')) {
    const r = await routePublicWelcome(req, env, path);
    if (r) return r;
  }
  // ---------- L90 年度回顾（公开：只有已发布） ----------
  if (path === '/api/years' || path.startsWith('/api/years/')) {
    const r = await routePublicYear(req, env, path);
    if (r) return r;
  }
  // ---------- L96 图书漂流（公开：只有已发布） ----------
  if (path === '/api/bookdrifts' || path.startsWith('/api/bookdrifts/')) {
    const r = await routePublicBookdrift(req, env, path);
    if (r) return r;
  }
  // ---------- L97 探店笔记（公开：只有已发布） ----------
  if (path === '/api/shopnotes' || path.startsWith('/api/shopnotes/')) {
    const r = await routePublicShopnotes(req, env, path);
    if (r) return r;
  }
  // ---------- L98 每周复盘（公开：只有已发布） ----------
  if (path === '/api/retro' || path.startsWith('/api/retro/')) {
    const r = await routePublicRetro(req, env, path);
    if (r) return r;
  }
  // ---------- L99 经验帖（公开：只有已发布） ----------
  if (path === '/api/howto' || path.startsWith('/api/howto/')) {
    const r = await routePublicHowto(req, env, path);
    if (r) return r;
  }
  // ---------- L100 里程碑墙（公开：只有已发布） ----------
  if (path === '/api/milestones' || path.startsWith('/api/milestones/')) {
    const r = await routePublicMilestones(req, env, path);
    if (r) return r;
  }
  // ---------- L101 学习搭子（公开：只有已发布） ----------
  if (path === '/api/studybuddy' || path.startsWith('/api/studybuddy/')) {
    const r = await routePublicStudybuddy(req, env, path);
    if (r) return r;
  }
  // ---------- L102 歌单分享（公开：只有已发布） ----------
  if (path === '/api/playlists' || path.startsWith('/api/playlists/')) {
    const r = await routePublicPlaylists(req, env, path);
    if (r) return r;
  }
  // ---------- L103 旅行小账（公开：只有已发布） ----------
  if (path === '/api/trips' || path.startsWith('/api/trips/')) {
    const r = await routePublicTrips(req, env, path);
    if (r) return r;
  }
  // ---------- L104 运动记录（公开：只有已发布） ----------
  if (path === '/api/fitness' || path.startsWith('/api/fitness/')) {
    const r = await routePublicFitness(req, env, path);
    if (r) return r;
  }
  // ---------- L105 养宠小记（公开：只有已发布） ----------
  if (path === '/api/pets' || path.startsWith('/api/pets/')) {
    const r = await routePublicPets(req, env, path);
    if (r) return r;
  }
  // ---------- L106 诗歌角（公开：只有已发布） ----------
  if (path === '/api/poems' || path.startsWith('/api/poems/')) {
    const r = await routePublicPoems(req, env, path);
    if (r) return r;
  }
  // ---------- L107 志愿与公益（公开：只有已发布） ----------
  if (path === '/api/volunteer' || path.startsWith('/api/volunteer/')) {
    const r = await routePublicVolunteer(req, env, path);
    if (r) return r;
  }
  // ---------- L108 实习求职经验（公开：只有已发布） ----------
  if (path === '/api/careers' || path.startsWith('/api/careers/')) {
    const r = await routePublicCareers(req, env, path);
    if (r) return r;
  }
  // ---------- L109 线下约局（公开：只有已发布） ----------
  if (path === '/api/pickup' || path.startsWith('/api/pickup/')) {
    const r = await routePublicPickup(req, env, path);
    if (r) return r;
  }
  // ---------- L114 代码片段（公开：只有已发布） ----------
  if (path === '/api/snippets' || path.startsWith('/api/snippets/')) {
    const r = await routePublicSnippets(req, env, path);
    if (r) return r;
  }
  // ---------- L115 今日所学（公开：只有已发布） ----------
  if (path === '/api/til' || path.startsWith('/api/til/')) {
    const r = await routePublicTil(req, env, path);
    if (r) return r;
  }
  // ---------- L116 我的开发环境（公开：只有已发布） ----------
  if (path === '/api/uses' || path.startsWith('/api/uses/')) {
    const r = await routePublicUses(req, env, path);
    if (r) return r;
  }
  // ---------- L117 事故复盘（公开：只有已发布） ----------
  if (path === '/api/postmortems' || path.startsWith('/api/postmortems/')) {
    const r = await routePublicPostmortems(req, env, path);
    if (r) return r;
  }
  // ---------- L118 开源新手任务板（公开：只有已发布） ----------
  if (path === '/api/good-first' || path.startsWith('/api/good-first/')) {
    const r = await routePublicGoodfirst(req, env, path);
    if (r) return r;
  }
  // ---------- L119 论文共读（公开：只有已发布） ----------
  if (path === '/api/papers' || path.startsWith('/api/papers/')) {
    const r = await routePublicPapers(req, env, path);
    if (r) return r;
  }
  // @content:wk-public — L36+ 内容栏目挂载点（scaffold）

  // ---------- L31 ActivityPub 只读试验（WebFinger / Actor / Outbox） ----------
  const ap = await routeAp(req, env, path, url);
  if (ap) return ap;
  // ---------- 公开接口 ----------
  if (m === 'GET' || m === 'HEAD') {
    if (path === '/api/posts') {
      const { cursor, q } = pageParams(url, listQuerySchema.omit({ status: true }));
      return json(await svc.listPosts(env, { ...q, cursor }), { headers: PUBLIC_CACHE });
    }
    if (path === '/api/posts/index') {
      const idx = await svc.postIndex(env);
      const etag = `"${idx.version}"`;
      const headers = { ...INDEX_CACHE, etag };
      if ((req.headers.get('if-none-match') ?? '').split(',').some((t) => t.trim().replace(/^W\//, '') === etag)) return new Response(null, { status: 304, headers });
      return new Response(m === 'HEAD' ? null : idx.body, { headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } });
    }
    if ((match = /^\/api\/posts\/([^/]+)$/.exec(path))) {
      return json(await svc.getPost(env, decodeURIComponent(match[1]!)), { headers: PUBLIC_CACHE });
    }
    if (path === '/api/tags') return json({ tags: await svc.listTags(env) }, { headers: PUBLIC_CACHE });
    if (path === '/api/categories') return json({ categories: await svc.listCategories(env) }, { headers: PUBLIC_CACHE });
    if (path === '/api/search-index') return json({ posts: await svc.searchIndex(env) }, { headers: PUBLIC_CACHE });
    if (path === '/api/quotes') return json(await svc.listQuotes(env), { headers: PUBLIC_CACHE });
    if (path === '/api/search') return json(await svc.searchPosts(env, url.searchParams.get('q') ?? '', { tag: url.searchParams.get('tag'), year: url.searchParams.get('year') }), { headers: PUBLIC_CACHE });
    if ((match = /^\/api\/content\/([a-z]+)$/.exec(path)) && isContentKey(match[1]!)) return json({ items: await svc.getContent(env, match[1]) }, { headers: PUBLIC_CACHE });
    if (path === '/api/guestbook') return json(await svc.listGuestbook(env, { status: 'approved' }), { headers: NO_STORE });
    if (path === '/api/profile') return json(await svc.getProfile(env), { headers: PUBLIC_CACHE });
    if (path === '/api/settings') return json(await svc.getSettings(env), { headers: PUBLIC_CACHE });
    if ((match = /^\/api\/(images\/.+)$/.exec(path))) return serveImage(env, match[1]!);
    if ((match = /^\/api\/(audio\/.+)$/.exec(path))) return serveAudio(env, match[1]!, req);
  }

  // ---------- 社区（好朋友 / 便利贴 / 在线 / 上传 / 节日 / 项目） ----------
  if (m === 'POST') checkOrigin(req, env);
  // ---------- L22 账号安全与隐私中心（会员 Bearer；写操作校验 Origin） ----------
  if (path.startsWith('/api/security/')) {
    if (m !== 'GET' && m !== 'HEAD') checkOrigin(req, env);
    const sec = await routeSecurity(req, env, path, url, () => readJson(req, 64 * 1024));
    if (sec) return sec;
    throw new HttpError(404, 'not_found', '接口不存在');
  }
  // ---------- 社交（L15）：用户主页 / 关注 / 拉黑 / 收藏 / 通知；所有写方法都校验 Origin ----------
  if (path.startsWith('/api/social/')) {
    if (m !== 'GET' && m !== 'HEAD') checkOrigin(req, env);
    // 投稿正文（长文最多 2 万字 + 影集 30 张图的元数据）需要比社交接口更大的请求体上限
    // L20 订阅 / MCP 令牌 / AI 建议 / 项目 GitHub 卡片
    // L31 AI 创作台 2.0（预算 + 新的建议类型）在 L20 路由之前
    const ais = await routeAiStudioSocial(req, env, path.slice('/api/social'.length), () => readJson(req, 64 * 1024));
    if (ais) return ais;
    const os = await routeOpenSocial(req, env, path.slice('/api/social'.length), url, () => readJson(req, path.startsWith('/api/social/ai/') ? 64 * 1024 : 16 * 1024));
    if (os) return os;
    const social = await routeSocial(req, env, path, url, () => readJson(req, path.startsWith('/api/social/works') ? 128 * 1024 : 16 * 1024));
    if (social) return social;
    throw new HttpError(404, 'not_found', '接口不存在');
  }
  const reactions = await routeReactions(req, env, path, () => readJson(req, 1024));
  if (reactions) return reactions;
  const comments = await routeComments(req, env, path, () => readJson(req, 8 * 1024));
  if (comments) return comments;
  const community = await communityPublic(req, env, path, url, () => readJson(req, 16 * 1024));
  if (community) return community;

  if (path === '/api/guestbook' && m === 'POST') {
    checkOrigin(req, env);
    // L95：留言板按 IP 限速（IP 只存加盐哈希），防止一个人刷满待审队列
    await rateLimit(env, 'guestbook', await ipKey(req, env), svc.GUESTBOOK_RATE.limit, svc.GUESTBOOK_RATE.windowSec, '留言太频繁啦，10 分钟后再来');
    return json(await svc.createGuestbook(env, await readJson(req)), { status: 201, headers: NO_STORE });
  }

  // ---------- 登录 ----------
  if (path === '/api/auth/login' && m === 'POST') {
    checkOrigin(req, env);
    return handleLogin(req, env, { secondFactor: adminTotpEnabled, audit: adminAudit(req, env) });
  }
  // L22：管理员二次验证（登录第二步）
  if (path === '/api/auth/2fa' && m === 'POST') {
    checkOrigin(req, env);
    return handleSecondFactor(req, env, await readJson(req, 4096));
  }
  if (path === '/api/auth/logout' && m === 'POST') {
    checkOrigin(req, env);
    return handleLogout(env);
  }
  if (path === '/api/auth/session' && m === 'GET') {
    const s = await readSession(req, env);
    return json(s ? { authenticated: true, csrfToken: s.csrf, expiresAt: new Date(s.exp * 1000).toISOString() } : { authenticated: false }, { headers: NO_STORE });
  }

  // ---------- 后台接口 ----------
  if (path.startsWith('/api/admin/')) {
    checkOrigin(req, env);
    const authCtx = await requireAdmin(req, env);
    const sub = path.slice('/api/admin'.length);
    // L16 社区审核队列 / 操作 / 审核日志 / 社区规则
    const ugcAdmin = await routeAdminUgc(req, env, sub, url, () => readJson(req, 16 * 1024), authCtx.kind === 'token' ? 'token' : 'admin');
    if (ugcAdmin) return ugcAdmin;
    // L17 话题 / 精选创作者 / 认证 / 摄影活动
    const discAdmin = await routeAdminDiscovery(req, env, sub, () => readJson(req, 16 * 1024));
    if (discAdmin) return discAdmin;
    const studioAdmin = await routeAdminStudio(req, env, sub);
    if (studioAdmin) return studioAdmin;
    // L19 活动聊天室配置 / 私信举报快照
    const dmAdmin = await routeAdminDm(req, env, sub, () => readJson(req, 8 * 1024));
    if (dmAdmin) return dmAdmin;
    // L20 Webmention 审核 / 外发、站点角色、AI 开关
    const aiAdmin = await routeAiStudioAdmin(req, env, sub, () => readJson(req, 8 * 1024));
    if (aiAdmin) return aiAdmin;
    // L33–L58 内容栏目（1.63：按 content-registry 表分发；请求体上限见 @blog/core/content-sections 的 kb）
    for (const c of CONTENT_ADMIN) {
      const r = await c.route(req, env, sub, () => readJson(req, c.kb * 1024));
      if (r) return r;
    }
    // @content:wk-admin — L36+ 内容栏目挂载点（scaffold）
    const openAdmin = await routeAdminOpen(req, env, sub, url, () => readJson(req, 8 * 1024), ctx);
    if (openAdmin) return openAdmin;
    // L21 运行状态 / 错误事件 / 手动健康检查
    const opsAdmin = await routeAdminOps(req, env, sub, url);
    if (opsAdmin) return opsAdmin;
    // L24 内容编辑器 2.0：草稿 / 定时发布 / 媒体库 / 模板（草稿正文最多 20 万字符）
    const edAdmin = await routeAdminEditor(req, env, sub, url, () => readJson(req, 512 * 1024));
    if (edAdmin) return edAdmin;
    // L22 管理员二次验证
    // 1.92 已连接的 MCP 应用（OAuth 授权）：列表 / 撤销
    const oauthAdmin = await routeAdminOAuth(req, env, sub, url);
    if (oauthAdmin) return oauthAdmin;
    // L112 自动开发日志：关注的仓库 / 现在检查 / 手动生成草稿
    const devlogAdmin = await routeAdminDevlog(req, env, sub, () => readJson(req, 4096));
    if (devlogAdmin) return devlogAdmin;
    const secAdmin = await routeAdminSecurity(req, env, sub, url, () => readJson(req, 4096));
    if (secAdmin) return secAdmin;
    if (sub === '/posts' && m === 'GET') {
      const { cursor, q } = pageParams(url, listQuerySchema);
      return json(await svc.listPosts(env, { ...q, cursor, includeDrafts: true }), { headers: NO_STORE });
    }
    if (sub === '/posts' && m === 'POST') {
      const post = await svc.createPost(env, await readJson(req));
      // L31 Webhook：新发布的文章排队 post.published（失败不影响发布）
      if (post.status === 'published') await dispatchEvent(env, 'post.published', { slug: post.slug, title: post.title, summary: post.summary ?? '', publishedAt: post.publishedAt ?? null }).catch(() => 0);
      return json(post, { status: 201, headers: NO_STORE });
    }
    if ((match = /^\/posts\/([^/]+)\/publish$/.exec(sub)) && m === 'POST') {
      const body = (await readJson(req)) as { published?: unknown };
      return json(await svc.setPublished(env, decodeURIComponent(match[1]!), body.published !== false), { headers: NO_STORE });
    }
    if ((match = /^\/posts\/([^/]+)$/.exec(sub))) {
      const slug = decodeURIComponent(match[1]!);
      if (m === 'GET') return json(await svc.getPost(env, slug, { includeDrafts: true }), { headers: NO_STORE });
      if (m === 'PATCH' || m === 'PUT') return json(await svc.updatePost(env, slug, await readJson(req)), { headers: NO_STORE });
      if (m === 'DELETE') return json(await svc.deletePost(env, slug), { headers: NO_STORE });
    }
    if (sub === '/profile') {
      if (m === 'GET') return json(await svc.getProfile(env), { headers: NO_STORE });
      if (m === 'PATCH' || m === 'PUT') return json(await svc.updateProfile(env, await readJson(req)), { headers: NO_STORE });
    }
    if (sub === '/settings') {
      if (m === 'GET') return json(await svc.getSettings(env), { headers: NO_STORE });
      if (m === 'PATCH' || m === 'PUT') return json(await svc.updateSettings(env, await readJson(req)), { headers: NO_STORE });
    }
    if ((match = /^\/content\/([a-z]+)$/.exec(sub)) && isContentKey(match[1]!)) {
      if (m === 'GET') return json({ items: await svc.getContent(env, match[1]) }, { headers: NO_STORE });
      if (m === 'PUT') {
        const body = (await readJson(req)) as { items?: unknown };
        return json({ items: await svc.setContent(env, match[1], body?.items) }, { headers: NO_STORE });
      }
    }
    if (sub === '/guestbook' && m === 'GET') {
      const st = url.searchParams.get('status');
      const status = st === 'pending' || st === 'approved' || st === 'hidden' ? st : 'all';
      return json(await svc.listGuestbook(env, { status, limit: 500 }), { headers: NO_STORE });
    }
    if ((match = /^\/guestbook\/(\d+)$/.exec(sub)) && m === 'POST') {
      const body = (await readJson(req)) as { action?: unknown };
      return json(await svc.moderateGuestbook(env, { id: Number(match[1]), action: body?.action }), { headers: NO_STORE });
    }
    if (sub === '/images' && m === 'POST') return json(await uploadFromRequest(env, req), { status: 201, headers: NO_STORE });
    if (sub === '/audio' && m === 'POST') return json(await uploadAudioFromRequest(env, req), { status: 201, headers: NO_STORE });
    const adminComments = await routeAdminComments(req, env, sub, url, () => readJson(req));
    if (adminComments) return adminComments;
    const admin = await communityAdmin(req, env, sub, () => readJson(req));
    if (admin) return admin;
    throw new HttpError(404, 'not_found', '接口不存在');
  }

  throw new HttpError(404, 'not_found', '接口不存在');
}

export default {
  async fetch(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const cors = corsHeaders(req, env, path);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let res: Response;
    try {
      res = await route(req, env, url, ctx);
    } catch (e) {
      // L21：未处理异常（以及 5xx 的 HttpError）→ 结构化日志 + 错误事件（waitUntil，不拖慢响应）
      if (!(e instanceof HttpError) || e.status >= 500) reportUnhandled(env, req, e, ctx);
      res = errorResponse(e, true);
    }
    // WebSocket 升级（L19 私信实时层）：101 响应原样返回，不能重新包装（会丢掉 webSocket）
    if (res.status === 101) return res;
    res = withSecurityHeaders(res);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  },
  // 定时任务（wrangler.jsonc triggers.crons，每 15 分钟）：L20 Webmention 重试验证 + 邮件摘要
  // L22：security = 清理过期 challenge / 超期安全记录 + 清除冷静期已满的注销账号
  // L21：每次触发先记录健康检查，再跑各个任务；每个任务的最近一次运行写进 ops_runs（状态页显示）
  // L112：devlog = 每小时看一次关注仓库的新 Release，生成开发日志草稿（只存草稿）
  async scheduled(_c: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(scheduledOps(env, { open: () => scheduledOpen(env), security: async () => { const r = await scheduledSecurity(env); await scheduledOAuth(env); return r; }, editor: () => scheduledEditor(env), webhooks: () => scheduledWebhooks(env), devlog: () => scheduledDevlog(env) }));
  },
} satisfies ExportedHandler<Env>;
