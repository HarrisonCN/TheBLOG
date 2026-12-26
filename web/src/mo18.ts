/**
 * 1.93 · Motionary 18 全站点缀（mo18）
 *
 * 在已经渲染好的页面上「加」组件，不改预渲染的 HTML：
 * - 整个模块按需加载（main.ts 空闲时 import），不进首屏；每个组件再按自己的入口
 *   （motionary/widgets/<名字>）在快进入视口时才加载。
 * - 站点动效设为「关」或系统开启「减少动态效果」（<html data-motion="off">）时什么都不加，页面保持原样。
 * - 替换类（玻璃按钮、提示消息）都先等组件定义成功再换，失败就保留原来的元素，功能不受影响。
 * - 配色：冰蓝到钴蓝一种强调色（见 mo18.css），不用紫色渐变、彩虹或霓虹。
 *
 * 放置方案见 docs/motionary-18.md。
 */
import './mo18.css';
import type { SiteData } from './types';

type Def = () => Promise<unknown>;

/** 标签 → 只注册这一个组件的入口 */
const DEFS = {
  'mo-glass-button': () => import('motionary/widgets/glass-button').then((m) => m.defineGlassButton()),
  'mo-glass-toaster': () => import('motionary/widgets/glass-toaster').then((m) => m.defineGlassToaster()),
  'mo-odometer': () => import('motionary/widgets/odometer').then((m) => m.defineOdometer()),
  'mo-heatmap': () => import('motionary/widgets/heatmap').then((m) => m.defineHeatmap()),
  'mo-tag-cloud': () => import('motionary/widgets/tag-cloud').then((m) => m.defineTagCloud()),
  'mo-pixel-status': () => import('motionary/widgets/pixel-status').then((m) => m.definePixelStatus()),
  'mo-agent-run': () => import('motionary/widgets/agent-run').then((m) => m.defineAgentRun()),
  'mo-border-beam': () => import('motionary/widgets/border-beam').then((m) => m.defineBorderBeam()),
  'mo-celebrate': () => import('motionary/widgets/celebrate').then((m) => m.defineCelebrate()),
  'mo-bunny-state': () => import('motionary/widgets/bunny-state').then((m) => m.defineBunnyState()),
  'mo-light-loader': () => import('motionary/widgets/light-loader').then((m) => m.defineLightLoader()),
  'mo-jelly-switch': () => import('motionary/widgets/jelly-switch').then((m) => m.defineJellySwitch()),
  'mo-drop-control': () => import('motionary/widgets/drop-control').then((m) => m.defineDropControl()),
  'mo-line-loop': () => import('motionary/widgets/line-loop').then((m) => m.defineLineLoop()),
  'mo-cable-connect': () => import('motionary/widgets/cable-connect').then((m) => m.defineCableConnect()),
  'mo-tick-gauge': () => import('motionary/widgets/tick-gauge').then((m) => m.defineTickGauge()),
  'mo-peel-button': () => import('motionary/widgets/peel-button').then((m) => m.definePeelButton()),
  'mo-moment-tile': () => import('motionary/widgets/moment-tile').then((m) => m.defineMomentTile()),
} satisfies Record<string, Def>;
export type MoTag = keyof typeof DEFS;
export const MO_TAGS = Object.keys(DEFS) as MoTag[];

const defined = new Map<MoTag, Promise<boolean>>();
/** 单组件入口有的只注册 usa-* 旧名；先装上 Motionary 的 mo-* 别名（只做一次，约 1 KB） */
let aliasing: Promise<void> | null = null;
const aliases = (): Promise<void> => (aliasing ??= import('motionary/components/mo').then((m) => m.defineMoAliases()));
/** 注册一个组件；返回是否成功（失败只记一条警告，下次再试） */
export function need(tag: MoTag): Promise<boolean> {
  if (typeof customElements !== 'undefined' && customElements.get(tag)) return Promise.resolve(true);
  let p = defined.get(tag);
  if (!p) {
    p = aliases()
      .then(() => DEFS[tag]())
      .then(() => !!customElements.get(tag))
      .catch((err: unknown) => {
        defined.delete(tag);
        console.warn('[mo18] 组件加载失败', tag, err);
        return false;
      });
    defined.set(tag, p);
  }
  return p;
}

