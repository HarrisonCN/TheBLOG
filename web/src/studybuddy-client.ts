/**
 * L101 / v1.101.0 搭子帖（按需加载）：详情页「想约」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你清单里的搭子帖。
 * 想约清单只记在本机（键 ck:studybuddy:wants），没有网络请求。
 */
import { parseWants, toggleWant, wantChip, wantLine } from '@blog/core/studybuddy-core';
import { store } from './ck-store';

export const WANT_KEY = 'ck:studybuddy:wants';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-sb-want]');
  const line = box.querySelector<HTMLElement>('[data-sb-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-sb-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseWants(store.get(WANT_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消想约' : '想约';
    line.textContent = wantLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-sb-toggle]')) store.set(WANT_KEY, JSON.stringify(toggleWant(parseWants(store.get(WANT_KEY)), slug)));
    else if (t.closest('[data-sb-clear]')) store.set(WANT_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseWants(store.get(WANT_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-sb-chip]')) {
    const text = wantChip(w, el.dataset.sbChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-studybuddy], [data-studybuddyitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.studybuddyitem !== undefined) bindItem(box, box.dataset.studybuddyitem);
    else bindBoard(box);
  }
}
