/**
 * L23 / v1.23.0「栏目整理」：栏目注册表 —— 全站信息架构的唯一来源。
 * 顶部导航、手机菜单、⌘K 命令面板、首页「逛逛别的栏目」、全部栏目页 /sections/、新栏目落地页、
 * 预渲染 + sitemap 和 /me/ 快捷入口都从这里生成；web/test/site-map.test.ts 保证每个路由恰好属于一个栏目。
 *
 * 新增功能时：在对应栏目里加一个条目（routes 填它负责的路由名）；没有合适的栏目再新开一个（isNew + 落地页）。
 * 纯数据 + 纯函数（不碰 DOM），浏览器和构建期共用。
 */
import type { Route } from './render';
import type { IconName } from './icons';

export type RouteName = Route['name'];
/** 谁能看到：all 所有人（默认）· guest 只给未登录访客 · member 登录的好朋友 · admin 站长（已登录后台） */
export type EntryAudience = 'all' | 'guest' | 'member' | 'admin';
/** 当前访客身份 */
export interface Audience {
  member: boolean;
  admin: boolean;
}

/** 条目上的动作（不对应路由的功能：音乐、阅读设置、命令面板……）；main.ts 的 runAction 负责执行。 */
export const ACTIONS = ['palette', 'music', 'reading', 'share', 'theme', 'random'] as const;
export type ActionName = (typeof ACTIONS)[number];

export interface SiteEntry {
  id: string;
  label: string;
  icon: IconName;
  /** 一句话说明（≤ 40 字），用在落地页、全部栏目页和 ⌘K */
  desc: string;
  /** 站内路径（不含部署前缀）；与 action 二选一 */
  href?: string;
  action?: ActionName;
  /** 这个条目负责的路由（含详情页，如文章 / 作品 / 话题详情） */
  routes: RouteName[];
  audience?: EntryAudience;
  /** false = 只是详情页的归属，不出现在菜单里 */
  listed?: boolean;
  /** false = 不进 sitemap（只属于个人的页面） */
  index?: boolean;
  /** 所属主题；主题在 HIDDEN_TOPICS 里时不进菜单、落地页和 sitemap，但路由照旧能打开（数据不动） */
  topic?: Topic;
  // ⌘K 关键词在 site-keywords.ts（懒加载，不进首屏）
}

export interface SiteSection {
  id: string;
  /** 顶部导航上的短名（两个字） */
  label: string;
  /** 落地页 / 全部栏目页上的完整标题 */
  title: string;
  icon: IconName;
  /** 栏目入口（站内路径） */
  href: string;
  desc: string;
  /** 1.23.0 新开的栏目（有自己的落地页） */
  isNew?: boolean;
  /** 整个栏目所属主题；主题被收起时栏目不出现在导航、手机菜单、首页和全部栏目页 */
  topic?: Topic;
  entries: SiteEntry[];
}

/**
 * 开发者定位（2026-12）：站点主题。博客现在写动效工具、AI 安全和 3D 世界，摄影相关的栏目先收起来：
 * 不进导航、菜单、⌘K、首页「逛逛别的栏目」、全部栏目页和 sitemap；旧链接和后台数据都还在，直接打开照样能看。
 * 想重新打开摄影栏目：把 'photo' 从 HIDDEN_TOPICS 里删掉即可。
 */
export type Topic = 'photo';
export const HIDDEN_TOPICS: ReadonlySet<Topic> = new Set<Topic>(['photo']);
/** 栏目被收起（整个栏目属于被收起的主题） */
export const sectionHidden = (s: SiteSection): boolean => !!s.topic && HIDDEN_TOPICS.has(s.topic);
/** 条目被收起（条目或它所在的栏目属于被收起的主题） */
export function entryHidden(en: SiteEntry, s?: SiteSection): boolean {
  if (en.topic && HIDDEN_TOPICS.has(en.topic)) return true;
  return !!s && sectionHidden(s);
}
/** 导航、菜单和落地页里出现的栏目 */
export const shownSections = (): SiteSection[] => SITE_SECTIONS.filter((s) => !sectionHidden(s));

const M = 'member' as const;

