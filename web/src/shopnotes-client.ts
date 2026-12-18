/**
 * L97 / v1.97.0 探店笔记（按需加载）：详情页「想去」加入 / 取消、清空清单，读出排在第几位；列表页在卡片上标出你想去的店。
 * 想去清单只记在本机（键 ck:shopnotes:wishes），没有网络请求。
 */
import { parseWishes, toggleWish, wishChip, wishLine } from '@blog/core/shopnotes-core';
import { store } from './ck-store';

export const WISH_KEY = 'ck:shopnotes:wishes';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-sn-want]');
  const line = box.querySelector<HTMLElement>('[data-sn-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-sn-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseWishes(store.get(WISH_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消想去' : '我想去';
    line.textContent = wishLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-sn-toggle]')) store.set(WISH_KEY, JSON.stringify(toggleWish(parseWishes(store.get(WISH_KEY)), slug)));
    else if (t.closest('[data-sn-clear]')) store.set(WISH_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseWishes(store.get(WISH_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-sn-chip]')) {
    const text = wishChip(w, el.dataset.snChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-shopnotes], [data-shopnoteitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.shopnoteitem !== undefined) bindItem(box, box.dataset.shopnoteitem);
    else bindBoard(box);
  }
}