/** 元素快进入视口（下方 400px）时调用一次 fn；没有 IntersectionObserver 时直接调用 */
function whenNear(el: Element, fn: () => void): void {
  if (typeof IntersectionObserver === 'undefined') return fn();
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((x) => x.isIntersecting)) {
        io.disconnect();
        fn();
      }
    },
    { rootMargin: '400px 0px' },
  );
  io.observe(el);
}

/** 把 root 里所有 <mo-*>（本模块认识的）在快进入视口时注册 */
function defineNear(root: ParentNode): void {
  for (const tag of MO_TAGS) {
    for (const el of root.querySelectorAll(tag)) {
      if (customElements.get(tag)) break;
      whenNear(el, () => void need(tag));
    }
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const motionOn = (): boolean => document.documentElement.dataset.motion !== 'off';

// ---------------------------------------------------------------- 纯函数（单测覆盖）

/** 「1.2k」「15」「3,400」→ 数字、小数位、后缀；读不懂时返回 null（保持原文字） */
export function parseStat(text: string): { value: number; decimals: number; suffix: string } | null {
  const m = /^\s*([\d,]+(?:\.(\d+))?)\s*([kKmMwW万千]?)\s*$/.exec(text);
  if (!m) return null;
  const value = Number(m[1]!.replace(/,/g, ''));
  if (!Number.isFinite(value)) return null;
  return { value, decimals: m[2]?.length ?? 0, suffix: m[3] ?? '' };
}

/** 写作热力图：从 start（含）起每天一格，到 end（含），值为当天发布的文章数 */
export function dailyCounts(dates: readonly string[], start: Date, end: Date): number[] {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const s = day(start);
  const n = Math.max(0, Math.round((day(end) - s) / 86400000) + 1);
  const out = new Array<number>(n).fill(0);
  for (const iso of dates) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    const i = Math.round((day(d) - s) / 86400000);
    if (i >= 0 && i < n) out[i]!++;
  }
  return out;
}

/** 热力图起点：end 往前 weeks 周，再退到那周的周一 */
export function heatStart(end: Date, weeks = 26): Date {
  const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - weeks * 7 + 1);
  const back = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - back);
  return d;
}

