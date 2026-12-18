/**
 * L102 / v1.102.0 歌单（按需加载）：详情页「收藏」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你清单里的歌单。
 * 收藏清单只记在本机（键 ck:playlists:saves），没有网络请求。
 */
import { parseSaves, toggleSave, saveChip, saveLine } from '@blog/core/playlists-core';
import { store } from './ck-store';

export const SAVE_KEY = 'ck:playlists:saves';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-pl-want]');
  const line = box.querySelector<HTMLElement>('[data-pl-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-pl-toggle]');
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
    if (t.closest('[data-pl-toggle]')) store.set(SAVE_KEY, JSON.stringify(toggleSave(parseSaves(store.get(SAVE_KEY)), slug)));
    else if (t.closest('[data-pl-clear]')) store.set(SAVE_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseSaves(store.get(SAVE_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-pl-chip]')) {
    const text = saveChip(w, el.dataset.plChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-playlists], [data-playlistsitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.playlistsitem !== undefined) bindItem(box, box.dataset.playlistsitem);
    else bindBoard(box);
  }
}
