import type { NoteStyle } from '@blog/core/note-style';
import type { BadgeDesign } from '@blog/core/badge-design';
import type { CommentStatus, PostComment } from '@blog/core/comment-core';
import type { Festival, Project, PublicMember, StickyNote, Viewer } from './demo/community-types';
import type { CategoryCount, ContentKey, ContentMap, GuestbookEntry, Post, PostSummary, Profile, SearchDoc, Settings, TagCount } from './types';

/** 同域部署时留空；Worker 在独立域名时设置 VITE_API_BASE=https://api.example.com */
export const API_BASE = (import.meta.env?.VITE_API_BASE ?? '').replace(/\/+$/, '');

/** 演示构建（vite --mode demo）：所有请求由浏览器内的 mock API 处理，不访问任何服务器。 */
export const DEMO = import.meta.env.VITE_DEMO === '1';

export class ApiError extends Error {
  constructor(public status: number, message: string, public code = 'error', public details?: unknown) {
    super(message);
  }
}

export async function request<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  if (DEMO) {
    const { demoHandle } = await import('./demo/client');
    const res = await demoHandle(path, init);
    if (res.status >= 400) {
      const err = (res.body as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
      throw new ApiError(res.status, err?.message ?? `请求失败（${res.status}）`, err?.code, err?.details);
    }
    return res.body as T;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 10_000);
  try {
    const res = await fetch(API_BASE + path, { ...init, signal: ctrl.signal });
    const ct = res.headers.get('content-type') ?? '';
    const body = ct.includes('application/json') ? await res.json() : null;
    if (!res.ok) {
      const err = (body as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
      throw new ApiError(res.status, err?.message ?? `请求失败（${res.status}）`, err?.code, err?.details);
    }
    return body as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, (e as Error)?.name === 'AbortError' ? '请求超时，请检查网络' : '无法连接到服务器');
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  posts: (q: { tag?: string; category?: string; limit?: number; offset?: number; cursor?: string | null } = {}) => {
    const p = new URLSearchParams();
    if (q.tag) p.set('tag', q.tag);
    if (q.category) p.set('category', q.category);
    if (q.limit) p.set('limit', String(q.limit));
    if (q.offset) p.set('offset', String(q.offset));
    if (q.cursor) p.set('cursor', q.cursor);
    const qs = p.toString();
    return request<{ posts: PostSummary[]; total: number; nextCursor?: string | null }>(`/api/posts${qs ? `?${qs}` : ''}`);
  },
  /** 文章摘要索引：全部已发布文章（不含正文），列表 / 归档 / 系列 / 相关文章 / 搜索回退共用 */
  postIndex: () => request<{ posts: PostSummary[]; total: number; version?: string }>('/api/posts/index'),
  post: (slug: string) => request<Post>(`/api/posts/${encodeURIComponent(slug)}`),
  tags: () => request<{ tags: TagCount[] }>('/api/tags'),
  profile: () => request<Profile>('/api/profile'),
  settings: () => request<Settings>('/api/settings'),
  categories: () => request<{ categories: CategoryCount[] }>('/api/categories'),
  searchIndex: () => request<{ posts: SearchDoc[] }>('/api/search-index'),
  quotes: () => request<{ quotes: import('@blog/core/reading-core').QuoteCard[] }>('/api/quotes'),
  magazine: () => request<{ issues: import('@blog/core/magazine-core').IssueSummary[] }>('/api/magazine'),
  avWorks: () => request<{ works: import('@blog/core/media-core').AvSummary[] }>('/api/av'),
  avWork: (slug: string) => request<{ work: import('@blog/core/media-core').AvWork }>(`/api/av/${encodeURIComponent(slug)}`),
  halls: () => request<{ halls: import('@blog/core/gallery-core').HallSummary[] }>('/api/halls'),
  hall: (slug: string) => request<{ hall: import('@blog/core/gallery-core').Hall }>(`/api/halls/${encodeURIComponent(slug)}`),
  // L36 摄影术语表
  terms: () => request<{ terms: import('@blog/core/glossary-core').Summary[] }>('/api/glossary'),
  term: (slug: string) => request<{ term: import('@blog/core/glossary-core').Item }>(`/api/glossary/${encodeURIComponent(slug)}`),
  // L37 修图前后对比
  retouchCases: () => request<{ cases: import('@blog/core/retouch-core').Summary[] }>('/api/retouch'),
  retouchCase: (slug: string) => request<{ case: import('@blog/core/retouch-core').Item }>(`/api/retouch/${encodeURIComponent(slug)}`),
  // L38 拍摄清单
  checklists: () => request<{ checklists: import('@blog/core/checklist-core').Summary[] }>('/api/checklists'),
  checklist: (slug: string) => request<{ checklist: import('@blog/core/checklist-core').Item }>(`/api/checklists/${encodeURIComponent(slug)}`),
  // L39 照片日历
  calMonths: () => request<{ months: import('@blog/core/calendar-core').Summary[] }>('/api/calendar'),
  calMonth: (slug: string) => request<{ month: import('@blog/core/calendar-core').Item }>(`/api/calendar/${encodeURIComponent(slug)}`),
  // L40 课程笔记
  courses: () => request<{ courses: import('@blog/core/course-core').Summary[] }>('/api/courses'),
  course: (slug: string) => request<{ course: import('@blog/core/course-core').Item }>(`/api/courses/${encodeURIComponent(slug)}`),
  // L41 作品点评
  critiqueWorks: () => request<{ works: import('@blog/core/critique-core').Summary[] }>('/api/critique'),
  critiqueWork: (slug: string) => request<{ work: import('@blog/core/critique-core').Item }>(`/api/critique/${encodeURIComponent(slug)}`),
  // L42 扫街路线
  walks: () => request<{ walks: import('@blog/core/walk-core').Summary[] }>('/api/walks'),
  walk: (slug: string) => request<{ walk: import('@blog/core/walk-core').Item }>(`/api/walks/${encodeURIComponent(slug)}`),
  // L43 色彩研究
  colorStudies: () => request<{ studies: import('@blog/core/color-core').Summary[] }>('/api/colors'),
  colorStudy: (slug: string) => request<{ study: import('@blog/core/color-core').Item }>(`/api/colors/${encodeURIComponent(slug)}`),
  // L44 摄影人访谈
  interviews: () => request<{ interviews: import('@blog/core/interview-core').Summary[] }>('/api/interviews'),
  interview: (slug: string) => request<{ interview: import('@blog/core/interview-core').Item }>(`/api/interviews/${encodeURIComponent(slug)}`),
  // L45 52 周挑战
  challenges: () => request<{ challenges: import('@blog/core/challenge-core').Summary[] }>('/api/challenges'),
  challenge: (slug: string) => request<{ challenge: import('@blog/core/challenge-core').Item }>(`/api/challenges/${encodeURIComponent(slug)}`),
  // L46 胶片记录
  film: () => request<{ film: import('@blog/core/film-core').Summary[] }>('/api/film'),
  filmroll: (slug: string) => request<{ roll: import('@blog/core/film-core').Item }>(`/api/film/${encodeURIComponent(slug)}`),
  // L47 构图辅助线
  composition: () => request<{ composition: import('@blog/core/composition-core').Summary[] }>('/api/composition'),
  compositionstudy: (slug: string) => request<{ study: import('@blog/core/composition-core').Item }>(`/api/composition/${encodeURIComponent(slug)}`),
  // L48 投稿与展览征集
  calls: () => request<{ calls: import('@blog/core/call-core').Summary[] }>('/api/calls'),
  call: (slug: string) => request<{ call: import('@blog/core/call-core').Item }>(`/api/calls/${encodeURIComponent(slug)}`),
  // L49 作品幕后
  behind: () => request<{ behind: import('@blog/core/behind-core').Summary[] }>('/api/behind'),
  behindwork: (slug: string) => request<{ work: import('@blog/core/behind-core').Item }>(`/api/behind/${encodeURIComponent(slug)}`),
  // L50 毕业作品集
  portfolio: () => request<{ portfolio: import('@blog/core/portfolio-core').Summary[] }>('/api/portfolio'),
  portfolioset: (slug: string) => request<{ set: import('@blog/core/portfolio-core').Item }>(`/api/portfolio/${encodeURIComponent(slug)}`),
  // L51 兴趣圈子
  circles: () => request<{ circles: import('@blog/core/circles-core').Summary[] }>('/api/circles'),
  circle: (slug: string) => request<{ circle: import('@blog/core/circles-core').Item }>(`/api/circles/${encodeURIComponent(slug)}`),
  // L52 问答区
  qa: () => request<{ questions: import('@blog/core/qa-core').Summary[] }>('/api/qa'),
  question: (slug: string) => request<{ question: import('@blog/core/qa-core').Item }>(`/api/qa/${encodeURIComponent(slug)}`),
  // L53 投票与小测验
  polls: () => request<{ polls: import('@blog/core/polls-core').Summary[] }>('/api/polls'),
  poll: (slug: string) => request<{ poll: import('@blog/core/polls-core').Item }>(`/api/polls/${encodeURIComponent(slug)}`),
  // L54 关注与动态流
  activity: () => request<{ streams: import('@blog/core/activity-core').Summary[] }>('/api/activity'),
  stream: (slug: string) => request<{ stream: import('@blog/core/activity-core').Item }>(`/api/activity/${encodeURIComponent(slug)}`),
  // L55 接龙写作
  relay: () => request<{ stories: import('@blog/core/relay-core').Summary[] }>('/api/relay'),
  relaystory: (slug: string) => request<{ story: import('@blog/core/relay-core').Item }>(`/api/relay/${encodeURIComponent(slug)}`),
  // L56 活动与聚会
  meetups: () => request<{ meetups: import('@blog/core/meetups-core').Summary[] }>('/api/meetups'),
  meetup: (slug: string) => request<{ meetup: import('@blog/core/meetups-core').Item }>(`/api/meetups/${encodeURIComponent(slug)}`),
  // L57 读书会
  bookclub: () => request<{ books: import('@blog/core/bookclub-core').Summary[] }>('/api/book-club'),
  clubbook: (slug: string) => request<{ book: import('@blog/core/bookclub-core').Item }>(`/api/book-club/${encodeURIComponent(slug)}`),
  // L58 话题广场
  threads: () => request<{ threads: import('@blog/core/threads-core').Summary[] }>('/api/threads'),
  thread: (slug: string) => request<{ thread: import('@blog/core/threads-core').Item }>(`/api/threads/${encodeURIComponent(slug)}`),
  // L67 个人主页 2.0（成员主页与成就）
  profiles: () => request<{ profiles: import('@blog/core/profiles-core').Summary[] }>('/api/profiles'),
  memberprofile: (slug: string) => request<{ profile: import('@blog/core/profiles-core').Item }>(`/api/profiles/${encodeURIComponent(slug)}`),
  // L68 社区周刊
  weekly: () => request<{ issues: import('@blog/core/weekly-core').Summary[] }>('/api/weekly'),
  weeklyissue: (slug: string) => request<{ issue: import('@blog/core/weekly-core').Item }>(`/api/weekly/${encodeURIComponent(slug)}`),
  // L69 链接分享
  bookmarks: () => request<{ links: import('@blog/core/bookmarks-core').Summary[] }>('/api/bookmarks'),
  bookmark: (slug: string) => request<{ link: import('@blog/core/bookmarks-core').Item }>(`/api/bookmarks/${encodeURIComponent(slug)}`),
  // L70 树洞
  treehole: () => request<{ notes: import('@blog/core/treehole-core').Summary[] }>('/api/treehole'),
  treenote: (slug: string) => request<{ note: import('@blog/core/treehole-core').Item }>(`/api/treehole/${encodeURIComponent(slug)}`),
  // L71 互助交换
  swap: () => request<{ posts: import('@blog/core/swap-core').Summary[] }>('/api/swap'),
  swapitem: (slug: string) => request<{ post: import('@blog/core/swap-core').Item }>(`/api/swap/${encodeURIComponent(slug)}`),
  // L72 生活专栏
  life: () => request<{ posts: import('@blog/core/life-core').Summary[] }>('/api/life'),
  lifepost: (slug: string) => request<{ post: import('@blog/core/life-core').Item }>(`/api/life/${encodeURIComponent(slug)}`),
  // L73 社区守则与治理
  guidelines: () => request<{ guidelines: import('@blog/core/guidelines-core').Summary[] }>('/api/guidelines'),
  guideline: (slug: string) => request<{ guideline: import('@blog/core/guidelines-core').Item }>(`/api/guidelines/${encodeURIComponent(slug)}`),
  // L74 习惯打卡
  habits: () => request<{ habits: import('@blog/core/habits-core').Summary[] }>('/api/habits'),
  habit: (slug: string) => request<{ habit: import('@blog/core/habits-core').Item }>(`/api/habits/${encodeURIComponent(slug)}`),
  // L75 社区维基
  wiki: () => request<{ entries: import('@blog/core/wiki-core').Summary[] }>('/api/wiki'),
  wikientry: (slug: string) => request<{ entry: import('@blog/core/wiki-core').Item }>(`/api/wiki/${encodeURIComponent(slug)}`),
  // L76 同城与校园
  local: () => request<{ boards: import('@blog/core/local-core').Summary[] }>('/api/local'),
  localboard: (slug: string) => request<{ board: import('@blog/core/local-core').Item }>(`/api/local/${encodeURIComponent(slug)}`),
  // L77 每日一问
  prompts: () => request<{ prompts: import('@blog/core/prompts-core').Summary[] }>('/api/prompts'),
  dailyprompt: (slug: string) => request<{ prompt: import('@blog/core/prompts-core').Item }>(`/api/prompts/${encodeURIComponent(slug)}`),
  // L78 推荐清单
  lists: () => request<{ lists: import('@blog/core/lists-core').Summary[] }>('/api/lists'),
  reclist: (slug: string) => request<{ list: import('@blog/core/lists-core').Item }>(`/api/lists/${encodeURIComponent(slug)}`),
  // L79 时间胶囊
  capsules: () => request<{ capsules: import('@blog/core/capsule-core').Summary[] }>('/api/capsule'),
  capsuleletter: (slug: string) => request<{ capsule: import('@blog/core/capsule-core').Item }>(`/api/capsule/${encodeURIComponent(slug)}`),
  // L80 社区导航
  explore: () => request<{ routes: import('@blog/core/explore-core').Summary[] }>('/api/explore'),
  exploreroute: (slug: string) => request<{ route: import('@blog/core/explore-core').Item }>(`/api/explore/${encodeURIComponent(slug)}`),
  // L82 笔友信
  penpals: () => request<{ letters: import('@blog/core/penpals-core').Summary[] }>('/api/penpals'),
  penletter: (slug: string) => request<{ letter: import('@blog/core/penpals-core').Item }>(`/api/penpals/${encodeURIComponent(slug)}`),
  // L83 观影追剧记录
  watchlog: () => request<{ titles: import('@blog/core/watchlog-core').Summary[] }>('/api/watchlog'),
  watchitem: (slug: string) => request<{ title: import('@blog/core/watchlog-core').Item }>(`/api/watchlog/${encodeURIComponent(slug)}`),
  // L84 游戏组队
  squads: () => request<{ squads: import('@blog/core/squads-core').Summary[] }>('/api/squads'),
  squaditem: (slug: string) => request<{ squad: import('@blog/core/squads-core').Item }>(`/api/squads/${encodeURIComponent(slug)}`),
  // L85 心愿墙
  wishes: () => request<{ wishes: import('@blog/core/wishes-core').Summary[] }>('/api/wishes'),
  wishitem: (slug: string) => request<{ wish: import('@blog/core/wishes-core').Item }>(`/api/wishes/${encodeURIComponent(slug)}`),
  // L86 线上自习室
  study: () => request<{ rooms: import('@blog/core/study-core').Summary[] }>('/api/study'),
  studyroom: (slug: string) => request<{ room: import('@blog/core/study-core').Item }>(`/api/study/${encodeURIComponent(slug)}`),
  // L87 趣味测验
  quiz: () => request<{ quizzes: import('@blog/core/quiz-core').Summary[] }>('/api/quiz'),
  quizset: (slug: string) => request<{ quiz: import('@blog/core/quiz-core').Item }>(`/api/quiz/${encodeURIComponent(slug)}`),
  // L88 正反方辩论
  debates: () => request<{ debates: import('@blog/core/debate-core').Summary[] }>('/api/debates'),
  debateitem: (slug: string) => request<{ debate: import('@blog/core/debate-core').Item }>(`/api/debates/${encodeURIComponent(slug)}`),
  // L89 新人引导
  welcome: () => request<{ guides: import('@blog/core/welcome-core').Summary[] }>('/api/guides'),
  welcomeitem: (slug: string) => request<{ guide: import('@blog/core/welcome-core').Item }>(`/api/guides/${encodeURIComponent(slug)}`),
  // L90 年度回顾
  year: () => request<{ years: import('@blog/core/year-core').Summary[] }>('/api/years'),
  yearitem: (slug: string) => request<{ year: import('@blog/core/year-core').Item }>(`/api/years/${encodeURIComponent(slug)}`),
  // L96 图书漂流
  bookdrift: () => request<{ drifts: import('@blog/core/bookdrift-core').Summary[] }>('/api/bookdrifts'),
  bookdriftitem: (slug: string) => request<{ drift: import('@blog/core/bookdrift-core').Item }>(`/api/bookdrifts/${encodeURIComponent(slug)}`),
  // L97 探店笔记
  shopnotes: () => request<{ places: import('@blog/core/shopnotes-core').Summary[] }>('/api/shopnotes'),
  shopnoteitem: (slug: string) => request<{ place: import('@blog/core/shopnotes-core').Item }>(`/api/shopnotes/${encodeURIComponent(slug)}`),
  // L98 每周复盘
  retro: () => request<{ notebooks: import('@blog/core/retro-core').Summary[] }>('/api/retro'),
  retroitem: (slug: string) => request<{ notebook: import('@blog/core/retro-core').Item }>(`/api/retro/${encodeURIComponent(slug)}`),
  // L99 经验帖
  howto: () => request<{ posts: import('@blog/core/howto-core').Summary[] }>('/api/howto'),
  howtoitem: (slug: string) => request<{ post: import('@blog/core/howto-core').Item }>(`/api/howto/${encodeURIComponent(slug)}`),
  // L100 里程碑墙
  milestones: () => request<{ marks: import('@blog/core/milestones-core').Summary[] }>('/api/milestones'),
  milestoneitem: (slug: string) => request<{ mark: import('@blog/core/milestones-core').Item }>(`/api/milestones/${encodeURIComponent(slug)}`),
  // L101 学习搭子
  studybuddy: () => request<{ pacts: import('@blog/core/studybuddy-core').Summary[] }>('/api/studybuddy'),
  studybuddyitem: (slug: string) => request<{ pact: import('@blog/core/studybuddy-core').Item }>(`/api/studybuddy/${encodeURIComponent(slug)}`),
  // L102 歌单分享
  playlists: () => request<{ mixes: import('@blog/core/playlists-core').Summary[] }>('/api/playlists'),
  playlistsitem: (slug: string) => request<{ mix: import('@blog/core/playlists-core').Item }>(`/api/playlists/${encodeURIComponent(slug)}`),
  // L103 旅行小账
  trips: () => request<{ journeys: import('@blog/core/trips-core').Summary[] }>('/api/trips'),
  tripsitem: (slug: string) => request<{ journey: import('@blog/core/trips-core').Item }>(`/api/trips/${encodeURIComponent(slug)}`),
  // L104 运动记录
  fitness: () => request<{ workouts: import('@blog/core/fitness-core').Summary[] }>('/api/fitness'),
  fitnessitem: (slug: string) => request<{ workout: import('@blog/core/fitness-core').Item }>(`/api/fitness/${encodeURIComponent(slug)}`),
  // L105 养宠小记
  pets: () => request<{ pals: import('@blog/core/pets-core').Summary[] }>('/api/pets'),
  petsitem: (slug: string) => request<{ pal: import('@blog/core/pets-core').Item }>(`/api/pets/${encodeURIComponent(slug)}`),
  // L106 诗歌角
  poems: () => request<{ verses: import('@blog/core/poems-core').Summary[] }>('/api/poems'),
  poemsitem: (slug: string) => request<{ verse: import('@blog/core/poems-core').Item }>(`/api/poems/${encodeURIComponent(slug)}`),
  // L107 志愿与公益
  volunteer: () => request<{ gigs: import('@blog/core/volunteer-core').Summary[] }>('/api/volunteer'),
  volunteeritem: (slug: string) => request<{ gig: import('@blog/core/volunteer-core').Item }>(`/api/volunteer/${encodeURIComponent(slug)}`),
  // L108 实习求职经验
  careers: () => request<{ tales: import('@blog/core/careers-core').Summary[] }>('/api/careers'),
  careersitem: (slug: string) => request<{ tale: import('@blog/core/careers-core').Item }>(`/api/careers/${encodeURIComponent(slug)}`),
  // L109 线下约局
  pickup: () => request<{ games: import('@blog/core/pickup-core').Summary[] }>('/api/pickup'),
  pickupitem: (slug: string) => request<{ game: import('@blog/core/pickup-core').Item }>(`/api/pickup/${encodeURIComponent(slug)}`),
  // L114 代码片段
  snippets: () => request<{ snips: import('@blog/core/snippets-core').Summary[] }>('/api/snippets'),
  snippetitem: (slug: string) => request<{ snip: import('@blog/core/snippets-core').Item }>(`/api/snippets/${encodeURIComponent(slug)}`),
  // L115 今日所学
  til: () => request<{ tils: import('@blog/core/til-core').Summary[] }>('/api/til'),
  tilitem: (slug: string) => request<{ til: import('@blog/core/til-core').Item }>(`/api/til/${encodeURIComponent(slug)}`),
  // L116 我的开发环境
  uses: () => request<{ setups: import('@blog/core/uses-core').Summary[] }>('/api/uses'),
  usesitem: (slug: string) => request<{ uses: import('@blog/core/uses-core').Item }>(`/api/uses/${encodeURIComponent(slug)}`),
  // L117 事故复盘
  postmortems: () => request<{ setups: import('@blog/core/postmortems-core').Summary[] }>('/api/postmortems'),
  postmortemsitem: (slug: string) => request<{ postmortems: import('@blog/core/postmortems-core').Item }>(`/api/postmortems/${encodeURIComponent(slug)}`),
  // L118 开源新手任务板
  goodfirst: () => request<{ setups: import('@blog/core/goodfirst-core').Summary[] }>('/api/good-first'),
  goodfirstitem: (slug: string) => request<{ goodfirst: import('@blog/core/goodfirst-core').Item }>(`/api/good-first/${encodeURIComponent(slug)}`),
  // L119 论文共读
  papers: () => request<{ setups: import('@blog/core/papers-core').Summary[] }>('/api/papers'),
  papersitem: (slug: string) => request<{ papers: import('@blog/core/papers-core').Item }>(`/api/papers/${encodeURIComponent(slug)}`),
  // @content:api — L36+ 内容栏目挂载点（scaffold）
  issue: (slug: string) => request<{ issue: import('@blog/core/magazine-core').Issue }>(`/api/magazine/${encodeURIComponent(slug)}`),
  content: <K extends ContentKey>(key: K) => request<{ items: ContentMap[K] }>(`/api/content/${key}`),
  reactions: (slug: string) => request<{ counts: Record<string, number> }>(`/api/posts/${encodeURIComponent(slug)}/reactions`),
  react: (slug: string, emoji: string, on: boolean) =>
    request<{ counts: Record<string, number>; mine: boolean }>(`/api/posts/${encodeURIComponent(slug)}/reactions`, { method: 'POST', headers: JSON_H, body: JSON.stringify({ emoji, on }) }),
  comments: (slug: string) => request<{ comments: PostComment[]; total: number }>(`/api/posts/${encodeURIComponent(slug)}/comments`),
  postComment: (slug: string, body: { name: string; content: string; parentId?: number | null; homepage?: string }, token?: string) =>
    request<{ comment: PostComment | null; status: CommentStatus }>(`/api/posts/${encodeURIComponent(slug)}/comments`, { method: 'POST', headers: token ? { ...JSON_H, authorization: `Bearer ${token}` } : JSON_H, body: JSON.stringify(body) }),
  setMyBadge: (token: string, code: string, design: BadgeDesign) =>
    request<{ member: PublicMember }>(`/api/members/me/badges/${encodeURIComponent(code)}`, { method: 'PUT', headers: { ...JSON_H, authorization: `Bearer ${token}` }, body: JSON.stringify({ design }) }),
  guestbook: () => request<{ entries: GuestbookEntry[] }>('/api/guestbook'),
  postGuestbook: (body: { name: string; content: string; website?: string }) =>
    request<GuestbookEntry>('/api/guestbook', { method: 'POST', headers: JSON_H, body: JSON.stringify(body) }),

  // ---- 社区功能（Worker 社区模块；演示站由浏览器内 mock 提供）。旧 Worker 返回 404 时前端自动隐藏对应功能 ----
  festivals: () => request<{ festivals: Festival[] }>('/api/festivals'),
  projects: () => request<{ items: Project[] }>('/api/projects'),
  members: () => request<{ members: PublicMember[] }>('/api/members'),
  notes: () => request<{ notes: StickyNote[] }>('/api/notes'),
  postNote: (body: { name: string; content: string; color: string; style?: NoteStyle }) => request<StickyNote>('/api/notes', { method: 'POST', headers: JSON_H, body: JSON.stringify(body) }),
  reportNote: (id: number) => request<{ ok: true }>(`/api/notes/${id}/report`, { method: 'POST', headers: JSON_H, body: '{}' }),
  presence: (body: { sid: string; page: string }) => request<{ viewers: Viewer[]; total: number }>('/api/presence', { method: 'POST', headers: JSON_H, body: JSON.stringify(body) }),
  register: (body: { name: string; email: string; bio?: string }) => request<{ sent: true; demoCode?: string }>('/api/members/register', { method: 'POST', headers: JSON_H, body: JSON.stringify(body) }),
  verify: (body: { email: string; code: string }) => request<{ member: PublicMember; token: string }>('/api/members/verify', { method: 'POST', headers: JSON_H, body: JSON.stringify(body) }),
  me: (token: string) => request<{ member: PublicMember }>('/api/members/me', { headers: { authorization: `Bearer ${token}` } }),
  upload: (token: string, file: File, note: string) => {
    const fd = new FormData();
    fd.set('file', file);
    fd.set('note', note);
    return request<{ id: number; status: string }>('/api/members/uploads', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: fd, timeoutMs: 60_000 });
  },
  voice: (token: string, blob: Blob, durationMs: number) => {
    const fd = new FormData();
    fd.set('file', new File([blob], 'voice.webm', { type: blob.type || 'audio/webm' }));
    fd.set('durationMs', String(Math.round(durationMs)));
    return request<{ id: number }>('/api/members/voice', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: fd, timeoutMs: 60_000 });
  },
};
const JSON_H = { 'content-type': 'application/json' };
