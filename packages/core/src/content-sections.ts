/**
 * 1.63：1.33–1.58 的 26 个内容栏目的站长接口表（web 与 worker 共用这一份）。
 * 每个栏目的站长接口形状相同：
 *   GET    /api/admin/<api>          → { <list>: Summary[] }（含草稿）
 *   GET    /api/admin/<api>/:slug    → { <item>: Item }
 *   PUT    /api/admin/<api>/:slug    → 整份写入（各自 core 的校验函数），返回 { <item>: Item }
 *   DELETE /api/admin/<api>/:slug    → { ok: true }
 * 只是返回 JSON 里的字段名各不相同（list / item），这里记下来，通用后台与 MCP 内容工具都按这张表工作。
 * key 与前端懒加载视图（web/src/route-views.ts 的 ViewKey）一致；entry 是 site-map 里的入口 id。
 */
export interface ContentSection {
  key: string;
  /** site-map 入口 id（名称、图标、公开网址从那里取） */
  entry: string;
  label: string;
  /** 公开详情页的路径前缀：<path><slug>/（1.64 起；web 的路由表单测里逐一核对） */
  path: string;
  /** /api/admin/<api> */
  api: string;
  list: string;
  item: string;
  /** PUT 请求体上限（KB） */
  kb: number;
  /** 首次上线的版本 */
  since: string;
  /** 有 content-kit 字段表（SCHEMA）的栏目：后台按字段表生成表单 */
  schema: boolean;
}

