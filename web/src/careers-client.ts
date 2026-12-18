/**
 * L108 / v1.108.0 实习求职经验（按需加载）：详情页「收藏」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你清单里的实习求职经验。
 * 收藏清单只记在本机（键 ck:careers:saves），没有网络请求。
 */
import { parseSaves, toggleSave, saveChip, saveLine } from '@blog/core/careers-core';
import { store } from './ck-store';

export const SAVE_KEY = 'ck:careers:saves';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-cr-want]');
  const line = box.querySelector<HTMLElement>('[data-cr-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-cr-toggle]');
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
    if (t.closest('[data-cr-toggle]')) store.set(SAVE_KEY, JSON.stringify(toggleSave(parseSaves(store.get(SAVE_KEY)), slug)));
    else if (t.closest('[data-cr-clear]')) store.set(SAVE_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseSaves(store.get(SAVE_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-cr-chip]')) {
    const text = saveChip(w, el.dataset.crChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-careers], [data-careersitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.careersitem !== undefined) bindItem(box, box.dataset.careersitem);
    else bindBoard(box);
  }
}
