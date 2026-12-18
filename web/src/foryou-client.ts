/**
 * L110 / v1.110.0 为你推荐（按需加载）：读本机的兴趣（ck:explore:interests）和逛过的栏目（ck:foryou:seen），
 * 在顶部生成「今日为你推荐」；点进推荐栏目会记一笔。只存在 localStorage，没有网络请求，没有计时器。
 */
import { store } from './ck-store';
import { INTEREST_KEY, SEEN_KEY, dayKey, markSeen, parseInterests, parseSeen, recommend } from '@blog/core/foryou-core';

const readJson = (k: string): unknown => {
  try {
    return JSON.parse(store.get(k) ?? 'null');
  } catch {
    return null;
  }
};

function bindBox(box: HTMLElement): void {
  const ol = box.querySelector<HTMLElement>('[data-fy-today]');
  const reset = box.querySelector<HTMLElement>('[data-fy-reset]');
  const clear = box.querySelector<HTMLButtonElement>('[data-fy-clear]');
  if (!ol) return;
  let seen = parseSeen(readJson(SEEN_KEY));
  const mine = parseInterests(readJson(INTEREST_KEY));
  const paint = () => {
    const picks = recommend(mine, seen, dayKey(new Date()), 3);
    const a = ol.ownerDocument.createElement('a');
    ol.replaceChildren(
      ...picks.map((p) => {
        const li = ol.ownerDocument.createElement('li');
        const link = a.cloneNode() as HTMLAnchorElement;
        const href = box.querySelector<HTMLAnchorElement>(`li[data-key="${p.key}"] a`)?.getAttribute('href') ?? p.path;
        link.className = 'chip chip--accent';
        link.href = href;
        link.textContent = p.label;
        link.dataset.key = p.key;
        li.append(link, ' ', Object.assign(ol.ownerDocument.createElement('span'), { className: 'small muted', textContent: seen.includes(p.key) ? '逛过了' : '还没逛过' }));
        return li;
      }),
    );
    ol.hidden = false;
    if (reset) reset.hidden = seen.length === 0;
  };
  box.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[data-key]');
    if (!t?.dataset.key) return;
    seen = markSeen(seen, t.dataset.key);
    store.set(SEEN_KEY, JSON.stringify(seen));
  });
  clear?.addEventListener('click', () => {
    seen = [];
    store.set(SEEN_KEY, null);
    paint();
  });
  paint();
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-foryou]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    bindBox(box);
  }
}
