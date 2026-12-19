/**
 * 能玩的演示（2026-12）· 3D 小场景：浮空仙山。
 *
 * 一个几百行的小渲染器，只用 Canvas 2D：平面着色的三角形 + 画家算法排序 + 透视投影，不依赖 three.js，
 * 只在开源项目页的试玩区快进入视口时才加载（mo18.ts → import('./lab3d')），不进首屏。
 * - 拖动（鼠标 / 触摸）或方向键旋转；松手后带一点惯性，然后回到缓慢自转；
 * - 主岛跟着整页 5.5 秒的呼吸轻轻起伏，小浮岛绕着转，光点慢慢往上飘；
 * - 「减少动态效果」时只画静止的一帧（还可以拖）；离开视口或标签页隐藏时停帧。
 * 纯几何部分（buildScene / project）导出给单元测试。
 */

export type Vec = [number, number, number];
export interface Face {
  v: [Vec, Vec, Vec];
  /** 基础颜色 [r, g, b]（0–255） */
  c: [number, number, number];
  /** 所属物体：0 主岛，1.. 小浮岛（会绕主岛转） */
  o: number;
}

// ---------------------------------------------------------------- 几何
/** 确定的伪随机（同一个种子每次一样，场景每次长得一样） */
function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const STONE: [number, number, number] = [216, 222, 230];
const ROCK: [number, number, number] = [128, 140, 158];
const ROCK_DEEP: [number, number, number] = [96, 108, 128];
const COBALT: [number, number, number] = [37, 99, 235];
const ICE: [number, number, number] = [124, 196, 255];
const PILLAR: [number, number, number] = [246, 247, 250];
const MOSS: [number, number, number] = [176, 196, 182];

function tri(out: Face[], a: Vec, b: Vec, c: Vec, col: [number, number, number], o: number): void {
  out.push({ v: [a, b, c], c: col, o });
}
function quad(out: Face[], a: Vec, b: Vec, c: Vec, d: Vec, col: [number, number, number], o: number): void {
  tri(out, a, b, c, col, o);
  tri(out, a, c, d, col, o);
}

/** 让 out[from..] 的三角形都朝外（法线背离 center）：背面剔除要靠这个，不用操心手写的顶点顺序 */
function orient(out: Face[], from: number, center: Vec): void {
  for (let i = from; i < out.length; i++) {
    const f = out[i]!;
    const [a, b, c] = f.v;
    const u: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w: Vec = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: Vec = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const m: Vec = [(a[0] + b[0] + c[0]) / 3 - center[0], (a[1] + b[1] + c[1]) / 3 - center[1], (a[2] + b[2] + c[2]) / 3 - center[2]];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) f.v = [a, c, b];
  }
}

/** 浮岛：平顶 + 向下收成尖的嶙峋石底 */
function island(out: Face[], o: number, cx: number, cy: number, cz: number, r: number, seed: number): void {
  const from = out.length;
  const R = rand(seed);
  const n = 14;
  const rings: { r: number; y: number; j: number }[] = [
    { r: 1, y: 0, j: 0.06 },
    { r: 0.78, y: -0.42, j: 0.14 },
    { r: 0.46, y: -0.95, j: 0.12 },
    { r: 0.18, y: -1.38, j: 0.06 },
  ];
  const pts: Vec[][] = rings.map((ring) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + (R() - 0.5) * 0.12;
      const rr = ring.r * (1 + (R() - 0.5) * ring.j * 2);
      return [cx + Math.cos(a) * rr * r, cy + (ring.y + (ring.y ? (R() - 0.5) * 0.12 : 0)) * r, cz + Math.sin(a) * rr * r] as Vec;
    }),
  );
  const top: Vec = [cx, cy + 0.03 * r, cz];
  const tip: Vec = [cx + (R() - 0.5) * 0.1 * r, cy - 1.75 * r, cz + (R() - 0.5) * 0.1 * r];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // 顶面：外圈一圈苔色，中间石色
    tri(out, top, pts[0]![j]!, pts[0]![i]!, R() < 0.3 ? MOSS : STONE, o);
    for (let k = 0; k < rings.length - 1; k++) quad(out, pts[k]![i]!, pts[k]![j]!, pts[k + 1]![j]!, pts[k + 1]![i]!, k < 1 ? ROCK : ROCK_DEEP, o);
    tri(out, pts[rings.length - 1]![i]!, pts[rings.length - 1]![j]!, tip, ROCK_DEEP, o);
  }
  orient(out, from, [cx, cy - 0.5 * r, cz]);
}