export const CONTENT_SECTIONS = [
  { key: 'magazine', entry: 'magazine', label: '视觉杂志', path: '/magazine/', api: 'magazine', list: 'issues', item: 'issue', kb: 64, since: '1.33', schema: false },
  { key: 'av', entry: 'av', label: '视频与声音', path: '/av/', api: 'av', list: 'works', item: 'work', kb: 256, since: '1.34', schema: false },
  { key: 'hall', entry: 'halls', label: '沉浸式展厅', path: '/halls/', api: 'halls', list: 'halls', item: 'hall', kb: 64, since: '1.35', schema: false },
  { key: 'glossary', entry: 'glossary', label: '术语表', path: '/glossary/', api: 'glossary', list: 'terms', item: 'term', kb: 64, since: '1.36', schema: false },
  { key: 'retouch', entry: 'retouch', label: '修图前后', path: '/retouch/', api: 'retouch', list: 'cases', item: 'case', kb: 64, since: '1.37', schema: false },
  { key: 'checklist', entry: 'checklists', label: '拍摄清单', path: '/checklists/', api: 'checklists', list: 'checklists', item: 'checklist', kb: 64, since: '1.38', schema: false },
  { key: 'calendar', entry: 'calendar', label: '照片日历', path: '/calendar/', api: 'calendar', list: 'months', item: 'month', kb: 64, since: '1.39', schema: false },
  { key: 'course', entry: 'courses', label: '课程笔记', path: '/courses/', api: 'courses', list: 'courses', item: 'course', kb: 64, since: '1.40', schema: false },
  { key: 'critique', entry: 'critique', label: '作品点评', path: '/critique/', api: 'critique', list: 'works', item: 'work', kb: 64, since: '1.41', schema: false },
  { key: 'walk', entry: 'walks', label: '扫街路线', path: '/walks/', api: 'walks', list: 'walks', item: 'walk', kb: 64, since: '1.42', schema: false },
  { key: 'color', entry: 'colors', label: '色彩研究', path: '/colors/', api: 'colors', list: 'studies', item: 'study', kb: 64, since: '1.43', schema: false },
  { key: 'interview', entry: 'interviews', label: '摄影人访谈', path: '/interviews/', api: 'interviews', list: 'interviews', item: 'interview', kb: 64, since: '1.44', schema: false },
  { key: 'challenge', entry: 'challenges', label: '52 周挑战', path: '/challenges/', api: 'challenges', list: 'challenges', item: 'challenge', kb: 64, since: '1.45', schema: false },
  { key: 'film', entry: 'film', label: '胶片记录', path: '/film/', api: 'film', list: 'film', item: 'roll', kb: 64, since: '1.46', schema: false },
  { key: 'composition', entry: 'composition', label: '构图辅助线', path: '/composition/', api: 'composition', list: 'composition', item: 'study', kb: 64, since: '1.47', schema: false },
  { key: 'call', entry: 'calls', label: '投稿与展览征集', path: '/calls/', api: 'calls', list: 'calls', item: 'call', kb: 64, since: '1.48', schema: false },
  { key: 'behind', entry: 'behind', label: '作品幕后', path: '/behind/', api: 'behind', list: 'behind', item: 'work', kb: 64, since: '1.49', schema: false },
  { key: 'portfolio', entry: 'portfolio', label: '毕业作品集', path: '/portfolio/', api: 'portfolio', list: 'portfolio', item: 'set', kb: 64, since: '1.50', schema: false },
  { key: 'circles', entry: 'circles', label: '兴趣圈子', path: '/circles/', api: 'circles', list: 'circles', item: 'circle', kb: 64, since: '1.51', schema: true },
  { key: 'qa', entry: 'qa', label: '问答区', path: '/qa/', api: 'qa', list: 'questions', item: 'question', kb: 64, since: '1.52', schema: true },
  { key: 'polls', entry: 'polls', label: '投票与小测验', path: '/polls/', api: 'polls', list: 'polls', item: 'poll', kb: 64, since: '1.53', schema: true },
  { key: 'activity', entry: 'activity', label: '关注与动态流', path: '/activity/', api: 'activity', list: 'streams', item: 'stream', kb: 64, since: '1.54', schema: true },
  { key: 'relay', entry: 'relay', label: '接龙写作', path: '/relay/', api: 'relay', list: 'stories', item: 'story', kb: 64, since: '1.55', schema: true },
  { key: 'meetups', entry: 'meetups', label: '活动与聚会', path: '/meetups/', api: 'meetups', list: 'meetups', item: 'meetup', kb: 64, since: '1.56', schema: true },
  { key: 'bookclub', entry: 'bookclub', label: '读书会', path: '/book-club/', api: 'book-club', list: 'books', item: 'book', kb: 64, since: '1.57', schema: true },
  { key: 'threads', entry: 'threads', label: '话题广场', path: '/threads/', api: 'threads', list: 'threads', item: 'thread', kb: 64, since: '1.58', schema: true },
  { key: 'profiles', entry: 'profiles', label: '成员主页与成就', path: '/members/', api: 'profiles', list: 'profiles', item: 'profile', kb: 64, since: '1.67', schema: true },
  { key: 'weekly', entry: 'weekly', label: '社区周刊', path: '/weekly/', api: 'weekly', list: 'issues', item: 'issue', kb: 64, since: '1.68', schema: true },
  { key: 'bookmarks', entry: 'bookmarks', label: '链接分享', path: '/bookmarks/', api: 'bookmarks', list: 'links', item: 'link', kb: 64, since: '1.69', schema: true },
  { key: 'treehole', entry: 'treehole', label: '树洞', path: '/treehole/', api: 'treehole', list: 'notes', item: 'note', kb: 64, since: '1.70', schema: true },
  { key: 'swap', entry: 'swap', label: '互助交换', path: '/swap/', api: 'swap', list: 'posts', item: 'post', kb: 64, since: '1.71', schema: true },
  { key: 'life', entry: 'life', label: '生活专栏', path: '/life/', api: 'life', list: 'posts', item: 'post', kb: 64, since: '1.72', schema: true },
  { key: 'guidelines', entry: 'guidelines', label: '社区守则与治理', path: '/guidelines/', api: 'guidelines', list: 'guidelines', item: 'guideline', kb: 64, since: '1.73', schema: true },
  { key: 'habits', entry: 'habits', label: '习惯打卡', path: '/habits/', api: 'habits', list: 'habits', item: 'habit', kb: 64, since: '1.74', schema: true },
  { key: 'wiki', entry: 'wiki', label: '社区维基', path: '/wiki/', api: 'wiki', list: 'entries', item: 'entry', kb: 64, since: '1.75', schema: true },
  { key: 'local', entry: 'local', label: '同城与校园', path: '/local/', api: 'local', list: 'boards', item: 'board', kb: 64, since: '1.76', schema: true },
  { key: 'prompts', entry: 'prompts', label: '每日一问', path: '/prompts/', api: 'prompts', list: 'prompts', item: 'prompt', kb: 64, since: '1.77', schema: true },
  { key: 'lists', entry: 'lists', label: '推荐清单', path: '/lists/', api: 'lists', list: 'lists', item: 'list', kb: 64, since: '1.78', schema: true },
  { key: 'capsule', entry: 'capsule', label: '时间胶囊', path: '/capsule/', api: 'capsule', list: 'capsules', item: 'capsule', kb: 64, since: '1.79', schema: true },
  { key: 'explore', entry: 'explore', label: '社区导航', path: '/explore/', api: 'explore', list: 'routes', item: 'route', kb: 64, since: '1.80', schema: true },
  { key: 'penpals', entry: 'penpals', label: '笔友信', path: '/penpals/', api: 'penpals', list: 'letters', item: 'letter', kb: 64, since: '1.82', schema: true },
  { key: 'watchlog', entry: 'watchlog', label: '观影追剧记录', path: '/watchlog/', api: 'watchlog', list: 'titles', item: 'title', kb: 64, since: '1.83', schema: true },
  { key: 'squads', entry: 'squads', label: '游戏组队', path: '/squads/', api: 'squads', list: 'squads', item: 'squad', kb: 64, since: '1.84', schema: true },
  { key: 'wishes', entry: 'wishes', label: '心愿墙', path: '/wishes/', api: 'wishes', list: 'wishes', item: 'wish', kb: 64, since: '1.85', schema: true },
  { key: 'study', entry: 'study', label: '线上自习室', path: '/study/', api: 'study', list: 'rooms', item: 'room', kb: 64, since: '1.86', schema: true },
  { key: 'quiz', entry: 'quiz', label: '趣味测验', path: '/quiz/', api: 'quiz', list: 'quizzes', item: 'quiz', kb: 64, since: '1.87', schema: true },
  { key: 'debate', entry: 'debates', label: '正反方辩论', path: '/debates/', api: 'debates', list: 'debates', item: 'debate', kb: 64, since: '1.88', schema: true },
  { key: 'welcome', entry: 'welcome', label: '新人引导', path: '/welcome/', api: 'guides', list: 'guides', item: 'guide', kb: 64, since: '1.89', schema: true },
  { key: 'year', entry: 'year', label: '年度回顾', path: '/year/', api: 'years', list: 'years', item: 'year', kb: 64, since: '1.90', schema: true },
  { key: 'bookdrift', entry: 'bookdrift', label: '图书漂流', path: '/bookdrift/', api: 'bookdrifts', list: 'drifts', item: 'drift', kb: 64, since: '1.96', schema: true },
  { key: 'shopnotes', entry: 'shopnotes', label: '探店笔记', path: '/shopnotes/', api: 'shopnotes', list: 'places', item: 'place', kb: 64, since: '1.97', schema: true },
  { key: 'retro', entry: 'retro', label: '每周复盘', path: '/retro/', api: 'retro', list: 'notebooks', item: 'notebook', kb: 64, since: '1.98', schema: true },
  { key: 'howto', entry: 'howto', label: '经验帖', path: '/howto/', api: 'howto', list: 'posts', item: 'post', kb: 64, since: '1.99', schema: true },
  { key: 'milestones', entry: 'milestones', label: '里程碑墙', path: '/milestones/', api: 'milestones', list: 'marks', item: 'mark', kb: 64, since: '1.100', schema: true },
  { key: 'studybuddy', entry: 'studybuddy', label: '学习搭子', path: '/studybuddy/', api: 'studybuddy', list: 'pacts', item: 'pact', kb: 64, since: '1.101', schema: true },
  { key: 'playlists', entry: 'playlists', label: '歌单分享', path: '/playlists/', api: 'playlists', list: 'mixes', item: 'mix', kb: 64, since: '1.102', schema: true },
  { key: 'trips', entry: 'trips', label: '旅行小账', path: '/trips/', api: 'trips', list: 'journeys', item: 'journey', kb: 64, since: '1.103', schema: true },
  { key: 'fitness', entry: 'fitness', label: '运动记录', path: '/fitness/', api: 'fitness', list: 'workouts', item: 'workout', kb: 64, since: '1.104', schema: true },
  { key: 'pets', entry: 'pets', label: '养宠小记', path: '/pets/', api: 'pets', list: 'pals', item: 'pal', kb: 64, since: '1.105', schema: true },
  { key: 'poems', entry: 'poems', label: '诗歌角', path: '/poems/', api: 'poems', list: 'verses', item: 'verse', kb: 64, since: '1.106', schema: true },
  { key: 'volunteer', entry: 'volunteer', label: '志愿与公益', path: '/volunteer/', api: 'volunteer', list: 'gigs', item: 'gig', kb: 64, since: '1.107', schema: true },
  { key: 'careers', entry: 'careers', label: '实习求职经验', path: '/careers/', api: 'careers', list: 'tales', item: 'tale', kb: 64, since: '1.108', schema: true },
  { key: 'pickup', entry: 'pickup', label: '线下约局', path: '/pickup/', api: 'pickup', list: 'games', item: 'game', kb: 64, since: '1.109', schema: true },
  { key: 'snippets', entry: 'snippets', label: '代码片段', path: '/snippets/', api: 'snippets', list: 'snips', item: 'snip', kb: 64, since: '1.114', schema: true },
  { key: 'til', entry: 'til', label: '今日所学', path: '/til/', api: 'til', list: 'tils', item: 'til', kb: 64, since: '1.115', schema: true },
  { key: 'uses', entry: 'uses', label: '我的开发环境', path: '/uses/', api: 'uses', list: 'setups', item: 'uses', kb: 64, since: '1.116', schema: true },
  { key: 'postmortems', entry: 'postmortems', label: '事故复盘', path: '/postmortems/', api: 'postmortems', list: 'setups', item: 'postmortems', kb: 64, since: '1.117', schema: true },
  { key: 'goodfirst', entry: 'goodfirst', label: '开源新手任务板', path: '/good-first/', api: 'good-first', list: 'setups', item: 'goodfirst', kb: 64, since: '1.118', schema: true },
  { key: 'papers', entry: 'papers', label: '论文共读', path: '/papers/', api: 'papers', list: 'setups', item: 'papers', kb: 64, since: '1.119', schema: true },
] as const satisfies readonly ContentSection[];

