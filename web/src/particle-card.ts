/**
 * L81 / v1.81.0 粒子成员卡片（按需加载：只有 /members/ 列表里有头像、且没有开启「减少动态效果」时才加载）。
 * 平时：头像以黑白网点（halftone）显示——按网格取平均亮度，暗处点大、亮处点小（深色主题反相：亮处点大）；
 * 悬停 / 键盘聚焦 / 触屏第一次点按：粒子散开 → 长成彩色方块像素 → 收拢成完整彩色照片；离开时反向溶解回网点。
 * 卡片始终是普通链接，照片 <img> 一直在 canvas 下面：没有 JS、减少动态效果、没有 canvas 时直接看到静态照片。
 * 纯函数（采样、状态机）单独导出，便于单测。
 */

/** 最暗处圆点直径占格子的比例 */
export const MAX_FILL = 0.92;
/** 一次完整过渡的时长（毫秒） */
export const DURATION = 900;
/** 进度低于这个值算「散开」，之后是「长成像素」 */
export const SCATTER_END = 0.35;
/** 粒子延迟占总进度的比例（错开出场，更像粒子） */
const SPREAD = 0.4;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 相对亮度（Rec.709 权重），0–1 */
export const luma = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** 亮度 → 网点半径：面积与「墨量」成正比（开平方），最暗处直径 = 格子 × MAX_FILL；invert 时亮处点大（深色主题） */
export function dotRadius(l: number, cell: number, invert = false): number {
  const c = clamp01(l);
  const v = invert ? c : 1 - c;
  if (v <= 0) return 0;
  return (cell / 2) * MAX_FILL * Math.sqrt(v);
}

export interface Cell {
  x: number;
  y: number;
  l: number;
  r: number;
  g: number;
  b: number;
}
export interface Grid {
  cols: number;
  rows: number;
  cell: number;
  cells: Cell[];
}
/** 按 cell × cell 像素的格子取平均颜色与亮度；x / y 是格子中心 */
export function sampleGrid(img: { data: ArrayLike<number>; width: number; height: number }, cell: number): Grid {
  const cols = Math.floor(img.width / cell);
  const rows = Math.floor(img.height / cell);
  const cells: Cell[] = [];
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = cy * cell; y < (cy + 1) * cell; y++) {
        for (let x = cx * cell; x < (cx + 1) * cell; x++) {
          const i = (y * img.width + x) * 4;
          r += img.data[i]!; g += img.data[i + 1]!; b += img.data[i + 2]!; n++;
        }
      }
      r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
      cells.push({ x: cx * cell + cell / 2, y: cy * cell + cell / 2, l: luma(r, g, b), r, g, b });
    }
  }
  return { cols, rows, cell, cells };
}

/** 每个粒子确定的随机量（同一张卡片每次散开方向一致）：单位方向 dx/dy 与 0–1 的延迟 */
export function seeded(i: number, salt = 0): { dx: number; dy: number; delay: number } {
  let h = (Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 40503)) >>> 0;
  const next = () => {
    h ^= h << 13; h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
  const a = next() * Math.PI * 2;
  return { dx: Math.cos(a), dy: Math.sin(a), delay: next() };
}

export type Phase = 'idle' | 'scatter' | 'resolve' | 'photo' | 'dissolve';
export interface State {
  /** 0 = 网点，1 = 照片 */
  p: number;
  /** 1 走向照片，-1 走回网点，0 静止 */
  dir: -1 | 0 | 1;
}
export const initial = (): State => ({ p: 0, dir: 0 });
export function onEvent(s: State, ev: 'enter' | 'leave'): State {
  return { p: s.p, dir: ev === 'enter' ? 1 : -1 };
}
export function advance(s: State, dt: number): State {
  if (!s.dir) return s;
  const p = clamp01(s.p + (s.dir * dt) / DURATION);
  return { p, dir: (s.dir > 0 && p >= 1) || (s.dir < 0 && p <= 0) ? 0 : s.dir };
}
export function phaseOf(s: State): Phase {
  if (s.p <= 0) return 'idle';
  if (s.p >= 1) return 'photo';
  if (s.dir < 0) return 'dissolve';
  return s.p < SCATTER_END ? 'scatter' : 'resolve';
}
export const isSettled = (s: State) => s.dir === 0;
/** 粒子局部进度：整体进度扣掉自己的延迟 */
export const local = (p: number, delay: number) => clamp01((p - delay * SPREAD) / (1 - SPREAD));

