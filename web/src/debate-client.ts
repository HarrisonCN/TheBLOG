/**
 * L88 / v1.88.0 正反方辩论（按需加载）：详情页读前投票、读后再投、前后对比、发言按时间 / 赞同排序，投票记在本机（键 ck:debate:votes）；
 * 列表页在卡片上显示你的读前 / 读后立场。没有网络请求。
 */
import { clearVote, parseVotes, shiftLine, sortPosts, voteAfter, voteBefore, voteChip, type Order, type Stance } from '@blog/core/debate-core';
import { store } from './ck-store';

export const VOTES_KEY = 'ck:debate:votes';

function bindDebate(box: HTMLElement, slug: string): void {
  const vote = box.querySelector<HTMLElement>('[data-db-vote]');
  const after = box.querySelector<HTMLElement>('[data-db-after]');
  const shift = box.querySelector<HTMLElement>('[data-db-shift]');
  const sortBar = box.querySelector<HTMLElement>('[data-db-sort]');
  if (!vote || !after || !shift) return;
  const save = (v: ReturnType<typeof parseVotes>): void => store.set(VOTES_KEY, JSON.stringify(v));
  const mark = (kind: string, s: Stance | undefined): void => {
    for (const b of box.querySelectorAll<HTMLButtonElement>(`[data-db-pick="${kind}"]`)) b.setAttribute('aria-pressed', String(b.dataset.stance === s));
  };
  const paint = (): void => {
    const r = parseVotes(store.get(VOTES_KEY))[slug];
    mark('before', r?.before);
    mark('after', r?.after);
    after.hidden = !r;
    shift.textContent = shiftLine(r);
  };
  vote.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-db-pick], [data-db-clear], [data-db-order]');
    if (!t || !box.contains(t)) return;
    const votes = parseVotes(store.get(VOTES_KEY));
    if (t.dataset.dbPick === 'before') save(voteBefore(votes, slug, t.dataset.stance as Stance));
    else if (t.dataset.dbPick === 'after') save(voteAfter(votes, slug, t.dataset.stance as Stance));
    else if (t.hasAttribute('data-db-clear')) save(clearVote(votes, slug));
    else if (t.dataset.dbOrder) {
      const order = t.dataset.dbOrder as Order;
      for (const b of box.querySelectorAll<HTMLButtonElement>('[data-db-order]')) b.setAttribute('aria-pressed', String(b.dataset.dbOrder === order));
      for (const ul of box.querySelectorAll<HTMLElement>('[data-db-posts]')) {
        const lis = [...ul.children] as HTMLElement[];
        const items = lis.map((el) => ({ el, date: el.dataset.date ?? '', agree: Number(el.dataset.agree ?? 0) }));
        for (const x of sortPosts(items, order)) ul.appendChild(x.el);
      }
      return;
    }
    paint();
  });
  if (sortBar) sortBar.hidden = false;
}

function bindBoard(box: HTMLElement): void {
  const votes = parseVotes(store.get(VOTES_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-db-chip]')) {
    const r = votes[el.dataset.dbChip ?? ''];
    if (!r) continue;
    el.hidden = false;
    el.textContent = voteChip(r);
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-debates], [data-debateitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.debateitem !== undefined) bindDebate(box, box.dataset.debateitem);
    else bindBoard(box);
  }
}