export type ContentSectionKey = (typeof CONTENT_SECTIONS)[number]['key'];
export const CONTENT_SECTION_KEYS = CONTENT_SECTIONS.map((s) => s.key) as ContentSectionKey[];
export const contentSection = (key: string): (typeof CONTENT_SECTIONS)[number] | undefined => CONTENT_SECTIONS.find((s) => s.key === key);
/** 公开详情页的站内路径（不含站点前缀），例如 /glossary/aperture/ */
export const contentPath = (key: ContentSectionKey, slug: string): string => `${contentSection(key)!.path}${slug}/`;

/** 地址（slug）在 URL 里的合法字符；各栏目更严的长度 / 格式规则由各自的校验函数负责。 */
export const ADMIN_SLUG_RE = /^[a-z0-9-]{1,60}$/;

// ------------------------------------------------------------ 会员投稿到栏目（1.110 之后）
/**
 * 栏目里原本只有站长写的条目；会员的投稿是全站的「作品」（/compose/）。
 * 现在会员可以把一条作品投到某个社区栏目：作品带上 section，栏目页下方出现「会员投稿」，
 * 审核、信誉、封禁、可见范围全部沿用作品原来的规则（ugc.ts），没有新的发布通道。
 * 站长专属的栏目（守则、新人引导、年度回顾、周刊、社区导航、成员主页）和摄影栏目（没有字段表）不收投稿。
 */
