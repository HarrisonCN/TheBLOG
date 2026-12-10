/**
 * L85 / v1.85.0 心愿墙（按需加载）：详情页「我来帮忙」认领只存在 localStorage（键 ck:wishes:<slug>）；
 * 列表页可「只看待实现」，认领过的心愿在卡片上标「你已认领」。没有网络请求。
 */
import { store } from './ck-store';

export const KEY = (slug: string): string => `ck:wishes:${slug}`;

function bindDetail(box: HTMLElement): void {
  const slug = box.dataset.wishitem ?? '';
  const b = box.querySelector<HTMLButtonElement>('[data-wi-claim]');
  if (!slug || !b) return;
  const note = box.querySelector<HTMLElement>('[data-wi-claimed]');
  const sync = (): void => {
    const on = store.get(KEY(slug)) === '1';
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? '已认领（再点取消）' : '我来帮忙';
    if (note) {
      note.hidden = !on;
      note.textContent = on ? '已记在你的浏览器里：别忘了和许愿人说一声。' : '';
    }
  };
  b.addEventListener('click', () => {
    store.set(KEY(slug), store.get(KEY(slug)) === '1' ? null : '1');
    sync();
  });
  b.hidden = false;
  sync();
}

function bindList(box: HTMLElement): void {
  const cards = [...box.querySelectorAll<HTMLElement>('.ck-card')];
  for (const c of cards) {
    const slug = c.dataset.slug ?? '';
    const el = c.querySelector<HTMLElement>('[data-wi-state]');
    if (slug && el && el.dataset.state === 'open' && store.get(KEY(slug)) === '1') el.textContent = '待实现 · 你已认领';
  }
  const f = box.querySelector<HTMLElement>('[data-wi-filter]');
  const cb = box.querySelector<HTMLInputElement>('[data-wi-open]');
  if (f && cb) {
    f.hidden = false;
    cb.addEventListener('change', () => {
      for (const c of cards) c.hidden = cb.checked && c.querySelector<HTMLElement>('[data-wi-state]')?.dataset.state !== 'open';
    });
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-wishes], [data-wishitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.wishitem !== undefined) bindDetail(box);
    else bindList(box);
  }
}
