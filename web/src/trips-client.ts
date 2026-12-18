/**
 * L103 / v1.103.0 小账（按需加载）：详情页「收藏」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你清单里的小账。
 * 收藏清单只记在本机（键 ck:trips:saves），没有网络请求。
 */
import { parseSaves, toggleSave, saveChip, saveLine } from '@blog/core/trips-core';
import { store } from './ck-store';

export const SAVE_KEY = 'ck:trips:saves';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-tp-want]');
  const line = box.querySelector<HTMLElement>('[data-tp-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-tp-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseSaves(store.get(SAVE_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消收藏' : '收藏';
    line.textContent = saveLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-tp-toggle]')) store.set(SAVE_KEY, JSON.stringify(toggleSave(parseSaves(store.get(SAVE_KEY)), slug)));
    else if (t.closest('[data-tp-clear]')) store.set(SAVE_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseSaves(store.get(SAVE_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-tp-chip]')) {
    const text = saveChip(w, el.dataset.tpChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-trips], [data-tripsitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.tripsitem !== undefined) bindItem(box, box.dataset.tripsitem);
    else bindBoard(box);
  }
}
