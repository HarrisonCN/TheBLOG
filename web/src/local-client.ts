/**
 * L76 / v1.76.0 同城与校园（按需加载）：列表页顶部显示「我的分版」；分版页可以设为我的分版、给推荐投一票（再点取消）、按类别 / 标签筛选。
 * 只存在 localStorage（键 ck:local:home、ck:local:votes:<slug>，坏数据会被丢掉）；没有网络请求，没有计时器。
 */
import { store } from './ck-store';
import { filterPosts, HOME_KEY, parseHome, parseVotes, rankRecs, toggleVote, VOTE_KEY, type Post, type Rec } from '@blog/core/local-core';

const readJson = (k: string): unknown => {
  try {
    return JSON.parse(store.get(k) ?? 'null');
  } catch {
    return null;
  }
};

function bindList(box: HTMLElement): void {
  const mine = box.querySelector<HTMLElement>('[data-lc-mine]');
  const link = box.querySelector<HTMLElement>('[data-lc-minelink]');
  if (!mine || !link) return;
  const cards = [...box.querySelectorAll<HTMLElement>('.ck-card[data-slug]')];
  const slug = parseHome(store.get(HOME_KEY), cards.map((c) => c.dataset.slug ?? ''));
  const card = cards.find((c) => c.dataset.slug === slug);
  if (!card) return;
  const a = card.querySelector<HTMLAnchorElement>('a');
  const t = card.querySelector('.ck-card__title')?.textContent ?? slug;
  if (!a) return;
  const l = document.createElement('a');
  l.href = a.getAttribute('href') ?? '#';
  l.textContent = t;
  link.textContent = '';
  link.append(l);
  mine.hidden = false;
  card.classList.add('lc-card--mine');
}

function bindBoard(box: HTMLElement): void {
  const slug = box.dataset.localboard ?? '';
  const home = box.querySelector<HTMLElement>('[data-lc-home]');
  const setBtn = box.querySelector<HTMLButtonElement>('[data-lc-set]');
  const homeMsg = box.querySelector<HTMLElement>('[data-lc-homemsg]');
  const recList = box.querySelector<HTMLElement>('[data-lc-recs]');
  const cats = box.querySelector<HTMLElement>('[data-lc-cats]');
  const tags = box.querySelector<HTMLElement>('[data-lc-tags]');
  const postList = box.querySelector<HTMLElement>('[data-lc-posts]');
  const empty = box.querySelector<HTMLElement>('[data-lc-empty]');
  if (!slug || !home || !setBtn || !homeMsg || !recList || !cats || !tags || !postList || !empty) return;
  const recs: Rec[] = [...recList.querySelectorAll<HTMLElement>('[data-rec]')].map((li) => ({ id: li.dataset.rec ?? '', name: li.querySelector('.lc-rec__name')?.textContent ?? '', cat: (li.dataset.cat ?? 'eat') as Rec['cat'], note: '', votes: Number(li.dataset.votes) || 0 }));
  const items = new Map([...recList.querySelectorAll<HTMLElement>('[data-rec]')].map((li) => [li.dataset.rec ?? '', li]));
  const ids = recs.map((r) => r.id);
  let votes = parseVotes(readJson(VOTE_KEY(slug)), ids);
  let cat = '';
  let tag = '';
  const paintHome = () => {
    const on = parseHome(store.get(HOME_KEY), [slug]) === slug;
    setBtn.setAttribute('aria-pressed', String(on));
    setBtn.textContent = on ? '取消我的分版' : '设为我的分版';
    homeMsg.textContent = on ? '已设为我的分版（仅本机），回到列表页会置顶。' : '';
  };
  const paintRecs = () => {
    const ranked = rankRecs(recs, cat, new Set(votes));
    for (const li of items.values()) li.hidden = true;
    for (const r of ranked) {
      const li = items.get(r.id);
      if (!li) continue;
      li.hidden = false;
      recList.append(li);
      const n = li.querySelector('[data-lc-n]');
      if (n) n.textContent = String(r.total);
      let b = li.querySelector<HTMLButtonElement>('button[data-vote]');
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn--sm';
        b.dataset.vote = r.id;
        b.addEventListener('click', () => {
          votes = toggleVote(votes, r.id);
          store.set(VOTE_KEY(slug), votes.length ? JSON.stringify(votes) : null);
          paintRecs();
        });
        li.append(' ', b);
      }
      b.setAttribute('aria-pressed', String(r.mine));
      b.textContent = r.mine ? '已推荐（取消）' : '推荐 +1';
    }
  };
  const posts: Post[] = [...postList.querySelectorAll<HTMLElement>('[data-post]')].map((li) => ({ id: li.dataset.post ?? '', author: '', day: li.querySelector('time')?.getAttribute('datetime') ?? '', tag: (li.dataset.tag ?? 'ask') as Post['tag'], text: '' }));
  const pitems = new Map([...postList.querySelectorAll<HTMLElement>('[data-post]')].map((li) => [li.dataset.post ?? '', li]));
  const paintPosts = () => {
    const shown = filterPosts(posts, tag);
    for (const li of pitems.values()) li.hidden = true;
    for (const p of shown) {
      const li = pitems.get(p.id);
      if (li) {
        li.hidden = false;
        postList.append(li);
      }
    }
    empty.hidden = shown.length > 0;
  };
  const wireFilter = (bar: HTMLElement, key: 'cat' | 'tag', set: (v: string) => void, paint: () => void) => {
    bar.addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLButtonElement>(`button[data-${key}]`);
      if (!b) return;
      set(b.dataset[key] ?? '');
      for (const x of bar.querySelectorAll<HTMLButtonElement>('button')) x.setAttribute('aria-pressed', String(x === b));
      paint();
    });
    bar.hidden = false;
  };
  setBtn.addEventListener('click', () => {
    const on = parseHome(store.get(HOME_KEY), [slug]) === slug;
    store.set(HOME_KEY, on ? null : slug);
    paintHome();
  });
  wireFilter(cats, 'cat', (v) => (cat = v), paintRecs);
  wireFilter(tags, 'tag', (v) => (tag = v), paintPosts);
  home.hidden = false;
  paintHome();
  paintRecs();
  paintPosts();
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-localboards], [data-localboard]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.localboard !== undefined) bindBoard(box);
    else bindList(box);
  }
}
