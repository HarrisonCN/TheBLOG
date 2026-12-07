/**
 * L80 / v1.80.0 社区导航（按需加载）：列表页选自己的兴趣方向（可多选），路线按兴趣排序、标出「符合你的兴趣」，也可以只看我的兴趣。
 * 只存在 localStorage（键 ck:explore:interests，坏数据会被丢掉）；没有网络请求，没有计时器。
 */
import { store } from './ck-store';
import { INTEREST_KEY, parseInterests, rankRoutes, toggleInterest, type Interest } from '@blog/core/explore-core';

const readJson = (k: string): unknown => {
  try {
    return JSON.parse(store.get(k) ?? 'null');
  } catch {
    return null;
  }
};

function bindList(box: HTMLElement): void {
  const chips = box.querySelector<HTMLElement>('[data-ex-chips]');
  const only = box.querySelector<HTMLButtonElement>('[data-ex-only]');
  const ul = box.querySelector<HTMLElement>('[data-ex-cards]');
  if (!chips || !only || !ul) return;
  const cards = [...ul.querySelectorAll<HTMLElement>('.ck-card[data-interest]')];
  const base = cards.map((c) => ({ el: c, interest: (c.dataset.interest ?? 'social') as Interest }));
  let mine = parseInterests(readJson(INTEREST_KEY));
  let onlyMine = false;
  const paint = () => {
    for (const b of chips.querySelectorAll<HTMLButtonElement>('button[data-interest]')) b.setAttribute('aria-pressed', String(mine.includes(b.dataset.interest as Interest)));
    only.setAttribute('aria-pressed', String(onlyMine));
    for (const r of rankRoutes(base, mine)) {
      ul.append(r.el);
      const hit = mine.includes(r.interest);
      r.el.hidden = onlyMine && mine.length > 0 && !hit;
      r.el.classList.toggle('ex-card--mine', hit);
      const m = r.el.querySelector('.ck-card__meta');
      if (m) m.textContent = (m.textContent ?? '').replace(/ · 符合你的兴趣$/, '') + (hit ? ' · 符合你的兴趣' : '');
    }
  };
  chips.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!t) return;
    if (t === only) onlyMine = !onlyMine;
    else if (t.dataset.interest) {
      mine = toggleInterest(mine, t.dataset.interest as Interest);
      store.set(INTEREST_KEY, mine.length ? JSON.stringify(mine) : null);
    } else return;
    paint();
  });
  chips.hidden = false;
  paint();
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-explore]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    bindList(box);
  }
}
