/**
 * L100 / v1.100.0 里程碑（按需加载）：详情页「鼓掌」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你清单里的里程碑。
 * 鼓掌清单只记在本机（键 ck:milestones:cheers），没有网络请求。
 */
import { parseCheers, toggleCheer, cheerChip, cheerLine } from '@blog/core/milestones-core';
import { store } from './ck-store';

export const CHEER_KEY = 'ck:milestones:cheers';

function bindItem(box: HTMLElement, slug: string): void {
  const panel = box.querySelector<HTMLElement>('[data-mw-want]');
  const line = box.querySelector<HTMLElement>('[data-mw-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-mw-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseCheers(store.get(CHEER_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消鼓掌' : '鼓掌';
    line.textContent = cheerLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-mw-toggle]')) store.set(CHEER_KEY, JSON.stringify(toggleCheer(parseCheers(store.get(CHEER_KEY)), slug)));
    else if (t.closest('[data-mw-clear]')) store.set(CHEER_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseCheers(store.get(CHEER_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-mw-chip]')) {
    const text = cheerChip(w, el.dataset.mwChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-milestones], [data-milestoneitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.milestoneitem !== undefined) bindItem(box, box.dataset.milestoneitem);
    else bindBoard(box);
  }
}