export const SITE_SECTIONS: SiteSection[] = [
  {
    id: 'home',
    label: '首页',
    title: '首页',
    icon: 'home',
    href: '/',
    desc: '最新文章、精选与此刻',
    entries: [{ id: 'home', label: '首页', icon: 'home', desc: '轮播、精选、最新文章与访客便签', href: '/', routes: ['home'], listed: false }],
  },
  {
    id: 'posts',
    label: '文章',
    title: '文章',
    icon: 'book',
    href: '/archives/',
    desc: '全部文章、系列连载、搜索与订阅',
    entries: [
      { id: 'archives', label: '归档', icon: 'archive', desc: '按年月浏览全部文章，带归档日历', href: '/archives/', routes: ['archives', 'post'] },
      { id: 'series', label: '系列连载', icon: 'layers', desc: '按系列从第一篇读起', href: '/series/', routes: ['series', 'seriesdetail'] },
      { id: 'search', label: '搜索', icon: 'search', desc: '文章、作品、影集、创作者与话题联合搜索，可按类型 / 标签 / 年份筛选', href: '/search/', routes: ['search'] },
      { id: 'stats', label: '数据', icon: 'chart', desc: '写作热力图、字数与发布节奏', href: '/stats/', routes: ['stats'] },
      { id: 'scheduled', label: '即将发布', icon: 'clock', desc: '已经写好、定了发布时间的文章', href: '/scheduled/', routes: ['scheduled'] },
      { id: 'preview', label: '发布预览', icon: 'eye', desc: '用正式文章页的样子预览写作台里的草稿', href: '/preview/', routes: ['preview'], audience: 'admin', index: false },
      { id: 'subscribe', label: '订阅', icon: 'rss', desc: 'RSS / Atom / JSON Feed 与邮件摘要', href: '/subscribe/', routes: ['subscribe'] },
    ],
  },
  {
    id: 'tech',
    label: '项目',
    title: '项目与开源',
    icon: 'code',
    href: '/opensource/',
    desc: '开源项目、能玩的演示、开发日志与更新记录',
    entries: [
      { id: 'opensource', label: '开源项目', icon: 'code', desc: '作品展示、GitHub 上的项目和能玩的演示', href: '/opensource/', routes: ['opensource'] },
      { id: 'projects', label: '创作者项目', icon: 'briefcase', desc: '开发日志、版本和关联作品', href: '/projects/', routes: ['projects', 'project'] },
      { id: 'snippets', label: '代码片段', icon: 'copy', desc: '随手可复制的小段代码：语言、用途、难度和一句话解释；收藏只在本机', href: '/snippets/', routes: ['snippets', 'snippetitem'] },
      { id: 'til', label: '今日所学', icon: 'sparkles', desc: '今天学到的一句话：来源、领域、分量和小要点；摘抄本只存在你的浏览器里', href: '/til/', routes: ['til', 'tilitem'] },
      { id: 'uses', label: '我的开发环境', icon: 'stack', desc: '一份人用什么搭出工作台：硬件、编辑器、终端与插件，附原因', href: '/uses/', routes: ['uses', 'usesitem'] },
      { id: 'postmortems', label: '事故复盘', icon: 'pulse', desc: '虚构事故复盘：时间线、根因与改进项；收藏只在本机', href: '/postmortems/', routes: ['postmortems', 'postmortemsitem'] },
      { id: 'goodfirst', label: '开源新手任务板', icon: 'flag', desc: '虚构的新手任务：领域、难度与完成标准；收藏只存本机', href: '/good-first/', routes: ['goodfirst', 'goodfirstitem'] },
      { id: 'papers', label: '论文共读', icon: 'book', desc: '虚构的论文共读：分段摘要与批注，领域、类型、难度；共读单只存在你的浏览器里', href: '/papers/', routes: ['papers', 'papersitem'] },
      { id: 'dev', label: '开发者首页', icon: 'home', desc: '项目、开发日志、代码片段、今日所学、作品展示，一页聚合', href: '/dev/', routes: ['dev'] },
      { id: 'changelog', label: '更新日志', icon: 'commit', desc: '站点每个版本改了什么', href: '/changelog/', routes: ['changelog'] },
      { id: 'status', label: '运行状态', icon: 'dashboard', desc: '服务是否正常与近 30 天可用率', href: '/status/', routes: ['status'] },
    ],
  },
  {
    id: 'curation',
    label: '专题',
    title: '专题',
    icon: 'folder',
    href: '/categories/',
    desc: '分类、标签、书影音、书摘与收藏',
    entries: [
      { id: 'categories', label: '分类专题', icon: 'folder', desc: '按主题归类的文章合集', href: '/categories/', routes: ['categories', 'category'] },
      { id: 'tags', label: '标签', icon: 'tag', desc: '全部标签与对应文章', href: '/tags/', routes: ['tags', 'tag'] },
      { id: 'shelf', label: '书影音', icon: 'library', desc: '在读、在看、在听，带封面与评分', href: '/shelf/', routes: ['shelf', 'shelfyear'] },
      { id: 'quotes', label: '书摘', icon: 'quote', desc: '文章和书影音里摘下来的句子，可生成分享卡片', href: '/quotes/', routes: ['quotes'] },
      { id: 'bookclub', label: '读书会', icon: 'bookOpen', desc: '每期共读一本书：按周排好的阅读进度和每章的讨论，读到哪里只记在本机', href: '/book-club/', routes: ['bookclub', 'clubbook'] },
      { id: 'weekly', label: '社区周刊', icon: 'mail', desc: '每周一期，从社区动态里自动整理：谁发了帖、回答了什么、读完了哪本书', href: '/weekly/', routes: ['weekly', 'weeklyissue'] },
      { id: 'life', label: '生活专栏', icon: 'heart', desc: '家常菜谱和旅行笔记：菜谱能按人数换算用量，游记按天排好行程', href: '/life/', routes: ['life', 'lifepost'] },
      { id: 'prompts', label: '每日一问', icon: 'edit', desc: '每天一个话题：看示例回答、翻往期归档，也可以写下自己的', href: '/prompts/', routes: ['prompts', 'dailyprompt'] },
      { id: 'lists', label: '推荐清单', icon: 'bookmark', desc: '成员整理的书影音、工具和好物清单：收藏喜欢的，按自己的喜好调整顺序', href: '/lists/', routes: ['lists', 'reclist'] },
      { id: 'capsule', label: '时间胶囊', icon: 'clock', desc: '写给未来的信：到期前只看得到封面，到期后才能读，还可以下载日历提醒', href: '/capsule/', routes: ['capsules', 'capsuleletter'] },
      { id: 'glossary', topic: 'photo', label: '术语表', icon: 'glossary', desc: '曝光、光线、构图、器材、后期和胶片里的常用术语，一句话讲清楚', href: '/glossary/', routes: ['glossary', 'term'] },
      { id: 'courses', topic: 'photo', label: '课程笔记', icon: 'cap', desc: '摄影专业课的课堂笔记、作业要求和评分量表', href: '/courses/', routes: ['courses', 'course'] },
      { id: 'interviews', topic: 'photo', label: '摄影人访谈', icon: 'mic', desc: '和拍照的人聊聊：怎么开始、怎么拍、怎么坚持（受访者均为虚构）', href: '/interviews/', routes: ['interviews', 'interview'] },
      { id: 'favorites', label: '收藏与项目', icon: 'star', desc: '收藏的好东西和站长的项目', href: '/favorites/', routes: ['favorites'] },
    ],
  },
  {
    id: 'photo',
    label: '摄影',
    title: '摄影',
    icon: 'camera',
    href: '/works/',
    desc: '作品集、影集、摄影专题、照片地图与器材',
    topic: 'photo',
    entries: [
      { id: 'works', label: '作品集', icon: 'aperture', desc: '按系列筛选的照片，附 EXIF 参数', href: '/works/', routes: ['works'] },
      { id: 'portfolio', label: '毕业作品集', icon: 'stack', desc: '策展序列与创作自述，打印一页一件；也是 1.36–1.49 内容栏目的总入口', href: '/portfolio/', routes: ['portfolio', 'portfolioset'] },
      { id: 'magazine', label: '视觉杂志', icon: 'magazine', desc: '把照片和文章排成一期期小杂志：专题、对页、画廊、引语', href: '/magazine/', routes: ['magazine', 'issue'] },
      { id: 'av', label: '视频与声音', icon: 'play', desc: '短片和声音作品，带字幕、章节和完整文字稿', href: '/av/', routes: ['avlist', 'av'] },
      { id: 'halls', label: '沉浸式展厅', icon: 'hall', desc: '把一组照片挂上四面墙，可以用键盘环顾，也能切回平面列表', href: '/halls/', routes: ['halls', 'hall'] },
      { id: 'retouch', label: '修图前后', icon: 'split', desc: '同一张照片修图前后的对比，以及每一步做了什么', href: '/retouch/', routes: ['retouch', 'retouchcase'] },
      { id: 'calendar', label: '照片日历', icon: 'calendarPhoto', desc: '每天一张照片，按月份排成日历', href: '/calendar/', routes: ['calendar', 'calendarmonth'] },
      { id: 'essays', label: '影集', icon: 'story', desc: '一组照片讲一个故事，支持故事模式', href: '/essays/', routes: ['essays'] },
      { id: 'features', label: '摄影专题', icon: 'book', desc: '好朋友用照片和文字做的专题', href: '/f/', routes: ['features', 'feature'] },
      { id: 'monthly', label: '月度合集', icon: 'calendar', desc: '每个月的文章、影集和作品自动整理成一页', href: '/monthly/', routes: ['monthly', 'month'] },
      { id: 'map', label: '照片地图', icon: 'mapPin', desc: '约 10 公里精度的拍摄地点与每日一图', href: '/map/', routes: ['map'] },
      { id: 'walks', label: '扫街路线', icon: 'route', desc: '走一圈能拍到什么：站点、拍摄提示、距离和预计用时', href: '/walks/', routes: ['walks', 'walk'] },
      { id: 'colors', label: '色彩研究', icon: 'swatch', desc: '从照片里取出的配色：色值、用途和 WCAG 对比度', href: '/colors/', routes: ['colors', 'colorstudy'] },
      { id: 'composition', label: '构图辅助线', icon: 'thirds', desc: '在照片上叠加三分线、黄金分割线和对角线，看主体落在哪里', href: '/composition/', routes: ['composition', 'compositionstudy'] },
      { id: 'behind', label: '作品幕后', icon: 'light', desc: '一张照片是怎么拍出来的：参数、布光示意、步骤和器材', href: '/behind/', routes: ['behind', 'behindwork'] },
      { id: 'gallery', label: '画廊', icon: 'image', desc: '按相册整理的照片', href: '/gallery/', routes: ['gallery', 'album'] },
      { id: 'gear', label: '器材', icon: 'camera', desc: '相机、镜头和日常装备', href: '/gear/', routes: ['gear'] },
    ],
  },
  {
    id: 'community',
    label: '社区',
    title: '社区',
    icon: 'users',
    href: '/community/',
    desc: '好朋友们的作品、话题、小组、活动与留言',
    isNew: true,
    entries: [
      { id: 'community', label: '社区首页', icon: 'users', desc: '社区里的全部功能', href: '/community/', routes: ['community'], listed: false },
      { id: 'discover', label: '发现', icon: 'compass', desc: '从话题、精选创作者和活动开始逛', href: '/discover/', routes: ['discover', 'user', 'collection'] },
      { id: 'explore', label: '社区导航', icon: 'route', desc: '按兴趣逛社区：导览路线，加上 1.67 起新增的所有栏目', href: '/explore/', routes: ['explore', 'exploreroute'] },
      { id: 'foryou', label: '为你推荐', icon: 'eye', desc: '按兴趣和逛过的栏目，每天推荐 3 个社区栏目', href: '/for-you/', routes: ['foryou'] },
      { id: 'feed', label: '社区动态', icon: 'feed', desc: '关注的人和最新的作品', href: '/feed/', routes: ['feed', 'work'] },
      { id: 'topics', label: '话题', icon: 'tag', desc: '编程、设计、建模、硬件和日常', href: '/t/', routes: ['topics', 'topic'] },
      { id: 'groups', label: '小组', icon: 'users', desc: '按兴趣组队：加入小组、分享作品、看公告', href: '/groups/', routes: ['groups', 'group'] },
      { id: 'circles', label: '兴趣圈子', icon: 'circles', desc: '按兴趣聚在一起：圈子守则、圈主和最近的帖子，加入状态只存在本机', href: '/circles/', routes: ['circles', 'circle'] },
      { id: 'qa', label: '问答区', icon: 'question', desc: '提问、回答、采纳：被采纳的回答排在最前，赞同 / 反对只记在本机', href: '/qa/', routes: ['qa', 'question'] },
      { id: 'polls', label: '投票与小测验', icon: 'bars', desc: '社区投票看大家怎么选，小测验答完看得分；每台设备每题只能投一次', href: '/polls/', routes: ['polls', 'poll'] },
      { id: 'activity', label: '关注与动态流', icon: 'pulse', desc: '关注社区成员，把大家的最新动态排成一条时间线；关注列表只存在本机', href: '/activity/', routes: ['activity', 'stream'] },
      { id: 'relay', label: '接龙写作', icon: 'relay', desc: '一人一段接着写故事：同一个人不能连续写两段，写满就完结', href: '/relay/', routes: ['relay', 'relaystory'] },
      { id: 'meetups', label: '活动与聚会', icon: 'ticket', desc: '线下聚会和线上活动：时间、地点、议程和名额，可加到日历；报名状态只存在本机', href: '/meetups/', routes: ['meetups', 'meetup'] },
      { id: 'threads', label: '话题广场', icon: 'hash', desc: '什么都能聊的讨论帖：按标签筛选，按最新、回复数或热度排序', href: '/threads/', routes: ['threads', 'thread'] },
      { id: 'profiles', label: '成员主页与成就', icon: 'verified', desc: '社区成员的主页：简介、参与数据和按规则自动点亮的成就徽章', href: '/members/', routes: ['profiles', 'memberprofile'] },
      { id: 'bookmarks', label: '链接分享', icon: 'external', desc: '大家分享的好链接：一句话推荐、标签和讨论，点赞只记在本机', href: '/bookmarks/', routes: ['bookmarks', 'bookmark'] },
      { id: 'treehole', label: '树洞', icon: 'lock', desc: '匿名说说心里话：不署名、不留联系方式，审核通过才公开', href: '/treehole/', routes: ['treehole', 'treenote'] },
      { id: 'swap', label: '互助交换', icon: 'shuffle', desc: '闲置交换、免费送、借用和技能互助：我能提供什么、我需要什么', href: '/swap/', routes: ['swap', 'swapitem'] },
      { id: 'guidelines', label: '社区守则与治理', icon: 'shield', desc: '社区守则逐条写清楚，怎么举报、怎么处理，以及每月的治理数据', href: '/guidelines/', routes: ['guidelines', 'guideline'] },
      { id: 'habits', label: '习惯打卡', icon: 'flame', desc: '公开的打卡挑战：每天一件小事，连续天数按北京时间算，漏了还能补', href: '/habits/', routes: ['habits', 'habit'] },
      { id: 'wiki', label: '社区维基', icon: 'book', desc: '大家一起写的词条：每次修改都留下版本，随时对比差异，词条之间可以互相链接', href: '/wiki/', routes: ['wiki', 'wikientry'] },
      { id: 'local', label: '同城与校园', icon: 'pin', desc: '按城市和学校分版：本地帖、推荐榜，找到你身边的人和好去处', href: '/local/', routes: ['local', 'localboard'] },
      { id: 'penpals', label: '笔友信', icon: 'send', desc: '慢慢写信交朋友：按兴趣找笔友，信按距离走几天才送到，公开信箱和私信分开', href: '/penpals/', routes: ['penpals', 'penletter'] },
      { id: 'watchlog', label: '观影追剧记录', icon: 'tv', desc: '片单与剧集进度：集数打卡、短评、防剧透长评默认折叠，进度只记在本机', href: '/watchlog/', routes: ['watchlog', 'watchitem'] },
      { id: 'squads', label: '游戏组队', icon: 'gamepad', desc: '按游戏、平台和段位找队友：开始时间自动换算成你的时区，时间一到帖子自动关闭', href: '/squads/', routes: ['squads', 'squaditem'] },
      { id: 'wishes', label: '心愿墙', icon: 'sparkles', desc: '贴出小心愿，认领「帮你实现」，实现后晒出结果；举报与审核沿用社区守则', href: '/wishes/', routes: ['wishes', 'wishitem'] },
      { id: 'study', label: '线上自习室', icon: 'cap', desc: '番茄钟共学房间：各自计时、设今日目标，专注时长只存在你本机', href: '/study/', routes: ['study', 'studyroom'] },
      { id: 'quiz', label: '趣味测验', icon: 'zoom', desc: '社区出题的选择题：交卷即时判分、看解析，成绩只存在你本机', href: '/quiz/', routes: ['quiz', 'quizset'] },
      { id: 'debates', label: '正反方辩论', icon: 'fork', desc: '一个辩题，正反两栏发言：读之前投一次、读之后再投一次，看看立场变没变', href: '/debates/', routes: ['debates', 'debateitem'] },
      { id: 'welcome', label: '新人引导', icon: 'check', desc: '新成员的上手清单：几步走完，每步带你去该去的页面，勾选的进度只存在你的浏览器里', href: '/welcome/', routes: ['welcome', 'welcomeitem'] },
      { id: 'year', label: '年度回顾', icon: 'globe', desc: '年度数据与按月份排的大事，可标记「我也在」', href: '/year/', routes: ['year', 'yearitem'] },
      { id: 'bookdrift', label: '图书漂流', icon: 'box', desc: '一本书在书友间传递：每站留下城市和一句话，想接力只记在本机', href: '/bookdrift/', routes: ['bookdrift', 'bookdriftitem'] },
      { id: 'shopnotes', label: '探店笔记', icon: 'mapPin', desc: '一家店去了几次、点了什么、值不值得再去：带人均和避雷提醒，想去只记在本机', href: '/shopnotes/', routes: ['shopnotes', 'shopnoteitem'] },
      { id: 'retro', label: '每周复盘', icon: 'history', desc: '按周写下做了什么、学到什么、下周打算；收藏只存在本机', href: '/retro/', routes: ['retro', 'retroitem'] },
      { id: 'howto', label: '经验帖', icon: 'signpost', desc: '一件事怎么做成：步骤、结果、最大的坑；有用清单只存本机', href: '/howto/', routes: ['howto', 'howtoitem'] },
      { id: 'milestones', label: '里程碑墙', icon: 'star', desc: '个人里程碑：怎么走到这一步、想感谢谁；鼓掌清单只存在你的浏览器里', href: '/milestones/', routes: ['milestones', 'milestoneitem'] },
      { id: 'studybuddy', label: '学习搭子', icon: 'userPlus', desc: '找学习搭子：学什么、节奏和方式、碰面记录；想约清单只存在你的浏览器里', href: '/studybuddy/', routes: ['studybuddy', 'studybuddyitem'] },
      { id: 'playlists', label: '歌单分享', icon: 'music', desc: '分享歌单：主题、场景、曲目和感觉；收藏清单只存在你的浏览器里', href: '/playlists/', routes: ['playlists', 'playlistsitem'] },
      { id: 'trips', label: '旅行小账', icon: 'briefcase', desc: '旅行小账：目的地、住处、每天的花费和避坑提示；收藏清单只存在你的浏览器里', href: '/trips/', routes: ['trips', 'tripsitem'] },
      { id: 'fitness', label: '运动记录', icon: 'arrowUp', desc: '运动记录：目标、地点、每次的动作、量和感受；收藏清单只存在你的浏览器里', href: '/fitness/', routes: ['fitness', 'fitnessitem'] },
      { id: 'pets', label: '养宠小记', icon: 'heart', desc: '养宠小记：名字、住处、每天的事件、照料和感受；收藏清单只存在你的浏览器里', href: '/pets/', routes: ['pets', 'petsitem'] },
      { id: 'poems', label: '诗歌角', icon: 'lantern', desc: '诗歌角：主题、来处、按节的诗句、意象和感受；收藏清单只存在你的浏览器里', href: '/poems/', routes: ['poems', 'poemsitem'] },
      { id: 'volunteer', label: '志愿与公益', icon: 'tree', desc: '志愿与公益：事由、地点、按班次的任务、技能和感受；收藏清单只存在你的浏览器里', href: '/volunteer/', routes: ['volunteer', 'volunteeritem'] },
      { id: 'careers', label: '实习求职经验', icon: 'file', desc: '实习求职经验：岗位、行业、按环节的经过、收获和感受；收藏清单只存在你的浏览器里', href: '/careers/', routes: ['careers', 'careersitem'] },
      { id: 'pickup', label: '线下约局', icon: 'refresh', desc: '随手组的小局：玩什么、频率、席位和每场安排；收藏只在本机', href: '/pickup/', routes: ['pickup', 'pickupitem'] },
      { id: 'critique', topic: 'photo', label: '作品点评', icon: 'critique', desc: '按构图、光线、色彩、叙事四个维度的结构化点评', href: '/critique/', routes: ['critique', 'critiquework'] },
      { id: 'events', topic: 'photo', label: '摄影活动', icon: 'flag', desc: '每日一图、每周主题与投稿投票', href: '/events/', routes: ['events', 'event'] },
      { id: 'challenges', topic: 'photo', label: '52 周挑战', icon: 'target', desc: '每周一个拍摄主题，按 ISO 周排好，完成进度只存在本机', href: '/challenges/', routes: ['challenges', 'challenge'] },
      { id: 'calls', topic: 'photo', label: '投稿与展览征集', icon: 'megaphone', desc: '比赛、展览和投稿的截止时间与要求，可导出到日历（示例均为虚构）', href: '/calls/', routes: ['calls', 'call'] },
      { id: 'guestbook', label: '留言与便签', icon: 'note', desc: '给站长留言，贴一张访客便签', href: '/guestbook/', routes: ['guestbook'] },
      { id: 'compose', label: '发布作品', icon: 'edit', desc: '分享照片、影集、短动态或长文', href: '/compose/', routes: ['compose'], audience: M, index: false },
    ],
  },
  {
    id: 'tools',
    label: '工具',
    title: '工具',
    icon: 'tool',
    href: '/tools/',
    desc: '命令面板、音乐、阅读设置和分享工具',
    isNew: true,
    entries: [
      { id: 'tools', label: '工具箱', icon: 'tool', desc: '全站的小工具', href: '/tools/', routes: ['tools'], listed: false },
      { id: 'exposure', topic: 'photo', label: '曝光计算器', icon: 'exposure', desc: 'EV 值与光圈 / 快门 / ISO 等效组合，含 ND 减光', href: '/tools/exposure/', routes: ['exposure'] },
      { id: 'dof', topic: 'photo', label: '景深计算器', icon: 'depth', desc: '近点、远点与超焦距，含手机传感器', href: '/tools/dof/', routes: ['dof'] },
      { id: 'goldenhour', topic: 'photo', label: '黄金 / 蓝调时刻', icon: 'sun', desc: '按日期和城市离线计算日出日落与最佳拍摄时段', href: '/tools/golden-hour/', routes: ['goldenhour'] },
      { id: 'exifviewer', topic: 'photo', label: 'EXIF 查看器', icon: 'inspect', desc: '在本机读取照片参数，不上传；可下载去除元数据的副本', href: '/tools/exif/', routes: ['exifviewer'] },
      { id: 'checklists', topic: 'photo', label: '拍摄清单', icon: 'clipboard', desc: '出门拍摄前对一遍：器材、设置和现场流程，勾选只存在本机', href: '/checklists/', routes: ['checklists', 'checklist'] },
      { id: 'film', topic: 'photo', label: '胶片记录', icon: 'film', desc: '每卷胶片的片种、推拉与冲洗，附显影时间和互易律补偿估算', href: '/film/', routes: ['film', 'filmroll'] },
      { id: 'palette', label: '命令面板', icon: 'search', desc: '⌘K / Ctrl K 一处搜索页面与操作', action: 'palette', routes: [] },
      { id: 'music', label: '音乐播放器', icon: 'music', desc: 'CC 授权的完整曲目，不会自动播放', action: 'music', routes: [] },
      { id: 'reading', label: '阅读设置与朗读', icon: 'settings', desc: '字号、行距、宽度，以及朗读全文', action: 'reading', routes: [] },
      { id: 'readinglist', label: '稍后读', icon: 'bookmark', desc: '在文章页加入的待读清单，带阅读进度，可导出 Markdown', href: '/reading-list/', routes: ['readinglist'], index: false },
      { id: 'share', label: '分享海报', icon: 'send', desc: '文章二维码海报与引用卡片', action: 'share', routes: [] },
      { id: 'theme', label: '深色模式', icon: 'moon', desc: '在深色与浅色之间切换', action: 'theme', routes: [] },
      { id: 'random', label: '随便看一篇', icon: 'shuffle', desc: '随机打开一篇文章', action: 'random', routes: [] },
    ],
  },
  {
    id: 'about',
    label: '关于',
    title: '关于',
    icon: 'user',
    href: '/about/',
    desc: '关于我、此刻、时间线、友链、使用指南与隐私',
    entries: [
      { id: 'about', label: '关于我', icon: 'user', desc: '我是谁，在做什么', href: '/about/', routes: ['about'] },
      { id: 'now', label: '此刻', icon: 'clock', desc: '最近在做、在读、在想的事', href: '/now/', routes: ['now'] },
      { id: 'timeline', label: '时间线', icon: 'history', desc: '这些年的重要节点', href: '/timeline/', routes: ['timeline'] },
      { id: 'links', label: '友链', icon: 'link', desc: '朋友们的站点', href: '/links/', routes: ['links'] },
      { id: 'mailbox', label: '信箱', icon: 'mail', desc: '给我发文件或说一句话', href: '/mailbox/', routes: ['mailbox'] },
      { id: 'guide', label: '使用指南', icon: 'signpost', desc: '怎么阅读、订阅、加入、发布，AI 与隐私、无障碍', href: '/guide/', routes: ['guide'] },
      { id: 'privacy', label: '隐私说明', icon: 'eyeOff', desc: '本站收集什么、不收集什么', href: '/privacy/', routes: ['privacy'] },
      { id: 'sections', label: '全部栏目', icon: 'grid', desc: '一页看全站所有栏目与功能', href: '/sections/', routes: ['sections'] },
    ],
  },
  {
    id: 'account',
    label: '账号',
    title: '账号与安全',
    icon: 'shield',
    href: '/account/',
    desc: '登录、通知、私信、我的数据与隐私安全',
    isNew: true,
    entries: [
      { id: 'account', label: '账号首页', icon: 'shield', desc: '账号相关的全部功能', href: '/account/', routes: ['account'], listed: false },
      { id: 'join', label: '登录与徽章', icon: 'verified', desc: '邮箱或 Passkey 登录，好朋友徽章', href: '/join/', routes: ['join'] },
      { id: 'me', label: '我的', icon: 'user', desc: '个人资料、收藏、隐私与通知设置', href: '/me/', routes: ['me'], audience: M, index: false },
      { id: 'notifications', label: '通知', icon: 'bell', desc: '关注、回复、提及与回应', href: '/notifications/', routes: ['notifications'], audience: M, index: false },
      { id: 'messages', label: '私信', icon: 'message', desc: '和互相关注的好朋友一对一聊天', href: '/messages/', routes: ['messages', 'conversation'], audience: M, index: false },
      { id: 'msgrequests', label: '消息请求', icon: 'userPlus', desc: '还没互相关注的人发来的消息', href: '/messages/requests/', routes: ['msgrequests'], audience: M, index: false },
      { id: 'msgsettings', label: '私信设置', icon: 'settings', desc: '谁能私信我、已读回执与在线状态', href: '/messages/settings/', routes: ['msgsettings'], audience: M, index: false },
      { id: 'mystats', label: '我的数据', icon: 'chart', desc: '只有你能看到的浏览与互动汇总', href: '/me/stats/', routes: ['mystats'], audience: M, index: false },
      { id: 'security', label: '隐私与安全', icon: 'lock', desc: '设备、Passkey、数据导出与注销', href: '/me/security/', routes: ['security'], audience: M },
      { id: 'admin', label: '站长后台', icon: 'dashboard', desc: '文章、栏目、审核与运行状态', href: '/admin/', routes: [], audience: 'admin' },
    ],
  },
];

