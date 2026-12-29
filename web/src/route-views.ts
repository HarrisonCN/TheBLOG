/**
 * 1.60：内容栏目（1.33–1.58 的 26 个）的页面视图按路由懒加载，不再随 render.ts 打进首屏
 * （以前每个栏目约 +2 KB gzip，见 docs/architecture-followups.md）。
 *
 * renderRoute 仍是同步函数：调用方先 await loadRouteView(route) 再渲染——
 * main.ts 与取数据并行加载，预渲染与单测一次性 loadAllRouteViews()。
 * 漏了加载时 view() 直接报错，而不是悄悄渲染空页面。
 */
import type { Route } from './render';

export const VIEW_LOADERS = {
  magazine: () => import('./magazine-view'),
  av: () => import('./av-view'),
  hall: () => import('./hall-view'),
  glossary: () => import('./glossary-view'),
  retouch: () => import('./retouch-view'),
  checklist: () => import('./checklist-view'),
  calendar: () => import('./calendar-view'),
  course: () => import('./course-view'),
  critique: () => import('./critique-view'),
  walk: () => import('./walk-view'),
  color: () => import('./color-view'),
  interview: () => import('./interview-view'),
  challenge: () => import('./challenge-view'),
  film: () => import('./film-view'),
  composition: () => import('./composition-view'),
  call: () => import('./call-view'),
  behind: () => import('./behind-view'),
  portfolio: () => import('./portfolio-view'),
  circles: () => import('./circles-view'),
  qa: () => import('./qa-view'),
  polls: () => import('./polls-view'),
  activity: () => import('./activity-view'),
  relay: () => import('./relay-view'),
  meetups: () => import('./meetups-view'),
  bookclub: () => import('./bookclub-view'),
  threads: () => import('./threads-view'),
  profiles: () => import('./profiles-view'),
  weekly: () => import('./weekly-view'),
  bookmarks: () => import('./bookmarks-view'),
  treehole: () => import('./treehole-view'),
  swap: () => import('./swap-view'),
  life: () => import('./life-view'),
  guidelines: () => import('./guidelines-view'),
  habits: () => import('./habits-view'),
  wiki: () => import('./wiki-view'),
  local: () => import('./local-view'),
  prompts: () => import('./prompts-view'),
  lists: () => import('./lists-view'),
  capsule: () => import('./capsule-view'),
  explore: () => import('./explore-view'),
  penpals: () => import('./penpals-view'),
  watchlog: () => import('./watchlog-view'),
  squads: () => import('./squads-view'),
  wishes: () => import('./wishes-view'),
  study: () => import('./study-view'),
  quiz: () => import('./quiz-view'),
  debate: () => import('./debate-view'),
  welcome: () => import('./welcome-view'),
  year: () => import('./year-view'),
  bookdrift: () => import('./bookdrift-view'),
  shopnotes: () => import('./shopnotes-view'),
  retro: () => import('./retro-view'),
  howto: () => import('./howto-view'),
  milestones: () => import('./milestones-view'),
  studybuddy: () => import('./studybuddy-view'),
  playlists: () => import('./playlists-view'),
  trips: () => import('./trips-view'),
  fitness: () => import('./fitness-view'),
  pets: () => import('./pets-view'),
  poems: () => import('./poems-view'),
  volunteer: () => import('./volunteer-view'),
  careers: () => import('./careers-view'),
  pickup: () => import('./pickup-view'),
  snippets: () => import('./snippets-view'),
  til: () => import('./til-view'),
  uses: () => import('./uses-view'),
  postmortems: () => import('./postmortems-view'),
  goodfirst: () => import('./goodfirst-view'),
  papers: () => import('./papers-view'),
};
export type ViewKey = keyof typeof VIEW_LOADERS;
export type Views = { [K in ViewKey]: Awaited<ReturnType<(typeof VIEW_LOADERS)[K]>> };