/** 触屏：按下那一刻照片还没显出（也没在显出中）→ 这次点按只显出照片、不跳转。要在 pointerdown 时判断，因为随后的 focus 会先开始过渡 */
export const tapReveals = (atDown: State) => !(atDown.dir === 1 || atDown.p >= 1);

export const shouldAnimate = (o: { reducedMotion: boolean; canvas: boolean }) => !o.reducedMotion && o.canvas;

// ---------------- 浏览器部分 ----------------

type RGB = [number, number, number];
function parseColor(v: string, fb: RGB): RGB {
  const s = v.trim();
  const m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) {
    const n = parseInt(m[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const r = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(s);
  return r ? [Number(r[1]), Number(r[2]), Number(r[3])] : fb;
}
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';

interface Particle extends Cell {
  r0: number;
  dx: number;
  dy: number;
  delay: number;
}

class Card {
  s = initial();
  parts: Particle[] = [];
  cell = 6;
  w = 0;
  h = 0;
  raf = 0;
  last = 0;
  paper: RGB = [244, 241, 234];
  ink: RGB = [26, 26, 26];
  ctx: CanvasRenderingContext2D;
  constructor(
    readonly el: HTMLElement,
    readonly img: HTMLImageElement,
    readonly cv: HTMLCanvasElement,
    readonly salt: number,
  ) {
    this.ctx = cv.getContext('2d')!;
  }
  setup(): boolean {
    const rect = this.el.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (!w || !h || !this.img.naturalWidth) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = w; this.h = h;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cell = Math.max(5, Math.min(9, Math.round(w / 34)));
    const cols = Math.ceil(w / this.cell), rows = Math.ceil(h / this.cell);
    // 按 object-fit: cover 的裁切把照片缩到「每格一个像素」，浏览器缩放即平均
    const off = document.createElement('canvas');
    off.width = cols; off.height = rows;
    const o = off.getContext('2d', { willReadFrequently: true });
    if (!o) return false;
    const nw = this.img.naturalWidth, nh = this.img.naturalHeight;
    const k = Math.max((cols * this.cell) / nw, (rows * this.cell) / nh);
    const sw = (cols * this.cell) / k, sh = (rows * this.cell) / k;
    o.drawImage(this.img, (nw - sw) / 2, (nh - sh) / 2, sw, sh, 0, 0, cols, rows);
    let data: ImageData;
    try {
      data = o.getImageData(0, 0, cols, rows);
    } catch {
      return false; // 跨域图片：保持静态照片
    }
    const g = sampleGrid(data, 1);
    // 轻度拉伸亮度范围，让网点更有层次
    let lo = 1, hi = 0;
    for (const c of g.cells) { lo = Math.min(lo, c.l); hi = Math.max(hi, c.l); }
    const span = hi - lo > 0.05 ? hi - lo : 1;
    this.readColors();
    const dark = isDark();
    this.parts = g.cells.map((c, i) => {
      const l = clamp01((c.l - lo) / span);
      const sd = seeded(i, this.salt);
      return { ...c, l, x: (c.x - 0.5) * this.cell + this.cell / 2, y: (c.y - 0.5) * this.cell + this.cell / 2, r0: dotRadius(l, this.cell, dark), ...sd };
    });
    return true;
  }
  readColors(): void {
    const cs = getComputedStyle(this.el);
    this.paper = parseColor(cs.getPropertyValue('--mb-paper'), isDark() ? [28, 30, 34] : [244, 241, 234]);
    this.ink = parseColor(cs.getPropertyValue('--mb-ink'), isDark() ? [232, 228, 220] : [26, 26, 26]);
  }
  draw(): void {
    const { ctx, cell } = this;
    const p = this.s.p;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.fillStyle = `rgb(${this.paper[0]},${this.paper[1]},${this.paper[2]})`;
    ctx.fillRect(0, 0, this.w, this.h);
    const [ir, ig, ib] = this.ink;
    for (const q of this.parts) {
      const lp = local(p, q.delay);
      const bump = Math.sin(Math.PI * clamp01(lp / 0.6));
      const a = bump * cell * 2.4;
      const m = smooth(0.25, 0.85, lp);
      const x = q.x + q.dx * a, y = q.y + q.dy * a;
      const side = q.r0 * 2 + (cell + 0.6 - q.r0 * 2) * m;
      if (side < 0.3) continue;
      ctx.fillStyle = `rgb(${Math.round(ir + (q.r - ir) * m)},${Math.round(ig + (q.g - ig) * m)},${Math.round(ib + (q.b - ib) * m)})`;
      if (m < 0.4) {
        ctx.beginPath();
        ctx.arc(x, y, side / 2, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(x - side / 2, y - side / 2, side, side);
    }
    // 最后一段把画布淡出，露出下面真正的照片
    this.cv.style.opacity = String(1 - smooth(0.82, 1, p));
    this.el.dataset.pcPhase = phaseOf(this.s);
  }
  to(ev: 'enter' | 'leave'): void {
    const next = onEvent(this.s, ev);
    if (next.dir === this.s.dir) return;
    this.s = next;
    this.el.classList.toggle('is-on', ev === 'enter');
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }
  tick = (t: number): void => {
    this.raf = 0;
    if (!this.el.isConnected) return;
    this.s = advance(this.s, Math.min(t - this.last, 64));
    this.last = t;
    this.draw();
    if (!isSettled(this.s)) this.raf = requestAnimationFrame(this.tick);
  };
  redraw(): void {
    if (this.setup()) this.draw();
  }
}

/**
 * 给 root 里的 [data-pc] 头像加上粒子效果；返回启用的卡片数。
 * 减少动态效果或不支持 canvas 2D 时什么都不做（静态照片保持原样）。
 */
export function bind(root: ParentNode, opts: { reducedMotion?: boolean } = {}): number {
  const reduced = opts.reducedMotion ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let canvas = false;
  try {
    canvas = !!document.createElement('canvas').getContext('2d');
  } catch {
    canvas = false;
  }
  if (!shouldAnimate({ reducedMotion: reduced, canvas })) return 0;
  const boxes = [...root.querySelectorAll<HTMLElement>('[data-pc]')].filter((b) => !b.dataset.pcBound);
  const cards: Card[] = [];
  const start = (box: HTMLElement, i: number) => {
    const img = box.querySelector<HTMLImageElement>('img');
    if (!img) return;
    const cv = document.createElement('canvas');
    cv.className = 'mb-photo__pc';
    cv.setAttribute('aria-hidden', 'true');
    const card = new Card(box, img, cv, i);
    const go = () => {
      box.append(cv);
      if (!card.setup()) {
        cv.remove();
        return;
      }
      card.draw();
      box.classList.add('is-pc');
      cards.push(card);
      wire(card);
    };
    if (img.complete && img.naturalWidth) go();
    else img.addEventListener('load', go, { once: true });
  };
  const wire = (card: Card) => {
    const a = card.el.closest('a') ?? card.el;
    let touched = false;
    let reveal = false;
    a.addEventListener('pointerenter', (e) => {
      if ((e as PointerEvent).pointerType !== 'touch') card.to('enter');
    });
    a.addEventListener('pointerleave', (e) => {
      if ((e as PointerEvent).pointerType !== 'touch') card.to('leave');
    });
    a.addEventListener('focus', () => card.to('enter'));
    a.addEventListener('blur', () => card.to('leave'));
    a.addEventListener('pointerdown', (e) => {
      touched = (e as PointerEvent).pointerType === 'touch';
      reveal = touched && tapReveals(card.s);
    });
    // 触屏：第一次点按先显出照片（不跳转），再点一次进入成员主页
    a.addEventListener('click', (e) => {
      if (!touched) return;
      touched = false;
      if (reveal) {
        reveal = false;
        e.preventDefault();
        for (const c of cards) if (c !== card) c.to('leave');
        card.to('enter');
      }
    });
  };
  for (const b of boxes) b.dataset.pcBound = '1';
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver(
      (es) => {
        for (const en of es) {
          if (!en.isIntersecting) continue;
          io.unobserve(en.target);
          start(en.target as HTMLElement, boxes.indexOf(en.target as HTMLElement));
        }
      },
      { rootMargin: '200px' },
    );
    for (const b of boxes) io.observe(b);
  } else boxes.forEach(start);
  // 主题切换 / 尺寸变化：重新采样
  new MutationObserver(() => cards.forEach((c) => c.redraw())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (typeof ResizeObserver === 'function') {
    let t = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(() => cards.forEach((c) => c.redraw()), 120);
    });
    for (const b of boxes) ro.observe(b);
  }
  // 触屏点到卡片以外：全部溶解回网点
  document.addEventListener('pointerdown', (e) => {
    for (const c of cards) if (!(c.el.closest('a') ?? c.el).contains(e.target as Node)) c.to('leave');
  });
  return boxes.length;
}
