/**
 * 纯函数视图：浏览器与构建期预渲染（Node）共用，输出 HTML 字符串。
 * 版式参考 Hexo Butterfly 的信息结构（全屏首图、左右交替的文章卡片、右侧栏、归档时间线……），
 * 样式与代码均为本仓库原创。所有用户数据都经过 escapeHtml；正文经过安全的 Markdown 渲染器。
 *
 * <usa-*> 标签来自 Motionary：预渲染时它们只是普通元素（里面放可读的回退内容），
 * 浏览器端由 usa.ts 按需加载对应的组件定义。
 */
import { escapeHtml as e, plainText, renderMarkdown, safeHref } from './markdown';
import { festivalIcon, icon, SOCIAL_ICON, stripEmoji } from './icons';
import type { Album, CategoryCount, Favorite, Friend, GuestbookEntry, Post, PostSummary, Profile, Settings, SiteData, TagCount } from './types';
import { activeFestival, type Festival, type Project, type PublicMember, type StickyNote } from './demo/community-types';
import { REACTIONS } from './reactions-core';
import { noteTextHtml } from './note-style-view';
import { DEFAULT_NOTE_STYLE, EFFECT_LABELS, FONT_LABELS, INK_PRESETS, NOTE_EFFECTS, NOTE_FONTS, NOTE_SIZES, SIZE_LABELS } from '@blog/core/note-style';
import { ESSAY_LAYOUT_LABEL, type Essay } from '@blog/core/essay-core';
import { credentialsHtml, exifStripHtml, shotNotesHtml } from './essay-view';
import type { ChangelogEntry, GearItem, NowItem, Repo, ShelfItem, TimelineItem, Work } from './sections';
export { rssXml, jsonFeed } from './sections';
// L20：构建期生成 Atom / 每个创作者·话题·项目的订阅源、分享卡片（prerender 用；客户端不引用会被摇树去掉）
import { badgeHtml, presetGallery } from './badge-view';
import { archiveCalendar, relatedPosts, seriesOf } from './post-extras';
import { dailyWork, dotsPath, mapPoints, project } from './photo-map';
import { changelogPage, gearPage, homeSections, nowPage, opensourcePage, searchPage, shelfPage, statsPage, subscribePage, timelinePage, worksPage } from './sections-view';
import { sectionIndex } from './site-map';
// L23：预渲染 / sitemap 的固定路由来自栏目注册表
export { noindexRoute, sitemapRoutes } from './site-map';
import { drawerGroups, essaysPage, navMenus, sectionLanding, sectionsPage, seriesPage } from './site-map-view';
import { previewShell, scheduledShell } from './editor-view';
import { essayChapters, isMonthKey, seriesNameOk } from './series-core';
// L25：预渲染用（系列详情 / 月度合集逐页输出）
export { buildSeries, monthlyGroups } from './series-core';
// L27：预渲染用（年度书影音逐年输出）
export { shelfYears } from '@blog/core/reading-core';
import { monthlyPage, monthPage, seriesDetailPage } from './series-view';
import { quotesPage, readingListPage, shelfYearPage } from './reading-view';
import type { QuoteCard } from '@blog/core/reading-core';
import { groupPage, groupsPage } from './groups-view';
import { guidePage } from './guide-view';
import type { Issue, IssueSummary } from '@blog/core/magazine-core';
import type { AvSummary, AvWork } from '@blog/core/media-core';
import type { Hall, HallSummary } from '@blog/core/gallery-core';
import type { Item as GlossaryItem, Summary as GlossarySummary } from '@blog/core/glossary-core';
import type { Item as RetouchItem, Summary as RetouchSummary } from '@blog/core/retouch-core';
import type { Item as ChecklistsItem, Summary as ChecklistsSummary } from '@blog/core/checklist-core';
import type { Item as CalendarItem, Summary as CalendarSummary } from '@blog/core/calendar-core';
import type { Item as CoursesItem, Summary as CoursesSummary } from '@blog/core/course-core';
import type { Item as CritiqueItem, Summary as CritiqueSummary } from '@blog/core/critique-core';
import type { Item as WalksItem, Summary as WalksSummary } from '@blog/core/walk-core';
import type { Item as ColorsItem, Summary as ColorsSummary } from '@blog/core/color-core';
import type { Item as InterviewsItem, Summary as InterviewsSummary } from '@blog/core/interview-core';
import type { Item as ChallengesItem, Summary as ChallengesSummary } from '@blog/core/challenge-core';
import type { Item as FilmItem, Summary as FilmSummary } from '@blog/core/film-core';
import type { Item as CompositionItem, Summary as CompositionSummary } from '@blog/core/composition-core';
import type { Item as CallsItem, Summary as CallsSummary } from '@blog/core/call-core';
import type { Item as BehindItem, Summary as BehindSummary } from '@blog/core/behind-core';
import type { Item as PortfolioItem, Summary as PortfolioSummary } from '@blog/core/portfolio-core';
import type { Item as CirclesItem, Summary as CirclesSummary } from '@blog/core/circles-core';
import type { Item as QaItem, Summary as QaSummary } from '@blog/core/qa-core';
import type { Item as PollsItem, Summary as PollsSummary } from '@blog/core/polls-core';
import type { Item as ActivityItem, Summary as ActivitySummary } from '@blog/core/activity-core';
import type { Item as RelayItem, Summary as RelaySummary } from '@blog/core/relay-core';
import type { Item as MeetupsItem, Summary as MeetupsSummary } from '@blog/core/meetups-core';
import type { Item as BookclubItem, Summary as BookclubSummary } from '@blog/core/bookclub-core';
import type { Item as ThreadsItem, Summary as ThreadsSummary } from '@blog/core/threads-core';
import type { Item as ProfilesItem, Summary as ProfilesSummary } from '@blog/core/profiles-core';
import type { Item as WeeklyItem, Summary as WeeklySummary } from '@blog/core/weekly-core';
import type { Item as BookmarksItem, Summary as BookmarksSummary } from '@blog/core/bookmarks-core';
import type { Item as TreeholeItem, Summary as TreeholeSummary } from '@blog/core/treehole-core';
import type { Item as SwapItem, Summary as SwapSummary } from '@blog/core/swap-core';
import type { Item as LifeItem, Summary as LifeSummary } from '@blog/core/life-core';
import type { Item as GuidelinesItem, Summary as GuidelinesSummary } from '@blog/core/guidelines-core';
import type { Item as HabitsItem, Summary as HabitsSummary } from '@blog/core/habits-core';
import type { Item as WikiItem, Summary as WikiSummary } from '@blog/core/wiki-core';
import type { Item as LocalItem, Summary as LocalSummary } from '@blog/core/local-core';
import type { Item as PromptsItem, Summary as PromptsSummary } from '@blog/core/prompts-core';
import type { Item as ListsItem, Summary as ListsSummary } from '@blog/core/lists-core';
import type { Item as CapsuleItem, Summary as CapsuleSummary } from '@blog/core/capsule-core';
import type { Item as ExploreItem, Summary as ExploreSummary } from '@blog/core/explore-core';
import type { Item as PenpalsItem, Summary as PenpalsSummary } from '@blog/core/penpals-core';
import type { Item as WatchlogItem, Summary as WatchlogSummary } from '@blog/core/watchlog-core';
import type { Item as SquadsItem, Summary as SquadsSummary } from '@blog/core/squads-core';
import type { Item as WishesItem, Summary as WishesSummary } from '@blog/core/wishes-core';
import type { Item as StudyItem, Summary as StudySummary } from '@blog/core/study-core';
import type { Item as QuizItem, Summary as QuizSummary } from '@blog/core/quiz-core';
import type { Item as DebateItem, Summary as DebateSummary } from '@blog/core/debate-core';
import type { Item as WelcomeItem, Summary as WelcomeSummary } from '@blog/core/welcome-core';
import type { Item as YearItem, Summary as YearSummary } from '@blog/core/year-core';
import type { Item as BookdriftItem, Summary as BookdriftSummary } from '@blog/core/bookdrift-core';
import type { Item as ShopnotesItem, Summary as ShopnotesSummary } from '@blog/core/shopnotes-core';
import type { Item as RetroItem, Summary as RetroSummary } from '@blog/core/retro-core';
import type { Item as HowtoItem, Summary as HowtoSummary } from '@blog/core/howto-core';
import type { Item as MilestonesItem, Summary as MilestonesSummary } from '@blog/core/milestones-core';
import type { Item as StudybuddyItem, Summary as StudybuddySummary } from '@blog/core/studybuddy-core';
import type { Item as PlaylistsItem, Summary as PlaylistsSummary } from '@blog/core/playlists-core';
import type { Item as TripsItem, Summary as TripsSummary } from '@blog/core/trips-core';
import type { Item as FitnessItem, Summary as FitnessSummary } from '@blog/core/fitness-core';
import type { Item as PetsItem, Summary as PetsSummary } from '@blog/core/pets-core';
import type { Item as PoemsItem, Summary as PoemsSummary } from '@blog/core/poems-core';
import type { Item as VolunteerItem, Summary as VolunteerSummary } from '@blog/core/volunteer-core';
import type { Item as CareersItem, Summary as CareersSummary } from '@blog/core/careers-core';
import type { Item as PickupItem, Summary as PickupSummary } from '@blog/core/pickup-core';
import type { Item as SnippetsItem, Summary as SnippetsSummary } from '@blog/core/snippets-core';
import type { Item as TilItem, Summary as TilSummary } from '@blog/core/til-core';
import type { Item as UsesItem, Summary as UsesSummary } from '@blog/core/uses-core';
import type { Item as PostmortemsItem, Summary as PostmortemsSummary } from '@blog/core/postmortems-core';
import type { Item as GoodfirstItem, Summary as GoodfirstSummary } from '@blog/core/goodfirst-core';
import type { Item as PapersItem, Summary as PapersSummary } from '@blog/core/papers-core';
// @content:imports — L36+ 内容栏目挂载点（scaffold）
import { GROUP_SLUG_RE } from '@blog/core/group-core';
import { toolView, view } from './route-views';
import { ROUTE_SLUG } from './route-slugs';
/** 1.60：内容栏目视图按路由懒加载——渲染前先 await loadRouteView(route)（预渲染 / 单测：loadAllRouteViews()）。 */
export { loadAllRouteViews, loadRouteView, routeViewReady } from './route-views';

let md: (s: string) => string = renderMarkdown;
export function setMarkdownRenderer(fn: (s: string) => string): void {
  md = fn;
}
/** L24 发布预览：和文章页相同的正文渲染（Markdown → 章节 / 目录） */
export function renderPostBody(src: string): { html: string; toc: string; chapters: number } {
  return chapterize(md(src));
}

/** 站点部署在子路径（如 GitHub Pages 的 /TheBLOG/）时的前缀；根路径部署时为空。 */
let BASE = '';
export function setBasePath(base: string): void {
  BASE = (base || '/').replace(/\/+$/, '');
}
export function basePath(): string {
  return BASE;
}
/** 站内绝对路径加上部署前缀。 */
export const url = (path: string) => BASE + path;
/** 把 location.pathname 去掉部署前缀，得到站内路径。 */
export function stripBase(pathname: string): string {
  if (!BASE) return pathname;
  if (pathname === BASE) return '/';
  return pathname.startsWith(BASE + '/') ? pathname.slice(BASE.length) : pathname;
}

// ---------------------------------------------------------------- 路由
export type Route =
  | { name: 'home'; page: number }
  | { name: 'post'; slug: string }
  | { name: 'archives' }
  | { name: 'tags' }
  | { name: 'tag'; tag: string }
  | { name: 'categories' }
  | { name: 'category'; category: string }
  | { name: 'gallery' }
  | { name: 'album'; slug: string }
  | { name: 'favorites' }
  | { name: 'guestbook' }
  | { name: 'links' }
  | { name: 'about' }
  | { name: 'privacy' }
  | { name: 'join' }
  | { name: 'mailbox' }
  | { name: 'now' }
  | { name: 'works' }
  | { name: 'gear' }
  | { name: 'shelf' }
  | { name: 'timeline' }
  | { name: 'changelog' }
  | { name: 'opensource' }
  | { name: 'stats' }
  | { name: 'search' }
  | { name: 'subscribe' }
  | { name: 'map' }
  | { name: 'user'; username: string }
  | { name: 'notifications' }
  | { name: 'me' }
  | { name: 'feed' }
  | { name: 'compose' }
  | { name: 'work'; id: number }
  | { name: 'discover' }
  | { name: 'topics' }
  | { name: 'topic'; slug: string }
  | { name: 'events' }
  | { name: 'event'; slug: string }
  | { name: 'collection'; id: number }
  | { name: 'projects' }
  | { name: 'project'; slug: string }
  | { name: 'features' }
  | { name: 'feature'; slug: string }
  | { name: 'mystats' }
  | { name: 'security' }
  | { name: 'messages' }
  | { name: 'msgrequests' }
  | { name: 'msgsettings' }
  | { name: 'conversation'; id: number }
  | { name: 'status' }
  | { name: 'community' }
  | { name: 'tools' }
  | { name: 'account' }
  | { name: 'sections' }
  | { name: 'essays' }
  | { name: 'series' }
  | { name: 'preview' }
  | { name: 'scheduled' }
  | { name: 'seriesdetail'; series: string }
  | { name: 'monthly' }
  | { name: 'month'; ym: string }
  | { name: 'quotes' }
  | { name: 'shelfyear'; year: string }
  | { name: 'readinglist' }
  | { name: 'groups' }
  | { name: 'group'; slug: string }
  | { name: 'exposure' }
  | { name: 'dof' }
  | { name: 'goldenhour' }
  | { name: 'exifviewer' }
  | { name: 'foryou' }
  | { name: 'dev' }
  | { name: 'guide' }
  | { name: 'magazine' }
  | { name: 'issue'; slug: string }
  | { name: 'avlist' }
  | { name: 'av'; slug: string }
  | { name: 'halls' }
  | { name: 'hall'; slug: string }
  | { name: 'glossary' }
  | { name: 'term'; slug: string }
  | { name: 'retouch' }
  | { name: 'retouchcase'; slug: string }
  | { name: 'checklists' }
  | { name: 'checklist'; slug: string }
  | { name: 'calendar' }
  | { name: 'calendarmonth'; slug: string }
  | { name: 'courses' }
  | { name: 'course'; slug: string }
  | { name: 'critique' }
  | { name: 'critiquework'; slug: string }
  | { name: 'walks' }
  | { name: 'walk'; slug: string }
  | { name: 'colors' }
  | { name: 'colorstudy'; slug: string }
  | { name: 'interviews' }
  | { name: 'interview'; slug: string }
  | { name: 'challenges' }
  | { name: 'challenge'; slug: string }
  | { name: 'film' }
  | { name: 'filmroll'; slug: string }
  | { name: 'composition' }
  | { name: 'compositionstudy'; slug: string }
  | { name: 'calls' }
  | { name: 'call'; slug: string }
  | { name: 'behind' }
  | { name: 'behindwork'; slug: string }
  | { name: 'portfolio' }
  | { name: 'portfolioset'; slug: string }
  | { name: 'circles' }
  | { name: 'circle'; slug: string }
  | { name: 'qa' }
  | { name: 'question'; slug: string }
  | { name: 'polls' }
  | { name: 'poll'; slug: string }
  | { name: 'activity' }
  | { name: 'stream'; slug: string }
  | { name: 'relay' }
  | { name: 'relaystory'; slug: string }
  | { name: 'meetups' }
  | { name: 'meetup'; slug: string }
  | { name: 'bookclub' }
  | { name: 'clubbook'; slug: string }
  | { name: 'threads' }
  | { name: 'thread'; slug: string }
  | { name: 'profiles' }
  | { name: 'memberprofile'; slug: string }
  | { name: 'weekly' }
  | { name: 'weeklyissue'; slug: string }
  | { name: 'bookmarks' }
  | { name: 'bookmark'; slug: string }
  | { name: 'treehole' }
  | { name: 'treenote'; slug: string }
  | { name: 'swap' }
  | { name: 'swapitem'; slug: string }
  | { name: 'life' }
  | { name: 'lifepost'; slug: string }
  | { name: 'guidelines' }
  | { name: 'guideline'; slug: string }
  | { name: 'habits' }
  | { name: 'habit'; slug: string }
  | { name: 'wiki' }
  | { name: 'wikientry'; slug: string }
  | { name: 'local' }
  | { name: 'localboard'; slug: string }
  | { name: 'prompts' }
  | { name: 'dailyprompt'; slug: string }
  | { name: 'lists' }
  | { name: 'reclist'; slug: string }
  | { name: 'capsules' }
  | { name: 'capsuleletter'; slug: string }
  | { name: 'explore' }
  | { name: 'exploreroute'; slug: string }
  | { name: 'penpals' }
  | { name: 'penletter'; slug: string }
  | { name: 'watchlog' }
  | { name: 'watchitem'; slug: string }
  | { name: 'squads' }
  | { name: 'squaditem'; slug: string }
  | { name: 'wishes' }
  | { name: 'wishitem'; slug: string }
  | { name: 'study' }
  | { name: 'studyroom'; slug: string }
  | { name: 'quiz' }
  | { name: 'quizset'; slug: string }
  | { name: 'debates' }
  | { name: 'debateitem'; slug: string }
  | { name: 'welcome' }
  | { name: 'welcomeitem'; slug: string }
  | { name: 'year' }
  | { name: 'yearitem'; slug: string }
  | { name: 'bookdrift' }
  | { name: 'bookdriftitem'; slug: string }
  | { name: 'shopnotes' }
  | { name: 'shopnoteitem'; slug: string }
  | { name: 'retro' }
  | { name: 'retroitem'; slug: string }
  | { name: 'howto' }
  | { name: 'howtoitem'; slug: string }
  | { name: 'milestones' }
  | { name: 'milestoneitem'; slug: string }
  | { name: 'studybuddy' }
  | { name: 'studybuddyitem'; slug: string }
  | { name: 'playlists' }
  | { name: 'playlistsitem'; slug: string }
  | { name: 'trips' }
  | { name: 'tripsitem'; slug: string }
  | { name: 'fitness' }
  | { name: 'fitnessitem'; slug: string }
  | { name: 'pets' }
  | { name: 'petsitem'; slug: string }
  | { name: 'poems' }
  | { name: 'poemsitem'; slug: string }
  | { name: 'volunteer' }
  | { name: 'volunteeritem'; slug: string }
  | { name: 'careers' }
  | { name: 'careersitem'; slug: string }
  | { name: 'pickup' }
  | { name: 'pickupitem'; slug: string }
  | { name: 'snippets' }
  | { name: 'snippetitem'; slug: string }
  | { name: 'til' }
  | { name: 'tilitem'; slug: string }
  | { name: 'uses' }
  | { name: 'usesitem'; slug: string }
  | { name: 'postmortems' }
  | { name: 'postmortemsitem'; slug: string }
  | { name: 'goodfirst' }
  | { name: 'goodfirstitem'; slug: string }
  | { name: 'papers' }
  | { name: 'papersitem'; slug: string }
  | { name: 'notfound' };

/** 全部路由名（编译期穷举：Route 加了新成员而这里没加会报错）。栏目注册表的单元测试用它找孤儿路由。 */
const ROUTE_NAME_SET: Record<Route['name'], 1> = {
  home: 1, post: 1, archives: 1, tags: 1, tag: 1, categories: 1, category: 1, gallery: 1, album: 1, favorites: 1, guestbook: 1, links: 1, about: 1, privacy: 1, join: 1, mailbox: 1,
  now: 1, works: 1, gear: 1, shelf: 1, timeline: 1, changelog: 1, opensource: 1, stats: 1, search: 1, subscribe: 1, map: 1, user: 1, notifications: 1, me: 1, feed: 1, compose: 1,
  work: 1, discover: 1, topics: 1, topic: 1, events: 1, event: 1, collection: 1, projects: 1, project: 1, features: 1, feature: 1, mystats: 1, security: 1, messages: 1,
  msgrequests: 1, msgsettings: 1, conversation: 1, status: 1, community: 1, tools: 1, account: 1, sections: 1, foryou: 1, dev: 1, essays: 1, series: 1, preview: 1, scheduled: 1, seriesdetail: 1, monthly: 1, month: 1, quotes: 1, shelfyear: 1, readinglist: 1, groups: 1, group: 1, exposure: 1, dof: 1, goldenhour: 1, exifviewer: 1, guide: 1, magazine: 1, issue: 1, avlist: 1, av: 1, halls: 1, hall: 1, glossary: 1, term: 1, retouch: 1, retouchcase: 1, checklists: 1, checklist: 1, calendar: 1, calendarmonth: 1, courses: 1, course: 1, critique: 1, critiquework: 1, walks: 1, walk: 1, colors: 1, colorstudy: 1, interviews: 1, interview: 1, challenges: 1, challenge: 1, film: 1, filmroll: 1, composition: 1, compositionstudy: 1, calls: 1, call: 1, behind: 1, behindwork: 1, portfolio: 1, portfolioset: 1, circles: 1, circle: 1, qa: 1, question: 1, polls: 1, poll: 1, activity: 1, stream: 1, relay: 1, relaystory: 1, meetups: 1, meetup: 1, bookclub: 1, clubbook: 1, threads: 1, thread: 1, profiles: 1, memberprofile: 1, weekly: 1, weeklyissue: 1, bookmarks: 1, bookmark: 1, treehole: 1, treenote: 1, swap: 1, swapitem: 1, life: 1, lifepost: 1, guidelines: 1, guideline: 1, habits: 1, habit: 1, wiki: 1, wikientry: 1, local: 1, localboard: 1, prompts: 1, dailyprompt: 1, lists: 1, reclist: 1, capsules: 1, capsuleletter: 1, explore: 1, exploreroute: 1, penpals: 1, penletter: 1, watchlog: 1, watchitem: 1, squads: 1, squaditem: 1, wishes: 1, wishitem: 1, study: 1, studyroom: 1, quiz: 1, quizset: 1, debates: 1, debateitem: 1, welcome: 1, welcomeitem: 1, year: 1, yearitem: 1, bookdrift: 1, bookdriftitem: 1, shopnotes: 1, shopnoteitem: 1, retro: 1, retroitem: 1, howto: 1, howtoitem: 1, milestones: 1, milestoneitem: 1, studybuddy: 1, studybuddyitem: 1, playlists: 1, playlistsitem: 1, trips: 1, tripsitem: 1, fitness: 1, fitnessitem: 1, pets: 1, petsitem: 1, poems: 1, poemsitem: 1, volunteer: 1, volunteeritem: 1, careers: 1, careersitem: 1, pickup: 1, pickupitem: 1, snippets: 1, snippetitem: 1, til: 1, tilitem: 1, uses: 1, usesitem: 1, postmortems: 1, postmortemsitem: 1, goodfirst: 1, goodfirstitem: 1, papers: 1, papersitem: 1, notfound: 1,
};
export const ROUTE_NAMES = Object.keys(ROUTE_NAME_SET) as Route['name'][];

