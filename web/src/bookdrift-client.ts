/**
 * L96 / v1.96.0 图书漂流（按需加载）：详情页「我想接力」加入 / 取消、清空接力单，读出排在第几位；列表页在卡片上标出你想接力的书。
 * 接力单只记在本机（键 ck:bookdrift:wants），没有网络请求。
 */
import { parseWants, toggleWant, wantChip, wantLine } from '@blog/core/bookdrift-core';
import { store } from './ck-store';

export const WANT_KEY = 'ck:bookdrift:wants';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-dr-want]');
  const line = box.querySelector<HTMLElement>('[data-dr-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-dr-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseWants(store.get(WANT_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消接力' : '我想接力';
    line.textContent = wantLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-dr-toggle]')) store.set(WANT_KEY, JSON.stringify(toggleWant(parseWants(store.get(WANT_KEY)), slug)));
    else if (t.closest('[data-dr-clear]')) store.set(WANT_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseWants(store.get(WANT_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-dr-chip]')) {
    const text = wantChip(w, el.dataset.drChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-bookdrift], [data-bookdriftitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.bookdriftitem !== undefined) bindItem(box, box.dataset.bookdriftitem);
    else bindBoard(box);
  }
}
