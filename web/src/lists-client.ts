/**
 * L78 / v1.78.0 推荐清单（按需加载）：列表页顶部显示「我收藏的清单」；清单页可以收藏、把条目上移 / 下移调整成自己的顺序（可还原）。
 * 只存在 localStorage（键 ck:lists:fav、ck:lists:order:<slug>，坏数据会被丢掉）；没有网络请求，没有计时器。
 */
import { store } from './ck-store';
import { FAV_KEY, isOriginal, moveEntry, ORDER_KEY, parseFav, parseOrder, readFav, toggleFav } from '@blog/core/lists-core';

const readJson = (k: string): unknown => {
  try {
    return JSON.parse(store.get(k) ?? 'null');
  } catch {
    return null;
  }
};

function bindList(box: HTMLElement): void {
  const favBox = box.querySelector<HTMLElement>('[data-ls-favbox]');
  const ul = box.querySelector<HTMLElement>('[data-ls-favlist]');
  if (!favBox || !ul) return;
  const cards = [...box.querySelectorAll<HTMLElement>('.ck-card[data-slug]')];
  const fav = parseFav(readJson(FAV_KEY), cards.map((c) => c.dataset.slug ?? ''));
  if (!fav.length) return;
  for (const slug of fav) {
    const card = cards.find((c) => c.dataset.slug === slug);
    const a = card?.querySelector<HTMLAnchorElement>('a');
    if (!card || !a) continue;
    card.classList.add('ls-card--fav');
    const li = document.createElement('li');
    const l = document.createElement('a');
    l.href = a.getAttribute('href') ?? '#';
    l.textContent = card.querySelector('.ck-card__title')?.textContent ?? slug;
    li.append(l);
    ul.append(li);
  }
  favBox.hidden = !ul.children.length;
}

function bindList1(box: HTMLElement): void {
  const slug = box.dataset.reclist ?? '';
  const tools = box.querySelector<HTMLElement>('[data-ls-tools]');
  const favBtn = box.querySelector<HTMLButtonElement>('[data-ls-fav]');
  const reset = box.querySelector<HTMLButtonElement>('[data-ls-reset]');
  const msg = box.querySelector<HTMLElement>('[data-ls-msg]');
  const ol = box.querySelector<HTMLElement>('[data-ls-entries]');
  if (!slug || !tools || !favBtn || !reset || !msg || !ol) return;
  const items = new Map([...ol.querySelectorAll<HTMLElement>('[data-entry]')].map((li) => [li.dataset.entry ?? '', li]));
  const ids = [...items.keys()];
  let order = parseOrder(readJson(ORDER_KEY(slug)), ids);
  const paintFav = () => {
    const on = readFav(readJson(FAV_KEY)).includes(slug);
    favBtn.setAttribute('aria-pressed', String(on));
    favBtn.textContent = on ? '取消收藏' : '收藏这份清单';
  };
  const paintOrder = () => {
    order.forEach((id, i) => {
      const li = items.get(id);
      if (!li) return;
      ol.append(li);
      let mv = li.querySelector<HTMLElement>('.ls-entry__move');
      if (!mv) {
        mv = document.createElement('span');
        mv.className = 'ls-entry__move';
        for (const [d, t] of [[-1, '上移'], [1, '下移']] as const) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn btn--sm';
          b.dataset.move = String(d);
          b.textContent = t;
          b.addEventListener('click', () => {
            order = moveEntry(order, id, d);
            store.set(ORDER_KEY(slug), isOriginal(order, ids) ? null : JSON.stringify(order));
            msg.textContent = `已把「${li.querySelector('.ls-entry__name')?.textContent ?? ''}」${t}一格。`;
            paintOrder();
          });
          mv.append(b);
        }
        li.append(mv);
      }
      const [up, down] = [...mv.querySelectorAll('button')];
      if (up) up.disabled = i === 0;
      if (down) down.disabled = i === order.length - 1;
    });
    reset.hidden = isOriginal(order, ids);
  };
  favBtn.addEventListener('click', () => {
    const next = toggleFav(readFav(readJson(FAV_KEY)), slug);
    store.set(FAV_KEY, next.length ? JSON.stringify(next) : null);
    paintFav();
  });
  reset.addEventListener('click', () => {
    order = [...ids];
    store.set(ORDER_KEY(slug), null);
    msg.textContent = '已还原成整理人的顺序。';
    paintOrder();
  });
  tools.hidden = false;
  paintFav();
  paintOrder();
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-reclists], [data-reclist]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.reclist !== undefined) bindList1(box);
    else bindList(box);
  }
}