const STATIC: Record<string, Route['name']> = {
  '/archives': 'archives',
  '/tags': 'tags',
  '/categories': 'categories',
  '/gallery': 'gallery',
  '/favorites': 'favorites',
  '/guestbook': 'guestbook',
  '/links': 'links',
  '/about': 'about',
  '/privacy': 'privacy',
  '/join': 'join',
  '/mailbox': 'mailbox',
  '/now': 'now',
  '/works': 'works',
  '/gear': 'gear',
  '/shelf': 'shelf',
  '/timeline': 'timeline',
  '/changelog': 'changelog',
  '/opensource': 'opensource',
  '/stats': 'stats',
  '/search': 'search',
  '/subscribe': 'subscribe',
  '/map': 'map',
  '/notifications': 'notifications',
  '/me': 'me',
  '/feed': 'feed',
  '/compose': 'compose',
  '/discover': 'discover',
  '/t': 'topics',
  '/events': 'events',
  '/projects': 'projects',
  '/f': 'features',
  '/me/stats': 'mystats',
  '/me/security': 'security',
  '/messages': 'messages',
  '/messages/requests': 'msgrequests',
  '/messages/settings': 'msgsettings',
  '/status': 'status',
  // L23 栏目整理：新栏目落地页 + 全部栏目 + 影集 / 系列列表（只加新路由）
  '/community': 'community',
  '/tools': 'tools',
  '/account': 'account',
  '/sections': 'sections',
  '/essays': 'essays',
  '/series': 'series',
  // L24 编辑器 2.0：发布预览（站长）+ 即将发布
  '/preview': 'preview',
  '/scheduled': 'scheduled',
  // L25 系列与影集 2.0：月度合集
  '/monthly': 'monthly',
  // L27 阅读与书影音 2.0：书摘、稍后读
  '/quotes': 'quotes',
  '/reading-list': 'readinglist',
  // L28 兴趣社群
  '/groups': 'groups',
  // L29 摄影工具箱
  '/tools/exposure': 'exposure',
  '/tools/dof': 'dof',
  '/tools/golden-hour': 'goldenhour',
  '/tools/exif': 'exifviewer',
  '/for-you': 'foryou',
  '/dev': 'dev',
  // L32 平台质量基线
  '/guide': 'guide',
  // L33 视觉杂志
  '/magazine': 'magazine',
  // L34 视频与声音
  '/av': 'avlist',
  // L35 沉浸式展厅
  '/halls': 'halls',
  // L36 摄影术语表
  '/glossary': 'glossary',
  // L37 修图前后对比
  '/retouch': 'retouch',
  // L38 拍摄清单
  '/checklists': 'checklists',
  // L39 照片日历
  '/calendar': 'calendar',
  // L40 课程笔记
  '/courses': 'courses',
  // L41 作品点评
  '/critique': 'critique',
  // L42 扫街路线
  '/walks': 'walks',
  // L43 色彩研究
  '/colors': 'colors',
  // L44 摄影人访谈
  '/interviews': 'interviews',
  // L45 52 周挑战
  '/challenges': 'challenges',
  // L46 胶片记录
  '/film': 'film',
  // L47 构图辅助线
  '/composition': 'composition',
  // L48 投稿与展览征集
  '/calls': 'calls',
  // L49 作品幕后
  '/behind': 'behind',
  // L50 毕业作品集
  '/portfolio': 'portfolio',
  // L51 兴趣圈子
  '/circles': 'circles',
  // L52 问答区
  '/qa': 'qa',
  // L53 投票与小测验
  '/polls': 'polls',
  // L54 关注与动态流
  '/activity': 'activity',
  // L55 接龙写作
  '/relay': 'relay',
  // L56 活动与聚会
  '/meetups': 'meetups',
  // L57 读书会
  '/book-club': 'bookclub',
  // L58 话题广场
  '/threads': 'threads',
  // L67 个人主页 2.0（成员主页与成就）
  '/members': 'profiles',
  // L68 社区周刊
  '/weekly': 'weekly',
  // L69 链接分享
  '/bookmarks': 'bookmarks',
  // L70 树洞
  '/treehole': 'treehole',
  // L71 互助交换
  '/swap': 'swap',
  // L72 生活专栏
  '/life': 'life',
  // L73 社区守则与治理
  '/guidelines': 'guidelines',
  // L74 习惯打卡
  '/habits': 'habits',
  // L75 社区维基
  '/wiki': 'wiki',
  // L76 同城与校园
  '/local': 'local',
  // L77 每日一问
  '/prompts': 'prompts',
  // L78 推荐清单
  '/lists': 'lists',
  // L79 时间胶囊
  '/capsule': 'capsules',
  // L80 社区导航
  '/explore': 'explore',
  // L82 笔友信
  '/penpals': 'penpals',
  // L83 观影追剧记录
  '/watchlog': 'watchlog',
  // L84 游戏组队
  '/squads': 'squads',
  // L85 心愿墙
  '/wishes': 'wishes',
  // L86 线上自习室
  '/study': 'study',
  // L87 趣味测验
  '/quiz': 'quiz',
  // L88 正反方辩论
  '/debates': 'debates',
  // L89 新人引导
  '/welcome': 'welcome',
  // L90 年度回顾
  '/year': 'year',
  // L96 图书漂流
  '/bookdrift': 'bookdrift',
  // L97 探店笔记
  '/shopnotes': 'shopnotes',
  // L98 每周复盘
  '/retro': 'retro',
  // L99 经验帖
  '/howto': 'howto',
  // L100 里程碑墙
  '/milestones': 'milestones',
  // L101 学习搭子
  '/studybuddy': 'studybuddy',
  // L102 歌单分享
  '/playlists': 'playlists',
  // L103 旅行小账
  '/trips': 'trips',
  // L104 运动记录
  '/fitness': 'fitness',
  // L105 养宠小记
  '/pets': 'pets',
  // L106 诗歌角
  '/poems': 'poems',
  // L107 志愿与公益
  '/volunteer': 'volunteer',
  // L108 实习求职经验
  '/careers': 'careers',
  // L109 线下约局
  '/pickup': 'pickup',
  // L114 代码片段
  '/snippets': 'snippets',
  // L115 今日所学
  '/til': 'til',
  // L116 我的开发环境
  '/uses': 'uses',
  // L117 事故复盘
  '/postmortems': 'postmortems',
  // L118 开源新手任务板
  '/good-first': 'goodfirst',
  // L119 论文共读
  '/papers': 'papers',
  // @content:static — L36+ 内容栏目挂载点（scaffold）
};
/** 扩展栏目的静态路由（预渲染用） */
export const SECTION_ROUTES = ['now', 'works', 'gear', 'shelf', 'timeline', 'changelog', 'opensource', 'stats', 'search', 'subscribe', 'map'] as const;

function decode(s: string): string | null {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
}

export function parseRoute(pathname: string): Route {
  const p = pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  if (p === '/') return { name: 'home', page: 1 };
  const st = STATIC[p];
  if (st) return { name: st } as Route;
  let m = /^\/page\/(\d{1,4})$/.exec(p);
  if (m) {
    const n = Number(m[1]);
    return n >= 1 ? { name: 'home', page: n } : { name: 'notfound' };
  }
  m = /^\/posts\/([a-z0-9-]+)$/.exec(p);
  if (m) return { name: 'post', slug: m[1]! };
  m = /^\/gallery\/([a-z0-9-]+)$/.exec(p);
  if (m) return { name: 'album', slug: m[1]! };
  m = /^\/w\/(\d{1,10})$/.exec(p);
  if (m) return { name: 'work', id: Number(m[1]) };
  m = /^\/messages\/c\/(\d{1,12})$/.exec(p);
  if (m) return { name: 'conversation', id: Number(m[1]) };
  m = /^\/t\/([a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?)$/.exec(p);
  if (m) return { name: 'topic', slug: m[1]! };
  m = /^\/events\/([a-z0-9][a-z0-9-]{0,38}[a-z0-9])$/.exec(p);
  if (m) return { name: 'event', slug: m[1]! };
  m = /^\/p\/([a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?)$/.exec(p);
  if (m) return { name: 'project', slug: m[1]! };
  m = /^\/f\/([a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?)$/.exec(p);
  if (m) return { name: 'feature', slug: m[1]! };
  m = /^\/c\/(\d{1,10})$/.exec(p);
  if (m) return { name: 'collection', id: Number(m[1]) };
  m = /^\/u\/([A-Za-z0-9_]{3,20})$/.exec(p);
  if (m) return { name: 'user', username: m[1]!.toLowerCase() };
  // L25：系列详情（网址用系列名本身，和标签页一样）、月度合集
  m = /^\/series\/([^/]+)$/.exec(p);
  if (m) {
    const n = decode(m[1]!)?.trim();
    return n && seriesNameOk(n) ? { name: 'seriesdetail', series: n } : { name: 'notfound' };
  }
  m = /^\/monthly\/([^/]+)$/.exec(p);
  if (m) return isMonthKey(m[1]!) ? { name: 'month', ym: m[1]! } : { name: 'notfound' };
  // L33：杂志期刊
  m = /^\/magazine\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.magazine.test(m[1]!) ? { name: 'issue', slug: m[1]! } : { name: 'notfound' };
  // L34：视频与声音作品
  m = /^\/av\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.av.test(m[1]!) ? { name: 'av', slug: m[1]! } : { name: 'notfound' };
  // L35：沉浸式展厅
  m = /^\/halls\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.hall.test(m[1]!) ? { name: 'hall', slug: m[1]! } : { name: 'notfound' };
  // L36：摄影术语表
  m = /^\/glossary\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.glossary.test(m[1]!) ? { name: 'term', slug: m[1]! } : { name: 'notfound' };
  // L37：修图前后对比
  m = /^\/retouch\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.retouch.test(m[1]!) ? { name: 'retouchcase', slug: m[1]! } : { name: 'notfound' };
  // L38：拍摄清单
  m = /^\/checklists\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.checklist.test(m[1]!) ? { name: 'checklist', slug: m[1]! } : { name: 'notfound' };
  // L39：照片日历
  m = /^\/calendar\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.calendar.test(m[1]!) ? { name: 'calendarmonth', slug: m[1]! } : { name: 'notfound' };
  // L40：课程笔记
  m = /^\/courses\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.course.test(m[1]!) ? { name: 'course', slug: m[1]! } : { name: 'notfound' };
  // L41：作品点评
  m = /^\/critique\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.critique.test(m[1]!) ? { name: 'critiquework', slug: m[1]! } : { name: 'notfound' };
  // L42：扫街路线
  m = /^\/walks\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.walk.test(m[1]!) ? { name: 'walk', slug: m[1]! } : { name: 'notfound' };
  // L43：色彩研究
  m = /^\/colors\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.color.test(m[1]!) ? { name: 'colorstudy', slug: m[1]! } : { name: 'notfound' };
  // L44：摄影人访谈
  m = /^\/interviews\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.interview.test(m[1]!) ? { name: 'interview', slug: m[1]! } : { name: 'notfound' };
  // L45：52 周挑战
  m = /^\/challenges\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.challenge.test(m[1]!) ? { name: 'challenge', slug: m[1]! } : { name: 'notfound' };
  // L46：胶片记录
  m = /^\/film\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.film.test(m[1]!) ? { name: 'filmroll', slug: m[1]! } : { name: 'notfound' };
  // L47：构图辅助线
  m = /^\/composition\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.composition.test(m[1]!) ? { name: 'compositionstudy', slug: m[1]! } : { name: 'notfound' };
  // L48：投稿与展览征集
  m = /^\/calls\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.call.test(m[1]!) ? { name: 'call', slug: m[1]! } : { name: 'notfound' };
  // L49：作品幕后
  m = /^\/behind\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.behind.test(m[1]!) ? { name: 'behindwork', slug: m[1]! } : { name: 'notfound' };
  // L50：毕业作品集
  m = /^\/portfolio\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.portfolio.test(m[1]!) ? { name: 'portfolioset', slug: m[1]! } : { name: 'notfound' };
  // L51：兴趣圈子
  m = /^\/circles\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.circles.test(m[1]!) ? { name: 'circle', slug: m[1]! } : { name: 'notfound' };
  // L52：问答区
  m = /^\/qa\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.qa.test(m[1]!) ? { name: 'question', slug: m[1]! } : { name: 'notfound' };
  // L53：投票与小测验
  m = /^\/polls\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.polls.test(m[1]!) ? { name: 'poll', slug: m[1]! } : { name: 'notfound' };
  // L54：关注与动态流
  m = /^\/activity\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.activity.test(m[1]!) ? { name: 'stream', slug: m[1]! } : { name: 'notfound' };
  // L55：接龙写作
  m = /^\/relay\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.relay.test(m[1]!) ? { name: 'relaystory', slug: m[1]! } : { name: 'notfound' };
  // L56：活动与聚会
  m = /^\/meetups\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.meetups.test(m[1]!) ? { name: 'meetup', slug: m[1]! } : { name: 'notfound' };
  // L57：读书会
  m = /^\/book-club\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.bookclub.test(m[1]!) ? { name: 'clubbook', slug: m[1]! } : { name: 'notfound' };
  // L58：话题广场
  m = /^\/threads\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.threads.test(m[1]!) ? { name: 'thread', slug: m[1]! } : { name: 'notfound' };
  // L67：个人主页 2.0（成员主页与成就）
  m = /^\/members\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.profiles.test(m[1]!) ? { name: 'memberprofile', slug: m[1]! } : { name: 'notfound' };
  // L68：社区周刊
  m = /^\/weekly\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.weekly.test(m[1]!) ? { name: 'weeklyissue', slug: m[1]! } : { name: 'notfound' };
  // L69：链接分享
  m = /^\/bookmarks\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.bookmarks.test(m[1]!) ? { name: 'bookmark', slug: m[1]! } : { name: 'notfound' };
  // L70：树洞
  m = /^\/treehole\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.treehole.test(m[1]!) ? { name: 'treenote', slug: m[1]! } : { name: 'notfound' };
  // L71：互助交换
  m = /^\/swap\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.swap.test(m[1]!) ? { name: 'swapitem', slug: m[1]! } : { name: 'notfound' };
  // L72：生活专栏
  m = /^\/life\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.life.test(m[1]!) ? { name: 'lifepost', slug: m[1]! } : { name: 'notfound' };
  // L73：社区守则与治理
  m = /^\/guidelines\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.guidelines.test(m[1]!) ? { name: 'guideline', slug: m[1]! } : { name: 'notfound' };
  // L74：习惯打卡
  m = /^\/habits\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.habits.test(m[1]!) ? { name: 'habit', slug: m[1]! } : { name: 'notfound' };
  // L75：社区维基
  m = /^\/wiki\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.wiki.test(m[1]!) ? { name: 'wikientry', slug: m[1]! } : { name: 'notfound' };
  // L76：同城与校园
  m = /^\/local\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.local.test(m[1]!) ? { name: 'localboard', slug: m[1]! } : { name: 'notfound' };
  // L77：每日一问
  m = /^\/prompts\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.prompts.test(m[1]!) ? { name: 'dailyprompt', slug: m[1]! } : { name: 'notfound' };
  // L78：推荐清单
  m = /^\/lists\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.lists.test(m[1]!) ? { name: 'reclist', slug: m[1]! } : { name: 'notfound' };
  // L79：时间胶囊
  m = /^\/capsule\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.capsule.test(m[1]!) ? { name: 'capsuleletter', slug: m[1]! } : { name: 'notfound' };
  // L80：社区导航
  m = /^\/explore\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.explore.test(m[1]!) ? { name: 'exploreroute', slug: m[1]! } : { name: 'notfound' };
  // L82：笔友信
  m = /^\/penpals\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.penpals.test(m[1]!) ? { name: 'penletter', slug: m[1]! } : { name: 'notfound' };
  // L83：观影追剧记录
  m = /^\/watchlog\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.watchlog.test(m[1]!) ? { name: 'watchitem', slug: m[1]! } : { name: 'notfound' };
  // L84：游戏组队
  m = /^\/squads\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.squads.test(m[1]!) ? { name: 'squaditem', slug: m[1]! } : { name: 'notfound' };
  // L85：心愿墙
  m = /^\/wishes\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.wishes.test(m[1]!) ? { name: 'wishitem', slug: m[1]! } : { name: 'notfound' };
  // L86：线上自习室
  m = /^\/study\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.study.test(m[1]!) ? { name: 'studyroom', slug: m[1]! } : { name: 'notfound' };
  // L87：趣味测验
  m = /^\/quiz\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.quiz.test(m[1]!) ? { name: 'quizset', slug: m[1]! } : { name: 'notfound' };
  // L88：正反方辩论
  m = /^\/debates\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.debate.test(m[1]!) ? { name: 'debateitem', slug: m[1]! } : { name: 'notfound' };
  // L89：新人引导
  m = /^\/welcome\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.welcome.test(m[1]!) ? { name: 'welcomeitem', slug: m[1]! } : { name: 'notfound' };
  // L90：年度回顾
  m = /^\/year\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.year.test(m[1]!) ? { name: 'yearitem', slug: m[1]! } : { name: 'notfound' };
  // L96：图书漂流
  m = /^\/bookdrift\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.bookdrift.test(m[1]!) ? { name: 'bookdriftitem', slug: m[1]! } : { name: 'notfound' };
  // L97：探店笔记
  m = /^\/shopnotes\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.shopnotes.test(m[1]!) ? { name: 'shopnoteitem', slug: m[1]! } : { name: 'notfound' };
  // L98：每周复盘
  m = /^\/retro\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.retro.test(m[1]!) ? { name: 'retroitem', slug: m[1]! } : { name: 'notfound' };
  // L99：经验帖
  m = /^\/howto\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.howto.test(m[1]!) ? { name: 'howtoitem', slug: m[1]! } : { name: 'notfound' };
  // L100：里程碑墙
  m = /^\/milestones\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.milestones.test(m[1]!) ? { name: 'milestoneitem', slug: m[1]! } : { name: 'notfound' };
  // L101：学习搭子
  m = /^\/studybuddy\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.studybuddy.test(m[1]!) ? { name: 'studybuddyitem', slug: m[1]! } : { name: 'notfound' };
  // L102：歌单分享
  m = /^\/playlists\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.playlists.test(m[1]!) ? { name: 'playlistsitem', slug: m[1]! } : { name: 'notfound' };
  // L103：旅行小账
  m = /^\/trips\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.trips.test(m[1]!) ? { name: 'tripsitem', slug: m[1]! } : { name: 'notfound' };
  // L104：运动记录
  m = /^\/fitness\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.fitness.test(m[1]!) ? { name: 'fitnessitem', slug: m[1]! } : { name: 'notfound' };
  // L105：养宠小记
  m = /^\/pets\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.pets.test(m[1]!) ? { name: 'petsitem', slug: m[1]! } : { name: 'notfound' };
  // L106：诗歌角
  m = /^\/poems\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.poems.test(m[1]!) ? { name: 'poemsitem', slug: m[1]! } : { name: 'notfound' };
  // L107：志愿与公益
  m = /^\/volunteer\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.volunteer.test(m[1]!) ? { name: 'volunteeritem', slug: m[1]! } : { name: 'notfound' };
  // L108：实习求职经验
  m = /^\/careers\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.careers.test(m[1]!) ? { name: 'careersitem', slug: m[1]! } : { name: 'notfound' };
  // L109：线下约局
  m = /^\/pickup\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.pickup.test(m[1]!) ? { name: 'pickupitem', slug: m[1]! } : { name: 'notfound' };
  // L114：代码片段
  m = /^\/snippets\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.snippets.test(m[1]!) ? { name: 'snippetitem', slug: m[1]! } : { name: 'notfound' };
  // L115：今日所学
  m = /^\/til\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.til.test(m[1]!) ? { name: 'tilitem', slug: m[1]! } : { name: 'notfound' };
  // L116：我的开发环境
  m = /^\/uses\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.uses.test(m[1]!) ? { name: 'usesitem', slug: m[1]! } : { name: 'notfound' };
  // L117：事故复盘
  m = /^\/postmortems\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.postmortems.test(m[1]!) ? { name: 'postmortemsitem', slug: m[1]! } : { name: 'notfound' };
  // L118：开源新手任务板
  m = /^\/good-first\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.goodfirst.test(m[1]!) ? { name: 'goodfirstitem', slug: m[1]! } : { name: 'notfound' };
  // L119：论文共读
  m = /^\/papers\/([^/]+)$/.exec(p);
  if (m) return ROUTE_SLUG.papers.test(m[1]!) ? { name: 'papersitem', slug: m[1]! } : { name: 'notfound' };
  // L28：小组详情
  m = /^\/groups\/([^/]+)$/.exec(p);
  if (m) return GROUP_SLUG_RE.test(m[1]!) ? { name: 'group', slug: m[1]! } : { name: 'notfound' };
  // L27：年度书影音
  m = /^\/shelf\/([^/]+)$/.exec(p);
  if (m) return /^(19|20)\d{2}$/.test(m[1]!) ? { name: 'shelfyear', year: m[1]! } : { name: 'notfound' };
  m = /^\/tags\/([^/]+)$/.exec(p);
  if (m) {
    const t = decode(m[1]!);
    return t ? { name: 'tag', tag: t } : { name: 'notfound' };
  }
  m = /^\/categories\/([^/]+)$/.exec(p);
  if (m) {
    const c = decode(m[1]!);
    return c ? { name: 'category', category: c } : { name: 'notfound' };
  }
  return { name: 'notfound' };
}

export const postPath = (slug: string) => `${BASE}/posts/${slug}/`;
export const tagPath = (tag: string) => `${BASE}/tags/${encodeURIComponent(tag)}/`;
export const categoryPath = (c: string) => `${BASE}/categories/${encodeURIComponent(c)}/`;
export const albumPath = (slug: string) => `${BASE}/gallery/${slug}/`;
export const userPath = (username: string) => `${BASE}/u/${encodeURIComponent(username)}/`;
export const pagePath = (n: number) => (n <= 1 ? `${BASE}/` : `${BASE}/page/${n}/`);

/** 路由 → 站内路径（不含前缀），用于导航高亮、预渲染输出目录。 */
export function routePath(r: Route): string {
  switch (r.name) {
    case 'home':
      return r.page > 1 ? `/page/${r.page}/` : '/';
    case 'post':
      return `/posts/${r.slug}/`;
    case 'tag':
      return `/tags/${encodeURIComponent(r.tag)}/`;
    case 'category':
      return `/categories/${encodeURIComponent(r.category)}/`;
    case 'album':
      return `/gallery/${r.slug}/`;
    case 'user':
      return `/u/${r.username}/`;
    case 'work':
      return `/w/${r.id}/`;
    case 'topics':
      return '/t/';
    case 'topic':
      return `/t/${r.slug}/`;
    case 'event':
      return `/events/${r.slug}/`;
    case 'collection':
      return `/c/${r.id}/`;
    case 'project':
      return `/p/${r.slug}/`;
    case 'features':
      return '/f/';
    case 'feature':
      return `/f/${r.slug}/`;
    case 'mystats':
      return '/me/stats/';
    case 'security':
      return '/me/security/';
    case 'messages':
      return '/messages/';
    case 'msgrequests':
      return '/messages/requests/';
    case 'msgsettings':
      return '/messages/settings/';
    case 'conversation':
      return `/messages/c/${r.id}/`;
    case 'seriesdetail':
      return `/series/${encodeURIComponent(r.series)}/`;
    case 'month':
      return `/monthly/${r.ym}/`;
    case 'shelfyear':
      return `/shelf/${r.year}/`;
    case 'readinglist':
      return '/reading-list/';
    case 'group':
      return `/groups/${r.slug}/`;
    case 'exposure':
      return '/tools/exposure/';
    case 'dof':
      return '/tools/dof/';
    case 'goldenhour':
      return '/tools/golden-hour/';
    case 'exifviewer':
      return '/tools/exif/';
    case 'foryou':
      return '/for-you/';
    case 'dev':
      return '/dev/';
    case 'guide':
      return '/guide/';
    case 'magazine':
      return '/magazine/';
    case 'issue':
      return `/magazine/${r.slug}/`;
    case 'avlist':
      return '/av/';
    case 'av':
      return `/av/${r.slug}/`;
    case 'halls':
      return '/halls/';
    case 'hall':
      return `/halls/${r.slug}/`;
    case 'glossary':
      return '/glossary/';
    case 'term':
      return `/glossary/${r.slug}/`;
    case 'retouch':
      return '/retouch/';
    case 'retouchcase':
      return `/retouch/${r.slug}/`;
    case 'checklists':
      return '/checklists/';
    case 'checklist':
      return `/checklists/${r.slug}/`;
    case 'calendar':
      return '/calendar/';
    case 'calendarmonth':
      return `/calendar/${r.slug}/`;
    case 'courses':
      return '/courses/';
    case 'course':
      return `/courses/${r.slug}/`;
    case 'critique':
      return '/critique/';
    case 'critiquework':
      return `/critique/${r.slug}/`;
    case 'walks':
      return '/walks/';
    case 'walk':
      return `/walks/${r.slug}/`;
    case 'colors':
      return '/colors/';
    case 'colorstudy':
      return `/colors/${r.slug}/`;
    case 'interviews':
      return '/interviews/';
    case 'interview':
      return `/interviews/${r.slug}/`;
    case 'challenges':
      return '/challenges/';
    case 'challenge':
      return `/challenges/${r.slug}/`;
    case 'film':
      return '/film/';
    case 'filmroll':
      return `/film/${r.slug}/`;
    case 'composition':
      return '/composition/';
    case 'compositionstudy':
      return `/composition/${r.slug}/`;
    case 'calls':
      return '/calls/';
    case 'call':
      return `/calls/${r.slug}/`;
    case 'behind':
      return '/behind/';
    case 'behindwork':
      return `/behind/${r.slug}/`;
    case 'portfolio':
      return '/portfolio/';
    case 'portfolioset':
      return `/portfolio/${r.slug}/`;
    case 'circles':
      return '/circles/';
    case 'circle':
      return `/circles/${r.slug}/`;
    case 'qa':
      return '/qa/';
    case 'question':
      return `/qa/${r.slug}/`;
    case 'polls':
      return '/polls/';
    case 'poll':
      return `/polls/${r.slug}/`;
    case 'activity':
      return '/activity/';
    case 'stream':
      return `/activity/${r.slug}/`;
    case 'relay':
      return '/relay/';
    case 'relaystory':
      return `/relay/${r.slug}/`;
    case 'meetups':
      return '/meetups/';
    case 'meetup':
      return `/meetups/${r.slug}/`;
    case 'bookclub':
      return '/book-club/';
    case 'clubbook':
      return `/book-club/${r.slug}/`;
    case 'threads':
      return '/threads/';
    case 'thread':
      return `/threads/${r.slug}/`;
    case 'profiles':
      return '/members/';
    case 'memberprofile':
      return `/members/${r.slug}/`;
    case 'weekly':
      return '/weekly/';
    case 'weeklyissue':
      return `/weekly/${r.slug}/`;
    case 'bookmarks':
      return '/bookmarks/';
    case 'bookmark':
      return `/bookmarks/${r.slug}/`;
    case 'treehole':
      return '/treehole/';
    case 'treenote':
      return `/treehole/${r.slug}/`;
    case 'swap':
      return '/swap/';
    case 'swapitem':
      return `/swap/${r.slug}/`;
    case 'life':
      return '/life/';
    case 'lifepost':
      return `/life/${r.slug}/`;
    case 'guidelines':
      return '/guidelines/';
    case 'guideline':
      return `/guidelines/${r.slug}/`;
    case 'habits':
      return '/habits/';
    case 'habit':
      return `/habits/${r.slug}/`;
    case 'wiki':
      return '/wiki/';
    case 'wikientry':
      return `/wiki/${r.slug}/`;
    case 'local':
      return '/local/';
    case 'localboard':
      return `/local/${r.slug}/`;
    case 'prompts':
      return '/prompts/';
    case 'dailyprompt':
      return `/prompts/${r.slug}/`;
    case 'lists':
      return '/lists/';
    case 'reclist':
      return `/lists/${r.slug}/`;
    case 'capsules':
      return '/capsule/';
    case 'capsuleletter':
      return `/capsule/${r.slug}/`;
    case 'explore':
      return '/explore/';
    case 'exploreroute':
      return `/explore/${r.slug}/`;
    case 'penpals':
      return '/penpals/';
    case 'penletter':
      return `/penpals/${r.slug}/`;
    case 'watchlog':
      return '/watchlog/';
    case 'watchitem':
      return `/watchlog/${r.slug}/`;
    case 'squads':
      return '/squads/';
    case 'squaditem':
      return `/squads/${r.slug}/`;
    case 'wishes':
      return '/wishes/';
    case 'wishitem':
      return `/wishes/${r.slug}/`;
    case 'study':
      return '/study/';
    case 'studyroom':
      return `/study/${r.slug}/`;
    case 'quiz':
      return '/quiz/';
    case 'quizset':
      return `/quiz/${r.slug}/`;
    case 'debates':
      return '/debates/';
    case 'debateitem':
      return `/debates/${r.slug}/`;
    case 'welcome':
      return '/welcome/';
    case 'welcomeitem':
      return `/welcome/${r.slug}/`;
    case 'year':
      return '/year/';
    case 'yearitem':
      return `/year/${r.slug}/`;
    case 'bookdrift':
      return '/bookdrift/';
    case 'bookdriftitem':
      return `/bookdrift/${r.slug}/`;
    case 'shopnotes':
      return '/shopnotes/';
    case 'shopnoteitem':
      return `/shopnotes/${r.slug}/`;
    case 'retro':
      return '/retro/';
    case 'retroitem':
      return `/retro/${r.slug}/`;
    case 'howto':
      return '/howto/';
    case 'howtoitem':
      return `/howto/${r.slug}/`;
    case 'milestones':
      return '/milestones/';
    case 'milestoneitem':
      return `/milestones/${r.slug}/`;
    case 'studybuddy':
      return '/studybuddy/';
    case 'studybuddyitem':
      return `/studybuddy/${r.slug}/`;
    case 'playlists':
      return '/playlists/';
    case 'playlistsitem':
      return `/playlists/${r.slug}/`;
    case 'trips':
      return '/trips/';
    case 'tripsitem':
      return `/trips/${r.slug}/`;
    case 'fitness':
      return '/fitness/';
    case 'fitnessitem':
      return `/fitness/${r.slug}/`;
    case 'pets':
      return '/pets/';
    case 'petsitem':
      return `/pets/${r.slug}/`;
    case 'poems':
      return '/poems/';
    case 'poemsitem':
      return `/poems/${r.slug}/`;
    case 'volunteer':
      return '/volunteer/';
    case 'volunteeritem':
      return `/volunteer/${r.slug}/`;
    case 'careers':
      return '/careers/';
    case 'careersitem':
      return `/careers/${r.slug}/`;
    case 'pickup':
      return '/pickup/';
    case 'pickupitem':
      return `/pickup/${r.slug}/`;
    case 'snippets':
      return '/snippets/';
    case 'snippetitem':
      return `/snippets/${r.slug}/`;
    case 'til':
      return '/til/';
    case 'tilitem':
      return `/til/${r.slug}/`;
    case 'uses':
      return '/uses/';
    case 'usesitem':
      return `/uses/${r.slug}/`;
    case 'postmortems':
      return '/postmortems/';
    case 'postmortemsitem':
      return `/postmortems/${r.slug}/`;
    case 'goodfirst':
      return '/good-first/';
    case 'goodfirstitem':
      return `/good-first/${r.slug}/`;
    case 'papers':
      return '/papers/';
    case 'papersitem':
      return `/papers/${r.slug}/`;
    case 'notfound':
      return '/404/';
    default:
      return `/${r.name}/`;
  }
}

// ---------------------------------------------------------------- 工具
const DATE = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Shanghai' });
const DATE_LONG = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' });
function validDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}
/** 2026-10-08 */
export function formatDate(iso: string | null | undefined): string {
  const d = validDate(iso);
  return d ? DATE.format(d).replace(/\//g, '-') : '';
}
/** 2026年10月8日 */
export function formatDateLong(iso: string | null | undefined): string {
  const d = validDate(iso);
  return d ? DATE_LONG.format(d) : '';
}
function ymd(iso: string): { y: string; m: string; d: string } {
  const [y = '', m = '', d = ''] = formatDate(iso).split('-');
  return { y, m, d };
}
const pubDate = (p: PostSummary) => p.publishedAt ?? p.createdAt;
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 300));
}
export function formatCount(n: number): string {
  return n >= 10000 ? `${(n / 10000).toFixed(1)}万` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}