/** 长方体（x0..x1, y0..y1, z0..z1） */
function box(out: Face[], o: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: [number, number, number]): void {
  const from = out.length;
  const p = (x: number, y: number, z: number): Vec => [x, y, z];
  quad(out, p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), col, o); // 顶
  quad(out, p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), col, o); // 底
  quad(out, p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), col, o); // 前
  quad(out, p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), col, o); // 后
  quad(out, p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), col, o); // 左
  quad(out, p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), col, o); // 右
  orient(out, from, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
}

/** 飞檐屋顶：四角往外翘的四棱锥，底下一圈檐口 */
function roof(out: Face[], o: number, y: number, half: number, h: number, col: [number, number, number]): void {
  const lift = h * 0.28;
  const c: Vec[] = [
    [-half, y + lift, -half],
    [half, y + lift, -half],
    [half, y + lift, half],
    [-half, y + lift, half],
  ];
  const m: Vec[] = [
    [0, y, -half * 0.92],
    [half * 0.92, y, 0],
    [0, y, half * 0.92],
    [-half * 0.92, y, 0],
  ];
  const apex: Vec = [0, y + h, 0];
  for (let i = 0; i < 4; i++) {
    const a = c[i]!;
    const b = c[(i + 1) % 4]!;
    const mid = m[i]!;
    let from = out.length;
    tri(out, a, mid, apex, col, o);
    tri(out, mid, b, apex, col, o);
    orient(out, from, [0, y, 0]);
    // 檐口下沿（从下往上看得到）
    from = out.length;
    tri(out, mid, a, [0, y - 0.01, 0], ROCK_DEEP, o);
    tri(out, b, mid, [0, y - 0.01, 0], ROCK_DEEP, o);
    orient(out, from, [0, y + lift + 0.4, 0]);
  }
}

/** 山顶的亭子：台基、四根柱子、两层飞檐 */
function pavilion(out: Face[], o: number): void {
  box(out, o, -0.42, 0.02, -0.42, 0.42, 0.1, 0.42, STONE);
  for (const [x, z] of [
    [-0.3, -0.3],
    [0.3, -0.3],
    [0.3, 0.3],
    [-0.3, 0.3],
  ] as const)
    box(out, o, x - 0.035, 0.1, z - 0.035, x + 0.035, 0.5, z + 0.035, PILLAR);
  roof(out, o, 0.5, 0.52, 0.26, COBALT);
  box(out, o, -0.16, 0.66, -0.16, 0.16, 0.78, 0.16, PILLAR);
  roof(out, o, 0.78, 0.3, 0.22, ICE);
}

/** 整个场景：主岛 + 亭子 + 三座小浮岛（o = 1..3，绕主岛转） */
export function buildScene(): Face[] {
  const out: Face[] = [];
  island(out, 0, 0, 0, 0, 1.25, 7);
  pavilion(out, 0);
  island(out, 1, 0, 0, 0, 0.34, 11);
  island(out, 2, 0, 0, 0, 0.24, 19);
  island(out, 3, 0, 0, 0, 0.18, 23);
  return out;
}

/** 小浮岛的轨道：半径、高度、角速度（弧度 / 秒）、起始角 */
export const ORBITS: readonly { r: number; y: number; w: number; a: number }[] = [
  { r: 2.25, y: 0.35, w: 0.16, a: 0.4 },
  { r: 1.95, y: -0.55, w: -0.22, a: 2.6 },
  { r: 2.6, y: -0.1, w: 0.12, a: 4.4 },
];