// ---------------------------------------------------------------- 查询
const OWNER = new Map<RouteName, { section: SiteSection; entry: SiteEntry }>();
for (const section of SITE_SECTIONS) for (const entry of section.entries) for (const r of entry.routes) if (!OWNER.has(r)) OWNER.set(r, { section, entry });

/** 路由所属栏目（404 没有） */
export function sectionOf(route: RouteName): SiteSection | undefined {
  return OWNER.get(route)?.section;
}
/** 路由所属栏目在导航里的序号（没有则 -1） */
export function sectionIndex(route: RouteName): number {
  const s = sectionOf(route);
  return s ? SITE_SECTIONS.indexOf(s) : -1;
}
/** 栏目里负责某个路由的条目 */
export function findEntry(sectionId: string, route: RouteName): SiteEntry | undefined {
  return SITE_SECTIONS.find((s) => s.id === sectionId)?.entries.find((x) => x.routes.includes(route));
}
export function entryVisible(entry: SiteEntry, aud: Audience): boolean {
  switch (entry.audience ?? 'all') {
    case 'guest':
      return !aud.member;
    case 'member':
      return aud.member;
    case 'admin':
      return aud.admin;
    default:
      return true;
  }
}
/** 出现在菜单 / 落地页里的条目 */
export const listedEntries = (s: SiteSection): SiteEntry[] => s.entries.filter((x) => x.listed !== false && !entryHidden(x, s));