export function hashHue(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return h;
}

/** 1280 宽的示例照片自动带上 640 / 1920 的 srcset。 */
export function img(src: string | null | undefined, alt: string, cls: string, opts: { sizes?: string; eager?: boolean; w?: number; h?: number } = {}): string {
  const s = safeHref(src ?? '', true);
  if (!s) return '';
  let srcset = '';
  const m = /^(.*)-(640|1280|1920)\.webp$/.exec(s);
  if (m) srcset = ` srcset="${e(m[1]!)}-640.webp 640w, ${e(m[1]!)}-1280.webp 1280w, ${e(m[1]!)}-1920.webp 1920w" sizes="${e(opts.sizes ?? '(max-width: 768px) 100vw, 50vw')}"`;
  const dims = opts.w && opts.h ? ` width="${opts.w}" height="${opts.h}"` : '';
  return `<img class="${cls}" src="${e(s)}"${srcset}${dims} alt="${e(alt)}" ${opts.eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}
function bgStyle(src: string | null | undefined): string {
  const s = safeHref(src ?? '', true);
  return s ? ` style="--bg-img:url('${e(s.replace(/'/g, '%27'))}')"` : '';
}
function avatarImg(profile: Profile, cls: string): string {
  return img(profile.avatarUrl, profile.name, cls) || `<span class="${cls} avatar--initial" aria-hidden="true">${e(profile.name.slice(0, 1))}</span>`;
}

// ---------------------------------------------------------------- 页面结构（Bento 网格）
export interface Page {
  title: string;
  description: string;
  route: Route;
  /** 页首瓷砖（标题区） */
  top: string;
  /** 主体：一个或多个 .bento 网格 */
  main: string;
  /** 兼容旧接口：附加在主体之后的区块（多数页面为空） */
  aside: string;
  /** 页面级 class（如 page--post） */
  kind: string;
}

/** 页面额外数据（按路由懒加载）。 */
export interface Extra {
  post?: Post;
  friends?: Friend[];
  gallery?: Album[];
  favorites?: Favorite[];
  projects?: Project[];
  guestbook?: GuestbookEntry[];
  notes?: StickyNote[];
  members?: PublicMember[];
  now?: NowItem[];
  works?: Work[];
  gear?: GearItem[];
  shelf?: ShelfItem[];
  timeline?: TimelineItem[];
  changelog?: ChangelogEntry[];
  repos?: Repo[];
  /** L27 书摘（来自已发布文章的 :::quote 块） */
  quotes?: QuoteCard[];
  /** L33 视觉杂志：期刊列表（已发布）/ 当前一期 / 上一期与下一期 */
  issues?: IssueSummary[];
  issue?: Issue;
  /** L34 视频与声音：作品列表（已发布）/ 当前作品 */
  avWorks?: AvSummary[];
  avWork?: AvWork;
  /** L35 沉浸式展厅：展厅列表（已发布）/ 当前展厅 */
  halls?: HallSummary[];
  hall?: Hall;
  /** L36 摄影术语表：列表（已发布）/ 详情 */
  terms?: GlossarySummary[];
  term?: GlossaryItem;
  /** L37 修图前后对比：列表（已发布）/ 详情 */
  retouchCases?: RetouchSummary[];
  retouchCase?: RetouchItem;
  /** L38 拍摄清单：列表（已发布）/ 详情 */
  checklists?: ChecklistsSummary[];
  checklist?: ChecklistsItem;
  /** L39 照片日历：列表（已发布）/ 详情 */
  calMonths?: CalendarSummary[];
  calMonth?: CalendarItem;
  /** L40 课程笔记：列表（已发布）/ 详情 */
  courses?: CoursesSummary[];
  course?: CoursesItem;
  /** L41 作品点评：列表（已发布）/ 详情 */
  critiqueWorks?: CritiqueSummary[];
  critiqueWork?: CritiqueItem;
  /** L42 扫街路线：列表（已发布）/ 详情 */
  walks?: WalksSummary[];
  walk?: WalksItem;
  /** L43 色彩研究：列表（已发布）/ 详情 */
  colorStudies?: ColorsSummary[];
  colorStudy?: ColorsItem;
  /** L44 摄影人访谈：列表（已发布）/ 详情 */
  interviews?: InterviewsSummary[];
  interview?: InterviewsItem;
  /** L45 52 周挑战：列表（已发布）/ 详情 */
  challenges?: ChallengesSummary[];
  challenge?: ChallengesItem;
  /** L46 胶片记录：列表（已发布）/ 详情 */
  film?: FilmSummary[];
  filmroll?: FilmItem;
  /** L47 构图辅助线：列表（已发布）/ 详情 */
  composition?: CompositionSummary[];
  compositionstudy?: CompositionItem;
  /** L48 投稿与展览征集：列表（已发布）/ 详情 */
  calls?: CallsSummary[];
  call?: CallsItem;
  /** L49 作品幕后：列表（已发布）/ 详情 */
  behind?: BehindSummary[];
  behindwork?: BehindItem;
  /** L50 毕业作品集：列表（已发布）/ 详情 */
  portfolio?: PortfolioSummary[];
  portfolioset?: PortfolioItem;
  /** L51 兴趣圈子：列表（已发布）/ 详情 */
  circles?: CirclesSummary[];
  circle?: CirclesItem;
  /** L52 问答区：列表（已发布）/ 详情 */
  qa?: QaSummary[];
  question?: QaItem;
  /** L53 投票与小测验：列表（已发布）/ 详情 */
  polls?: PollsSummary[];
  poll?: PollsItem;
  /** L54 关注与动态流：列表（已发布）/ 详情 */
  activity?: ActivitySummary[];
  stream?: ActivityItem;
  /** L55 接龙写作：列表（已发布）/ 详情 */
  relay?: RelaySummary[];
  relaystory?: RelayItem;
  /** L56 活动与聚会：列表（已发布）/ 详情 */
  meetups?: MeetupsSummary[];
  meetup?: MeetupsItem;
  /** L57 读书会：列表（已发布）/ 详情 */
  bookclub?: BookclubSummary[];
  clubbook?: BookclubItem;
  /** L58 话题广场：列表（已发布）/ 详情 */
  threads?: ThreadsSummary[];
  thread?: ThreadsItem;
  /** L67 个人主页 2.0（成员主页与成就）：列表（已发布）/ 详情 */
  profiles?: ProfilesSummary[];
  memberprofile?: ProfilesItem;
  /** L68 社区周刊：列表（已发布）/ 详情 */
  weekly?: WeeklySummary[];
  weeklyissue?: WeeklyItem;
  /** L69 链接分享：列表（已发布）/ 详情 */
  bookmarks?: BookmarksSummary[];
  bookmark?: BookmarksItem;
  /** L70 树洞：列表（已发布）/ 详情 */
  treehole?: TreeholeSummary[];
  treenote?: TreeholeItem;
  /** L71 互助交换：列表（已发布）/ 详情 */
  swap?: SwapSummary[];
  swapitem?: SwapItem;
  /** L72 生活专栏：列表（已发布）/ 详情 */
  life?: LifeSummary[];
  lifepost?: LifeItem;
  /** L73 社区守则与治理：列表（已发布）/ 详情 */
  guidelines?: GuidelinesSummary[];
  guideline?: GuidelinesItem;
  /** L74 习惯打卡：列表（已发布）/ 详情 */
  habits?: HabitsSummary[];
  habit?: HabitsItem;
  /** L75 社区维基：列表（已发布）/ 详情 */
  wiki?: WikiSummary[];
  wikientry?: WikiItem;
  /** L76 同城与校园：列表（已发布）/ 详情 */
  local?: LocalSummary[];
  localboard?: LocalItem;
  /** L77 每日一问：列表（已发布）/ 详情 */
  prompts?: PromptsSummary[];
  dailyprompt?: PromptsItem;
  /** L78 推荐清单：列表（已发布）/ 详情 */
  lists?: ListsSummary[];
  reclist?: ListsItem;
  /** L79 时间胶囊：列表（已发布）/ 详情 */
  capsules?: CapsuleSummary[];
  capsuleletter?: CapsuleItem;
  /** L80 社区导航：列表（已发布）/ 详情 */
  explore?: ExploreSummary[];
  exploreroute?: ExploreItem;
  /** L82 笔友信：列表（已发布）/ 详情 */
  penpals?: PenpalsSummary[];
  penletter?: PenpalsItem;
  /** L83 观影追剧记录：列表（已发布）/ 详情 */
  watchlog?: WatchlogSummary[];
  watchitem?: WatchlogItem;
  /** L84 游戏组队：列表（已发布）/ 详情 */
  squads?: SquadsSummary[];
  squaditem?: SquadsItem;
  /** L85 心愿墙：列表（已发布）/ 详情 */
  wishes?: WishesSummary[];
  wishitem?: WishesItem;
  /** L86 线上自习室：列表（已发布）/ 详情 */
  study?: StudySummary[];
  studyroom?: StudyItem;
  /** L87 趣味测验：列表（已发布）/ 详情 */
  quiz?: QuizSummary[];
  quizset?: QuizItem;
  /** L88 正反方辩论：列表（已发布）/ 详情 */
  debates?: DebateSummary[];
  debateitem?: DebateItem;
  /** L89 新人引导：列表（已发布）/ 详情 */
  welcome?: WelcomeSummary[];
  welcomeitem?: WelcomeItem;
  /** L90 年度回顾：列表（已发布）/ 详情 */
  year?: YearSummary[];
  yearitem?: YearItem;
  /** L96 图书漂流：列表（已发布）/ 详情 */
  bookdrift?: BookdriftSummary[];
  bookdriftitem?: BookdriftItem;
  /** L97 探店笔记：列表（已发布）/ 详情 */
  shopnotes?: ShopnotesSummary[];
  shopnoteitem?: ShopnotesItem;
  /** L98 每周复盘：列表（已发布）/ 详情 */
  retro?: RetroSummary[];
  retroitem?: RetroItem;
  /** L99 经验帖：列表（已发布）/ 详情 */
  howto?: HowtoSummary[];
  howtoitem?: HowtoItem;
  /** L100 里程碑墙：列表（已发布）/ 详情 */
  milestones?: MilestonesSummary[];
  milestoneitem?: MilestonesItem;
  /** L101 学习搭子：列表（已发布）/ 详情 */
  studybuddy?: StudybuddySummary[];
  studybuddyitem?: StudybuddyItem;
  /** L102 歌单分享：列表（已发布）/ 详情 */
  playlists?: PlaylistsSummary[];
  playlistsitem?: PlaylistsItem;
  /** L103 旅行小账：列表（已发布）/ 详情 */
  trips?: TripsSummary[];
  tripsitem?: TripsItem;
  /** L104 运动记录：列表（已发布）/ 详情 */
  fitness?: FitnessSummary[];
  fitnessitem?: FitnessItem;
  /** L105 养宠小记：列表（已发布）/ 详情 */
  pets?: PetsSummary[];
  petsitem?: PetsItem;
  /** L106 诗歌角：列表（已发布）/ 详情 */
  poems?: PoemsSummary[];
  poemsitem?: PoemsItem;
  /** L107 志愿与公益：列表（已发布）/ 详情 */
  volunteer?: VolunteerSummary[];
  volunteeritem?: VolunteerItem;
  /** L108 实习求职经验：列表（已发布）/ 详情 */
  careers?: CareersSummary[];
  careersitem?: CareersItem;
  /** L109 线下约局：列表（已发布）/ 详情 */
  pickup?: PickupSummary[];
  pickupitem?: PickupItem;
  /** L114 代码片段：列表（已发布）/ 详情 */
  snippets?: SnippetsSummary[];
  snippetitem?: SnippetsItem;
  /** L115 今日所学：列表（已发布）/ 详情 */
  til?: TilSummary[];
  tilitem?: TilItem;
  /** L116 我的开发环境：列表（已发布）/ 详情 */
  uses?: UsesSummary[];
  usesitem?: UsesItem;
  /** L117 事故复盘：列表（已发布）/ 详情 */
  postmortems?: PostmortemsSummary[];
  postmortemsitem?: PostmortemsItem;
  /** L118 开源新手任务板：列表（已发布）/ 详情 */
  goodfirst?: GoodfirstSummary[];
  goodfirstitem?: GoodfirstItem;
  /** L119 论文共读：列表（已发布）/ 详情 */
  papers?: PapersSummary[];
  papersitem?: PapersItem;
  issueNav?: { prev: Pick<IssueSummary, 'slug' | 'no' | 'title'> | null; next: Pick<IssueSummary, 'slug' | 'no' | 'title'> | null };
}

/** 每个路由需要额外拉取的数据。 */
export function needs(r: Route): (keyof Extra)[] {
  switch (r.name) {
    case 'home':
      return r.page === 1 ? ['notes', 'now', 'works', 'repos', 'changelog', 'shelf'] : [];
    case 'post':
      return ['post'];
    case 'gallery':
    case 'album':
      return ['gallery'];
    case 'favorites':
      return ['favorites', 'projects'];
    case 'links':
      return ['friends', 'members'];
    case 'guestbook':
      return ['guestbook', 'notes'];
    case 'about':
      return ['members'];
    case 'map':
      return ['works'];
    case 'now':
    case 'works':
    case 'gear':
    case 'shelf':
    case 'timeline':
    case 'changelog':
      return [r.name];
    case 'opensource':
      return ['repos', 'changelog'];
    case 'stats':
      return ['changelog'];
    case 'monthly':
    case 'month':
      return ['works'];
    case 'quotes':
      return ['quotes', 'shelf'];
    case 'shelfyear':
      return ['shelf'];
    case 'magazine':
      return ['issues'];
    case 'issue':
      return ['issue', 'issueNav'];
    case 'avlist':
      return ['avWorks'];
    case 'av':
      return ['avWork'];
    case 'halls':
      return ['halls'];
    case 'hall':
      return ['hall'];
    case 'glossary':
      return ['terms'];
    case 'term':
      return ['term'];
    case 'retouch':
      return ['retouchCases'];
    case 'retouchcase':
      return ['retouchCase'];
    case 'checklists':
      return ['checklists'];
    case 'checklist':
      return ['checklist'];
    case 'calendar':
      return ['calMonths'];
    case 'calendarmonth':
      return ['calMonth'];
    case 'courses':
      return ['courses'];
    case 'course':
      return ['course'];
    case 'critique':
      return ['critiqueWorks'];
    case 'critiquework':
      return ['critiqueWork'];
    case 'walks':
      return ['walks'];
    case 'walk':
      return ['walk'];
    case 'colors':
      return ['colorStudies'];
    case 'colorstudy':
      return ['colorStudy'];
    case 'interviews':
      return ['interviews'];
    case 'interview':
      return ['interview'];
    case 'challenges':
      return ['challenges'];
    case 'challenge':
      return ['challenge'];
    case 'film':
      return ['film'];
    case 'filmroll':
      return ['filmroll'];
    case 'composition':
      return ['composition'];
    case 'compositionstudy':
      return ['compositionstudy'];
    case 'calls':
      return ['calls'];
    case 'call':
      return ['call'];
    case 'behind':
      return ['behind'];
    case 'behindwork':
      return ['behindwork'];
    case 'portfolio':
      return ['portfolio'];
    case 'portfolioset':
      return ['portfolioset'];
    case 'circles':
      return ['circles'];
    case 'circle':
      return ['circle'];
    case 'qa':
      return ['qa'];
    case 'question':
      return ['question'];
    case 'polls':
      return ['polls'];
    case 'poll':
      return ['poll'];
    case 'activity':
      return ['activity'];
    case 'stream':
      return ['stream'];
    case 'relay':
      return ['relay'];
    case 'relaystory':
      return ['relaystory'];
    case 'meetups':
      return ['meetups'];
    case 'meetup':
      return ['meetup'];
    case 'bookclub':
      return ['bookclub'];
    case 'clubbook':
      return ['clubbook'];
    case 'threads':
      return ['threads'];
    case 'thread':
      return ['thread'];
    case 'profiles':
      return ['profiles'];
    case 'memberprofile':
      return ['memberprofile'];
    case 'weekly':
      return ['weekly'];
    case 'weeklyissue':
      return ['weeklyissue'];
    case 'bookmarks':
      return ['bookmarks'];
    case 'bookmark':
      return ['bookmark'];
    case 'treehole':
      return ['treehole'];
    case 'treenote':
      return ['treenote'];
    case 'swap':
      return ['swap'];
    case 'swapitem':
      return ['swapitem'];
    case 'life':
      return ['life'];
    case 'lifepost':
      return ['lifepost'];
    case 'guidelines':
      return ['guidelines'];
    case 'guideline':
      return ['guideline'];
    case 'habits':
      return ['habits'];
    case 'habit':
      return ['habit'];
    case 'wiki':
      return ['wiki'];
    case 'wikientry':
      return ['wikientry'];
    case 'local':
      return ['local'];
    case 'localboard':
      return ['localboard'];
    case 'prompts':
      return ['prompts'];
    case 'dailyprompt':
      return ['dailyprompt'];
    case 'lists':
      return ['lists'];
    case 'reclist':
      return ['reclist'];
    case 'capsules':
      return ['capsules'];
    case 'capsuleletter':
      return ['capsuleletter'];
    case 'explore':
      return ['explore'];
    case 'exploreroute':
      return ['exploreroute'];
    case 'penpals':
      return ['penpals'];
    case 'penletter':
      return ['penletter'];
    case 'watchlog':
      return ['watchlog'];
    case 'watchitem':
      return ['watchitem'];
    case 'squads':
      return ['squads'];
    case 'squaditem':
      return ['squaditem'];
    case 'wishes':
      return ['wishes'];
    case 'wishitem':
      return ['wishitem'];
    case 'study':
      return ['study'];
    case 'studyroom':
      return ['studyroom'];
    case 'quiz':
      return ['quiz'];
    case 'quizset':
      return ['quizset'];
    case 'debates':
      return ['debates'];
    case 'debateitem':
      return ['debateitem'];
    case 'welcome':
      return ['welcome'];
    case 'welcomeitem':
      return ['welcomeitem'];
    case 'year':
      return ['year'];
    case 'yearitem':
      return ['yearitem'];
    case 'bookdrift':
      return ['bookdrift'];
    case 'bookdriftitem':
      return ['bookdriftitem'];
    case 'shopnotes':
      return ['shopnotes'];
    case 'shopnoteitem':
      return ['shopnoteitem'];
    case 'retro':
      return ['retro'];
    case 'retroitem':
      return ['retroitem'];
    case 'howto':
      return ['howto'];
    case 'howtoitem':
      return ['howtoitem'];
    case 'milestones':
      return ['milestones'];
    case 'milestoneitem':
      return ['milestoneitem'];
    case 'studybuddy':
      return ['studybuddy'];
    case 'studybuddyitem':
      return ['studybuddyitem'];
    case 'playlists':
      return ['playlists'];
    case 'playlistsitem':
      return ['playlistsitem'];
    case 'trips':
      return ['trips'];
    case 'tripsitem':
      return ['tripsitem'];
    case 'fitness':
      return ['fitness'];
    case 'fitnessitem':
      return ['fitnessitem'];
    case 'pets':
      return ['pets'];
    case 'petsitem':
      return ['petsitem'];
    case 'poems':
      return ['poems'];
    case 'poemsitem':
      return ['poemsitem'];
    case 'volunteer':
      return ['volunteer'];
    case 'volunteeritem':
      return ['volunteeritem'];
    case 'careers':
      return ['careers'];
    case 'careersitem':
      return ['careersitem'];
    case 'pickup':
      return ['pickup'];
    case 'pickupitem':
      return ['pickupitem'];
    case 'dev':
      return ['snippets', 'til'];
    case 'snippets':
      return ['snippets'];
    case 'snippetitem':
      return ['snippetitem'];
    case 'til':
      return ['til'];
    case 'tilitem':
      return ['tilitem'];
    case 'uses':
      return ['uses'];
    case 'usesitem':
      return ['usesitem'];
    case 'postmortems':
      return ['postmortems'];
    case 'postmortemsitem':
      return ['postmortemsitem'];
    case 'goodfirst':
      return ['goodfirst'];
    case 'goodfirstitem':
      return ['goodfirstitem'];
    case 'papers':
      return ['papers'];
    case 'papersitem':
      return ['papersitem'];
    default:
      return [];
  }
}

/** 当前路由对应的顶级栏目序号（没有则 -1）。栏目与条目都来自栏目注册表 site-map.ts。 */
export function navIndex(route: Route): number {
  return sectionIndex(route.name);
}

/** 站点字标：站点名 + 一句话标语（衬线体）。 */
function brand(site: SiteData, cls = 'brand'): string {
  return `<a class="${cls}" href="${url('/')}" aria-label="${e(site.settings.siteTitle)} 首页"><span class="${cls}__name">${e(site.settings.siteTitle)}</span>${site.settings.siteDescription ? `<span class="${cls}__tag">${e(site.settings.siteDescription)}</span>` : ''}</a>`;
}

/** 顶部导航：字标、栏目（下划线表示当前）、搜索胶囊（⌘K）、深浅色、好朋友登录。 */
export function navbar(site: SiteData, route: Route): string {
  const items = navMenus(navIndex(route));
  return `<header class="nav" id="nav">
  <div class="nav__bar wrap">
    ${brand(site)}
    <nav class="nav__menus" aria-label="主导航">${items}</nav>
    <div class="nav__tools">
      <button class="nav__search js-search" type="button" aria-label="搜索（Ctrl K）">${icon('search')}<span class="nav__search-text">搜索文章、主题或关键词…</span><kbd class="nav__kbd">⌘K</kbd></button>
      <button class="nav__btn nav__btn--search js-search" type="button" aria-label="搜索">${icon('search')}</button>
      <button class="nav__btn js-theme" type="button" aria-label="切换深色 / 浅色模式" title="切换深色 / 浅色">${icon('moon', 'only-light')}${icon('sun', 'only-dark')}</button>
      <a class="nav__btn nav__bell js-notif-link" href="${url('/notifications/')}" aria-label="通知" title="通知" hidden>${icon('bell')}<span class="nav__dot js-notif-dot" hidden></span></a>
      <a class="nav__btn nav__bell nav__dm js-dm-link" href="${url('/messages/')}" aria-label="私信" title="私信" hidden>${icon('message')}<span class="nav__dot js-dm-dot" hidden></span></a>
      <a class="nav__btn nav__me js-me" href="${url('/join/')}" aria-label="好朋友登录 / 注册" title="好朋友登录 / 注册">${icon('user')}</a>
      <button class="nav__btn nav__toggle js-drawer" type="button" aria-label="打开菜单" aria-expanded="false" aria-controls="drawer"><usa-icon-morph class="js-menu-morph menu-morph" icons="menu,close" size="22" preset="stiff" aria-hidden="true">${icon('menu')}</usa-icon-morph></button>
    </div>
  </div>
</header>`;
}

/** 手机端菜单：从右侧滑出的面板。 */
export function drawer(site: SiteData): string {
  const groups = drawerGroups();
  return `<div class="drawer" id="drawer" hidden>
  <div class="drawer__mask js-drawer-close"></div>
  <aside class="drawer__panel" aria-label="菜单">
    <div class="drawer__head">${avatarImg(site.profile, 'drawer__avatar')}<div><strong>${e(site.profile.name)}</strong>${counts(site)}</div><button class="nav__btn drawer__close js-drawer-close" type="button" aria-label="关闭菜单" aria-controls="drawer"><usa-icon-morph class="js-menu-morph menu-morph" icons="menu,close" size="22" preset="stiff" aria-hidden="true">${icon('close')}</usa-icon-morph></button></div>
    <button class="drawer__search js-search" type="button">${icon('search')}<span>搜索文章、主题或关键词…</span></button>
    <nav class="drawer__mine" aria-label="我的"><a class="drawer__link" href="${url('/notifications/')}">${icon('bell')}<span>通知</span><span class="drawer__count js-notif-count" hidden></span></a><a class="drawer__link js-me-link" href="${url('/me/')}">${icon('user')}<span>我的</span></a></nav>
    <nav class="drawer__nav">${groups}</nav>
  </aside>
</div>`;
}

function counts(site: SiteData): string {
  return `<div class="counts">
  <a href="${url('/archives/')}"><b>${site.total}</b><span>文章</span></a>
  <a href="${url('/tags/')}"><b>${site.tags.length}</b><span>标签</span></a>
  <a href="${url('/categories/')}"><b>${site.categories.length}</b><span>分类</span></a>
</div>`;
}

/** 页脚引语（站长可以改这里）。 */
export const FOOTER_QUOTE = '保持好奇，持续创作，在平凡的日子里，发现不平凡的美。';

export function footer(site: SiteData): string {
  const year = new Date().getFullYear();
  const first = site.posts.length ? ymd(pubDate(site.posts[site.posts.length - 1]!)).y : String(year);
  const col = (title: string, links: [string, string][]) => `<div class="footer__col"><h2>${title}</h2><ul>${links.map(([l, h]) => `<li><a href="${url(h)}">${l}</a></li>`).join('')}</ul></div>`;
  return `<footer class="footer">
  <div class="footer__art" aria-hidden="true"></div>
  <div class="wrap footer__inner">
    <div class="footer__about">
      ${brand(site, 'fbrand')}
      ${socialRow(site.profile, 'socials footer__social')}
      <div class="viewers js-viewers"><usa-avatar-stack max="5" size="26" class="viewers__stack"></usa-avatar-stack><span class="viewers__text">正在统计在线访客…</span></div>
      <p class="footer__copy">© ${first === String(year) ? year : `${first} – ${year}`} ${e(site.settings.siteTitle)} · 动效：<a href="https://github.com/HarrisonCN/Motionary" target="_blank" rel="noopener noreferrer">Motionary</a> · <a href="${url('/admin/')}" rel="nofollow">后台</a></p>
    </div>
    <nav class="footer__cols" aria-label="页脚导航">
      ${col('内容', [['最新文章', '/archives/'], ['热门标签', '/tags/'], ['专题合集', '/categories/'], ['项目演示', '/opensource/#showcase'], ['搜索', '/search/']])}
      ${col('关于', [['关于我', '/about/'], ['此刻', '/now/'], ['时间线', '/timeline/'], ['留言与便签', '/guestbook/'], ['友链', '/links/']])}
      ${col('更多', [['RSS 订阅', '/subscribe/'], ['开源项目', '/opensource/'], ['更新日志', '/changelog/'], ['数据', '/stats/'], ['运行状态', '/status/'], ['隐私说明', '/privacy/']])}
    </nav>
    <figure class="footer__quote"><blockquote>“${e(FOOTER_QUOTE)}”</blockquote><figcaption>—— ${e(site.profile.name)}</figcaption></figure>
  </div>
</footer>`;
}

// ---------------------------------------------------------------- 瓷砖
export type Size = 'xl' | 'l' | 'm' | 's' | 'full' | 'half' | 'third' | 'twothird' | 'quarter';
/** 一个 bento 瓷砖。size 决定在 12 列网格里的跨度；rows 决定行跨度。 */
export function tile(size: Size, body: string, o: { cls?: string; rows?: number; tag?: string; attrs?: string; label?: string; href?: string } = {}): string {
  const tag = o.href ? 'a' : (o.tag ?? 'section');
  const href = o.href ? ` href="${o.href}"` : '';
  return `<${tag} class="tile tile--${size}${o.rows ? ` tile--r${o.rows}` : ''} reveal${o.cls ? ` ${o.cls}` : ''}"${href}${o.label ? ` aria-label="${e(o.label)}"` : ''}${o.attrs ? ` ${o.attrs}` : ''}>${body}</${tag}>`;
}
export const kicker = (ic: string, text: string) => `<p class="tile__kicker">${icon(ic)}<span>${text}</span></p>`;
export const more = (href: string, text = '查看全部') => `<a class="tile__more" href="${href}">${text}${icon('arrowRight')}</a>`;
export const bento = (inner: string, cls = '', attrs = '') => `<div class="bento${cls ? ` ${cls}` : ''}"${attrs ? ` ${attrs}` : ''}>${inner}</div>`;

/** 页首瓷砖：大标题 + 副标题 + 可选背景图。 */
export function pageHead(title: string, sub = '', image?: string | null, extra = ''): string {
  return bento(
    tile('full', `${image ? `<div class="head-tile__bg"${bgStyle(image)}></div>` : ''}<div class="head-tile__body"><h1 class="head-tile__title" data-split>${e(title)}</h1>${sub ? `<p class="head-tile__sub">${sub}</p>` : ''}</div>${extra}`, {
      cls: `head-tile${image ? ' head-tile--img' : ''}`,
      tag: 'header',
    }),
    'bento--head',
  );
}

/** 站长徽章：珍珠母贝材质。 */
export function ownerBadge(): string {
  return `<usa-fx class="badge-fx" effect="pearlescent" trigger="load"><span class="badge badge--pearl" title="站长">站长</span></usa-fx>`;
}
/** 好朋友徽章：拉丝金属 / 珍珠母贝材质，刻有自定义编号（社交 ID）。 */
export function memberBadge(code: string, label: string, style: 'pearlescent' | 'brushed-metal' = 'brushed-metal', design?: unknown): string {
  // 新接口返回 design（DIY 设计，已在服务端校验；这里再宽松归一化一次）；旧接口 / 站长自己的 ID 徽章保持原来的材质
  if (design !== undefined) return badgeHtml(code, label, design, style);
  const cls = style === 'pearlescent' ? 'badge--pearl' : 'badge--metal';
  return `<usa-fx class="badge-fx" effect="${style}" trigger="load"><span class="badge ${cls}" title="${e(label)}"><span class="badge__code">${e(code)}</span></span></usa-fx>`;
}
/** 认证标记（站长） */
export const verifiedMark = () => `<span class="verified" role="img" aria-label="站长认证" title="站长认证">${icon('verified')}</span>`;

/**
 * 社交图标一排。带「社交 ID」（handle）的图标点开会弹出 ID 卡片（可复制、可打开主页）；
 * 没有 JS 时就是普通链接。
 */
export function socialRow(p: Profile, cls = 'socials'): string {
  const items = p.links
    .map((l) => {
      const href = safeHref(l.url);
      if (!href) return '';
      const ext = /^https?:/i.test(href);
      const handle = (l.handle ?? '').trim();
      const ic = SOCIAL_ICON[l.icon ?? 'link'] ?? 'link';
      return `<a class="soc${handle ? ' js-soc' : ''}" href="${e(href)}" title="${e(handle ? `${l.label}：${handle}` : l.label)}" aria-label="${e(handle ? `${l.label}（社交 ID：${handle}）` : l.label)}"${handle ? ` data-handle="${e(handle)}" data-label="${e(l.label)}" data-icon="${e(ic)}" aria-haspopup="dialog"` : ''}${ext ? ' target="_blank" rel="noopener noreferrer me"' : ''}>${icon(ic)}</a>`;
    })
    .join('');
  return items ? `<div class="${cls}">${items}</div>` : '';
}

/** 个人卡片数字：「文章」自动统计，其余来自资料里的 stats（示例数字可在后台修改）。 */
function profileStats(site: SiteData): [string, string][] {
  const own = (site.profile.stats ?? []).slice(0, 2).map((s) => [s.value, s.label] as [string, string]);
  return [[String(site.total), '文章'], ...(own.length ? own : ([[String(site.tags.length), '标签'], [String(site.categories.length), '分类']] as [string, string][]))];
}

/** 个人卡片（首页侧栏 / 关于页共用）：山景封面、圆形头像、认证标记、社交 ID 徽章、身份、简介、社交图标、数字。 */
export function profileCard(site: SiteData, size: Size = 'quarter', rows?: number): string {
  const p = site.profile;
  const role = p.role || '';
  return tile(
    size,
    `<div class="pc__cover" aria-hidden="true"></div>
  <div class="pc__avatar">${avatarImg(p, 'pc__img')}</div>
  <h2 class="pc__name"><span class="pc__name-text">${e(p.name)}</span>${verifiedMark()}</h2>
  ${role ? `<p class="pc__role">${e(role)}</p>` : ''}
  ${p.tagline ? `<p class="pc__bio">${e(p.tagline)}</p>` : ''}
  <p class="pc__ids">${ownerBadge()}${memberBadge('ID·0001', '站长社交 ID', 'brushed-metal')}</p>
  ${socialRow(p, 'socials pc__social')}
  <div class="pc__stats">${profileStats(site)
    .map(([v, l]) => `<div><b>${e(v)}</b><span>${e(l)}</span></div>`)
    .join('')}</div>`,
    { cls: 'profile-card', rows, label: '个人卡片', tag: 'section' },
  );
}

export function tagCloud(tags: TagCount[], max = 40): string {
  if (!tags.length) return '<p class="empty">暂无标签。</p>';
  const top = Math.max(...tags.map((t) => t.count));
  return `<div class="tag-cloud">${tags
    .slice(0, max)
    .map((t) => {
      const w = top > 1 ? (t.count - 1) / (top - 1) : 0;
      return `<a href="${tagPath(t.tag)}" class="tag-pill" style="--h:${hashHue(t.tag)};--w:${w.toFixed(2)}">${e(t.tag)}<sup>${t.count}</sup></a>`;
    })
    .join('')}</div>`;
}

function categoryList(cats: CategoryCount[]): string {
  if (!cats.length) return '<p class="empty">暂无分类。</p>';
  return `<ul class="cat-list">${cats.map((c) => `<li><a href="${categoryPath(c.category)}"><span>${e(c.category)}</span><b>${c.count}</b></a></li>`).join('')}</ul>`;
}

function postMeta(p: PostSummary, opts: { updated?: boolean } = {}): string {
  const date = pubDate(p);
  const showUpd = opts.updated !== false && p.updatedAt && formatDate(p.updatedAt) !== formatDate(date);
  return `<div class="post-meta">
  ${p.pinned ? `<span class="post-meta__pin">${icon('pin')}置顶</span>` : ''}
  <span>${icon('calendar')}发表于 <time datetime="${e(date)}">${formatDate(date)}</time></span>
  ${showUpd ? `<span class="post-meta__upd">${icon('history')}更新于 <time datetime="${e(p.updatedAt)}">${formatDate(p.updatedAt)}</time></span>` : ''}
  ${p.category ? `<span>${icon('folder')}<a href="${categoryPath(p.category)}">${e(p.category)}</a></span>` : ''}
  ${p.tags.length ? `<span class="post-meta__tags">${icon('tag')}${p.tags.map((t) => `<a href="${tagPath(t)}">${e(t)}</a>`).join('<i>·</i>')}</span>` : ''}
</div>`;
}

/** 文章瓷砖：封面 + 标题 + 摘要。big 时为大瓷砖（封面铺满，文字压在渐变上）。 */
export function postCard(p: PostSummary, i: number, size: Size = 'third', big = false, rows?: number, featured = false): string {
  const cover = img(p.coverUrl, p.title, 'post-tile__img', { sizes: big ? '(max-width: 768px) 100vw, 640px' : '(max-width: 768px) 100vw, 400px', eager: i === 0 && big });
  const body = `<usa-spatial-card class="post-tile__spatial" max="6"><a class="post-tile__link" href="${postPath(p.slug)}">
  <span class="post-tile__cover" data-depth="1">${cover || `<span class="post-tile__ph" style="--h:${hashHue(p.slug)}">${icon('file')}</span>`}</span>
  <span class="post-tile__info" data-depth="2">
    <span class="post-tile__chips">${p.kind === 'essay' ? `<span class="chip chip--accent">${icon('aperture')}影集</span>` : ''}${featured ? `<span class="chip chip--accent">${icon('star')}精选</span>` : ''}${p.pinned ? `<span class="chip chip--accent">${icon('pin')}置顶</span>` : ''}${p.category ? `<span class="chip">${e(p.category)}</span>` : ''}<span class="chip chip--ghost">${formatDate(pubDate(p))}</span></span>
    <span class="post-tile__title">${e(p.title)}</span>
    ${p.summary ? `<span class="post-tile__excerpt">${e(p.summary)}</span>` : ''}
    <span class="post-tile__foot">${icon('clock')}${readingMinutes(p.wordCount || 0)} 分钟 · ${formatCount(p.wordCount || 0)} 字${p.tags.length ? ` · ${p.tags.slice(0, 3).map((t) => `#${e(t)}`).join(' ')}` : ''}</span>
  </span></a></usa-spatial-card>`;
  return tile(size, body, { cls: `post-tile post-card${big ? ' post-tile--big' : ''}${p.coverUrl ? '' : ' post-tile--nocover'}`, rows: big ? 2 : rows, tag: 'article' });
}

function pagination(page: number, pages: number): string {
  if (pages <= 1) return '';
  const nums: string[] = [];
  for (let n = 1; n <= pages; n++) nums.push(n === page ? `<span class="pager__num" aria-current="page">${n}</span>` : `<a class="pager__num" href="${pagePath(n)}">${n}</a>`);
  return `<nav class="pager" aria-label="分页">
  <usa-pagination total="${pages}" page="${page}" siblings="1" class="pager__usa"></usa-pagination>
  <div class="pager__fallback">${page > 1 ? `<a class="pager__num" href="${pagePath(page - 1)}" aria-label="上一页">${icon('chevronLeft')}</a>` : ''}${nums.join('')}${page < pages ? `<a class="pager__num" href="${pagePath(page + 1)}" aria-label="下一页">${icon('chevronRight')}</a>` : ''}</div>
</nav>`;
}

// ---------------------------------------------------------------- 页面
export function shell(site: SiteData, route: Route, o: Partial<Page> & { title: string }): Page {
  const t = o.title === site.settings.siteTitle ? o.title : `${o.title} | ${site.settings.siteTitle}`;
  return {
    title: t,
    description: o.description ?? site.settings.siteDescription,
    route,
    top: o.top ?? pageHead(o.title, '', site.settings.heroImage),
    main: o.main ?? '',
    aside: o.aside ?? '',
    kind: o.kind ?? `page--${route.name}`,
  };
}

// ---------------------------------------------------------------- 首页（双栏：内容 + 侧栏）
/** 分类 / 标签的颜色（固定几种常用分类，其余按名字散列）。 */
const TONES = ['blue', 'green', 'orange', 'purple', 'pink', 'teal'] as const;
const TONE_OF: Record<string, (typeof TONES)[number]> = {
  摄影: 'blue', 旅行: 'pink', 随笔: 'green', 生活: 'green', 前端: 'purple', 技术: 'purple', 动效: 'purple', 产品: 'orange', AI: 'orange', 器材: 'teal', 设计: 'green',
};
export function tone(name: string): (typeof TONES)[number] {
  return TONE_OF[name] ?? TONES[hashHue(name) % TONES.length]!;
}
/** 彩色分类小标签。inLink=true 时输出 span（外层已经是链接）。 */
export function catChip(name: string, cls = '', inLink = false): string {
  const c = `cchip cchip--${tone(name)}${cls ? ` ${cls}` : ''}`;
  return inLink ? `<span class="${c}">${e(name)}</span>` : `<a class="${c}" href="${categoryPath(name)}">${e(name)}</a>`;
}
/** 本地收藏（书签）按钮：只存在访客自己的浏览器里。 */
export function bookmarkBtn(p: PostSummary): string {
  return `<button class="bm js-bookmark" type="button" data-slug="${e(p.slug)}" aria-pressed="false" aria-label="收藏《${e(p.title)}》" title="收藏到本机">${icon('bookmark')}</button>`;
}
function metaBits(p: PostSummary): string {
  const d = pubDate(p);
  return `<time datetime="${e(d)}">${formatDate(d)}</time><span class="meta-read" title="预计阅读时长">${icon('clock')}${readingMinutes(p.wordCount || 0)} 分钟</span>`;
}
/** 区块标题：图标 + 标题 + 副标题 + 「查看更多」。 */
export function secHead(ic: string, title: string, sub: string, moreHref?: string, id?: string): string {
  return `<header class="sec-head"><h2 class="sec-head__title"${id ? ` id="${id}"` : ''}>${icon(ic, `sec-head__ic sec-head__ic--${ic}`)}<span>${title}</span></h2>${sub ? `<span class="sec-head__sub">${sub}</span>` : ''}${moreHref ? `<a class="more-pill" href="${moreHref}">查看更多${icon('arrowRight')}</a>` : ''}</header>`;
}
const pad2 = (n: number) => String(n).padStart(2, '0');

/** 首图轮播：大图、分类、衬线大标题、摘要、阅读全文；圆点、计数、左右箭头、暂停。自动播放尊重「减少动态效果」。 */
export function heroCarousel(posts: PostSummary[]): string {
  if (!posts.length) return '';
  const n = posts.length;
  const slides = posts
    .map(
      (p, i) => `<article class="slide${i === 0 ? ' is-active' : ''}" id="slide-${i}" aria-roledescription="slide" aria-label="第 ${i + 1} / ${n} 张"${i ? ' aria-hidden="true" inert' : ''}>
    ${img(p.coverUrl, p.title, 'slide__img', { sizes: '(max-width: 900px) 100vw, 860px', eager: i === 0 })}
    <div class="slide__body">
      ${p.category ? catChip(p.category, 'cchip--glass') : ''}
      <h2 class="slide__title"><a href="${postPath(p.slug)}">${e(p.title)}</a></h2>
      ${p.summary ? `<p class="slide__excerpt">${e(p.summary)}</p>` : ''}
      <a class="btn btn--white slide__cta" href="${postPath(p.slug)}" tabindex="${i ? '-1' : '0'}">阅读全文${icon('arrowRight')}</a>
    </div>
  </article>`,
    )
    .join('');
  const dots = posts.map((p, i) => `<button class="carousel__dot js-car-dot" type="button" data-i="${i}" aria-label="第 ${i + 1} 张：${e(p.title)}"${i === 0 ? ' aria-current="true"' : ''}></button>`).join('');
  return `<section class="carousel js-carousel" aria-roledescription="carousel" aria-label="头条文章" data-count="${n}">
  <div class="carousel__track" aria-live="off">${slides}</div>
  ${n > 1 ? `<div class="carousel__dots" role="group" aria-label="选择头条">${dots}</div>
  <div class="carousel__ctrl">
    <span class="carousel__count"><b class="js-car-i">01</b> / ${pad2(n)}</span>
    <button class="carousel__btn js-car-pause" type="button" aria-label="暂停自动播放" aria-pressed="false">${icon('pause', 'only-play')}${icon('play', 'only-paused')}</button>
    <button class="carousel__btn js-car-prev" type="button" aria-label="上一张">${icon('chevronLeft')}</button>
    <button class="carousel__btn js-car-next" type="button" aria-label="下一张">${icon('chevronRight')}</button>
  </div>` : ''}
</section>`;
}

/** 精选文章卡片：封面 + 彩色分类 + 标题 + 摘要 + 日期 / 阅读时长 + 收藏。 */
export function featureCard(p: PostSummary): string {
  return `<article class="fcard reveal">
  <a class="fcard__media" href="${postPath(p.slug)}" tabindex="-1" aria-hidden="true">${img(p.coverUrl, '', 'fcard__img', { sizes: '(max-width: 700px) 100vw, 300px' }) || `<span class="ph" style="--h:${hashHue(p.slug)}">${icon('file')}</span>`}</a>
  ${p.category ? catChip(p.category, 'fcard__chip') : ''}
  <h3 class="fcard__title"><a href="${postPath(p.slug)}">${e(p.title)}</a></h3>
  ${p.summary ? `<p class="fcard__excerpt">${e(p.summary)}</p>` : ''}
  <div class="fcard__meta">${metaBits(p)}${bookmarkBtn(p)}</div>
</article>`;
}

/** 最新文章一行：缩略图 + 标题 + 摘要 + 彩色标签 + 日期 / 阅读时长 + 收藏。 */
export function postRow(p: PostSummary): string {
  const label = p.category ?? p.tags[0];
  return `<article class="lrow post-card reveal">
  <a class="lrow__thumb" href="${postPath(p.slug)}" tabindex="-1" aria-hidden="true">${img(p.coverUrl, '', 'lrow__img', { sizes: '180px' }) || `<span class="ph" style="--h:${hashHue(p.slug)}">${icon('file')}</span>`}</a>
  <div class="lrow__body">
    <h3 class="lrow__title">${p.pinned ? `<span class="pin-flag">${icon('pin')}置顶</span>` : ''}<a href="${postPath(p.slug)}">${e(p.title)}</a></h3>
    ${p.summary ? `<p class="lrow__excerpt">${e(p.summary)}</p>` : ''}
    <div class="lrow__meta">${label ? (p.category ? catChip(label) : `<a class="cchip cchip--${tone(label)}" href="${tagPath(label)}">${e(label)}</a>`) : ''}${metaBits(p)}</div>
  </div>
  ${bookmarkBtn(p)}
</article>`;
}

function featuredPanel(list: PostSummary[]): string {
  if (!list.length) return '';
  return `<section class="panel panel--featured" aria-labelledby="h-featured">${secHead('flame', '精选文章', '记录真实的生活，分享有温度的创作', url('/archives/'), 'h-featured')}
  <div class="fgrid">${list.map(featureCard).join('')}</div></section>`;
}

function latestPanel(list: PostSummary[], page: number, pages: number, total: number): string {
  return `<section class="panel panel--latest js-paged" aria-labelledby="h-latest">${secHead('clock', page > 1 ? `最新文章 · 第 ${page} 页` : '最新文章', page > 1 ? `全部 ${total} 篇` : '持续更新创作与思考', url('/archives/'), 'h-latest')}
  <div class="llist" id="latest-list">${listRows(list)}</div>
  ${pagination(page, pages)}</section>`;
}
const listRows = (list: PostSummary[]) => (list.length ? list.map(postRow).join('') : '<p class="empty">还没有文章。</p>');

/** 栏目内翻页用：只取「最新文章」这一栏需要替换的部分（标题、副标题、列表、分页条、页面标题）。 */
export function latestParts(site: SiteData, page: number): { page: number; pages: number; title: string; sub: string; rows: string; pager: string; docTitle: string } | null {
  const per = Math.max(1, site.settings.postsPerPage);
  const pages = Math.max(1, Math.ceil(site.posts.length / per));
  if (!Number.isInteger(page) || page < 1 || page > pages) return null;
  const list = site.posts.slice((page - 1) * per, page * per);
  const t = site.settings.siteTitle;
  return {
    page,
    pages,
    title: page > 1 ? `最新文章 · 第 ${page} 页` : '最新文章',
    sub: page > 1 ? `全部 ${site.total} 篇` : '持续更新创作与思考',
    rows: listRows(list),
    pager: pagination(page, pages),
    docTitle: page > 1 ? `第 ${page} 页 | ${t}` : t,
  };
}

/** 侧栏卡片外壳 */
/** 表情回应条：计数由浏览器端拉取；旧 Worker 没有接口时整条隐藏。 */
export function reactionsBar(slug: string): string {
  return `<div class="reactions js-reactions" data-slug="${e(slug)}" role="group" aria-label="表情回应"><span class="reactions__label">${icon('sparkles')}留下你的回应</span><div class="reactions__list">${REACTIONS.map(
    (r) => `<button class="react" type="button" data-emoji="${r.emoji}" aria-pressed="false" aria-label="${r.label}" title="${r.label}"><span class="react__e" aria-hidden="true">${r.emoji}</span><span class="react__n" aria-hidden="true"></span></button>`,
  ).join('')}</div></div>`;
}

/** 继续阅读：内容来自访客本机的阅读记录（localStorage），没有记录时不显示。 */
export function continueCard(): string {
  return `<section class="side-card continue-card js-continue" hidden aria-labelledby="continue-h">${secHead('history', '继续阅读', '', undefined, 'continue-h')}<ul class="continue-list"></ul><button class="link-btn js-continue-clear" type="button">清除阅读记录</button></section>`;
}

function sideCard(cls: string, body: string, label: string): string {
  return `<section class="side-card ${cls} reveal" aria-label="${e(label)}">${body}</section>`;
}

/** 订阅：邮箱 → 「成为好朋友」（邮箱验证码）；也给出 RSS / JSON Feed。纯静态，没有假的后端。 */
/** L17 首页的发现入口：静态链接（不加载社交代码），不需要关注任何人就能逛到话题、作品、创作者和摄影活动。 */
export function discoverCard(): string {
  // 开发者定位（2026-12）：话题按编程、设计、建模排在前面；摄影话题和摄影活动不再放在首页入口
  const topics: [string, string][] = [['coding', '编程'], ['design', '设计'], ['modeling', '建模'], ['hardware', '硬件'], ['daily', '日常']];
  return sideCard(
    'disc-card',
    `${secHead('sparkles', '社区发现', '', url('/discover/'))}<p class="muted small">不用先关注谁：从话题和精选创作者开始逛。</p><nav class="pills" aria-label="社区话题">${topics.map(([s, n]) => `<a class="pill" href="${url(`/t/${s}/`)}">${n}</a>`).join('')}</nav>`,
    '社区发现',
  );
}
export function subscribeCard(): string {
  return sideCard(
    'sub-card',
    `<div class="sub-card__head"><span class="sub-card__ic">${icon('send')}</span><div><h2>订阅我的更新</h2><p>每周分享开发日志、动效和 3D 世界的进展。</p></div></div>
  <form class="sub-form js-sub-form" action="${url('/join/')}" method="get" novalidate>
    <label class="sub-form__field">${icon('mail')}<span class="visually-hidden">邮箱地址</span><input type="email" name="email" placeholder="输入你的邮箱地址" autocomplete="email" maxlength="120" required></label>
    <button class="btn btn--primary btn--block" type="submit">${icon('send')}<span>立即订阅</span></button>
  </form>
  <p class="sub-card__alt">邮箱订阅会带你去「成为好朋友」，用验证码确认邮箱；也可以用 <a href="${url('/rss.xml')}">RSS</a> 或 <a href="${url('/feed.json')}">JSON Feed</a> 订阅。</p>`,
    '订阅我的更新',
  );
}

/** 热门文章：没有阅读量统计，按站长的「精选」顺序、置顶、新旧排序。 */
export function hotPosts(site: SiteData, n = 5): PostSummary[] {
  const rank = new Map(site.settings.featuredSlugs.map((s, i) => [s, i]));
  return [...site.posts]
    .sort((a, b) => (rank.get(a.slug) ?? 99) - (rank.get(b.slug) ?? 99) || Number(b.pinned) - Number(a.pinned) || (pubDate(b) > pubDate(a) ? 1 : -1))
    .slice(0, n);
}
function hotCard(site: SiteData): string {
  const list = hotPosts(site);
  if (!list.length) return '';
  return sideCard(
    'hot-card',
    `${secHead('flame', '热门文章', '', url('/archives/'))}<ol class="hot">${list
      .map(
        (p, i) => `<li><a class="hot__item" href="${postPath(p.slug)}"><span class="hot__n hot__n--${i + 1}">${i + 1}</span><span class="hot__text"><b>${e(p.title)}</b>${p.summary ? `<span class="hot__sum">${e(p.summary)}</span>` : ''}<time datetime="${e(pubDate(p))}">${formatDate(pubDate(p))}</time></span>${img(p.coverUrl, '', 'hot__img', { sizes: '64px' })}</a></li>`,
      )
      .join('')}</ol>`,
    '热门文章',
  );
}
function tagsCard(site: SiteData): string {
  const tags = [...site.tags].sort((a, b) => b.count - a.count).slice(0, 10);
  if (!tags.length) return '';
  return sideCard(
    'tags-card',
    `${secHead('tag', '热门标签', '', url('/tags/'))}<div class="pills">${tags.map((t, i) => `<a class="pill${i === 0 ? ' pill--on' : ''}" href="${tagPath(t.tag)}">${e(t.tag)} <span>(${t.count})</span></a>`).join('')}</div>`,
    '热门标签',
  );
}
/** 访客便签：首页侧栏展示最近几张，点进留言板可以贴新的。 */
function notesCard(notes: StickyNote[]): string {
  const list = notes.filter((n) => !n.hidden).slice(-4).reverse();
  return sideCard(
    'notes-card',
    `${secHead('pin', '访客便签', '', url('/guestbook/#wall'))}${
      list.length
        ? `<ul class="notes-mini">${list.map((n, i) => `<li class="note note--${e(n.color)}" style="--r:${[-2, 1.5, -1, 2][i % 4]}deg"><p>${noteTextHtml(n.content, n.style, n.color)}</p><small>— ${e(n.name)}</small></li>`).join('')}</ul>`
        : '<p class="empty">还没有便签，来贴第一张吧。</p>'
    }<a class="btn btn--soft btn--block" href="${url('/guestbook/#wall')}">${icon('plus')}贴一张便签</a>`,
    '访客便签',
  );
}
function announceCard(site: SiteData): string {
  if (!site.settings.sections.announcement || !site.settings.announcement) return '';
  return sideCard('announce-card widget--announce', `${secHead('megaphone', '公告', '')}<div class="prose prose--sm">${md(site.settings.announcement)}</div>`, '公告');
}

/** 节日卡片：只在节日期间出现（festivals 表里配置的日期范围）。 */
export function festivalTile(list: Festival[] | undefined, now = new Date()): string {
  const f = list?.length ? activeFestival(list, now) : null;
  if (!f) return '';
  return `<section class="side-card fest-tile fest-tile--on reveal" data-festival="${e(f.id)}" aria-label="${e(f.name)}">
  ${secHead('sparkles', '今天是节日', '')}
  <usa-festival-banner theme="${e(f.theme)}" label="${e(f.name)}" class="festival festival--tile">${festivalText(f)}</usa-festival-banner>
  <div class="fest__row"><b class="fest__name">${e(f.name)}</b><span class="fest__days">快乐！</span></div>
  <usa-click effect="confetti" class="fest__click"><button class="btn btn--sm btn--soft" type="button">${icon('sparkles')}撒花庆祝</button></usa-click>
</section>`;
}

export function homePage(site: SiteData, page = 1, x: Extra = {}): Page {
  const per = Math.max(1, site.settings.postsPerPage);
  const pages = Math.max(1, Math.ceil(site.posts.length / per));
  const list = site.posts.slice((page - 1) * per, page * per);
  const s = site.settings;
  const featured = s.sections.featured ? (s.featuredSlugs.map((slug) => site.posts.find((p) => p.slug === slug)).filter(Boolean) as PostSummary[]).slice(0, 3) : [];
  const fset = new Set(featured.map((p) => p.slug));
  const slides = [...site.posts.filter((p) => p.pinned), ...site.posts.filter((p) => !p.pinned)].filter((p) => p.coverUrl && !fset.has(p.slug)).slice(0, 5);
  const side = page === 1
    ? [
        s.sections.about ? profileCard(site, 'full') : '',
        continueCard(),
        discoverCard(),
        dailyPhotoCard(x.works ?? []),
        subscribeCard(),
        festivalTile(site.festivals),
        s.sections.latest ? hotCard(site) : '',
        s.sections.tags ? tagsCard(site) : '',
        notesCard(x.notes ?? []),
        announceCard(site),
      ].join('')
    : [subscribeCard(), s.sections.tags ? tagsCard(site) : ''].join('');
  const mainCol = page === 1
    ? `${s.sections.hero ? heroCarousel(slides) : ''}${featuredPanel(featured)}${s.sections.postList ? latestPanel(list, page, pages, site.total) : ''}${homeSections(site, x)}`
    : latestPanel(list, page, pages, site.total);
  return shell(site, { name: 'home', page }, {
    title: page > 1 ? `第 ${page} 页` : s.siteTitle,
    description: s.siteDescription,
    top: '',
    main: `<h1 class="visually-hidden">${e(s.siteTitle)}${page > 1 ? ` · 第 ${page} 页` : ''}</h1><div class="home" id="content"><div class="home__main">${mainCol}</div><aside class="home__side" aria-label="侧栏">${side}</aside></div>`,
    kind: page > 1 ? 'page--home page--list' : 'page--home',
  });
}


// ---------------------------------------------------------------- 文章工具：阅读设置 / 朗读 / 系列 / 评论
/** 文章顶部工具条：阅读设置（字号、行距、字体、宽度、护眼）+ 朗读（不支持 Web Speech 时整组隐藏）。 */
export function postTools(): string {
  const seg = (name: string, label: string, opts: [string, string][]) =>
    `<fieldset class="rs__fs"><legend>${label}</legend><div class="rs__seg">${opts.map(([v, l]) => `<label class="rs__opt"><input type="radio" name="rs-${name}" value="${v}" data-rs="${name}"><span>${l}</span></label>`).join('')}</div></fieldset>`;
  return `<div class="post-tools" role="toolbar" aria-label="阅读工具">
  <button class="pt-btn js-rs-toggle" type="button" aria-expanded="false" aria-controls="rs-panel">${icon('settings')}<span>阅读设置</span></button>
  <button class="pt-btn js-later-toggle" type="button" aria-pressed="false" title="加入稍后读（只存在这台设备上）">${icon('bookmark')}<span class="js-later-label">稍后读</span></button>
  <div class="tts js-tts" hidden role="group" aria-label="朗读"><button class="pt-btn js-tts-play" type="button" aria-pressed="false">${icon('play', 'tts__ic-play')}${icon('pause', 'tts__ic-pause')}<span class="js-tts-label">朗读全文</span></button><button class="pt-btn pt-btn--icon js-tts-stop" type="button" aria-label="停止朗读" disabled>${icon('close')}</button><label class="tts__rate">语速 <select class="js-tts-rate"><option value="0.8">0.8×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label><span class="tts__status js-tts-status muted small" aria-live="polite"></span></div>
  <div class="rs-panel" id="rs-panel" hidden role="group" aria-label="阅读设置">
    ${seg('size', '字号', [['s', '小'], ['m', '中'], ['l', '大'], ['xl', '特大']])}
    ${seg('lh', '行距', [['tight', '紧凑'], ['normal', '适中'], ['loose', '宽松']])}
    ${seg('font', '字体', [['sans', '黑体'], ['serif', '宋体']])}
    ${seg('width', '版心', [['narrow', '窄'], ['normal', '标准'], ['wide', '宽']])}
    ${seg('theme', '主题', [['default', '默认'], ['sepia', '护眼']])}
    <button class="link-btn js-rs-reset" type="button">恢复默认</button>
  </div>
</div>`;
}

/** 系列连载：进度条 + 全部篇目 + 系列内上一篇 / 下一篇。 */
export function seriesNav(s: { name: string; posts: PostSummary[]; index: number; prev: PostSummary | null; next: PostSummary | null }, slug: string): string {
  const n = s.posts.length;
  const pct = Math.round(((s.index + 1) / n) * 100);
  return `<nav class="series-nav" aria-label="系列连载：${e(s.name)}">
  <p class="series-nav__kicker">${icon('list')}<span>系列连载 · <b><a href="${url(`/series/${encodeURIComponent(s.name)}/`)}">${e(s.name)}</a></b></span><span class="series-nav__pos">第 ${s.index + 1} / ${n} 篇</span></p>
  <div class="series-nav__bar" role="progressbar" aria-label="系列阅读进度" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${s.index + 1}" aria-valuetext="第 ${s.index + 1} 篇，共 ${n} 篇"><span style="width:${pct}%"></span></div>
  <ol class="series-nav__list">${s.posts.map((p, i) => (p.slug === slug ? `<li class="is-current" aria-current="page"><span class="series-nav__n">${i + 1}</span><span>${e(p.title)}</span></li>` : `<li><span class="series-nav__n">${i + 1}</span><a href="${postPath(p.slug)}">${e(p.title)}</a></li>`)).join('')}</ol>
  <div class="series-nav__pn">${s.prev ? `<a class="series-nav__a series-nav__a--prev" href="${postPath(s.prev.slug)}" rel="prev">${icon('arrowLeft')}<span><small>系列上一篇</small>${e(s.prev.title)}</span></a>` : '<span></span>'}${s.next ? `<a class="series-nav__a series-nav__a--next" href="${postPath(s.next.slug)}" rel="next"><span><small>系列下一篇</small>${e(s.next.title)}</span>${icon('arrowRight')}</a>` : '<span class="series-nav__done muted small">已经是系列最新一篇</span>'}</div>
</nav>`;
}

/** 评论区外壳：列表由浏览器端拉取（comments-client.ts）；表单带蜜罐字段。旧 Worker 没有评论接口时整块隐藏。 */
/** microformats 的 dt-*：统一成 ISO 8601（解析不了就原样） */
const isoOr = (v: string) => {
  const t = Date.parse(v);
  return Number.isNaN(t) ? v : new Date(t).toISOString();
};
export function commentsSection(slug: string): string {
  return `<section class="tile tile--full pcomments js-comments reveal" id="comments" data-slug="${e(slug)}" aria-labelledby="h-comments">
  <h2 class="pcomments__h" id="h-comments">${icon('message')}评论 <span class="pcomments__n js-c-count"></span></h2>
  <form class="c-form js-c-form" novalidate>
    <div class="c-form__row"><label class="c-field"><span>昵称</span><input name="name" maxlength="30" required autocomplete="nickname" class="js-c-name"></label><span class="c-form__me js-c-me muted small" hidden></span></div>
    <label class="c-field"><span>说点什么</span><textarea name="content" rows="3" maxlength="1000" required class="js-c-content"></textarea></label>
    <div class="c-hp" aria-hidden="true"><label>主页<input name="homepage" tabindex="-1" autocomplete="off"></label></div>
    <div class="c-form__foot"><span class="muted small">支持 <code>**粗体**</code> <code>*斜体*</code> <code>\`代码\`</code> <code>[链接](https://…)</code> <code>&gt; 引用</code>；访客评论审核后显示。</span><button class="btn btn--primary btn--sm" type="submit">${icon('send')}发表评论</button></div>
    <p class="c-form__msg js-c-msg" role="status" aria-live="polite"></p>
  </form>
  <div class="c-list js-c-list"><p class="muted">评论加载中…</p></div>
</section>`;
}

/** 首页侧栏：每日一图（按日期轮换的作品，同一天所有人看到同一张）。 */
export function dailyPhotoCard(works: Work[], now = new Date()): string {
  const w = dailyWork(works, now);
  if (!w) return '';
  const day = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric' }).format(now);
  const exif = [w.focal, w.aperture, w.shutter, w.iso ? `ISO ${w.iso}` : ''].filter(Boolean).join(' · ');
  return sideCard(
    'daily-card js-daily',
    `${secHead('image', '每日一图', day)}<a class="daily-card__img" href="${url('/works/')}#${e(w.id)}">${img(w.url, w.title, 'daily-card__photo', { sizes: '320px', w: w.width || undefined, h: w.height || undefined })}</a>
<p class="daily-card__t"><b>${e(w.title)}</b>${w.location ? `<span class="muted small">${icon('mapPin')}${e(w.location)}</span>` : ''}</p>${exif ? `<p class="daily-card__exif small">${e(exif)}</p>` : ''}<a class="tile__more" href="${url('/map/')}">在照片地图上看${icon('arrowRight')}</a>`,
    '每日一图',
  );
}

/** 照片地图：内置点阵世界地图 + 作品点位（只有作品自己选择公开、坐标粗化到 0.1°）。 */
export function mapPage(site: SiteData, works: Work[]): Page {
  const pts = mapPoints(works);
  const hidden = works.length - pts.reduce((s, p) => s + p.works.length, 0);
  const fmt = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(1)}°${v >= 0 ? pos : neg}`;
  const pins = pts
    .map((p, i) => {
      const { x, y } = project(p.lat, p.lng);
      const t = `${p.works.map((w) => w.title).join('、')} · ${p.works[0]!.location || ''}`;
      return `<a class="pmap__pin" href="#pm-${i}" data-pin="${i}" aria-label="${e(`${t}（${p.works.length} 张）`)}"><title>${e(t)}</title><circle class="pmap__halo" cx="${x}" cy="${y}" r="5"></circle><circle class="pmap__dot" cx="${x}" cy="${y}" r="2.6"></circle></a>`;
    })
    .join('');
  const svg = `<svg class="pmap__svg" viewBox="0 0 360 144" role="group" aria-label="世界地图上的作品点位（${pts.length} 处）" preserveAspectRatio="xMidYMid meet"><path class="pmap__land" d="${dotsPath()}"></path>${pins}</svg>`;
  const list = pts
    .map((p, i) => `<li class="pmap__item" id="pm-${i}" tabindex="-1">${p.works.map((w) => `<a class="pmap__card" href="${url('/works/')}#${e(w.id)}">${img(w.url, w.title, 'pmap__img', { sizes: '96px' })}<span><b>${e(w.title)}</b><small>${e(w.location || '未标注地点')}</small><small class="pmap__coord">约 ${fmt(p.lat, 'N', 'S')}，${fmt(p.lng, 'E', 'W')}</small></span></a>`).join('')}</li>`)
    .join('');
  return shell(site, { name: 'map' }, {
    title: '照片地图',
    description: '作品拍摄地点（粗略位置，作者逐张选择公开）',
    top: pageHead('照片地图', `${pts.length} 个地点 · ${pts.reduce((s, p) => s + p.works.length, 0)} 张作品。只显示作者选择公开的作品，坐标粗化到约 11 公里；底图内置，不加载第三方地图。`),
    main: bento(
      `${tile('full', `<figure class="pmap">${svg}<figcaption class="muted small">点位是粗略位置（0.1°）。${hidden > 0 ? `另有 ${hidden} 张作品没有公开位置。` : ''}底图：Natural Earth（公有领域）。</figcaption></figure>`, { cls: 'pmap-tile' })}
${tile('full', pts.length ? `<ul class="pmap__list">${list}</ul>` : '<p class="empty">还没有公开位置的作品。在后台「作品集」里给作品填上坐标，并把「照片地图」设为公开。</p>', { cls: 'pmap-list-tile', label: '地点列表' })}`,
    ),
  });
}

/** 归档日历：年 × 12 个月的篇数，点击跳到那个月。 */
export function archiveCalendarTable(posts: PostSummary[]): string {
  const years = archiveCalendar(posts);
  if (!years.length) return '';
  const max = Math.max(1, ...years.flatMap((y) => y.months));
  const lvl = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  return `<table class="acal"><caption>${icon('calendar')}归档日历 <span class="muted small">按年月统计，点数字跳到那个月</span></caption><thead><tr><th scope="col">年份</th>${Array.from({ length: 12 }, (_, i) => `<th scope="col"><abbr title="${i + 1} 月">${i + 1}</abbr></th>`).join('')}<th scope="col">合计</th></tr></thead><tbody>${years
    .map((y) => `<tr><th scope="row"><a href="#y${y.year}">${y.year}</a></th>${y.months
      .map((n, i) => {
        const m = String(i + 1).padStart(2, '0');
        return `<td class="acal__c acal__c--${lvl(n)}">${n ? `<a href="#y${y.year}-${m}" aria-label="${y.year} 年 ${i + 1} 月：${n} 篇">${n}</a>` : '<span aria-label="0 篇">·</span>'}</td>`;
      })
      .join('')}<td class="acal__sum">${y.total}</td></tr>`)
    .join('')}</tbody></table>`;
}

/** 把正文按二级标题切成 <section data-chapter>，并生成目录。 */
export function chapterize(html: string): { html: string; toc: string; chapters: number } {
  const parts = html.split(/(?=<h2 id=")/);
  const heads: { id: string; text: string; level: number }[] = [];
  const re = /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) heads.push({ level: Number(m[1]), id: m[2]!, text: m[3]!.replace(/<[^>]*>/g, '') });
  let chapters = 0;
  const out = parts
    .map((p) => {
      const h = /^<h2 id="([^"]+)">([\s\S]*?)<\/h2>/.exec(p);
      if (!h) return p;
      chapters++;
      return `<section class="chapter" data-chapter="${h[2]!.replace(/<[^>]*>/g, '')}">${p}</section>`;
    })
    .join('');
  const toc = heads.length
    ? `<ol class="toc">${heads.map((h) => `<li class="toc__item toc__item--${h.level}"><a href="#${h.id}">${h.text}</a></li>`).join('')}</ol>`
    : '';
  return { html: out, toc, chapters };
}

/** 影集：版式（单列全幅 / 双联 / 网格）+ 每张照片的图注、EXIF 条、署名和可折叠的拍摄手记；点照片进入故事模式。 */
export function essaySection(essay: Essay): string {
  const n = essay.photos.length;
  // L25：章节（照片的可选 chapter 字段）→ 每章第一张前面一个标题 + 顶部跳转导航
  const chapters = essayChapters(essay.photos);
  const chAt = new Map(chapters.map((c) => [c.start, c]));
  const chNav = chapters.length
    ? `<nav class="essay__chapters" aria-label="影集章节"><ol>${chapters.map((c) => `<li><a href="#${c.id}">${e(c.title)}<small> · ${c.count} 张</small></a></li>`).join('')}</ol></nav>`
    : '';
  const items = essay.photos
    .map((p, i) => {
      const ch = chAt.get(i);
      const head = ch ? `<h2 class="essay__ch" id="${ch.id}">${e(ch.title)}</h2>` : '';
      const cap = p.caption || p.alt || `第 ${i + 1} 张`;
      const pic = img(p.src, p.alt || p.caption || `影集第 ${i + 1} 张`, 'essay__img', { sizes: essay.layout === 'single' ? '(max-width: 1100px) 100vw, 1100px' : essay.layout === 'diptych' ? '(max-width: 640px) 100vw, 560px' : '(max-width: 640px) 50vw, 380px', eager: i === 0, w: p.width || undefined, h: p.height || undefined });
      return `<li class="essay__item${ch ? ' essay__item--ch' : ''}">${head}<figure class="essay__fig"><button type="button" class="essay__open js-essay-open" data-i="${i}" aria-label="故事模式查看第 ${i + 1} 张：${e(cap)}">${pic}</button><figcaption class="essay__cap"><span class="essay__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="essay__txt">${p.caption ? `<span class="essay__caption">${e(p.caption)}</span>` : ''}${exifStripHtml(p.exif)}${credentialsHtml(p.cr)}${p.credit ? `<small class="essay__credit">署名：${e(p.credit)}</small>` : ''}</span></figcaption></figure>${shotNotesHtml(p.notes, `拍摄手记 · 第 ${i + 1} 张`)}</li>`;
    })
    .join('');
  return `<section class="essay essay--${essay.layout}" aria-label="影集：${n} 张照片" data-essay>
  <div class="essay__bar"><span class="essay__meta">${icon('aperture')}影集 · ${n} 张 · ${ESSAY_LAYOUT_LABEL[essay.layout]}</span><button type="button" class="btn btn--soft essay__story js-essay-story" data-i="0">${icon('play')}故事模式</button></div>
  ${chNav}<ol class="essay__list">${items}</ol>
</section>`;
}

