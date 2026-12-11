/**
 * L90 / v1.90.0 年度回顾（按需加载）：详情页每件大事可点「我也在」，显示你在其中的件数与进度条，标记记在本机（键 ck:year:done）；
 * 列表页在卡片上显示你的标记数。没有网络请求。
 */
import { clearDone, doneChip, mineLine, parseDone, progress, toggleHighlight } from '@blog/core/year-core';
import { store } from './ck-store';

export const DONE_KEY = 'ck:year:done';

function bindYear(box: HTMLElement, slug: string): void {
  const prog = box.querySelector<HTMLElement>('[data-yr-prog]');
  const line = box.querySelector<HTMLElement>('[data-yr-line]');
  const bar = box.querySelector<HTMLProgressElement>('[data-yr-bar]');
  const highlights = [...box.querySelectorAll<HTMLElement>('[data-yr-highlight]')];
  if (!prog || !line || !bar || !highlights.length) return;
  const total = highlights.length;
  const paint = (): void => {
    const d = parseDone(store.get(DONE_KEY));
    const on = d[slug] ?? [];
    highlights.forEach((el, i) => {
      const box_ = el.querySelector<HTMLInputElement>('input[data-yr-box]');
      if (box_) box_.checked = on.includes(i);
      el.classList.toggle('is-done', on.includes(i));
    });
    const p = progress(d, slug, total);
    line.textContent = mineLine(p);
    bar.value = p.pct;
  };
  for (const l of box.querySelectorAll<HTMLElement>('.yr-check')) l.hidden = false;
  prog.hidden = false;
  paint();
  box.addEventListener('change', (ev) => {
    const t = ev.target as HTMLInputElement;
    if (!t.matches?.('input[data-yr-box]') || !box.contains(t)) return;
    store.set(DONE_KEY, JSON.stringify(toggleHighlight(parseDone(store.get(DONE_KEY)), slug, Number(t.dataset.yrBox), total)));
    paint();
  });
  box.addEventListener('click', (ev) => {
    if (!(ev.target as HTMLElement).closest('[data-yr-clear]')) return;
    store.set(DONE_KEY, JSON.stringify(clearDone(parseDone(store.get(DONE_KEY)), slug)));
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const d = parseDone(store.get(DONE_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-yr-chip]')) {
    const slug = el.dataset.yrChip ?? '';
    const text = doneChip(progress(d, slug, Number(el.dataset.total ?? 0)));
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-year], [data-yearitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.yearitem !== undefined) bindYear(box, box.dataset.yearitem);
    else bindBoard(box);
  }
}