/** 路由名 → 视图模块（列表页与详情页共用一个模块）。 */
export const ROUTE_VIEW: Partial<Record<Route['name'], ViewKey>> = {
  magazine: 'magazine', issue: 'magazine',
  avlist: 'av', av: 'av',
  halls: 'hall', hall: 'hall',
  glossary: 'glossary', term: 'glossary',
  retouch: 'retouch', retouchcase: 'retouch',
  checklists: 'checklist', checklist: 'checklist',
  calendar: 'calendar', calendarmonth: 'calendar',
  courses: 'course', course: 'course',
  critique: 'critique', critiquework: 'critique',
  walks: 'walk', walk: 'walk',
  colors: 'color', colorstudy: 'color',
  interviews: 'interview', interview: 'interview',
  challenges: 'challenge', challenge: 'challenge',
  film: 'film', filmroll: 'film',
  composition: 'composition', compositionstudy: 'composition',
  calls: 'call', call: 'call',
  behind: 'behind', behindwork: 'behind',
  portfolio: 'portfolio', portfolioset: 'portfolio',
  circles: 'circles', circle: 'circles',
  qa: 'qa', question: 'qa',
  polls: 'polls', poll: 'polls',
  activity: 'activity', stream: 'activity',
  relay: 'relay', relaystory: 'relay',
  meetups: 'meetups', meetup: 'meetups',
  bookclub: 'bookclub', clubbook: 'bookclub',
  threads: 'threads', thread: 'threads',
  profiles: 'profiles', memberprofile: 'profiles',
  weekly: 'weekly', weeklyissue: 'weekly',
  bookmarks: 'bookmarks', bookmark: 'bookmarks',
  treehole: 'treehole', treenote: 'treehole',
  swap: 'swap', swapitem: 'swap',
  life: 'life', lifepost: 'life',
  guidelines: 'guidelines', guideline: 'guidelines',
  habits: 'habits', habit: 'habits',
  wiki: 'wiki', wikientry: 'wiki',
  local: 'local', localboard: 'local',
  prompts: 'prompts', dailyprompt: 'prompts',
  lists: 'lists', reclist: 'lists',
  capsules: 'capsule', capsuleletter: 'capsule',
  explore: 'explore', exploreroute: 'explore',
  penpals: 'penpals', penletter: 'penpals',
  watchlog: 'watchlog', watchitem: 'watchlog',
  squads: 'squads', squaditem: 'squads',
  wishes: 'wishes', wishitem: 'wishes',
  study: 'study', studyroom: 'study',
  quiz: 'quiz', quizset: 'quiz',
  debates: 'debate', debateitem: 'debate',
  welcome: 'welcome', welcomeitem: 'welcome',
  year: 'year', yearitem: 'year',
  bookdrift: 'bookdrift', bookdriftitem: 'bookdrift',
  shopnotes: 'shopnotes', shopnoteitem: 'shopnotes',
  retro: 'retro', retroitem: 'retro',
  howto: 'howto', howtoitem: 'howto',
  milestones: 'milestones', milestoneitem: 'milestones',
  studybuddy: 'studybuddy', studybuddyitem: 'studybuddy',
  playlists: 'playlists', playlistsitem: 'playlists',
  trips: 'trips', tripsitem: 'trips',
  fitness: 'fitness', fitnessitem: 'fitness',
  pets: 'pets', petsitem: 'pets',
  poems: 'poems', poemsitem: 'poems',
  volunteer: 'volunteer', volunteeritem: 'volunteer',
  careers: 'careers', careersitem: 'careers',
  pickup: 'pickup', pickupitem: 'pickup',
  snippets: 'snippets', snippetitem: 'snippets',
  til: 'til', tilitem: 'til',
  uses: 'uses', usesitem: 'uses',
  postmortems: 'postmortems', postmortemsitem: 'postmortems',
  goodfirst: 'goodfirst', goodfirstitem: 'goodfirst',
  papers: 'papers', papersitem: 'papers',
};