export function postPage(site: SiteData, post: Post): Page {
  const { html, toc, chapters } = chapterize(md(post.contentMd));
  const essay = post.kind === 'essay' && post.essay?.photos.length ? post.essay : null;
  const idx = site.posts.findIndex((p) => p.slug === post.slug);
  const newer = idx > 0 ? site.posts[idx - 1] : undefined;
  const older = idx >= 0 ? site.posts[idx + 1] : undefined;
  const series = seriesOf(site.posts, post);
  const related = relatedPosts(site.posts, post, 3);
  const words = post.wordCount || plainText(post.contentMd, 1e9).length;
  const link = postPath(post.slug);
  const pn = (p: PostSummary | undefined, label: string, cls: string) =>
    p ? tile('half', `<div class="pn__bg"${bgStyle(p.coverUrl)}></div><span class="pn__label">${label}</span><span class="pn__title">${e(p.title)}</span>`, { cls: `pn ${cls}`, href: postPath(p.slug) }) : '';
  const top = bento(
    tile(
      'full',
      `<div class="head-tile__bg"${bgStyle(post.coverUrl ?? site.settings.heroImage)}></div>
  <div class="head-tile__body post-top">
    <p class="post-top__chips">${essay ? `<span class="chip chip--glass">${icon('aperture')}影集</span>` : ''}${post.category ? `<a class="chip chip--glass" href="${categoryPath(post.category)}">${icon('folder')}${e(post.category)}</a>` : ''}${post.status === 'draft' ? '<span class="chip chip--accent">草稿</span>' : ''}</p>
    <h1 class="head-tile__title post-top__title" data-split>${e(post.title)}</h1>
    ${postMeta(post)}
    <div class="post-meta post-meta--sub"><span>${icon('file')}字数总计：${formatCount(words)}</span><span>${icon('clock')}阅读时长：${readingMinutes(words)} 分钟</span></div>
  </div>`,
      { cls: 'head-tile head-tile--img head-tile--post', tag: 'header' },
    ),
    'bento--head',
  );
  const tocBody = toc
    ? `<usa-chapter-nav for="#post-body" orientation="vertical" label="文章目录" class="chapter-nav"${chapters ? '' : ' hidden'}></usa-chapter-nav>${toc}`
    : '<p class="empty">这篇文章没有小标题。</p>';
  const main = `<usa-scroll-progress target="#post" label="阅读进度" class="read-progress"></usa-scroll-progress>
<div class="post-layout${essay ? ' post-layout--essay' : ''}">
<article class="tile tile--full post reveal h-entry${essay ? ' post--essay' : ''}" id="post">
  <div class="post-mf" hidden><span class="p-name">${e(post.title)}</span><a class="u-url" href="${link}">${link}</a><time class="dt-published" datetime="${e(isoOr(post.publishedAt ?? post.createdAt))}">${e(isoOr(post.publishedAt ?? post.createdAt))}</time><span class="p-author h-card"><a class="p-name u-url" href="${url('/about/')}">${e(site.profile.name)}</a></span>${post.summary ? `<span class="p-summary">${e(post.summary)}</span>` : ''}${post.tags.map((t) => `<span class="p-category">${e(t)}</span>`).join('')}</div>
  ${postTools()}
  <usa-double-tap class="post__body" label="双击点赞">
    <div class="prose e-content" id="post-body">${html}</div>
  </usa-double-tap>
  ${essay ? essaySection(essay) : ''}
  ${post.notes ? `<div class="post-notes">${shotNotesHtml(post.notes, essay ? '这组照片的拍摄手记' : '拍摄手记', true)}</div>` : ''}
  <div class="post__like"><usa-like class="js-like" data-slug="${e(post.slug)}" label="喜欢这篇文章"></usa-like><span class="post__like-hint">喜欢就点个赞，或在正文上双击 ❤</span></div>
  ${reactionsBar(post.slug)}
  ${series ? seriesNav(series, post.slug) : ''}
  <div class="copyright">
    <p><b>文章作者：</b><a href="${url('/about/')}">${e(site.profile.name)}</a></p>
    <p><b>文章链接：</b><a class="js-abs-link" href="${link}">${link}</a> <button class="copy-btn js-copy-link" type="button" aria-label="复制文章链接">${icon('copy')}</button></p>
    <p><b>版权声明：</b>本博客所有文章除特别声明外，均采用 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a> 许可协议。转载请注明来自 <a href="${url('/')}">${e(site.settings.siteTitle)}</a>！</p>
  </div>
  <div class="post__foot">
    <div class="post__tags">${post.tags.map((t) => `<a class="chip" href="${tagPath(t)}">${icon('tag')}${e(t)}</a>`).join('')}</div>
    <div class="post__share"><button class="icon-btn js-share" type="button" aria-label="分享">${icon('external')}</button></div>
  </div>
</article>
<aside class="post-side" aria-label="文章侧栏">
  <section class="tile tile--full toc-tile reveal">${kicker('list', '目录')}${tocBody}</section>
  <section class="tile tile--full author-tile reveal">${avatarImg(site.profile, 'author-tile__av')}<div><b>${e(site.profile.name)}</b> ${ownerBadge()}<p class="muted">${e(site.profile.tagline)}</p></div></section>
</aside>
</div>
${newer || older ? bento(`${pn(newer, '上一篇', 'pn--prev')}${pn(older, '下一篇', 'pn--next')}`, 'bento--pn') : ''}
${related.length ? `<h2 class="section-h reveal" id="h-related">${icon('heart')}相关推荐</h2>${bento(related.map((p, i) => postCard(p, i, 'third')).join(''), 'bento--posts')}` : ''}
${commentsSection(post.slug)}
<section class="tile tile--full open-wm js-open-wm" data-kind="post" data-ref="${e(post.slug)}" hidden></section>`;
  return shell(site, { name: 'post', slug: post.slug }, {
    title: post.title,
    description: post.summary || plainText(post.contentMd),
    top,
    main,
    kind: essay ? 'page--post page--essay' : 'page--post',
  });
}

