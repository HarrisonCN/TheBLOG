/**
 * 1.63：26 个内容栏目（1.33–1.58）的站长路由表。
 * 栏目元数据（名称、接口路径、返回字段名、请求体上限）在 @blog/core/content-sections，这里把每个栏目接到它自己的 routeAdmin。
 * index.ts 按这张表依次分发 /api/admin/<api>…；MCP 的 list / get / upsert / delete_content 也走同一个 routeAdmin，
 * 所以 HTTP 与 MCP 的校验、存储逻辑只有一份。
 */
import { CONTENT_SECTIONS, type ContentSectionKey } from '@blog/core/content-sections';
import type { Env } from './env';
import { routeAdminMagazine } from './magazine';
import { routeAdminAv } from './av';
import { routeAdminHalls } from './halls';
import { routeAdmin as glossary } from './glossary';
import { routeAdmin as retouch } from './retouch';
import { routeAdmin as checklists } from './checklists';
import { routeAdmin as calendar } from './calendar';
import { routeAdmin as courses } from './courses';
import { routeAdmin as critique } from './critique';
import { routeAdmin as walks } from './walks';
import { routeAdmin as colors } from './colors';
import { routeAdmin as interviews } from './interviews';
import { routeAdmin as challenges } from './challenges';
import { routeAdmin as film } from './film';
import { routeAdmin as composition } from './composition';
import { routeAdmin as calls } from './calls';
import { routeAdmin as behind } from './behind';
import { routeAdmin as portfolio } from './portfolio';
import { routeAdmin as circles } from './circles';
import { routeAdmin as qa } from './qa';
import { routeAdmin as polls } from './polls';
import { routeAdmin as activity } from './activity';
import { routeAdmin as relay } from './relay';
import { routeAdmin as meetups } from './meetups';
import { routeAdmin as bookclub } from './bookclub';
import { routeAdmin as threads } from './threads';
import { routeAdmin as profiles } from './profiles';
import { routeAdmin as weekly } from './weekly';
import { routeAdmin as bookmarks } from './bookmarks';
import { routeAdmin as treehole } from './treehole';
import { routeAdmin as swap } from './swap';
import { routeAdmin as life } from './life';
import { routeAdmin as guidelines } from './guidelines';
import { routeAdmin as habits } from './habits';
import { routeAdmin as wiki } from './wiki';
import { routeAdmin as local } from './local';
import { routeAdmin as prompts } from './prompts';
import { routeAdmin as lists } from './lists';
import { routeAdmin as capsule } from './capsule';
import { routeAdmin as explore } from './explore';
import { routeAdmin as penpals } from './penpals';
import { routeAdmin as watchlog } from './watchlog';
import { routeAdmin as squads } from './squads';
import { routeAdmin as wishes } from './wishes';
import { routeAdmin as study } from './study';
import { routeAdmin as quiz } from './quiz';
import { routeAdmin as debate } from './debate';
import { routeAdmin as welcome } from './welcome';
import { routeAdmin as year } from './year';
import { routeAdmin as bookdrift } from './bookdrift';
import { routeAdmin as shopnotes } from './shopnotes';
import { routeAdmin as retro } from './retro';
import { routeAdmin as howto } from './howto';
import { routeAdmin as milestones } from './milestones';
import { routeAdmin as studybuddy } from './studybuddy';
import { routeAdmin as playlists } from './playlists';
import { routeAdmin as trips } from './trips';
import { routeAdmin as fitness } from './fitness';
import { routeAdmin as pets } from './pets';
import { routeAdmin as poems } from './poems';
import { routeAdmin as volunteer } from './volunteer';
import { routeAdmin as careers } from './careers';
import { routeAdmin as pickup } from './pickup';
import { routeAdmin as snippets } from './snippets';
import { routeAdmin as til } from './til';
import { routeAdmin as uses } from './uses';
import { routeAdmin as postmortems } from './postmortems';
import { routeAdmin as goodfirst } from './goodfirst';
import { routeAdmin as papers } from './papers';

export type AdminRoute = (req: Request, env: Env, sub: string, body: () => Promise<unknown>) => Promise<Response | null>;

const ROUTES: Record<ContentSectionKey, AdminRoute> = {
  magazine: routeAdminMagazine,
  av: routeAdminAv,
  hall: routeAdminHalls,
  glossary,
  retouch,
  checklist: checklists,
  calendar,
  course: courses,
  critique,
  walk: walks,
  color: colors,
  interview: interviews,
  challenge: challenges,
  film,
  composition,
  call: calls,
  behind,
  portfolio,
  circles,
  qa,
  polls,
  activity,
  relay,
  meetups,
  bookclub,
  threads,
  profiles,
  weekly,
  bookmarks,
  treehole,
  swap,
  life,
  guidelines,
  habits,
  wiki,
  local,
  prompts,
  lists,
  capsule,
  explore,
  penpals,
  watchlog,
  squads,
  wishes,
  study,
  quiz,
  debate,
  welcome,
  year,
  bookdrift,
  shopnotes,
  retro,
  howto,
  milestones,
  studybuddy,
  playlists,
  trips,
  fitness,
  pets,
  poems,
  volunteer,
  careers,
  pickup,
  snippets,
  til,
  uses,
  postmortems,
  goodfirst,
  papers,
};

/** 按上线顺序（与 CONTENT_SECTIONS 一致）。 */
export const CONTENT_ADMIN = CONTENT_SECTIONS.map((s) => ({ ...s, route: ROUTES[s.key] }));
