#!/usr/bin/env node
/**
 * 构建期预渲染（SSR-safe 回退）：
 * - 从 BLOG_API_URL（例如 https://blog.example.com 或 http://127.0.0.1:8787）拉取数据；
 * - 为首页、关于、标签、每个标签、每篇已发布文章生成带内容的静态 HTML + JSON 快照；
 * - 文章按游标逐页拉取（没有篇数上限），每篇文章页、分页列表页（/page/2/ …）、sitemap、RSS 都包含全部文章。
 * - 严格模式（NODE_ENV=production、PRERENDER_STRICT=1 或 --strict；CI / Pages / 正式部署都开着）：
 *   API 不可达、任何页面失败、或预渲染的文章页数 ≠ API 的 total，都让构建失败（退出码 1）。
 * - 宽松模式（只给本地开发）：API 不可用时保留空壳并大声警告（浏览器端会在运行时拉取）。
 * - 生成 Cloudflare Pages 的 _headers（CSP 等）。
 * - 1.65：robots.txt 按站点设置里的 AI 爬虫策略生成（Content Signals + 训练 / 问答两组爬虫）；每篇文章、每个内容栏目条目
 *   旁边写一份 index.md（Markdown 副本，<link rel="alternate" type="text/markdown"> 指向它）；设置开着时写 /llms.txt。
 * - `--demo`：GitHub Pages 演示版。数据来自浏览器内 mock API 的种子数据（不访问任何服务器），
 *   页面链接带上子路径前缀（BLOG_BASE，默认 /TheBLOG/），并生成 404.html（SPA 回退）、admin/index.html、.nojekyll。
 */
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import { createHash } from 'node:crypto';
import { fetchAllPosts, isStrict, verifyCounts } from './prerender-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const dist = process.env.PRERENDER_DIST ? process.env.PRERENDER_DIST : join(root, 'dist');
const ssrOut = process.env.PRERENDER_SSR_OUT ? process.env.PRERENDER_SSR_OUT : join(root, '.ssr');
const DEMO = process.argv.includes('--demo');
const STRICT = isStrict(process.argv, process.env);
/** 测试 / E2E：演示数据后追加 n 篇夹具文章（正式演示站为 0） */
const FIXTURE_POSTS = Number(process.env.DEMO_FIXTURE_POSTS ?? 0) || 0;
const fail = (msg) => {
  console.error(`\n[prerender] ✖ 严格模式失败：${msg}\n`);
  if (existsSync(ssrOut)) rmSync(ssrOut, { recursive: true, force: true });
  throw new Error('Prerender failed: ' + msg);
};
const loud = (msg) => console.warn(`\n${'!'.repeat(72)}\n[prerender] ⚠ ${msg}\n[prerender] ⚠ 宽松模式（仅本地开发）：生成空壳 / 跳过失败页，构建不会失败。\n[prerender] ⚠ 正式构建请设置 PRERENDER_STRICT=1（或 NODE_ENV=production / --strict）。\n${'!'.repeat(72)}\n`);
console.log(`[prerender] 模式：${STRICT ? '严格（任何失败都会让构建失败）' : '宽松（本地开发）'}${DEMO ? '，演示版' : ''}${FIXTURE_POSTS ? `，夹具文章 ${FIXTURE_POSTS} 篇` : ''}`);
const BASE = DEMO ? (process.env.BLOG_BASE ?? '/TheBLOG/') : '/';
const API = (process.env.BLOG_API_URL ?? '').replace(/\/+$/, '');
const API_BASE = (process.env.VITE_API_BASE ?? '').replace(/\/+$/, '');

// 1) 把纯函数视图（以及演示模式的 mock API）编译成 Node 可用的模块
await build({
  root,
  logLevel: 'warn',
  configFile: false,
  build: {
    ssr: true,
    outDir: ssrOut,
    emptyOutDir: true,
    target: 'node22',
    rollupOptions: { input: { render: join(root, 'src/render.ts'), agent: join(root, 'src/agent-files.ts'), feeds: join(root, 'src/ssr-feeds.ts'), ...(DEMO ? { mock: join(root, 'src/demo/mock-api.ts') } : {}) } },
  },
});
const R = await import(pathToFileURL(join(ssrOut, 'render.js')).href);
/** 1.65：robots.txt / llms.txt / Markdown 副本 */
const A = await import(pathToFileURL(join(ssrOut, 'agent.js')).href);
/** 订阅源（RSS / Atom / JSON Feed）：单独的 SSR 入口，不经过 render.ts（免得 open-core 进浏览器首屏） */
const F = await import(pathToFileURL(join(ssrOut, 'feeds.js')).href);
R.setBasePath(BASE);
// 1.60：内容栏目视图按路由懒加载（浏览器里按需 import()）；预渲染一次全部加载，之后 renderRoute 同步渲染任何路由
await R.loadAllRouteViews();
const backend = DEMO ? new (await import(pathToFileURL(join(ssrOut, 'mock.js')).href)).DemoBackend({ base: BASE, fixturePosts: FIXTURE_POSTS }) : null;