export function archivesPage(site: SiteData): Page {
  const years = new Map<string, PostSummary[]>();
  for (const p of [...site.posts].sort((a, b) => (pubDate(a) < pubDate(b) ? 1 : -1))) {
    const { y } = ymd(pubDate(p));
    years.set(y, [...(years.get(y) ?? []), p]);
  }
  const first = site.posts.length ? formatDate(pubDate(site.posts[site.posts.length - 1]!)) : '';
  const last = site.posts.length ? formatDate(pubDate(site.posts[0]!)) : '';
  const head = bento(
    `${tile('twothird', `<div class="head-tile__body"><h1 class="head-tile__title" data-split>归档</h1><p class="head-tile__sub">全部 <b>${site.posts.length}</b> 篇文章，按时间排列。</p></div>`, { cls: 'head-tile', tag: 'header' })}
${tile('third', `${kicker('calendar', '按日期跳转')}<usa-date-picker id="archive-date" class="js-archive-date"${first ? ` min="${first}"` : ''}${last ? ` max="${last}" value="${last}"` : ''} first-day="1" locale="zh-CN" label="按日期跳转"></usa-date-picker>`, { cls: 'archive-filter' })}`,
    'bento--head',
  );
  const cal = archiveCalendarTable(site.posts);
  const seenMonth = new Set<string>();
  const main = (cal ? bento(tile('full', cal, { cls: 'acal-tile' }), 'bento--acal') : '') + bento(
    [...years]
      .map(
        ([y, list]) => tile(
          'full',
          `<div class="timeline__year" id="y${y}"><h2>${y}</h2><span class="muted">${list.length} 篇</span></div><div class="timeline">${list
            .map((p) => {
              const { m } = ymd(pubDate(p));
              const first = !seenMonth.has(`${y}-${m}`);
              seenMonth.add(`${y}-${m}`);
              return `<article class="timeline__item"${first ? ` id="y${y}-${m}"` : ''} data-date="${formatDate(pubDate(p))}">
  <a class="timeline__thumb" href="${postPath(p.slug)}" tabindex="-1" aria-hidden="true">${img(p.coverUrl, '', 'timeline__img', { sizes: '120px' }) || `<span class="mini-list__ph">${icon('file')}</span>`}</a>
  <div class="timeline__info"><time datetime="${e(pubDate(p))}">${formatDate(pubDate(p))}</time><a class="timeline__title" href="${postPath(p.slug)}">${e(p.title)}</a>${p.category ? `<span class="chip">${e(p.category)}</span>` : ''}</div>
</article>`;
            })
            .join('')}</div>`,
          { cls: 'year-tile' },
        ),
      )
      .join(''),
    'bento--archive',
  );
  return shell(site, { name: 'archives' }, { title: '归档', top: head, main, description: '全部文章的时间线' });
}