// ---------------------------------------------------------------- 投影
export interface Cam {
  yaw: number;
  pitch: number;
  /** 相机到原点的距离 */
  dist: number;
  /** 焦距（像素） */
  f: number;
  cx: number;
  cy: number;
}
/** 世界坐标 → 观察坐标（先绕 Y 转 yaw，再绕 X 转 pitch） */
export function view(p: Vec, cam: Cam): Vec {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const x1 = p[0] * cy + p[2] * sy;
  const z1 = -p[0] * sy + p[2] * cy;
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  return [x1, p[1] * cp - z1 * sp, p[1] * sp + z1 * cp];
}
/** 观察坐标 → 屏幕坐标 [x, y, 深度]；深度越大越远 */
export function project(v: Vec, cam: Cam): Vec {
  const d = Math.max(0.1, cam.dist - v[2]);
  const k = cam.f / d;
  return [cam.cx + v[0] * k, cam.cy - v[1] * k, d];
}

// ---------------------------------------------------------------- 绘制
interface Mote {
  a: number;
  r: number;
  y: number;
  s: number;
}

const BREATH = 5.5;
const LIGHT: Vec = norm([-0.45, 0.8, 0.55]);
function norm(v: Vec): Vec {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** 把场景挂到 host 里；返回停止函数 */
export function mountLab3d(host: HTMLElement): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'lab3d';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', host.getAttribute('aria-label') ?? '3D 小场景');
  host.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    host.innerHTML = '<p class="lab__wait muted small">这个浏览器画不了 Canvas。</p>';
    return () => {};
  }
  const faces = buildScene();
  const R = rand(5);
  const motes: Mote[] = Array.from({ length: 36 }, () => ({ a: R() * Math.PI * 2, r: 0.6 + R() * 2.2, y: -1.8 + R() * 3.2, s: 0.05 + R() * 0.12 }));
  const clouds = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + R() * 0.5, r: 2.4 + R() * 1.1, y: -1.2 - R() * 0.9, s: 0.55 + R() * 0.5 }));
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cam: Cam = { yaw: 0.6, pitch: 0.32, dist: 7.2, f: 400, cx: 0, cy: 0 };
  let w = 0;
  let h = 0;
  let dpr = 1;
  const size = () => {
    const box = host.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(200, box.width);
    h = Math.max(200, box.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    cam.f = Math.min(w, h) * 1.3;
    cam.cx = w / 2;
    cam.cy = h * 0.47;
  };

  const dark = () => document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);

  let t = 0;
  const draw = () => {
    const night = dark();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (night) {
      g.addColorStop(0, '#050608');
      g.addColorStop(1, '#0d1a2e');
    } else {
      g.addColorStop(0, '#f8f9fb');
      g.addColorStop(1, '#dcecff');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const breath = Math.sin((t / BREATH) * Math.PI * 2);
    const lightBoost = 1 + breath * 0.03;
    type Item = { d: number; draw: () => void };
    const items: Item[] = [];

    // 物体的位移：主岛呼吸起伏，小浮岛绕轨道转并上下浮
    const offs: Vec[] = [[0, breath * 0.05, 0]];
    ORBITS.forEach((o, i) => {
      const a = o.a + t * o.w;
      offs.push([Math.cos(a) * o.r, o.y + Math.sin(t * 0.7 + i) * 0.08, Math.sin(a) * o.r]);
    });

    for (const f of faces) {
      const off = offs[f.o]!;
      const v = f.v.map((p) => view([p[0] + off[0], p[1] + off[1], p[2] + off[2]], cam)) as [Vec, Vec, Vec];
      // 法线（观察坐标）
      const ux = v[1][0] - v[0][0];
      const uy = v[1][1] - v[0][1];
      const uz = v[1][2] - v[0][2];
      const vx = v[2][0] - v[0][0];
      const vy = v[2][1] - v[0][1];
      const vz = v[2][2] - v[0][2];
      const n = norm([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]);
      // 背面剔除：法线背对相机就不画
      const toCam: Vec = [-v[0][0], -v[0][1], cam.dist - v[0][2]];
      if (n[0] * toCam[0] + n[1] * toCam[1] + n[2] * toCam[2] <= 0) continue;
      const lit = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      const k = (0.6 + 0.5 * lit) * lightBoost * (night ? 0.78 : 1);
      const col = `rgb(${Math.min(255, f.c[0] * k) | 0},${Math.min(255, f.c[1] * k) | 0},${Math.min(255, f.c[2] * k) | 0})`;
      const s = v.map((p) => project(p, cam));
      items.push({
        d: (s[0]![2] + s[1]![2] + s[2]![2]) / 3,
        draw: () => {
          ctx.beginPath();
          ctx.moveTo(s[0]![0], s[0]![1]);
          ctx.lineTo(s[1]![0], s[1]![1]);
          ctx.lineTo(s[2]![0], s[2]![1]);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.strokeStyle = col;
          ctx.lineWidth = 0.7;
          ctx.fill();
          ctx.stroke();
        },
      });
    }

    // 云：柔和的圆，跟三角形一起按深度排序
    for (const c of clouds) {
      const a = c.a + t * 0.03;
      const v = view([Math.cos(a) * c.r, c.y + breath * 0.03, Math.sin(a) * c.r], cam);
      const p = project(v, cam);
      const rad = (c.s * cam.f) / p[2];
      items.push({
        d: p[2],
        draw: () => {
          const gr = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad);
          const base = night ? '160,190,230' : '255,255,255';
          gr.addColorStop(0, `rgba(${base},${night ? 0.22 : 0.85})`);
          gr.addColorStop(1, `rgba(${base},0)`);
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.ellipse(p[0], p[1], rad * 1.6, rad * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }

    // 往上飘的光点
    for (const m of motes) {
      const y = ((m.y + t * m.s + 1.8) % 3.4) - 1.8;
      const v = view([Math.cos(m.a + t * 0.05) * m.r, y, Math.sin(m.a + t * 0.05) * m.r], cam);
      const p = project(v, cam);
      const fade = Math.sin(((y + 1.8) / 3.4) * Math.PI);
      items.push({
        d: p[2],
        draw: () => {
          ctx.fillStyle = `rgba(${night ? '124,196,255' : '37,99,235'},${(0.15 + 0.55 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p[0], p[1], Math.max(0.8, 9 / p[2]), 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }

    items.sort((a, b) => b.d - a.d);
    for (const it of items) it.draw();
  };

  // ---------------------------------------------------------------- 交互
  let vel = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let idleSince = 0;
  const clampPitch = (p: number) => Math.min(0.85, Math.max(-0.15, p));
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    vel = 0;
    canvas.setPointerCapture(e.pointerId);
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    cam.yaw += dx * 0.008;
    cam.pitch = clampPitch(cam.pitch + dy * 0.006);
    vel = dx * 0.008;
    if (reduce) draw();
  });
  const up = () => {
    dragging = false;
    idleSince = t;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', (e) => {
    const step = 0.12;
    if (e.key === 'ArrowLeft') cam.yaw -= step;
    else if (e.key === 'ArrowRight') cam.yaw += step;
    else if (e.key === 'ArrowUp') cam.pitch = clampPitch(cam.pitch - step);
    else if (e.key === 'ArrowDown') cam.pitch = clampPitch(cam.pitch + step);
    else return;
    e.preventDefault();
    idleSince = t;
    vel = 0;
    draw();
  });

  // ---------------------------------------------------------------- 循环
  let raf = 0;
  let last = 0;
  let visible = true;
  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    if (!dragging) {
      // 惯性慢慢减下去，3 秒后回到缓慢自转
      vel *= 0.94;
      cam.yaw += vel + (t - idleSince > 3 ? dt * 0.12 : 0);
    }
    draw();
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (reduce || raf || !visible || document.hidden) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };

  size();
  draw();
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (size(), draw())) : null;
  ro?.observe(host);
  const io =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => {
          visible = entries.some((x) => x.isIntersecting);
          if (visible) wake();
        })
      : null;
  io?.observe(host);
  const onVis = () => (document.hidden ? undefined : wake());
  document.addEventListener('visibilitychange', onVis);
  wake();

  return () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    visible = false;
    ro?.disconnect();
    io?.disconnect();
    document.removeEventListener('visibilitychange', onVis);
  };
}