/** 近 n 个月每月发文数（最早的在前）和标签「7月」 */
export function monthlyCounts(dates: readonly string[], now: Date, n: number): { counts: number[]; labels: string[] } {
  const counts = new Array<number>(n).fill(0);
  const labels: string[] = [];
  for (let i = 0; i < n; i++) labels.push(`${new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1).getMonth() + 1}月`);
  for (const iso of dates) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    const back = (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth();
    if (back >= 0 && back < n) counts[n - 1 - back]!++;
  }
  return { counts, labels };
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------------------------------------------------------------- 各处放置

/** 先注册组件、成功后才把原元素换掉（原元素隐藏保留，组件失败时原样可用） */
async function swapIn(original: HTMLElement, tag: MoTag, html: string): Promise<HTMLElement | null> {
  if (!(await need(tag)) || !original.isConnected) return null;
  original.insertAdjacentHTML('afterend', html);
  const el = original.nextElementSibling as HTMLElement | null;
  if (!el) return null;
  original.hidden = true;
  original.dataset.mo18Swapped = '';
  return el;
}

/** 首页轮播「阅读全文」→ 透明液态玻璃按钮，折射背后的照片 */
function heroGlass(root: ParentNode): void {
  for (const a of root.querySelectorAll<HTMLAnchorElement>('a.slide__cta:not([data-mo18-swapped])')) {
    whenNear(a, () => {
      const label = (a.textContent ?? '').trim() || '阅读全文';
      void swapIn(a, 'mo-glass-button', `<mo-glass-button class="mo18-cta" material="clear" size="lg" ink="#ffffff" icon="arrow" icon-position="end" label="${esc(label)}" href="${esc(a.getAttribute('href') ?? '#')}"></mo-glass-button>`);
    });
  }
}

/** 个人卡的数字（文章 / 关注者 / 城市）→ 滚动数字表 */
function statOdometers(root: ParentNode): void {
  for (const b of root.querySelectorAll<HTMLElement>('.pc__stats b:not([data-mo18])')) {
    const s = parseStat(b.textContent ?? '');
    if (!s) continue;
    b.dataset.mo18 = '';
    whenNear(b, () => {
      void need('mo-odometer').then((ok) => {
        if (!ok || !b.isConnected) return;
        const text = b.textContent ?? '';
        b.textContent = '';
        b.insertAdjacentHTML('beforeend', `<mo-odometer class="mo18-odo" value="0" decimals="${s.decimals}" suffix="${esc(s.suffix)}" aria-label="${esc(text)}"></mo-odometer>`);
        const odo = b.firstElementChild as (HTMLElement & { value?: number }) | null;
        // 下一帧再设真实值：数字从 0 滚到目标
        requestAnimationFrame(() => odo?.setAttribute('value', String(s.value)));
      });
    });
  }
}

/** 首页侧栏新卡：MCP 写作台（像素状态 + AI 写稿流程演示，外圈一道冰蓝光） */
function mcpDesk(root: ParentNode): void {
  if (document.documentElement.dataset.page !== 'home') return;
  const anchor = root.querySelector('.js-daily');
  if (!anchor || root.querySelector('.mo18-mcp')) return;
  anchor.insertAdjacentHTML(
    'beforebegin',
    `<mo-border-beam class="mo18-mcp-beam" duration="7" length="90" width="1.5" radius="20" colors="#7cc4ff,#2563eb">
<section class="side-card mo18-mcp" aria-labelledby="mo18-mcp-h">
  <header class="mo18-mcp__head"><h2 class="sec-head__title" id="mo18-mcp-h">MCP 写作台</h2><mo-pixel-status state="writing" label="写稿中" pixel="2" bare></mo-pixel-status></header>
  <p class="mo18-mcp__lede small">这个博客的 /mcp 接口能让 Claude 等 AI 助手起草、修改和发布文章。下面是一次演示：</p>
  <mo-agent-run class="mo18-mcp__run" prompt="帮我写一篇 Motionary 18 的开发日志" stages="读旧文章:3:reading|翻提交记录:3:searching|列提纲:3:typing|起草正文:5:typing|存为草稿:2:sending" autoplay loop done-label="已存为草稿"></mo-agent-run>
  <p class="mo18-mcp__note small">演示动画，不会真的写文章</p>
</section></mo-border-beam>`,
  );
}

/** 文章页文末：读完放个小烟花（冰蓝 / 钴蓝 / 白） */
function postCelebrate(root: ParentNode): void {
  if (document.documentElement.dataset.page !== 'post') return;
  const body = root.querySelector('#post-body');
  if (!body || root.querySelector('.mo18-done')) return;
  body.insertAdjacentHTML(
    'afterend',
    `<aside class="mo18-done" aria-label="读完了"><p class="mo18-done__t">读完了，给自己放个小烟花</p><mo-celebrate value="3" levels="轻轻|开心|派对|狂欢|拉满" label="强度" button-label="庆祝" colors="#ffffff #cfe6ff #7cc4ff #3b82f6 #1d4ed8"></mo-celebrate></aside>`,
  );
}

/** 归档页头部：近半年的写作热力图 */
function archiveHeat(root: ParentNode, site: SiteData): void {
  if (document.documentElement.dataset.page !== 'archives') return;
  const head = root.querySelector('.head-tile .head-tile__body');
  if (!head || root.querySelector('.mo18-heat')) return;
  const dates = site.posts.filter((p) => p.status === 'published').map((p) => p.publishedAt ?? p.createdAt);
  const end = new Date();
  const start = heatStart(end, 26);
  const values = dailyCounts(dates, start, end);
  const dark = document.documentElement.dataset.theme === 'dark';
  const colors = dark ? '#1b2433,#1e3a5f,#1d4ed8,#3b82f6,#7cc4ff' : '#eef4ff,#cfe6ff,#7cc4ff,#3b82f6,#1d4ed8';
  head.insertAdjacentHTML(
    'afterend',
    `<div class="mo18-heat mo18-side"><p class="mo18-heat__t small">近半年写作</p><mo-heatmap start="${ymd(start)}" values="${values.join(',')}" label="近半年每天发布的文章数" unit="篇" colors="${colors}"></mo-heatmap></div>`,
  );
}

/** 标签页头部：最常用的标签做成浮动标签云（链接到原来的标签页） */
function tagCloud(root: ParentNode): void {
  if (document.documentElement.dataset.page !== 'tags') return;
  const head = root.querySelector('.head-tile');
  if (!head || root.querySelector('.mo18-cloud')) return;
  const pills = [...root.querySelectorAll<HTMLAnchorElement>('.tag-cloud a.tag-pill')]
    .map((a) => ({ href: a.getAttribute('href') ?? '#', name: (a.firstChild?.textContent ?? '').trim(), n: Number(a.querySelector('sup')?.textContent ?? '1') || 1 }))
    .filter((p) => p.name)
    .sort((a, b) => b.n - a.n)
    .slice(0, 14);
  if (pills.length < 3) return;
  head.insertAdjacentHTML(
    'beforeend',
    `<mo-tag-cloud class="mo18-cloud mo18-side" label="常用标签" min-size="13" max-size="30">${pills.map((p) => `<a href="${esc(p.href)}" data-weight="${p.n}">${esc(p.name)}</a>`).join('')}</mo-tag-cloud>`,
  );
}

/** 404：小兔子空状态 + 玻璃「返回首页」 */
function notFound(root: ParentNode): void {
  if (document.documentElement.dataset.page !== 'notfound') return;
  const check = root.querySelector<HTMLElement>('.state > usa-check');
  if (check && !root.querySelector('.mo18-bunny')) {
    void swapIn(check, 'mo-bunny-state', `<mo-bunny-state class="mo18-bunny" state="empty" label="这里什么也没有" size="120"></mo-bunny-state>`);
  }
  const home = root.querySelector<HTMLAnchorElement>('.state > a.btn:not([data-mo18-swapped])');
  if (home) void swapIn(home, 'mo-glass-button', `<mo-glass-button class="mo18-home" material="tinted" color="#2563eb" ink="#ffffff" icon="arrow" icon-position="end" label="返回首页" href="${esc(home.getAttribute('href') ?? '/')}"></mo-glass-button>`);
}

/** 关于页：头部一个冰蓝线框地球，正文下面加一格「动效橱窗」（全部来自 Motionary 18，可以玩） */
function aboutShelf(root: ParentNode, site: SiteData): void {
  if (document.documentElement.dataset.page !== 'about') return;
  const head = root.querySelector('.head-tile');
  if (head && !root.querySelector('.mo18-globe')) {
    head.insertAdjacentHTML('beforeend', `<mo-light-loader class="mo18-globe" name="globe" tint="ice" size="150" label="" bare></mo-light-loader>`);
  }
  const bento = root.querySelector('.about-bio')?.closest('.bento');
  if (!bento || root.querySelector('.mo18-shelf')) return;
  const pub = site.posts.filter((p) => p.status === 'published');
  const posts = Math.max(site.total ?? 0, pub.length);
  const m = monthlyCounts(pub.map((p) => p.publishedAt ?? p.createdAt), new Date(), 7);
  bento.insertAdjacentHTML(
    'afterend',
    `<section class="bento mo18-shelf-wrap"><div class="tile tile--full mo18-shelf" aria-labelledby="mo18-shelf-h">
  <header class="mo18-shelf__head"><h2 class="sec-head__title" id="mo18-shelf-h">动效橱窗</h2><p class="small">这个博客的动画都来自我写的 Motionary 18。下面这些可以直接玩。</p></header>
  <div class="mo18-shelf__grid">
    <figure><mo-tick-gauge value="${posts}" max="${Math.max(10, Math.ceil(posts / 10) * 10)}" label="已发文章" unit="篇" bars="${m.counts.join('|')}" days="${m.labels.join('|')}"></mo-tick-gauge><figcaption>刻度表 · 近 7 个月</figcaption></figure>
    <figure><mo-jelly-switch label="开关" checked></mo-jelly-switch><figcaption>果冻开关</figcaption></figure>
    <figure><mo-drop-control value="3" max="8" label="一滴一滴" unit="滴"></mo-drop-control><figcaption>点一下加一滴</figcaption></figure>
    <figure><mo-cable-connect label="已连接" idle-label="把插头拖进插座"></mo-cable-connect><figcaption>拖动插头</figcaption></figure>
    <figure><mo-peel-button label="撕开贴膜" done-label="好了"></mo-peel-button><figcaption>拖角撕膜</figcaption></figure>
    <figure><mo-line-loop name="typing" label="写作中" size="96"></mo-line-loop><figcaption>线条循环</figcaption></figure>
    <figure><mo-line-loop name="sailing" label="出发" size="96"></mo-line-loop><figcaption>线条循环</figcaption></figure>
    <figure><mo-moment-tile name="comment" theme="light" label="点一下" size="96"></mo-moment-tile><figcaption>按一下</figcaption></figure>
  </div>
</div></section>`,
  );
}

/** 开源项目页的试玩区（#lab）：组件由 defineNear 注册；3D 小场景快进入视口时再加载 lab3d.ts */
function projectLab(root: ParentNode): void {
  const host = root.querySelector<HTMLElement>('.js-lab3d');
  if (!host || host.dataset.mounted) return;
  host.dataset.mounted = '1';
  whenNear(host, () => {
    import('./lab3d')
      .then((m) => {
        if (host.isConnected) m.mountLab3d(host);
      })
      .catch((err: unknown) => {
        delete host.dataset.mounted;
        console.warn('[mo18] 3D 小场景加载失败', err);
      });
  });
}

/** 页脚（只加一次）：玻璃「回到顶部」，压在雪山图上 */
function footer(): void {
  const f = document.querySelector('.footer');
  if (!f || f.querySelector('.mo18-foot')) return;
  const quote = f.querySelector('.footer__quote');
  quote?.insertAdjacentHTML('afterbegin', `<div class="mo18-foot"><mo-glass-button class="mo18-top" material="clear" size="sm" label="回到顶部 ↑"></mo-glass-button></div>`);
  f.querySelector('.mo18-top')?.addEventListener('usa:press', () => {
    const smooth = document.documentElement.dataset.motion !== 'off';
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  });
  defineNear(f);
}

/** 每次画完页面调用（main.ts afterPaint 之后，空闲时） */
/** 1.113 作品展示：唱片箱、3D 世界、渲染图的日夜切换。都是访客自己点了才动，所以关掉动效也照样能用 */
function showcase(root: ParentNode): void {
  const host = root.querySelector<HTMLElement>('.js-show');
  if (!host || host.dataset.mounted) return;
  host.dataset.mounted = '1';
  whenNear(host, () => {
    import('./showcase-client')
      .then((m) => {
        if (host.isConnected) m.mountShowcase(host);
      })
      .catch((err: unknown) => {
        delete host.dataset.mounted;
        console.warn('[mo18] 作品展示加载失败', err);
      });
  });
}

export function enhance(root: HTMLElement, site: SiteData): void {
  showcase(root);
  if (!motionOn()) return;
  footer();
  heroGlass(root);
  statOdometers(root);
  mcpDesk(root);
  postCelebrate(root);
  archiveHeat(root, site);
  tagCloud(root);
  notFound(root);
  aboutShelf(root, site);
  projectLab(root);
  defineNear(root);
}

// ---------------------------------------------------------------- 提示消息

type Toaster = { success(m: string, o?: object): string; error(m: string, o?: object): string; info(m: string, o?: object): string; warning(m: string, o?: object): string };
let glassToast: Toaster | null = null;
let toastLoading: Promise<void> | null = null;
/** 玻璃提示用页面自己的提示架（元素的 toast 属性）；不从 motionary/components/widgets 取，那个入口会把全部组件打进来 */
function loadToaster(): Promise<void> {
  return (toastLoading ??= need('mo-glass-toaster')
    .then((ok) => {
      if (!ok) throw new Error('glass toaster');
      let el = document.querySelector<HTMLElement & { toast?: Toaster }>('[data-mo-page-toaster]');
      if (!el) {
        // 用 createElement 拿住引用：组件挂上后会把自己挪到页面别处
        el = Object.assign(document.createElement('mo-glass-toaster'), { className: 'mo18-toaster' }) as HTMLElement & { toast?: Toaster };
        el.setAttribute('data-mo-page-toaster', '');
        el.setAttribute('position', 'bottom-center');
        el.setAttribute('label', '通知');
        document.body.append(el);
      }
      if (!el.toast) throw new Error('glass toaster queue');
      glassToast = el.toast;
    })
    .catch((err: unknown) => {
      toastLoading = null;
      console.warn('[mo18] 玻璃提示暂不可用，改用原来的提示', err);
    }));
}

/**
 * 液态玻璃提示。玻璃组件 600ms 内到不了就返回 false，调用方退回原来的提示；
 * 无论如何都在后台加载，下一次就能用上。
 */
export async function glassNotify(msg: string, type: 'success' | 'error' | 'info' | 'warning', duration: number): Promise<boolean> {
  if (!motionOn()) return false;
  if (!glassToast) {
    const ready = await Promise.race([loadToaster().then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 600))]);
    if (!ready || !glassToast) return false;
  }
  (glassToast as Toaster)[type](msg, { duration });
  return true;
}