export function tagsPage(site: SiteData): Page {
  return shell(site, { name: 'tags' }, {
    title: '标签',
    description: '全部标签',
    top: pageHead('标签', `共 ${site.tags.length} 个标签`),
    main: bento(tile('full', tagCloud(site.tags, 200), { cls: 'tagcloud-tile' })),
  });
}

function listPage(site: SiteData, route: Route, title: string, list: PostSummary[], kindLabel: string): Page {
  return shell(site, route, {
    title,
    description: `${kindLabel}「${title}」下的文章`,
    top: pageHead(title, `${kindLabel} · ${list.length} 篇文章`, list[0]?.coverUrl),
    main: list.length ? bento(list.map((p, i) => postCard(p, i, 'third')).join(''), 'bento--posts') : bento(tile('full', `<p class="empty">这个${kindLabel}下还没有文章。</p>`)),
  });
}

export function tagPage(site: SiteData, tag: string): Page {
  return listPage(site, { name: 'tag', tag }, tag, site.posts.filter((p) => p.tags.includes(tag)), '标签');
}
export function categoryPage(site: SiteData, category: string): Page {
  return listPage(site, { name: 'category', category }, category, site.posts.filter((p) => p.category === category), '分类');
}

export function categoriesPage(site: SiteData): Page {
  const covers = (c: string) => site.posts.find((p) => p.category === c && p.coverUrl)?.coverUrl;
  return shell(site, { name: 'categories' }, {
    title: '分类',
    description: '全部分类',
    top: pageHead('分类', `共 ${site.categories.length} 个分类`),
    main: bento(
      site.categories
        .map((c, i) => tile(i === 0 ? 'half' : 'quarter', `<div class="cat-tile__bg"${bgStyle(covers(c.category))}></div><span class="cat-tile__name">${e(c.category)}</span><span class="cat-tile__count">${c.count} 篇</span>`, { cls: 'cat-tile', href: categoryPath(c.category) }))
        .join(''),
    ),
  });
}

export function galleryPage(site: SiteData, albums: Album[]): Page {
  const sizes: Size[] = ['twothird', 'third', 'third', 'third', 'third'];
  return shell(site, { name: 'gallery' }, {
    title: '画廊',
    description: '照片相册',
    top: pageHead('画廊', '用照片记录走过的地方', albums[0]?.cover),
    main: albums.length
      ? bento(
          albums
            .map((a, i) =>
              tile(sizes[i % sizes.length]!, `${img(a.cover || a.photos[0]?.url, a.title, 'album__img', { sizes: i === 0 ? '(max-width: 768px) 100vw, 800px' : '(max-width: 768px) 100vw, 400px' })}<span class="album__info"><span class="album__title">${e(a.title)}</span><span class="album__desc">${e(a.description)}</span><span class="album__count">${icon('image')}${a.photos.length} 张 · ${e(a.date)}</span></span>`, {
                cls: 'album',
                rows: 2,
                href: albumPath(a.slug),
              }),
            )
            .join(''),
          'bento--gallery',
        ) + galleryDeck(albums)
      : bento(tile('full', '<p class="empty">还没有相册。</p>')),
  });
}

/** 画廊页的「随手翻」瓷砖：照片做成可以左右滑走的卡片（usa-swipe-deck）。 */
function galleryDeck(albums: Album[]): string {
  const photos = albums.flatMap((a) => a.photos.map((p) => ({ ...p, album: a }))).slice(0, 8);
  if (!photos.length) return '';
  return `<h2 class="section-h reveal">${icon('shuffle')}随手翻翻</h2>${bento(
    `${tile('half', `${kicker('shuffle', '照片卡片')}<p class="muted">拖动卡片：向右「喜欢」，向左「跳过」；键盘用 ← / →。</p><usa-swipe-deck threshold="110" label="照片卡片" class="swipe swipe--photo js-photo-deck">${photos
      .map((p) => `<article class="swipe-card swipe-card--photo">${img(p.url, p.caption, 'swipe-card__img', { sizes: '(max-width: 768px) 90vw, 420px' })}<h3 class="swipe-card__t">${e(p.caption || p.album.title)}</h3><small>${e(p.album.title)}</small></article>`)
      .join('')}</usa-swipe-deck>`, { cls: 'swipe-tile', rows: 2 })}
${tile('half', `${kicker('heart', '你喜欢的照片')}<ul class="liked-list js-liked-photos"><li class="muted">右滑的照片会出现在这里。</li></ul><usa-button deform="squash" class="js-deck-undo"><button class="btn btn--ghost btn--sm" type="button">${icon('history')}撤销上一张</button></usa-button>`, { cls: 'liked-tile', rows: 2 })}`,
    'bento--deck',
  )}`;
}

export function albumPage(site: SiteData, album: Album | undefined, slug: string): Page {
  if (!album) return notFoundPage(site, { name: 'album', slug });
  return shell(site, { name: 'album', slug }, {
    title: album.title,
    description: album.description,
    top: pageHead(album.title, `${e(album.description)} · ${album.photos.length} 张`, album.cover || album.photos[0]?.url),
    main: `<div class="masonry">${album.photos
      .map(
        (p, i) => `<figure class="photo reveal"><usa-double-tap label="双击喜欢这张照片">${img(p.url, p.caption, 'photo__img', { sizes: '(max-width: 768px) 100vw, 33vw', w: p.width ? 1280 : undefined, h: p.width && p.height ? Math.round((1280 * p.height) / p.width) : undefined })}</usa-double-tap>
  <figcaption><span>${e(p.caption || `照片 ${i + 1}`)}</span>${p.credit ? `<small>${p.creditUrl && safeHref(p.creditUrl) ? `<a href="${e(safeHref(p.creditUrl)!)}" target="_blank" rel="noopener noreferrer">${e(p.credit)}</a>` : e(p.credit)}</small>` : ''}</figcaption></figure>`,
      )
      .join('')}</div>
<p class="back-link"><a class="btn btn--ghost" href="${url('/gallery/')}">${icon('arrowLeft')}返回画廊</a></p>`,
  });
}

