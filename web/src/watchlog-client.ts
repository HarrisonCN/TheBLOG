/**
 * L83 / v1.83.0 观影追剧记录（按需加载）：详情页的集数打卡格（剧集）或「我看过了」按钮（电影），列表页每部片子的追剧进度。
 * 已看集数只存在 localStorage（键 ck:watchlog:<slug>，读出时按总集数过滤，丢掉不合法的值）。没有网络请求，没有计时器。
 */
import { store } from './ck-store';
import { cleanWatched, progressLabel, toggleEpisode, type Kind } from '@blog/core/watchlog-core';

export const KEY = (slug: string): string => `ck:watchlog:${slug}`;
export function read(slug: string, total: number): number[] {
  try {
    return cleanWatched(JSON.parse(store.get(KEY(slug)) ?? '[]'), total);
  } catch {
    return [];
  }
}
const write = (slug: string, w: number[]): void => store.set(KEY(slug), w.length ? JSON.stringify(w) : null);

function bindDetail(box: HTMLElement): void {
  const slug = box.dataset.watchitem ?? '';
  const total = Number(box.dataset.total);
  const kind = (box.dataset.kind === 'movie' ? 'movie' : 'series') as Kind;
  const status = box.querySelector<HTMLElement>('[data-wl-progress]');
  if (!slug || !Number.isInteger(total) || total < 1 || !status) return;
  let w = read(slug, total);
  const paint = (): void => {
    status.textContent = progressLabel(w, total, kind);
  };
  if (kind === 'movie') {
    const b = box.querySelector<HTMLButtonElement>('[data-wl-seen]');
    if (!b) return;
    const sync = (): void => {
      b.setAttribute('aria-pressed', String(w.length > 0));
      b.textContent = w.length ? '看过了（再点一下取消）' : '我看过了';
      paint();
    };
    b.addEventListener('click', () => {
      w = toggleEpisode(w, 1, 1);
      write(slug, w);
      sync();
    });
    b.hidden = false;
    sync();
    return;
  }
  const ol = box.querySelector<HTMLElement>('[data-wl-eps]');
  if (!ol) return;
  const btns: HTMLButtonElement[] = [];
  for (let i = 1; i <= total; i++) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--sm';
    b.textContent = String(i);
    b.setAttribute('aria-label', `第 ${i} 集`);
    b.addEventListener('click', () => {
      w = toggleEpisode(w, i, total);
      write(slug, w);
      sync();
    });
    li.append(b);
    ol.append(li);
    btns.push(b);
  }
  const sync = (): void => {
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(w.includes(i + 1))));
    paint();
  };
  ol.hidden = false;
  sync();
}

function bindList(box: HTMLElement): void {
  for (const li of box.querySelectorAll<HTMLElement>('.ck-card')) {
    const out = li.querySelector<HTMLElement>('[data-wl-prog]');
    const slug = li.dataset.slug ?? '';
    const total = Number(out?.dataset.total);
    if (!out || !slug || !Number.isInteger(total) || total < 1) continue;
    const w = read(slug, total);
    out.textContent = w.length ? progressLabel(w, total, out.dataset.kind === 'movie' ? 'movie' : 'series') : '';
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-watchlog], [data-watchitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.watchitem !== undefined) bindDetail(box);
    else bindList(box);
  }
}
