/**
 * L99 / v1.99.0 经验帖（按需加载）：详情页「有用」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你清单里的经验帖。
 * 有用清单只记在本机（键 ck:howto:saves），没有网络请求。
 */
import { parseSaves, toggleSave, saveChip, saveLine } from '@blog/core/howto-core';
import { store } from './ck-store';

export const SAVE_KEY = 'ck:howto:saves';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-ht-want]');
  const line = box.querySelector<HTMLElement>('[data-ht-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-ht-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseSaves(store.get(SAVE_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消有用' : '有用';
    line.textContent = saveLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-ht-toggle]')) store.set(SAVE_KEY, JSON.stringify(toggleSave(parseSaves(store.get(SAVE_KEY)), slug)));
    else if (t.closest('[data-ht-clear]')) store.set(SAVE_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseSaves(store.get(SAVE_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-ht-chip]')) {
    const text = saveChip(w, el.dataset.htChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-howto], [data-howtoitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.howtoitem !== undefined) bindItem(box, box.dataset.howtoitem);
    else bindBoard(box);
  }
}