export function favoritesPage(site: SiteData, favs: Favorite[], projects: Project[]): Page {
  const groups = new Map<string, Favorite[]>();
  for (const f of favs) groups.set(f.group || '其他', [...(groups.get(f.group || '其他') ?? []), f]);
  const proj = projects
    .map((p) =>
      tile('third', `<usa-plugin-card name="${e(p.name)}" title="${e(p.title)}" version="${e(p.version)}" author="${e(p.author)}" engine="${e(p.engine)}" downloads="${p.downloads}" class="project">
  <p>${e(p.description)}</p>${safeHref(p.url) ? `<a href="${e(safeHref(p.url)!)}" target="_blank" rel="noopener noreferrer">${icon('github')}查看仓库</a>` : ''}
</usa-plugin-card>`, { cls: 'project-tile' }),
    )
    .join('');
  const play = projects.length
    ? `${tile('half', `${kicker('sparkles', '动效预览')}<usa-spatial-card class="spatial"><h3 data-depth="2">同一套动效在手机上的感觉</h3>
  <usa-native-preview platform="ios" name="博客卡片" rules="enter: fade-up 500ms smooth stagger 80ms; click: pop"><div class="np-row">最新文章</div><div class="np-row">画廊</div><div class="np-row">留言板</div></usa-native-preview>
</usa-spatial-card>`, { cls: 'spatial-tile', rows: 2 })}
${tile('half', `${kicker('shuffle', '随手翻翻收藏')}<p class="muted">向右滑「想看」，向左滑「跳过」</p><usa-swipe-deck threshold="110" label="收藏卡片" class="swipe">${favs
        .slice(0, 6)
        .map((f) => `<article class="swipe-card"><h3 class="swipe-card__t">${e(f.title)}</h3><p>${e(f.description)}</p><small>${e(f.group)}</small></article>`)
        .join('')}</usa-swipe-deck>`, { cls: 'swipe-tile', rows: 2 })}`
    : '';
  return shell(site, { name: 'favorites' }, {
    title: '收藏与项目',
    description: '我的项目、常用网站与资源',
    top: pageHead('收藏与项目', `${projects.length} 个项目 · ${favs.length} 个收藏`),
    main: `${projects.length ? `<h2 class="section-h reveal">${icon('box')}我的项目</h2>${bento(proj + play)}` : ''}${[...groups]
      .map(
        ([g, list]) => `<h2 class="section-h reveal">${icon('star')}${e(g)}</h2>${bento(
          list
            .map((f) => {
              const href = safeHref(f.url);
              return tile('quarter', `<span class="fav__icon" style="--h:${hashHue(f.title)}">${e(f.title.slice(0, 1))}</span><span class="fav__text"><b>${e(f.title)}</b><small>${e(f.description)}</small></span>`, { cls: 'fav', tag: 'a', attrs: href ? `href="${e(href)}" target="_blank" rel="noopener noreferrer"` : '' });
            })
            .join(''),
        )}`,
      )
      .join('')}`,
  });
}

export function linksPage(site: SiteData, friends: Friend[], members: PublicMember[] = []): Page {
  return shell(site, { name: 'links' }, {
    title: '友链',
    description: '朋友们的网站',
    top: pageHead('友链', `${friends.length} 个朋友的网站`),
    main: `${bento(
      friends
        .map((f) => {
          const href = safeHref(f.url);
          return tile('quarter', `${img(f.avatar, f.name, 'friend__avatar') || `<span class="friend__avatar friend__avatar--txt" style="--h:${hashHue(f.name)}">${e(f.name.slice(0, 1))}</span>`}<span class="friend__info"><b>${e(f.name)}</b><small>${e(f.description)}</small></span>`, { cls: 'friend', tag: 'a', attrs: href ? `href="${e(href)}" target="_blank" rel="noopener noreferrer"` : '' });
        })
        .join(''),
    )}
${members.length ? `<h2 class="section-h reveal">${icon('heart')}好朋友</h2>${bento(
      members
        .map((m) => tile('third', `<usa-presence name="${e(m.name)}"${m.avatarUrl ? ` src="${e(safeHref(m.avatarUrl, true) ?? '')}"` : ''} status="offline"></usa-presence><span><b>${e(m.name)}</b><span class="member__badges">${m.badges.map((b) => memberBadge(b.code, b.label, b.style, b.design)).join('')}</span><small>${e(m.bio)}</small></span>`, { cls: 'member' }))
        .join('') + tile('third', `<p>想出现在这里？</p><a class="btn" href="${url('/join/')}">${icon('heart')}注册成为好朋友</a>`, { cls: 'member member--cta' }),
    )}` : ''}
${bento(tile('full', `${kicker('plus', '申请友链')}
<usa-disclosure class="faq"><details><summary>友链要求</summary><p>原创内容为主、能正常访问、没有违法和广告内容。互换前请先在本站加上我的链接。</p></details>
<details><summary>本站信息</summary><p>名称：${e(site.settings.siteTitle)}<br>简介：${e(site.settings.siteDescription)}<br>地址：<span class="js-site-origin">${url('/')}</span></p></details>
<details><summary>怎么申请</summary><p>在<a href="${url('/guestbook/')}">留言板</a>留下你的网站名称、地址、头像和一句话简介，审核后会出现在上面。</p></details></usa-disclosure>`))}`,
  });
}

export function guestbookPage(site: SiteData, entries: GuestbookEntry[] = [], notes: StickyNote[] = []): Page {
  const list = entries.length
    ? `<ol class="comments">${entries
        .map(
          (c) => `<li class="comment"><usa-presence name="${e(c.name)}" status="offline" class="comment__avatar"></usa-presence><div class="comment__body"><div class="comment__head"><b>${c.website && safeHref(c.website) ? `<a href="${e(safeHref(c.website)!)}" target="_blank" rel="noopener noreferrer nofollow">${e(c.name)}</a>` : e(c.name)}</b><time datetime="${e(c.createdAt)}">${formatDate(c.createdAt)}</time></div><p>${e(c.content)}</p></div></li>`,
        )
        .join('')}</ol>`
    : '<p class="empty">还没有留言，来做第一个吧。</p>';
  const form = `${kicker('message', '写留言')}<form class="gb-form js-gb-form" autocomplete="off">
  <div class="gb-form__row"><usa-field label="昵称" name="name" required maxlength="40"></usa-field><usa-field label="网站（可选）" name="website" type="url" maxlength="200"></usa-field></div>
  <label class="visually-hidden" for="gb-content">留言内容</label>
  <textarea id="gb-content" name="content" rows="4" maxlength="1000" required placeholder="说点什么吧……（留言需要审核后显示）"></textarea>
  <div class="gb-form__foot"><span class="muted">请文明发言 · 不收集你的邮箱与 IP</span><usa-button deform="squash" morph="submit" class="js-submit-btn"><button class="btn" type="submit">${icon('message')}发送</button></usa-button></div>
</form>`;
  const wall = `${secHead('pin', '便签墙', '贴一句话给路过的人看 · 被 3 位访客举报会自动隐藏')}<usa-sticky-wall label="访客便利贴" class="sticky-wall js-sticky-wall">${notes.filter((n) => !n.hidden).map((n) => `<p data-color="${e(n.color)}" data-id="${n.id}">${noteTextHtml(n.content, n.style, n.color)}<small>— ${e(n.name)}</small></p>`).join('')}</usa-sticky-wall>
<form class="note-form js-note-form" autocomplete="off">
${noteComposer()}
</form>`;
  return shell(site, { name: 'guestbook' }, {
    title: '留言板',
    description: '给我留言',
    top: pageHead('留言与便签', `${entries.length} 条留言 · ${notes.filter((n) => !n.hidden).length} 张便签`),
    main: bento(`${tile('half', form, { cls: 'gb-tile' })}${tile('half', `${kicker('users', '大家说')}${list}`, { cls: 'comments-tile' })}${tile('full', wall, { cls: 'wall-tile', attrs: 'id="wall"' })}`),
  });
}

/** 便签编辑器：文字 + 纸张 + 文字样式 DIY（颜色 / 字体 / 字号 / 粗斜体 / 特效），右侧实时预览。 */
export function noteComposer(): string {
  const d = DEFAULT_NOTE_STYLE;
  const radios = (name: string, list: readonly string[], labels: Record<string, string>, cur: string) =>
    list.map((v) => `<label class="seg"><input type="radio" name="${name}" value="${v}"${v === cur ? ' checked' : ''}><span>${labels[v]}</span></label>`).join('');
  const swatches = INK_PRESETS.map((c) => `<label class="ink" title="${c.label}"><input type="radio" name="ink" value="${c.hex}"${c.hex === d.color ? ' checked' : ''}><span style="--sw:${c.hex}"></span><b class="visually-hidden">${c.label}</b></label>`).join('');
  return `<div class="note-compose">
  <div class="note-compose__fields">
    <div class="note-compose__row"><input name="name" maxlength="20" placeholder="昵称" required aria-label="昵称">
    <select name="color" aria-label="便签纸颜色"><option value="yellow">黄色便签</option><option value="pink">粉色便签</option><option value="blue">蓝色便签</option><option value="green">绿色便签</option></select></div>
    <input name="content" maxlength="60" placeholder="写一句话贴在墙上（60 字以内）" required aria-label="便利贴内容">
    <details class="note-diy js-note-diy">
      <summary>${icon('edit')}<span>文字样式 DIY</span><small class="muted">颜色 · 字体 · 字号 · 特效</small></summary>
      <fieldset class="diy-group"><legend>文字颜色</legend><div class="inks">${swatches}<label class="ink ink--custom" title="自定义颜色"><input type="radio" name="ink" value="custom"><span class="ink__wheel"></span><b class="visually-hidden">自定义颜色</b></label><input type="color" name="customColor" value="#155e75" aria-label="自定义文字颜色" class="ink__picker"></div>
      <p class="diy-hint js-ink-hint muted" role="status"></p></fieldset>
      <fieldset class="diy-group"><legend>字体</legend><div class="segs">${radios('font', NOTE_FONTS, FONT_LABELS, d.font)}</div></fieldset>
      <fieldset class="diy-group"><legend>字号</legend><div class="segs">${radios('size', NOTE_SIZES, SIZE_LABELS, d.size)}</div></fieldset>
      <fieldset class="diy-group"><legend>字形</legend><div class="segs"><label class="seg"><input type="checkbox" name="bold"><span><b>粗体</b></span></label><label class="seg"><input type="checkbox" name="italic"><span><i>斜体</i></span></label></div></fieldset>
      <fieldset class="diy-group"><legend>特效</legend><div class="segs">${radios('effect', NOTE_EFFECTS, EFFECT_LABELS, d.effect)}</div><p class="muted small">系统开启「减少动态效果」时，会动的特效显示为静态。</p></fieldset>
      <button class="link-btn js-diy-reset" type="button">${icon('refresh')}恢复默认样式</button>
    </details>
  </div>
  <figure class="note-preview" aria-label="便签预览">
    <div class="note-preview__paper js-note-preview" data-paper="yellow"><p class="js-note-preview-text">${noteTextHtml('写一句话贴在墙上', d)}</p><small>— <span class="js-note-preview-name">你的昵称</span></small></div>
    <figcaption class="muted small">实时预览</figcaption>
  </figure>
  <usa-button deform="squash" morph="submit" class="js-submit-btn note-compose__submit"><button class="btn btn--primary" type="submit">${icon('pin')}贴上去</button></usa-button>
</div>`;
}

export function aboutPage(site: SiteData, members: PublicMember[] = []): Page {
  const p = site.profile;
  return shell(site, { name: 'about' }, {
    title: '关于',
    description: p.tagline || plainText(p.bioMd),
    top: pageHead('关于我', p.location ? `${icon('mapPin')}${e(p.location)}` : ''),
    main: `${bento(`${profileCard(site, 'third', 2)}${tile('twothird', `${kicker('user', '简介')}<div class="prose">${md(p.bioMd || '这个人很懒，还没有写简介。')}</div>`, { cls: 'about about-bio', rows: 2 })}`)}
<usa-scroll-scene class="scene" start="top 85%" end="bottom 40%" scrub="120" stagger="120">
  ${bento(`<div class="tile tile--third scene__item" data-scrub="y: 60 -> 0; opacity: 0 -> 1">${icon('book')}<b>${site.total}</b><span>篇文章</span></div>
    <div class="tile tile--third scene__item" data-scrub="y: 60 -> 0; opacity: 0 -> 1">${icon('tag')}<b>${site.tags.length}</b><span>个标签</span></div>
    <div class="tile tile--third scene__item" data-scrub="y: 60 -> 0; opacity: 0 -> 1">${icon('users')}<b>${members.length}</b><span>位好朋友</span></div>`)}
</usa-scroll-scene>
${bento(tile('full', `${kicker('message', '常见问题')}
<usa-disclosure class="faq">
  <details><summary>这个博客用什么搭的？</summary><p>静态前端 + Cloudflare Worker（D1 存文章、R2 存图片），自带 MCP 端点，AI 助手可以直接帮我写草稿。动效全部来自我自己写的 Motionary。</p></details>
  <details><summary>页面动效太多会卡吗？</summary><p>新版界面以静态为主：首页轮播可以随时暂停，系统开启「减少动态效果」时会自动停用轮播自动播放和位移动画。</p></details>
  <details><summary>你会收集我的数据吗？</summary><p>不会追踪你。详见 <a href="${url('/privacy/')}">隐私说明</a>。</p></details>
</usa-disclosure>`))}`,
  });
}

export function privacyPage(site: SiteData): Page {
  return shell(site, { name: 'privacy' }, {
    title: '隐私说明',
    description: '本站如何处理你的数据',
    top: pageHead('隐私说明', '本站如何处理你的数据'),
    main: bento(
      tile(
        'full',
        `<article class="prose">
<h2 id="h-privacy-1">一句话版本</h2>
<p>本站不使用第三方统计和广告追踪，不读取你电脑上的声音、文件或账号信息。</p>
<h2 id="h-privacy-2">「谁在看网站」</h2>
<ul><li>默认只显示匿名头像（随机颜色 + 首字母），用一个随机会话 ID 计数，关闭页面后即失效；服务器不保存 IP。</li>
<li>浏览器不会把你的 Google / Edge 头像告诉网站。只有你在「成为好朋友」页<strong>主动</strong>用 Google 登录并勾选「公开头像」后，其他访客才会看到你的名字和头像，随时可以撤销。我们只保存 Google 提供的名字和头像地址，不保存其他资料。</li></ul>
<h2 id="h-privacy-4">留言、便利贴、上传与语音</h2>
<ul><li>留言需要审核后显示；便利贴被 3 位访客举报后自动隐藏，等待站长复核。只保存你填写的昵称、内容和时间。</li>
<li>「上传给我的文件」和「给我说话」只有登录的好朋友能用，有大小、类型和频率限制，只有站长能看到，审核后可删除。</li>
<li>邮箱只用来发送验证码和识别你的好朋友账号，不会出现在任何公开页面或接口里。验证码和登录令牌在服务器上只存哈希，验证码 10 分钟后失效。</li>
<li>限流和防重复举报用的是加盐哈希后的 IP，不保存原始 IP；在线状态记录 2 分钟后自动删除。</li>
<li>Google 登录只在你点击后发生，授权页由 Google 显示并由你确认；本站只读取名字、头像和用于识别账号的邮箱。站长删除好朋友账号时，徽章、登录令牌和你上传的文件一并删除。</li></ul>
<h2 id="h-privacy-7">出错时的错误报告</h2>
<p>页面脚本出错时，浏览器会把错误信息（错误类型、消息、调用栈和页面路径，<b>不含</b>查询参数、Cookie 或你填写的内容）发给本站服务器，服务器再去掉其中可能出现的邮箱、IP、令牌等信息后保存，最多保留最近 500 条，只用来修 bug。开启「请勿追踪」或 GPC 时不会发送。服务是否正常可以在 <a href="${url('/status/')}">运行状态</a> 页面查看。</p>
<h2 id="h-privacy-5">本地存储</h2>
<p>浏览器本地只保存：深色 / 浅色、点赞与「收藏」书签、好朋友登录状态。演示站的数据也只保存在你的浏览器里。首页的「订阅」框不会把邮箱发给任何第三方：它只是把你带到「成为好朋友」页，由你自己决定是否用邮箱验证码注册。</p>
<h2 id="h-privacy-6">图片致谢</h2>
<p>示例照片大多来自 Wikimedia Commons（CC0 / 公有领域 / CC BY / CC BY-SA），作者和许可写在每张照片下方和仓库 README；少数标注为「AI 生成示例图」的图片（首页山景背景、部分封面）不是真实拍摄，只用来占位，站长会换成自己的照片。</p>
</article>`,
        { cls: 'prose-tile' },
      ),
    ),
  });
}

export function joinPage(site: SiteData): Page {
  return shell(site, { name: 'join' }, {
    title: '成为好朋友',
    description: '注册成为好朋友',
    top: pageHead('好朋友登录', '用邮箱验证码注册 / 登录。登录后可以给我上传文件、发语音，还可能领到一枚刻着专属社交 ID 的徽章。'),
    main: bento(`${tile('twothird', `<div class="join"><p class="join__hint js-join-hint" hidden>${icon('send')}<span>用邮箱订阅：验证邮箱、成为好朋友后，站长就能联系到你。也可以直接用 <a href="${url('/subscribe/')}">RSS</a> 订阅。</span></p><ol class="steps js-join-steps" aria-label="注册 / 登录步骤"><li class="is-active">填写资料</li><li>邮箱验证</li><li>完成</li></ol>
<form class="join__form js-join-form" autocomplete="on" novalidate>
  <usa-field label="昵称" name="name" required maxlength="40"></usa-field>
  <usa-field label="邮箱" name="email" type="email" required maxlength="120" hint="只用来发送验证码，不会公开"></usa-field>
  <usa-field label="一句话介绍（可选）" name="bio" maxlength="120"></usa-field>
  <usa-button deform="squash" morph="submit" class="js-submit-btn"><button class="btn btn--primary btn--block" type="submit">${icon('mail')}发送验证码</button></usa-button>
</form>
<div class="join__otp js-join-otp" hidden><p>验证码已发送到 <b class="js-join-email"></b>，请输入 6 位数字<span class="js-demo-otp"></span>。</p><usa-otp length="6" label="邮箱验证码" class="js-otp"></usa-otp><p class="js-otp-msg muted" role="status"></p></div>
<div class="join__done js-join-done" hidden><usa-check kind="success" size="64" label="已登录"></usa-check><h2 class="join__done-h">欢迎你，<span class="js-join-name"></span>！</h2><p class="js-join-badges join__badges"></p><div class="join__designs js-join-designs"></div><div class="fest-mine js-join-fest" hidden></div><p>现在可以去 <a href="${url('/mailbox/')}">信箱</a> 给我传文件或留语音，或者去 <a href="${url('/guestbook/#wall')}">便签墙</a> 贴一张。</p><button class="btn btn--soft btn--sm js-logout" type="button">${icon('logout')}退出登录</button></div>
<div class="join__google"><p class="muted">或者</p><button class="btn btn--soft js-passkey-login" type="button" hidden>${icon('lock')}用 Passkey 登录</button><button class="btn btn--ghost js-google" type="button">${icon('globe')}用 Google 登录（可选公开头像）</button><p class="muted small">只有你同意后才会读取 Google 名字和头像；演示站不会真的连接 Google。</p></div></div>`, { cls: 'join-main', rows: 2 })}
${tile('third', `${kicker('verified', '专属徽章')}<p class="muted">站长会给好朋友发徽章，编号刻在徽章上。拿到徽章后可以自己搭配样式：</p>${presetGallery('FRIEND-0001')}`, { cls: 'badge-tile' })}
${tile('third', `${kicker('eye', '隐私')}<p class="muted">邮箱不会公开。访客默认匿名，头像只在你同意后显示。</p>${more(url('/privacy/'), '隐私说明')}`)}`),
  });
}

export function mailboxPage(site: SiteData): Page {
  return shell(site, { name: 'mailbox' }, {
    title: '信箱',
    description: '上传给我的文件 · 给我说话',
    top: pageHead('信箱', '上传给我的文件 · 给我说话'),
    main: bento(`${tile('half', `${kicker('upload', '上传给我的文件')}
<p class="muted">仅限好朋友 · 单个文件 ≤ 10 MB（演示站 ≤ 2 MB）· 只有站长能看到，审核后保留。</p>
<div class="mailbox__gate js-member-gate"><p>请先 <a href="${url('/join/')}">注册成为好朋友</a>。</p></div>
<form class="upload js-upload" hidden><label class="upload__drop"><input type="file" name="file" class="js-upload-input"><span>${icon('upload')}点击或拖入文件</span></label><input name="note" maxlength="200" placeholder="附言（可选）" aria-label="附言"><div class="upload__list js-upload-list"></div></form>`, { cls: 'upload-tile', rows: 2 })}
${tile('half', `${kicker('mic', '给我说话')}
<p class="muted">点击麦克风开始录音（最长 60 秒），结束后可以试听，长按发送。需要你允许浏览器使用麦克风。</p>
<div class="voice js-voice"><usa-voice-button label="按下开始录音" bars="5" class="js-voice-btn"></usa-voice-button><div class="voice__panel"><p class="js-voice-status muted" role="status">准备就绪</p><audio class="js-voice-audio" controls hidden></audio>
<usa-hold duration="900" class="js-voice-send" hidden>长按发送</usa-hold></div></div>`, { cls: 'voice-tile', rows: 2 })}`),
  });
}

export function notFoundPage(site: SiteData, route: Route = { name: 'notfound' }): Page {
  return shell(site, route, {
    title: '页面不存在',
    description: '',
    top: '',
    main: bento(tile('full', `<div class="state"><usa-check kind="warning" size="72" label="页面不存在"></usa-check><h1 class="state__code">404</h1><p>页面不存在或文章已下线。</p><a class="btn" href="${url('/')}">${icon('home')}返回首页</a></div>`, { cls: 'state-tile' })),
  });
}

export function loadingMain(): string {
  return bento(tile('full', `<div class="state" role="status" aria-live="polite"><usa-spinner kind="fluent" size="40" label="加载中"></usa-spinner><span class="visually-hidden">加载中…</span>
  <usa-skeleton loading lines="4" class="state__skeleton"></usa-skeleton></div>`, { cls: 'state-tile' }));
}

export function errorMain(message: string): string {
  return bento(tile('full', `<div class="state" role="alert"><usa-check kind="error" size="64" label="加载失败"></usa-check><h1>加载失败</h1><p>${e(message)}</p><button class="btn retry" type="button">${icon('refresh')}重试</button></div>`, { cls: 'state-tile' }));
}

