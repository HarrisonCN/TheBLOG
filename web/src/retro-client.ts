/**
 * L98 / v1.98.0 每周复盘（按需加载）：详情页「收藏」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你收藏的复盘册。
 * 复盘收藏只记在本机（键 ck:retro:follows），没有网络请求。
 */
import { parseFollows, toggleFollow, followChip, followLine } from '@blog/core/retro-core';
import { store } from './ck-store';

export const FOLLOW_KEY = 'ck:retro:follows';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-rt-want]');
  const line = box.querySelector<HTMLElement>('[data-rt-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-rt-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseFollows(store.get(FOLLOW_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消收藏' : '收藏';
    line.textContent = followLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-rt-toggle]')) store.set(FOLLOW_KEY, JSON.stringify(toggleFollow(parseFollows(store.get(FOLLOW_KEY)), slug)));
    else if (t.closest('[data-rt-clear]')) store.set(FOLLOW_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseFollows(store.get(FOLLOW_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-rt-chip]')) {
    const text = followChip(w, el.dataset.rtChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-retro], [data-retroitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.retroitem !== undefined) bindItem(box, box.dataset.retroitem);
    else bindBoard(box);
  }
}