export interface PaletteEntry {
  id: string;
  title: string;
  sub: string;
  icon: string;
  href?: string;
  action?: ActionName;
  keywords: string;
}
/** ⌘K 的页面 / 工具项：栏目入口 + 当前身份能看到的条目 */
export function paletteEntries(aud: Audience, kw: Record<string, string> = {}): PaletteEntry[] {
  const out: PaletteEntry[] = [];
  for (const s of shownSections()) {
    out.push({ id: `section:${s.id}`, title: s.title, sub: `栏目 · ${s.desc}`, icon: s.icon, href: s.href, keywords: `${s.label} ${s.href.replace(/\//g, ' ')}` });
    for (const en of listedEntries(s)) {
      if (!entryVisible(en, aud)) continue;
      out.push({ id: en.id, title: en.label, sub: `${s.label} › ${en.desc}`, icon: en.icon, href: en.href, action: en.action, keywords: `${kw[en.id] ?? ''} ${(en.href ?? '').replace(/[/%?=]/g, ' ')}` });
    }
  }
  return out;
}

/**
 * 预渲染与 sitemap：render = 需要输出静态外壳的固定路由（不含首页分页和详情页），index = 其中进 sitemap 的。
 * 固定路由 = 条目 href 能直接解析到的路由。
 */
