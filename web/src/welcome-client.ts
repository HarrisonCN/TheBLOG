/**
 * L89 / v1.89.0 新人引导（按需加载）：详情页每步可勾选，显示完成进度、进度条与剩余时间，完成进度记在本机（键 ck:welcome:done）；
 * 列表页在卡片上显示你的完成进度。没有网络请求。
 */
import { clearDone, doneChip, parseDone, progress, progressLine, restMinutes, toggleStep } from '@blog/core/welcome-core';
import { store } from './ck-store';

export const DONE_KEY = 'ck:welcome:done';

function bindGuide(box: HTMLElement, slug: string): void {
  const prog = box.querySelector<HTMLElement>('[data-wl-prog]');
  const line = box.querySelector<HTMLElement>('[data-wl-line]');
  const bar = box.querySelector<HTMLProgressElement>('[data-wl-bar]');
  const steps = [...box.querySelectorAll<HTMLElement>('[data-wl-step]')];
  if (!prog || !line || !bar || !steps.length) return;
  const mins = steps.map((el) => Number(el.dataset.min ?? 0));
  const total = steps.length;
  const paint = (): void => {
    const d = parseDone(store.get(DONE_KEY));
    const on = d[slug] ?? [];
    steps.forEach((el, i) => {
      const box_ = el.querySelector<HTMLInputElement>('input[data-wl-box]');
      if (box_) box_.checked = on.includes(i);
      el.classList.toggle('is-done', on.includes(i));
    });
    const p = progress(d, slug, total);
    line.textContent = progressLine(p, restMinutes(mins.map((minutes) => ({ minutes })), on));
    bar.value = p.pct;
  };
  for (const l of box.querySelectorAll<HTMLElement>('.wl-check')) l.hidden = false;
  prog.hidden = false;
  paint();
  box.addEventListener('change', (ev) => {
    const t = ev.target as HTMLInputElement;
    if (!t.matches?.('input[data-wl-box]') || !box.contains(t)) return;
    store.set(DONE_KEY, JSON.stringify(toggleStep(parseDone(store.get(DONE_KEY)), slug, Number(t.dataset.wlBox), total)));
    paint();
  });
  box.addEventListener('click', (ev) => {
    if (!(ev.target as HTMLElement).closest('[data-wl-clear]')) return;
    store.set(DONE_KEY, JSON.stringify(clearDone(parseDone(store.get(DONE_KEY)), slug)));
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const d = parseDone(store.get(DONE_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-wl-chip]')) {
    const slug = el.dataset.wlChip ?? '';
    const text = doneChip(progress(d, slug, Number(el.dataset.total ?? 0)));
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-welcome], [data-welcomeitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.welcomeitem !== undefined) bindGuide(box, box.dataset.welcomeitem);
    else bindBoard(box);
  }
}