const STAFF_ONLY_SECTIONS: ReadonlySet<string> = new Set(['profiles', 'weekly', 'guidelines', 'explore', 'welcome', 'year']);
export const MEMBER_SECTIONS = CONTENT_SECTIONS.filter((s) => s.schema && !STAFF_ONLY_SECTIONS.has(s.key));
export type MemberSection = (typeof MEMBER_SECTIONS)[number];
export const memberSection = (key: unknown): MemberSection | undefined => (typeof key === 'string' ? MEMBER_SECTIONS.find((s) => s.key === key) : undefined);
/** 公开路径（/qa/）→ 收投稿的栏目 */
export const memberSectionByPath = (path: string): MemberSection | undefined => MEMBER_SECTIONS.find((s) => s.path === path);
/** 作品里给读者看的栏目信息 */
export interface WorkSectionRef { key: string; label: string; path: string }
export const sectionRef = (key: string | null | undefined): WorkSectionRef | null => {
  const s = memberSection(key);
  return s ? { key: s.key, label: s.label, path: s.path } : null;
};
/**
 * 请求体里的 section：没给 → undefined（编辑时保持原样）；null / '' → 不投到任何栏目；
 * 其它值必须是收投稿的栏目 key，否则报错（不接受站长专属栏目，也不接受随便的字符串）。
 */
export function checkWorkSection(raw: unknown): { ok: true; value: string | null | undefined } | { ok: false; path: 'section'; error: string } {
  if (raw === undefined) return { ok: true, value: undefined };
  if (raw === null || raw === '') return { ok: true, value: null };
  const s = memberSection(raw);
  if (!s) return { ok: false, path: 'section', error: '这个栏目不接受会员投稿' };
  return { ok: true, value: s.key };
}