const loaded: Partial<Views> = {};
const pending = new Map<ViewKey, Promise<unknown>>();

export function loadView<K extends ViewKey>(k: K): Promise<Views[K]> {
  const ready = loaded[k];
  if (ready) return Promise.resolve(ready as Views[K]);
  let p = pending.get(k);
  if (!p) {
    p = VIEW_LOADERS[k]().then(
      (m) => {
        (loaded as Record<string, unknown>)[k] = m;
        return m;
      },
      (e: unknown) => {
        pending.delete(k); // 网络抖动：下次导航重试
        throw e;
      },
    );
    pending.set(k, p);
  }
  return p as Promise<Views[K]>;
}

/**
 * L96：非内容栏目的大视图也按路由懒加载，给首屏 JS 195 KB 腾空间（预算不调高）。
 * 目前是摄影工具页（曝光 / 景深 / 黄金时刻 / EXIF 查看器）；和内容栏目分开登记，不算栏目。
 */
export const TOOL_LOADERS = {
  phototools: () => import('./photo-tools-view'),
  foryou: () => import('./foryou-view'),
  dev: () => import('./dev-view'),
};
export type ToolKey = keyof typeof TOOL_LOADERS;
export type Tools = { [K in ToolKey]: Awaited<ReturnType<(typeof TOOL_LOADERS)[K]>> };
export const TOOL_ROUTE: Partial<Record<Route['name'], ToolKey>> = { exposure: 'phototools', dof: 'phototools', goldenhour: 'phototools', exifviewer: 'phototools', foryou: 'foryou', dev: 'dev' };
const toolsLoaded: Partial<Tools> = {};
const toolsPending = new Map<ToolKey, Promise<unknown>>();
function loadTool(k: ToolKey): Promise<unknown> {
  if (toolsLoaded[k]) return Promise.resolve(toolsLoaded[k]);
  let p = toolsPending.get(k);
  if (!p) {
    p = TOOL_LOADERS[k]().then(
      (m) => {
        (toolsLoaded as Record<string, unknown>)[k] = m;
        return m;
      },
      (e: unknown) => {
        toolsPending.delete(k);
        throw e;
      },
    );
    toolsPending.set(k, p);
  }
  return p;
}
/** renderRoute 内部用：工具视图还没加载说明调用方漏了 await loadRouteView(route)。 */
export function toolView<K extends ToolKey>(k: K): Tools[K] {
  const m = toolsLoaded[k];
  if (!m) throw new Error(`页面视图「${k}」还没加载：渲染前先 await loadRouteView(route)`);
  return m as Tools[K];
}

/** 渲染这个路由之前调用；不需要懒加载视图的路由立即返回。 */
export async function loadRouteView(route: Pick<Route, 'name'>): Promise<void> {
  const k = ROUTE_VIEW[route.name];
  if (k) await loadView(k);
  const t = TOOL_ROUTE[route.name];
  if (t) await loadTool(t);
}

/** 预渲染与单测：一次加载全部视图，之后 renderRoute 对任何路由都能同步渲染。 */
export async function loadAllRouteViews(): Promise<void> {
  await Promise.all([...(Object.keys(VIEW_LOADERS) as ViewKey[]).map((k) => loadView(k)), ...(Object.keys(TOOL_LOADERS) as ToolKey[]).map((k) => loadTool(k))]);
}

export function routeViewReady(route: Pick<Route, 'name'>): boolean {
  const k = ROUTE_VIEW[route.name];
  const t = TOOL_ROUTE[route.name];
  return (!k || loaded[k] !== undefined) && (!t || toolsLoaded[t] !== undefined);
}

/** renderRoute 内部用：视图还没加载说明调用方漏了 await loadRouteView(route)。 */
export function view<K extends ViewKey>(k: K): Views[K] {
  const m = loaded[k];
  if (!m) throw new Error(`页面视图「${k}」还没加载：渲染前先 await loadRouteView(route)`);
  return m as Views[K];
}