/** 路由 → 页面。 */
export function renderRoute(route: Route, site: SiteData, x: Extra = {}): Page {
  switch (route.name) {
    case 'home': {
      const pages = Math.max(1, Math.ceil(site.posts.length / Math.max(1, site.settings.postsPerPage)));
      return route.page > pages ? notFoundPage(site) : homePage(site, route.page, x);
    }
    case 'post':
      return x.post ? postPage(site, x.post) : notFoundPage(site, route);
    case 'archives':
      return archivesPage(site);
    case 'tags':
      return tagsPage(site);
    case 'tag':
      return tagPage(site, route.tag);
    case 'categories':
      return categoriesPage(site);
    case 'category':
      return categoryPage(site, route.category);
    case 'gallery':
      return galleryPage(site, x.gallery ?? []);
    case 'album':
      return albumPage(site, x.gallery?.find((a) => a.slug === route.slug), route.slug);
    case 'favorites':
      return favoritesPage(site, x.favorites ?? [], x.projects ?? []);
    case 'guestbook':
      return guestbookPage(site, x.guestbook, x.notes);
    case 'links':
      return linksPage(site, x.friends ?? [], x.members);
    case 'about':
      return aboutPage(site, x.members);
    case 'privacy':
      return privacyPage(site);
    case 'join':
      return joinPage(site);
    case 'mailbox':
      return mailboxPage(site);
    case 'now':
      return nowPage(site, x.now ?? []);
    case 'works':
      return worksPage(site, x.works ?? []);
    case 'gear':
      return gearPage(site, x.gear ?? []);
    case 'shelf':
      return shelfPage(site, x.shelf ?? []);
    case 'timeline':
      return timelinePage(site, x.timeline ?? []);
    case 'changelog':
      return changelogPage(site, x.changelog ?? []);
    case 'opensource':
      return opensourcePage(site, x.repos ?? [], x.changelog ?? []);
    case 'stats':
      return statsPage(site, x.changelog ?? []);
    case 'search':
      return searchPage(site);
    case 'subscribe':
      return subscribePage(site);
    case 'map':
      return mapPage(site, x.works ?? []);
    case 'community':
    case 'tools':
    case 'account':
      return sectionLanding(site, route);
    case 'sections':
      return sectionsPage(site, route);
    case 'essays':
      return essaysPage(site, route);
    case 'series':
      return seriesPage(site, route);
    case 'preview':
      return previewShell(site, route);
    case 'scheduled':
      return scheduledShell(site, route);
    case 'seriesdetail':
      return seriesDetailPage(site, route) ?? notFoundPage(site);
    case 'monthly':
      return monthlyPage(site, route, x.works ?? []);
    case 'month':
      return monthPage(site, route, x.works ?? []) ?? notFoundPage(site);
    case 'quotes':
      return quotesPage(site, route, x.quotes ?? [], x.shelf ?? []);
    case 'shelfyear':
      return shelfYearPage(site, route, x.shelf ?? []) ?? notFoundPage(site);
    case 'readinglist':
      return readingListPage(site, route);
    case 'groups':
      return groupsPage(site, route);
    case 'exposure':
    case 'dof':
    case 'goldenhour':
    case 'exifviewer':
      return toolView('phototools').photoToolPage(site, route);
    case 'foryou':
      return toolView('foryou').foryouPage(site, route);
    case 'dev':
      return toolView('dev').devPage(site, route, x.snippets ?? [], x.til ?? []);
    case 'guide':
      return guidePage(site, route);
    case 'magazine':
      return view('magazine').magazinePage(site, route, x.issues ?? []);
    case 'issue':
      return x.issue ? view('magazine').issuePage(site, route, x.issue, x.issueNav ?? { prev: null, next: null }) : notFoundPage(site, route);
    case 'avlist':
      return view('av').avListPage(site, route, x.avWorks ?? []);
    case 'av':
      return x.avWork ? view('av').avPage(site, route, x.avWork) : notFoundPage(site, route);
    case 'halls':
      return view('hall').hallListPage(site, route, x.halls ?? []);
    case 'hall':
      return x.hall ? view('hall').hallPage(site, route, x.hall) : notFoundPage(site, route);
    case 'glossary':
      return view('glossary').listPage(site, route, x.terms ?? []);
    case 'term':
      return x.term ? view('glossary').detailPage(site, route, x.term) : notFoundPage(site, route);
    case 'retouch':
      return view('retouch').listPage(site, route, x.retouchCases ?? []);
    case 'retouchcase':
      return x.retouchCase ? view('retouch').detailPage(site, route, x.retouchCase) : notFoundPage(site, route);
    case 'checklists':
      return view('checklist').listPage(site, route, x.checklists ?? []);
    case 'checklist':
      return x.checklist ? view('checklist').detailPage(site, route, x.checklist) : notFoundPage(site, route);
    case 'calendar':
      return view('calendar').listPage(site, route, x.calMonths ?? []);
    case 'calendarmonth':
      return x.calMonth ? view('calendar').detailPage(site, route, x.calMonth) : notFoundPage(site, route);
    case 'courses':
      return view('course').listPage(site, route, x.courses ?? []);
    case 'course':
      return x.course ? view('course').detailPage(site, route, x.course) : notFoundPage(site, route);
    case 'critique':
      return view('critique').listPage(site, route, x.critiqueWorks ?? []);
    case 'critiquework':
      return x.critiqueWork ? view('critique').detailPage(site, route, x.critiqueWork) : notFoundPage(site, route);
    case 'walks':
      return view('walk').listPage(site, route, x.walks ?? []);
    case 'walk':
      return x.walk ? view('walk').detailPage(site, route, x.walk) : notFoundPage(site, route);
    case 'colors':
      return view('color').listPage(site, route, x.colorStudies ?? []);
    case 'colorstudy':
      return x.colorStudy ? view('color').detailPage(site, route, x.colorStudy) : notFoundPage(site, route);
    case 'interviews':
      return view('interview').listPage(site, route, x.interviews ?? []);
    case 'interview':
      return x.interview ? view('interview').detailPage(site, route, x.interview) : notFoundPage(site, route);
    case 'challenges':
      return view('challenge').listPage(site, route, x.challenges ?? []);
    case 'challenge':
      return x.challenge ? view('challenge').detailPage(site, route, x.challenge) : notFoundPage(site, route);
    case 'film':
      return view('film').listPage(site, route, x.film ?? []);
    case 'filmroll':
      return x.filmroll ? view('film').detailPage(site, route, x.filmroll) : notFoundPage(site, route);
    case 'composition':
      return view('composition').listPage(site, route, x.composition ?? []);
    case 'compositionstudy':
      return x.compositionstudy ? view('composition').detailPage(site, route, x.compositionstudy) : notFoundPage(site, route);
    case 'calls':
      return view('call').listPage(site, route, x.calls ?? []);
    case 'call':
      return x.call ? view('call').detailPage(site, route, x.call) : notFoundPage(site, route);
    case 'behind':
      return view('behind').listPage(site, route, x.behind ?? []);
    case 'behindwork':
      return x.behindwork ? view('behind').detailPage(site, route, x.behindwork) : notFoundPage(site, route);
    case 'portfolio':
      return view('portfolio').listPage(site, route, x.portfolio ?? []);
    case 'portfolioset':
      return x.portfolioset ? view('portfolio').detailPage(site, route, x.portfolioset) : notFoundPage(site, route);
    case 'circles':
      return view('circles').listPage(site, route, x.circles ?? []);
    case 'circle':
      return x.circle ? view('circles').detailPage(site, route, x.circle) : notFoundPage(site, route);
    case 'qa':
      return view('qa').listPage(site, route, x.qa ?? []);
    case 'question':
      return x.question ? view('qa').detailPage(site, route, x.question) : notFoundPage(site, route);
    case 'polls':
      return view('polls').listPage(site, route, x.polls ?? []);
    case 'poll':
      return x.poll ? view('polls').detailPage(site, route, x.poll) : notFoundPage(site, route);
    case 'activity':
      return view('activity').listPage(site, route, x.activity ?? []);
    case 'stream':
      return x.stream ? view('activity').detailPage(site, route, x.stream) : notFoundPage(site, route);
    case 'relay':
      return view('relay').listPage(site, route, x.relay ?? []);
    case 'relaystory':
      return x.relaystory ? view('relay').detailPage(site, route, x.relaystory) : notFoundPage(site, route);
    case 'meetups':
      return view('meetups').listPage(site, route, x.meetups ?? []);
    case 'meetup':
      return x.meetup ? view('meetups').detailPage(site, route, x.meetup) : notFoundPage(site, route);
    case 'bookclub':
      return view('bookclub').listPage(site, route, x.bookclub ?? []);
    case 'clubbook':
      return x.clubbook ? view('bookclub').detailPage(site, route, x.clubbook) : notFoundPage(site, route);
    case 'threads':
      return view('threads').listPage(site, route, x.threads ?? []);
    case 'thread':
      return x.thread ? view('threads').detailPage(site, route, x.thread) : notFoundPage(site, route);
    case 'profiles':
      return view('profiles').listPage(site, route, x.profiles ?? []);
    case 'memberprofile':
      return x.memberprofile ? view('profiles').detailPage(site, route, x.memberprofile) : notFoundPage(site, route);
    case 'weekly':
      return view('weekly').listPage(site, route, x.weekly ?? []);
    case 'weeklyissue':
      return x.weeklyissue ? view('weekly').detailPage(site, route, x.weeklyissue) : notFoundPage(site, route);
    case 'bookmarks':
      return view('bookmarks').listPage(site, route, x.bookmarks ?? []);
    case 'bookmark':
      return x.bookmark ? view('bookmarks').detailPage(site, route, x.bookmark) : notFoundPage(site, route);
    case 'treehole':
      return view('treehole').listPage(site, route, x.treehole ?? []);
    case 'treenote':
      return x.treenote ? view('treehole').detailPage(site, route, x.treenote) : notFoundPage(site, route);
    case 'swap':
      return view('swap').listPage(site, route, x.swap ?? []);
    case 'swapitem':
      return x.swapitem ? view('swap').detailPage(site, route, x.swapitem) : notFoundPage(site, route);
    case 'life':
      return view('life').listPage(site, route, x.life ?? []);
    case 'lifepost':
      return x.lifepost ? view('life').detailPage(site, route, x.lifepost) : notFoundPage(site, route);
    case 'guidelines':
      return view('guidelines').listPage(site, route, x.guidelines ?? []);
    case 'guideline':
      return x.guideline ? view('guidelines').detailPage(site, route, x.guideline) : notFoundPage(site, route);
    case 'habits':
      return view('habits').listPage(site, route, x.habits ?? []);
    case 'habit':
      return x.habit ? view('habits').detailPage(site, route, x.habit) : notFoundPage(site, route);
    case 'wiki':
      return view('wiki').listPage(site, route, x.wiki ?? []);
    case 'wikientry':
      return x.wikientry ? view('wiki').detailPage(site, route, x.wikientry) : notFoundPage(site, route);
    case 'local':
      return view('local').listPage(site, route, x.local ?? []);
    case 'localboard':
      return x.localboard ? view('local').detailPage(site, route, x.localboard) : notFoundPage(site, route);
    case 'prompts':
      return view('prompts').listPage(site, route, x.prompts ?? []);
    case 'dailyprompt':
      return x.dailyprompt ? view('prompts').detailPage(site, route, x.dailyprompt) : notFoundPage(site, route);
    case 'lists':
      return view('lists').listPage(site, route, x.lists ?? []);
    case 'reclist':
      return x.reclist ? view('lists').detailPage(site, route, x.reclist) : notFoundPage(site, route);
    case 'capsules':
      return view('capsule').listPage(site, route, x.capsules ?? []);
    case 'capsuleletter':
      return x.capsuleletter ? view('capsule').detailPage(site, route, x.capsuleletter) : notFoundPage(site, route);
    case 'explore':
      return view('explore').listPage(site, route, x.explore ?? []);
    case 'exploreroute':
      return x.exploreroute ? view('explore').detailPage(site, route, x.exploreroute) : notFoundPage(site, route);
    case 'penpals':
      return view('penpals').listPage(site, route, x.penpals ?? []);
    case 'penletter':
      return x.penletter ? view('penpals').detailPage(site, route, x.penletter) : notFoundPage(site, route);
    case 'watchlog':
      return view('watchlog').listPage(site, route, x.watchlog ?? []);
    case 'watchitem':
      return x.watchitem ? view('watchlog').detailPage(site, route, x.watchitem) : notFoundPage(site, route);
    case 'squads':
      return view('squads').listPage(site, route, x.squads ?? []);
    case 'squaditem':
      return x.squaditem ? view('squads').detailPage(site, route, x.squaditem) : notFoundPage(site, route);
    case 'wishes':
      return view('wishes').listPage(site, route, x.wishes ?? []);
    case 'wishitem':
      return x.wishitem ? view('wishes').detailPage(site, route, x.wishitem) : notFoundPage(site, route);
    case 'study':
      return view('study').listPage(site, route, x.study ?? []);
    case 'studyroom':
      return x.studyroom ? view('study').detailPage(site, route, x.studyroom) : notFoundPage(site, route);
    case 'quiz':
      return view('quiz').listPage(site, route, x.quiz ?? []);
    case 'quizset':
      return x.quizset ? view('quiz').detailPage(site, route, x.quizset) : notFoundPage(site, route);
    case 'debates':
      return view('debate').listPage(site, route, x.debates ?? []);
    case 'debateitem':
      return x.debateitem ? view('debate').detailPage(site, route, x.debateitem) : notFoundPage(site, route);
    case 'welcome':
      return view('welcome').listPage(site, route, x.welcome ?? []);
    case 'welcomeitem':
      return x.welcomeitem ? view('welcome').detailPage(site, route, x.welcomeitem) : notFoundPage(site, route);
    case 'year':
      return view('year').listPage(site, route, x.year ?? []);
    case 'yearitem':
      return x.yearitem ? view('year').detailPage(site, route, x.yearitem) : notFoundPage(site, route);
    case 'bookdrift':
      return view('bookdrift').listPage(site, route, x.bookdrift ?? []);
    case 'bookdriftitem':
      return x.bookdriftitem ? view('bookdrift').detailPage(site, route, x.bookdriftitem) : notFoundPage(site, route);
    case 'shopnotes':
      return view('shopnotes').listPage(site, route, x.shopnotes ?? []);
    case 'shopnoteitem':
      return x.shopnoteitem ? view('shopnotes').detailPage(site, route, x.shopnoteitem) : notFoundPage(site, route);
    case 'retro':
      return view('retro').listPage(site, route, x.retro ?? []);
    case 'retroitem':
      return x.retroitem ? view('retro').detailPage(site, route, x.retroitem) : notFoundPage(site, route);
    case 'howto':
      return view('howto').listPage(site, route, x.howto ?? []);
    case 'howtoitem':
      return x.howtoitem ? view('howto').detailPage(site, route, x.howtoitem) : notFoundPage(site, route);
    case 'milestones':
      return view('milestones').listPage(site, route, x.milestones ?? []);
    case 'milestoneitem':
      return x.milestoneitem ? view('milestones').detailPage(site, route, x.milestoneitem) : notFoundPage(site, route);
    case 'studybuddy':
      return view('studybuddy').listPage(site, route, x.studybuddy ?? []);
    case 'studybuddyitem':
      return x.studybuddyitem ? view('studybuddy').detailPage(site, route, x.studybuddyitem) : notFoundPage(site, route);
    case 'playlists':
      return view('playlists').listPage(site, route, x.playlists ?? []);
    case 'playlistsitem':
      return x.playlistsitem ? view('playlists').detailPage(site, route, x.playlistsitem) : notFoundPage(site, route);
    case 'trips':
      return view('trips').listPage(site, route, x.trips ?? []);
    case 'tripsitem':
      return x.tripsitem ? view('trips').detailPage(site, route, x.tripsitem) : notFoundPage(site, route);
    case 'fitness':
      return view('fitness').listPage(site, route, x.fitness ?? []);
    case 'fitnessitem':
      return x.fitnessitem ? view('fitness').detailPage(site, route, x.fitnessitem) : notFoundPage(site, route);
    case 'pets':
      return view('pets').listPage(site, route, x.pets ?? []);
    case 'petsitem':
      return x.petsitem ? view('pets').detailPage(site, route, x.petsitem) : notFoundPage(site, route);
    case 'poems':
      return view('poems').listPage(site, route, x.poems ?? []);
    case 'poemsitem':
      return x.poemsitem ? view('poems').detailPage(site, route, x.poemsitem) : notFoundPage(site, route);
    case 'volunteer':
      return view('volunteer').listPage(site, route, x.volunteer ?? []);
    case 'volunteeritem':
      return x.volunteeritem ? view('volunteer').detailPage(site, route, x.volunteeritem) : notFoundPage(site, route);
    case 'careers':
      return view('careers').listPage(site, route, x.careers ?? []);
    case 'careersitem':
      return x.careersitem ? view('careers').detailPage(site, route, x.careersitem) : notFoundPage(site, route);
    case 'pickup':
      return view('pickup').listPage(site, route, x.pickup ?? []);
    case 'pickupitem':
      return x.pickupitem ? view('pickup').detailPage(site, route, x.pickupitem) : notFoundPage(site, route);
    case 'snippets':
      return view('snippets').listPage(site, route, x.snippets ?? []);
    case 'snippetitem':
      return x.snippetitem ? view('snippets').detailPage(site, route, x.snippetitem) : notFoundPage(site, route);
    case 'til':
      return view('til').listPage(site, route, x.til ?? []);
    case 'tilitem':
      return x.tilitem ? view('til').detailPage(site, route, x.tilitem) : notFoundPage(site, route);
    case 'uses':
      return view('uses').listPage(site, route, x.uses ?? []);
    case 'usesitem':
      return x.usesitem ? view('uses').detailPage(site, route, x.usesitem) : notFoundPage(site, route);
    case 'postmortems':
      return view('postmortems').listPage(site, route, x.postmortems ?? []);
    case 'postmortemsitem':
      return x.postmortemsitem ? view('postmortems').detailPage(site, route, x.postmortemsitem) : notFoundPage(site, route);
    case 'goodfirst':
      return view('goodfirst').listPage(site, route, x.goodfirst ?? []);
    case 'goodfirstitem':
      return x.goodfirstitem ? view('goodfirst').detailPage(site, route, x.goodfirstitem) : notFoundPage(site, route);
    case 'papers':
      return view('papers').listPage(site, route, x.papers ?? []);
    case 'papersitem':
      return x.papersitem ? view('papers').detailPage(site, route, x.papersitem) : notFoundPage(site, route);
    case 'group':
      return groupPage(site, route);
    case 'user':
    case 'notifications':
    case 'me':
    case 'feed':
    case 'compose':
    case 'work':
    case 'discover':
    case 'topics':
    case 'topic':
    case 'events':
    case 'event':
    case 'collection':
    case 'projects':
    case 'project':
    case 'features':
    case 'feature':
    case 'mystats':
    case 'security':
    case 'messages':
    case 'msgrequests':
    case 'msgsettings':
    case 'conversation':
    case 'status':
      return socialPage(site, route);
    default:
      return notFoundPage(site);
  }
}

export type SocialRouteName = 'user' | 'notifications' | 'me' | 'feed' | 'compose' | 'work' | 'discover' | 'topics' | 'topic' | 'events' | 'event' | 'collection' | 'projects' | 'project' | 'features' | 'feature' | 'mystats' | 'security' | 'messages' | 'msgrequests' | 'msgsettings' | 'conversation' | 'status';
/** 所有交给 social-client 按需渲染的路由 */
export const SOCIAL_ROUTES: readonly SocialRouteName[] = ['user', 'notifications', 'me', 'feed', 'compose', 'work', 'discover', 'topics', 'topic', 'events', 'event', 'collection', 'projects', 'project', 'features', 'feature', 'mystats', 'security', 'messages', 'msgrequests', 'msgsettings', 'conversation', 'status'];
/**
 * L15 社交页（用户主页 / 通知 / 我的）：只渲染外壳和加载占位，内容由按需加载的 social-client.ts 填充
 * （社交代码不进首屏包；需要登录态，不预渲染个人数据）。
 */
export function socialPage(site: SiteData, route: Extract<Route, { name: SocialRouteName }>): Page {
  const HEADS = {
    notifications: ['通知', '关注、回复、提及、回应与收藏'],
    me: ['我的', '个人主页、收藏与设置'],
    feed: ['社区动态', '好朋友们的照片、影集、短动态和长文'],
    compose: ['发布', '分享照片、影集、短动态或长文'],
    discover: ['发现社区', '不用先关注谁：从话题、精选创作者和活动开始逛'],
    topics: ['话题', '编程、设计、建模、硬件和日常'],
    events: ['摄影活动', '每日一图、每周主题与作品征集'],
    projects: ['创作者项目', '好朋友们正在做的项目：开发日志、版本和关联作品'],
    features: ['摄影专题', '用一组照片和文字讲一个完整的故事'],
    mystats: ['我的数据', '只有你能看到：按天汇总的浏览与互动，不记录访客身份'],
    security: ['隐私与安全中心', '登录设备、Passkey、隐私权限、数据导出与注销、安全记录'],
    messages: ['私信', '和互相关注的好朋友一对一聊天'],
    msgrequests: ['消息请求', '还没有互相关注的人发来的消息，接受后才能回复'],
    msgsettings: ['私信设置', '谁可以给你发私信、已读回执与在线状态'],
    status: ['运行状态', 'API、数据库、存储与定时任务是否正常，最近 30 天可用率与当前版本'],
  } as const;
  const head =
    route.name === 'user'
      ? { title: `@${route.username}`, sub: '好朋友的个人主页' }
      : route.name === 'work'
        ? { title: '作品', sub: '好朋友发布的内容' }
        : route.name === 'topic'
          ? { title: '话题', sub: '话题下的作品与文章' }
          : route.name === 'event'
            ? { title: '摄影活动', sub: '活动规则、投稿与精选' }
            : route.name === 'collection'
              ? { title: '合集', sub: '好朋友整理的作品与文章' }
              : route.name === 'project'
                ? { title: '项目', sub: '开发日志、版本与关联作品' }
                : route.name === 'feature'
                  ? { title: '摄影专题', sub: '照片与文字组成的专题' }
                  : route.name === 'conversation'
                    ? { title: '私信', sub: '一对一会话' }
                    : { title: HEADS[route.name][0], sub: HEADS[route.name][1] };
  const attr = route.name === 'user' ? ` data-username="${e(route.username)}"` : route.name === 'work' || route.name === 'collection' || route.name === 'conversation' ? ` data-id="${route.id}"` : route.name === 'topic' || route.name === 'event' || route.name === 'project' || route.name === 'feature' ? ` data-slug="${e(route.slug)}"` : '';
  const bare = route.name === 'user' || route.name === 'work' || route.name === 'topic' || route.name === 'event' || route.name === 'collection' || route.name === 'project' || route.name === 'feature' || route.name === 'conversation';
  return shell(site, route, {
    title: head.title,
    description: head.sub,
    top: bare ? '' : pageHead(head.title, head.sub),
    main: `<section class="bento social js-social" data-view="${route.name}"${attr} aria-busy="true" aria-live="polite"><div class="social__loading"><span class="social__spin" aria-hidden="true"></span><span>加载中…</span></div></section>`,
    kind: 'page--social',
  });
}

/** 页面区域，放在 <usa-route-transition> 里。 */
export function pageRegion(p: Page): string {
  return `<div class="page ${p.kind}" data-route="${e(routePath(p.route))}">
<main class="wrap page__main" id="main" tabindex="-1">${p.top}${p.main}${p.aside}</main></div>`;
}

/** 全站背景：淡蓝色天空 + 山雾（静态图，可在 public/img 里替换）。 */
export function backdrop(): string {
  return `<div class="sky" aria-hidden="true"></div>`;
}

/** 整个 #app 的内容（预渲染与浏览器首屏共用）。 */
export function appHtml(site: SiteData, p: Page): string {
  return `${backdrop()}${navbar(site, p.route)}
<usa-route-transition id="rt" effect="fade" class="rt">${pageRegion(p)}</usa-route-transition>
${footer(site)}`;
}

/** 节日横幅文字：SVG 图标 + 去掉 emoji 的祝福语。 */
export function festivalText(f: Festival): string {
  return `<span class="fest-msg">${festivalIcon(f.id, f.theme)}<span>${e(stripEmoji(f.message))}</span></span>`;
}

/** 节日横幅（全站顶部，只在节日当天渲染）。 */
export function festivalBanner(f: Festival | null): string {
  if (!f) return '';
  return `<usa-festival-banner theme="${e(f.theme)}" label="${e(f.name)}" dismissible class="festival festival--top">${festivalText(f)}</usa-festival-banner>`;
}
