/**
 * 作品展示（1.113）的交互：唱片箱、两个 3D 世界的控制条、日落 / 夜晚的渲染图切换。
 * 由 mo18.ts 在展示区快进入视口时加载；3D 的代码和模型要等访客点「进去转转」才下载。
 */
import './showcase.css';
import { icon } from './icons';
import { mountCrate } from './record-crate';
import type { Viewer } from './model3d';

const still = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 同一时间只开一个世界，手机内存有限 */
let open: (() => void) | null = null;

export function mountShowcase(root: HTMLElement): void {
  root.classList.add('is-live');
  root.querySelectorAll<HTMLElement>('.js-crate').forEach(mountCrate);
  root.querySelectorAll<HTMLElement>('.js-world').forEach(mountWorld);
  root.querySelectorAll<HTMLElement>('.show__shots').forEach(dayNight);
}

/** 有夜晚版本的渲染图：一个开关一起换，两张叠着淡入淡出 */
function dayNight(list: HTMLElement): void {
  const pairs = [...list.querySelectorAll<HTMLImageElement>('img[data-alt-src]')];
  if (!pairs.length) return;
  const box = document.createElement('div');
  box.className = 'seg';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', '渲染图的时间');
  box.innerHTML = '<button type="button" aria-pressed="true">日落</button><button type="button" aria-pressed="false">夜晚</button>';
  box.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest('button');
    if (!b) return;
    const night = b === box.lastElementChild;
    [...box.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    for (const img of pairs) {
      if (night && !img.nextElementSibling?.matches('img')) {
        const n = img.cloneNode() as HTMLImageElement;
        n.src = img.dataset.altSrc!;
        n.alt = `${img.alt}（夜晚）`;
        n.className = 'is-night';
        img.after(n);
      }
    }
    requestAnimationFrame(() => requestAnimationFrame(() => list.classList.toggle('is-night', night)));
  });
  list.before(box);
}

function mountWorld(el: HTMLElement): void {
  const stage = el.querySelector<HTMLElement>('.w3__stage')!;
  const name = el.dataset.world as 'villa' | 'yukimi';
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'w3__go';
  const label = (t: string, sub = '') => (go.innerHTML = `${icon('box')}<span>${t}</span>${sub ? `<small>${sub}</small>` : ''}`);
  const size = { villa: '0.9 MB', yukimi: '1.9 MB' }[name];
  const reset = () => label('进去转转', `3D · ${size}`);
  reset();
  const msg = document.createElement('p');
  msg.className = 'w3__msg';
  msg.setAttribute('role', 'status');
  const bar = document.createElement('div');
  bar.className = 'w3__bar';
  bar.hidden = true;
  stage.append(go, msg);
  el.append(bar);
  let v: Viewer | null = null;
  let busy = false;

  const close = () => {
    v?.destroy();
    v = null;
    el.closest('dialog')?.close();
    el.classList.remove('is-3d');
    bar.hidden = true;
    go.hidden = false;
    busy = false;
    reset();
    if (open === close) open = null;
  };
  const full = () => {
    const inside = el.closest('dialog');
    if (inside) return inside.close();
    // 放进 <dialog>：不受祖先元素的变形和裁切影响，Esc 能退出，焦点也留在里面
    const d = document.createElement('dialog');
    d.className = 'w3-full';
    d.setAttribute('aria-label', '3D 世界');
    const mark = document.createComment('');
    el.before(mark);
    document.body.append(d);
    d.append(el);
    d.showModal();
    document.documentElement.classList.add('w3-lock');
    v?.free(true);
    fullB().innerHTML = `${icon('close')}<span>退出整屏</span>`;
    const back = () => {
      document.documentElement.classList.remove('w3-lock');
      if (mark.isConnected) mark.replaceWith(el);
      d.remove();
      v?.free(false);
      fullB().innerHTML = `${icon('zoom')}<span>整屏</span>`;
      if (el.isConnected) fullB().focus({ preventScroll: true });
      else close();
    };
    d.addEventListener('close', back, { once: true });
    addEventListener('popstate', () => d.close(), { once: true });
  };
  const fullB = () => bar.querySelector<HTMLElement>('.w3__full')!;

  go.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    msg.textContent = '';
    label('正在打开', '0%');
    try {
      const m = await import('./model3d');
      if (!m.canView()) throw new Error('unsupported');
      open?.();
      open = close;
      const w = m.WORLDS[name];
      v = await m.openWorld(
        stage,
        name,
        el.dataset.src!,
        still(),
        (p) => (go.querySelector('small')!.textContent = p < 1 ? `${Math.round(p * 100)}%` : '布置中'),
        () => {
          close();
          msg.textContent = '显存不够，3D 先关掉了，可以再点一次。';
        },
      );
      if (open !== close || !el.isConnected) return close();
      const names = name === 'villa' ? ['日落', '夜晚'] : ['黄昏', '雪夜'];
      bar.innerHTML = `<div class="w3__views" role="group" aria-label="站在哪里看">${w.views.map((x, i) => `<button type="button" data-v="${x.id}" aria-pressed="${i === 0}">${x.label}</button>`).join('')}</div>
<label class="w3__time"><span>${names[0]}</span><input type="range" min="0" max="100" value="0" aria-label="时间：从${names[0]}到${names[1]}"><span>${names[1]}</span></label><button type="button" class="w3__full">${icon('zoom')}<span>整屏</span></button>`;
      bar.hidden = false;
      go.hidden = true;
      el.classList.add('is-3d');
      msg.textContent = matchMedia('(pointer: coarse)').matches ? '左右拖动转视角，整屏后可以两指缩放' : '拖动转视角，也可以用方向键';
      setTimeout(() => el.classList.contains('is-3d') && (msg.textContent = ''), 4200);
    } catch (err) {
      console.warn('[showcase] 3D 打不开', err);
      close();
      msg.textContent = err instanceof Error && err.message === 'unsupported' ? '这个浏览器打不开 3D，可以先看下面的渲染图。' : '3D 没加载出来，可以再点一次，或先看下面的渲染图。';
    }
  });
  bar.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.classList.contains('w3__full')) return full();
    bar.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const jump = () => {
      v?.view(b.dataset.v!);
      stage.classList.remove('is-cut');
    };
    if (still()) return jump();
    stage.classList.add('is-cut');
    setTimeout(jump, 190);
  });
  bar.addEventListener('input', (ev) => {
    const i = ev.target as HTMLInputElement;
    i.style.setProperty('--p', `${i.value}%`);
    v?.time(Number(i.value) / 100);
  });
}