export function sitemapRoutes(): { render: RouteName[]; index: RouteName[] } {
  const render: RouteName[] = [];
  const index: RouteName[] = [];
  for (const s of SITE_SECTIONS)
    for (const en of s.entries) {
      for (const r of en.routes) {
        if (r === 'home' || DETAIL.has(r) || render.includes(r)) continue;
        render.push(r);
        if (en.index !== false && !NOINDEX.has(r) && !entryHidden(en, s)) index.push(r);
      }
    }
  return { render, index };
}
/** 不该被搜索引擎收录的路由（个人页面 / 站长预览）：预渲染时输出 robots noindex */
export function noindexRoute(route: RouteName): boolean {
  if (NOINDEX.has(route)) return true;
  return SITE_SECTIONS.some((s) => s.entries.some((en) => en.index === false && en.routes.includes(route)));
}
/** 详情页（带参数的路由）：由各自的数据驱动预渲染 */
const DETAIL = new Set<RouteName>(['post', 'tag', 'category', 'album', 'user', 'work', 'topic', 'event', 'collection', 'project', 'feature', 'conversation', 'seriesdetail', 'month', 'shelfyear', 'group', 'issue', 'av', 'hall', 'term', 'retouchcase', 'checklist', 'calendarmonth', 'course', 'critiquework', 'walk', 'colorstudy', 'interview', 'challenge', 'filmroll', 'compositionstudy', 'call', 'behindwork', 'portfolioset', 'circle', 'question', 'poll', 'stream', 'relaystory', 'meetup', 'clubbook', 'thread', 'memberprofile', 'weeklyissue', 'bookmark', 'treenote', 'swapitem', 'lifepost', 'guideline', 'habit', 'wikientry', 'localboard', 'dailyprompt', 'reclist', 'capsuleletter', 'exploreroute', 'penletter', 'watchitem', 'squaditem', 'wishitem', 'studyroom', 'quizset', 'debateitem', 'welcomeitem', 'yearitem', 'bookdriftitem', 'shopnoteitem', 'retroitem', 'howtoitem', 'milestoneitem', 'studybuddyitem', 'playlistsitem', 'tripsitem', 'fitnessitem', 'petsitem', 'poemsitem', 'volunteeritem', 'careersitem', 'pickupitem', 'snippetitem', 'tilitem', 'usesitem', 'postmortemsitem', 'goodfirstitem', 'papersitem', 'notfound']);
/** 和条目同属一个 entry 但只属于个人的路由 */
const NOINDEX = new Set<RouteName>(['msgrequests', 'msgsettings']);