async function get(path) {
  if (backend) {
    const res = await backend.handle('GET', path);
    if (res.status !== 200) throw new Error(`${path} → ${res.status}`);
    return res.body;
  }
  const res = await fetch(API + path, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json();
}

const template = readFileSync(join(dist, 'index.html'), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// JSON 放在 <script type="application/json"> 中：转义 < 防止 </script> 截断
const jsonForHtml = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// 站点的绝对地址（canonical / Open Graph / sitemap / RSS 需要）：演示版固定为 GitHub Pages，正式站点读 BLOG_SITE_URL
const SITE_URL = (DEMO ? (process.env.BLOG_SITE_URL ?? `https://harrisoncn.github.io${BASE}`) : (process.env.BLOG_SITE_URL ?? '')).replace(/\/?$/, '/');
const HAS_SITE_URL = SITE_URL !== '/';
/** 站内路径（已带部署前缀）→ 绝对地址 */
function absUrl(path) {
  if (!HAS_SITE_URL || !path) return '';
  if (/^https?:\/\//.test(path)) return path;
  const origin = new URL(SITE_URL).origin;
  return origin + (path.startsWith('/') ? path : `/${path}`);
}

/** 图片地址 → 绝对地址：R2 图片（/api/…）在 API 的 origin 上，其余站内路径在站点上。 */
function absImg(src) {
  if (!src) return '';
  if (/^https?:\/\//.test(src)) return src;
  if (src.startsWith('/api/') && API_BASE) return API_BASE + src;
  return absUrl(src);
}

/** 1.65：文章与内容栏目条目的 Markdown 副本（与 index.html 同目录的 index.md）；不是这两类页面时 null。 */
function markdownFor(route, ex) {
  const urlPath = R.url(R.routePath(route));
  const url = absUrl(urlPath) || undefined;
  const href = `${urlPath}index.md`;
  if (route.name === 'post' && ex.post) {
    const p = ex.post;
    const text = A.postMarkdown({ title: p.title, summary: p.summary, contentMd: p.contentMd ?? '', date: p.publishedAt ?? p.createdAt, category: p.category, tags: p.tags, url, cover: absImg(p.coverUrl) || undefined });
    return { section: null, title: p.title, summary: p.summary, href, text };
  }
  const section = A.sectionForRoute(route.name);
  if (!section) return null;
  const item = Object.values(ex).find((v) => v && typeof v === 'object' && !Array.isArray(v) && v.slug === route.slug);
  if (!item) return null;
  const text = A.itemMarkdown({ label: section.label, url, item, abs: (src) => absImg(src) || src });
  return { section, title: item.title ?? item.name ?? item.slug, summary: item.summary, href, text };
}
/** llms.txt 的链接（按文章 / 栏目收集） */
const llmsPosts = [];
const llmsSections = new Map();
/** 站点设置（robots.txt 的 AI 爬虫策略用） */
let siteSettings = null;

/** 每页的 SEO 头：canonical、Open Graph、Twitter 卡片；文章页加 article:* 与 JSON-LD（BlogPosting）。 */
/** L20：每个创作者 / 话题 / 项目的订阅源地址（演示版 = 构建时生成的静态文件；正式站 = Worker 动态源） */
const feedHref = (scope, fmt) => F.feedPath(scope, fmt, { apiBase: DEMO ? null : API_BASE, base: BASE });
const FEED_MIME = { rss: 'application/rss+xml', atom: 'application/atom+xml', json: 'application/feed+json' };
const FEED_NAME = { rss: 'RSS', atom: 'Atom', json: 'JSON Feed' };
function headMeta(p, data, share, mdHref) {
  const s = data.settings;
  const post = p.route.name === 'post' ? data.extra?.post : null;
  const urlPath = R.url(R.routePath(p.route));
  const canonical = absUrl(urlPath);
  const image = absUrl(post?.coverUrl || share?.image || s.heroImage || '');
  const title = post ? post.title : (share?.title ?? p.title);
  const desc = share?.description || p.description;
  const tags = [
    canonical && `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:site_name" content="${esc(s.siteTitle)}" />`,
    `<meta property="og:type" content="${post || share?.type === 'article' ? 'article' : share?.type === 'profile' ? 'profile' : 'website'}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    canonical && `<meta property="og:url" content="${esc(canonical)}" />`,
    image && `<meta property="og:image" content="${esc(image)}" />`,
    image && share?.imageAlt ? `<meta property="og:image:alt" content="${esc(share.imageAlt)}" />` : '',
    `<meta property="og:locale" content="zh_CN" />`,
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(desc)}" />`,
    image && `<meta name="twitter:image" content="${esc(image)}" />`,
  ];
  // L20 订阅源自动发现：创作者 / 话题 / 项目页带上各自的源
  const scope = p.route.name === 'user' ? { kind: 'user', ref: p.route.username } : p.route.name === 'topic' ? { kind: 'topic', ref: p.route.slug } : p.route.name === 'project' ? { kind: 'project', ref: p.route.slug } : null;
  if (scope && (!DEMO || feedScopes?.[`${scope.kind}s`]?.includes(scope.ref))) for (const f of ['rss', 'atom', 'json']) tags.push(`<link rel="alternate" type="${FEED_MIME[f]}" title="${esc(`${share?.title ?? scope.ref}（${FEED_NAME[f]}）`)}" href="${esc(feedHref(scope, f))}" />`);
  // 正式站：Webmention 端点（演示站在 GitHub Pages 上没有服务器，不声明端点）
  if (!DEMO && HAS_SITE_URL) tags.push(`<link rel="webmention" href="${esc(API_BASE ? `${API_BASE}/api/webmention` : absUrl('/api/webmention'))}" />`);
  // 1.65：Markdown 副本（llms.txt v2 的约定：同一页面的 text/markdown 版本）
  if (mdHref) tags.push(`<link rel="alternate" type="text/markdown" title="Markdown" href="${esc(mdHref)}" />`);
  // L24：个人页面与站长预览不进搜索引擎
  if (R.noindexRoute(p.route.name)) tags.push('<meta name="robots" content="noindex" />');
  if (post) {
    const pub = post.publishedAt ?? post.createdAt;
    tags.push(`<meta property="article:published_time" content="${esc(pub)}" />`, `<meta property="article:modified_time" content="${esc(post.updatedAt ?? pub)}" />`);
    if (post.category) tags.push(`<meta property="article:section" content="${esc(post.category)}" />`);
    for (const t of post.tags ?? []) tags.push(`<meta property="article:tag" content="${esc(t)}" />`);
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: p.description,
      datePublished: pub,
      dateModified: post.updatedAt ?? pub,
      author: { '@type': 'Person', name: data.profile?.name ?? s.siteTitle },
      ...(image ? { image } : {}),
      ...(canonical ? { mainEntityOfPage: canonical, url: canonical } : {}),
      keywords: (post.tags ?? []).join(', '),
      inLanguage: 'zh-CN',
    };
    tags.push(`<script type="application/ld+json">${jsonForHtml(ld)}</script>`);
  }
  tags.push(`<link rel="manifest" href="${BASE}manifest.webmanifest" />`, `<meta name="theme-color" content="#2563eb" media="(prefers-color-scheme: light)" />`, `<meta name="theme-color" content="#0b111c" media="(prefers-color-scheme: dark)" />`, `<link rel="apple-touch-icon" href="${BASE}icons/apple-touch-icon.png" />`);
  if (HAS_SITE_URL) tags.push(`<link rel="alternate" type="application/rss+xml" title="${esc(s.siteTitle)}" href="${BASE}rss.xml" />`, `<link rel="alternate" type="application/atom+xml" title="${esc(s.siteTitle)}（Atom）" href="${BASE}atom.xml" />`, `<link rel="alternate" type="application/feed+json" title="${esc(s.siteTitle)}（JSON Feed）" href="${BASE}feed.json" />`);
  return tags.filter(Boolean).join('\n    ');
}

function page(p, data, share, mdHref) {
  const s = data.settings;
  const html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(p.description)}" />`)
    .replace('data-site-theme="system"', `data-site-theme="${esc(s.theme)}"`)
    .replace('<!--blog:head-->', headMeta(p, data, share, mdHref))
    .replace('<!--blog:app-->', R.appHtml(data, p))
    // 演示版的数据以访客浏览器为准，不嵌入快照
    .replace('<!--blog:data-->', DEMO ? '' : `<script type="application/json" id="blog-data">${jsonForHtml(data)}</script>`);
  return html;
}

function write(rel, html) {
  const file = join(dist, rel, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

let ok = false;
let count = 0;
let postPages = 0;
let listPages = 0;
const failures = [];
const sitemap = [];
/** L23：栏目注册表给出的固定路由（render）和其中进 sitemap 的（index）；详情页里公开的照旧进 sitemap */
const SITEMAP = R.sitemapRoutes();
const INDEX = new Set(SITEMAP.index);
const DETAIL_INDEX = new Set(['tag', 'category', 'album', 'user', 'work', 'topic', 'event', 'collection', 'project', 'feature', 'seriesdetail', 'month', 'shelfyear', 'group', 'issue', 'av', 'hall', 'term', 'retouchcase', 'checklist', 'calendarmonth', 'course', 'critiquework', 'walk', 'colorstudy', 'interview', 'challenge', 'filmroll', 'compositionstudy', 'call', 'behindwork', 'portfolioset', 'circle', 'question', 'poll', 'stream', 'relaystory', 'meetup', 'clubbook', 'thread', 'memberprofile', 'weeklyissue', 'bookmark', 'treenote', 'swapitem', 'lifepost', 'guideline', 'habit', 'wikientry', 'localboard', 'dailyprompt', 'reclist', 'capsuleletter', 'exploreroute', 'penletter', 'watchitem', 'squaditem', 'wishitem', 'studyroom', 'quizset', 'debateitem', 'welcomeitem', 'yearitem', 'bookdriftitem', 'shopnoteitem', 'retroitem', 'howtoitem', 'milestoneitem', 'studybuddyitem', 'playlistsitem', 'tripsitem', 'fitnessitem', 'petsitem', 'poemsitem', 'volunteeritem', 'careersitem', 'pickupitem', 'snippetitem', 'tilitem', 'usesitem', 'postmortemsitem', 'goodfirstitem', 'papersitem']);
const shell = template.replace('<!--blog:app-->', '').replace('<!--blog:data-->', '');
const soft = (p, fallback) => get(p).catch(() => fallback);
/** L20：演示版有静态订阅源的对象（公开主页 / 话题 / 公开项目） */
let feedScopes = null;
if (API || DEMO) {
  try {
    const [settings, profile, list, tags, cats] = await Promise.all([get('/api/settings'), get('/api/profile'), fetchAllPosts(get), get('/api/tags'), soft('/api/categories', { categories: [] })]);
    siteSettings = settings;
    console.log(`[prerender] 文章：${list.posts.length} 篇（${list.pages} 页游标分页，total=${list.total}）`);
    const site = { settings, profile, posts: list.posts, total: list.total, tags: tags.tags, categories: cats.categories, festivals: (await soft('/api/festivals', { festivals: [] })).festivals };
    const extra = {
      gallery: (await soft('/api/content/gallery', { items: [] })).items,
      friends: (await soft('/api/content/friends', { items: [] })).items,
      favorites: (await soft('/api/content/favorites', { items: [] })).items,
      projects: (await soft('/api/projects', { items: [] })).items,
      guestbook: (await soft('/api/guestbook', { entries: [] })).entries,
      notes: (await soft('/api/notes', { notes: [] })).notes,
      members: (await soft('/api/members', { members: [] })).members,
    };
    for (const k of ['now', 'works', 'gear', 'shelf', 'timeline', 'changelog', 'repos']) extra[k] = (await soft(`/api/content/${k}`, { items: [] })).items;
    // L27：书摘（已发布文章里的 :::quote 块；旧 Worker 没有该接口时为空）
    extra.quotes = (await soft('/api/quotes', { quotes: [] })).quotes ?? [];
    // L33：视觉杂志（已发布期刊摘要；旧 Worker 没有该接口时为空）
    extra.issues = (await soft('/api/magazine', { issues: [] })).issues ?? [];
    // L34：视频与声音（已发布作品摘要；旧 Worker 没有该接口时为空）
    extra.avWorks = (await soft('/api/av', { works: [] })).works ?? [];
    // L35：沉浸式展厅（已发布展厅摘要；旧 Worker 没有该接口时为空）
    extra.halls = (await soft('/api/halls', { halls: [] })).halls ?? [];
    // L36：摄影术语表
    extra.terms = (await soft('/api/glossary', { terms: [] })).terms ?? [];
    // L37：修图前后对比
    extra.retouchCases = (await soft('/api/retouch', { cases: [] })).cases ?? [];
    // L38：拍摄清单
    extra.checklists = (await soft('/api/checklists', { checklists: [] })).checklists ?? [];
    // L39：照片日历
    extra.calMonths = (await soft('/api/calendar', { months: [] })).months ?? [];
    // L40：课程笔记
    extra.courses = (await soft('/api/courses', { courses: [] })).courses ?? [];
    // L41：作品点评
    extra.critiqueWorks = (await soft('/api/critique', { works: [] })).works ?? [];
    // L42：扫街路线
    extra.walks = (await soft('/api/walks', { walks: [] })).walks ?? [];
    // L43：色彩研究
    extra.colorStudies = (await soft('/api/colors', { studies: [] })).studies ?? [];
    // L44：摄影人访谈
    extra.interviews = (await soft('/api/interviews', { interviews: [] })).interviews ?? [];
    // L45：52 周挑战
    extra.challenges = (await soft('/api/challenges', { challenges: [] })).challenges ?? [];
    // L46：胶片记录
    extra.film = (await soft('/api/film', { film: [] })).film ?? [];
    // L47：构图辅助线
    extra.composition = (await soft('/api/composition', { composition: [] })).composition ?? [];
    // L48：投稿与展览征集
    extra.calls = (await soft('/api/calls', { calls: [] })).calls ?? [];
    // L49：作品幕后
    extra.behind = (await soft('/api/behind', { behind: [] })).behind ?? [];
    // L50：毕业作品集
    extra.portfolio = (await soft('/api/portfolio', { portfolio: [] })).portfolio ?? [];
    // L51：兴趣圈子
    extra.circles = (await soft('/api/circles', { circles: [] })).circles ?? [];
    // L52：问答区
    extra.qa = (await soft('/api/qa', { questions: [] })).questions ?? [];
    // L53：投票与小测验
    extra.polls = (await soft('/api/polls', { polls: [] })).polls ?? [];
    // L54：关注与动态流
    extra.activity = (await soft('/api/activity', { streams: [] })).streams ?? [];
    // L55：接龙写作
    extra.relay = (await soft('/api/relay', { stories: [] })).stories ?? [];
    // L56：活动与聚会
    extra.meetups = (await soft('/api/meetups', { meetups: [] })).meetups ?? [];
    // L57：读书会
    extra.bookclub = (await soft('/api/book-club', { books: [] })).books ?? [];
    // L58：话题广场
    extra.threads = (await soft('/api/threads', { threads: [] })).threads ?? [];
    // L67：个人主页 2.0（成员主页与成就）
    extra.profiles = (await soft('/api/profiles', { profiles: [] })).profiles ?? [];
    // L68：社区周刊
    extra.weekly = (await soft('/api/weekly', { issues: [] })).issues ?? [];
    // L69：链接分享
    extra.bookmarks = (await soft('/api/bookmarks', { links: [] })).links ?? [];
    // L70：树洞
    extra.treehole = (await soft('/api/treehole', { notes: [] })).notes ?? [];
    // L71：互助交换
    extra.swap = (await soft('/api/swap', { posts: [] })).posts ?? [];
    // L72：生活专栏
    extra.life = (await soft('/api/life', { posts: [] })).posts ?? [];
    // L73：社区守则与治理
    extra.guidelines = (await soft('/api/guidelines', { guidelines: [] })).guidelines ?? [];
    // L74：习惯打卡
    extra.habits = (await soft('/api/habits', { habits: [] })).habits ?? [];
    // L75：社区维基
    extra.wiki = (await soft('/api/wiki', { entries: [] })).entries ?? [];
    // L76：同城与校园
    extra.local = (await soft('/api/local', { boards: [] })).boards ?? [];
    // L77：每日一问
    extra.prompts = (await soft('/api/prompts', { prompts: [] })).prompts ?? [];
    // L78：推荐清单
    extra.lists = (await soft('/api/lists', { lists: [] })).lists ?? [];
    // L79：时间胶囊
    extra.capsules = (await soft('/api/capsule', { capsules: [] })).capsules ?? [];
    // L80：社区导航
    extra.explore = (await soft('/api/explore', { routes: [] })).routes ?? [];
    // L82：笔友信
    extra.penpals = (await soft('/api/penpals', { letters: [] })).letters ?? [];
    // L83：观影追剧记录
    extra.watchlog = (await soft('/api/watchlog', { titles: [] })).titles ?? [];
    // L84：游戏组队
    extra.squads = (await soft('/api/squads', { squads: [] })).squads ?? [];
    // L85：心愿墙
    extra.wishes = (await soft('/api/wishes', { wishes: [] })).wishes ?? [];
    // L86：线上自习室
    extra.study = (await soft('/api/study', { rooms: [] })).rooms ?? [];
    // L87：趣味测验
    extra.quiz = (await soft('/api/quiz', { quizzes: [] })).quizzes ?? [];
    // L88：正反方辩论
    extra.debates = (await soft('/api/debates', { debates: [] })).debates ?? [];
    // L89：新人引导
    extra.welcome = (await soft('/api/guides', { guides: [] })).guides ?? [];
    // L90：年度回顾
    extra.year = (await soft('/api/years', { years: [] })).years ?? [];
    // L96：图书漂流
    extra.bookdrift = (await soft('/api/bookdrifts', { drifts: [] })).drifts ?? [];
    // L97：探店笔记
    extra.shopnotes = (await soft('/api/shopnotes', { places: [] })).places ?? [];
    // L98：每周复盘
    extra.retro = (await soft('/api/retro', { notebooks: [] })).notebooks ?? [];
    // L99：经验帖
    extra.howto = (await soft('/api/howto', { posts: [] })).posts ?? [];
    // L100：里程碑墙
    extra.milestones = (await soft('/api/milestones', { marks: [] })).marks ?? [];
    // L101：学习搭子
    extra.studybuddy = (await soft('/api/studybuddy', { pacts: [] })).pacts ?? [];
    // L102：歌单分享
    extra.playlists = (await soft('/api/playlists', { mixes: [] })).mixes ?? [];
    // L103：旅行小账
    extra.trips = (await soft('/api/trips', { journeys: [] })).journeys ?? [];
    // L104：运动记录
    extra.fitness = (await soft('/api/fitness', { workouts: [] })).workouts ?? [];
    // L105：养宠小记
    extra.pets = (await soft('/api/pets', { pals: [] })).pals ?? [];
    // L106：诗歌角
    extra.poems = (await soft('/api/poems', { verses: [] })).verses ?? [];
    // L107：志愿与公益
    extra.volunteer = (await soft('/api/volunteer', { gigs: [] })).gigs ?? [];
    // L108：实习求职经验
    extra.careers = (await soft('/api/careers', { tales: [] })).tales ?? [];
    // L109：线下约局
    extra.pickup = (await soft('/api/pickup', { games: [] })).games ?? [];
    // L114：代码片段
    extra.snippets = (await soft('/api/snippets', { snips: [] })).snips ?? [];
    // L115：今日所学
    extra.til = (await soft('/api/til', { tils: [] })).tils ?? [];
    // L116：我的开发环境
    extra.uses = (await soft('/api/uses', { setups: [] })).setups ?? [];
    // L117：事故复盘
    extra.postmortems = (await soft('/api/postmortems', { setups: [] })).setups ?? [];
    // L118：开源新手任务板
    extra.goodfirst = (await soft('/api/good-first', { setups: [] })).setups ?? [];
    // L119：论文共读
    extra.papers = (await soft('/api/papers', { setups: [] })).setups ?? [];
    // @content:pre-extra — L36+ 内容栏目挂载点（scaffold）
    // 每个页面只嵌入它需要的额外数据；单页失败：严格模式记下来最后让构建失败，宽松模式跳过
    const emit = async (route, loadX, loadShare) => {
      const label = R.routePath(route);
      try {
        const x = loadX ? await loadX() : {};
        const share = loadShare ? await loadShare().catch(() => null) : null;
        const want = R.needs(route);
        const ex = Object.fromEntries(Object.entries({ ...extra, ...x }).filter(([k]) => want.includes(k)));
        const p = R.renderRoute(route, site, ex);
        const rel = decodeURIComponent(label).replace(/^\/|\/$/g, '');
        const md = markdownFor(route, ex);
        write(rel, page(p, { ...site, extra: ex }, share, md?.href));
        if (md) {
          writeFileSync(join(dist, rel, 'index.md'), md.text);
          const link = { title: md.title, url: absUrl(md.href) || md.href, summary: md.summary };
          if (!md.section) llmsPosts.push(link);
          else {
            const g = llmsSections.get(md.section.key) ?? { label: md.section.label, url: absUrl(R.url(md.section.path)) || R.url(md.section.path), items: [] };
            g.items.push(link);
            llmsSections.set(md.section.key, g);
          }
        }
        count++;
        if (route.name === 'post') postPages++;
        if (route.name === 'home') listPages++;
        if (route.name === 'home' || route.name === 'post' || INDEX.has(route.name) || DETAIL_INDEX.has(route.name)) sitemap.push({ loc: R.url(label), lastmod: route.name === 'post' ? (ex.post?.updatedAt ?? ex.post?.publishedAt ?? null) : null, prio: route.name === 'home' && route.page === 1 ? '1.0' : route.name === 'post' ? '0.8' : '0.5' });
      } catch (e) {
        failures.push(`${label}：${e.message}`);
        if (!STRICT) console.warn(`[prerender] ⚠ 跳过失败页 ${label}：${e.message}`);
      }
    };
    const per = Math.max(1, settings.postsPerPage);
    const pages = Math.max(1, Math.ceil(list.total / per));
    for (let n = 1; n <= pages; n++) await emit({ name: 'home', page: n });
    // L23：固定路由与 sitemap 都来自栏目注册表（site-map.ts）：新增栏目 / 条目自动预渲染
    for (const name of SITEMAP.render) await emit({ name });
    // 订阅源：RSS 2.0 + JSON Feed（全部文章；需要站点的绝对地址：演示版固定为 GitHub Pages，正式站点读 BLOG_SITE_URL）
    const siteUrl = HAS_SITE_URL ? SITE_URL : '';
    if (siteUrl) {
      const feed = { title: settings.siteTitle, description: settings.siteDescription, siteUrl, posts: list.posts };
      writeFileSync(join(dist, 'rss.xml'), R.rssXml(feed));
      writeFileSync(join(dist, 'feed.json'), R.jsonFeed(feed));
      // L20：Atom 1.0（全部文章，带作者与更新时间）
      const owner = { name: profile.name || settings.siteTitle, url: siteUrl };
      writeFileSync(
        join(dist, 'atom.xml'),
        F.atomFeed(
          { title: settings.siteTitle, description: settings.siteDescription, homeUrl: siteUrl, author: owner },
          list.posts.map((p) => ({ id: `${siteUrl}posts/${p.slug}/`, url: `${siteUrl}posts/${p.slug}/`, title: p.title, summary: p.summary, published: p.publishedAt ?? p.updatedAt, updated: p.updatedAt, author: owner, tags: [p.category, ...p.tags].filter(Boolean) })),
          `${siteUrl}atom.xml`,
          list.posts[0]?.updatedAt,
        ),
      );
      // L20：演示版没有服务器 → 每个公开主页 / 话题 / 公开项目的订阅源在构建时写成静态文件（正式站由 Worker /api/feeds/… 动态生成）
      if (DEMO && backend?.openFeeds) {
        const open = backend.openFeeds();
        feedScopes = open.feedScopes();
        let n = 0;
        for (const [kind, refs] of [['user', feedScopes.users], ['topic', feedScopes.topics], ['project', feedScopes.projects]]) {
          for (const ref of refs) {
            for (const fmt of ['rss', 'atom', 'json']) {
              const rel = `feeds/${kind}/${ref}/${F.FEED_FILE[fmt]}`;
              try {
                const body = open.feed(kind, ref, fmt, `${siteUrl}${rel}`, siteUrl);
                mkdirSync(join(dist, 'feeds', kind, ref), { recursive: true });
                writeFileSync(join(dist, rel), body);
                n++;
              } catch (e) {
                failures.push(`${rel}：${e.message}`);
              }
            }
          }
        }
        console.log(`[prerender] 演示版静态订阅源：${n} 个文件（主页 ${feedScopes.users.length}、话题 ${feedScopes.topics.length}、项目 ${feedScopes.projects.length}）`);
      }
    } else {
      console.warn('[prerender] 未设置 BLOG_SITE_URL（站点的绝对地址），跳过 rss.xml / feed.json。');
    }
    // Pages 按解码后的路径查找文件；含路径分隔符或以 . 开头的标签 / 分类不生成静态页（浏览器端回退渲染）
    for (const t of site.tags) if (!/[\/\\]|^\./.test(t.tag)) await emit({ name: 'tag', tag: t.tag });
    for (const c of site.categories) if (!/[\/\\]|^\./.test(c.category)) await emit({ name: 'category', category: c.category });
    for (const a of extra.gallery) await emit({ name: 'album', slug: a.slug });
    // L25：每个系列详情页 + 每个有内容的月份（月度合集）
    const seriesList = R.buildSeries(site.posts);
    for (const s of seriesList) await emit({ name: 'seriesdetail', series: s.name }, null, async () => ({ title: `${s.name} · 系列连载`, description: s.intro || `系列「${s.name}」共 ${s.parts.length} 篇`, image: s.cover || '', type: 'website' }));
    const months = R.monthlyGroups(site.posts, extra.works ?? []);
    for (const g of months) await emit({ name: 'month', ym: g.ym });
    console.log(`[prerender] L25：系列详情 ${seriesList.length} 页，月度合集 ${months.length} 个月`);
    // L27：每个有标记时间的年份一页「年度书影音」
    const shelfYears = R.shelfYears(extra.shelf ?? []);
    for (const y of shelfYears) await emit({ name: 'shelfyear', year: y });
    console.log(`[prerender] L27：书摘 ${extra.quotes.length} 段，年度书影音 ${shelfYears.length} 年`);
    // L28：小组详情的静态外壳（内容在浏览器端按身份加载）；旧 Worker 没有该接口时跳过
    const groupList = (await soft('/api/social/groups', { groups: [] })).groups ?? [];
    for (const g of groupList) if (/^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$/.test(g.slug)) await emit({ name: 'group', slug: g.slug }, null, async () => ({ title: `${g.name} · 小组`, description: g.intro || `小组「${g.name}」`, image: '', type: 'website' }));
    console.log(`[prerender] L28：小组 ${groupList.length} 个`);
    // L33：每一期杂志
    let issueCount = 0;
    for (const s of extra.issues) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/magazine/${s.slug}`, null);
      if (!d?.issue) continue;
      const older = extra.issues.filter((x) => x.no < s.no).sort((a, b) => b.no - a.no)[0] ?? null;
      const newer = extra.issues.filter((x) => x.no > s.no).sort((a, b) => a.no - b.no)[0] ?? null;
      const pick = (v) => (v ? { slug: v.slug, no: v.no, title: v.title } : null);
      await emit({ name: 'issue', slug: s.slug }, async () => ({ issue: d.issue, issueNav: { prev: pick(older), next: pick(newer) } }), async () => ({ title: `${s.title} · 视觉杂志`, description: d.issue.editorNote || s.title, image: s.cover?.src || '', type: 'article' }));
      issueCount++;
    }
    console.log(`[prerender] L33：视觉杂志 ${issueCount} 期`);
    // L34：每一个视频 / 声音作品（播放器、章节、完整文字稿都在静态 HTML 里）
    let avCount = 0;
    for (const s of extra.avWorks) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/av/${s.slug}`, null);
      if (!d?.work) continue;
      await emit({ name: 'av', slug: s.slug }, async () => ({ avWork: d.work }), async () => ({ title: `${s.title} · 视频与声音`, description: s.summary || s.title, image: s.poster?.src || '', type: 'article' }));
      avCount++;
    }
    console.log(`[prerender] L34：视频与声音 ${avCount} 个`);
    // L35：每一间展厅（平面展品列表都在静态 HTML 里；3D 由浏览器端按需增强）
    let hallCount = 0;
    for (const s of extra.halls) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/halls/${s.slug}`, null);
      if (!d?.hall) continue;
      await emit({ name: 'hall', slug: s.slug }, async () => ({ hall: d.hall }), async () => ({ title: `${s.title} · 沉浸式展厅`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      hallCount++;
    }
    console.log(`[prerender] L35：沉浸式展厅 ${hallCount} 间`);
    // L36：摄影术语表（详情页全文都在静态 HTML 里）
    let n36 = 0;
    for (const s of extra.terms) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/glossary/${s.slug}`, null);
      if (!d?.term) continue;
      await emit({ name: 'term', slug: s.slug }, async () => ({ term: d.term }), async () => ({ title: `${s.title} · 摄影术语表`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n36++;
    }
    console.log(`[prerender] L36：摄影术语表 ${n36} 条`);
    // L37：修图前后对比（详情页全文都在静态 HTML 里）
    let n37 = 0;
    for (const s of extra.retouchCases) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/retouch/${s.slug}`, null);
      if (!d?.case) continue;
      await emit({ name: 'retouchcase', slug: s.slug }, async () => ({ retouchCase: d.case }), async () => ({ title: `${s.title} · 修图前后对比`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n37++;
    }
    console.log(`[prerender] L37：修图前后对比 ${n37} 条`);
    // L38：拍摄清单（详情页全文都在静态 HTML 里）
    let n38 = 0;
    for (const s of extra.checklists) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/checklists/${s.slug}`, null);
      if (!d?.checklist) continue;
      await emit({ name: 'checklist', slug: s.slug }, async () => ({ checklist: d.checklist }), async () => ({ title: `${s.title} · 拍摄清单`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n38++;
    }
    console.log(`[prerender] L38：拍摄清单 ${n38} 条`);
    // L39：照片日历（详情页全文都在静态 HTML 里）
    let n39 = 0;
    for (const s of extra.calMonths) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/calendar/${s.slug}`, null);
      if (!d?.month) continue;
      await emit({ name: 'calendarmonth', slug: s.slug }, async () => ({ calMonth: d.month }), async () => ({ title: `${s.title} · 照片日历`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n39++;
    }
    console.log(`[prerender] L39：照片日历 ${n39} 条`);
    // L40：课程笔记（详情页全文都在静态 HTML 里）
    let n40 = 0;
    for (const s of extra.courses) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/courses/${s.slug}`, null);
      if (!d?.course) continue;
      await emit({ name: 'course', slug: s.slug }, async () => ({ course: d.course }), async () => ({ title: `${s.title} · 课程笔记`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n40++;
    }
    console.log(`[prerender] L40：课程笔记 ${n40} 条`);
    // L41：作品点评（详情页全文都在静态 HTML 里）
    let n41 = 0;
    for (const s of extra.critiqueWorks) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/critique/${s.slug}`, null);
      if (!d?.work) continue;
      await emit({ name: 'critiquework', slug: s.slug }, async () => ({ critiqueWork: d.work }), async () => ({ title: `${s.title} · 作品点评`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n41++;
    }
    console.log(`[prerender] L41：作品点评 ${n41} 条`);
    // L42：扫街路线（详情页全文都在静态 HTML 里）
    let n42 = 0;
    for (const s of extra.walks) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/walks/${s.slug}`, null);
      if (!d?.walk) continue;
      await emit({ name: 'walk', slug: s.slug }, async () => ({ walk: d.walk }), async () => ({ title: `${s.title} · 扫街路线`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n42++;
    }
    console.log(`[prerender] L42：扫街路线 ${n42} 条`);
    // L43：色彩研究（详情页全文都在静态 HTML 里）
    let n43 = 0;
    for (const s of extra.colorStudies) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/colors/${s.slug}`, null);
      if (!d?.study) continue;
      await emit({ name: 'colorstudy', slug: s.slug }, async () => ({ colorStudy: d.study }), async () => ({ title: `${s.title} · 色彩研究`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n43++;
    }
    console.log(`[prerender] L43：色彩研究 ${n43} 条`);
    // L44：摄影人访谈（详情页全文都在静态 HTML 里）
    let n44 = 0;
    for (const s of extra.interviews) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/interviews/${s.slug}`, null);
      if (!d?.interview) continue;
      await emit({ name: 'interview', slug: s.slug }, async () => ({ interview: d.interview }), async () => ({ title: `${s.title} · 摄影人访谈`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n44++;
    }
    console.log(`[prerender] L44：摄影人访谈 ${n44} 条`);
    // L45：52 周挑战（详情页全文都在静态 HTML 里）
    let n45 = 0;
    for (const s of extra.challenges) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/challenges/${s.slug}`, null);
      if (!d?.challenge) continue;
      await emit({ name: 'challenge', slug: s.slug }, async () => ({ challenge: d.challenge }), async () => ({ title: `${s.title} · 52 周挑战`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n45++;
    }
    console.log(`[prerender] L45：52 周挑战 ${n45} 条`);
    // L46：胶片记录（详情页全文都在静态 HTML 里）
    let n46 = 0;
    for (const s of extra.film) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/film/${s.slug}`, null);
      if (!d?.roll) continue;
      await emit({ name: 'filmroll', slug: s.slug }, async () => ({ filmroll: d.roll }), async () => ({ title: `${s.title} · 胶片记录`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n46++;
    }
    console.log(`[prerender] L46：胶片记录 ${n46} 条`);
    // L47：构图辅助线（详情页全文都在静态 HTML 里）
    let n47 = 0;
    for (const s of extra.composition) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/composition/${s.slug}`, null);
      if (!d?.study) continue;
      await emit({ name: 'compositionstudy', slug: s.slug }, async () => ({ compositionstudy: d.study }), async () => ({ title: `${s.title} · 构图辅助线`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n47++;
    }
    console.log(`[prerender] L47：构图辅助线 ${n47} 条`);
    // L48：投稿与展览征集（详情页全文都在静态 HTML 里）
    let n48 = 0;
    for (const s of extra.calls) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/calls/${s.slug}`, null);
      if (!d?.call) continue;
      await emit({ name: 'call', slug: s.slug }, async () => ({ call: d.call }), async () => ({ title: `${s.title} · 投稿与展览征集`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n48++;
    }
    console.log(`[prerender] L48：投稿与展览征集 ${n48} 条`);
    // L49：作品幕后（详情页全文都在静态 HTML 里）
    let n49 = 0;
    for (const s of extra.behind) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/behind/${s.slug}`, null);
      if (!d?.work) continue;
      await emit({ name: 'behindwork', slug: s.slug }, async () => ({ behindwork: d.work }), async () => ({ title: `${s.title} · 作品幕后`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n49++;
    }
    console.log(`[prerender] L49：作品幕后 ${n49} 条`);
    // L50：毕业作品集（详情页全文都在静态 HTML 里）
    let n50 = 0;
    for (const s of extra.portfolio) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/portfolio/${s.slug}`, null);
      if (!d?.set) continue;
      await emit({ name: 'portfolioset', slug: s.slug }, async () => ({ portfolioset: d.set }), async () => ({ title: `${s.title} · 毕业作品集`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n50++;
    }
    console.log(`[prerender] L50：毕业作品集 ${n50} 条`);
    // L51：兴趣圈子（详情页全文都在静态 HTML 里）
    let n51 = 0;
    for (const s of extra.circles) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/circles/${s.slug}`, null);
      if (!d?.circle) continue;
      await emit({ name: 'circle', slug: s.slug }, async () => ({ circle: d.circle }), async () => ({ title: `${s.title} · 兴趣圈子`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n51++;
    }
    console.log(`[prerender] L51：兴趣圈子 ${n51} 条`);
    // L52：问答区（详情页全文都在静态 HTML 里）
    let n52 = 0;
    for (const s of extra.qa) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/qa/${s.slug}`, null);
      if (!d?.question) continue;
      await emit({ name: 'question', slug: s.slug }, async () => ({ question: d.question }), async () => ({ title: `${s.title} · 问答区`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n52++;
    }
    console.log(`[prerender] L52：问答区 ${n52} 条`);
    // L53：投票与小测验（详情页全文都在静态 HTML 里）
    let n53 = 0;
    for (const s of extra.polls) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/polls/${s.slug}`, null);
      if (!d?.poll) continue;
      await emit({ name: 'poll', slug: s.slug }, async () => ({ poll: d.poll }), async () => ({ title: `${s.title} · 投票与小测验`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n53++;
    }
    console.log(`[prerender] L53：投票与小测验 ${n53} 条`);
    // L54：关注与动态流（详情页全文都在静态 HTML 里）
    let n54 = 0;
    for (const s of extra.activity) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/activity/${s.slug}`, null);
      if (!d?.stream) continue;
      await emit({ name: 'stream', slug: s.slug }, async () => ({ stream: d.stream }), async () => ({ title: `${s.title} · 关注与动态流`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n54++;
    }
    console.log(`[prerender] L54：关注与动态流 ${n54} 条`);
    // L55：接龙写作（详情页全文都在静态 HTML 里）
    let n55 = 0;
    for (const s of extra.relay) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/relay/${s.slug}`, null);
      if (!d?.story) continue;
      await emit({ name: 'relaystory', slug: s.slug }, async () => ({ relaystory: d.story }), async () => ({ title: `${s.title} · 接龙写作`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n55++;
    }
    console.log(`[prerender] L55：接龙写作 ${n55} 条`);
    // L56：活动与聚会（详情页全文都在静态 HTML 里）
    let n56 = 0;
    for (const s of extra.meetups) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/meetups/${s.slug}`, null);
      if (!d?.meetup) continue;
      await emit({ name: 'meetup', slug: s.slug }, async () => ({ meetup: d.meetup }), async () => ({ title: `${s.title} · 活动与聚会`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n56++;
    }
    console.log(`[prerender] L56：活动与聚会 ${n56} 条`);
    // L57：读书会（详情页全文都在静态 HTML 里）
    let n57 = 0;
    for (const s of extra.bookclub) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/book-club/${s.slug}`, null);
      if (!d?.book) continue;
      await emit({ name: 'clubbook', slug: s.slug }, async () => ({ clubbook: d.book }), async () => ({ title: `${s.title} · 读书会`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n57++;
    }
    console.log(`[prerender] L57：读书会 ${n57} 条`);
    // L58：话题广场（详情页全文都在静态 HTML 里）
    let n58 = 0;
    for (const s of extra.threads) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/threads/${s.slug}`, null);
      if (!d?.thread) continue;
      await emit({ name: 'thread', slug: s.slug }, async () => ({ thread: d.thread }), async () => ({ title: `${s.title} · 话题广场`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n58++;
    }
    console.log(`[prerender] L58：话题广场 ${n58} 条`);
    // L67：个人主页 2.0（成员主页与成就；详情页全文都在静态 HTML 里）
    let n67 = 0;
    for (const s of extra.profiles) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/profiles/${s.slug}`, null);
      if (!d?.profile) continue;
      await emit({ name: 'memberprofile', slug: s.slug }, async () => ({ memberprofile: d.profile }), async () => ({ title: `${s.title} · 成员主页与成就`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      n67++;
    }
    console.log(`[prerender] L67：成员主页与成就 ${n67} 条`);
    // L68：社区周刊（详情页全文都在静态 HTML 里）
    let nL68 = 0;
    for (const s of extra.weekly) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/weekly/${s.slug}`, null);
      if (!d?.issue) continue;
      await emit({ name: 'weeklyissue', slug: s.slug }, async () => ({ weeklyissue: d.issue }), async () => ({ title: `${s.title} · 社区周刊`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL68++;
    }
    console.log(`[prerender] L68：社区周刊 ${nL68} 条`);
    // L69：链接分享（详情页全文都在静态 HTML 里）
    let nL69 = 0;
    for (const s of extra.bookmarks) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/bookmarks/${s.slug}`, null);
      if (!d?.link) continue;
      await emit({ name: 'bookmark', slug: s.slug }, async () => ({ bookmark: d.link }), async () => ({ title: `${s.title} · 链接分享`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL69++;
    }
    console.log(`[prerender] L69：链接分享 ${nL69} 条`);
    // L70：树洞（详情页全文都在静态 HTML 里）
    let nL70 = 0;
    for (const s of extra.treehole) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/treehole/${s.slug}`, null);
      if (!d?.note) continue;
      await emit({ name: 'treenote', slug: s.slug }, async () => ({ treenote: d.note }), async () => ({ title: `${s.title} · 树洞`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL70++;
    }
    console.log(`[prerender] L70：树洞 ${nL70} 条`);
    // L71：互助交换（详情页全文都在静态 HTML 里）
    let nL71 = 0;
    for (const s of extra.swap) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/swap/${s.slug}`, null);
      if (!d?.post) continue;
      await emit({ name: 'swapitem', slug: s.slug }, async () => ({ swapitem: d.post }), async () => ({ title: `${s.title} · 互助交换`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL71++;
    }
    console.log(`[prerender] L71：互助交换 ${nL71} 条`);
    // L72：生活专栏（详情页全文都在静态 HTML 里）
    let nL72 = 0;
    for (const s of extra.life) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/life/${s.slug}`, null);
      if (!d?.post) continue;
      await emit({ name: 'lifepost', slug: s.slug }, async () => ({ lifepost: d.post }), async () => ({ title: `${s.title} · 生活专栏`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL72++;
    }
    console.log(`[prerender] L72：生活专栏 ${nL72} 条`);
    // L73：社区守则与治理（详情页全文都在静态 HTML 里）
    let nL73 = 0;
    for (const s of extra.guidelines) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/guidelines/${s.slug}`, null);
      if (!d?.guideline) continue;
      await emit({ name: 'guideline', slug: s.slug }, async () => ({ guideline: d.guideline }), async () => ({ title: `${s.title} · 社区守则与治理`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL73++;
    }
    console.log(`[prerender] L73：社区守则与治理 ${nL73} 条`);
    // L74：习惯打卡（详情页全文都在静态 HTML 里）
    let nL74 = 0;
    for (const s of extra.habits) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/habits/${s.slug}`, null);
      if (!d?.habit) continue;
      await emit({ name: 'habit', slug: s.slug }, async () => ({ habit: d.habit }), async () => ({ title: `${s.title} · 习惯打卡`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL74++;
    }
    console.log(`[prerender] L74：习惯打卡 ${nL74} 条`);
    // L75：社区维基（详情页全文都在静态 HTML 里）
    let nL75 = 0;
    for (const s of extra.wiki) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/wiki/${s.slug}`, null);
      if (!d?.entry) continue;
      await emit({ name: 'wikientry', slug: s.slug }, async () => ({ wikientry: d.entry }), async () => ({ title: `${s.title} · 社区维基`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL75++;
    }
    console.log(`[prerender] L75：社区维基 ${nL75} 条`);
    // L76：同城与校园（详情页全文都在静态 HTML 里）
    let nL76 = 0;
    for (const s of extra.local) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/local/${s.slug}`, null);
      if (!d?.board) continue;
      await emit({ name: 'localboard', slug: s.slug }, async () => ({ localboard: d.board }), async () => ({ title: `${s.title} · 同城与校园`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL76++;
    }
    console.log(`[prerender] L76：同城与校园 ${nL76} 条`);
    // L77：每日一问（详情页全文都在静态 HTML 里）
    let nL77 = 0;
    for (const s of extra.prompts) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/prompts/${s.slug}`, null);
      if (!d?.prompt) continue;
      await emit({ name: 'dailyprompt', slug: s.slug }, async () => ({ dailyprompt: d.prompt }), async () => ({ title: `${s.title} · 每日一问`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL77++;
    }
    console.log(`[prerender] L77：每日一问 ${nL77} 条`);
    // L78：推荐清单（详情页全文都在静态 HTML 里）
    let nL78 = 0;
    for (const s of extra.lists) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/lists/${s.slug}`, null);
      if (!d?.list) continue;
      await emit({ name: 'reclist', slug: s.slug }, async () => ({ reclist: d.list }), async () => ({ title: `${s.title} · 推荐清单`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL78++;
    }
    console.log(`[prerender] L78：推荐清单 ${nL78} 条`);
    // L79：时间胶囊（详情页全文都在静态 HTML 里）
    let nL79 = 0;
    for (const s of extra.capsules) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/capsule/${s.slug}`, null);
      if (!d?.capsule) continue;
      await emit({ name: 'capsuleletter', slug: s.slug }, async () => ({ capsuleletter: d.capsule }), async () => ({ title: `${s.title} · 时间胶囊`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL79++;
    }
    console.log(`[prerender] L79：时间胶囊 ${nL79} 条`);
    // L80：社区导航（详情页全文都在静态 HTML 里）
    let nL80 = 0;
    for (const s of extra.explore) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/explore/${s.slug}`, null);
      if (!d?.route) continue;
      await emit({ name: 'exploreroute', slug: s.slug }, async () => ({ exploreroute: d.route }), async () => ({ title: `${s.title} · 社区导航`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL80++;
    }
    console.log(`[prerender] L80：社区导航 ${nL80} 条`);
    // L82：笔友信（详情页全文都在静态 HTML 里）
    let nL82 = 0;
    for (const s of extra.penpals) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/penpals/${s.slug}`, null);
      if (!d?.letter) continue;
      await emit({ name: 'penletter', slug: s.slug }, async () => ({ penletter: d.letter }), async () => ({ title: `${s.title} · 笔友信`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL82++;
    }
    console.log(`[prerender] L82：笔友信 ${nL82} 条`);
    // L83：观影追剧记录（详情页全文都在静态 HTML 里）
    let nL83 = 0;
    for (const s of extra.watchlog) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/watchlog/${s.slug}`, null);
      if (!d?.title) continue;
      await emit({ name: 'watchitem', slug: s.slug }, async () => ({ watchitem: d.title }), async () => ({ title: `${s.title} · 观影追剧记录`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL83++;
    }
    console.log(`[prerender] L83：观影追剧记录 ${nL83} 条`);
    // L84：游戏组队（详情页全文都在静态 HTML 里）
    let nL84 = 0;
    for (const s of extra.squads) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/squads/${s.slug}`, null);
      if (!d?.squad) continue;
      await emit({ name: 'squaditem', slug: s.slug }, async () => ({ squaditem: d.squad }), async () => ({ title: `${s.title} · 游戏组队`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL84++;
    }
    console.log(`[prerender] L84：游戏组队 ${nL84} 条`);
    // L85：心愿墙（详情页全文都在静态 HTML 里）
    let nL85 = 0;
    for (const s of extra.wishes) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/wishes/${s.slug}`, null);
      if (!d?.wish) continue;
      await emit({ name: 'wishitem', slug: s.slug }, async () => ({ wishitem: d.wish }), async () => ({ title: `${s.title} · 心愿墙`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL85++;
    }
    console.log(`[prerender] L85：心愿墙 ${nL85} 条`);
    // L86：线上自习室（详情页全文都在静态 HTML 里）
    let nL86 = 0;
    for (const s of extra.study) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/study/${s.slug}`, null);
      if (!d?.room) continue;
      await emit({ name: 'studyroom', slug: s.slug }, async () => ({ studyroom: d.room }), async () => ({ title: `${s.title} · 线上自习室`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL86++;
    }
    console.log(`[prerender] L86：线上自习室 ${nL86} 条`);
    // L87：趣味测验（详情页全文都在静态 HTML 里）
    let nL87 = 0;
    for (const s of extra.quiz) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/quiz/${s.slug}`, null);
      if (!d?.quiz) continue;
      await emit({ name: 'quizset', slug: s.slug }, async () => ({ quizset: d.quiz }), async () => ({ title: `${s.title} · 趣味测验`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL87++;
    }
    console.log(`[prerender] L87：趣味测验 ${nL87} 条`);
    // L88：正反方辩论（详情页全文都在静态 HTML 里）
    let nL88 = 0;
    for (const s of extra.debates) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/debates/${s.slug}`, null);
      if (!d?.debate) continue;
      await emit({ name: 'debateitem', slug: s.slug }, async () => ({ debateitem: d.debate }), async () => ({ title: `${s.title} · 正反方辩论`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL88++;
    }
    console.log(`[prerender] L88：正反方辩论 ${nL88} 条`);
    // L89：新人引导（详情页全文都在静态 HTML 里）
    let nL89 = 0;
    for (const s of extra.welcome) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/guides/${s.slug}`, null);
      if (!d?.guide) continue;
      await emit({ name: 'welcomeitem', slug: s.slug }, async () => ({ welcomeitem: d.guide }), async () => ({ title: `${s.title} · 新人引导`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL89++;
    }
    console.log(`[prerender] L89：新人引导 ${nL89} 条`);
    // L90：年度回顾（详情页全文都在静态 HTML 里）
    let nL90 = 0;
    for (const s of extra.year) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/years/${s.slug}`, null);
      if (!d?.year) continue;
      await emit({ name: 'yearitem', slug: s.slug }, async () => ({ yearitem: d.year }), async () => ({ title: `${s.title} · 年度回顾`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL90++;
    }
    console.log(`[prerender] L90：年度回顾 ${nL90} 条`);
    // L96：图书漂流（详情页全文都在静态 HTML 里）
    let nL96 = 0;
    for (const s of extra.bookdrift) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/bookdrifts/${s.slug}`, null);
      if (!d?.drift) continue;
      await emit({ name: 'bookdriftitem', slug: s.slug }, async () => ({ bookdriftitem: d.drift }), async () => ({ title: `${s.title} · 图书漂流`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL96++;
    }
    console.log(`[prerender] L96：图书漂流 ${nL96} 条`);
    // L97：探店笔记（详情页全文都在静态 HTML 里）
    let nL97 = 0;
    for (const s of extra.shopnotes) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/shopnotes/${s.slug}`, null);
      if (!d?.place) continue;
      await emit({ name: 'shopnoteitem', slug: s.slug }, async () => ({ shopnoteitem: d.place }), async () => ({ title: `${s.title} · 探店笔记`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL97++;
    }
    console.log(`[prerender] L97：探店笔记 ${nL97} 条`);
    // L98：每周复盘（详情页全文都在静态 HTML 里）
    let nL98 = 0;
    for (const s of extra.retro) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/retro/${s.slug}`, null);
      if (!d?.notebook) continue;
      await emit({ name: 'retroitem', slug: s.slug }, async () => ({ retroitem: d.notebook }), async () => ({ title: `${s.title} · 每周复盘`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL98++;
    }
    console.log(`[prerender] L98：每周复盘 ${nL98} 条`);
    // L99：经验帖（详情页全文都在静态 HTML 里）
    let nL99 = 0;
    for (const s of extra.howto) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/howto/${s.slug}`, null);
      if (!d?.post) continue;
      await emit({ name: 'howtoitem', slug: s.slug }, async () => ({ howtoitem: d.post }), async () => ({ title: `${s.title} · 经验帖`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL99++;
    }
    console.log(`[prerender] L99：经验帖 ${nL99} 条`);
    // L100：里程碑墙（详情页全文都在静态 HTML 里）
    let nL100 = 0;
    for (const s of extra.milestones) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/milestones/${s.slug}`, null);
      if (!d?.mark) continue;
      await emit({ name: 'milestoneitem', slug: s.slug }, async () => ({ milestoneitem: d.mark }), async () => ({ title: `${s.title} · 里程碑墙`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL100++;
    }
    console.log(`[prerender] L100：里程碑墙 ${nL100} 条`);
    // L101：学习搭子（详情页全文都在静态 HTML 里）
    let nL101 = 0;
    for (const s of extra.studybuddy) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/studybuddy/${s.slug}`, null);
      if (!d?.pact) continue;
      await emit({ name: 'studybuddyitem', slug: s.slug }, async () => ({ studybuddyitem: d.pact }), async () => ({ title: `${s.title} · 学习搭子`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL101++;
    }
    console.log(`[prerender] L101：学习搭子 ${nL101} 条`);
    // L102：歌单分享（详情页全文都在静态 HTML 里）
    let nL102 = 0;
    for (const s of extra.playlists) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/playlists/${s.slug}`, null);
      if (!d?.mix) continue;
      await emit({ name: 'playlistsitem', slug: s.slug }, async () => ({ playlistsitem: d.mix }), async () => ({ title: `${s.title} · 歌单分享`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL102++;
    }
    console.log(`[prerender] L102：歌单分享 ${nL102} 条`);
    // L103：旅行小账（详情页全文都在静态 HTML 里）
    let nL103 = 0;
    for (const s of extra.trips) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/trips/${s.slug}`, null);
      if (!d?.journey) continue;
      await emit({ name: 'tripsitem', slug: s.slug }, async () => ({ tripsitem: d.journey }), async () => ({ title: `${s.title} · 旅行小账`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL103++;
    }
    console.log(`[prerender] L103：旅行小账 ${nL103} 条`);
    // L104：运动记录（详情页全文都在静态 HTML 里）
    let nL104 = 0;
    for (const s of extra.fitness) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/fitness/${s.slug}`, null);
      if (!d?.workout) continue;
      await emit({ name: 'fitnessitem', slug: s.slug }, async () => ({ fitnessitem: d.workout }), async () => ({ title: `${s.title} · 运动记录`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL104++;
    }
    console.log(`[prerender] L104：运动记录 ${nL104} 条`);
    // L105：养宠小记（详情页全文都在静态 HTML 里）
    let nL105 = 0;
    for (const s of extra.pets) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/pets/${s.slug}`, null);
      if (!d?.pal) continue;
      await emit({ name: 'petsitem', slug: s.slug }, async () => ({ petsitem: d.pal }), async () => ({ title: `${s.title} · 养宠小记`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL105++;
    }
    console.log(`[prerender] L105：养宠小记 ${nL105} 条`);
    // L106：诗歌角（详情页全文都在静态 HTML 里）
    let nL106 = 0;
    for (const s of extra.poems) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/poems/${s.slug}`, null);
      if (!d?.verse) continue;
      await emit({ name: 'poemsitem', slug: s.slug }, async () => ({ poemsitem: d.verse }), async () => ({ title: `${s.title} · 诗歌角`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL106++;
    }
    console.log(`[prerender] L106：诗歌角 ${nL106} 条`);
    // L107：志愿与公益（详情页全文都在静态 HTML 里）
    let nL107 = 0;
    for (const s of extra.volunteer) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/volunteer/${s.slug}`, null);
      if (!d?.gig) continue;
      await emit({ name: 'volunteeritem', slug: s.slug }, async () => ({ volunteeritem: d.gig }), async () => ({ title: `${s.title} · 志愿与公益`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL107++;
    }
    console.log(`[prerender] L107：志愿与公益 ${nL107} 条`);
    // L108：实习求职经验（详情页全文都在静态 HTML 里）
    let nL108 = 0;
    for (const s of extra.careers) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/careers/${s.slug}`, null);
      if (!d?.tale) continue;
      await emit({ name: 'careersitem', slug: s.slug }, async () => ({ careersitem: d.tale }), async () => ({ title: `${s.title} · 实习求职经验`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL108++;
    }
    console.log(`[prerender] L108：实习求职经验 ${nL108} 条`);
    // L109：线下约局（详情页全文都在静态 HTML 里）
    let nL109 = 0;
    for (const s of extra.pickup) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/pickup/${s.slug}`, null);
      if (!d?.game) continue;
      await emit({ name: 'pickupitem', slug: s.slug }, async () => ({ pickupitem: d.game }), async () => ({ title: `${s.title} · 线下约局`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL109++;
    }
    console.log(`[prerender] L109：线下约局 ${nL109} 条`);
    // L114：代码片段（详情页全文都在静态 HTML 里）
    let nL114 = 0;
    for (const s of extra.snippets) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/snippets/${s.slug}`, null);
      if (!d?.snip) continue;
      await emit({ name: 'snippetitem', slug: s.slug }, async () => ({ snippetitem: d.snip }), async () => ({ title: `${s.title} · 代码片段`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL114++;
    }
    console.log(`[prerender] L114：代码片段 ${nL114} 条`);
    // L115：今日所学（详情页全文都在静态 HTML 里）
    let nL115 = 0;
    for (const s of extra.til) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/til/${s.slug}`, null);
      if (!d?.til) continue;
      await emit({ name: 'tilitem', slug: s.slug }, async () => ({ tilitem: d.til }), async () => ({ title: `${s.title} · 今日所学`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL115++;
    }
    console.log(`[prerender] L115：今日所学 ${nL115} 条`);
    // L116：我的开发环境（详情页全文都在静态 HTML 里）
    let nL116 = 0;
    for (const s of extra.uses) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/uses/${s.slug}`, null);
      if (!d?.uses) continue;
      await emit({ name: 'usesitem', slug: s.slug }, async () => ({ usesitem: d.uses }), async () => ({ title: `${s.title} · 我的开发环境`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL116++;
    }
    console.log(`[prerender] L116：我的开发环境 ${nL116} 条`);
    // L117：事故复盘（详情页全文都在静态 HTML 里）
    let nL117 = 0;
    for (const s of extra.postmortems) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/postmortems/${s.slug}`, null);
      if (!d?.postmortems) continue;
      await emit({ name: 'postmortemsitem', slug: s.slug }, async () => ({ postmortemsitem: d.postmortems }), async () => ({ title: `${s.title} · 事故复盘`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL117++;
    }
    console.log(`[prerender] L117：事故复盘 ${nL117} 条`);
    // L118：开源新手任务板（详情页全文都在静态 HTML 里）
    let nL118 = 0;
    for (const s of extra.goodfirst) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/good-first/${s.slug}`, null);
      if (!d?.goodfirst) continue;
      await emit({ name: 'goodfirstitem', slug: s.slug }, async () => ({ goodfirstitem: d.goodfirst }), async () => ({ title: `${s.title} · 开源新手任务板`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL118++;
    }
    console.log(`[prerender] L118：开源新手任务板 ${nL118} 条`);
    // L119：论文共读（详情页全文都在静态 HTML 里）
    let nL119 = 0;
    for (const s of extra.papers) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s.slug)) continue;
      const d = await soft(`/api/papers/${s.slug}`, null);
      if (!d?.papers) continue;
      await emit({ name: 'papersitem', slug: s.slug }, async () => ({ papersitem: d.papers }), async () => ({ title: `${s.title} · 论文共读`, description: s.summary || s.title, image: s.cover?.src || '', type: 'article' }));
      nL119++;
    }
    console.log(`[prerender] L119：论文共读 ${nL119} 条`);
    // @content:pre-emit — L36+ 内容栏目挂载点（scaffold）
    // L16：公开作品 / 作者主页的静态外壳（只有标题和加载占位，内容在浏览器端按权限加载），让 /w/:id/、/u/:name/ 在 Pages 上返回 200。
    // 旧 Worker 没有 /api/social/works 时跳过（不算预渲染失败）。
    try {
      const authors = new Set();
      let cursor = null;
      for (let i = 0; i < 10; i++) {
        const r = await get(`/api/social/works?tab=latest&limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
        for (const w of r.works ?? []) {
          await emit({ name: 'work', id: w.id }, null, async () => {
            const t = w.title || (w.caption || w.body || '').slice(0, 40) || '作品';
            return { title: `${t} · ${w.author?.nickname ?? ''}`, description: (w.caption || w.body || t).replace(/\s+/g, ' ').slice(0, 160), image: w.media?.[0]?.url ?? '', imageAlt: w.media?.[0]?.alt ?? '', type: 'article' };
          });
          if (/^[a-z0-9_]{3,20}$/.test(w.author?.username ?? '')) authors.add(w.author.username);
        }
        cursor = r.nextCursor;
        if (!cursor) break;
      }
      for (const u of authors)
        await emit({ name: 'user', username: u }, null, async () => {
          const { profile: pr } = await get(`/api/social/users/${u}`);
          return { title: `${pr.nickname}（@${pr.username}）`, description: pr.bio || `${pr.nickname} 在 ${settings.siteTitle} 的创作者主页`, image: pr.avatarUrl || '', type: 'profile' };
        });
    } catch (e) {
      console.warn(`[prerender] 跳过社区作品外壳：${e.message}`);
    }
    // L17：话题页 / 活动页的静态外壳（内容在浏览器端加载）；旧 Worker 没有这些接口时跳过。
    try {
      const { topics } = await get('/api/social/topics');
      for (const t of topics ?? []) if (/^[a-z0-9-]{2,32}$/.test(t.slug)) await emit({ name: 'topic', slug: t.slug }, null, async () => ({ title: `#${t.name}`, description: t.intro || `话题「${t.name}」下的作品与文章`, image: '', type: 'website' }));
      const { events } = await get('/api/social/events?status=all');
      for (const ev of events ?? []) if (/^[a-z0-9-]{2,40}$/.test(ev.slug)) await emit({ name: 'event', slug: ev.slug }, null, async () => ({ title: ev.title, description: ev.intro || '摄影活动：规则、投稿与精选', image: ev.coverUrl || ev.cover?.url || '', type: 'website' }));
    } catch (e) {
      console.warn(`[prerender] 跳过话题 / 活动外壳：${e.message}`);
    }
    // L18：项目页 / 摄影专题的静态外壳（内容在浏览器端加载）；旧 Worker 没有这些接口时跳过。
    try {
      const { projects } = await get('/api/social/projects');
      for (const p of projects ?? []) if (/^[a-z0-9-]{1,40}$/.test(p.slug)) await emit({ name: 'project', slug: p.slug }, null, async () => ({ title: p.title, description: p.tagline || `项目「${p.title}」的开发日志、版本与关联作品`, image: p.coverUrl || '', type: 'website' }));
      const { features } = await get('/api/social/features');
      for (const f of features ?? []) if (/^[a-z0-9-]{1,40}$/.test(f.slug)) await emit({ name: 'feature', slug: f.slug });
    } catch (e) {
      console.warn(`[prerender] 跳过项目 / 专题外壳：${e.message}`);
    }
    // 文章页：小批量并发拉取正文
    const queue = [...list.posts];
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let s = queue.shift(); s; s = queue.shift()) {
        const slug = s.slug;
        await emit({ name: 'post', slug }, async () => ({ post: await get(`/api/posts/${encodeURIComponent(slug)}`) }));
      }
    }));
    // 并发渲染后，sitemap 里的文章按站点顺序排列（输出稳定）
    const order = new Map(list.posts.map((p, i) => [R.url(R.routePath({ name: 'post', slug: p.slug })), i]));
    sitemap.sort((a, b) => (order.get(a.loc) ?? -1) - (order.get(b.loc) ?? -1));
    const problems = verifyCounts({ postPages, total: list.total, failures });
    if (listPages !== pages) problems.push(`列表页 ${listPages} ≠ 应有 ${pages}`);
    if (problems.length) {
      if (STRICT) fail(problems.join('；'));
      loud(problems.join('；'));
    }
    console.log(`[prerender] 文章页 ${postPages}/${list.total}，列表页 ${listPages}/${pages}`);
    ok = true;
  } catch (e) {
    if (DEMO || STRICT) fail(`无法从 ${DEMO ? '演示 mock API' : API} 获取数据（${e.message}）`);
    loud(`无法从 ${API} 获取数据（${e.message}），使用空壳回退。`);
  }
} else if (STRICT) {
  fail('严格模式需要 BLOG_API_URL（或 --demo）：没有数据源就不能预渲染');
} else {
  loud('未设置 BLOG_API_URL，跳过内容预渲染（页面将在浏览器中加载数据）。');
}
if (!ok) {
  // 空壳：保持模板，浏览器端显示加载骨架并调用 API
  writeFileSync(join(dist, 'index.html'), shell);
}

// ---- PWA：manifest、离线页、service worker（范围 = 部署前缀） ----
{
  const s = ok ? (await get('/api/settings').catch(() => null)) : null;
  const title = s?.siteTitle ?? 'Winston Blog';
  const manifest = {
    name: title,
    short_name: title.length > 12 ? title.slice(0, 12) : title,
    description: s?.siteDescription ?? '',
    lang: 'zh-CN',
    start_url: BASE,
    scope: BASE,
    display: 'standalone',
    background_color: '#eef3fa',
    theme_color: '#2563eb',
    icons: [
      { src: `${BASE}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${BASE}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `${BASE}icons/icon-512-maskable.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));
  writeFileSync(
    join(dist, 'offline.html'),
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>离线中 · ${esc(title)}</title><link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.7 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#eef3fa;color:#1e293b}main{max-width:26rem;margin:1rem;padding:2rem 1.6rem;border-radius:20px;background:#fff;box-shadow:0 8px 26px -14px rgb(20 40 90 / .25);text-align:center}h1{margin:.4rem 0;font-size:1.5rem}p{color:#5d6879}a{display:inline-block;margin-top:.6rem;padding:.55rem 1.1rem;border-radius:12px;background:#2563eb;color:#fff;text-decoration:none}@media (prefers-color-scheme:dark){body{background:#0b111c;color:#e2e8f0}main{background:#131b2a}p{color:#9aa6ba}a{background:#6b97ff;color:#0b111c}}</style></head><body><main><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 20 0M5 12.6a10 10 0 0 1 14 0M8.5 16.4a5 5 0 0 1 7 0"/><path d="M3 3l18 18"/><circle cx="12" cy="20" r="1"/></svg><h1>现在没有网络</h1><p>这一页还没有缓存在本机。之前看过的页面离线也能打开；联网后再试一次吧。</p><a href="${BASE}">回到首页</a></main></body></html>`,
  );
  const version = createHash('sha256').update(readFileSync(join(dist, 'index.html'))).update(String(count)).digest('hex').slice(0, 12);
  writeFileSync(join(dist, 'sw.js'), readFileSync(join(here, 'sw-template.js'), 'utf8').replaceAll('__VERSION__', version).replaceAll('__BASE__', BASE));
}
// ---- sitemap.xml + robots.txt（需要站点绝对地址） ----
if (ok && HAS_SITE_URL) {
  const seen = new Set();
  const urls = sitemap.filter((u) => !seen.has(u.loc) && seen.add(u.loc));
  const xmlEsc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${xmlEsc(absUrl(encodeURI(decodeURI(u.loc))))}</loc>${u.lastmod ? `<lastmod>${xmlEsc(String(u.lastmod).slice(0, 10))}</lastmod>` : ''}<priority>${u.prio}</priority></url>`)
      .join('\n')}\n</urlset>\n`,
  );
  // 1.65：AI 爬虫策略（站点设置 ai：训练 / 问答两组 + Content Signals）
  const policy = A.normalizeAiPolicy(siteSettings?.ai);
  writeFileSync(join(dist, 'robots.txt'), A.robotsTxt(policy, { base: BASE, sitemap: absUrl(`${BASE}sitemap.xml`) }));
  if (policy.llmsTxt) {
    const order = A.CONTENT_SECTIONS.map((s) => s.key);
    const sections = [...llmsSections.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([, g]) => g);
    writeFileSync(
      join(dist, 'llms.txt'),
      A.llmsTxt({
        title: siteSettings?.siteTitle ?? '博客',
        description: siteSettings?.siteDescription ?? '',
        siteUrl: SITE_URL,
        posts: llmsPosts,
        sections,
        optional: [{ title: 'RSS', url: absUrl(`${BASE}rss.xml`) }, { title: '站点地图', url: absUrl(`${BASE}sitemap.xml`) }],
      }),
    );
  }
  console.log(`[prerender] 1.65：robots.txt（AI 训练${policy.train ? '允许' : '不允许'}、问答${policy.answer ? '允许' : '不允许'}）、Markdown 副本 ${llmsPosts.length + [...llmsSections.values()].reduce((n, g) => n + g.items.length, 0)} 份${policy.llmsTxt ? '、llms.txt' : ''}`);
}

if (DEMO) {
  // GitHub Pages：未知路径（例如访客在本地新建的文章）由 404.html 交给前端路由渲染
  writeFileSync(join(dist, '404.html'), shell);
  // /TheBLOG/admin/ → 后台
  mkdirSync(join(dist, 'admin'), { recursive: true });
  writeFileSync(join(dist, 'admin', 'index.html'), readFileSync(join(dist, 'admin.html'), 'utf8'));
  cpSync(join(root, 'demo-assets'), join(dist, 'demo'), { recursive: true });
  writeFileSync(join(dist, '.nojekyll'), '');
  if (existsSync(ssrOut)) rmSync(ssrOut, { recursive: true, force: true });
  console.log(`[prerender] 演示版（base ${BASE}）：已预渲染 ${count} 个页面；404.html、admin/、demo/ 已写入。`);
  process.exit(0);
}

// 2) Cloudflare Pages 响应头
// 1.66：上传照片时验证 C2PA 内容凭证要编译 WASM（'wasm-unsafe-eval'，只放开 WASM 编译、不放开 eval）
// 并在 blob: Web Worker 里运行（worker-src blob:）；WASM 文件本身从本站加载（connect-src 'self'）
// api.github.com：开源项目页从 GitHub 公开 API 刷新星标数（只读、匿名）
// 书影音后台：Open Library 搜书找封面（匿名只读，允许 CORS）
// 音乐小部件的搜索：Openverse / Internet Archive（完整 CC 曲目）+ iTunes Search（30 秒试听），都是匿名只读的公开 API
const connect = ["'self'", API_BASE && new URL(API_BASE).origin, 'https://api.github.com', 'https://api.openverse.org', 'https://archive.org', 'https://itunes.apple.com', 'https://openlibrary.org'].filter(Boolean).join(' ');
// 音频来自上面这些来源的 CDN（jamendo、archive.org 镜像、Apple 预览……）或站长填的 https 链接，所以 media-src 放开 https:
const media = ["'self'", 'blob:', 'data:', 'https:'].join(' ');
const img = ["'self'", 'https:', 'data:'].join(' ');
writeFileSync(
  join(dist, '_headers'),
  `/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src ${img}; connect-src ${connect}; font-src 'self'; media-src ${media}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(self), display-capture=(self), geolocation=()
  X-Frame-Options: DENY
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/models/*
  Cache-Control: public, max-age=604800
/sw.js
  Cache-Control: no-cache
/build.json
  Cache-Control: no-cache
/admin*
  Cache-Control: no-store
  X-Robots-Tag: noindex, nofollow
`,
);
if (existsSync(ssrOut)) rmSync(ssrOut, { recursive: true, force: true });
console.log(`[prerender] ${ok ? `已预渲染 ${count} 个页面` : '已生成空壳'}；_headers 已写入。`);
