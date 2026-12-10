/**
 * L82 / v1.82.0 笔友信（按需加载）：列表页可以点选自己的兴趣，两组信都按共同兴趣多少重新排序并标出「共同兴趣 N 个」；
 * 选中的兴趣只存在 localStorage（键 ck:penpals:mine，只保留页面上出现过的兴趣）。详情页显示还要几天送达。
 * 没有网络请求，没有计时器。
 */
import { readList, store } from './ck-store';
import { allInterests, daysToArrive, matchScore, rankByInterests } from '@blog/core/penpals-core';

export const MINE_KEY = 'ck:penpals:mine';
const interestsOf = (c: HTMLElement): string[] => (c.dataset.interests ?? '').split('|').filter(Boolean);

function apply(box: HTMLElement, mine: string[]): void {
  for (const ul of box.querySelectorAll<HTMLElement>('ul.ck-cards')) {
    const cards = [...ul.querySelectorAll<HTMLElement>(':scope > .ck-card')];
    for (const c of rankByInterests(cards.map((el) => ({ el, interests: interestsOf(el) })), mine)) {
      ul.append(c.el);
      const n = matchScore(mine, c.interests);
      const s = c.el.querySelector('[data-pp-score]');
      if (s) s.textContent = mine.length ? (n ? `共同兴趣 ${n} 个` : '没有共同兴趣') : '';
    }
  }
}

function bindList(box: HTMLElement): void {
  const fs = box.querySelector<HTMLElement>('[data-pp-match]');
  const cards = [...box.querySelectorAll<HTMLElement>('.ck-card[data-interests]')];
  if (!fs || !cards.length) return;
  const all = allInterests(cards.map((c) => ({ interests: interestsOf(c) })));
  let mine = readList(MINE_KEY, all);
  for (const t of all) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--sm';
    b.textContent = t;
    b.setAttribute('aria-pressed', String(mine.includes(t)));
    b.addEventListener('click', () => {
      mine = mine.includes(t) ? mine.filter((x) => x !== t) : [...mine, t];
      b.setAttribute('aria-pressed', String(mine.includes(t)));
      store.set(MINE_KEY, mine.length ? JSON.stringify(mine) : null);
      apply(box, mine);
    });
    fs.append(b);
  }
  fs.hidden = false;
  apply(box, mine);
}

function bindDetail(box: HTMLElement): void {
  const tools = box.querySelector<HTMLElement>('[data-pp-tools]');
  const left = box.querySelector<HTMLElement>('[data-pp-left]');
  const date = box.dataset.date ?? '';
  const km = Number(box.dataset.km);
  if (!tools || !left || !date || !Number.isFinite(km)) return;
  const d = daysToArrive({ date, km }, Date.now());
  left.textContent = d ? `还要 ${d} 天送达。` : '这封信已经送到了，重新加载页面就能读到。';
  tools.hidden = false;
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-penpals], [data-penletter]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.penletter !== undefined) bindDetail(box);
    else bindList(box);
  }
}
