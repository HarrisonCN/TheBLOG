/**
 * L77 / v1.77.0 每日一问（按需加载）：列表页标出今日一问（北京时间）并显示已答题数和连续天数；题目页可以写回答草稿并保存到本机。
 * 只存在 localStorage（键 ck:prompts:done、ck:prompts:draft:<日期>，坏数据会被丢掉）；没有网络请求，没有计时器。
 */
import { store } from './ck-store';
import { DONE_KEY, DRAFT_KEY, MAX_DRAFT, parseDone, parseDraft, phase, pickToday, shanghaiDay, streak } from '@blog/core/prompts-core';

const readJson = (k: string): unknown => {
  try {
    return JSON.parse(store.get(k) ?? 'null');
  } catch {
    return null;
  }
};
const saveDone = (days: string[]) => store.set(DONE_KEY, days.length ? JSON.stringify(days) : null);

function bindList(box: HTMLElement): void {
  const today = shanghaiDay(Date.now());
  const cards = [...box.querySelectorAll<HTMLElement>('.ck-card[data-date]')];
  const done = parseDone(readJson(DONE_KEY));
  for (const c of cards) {
    const ph = phase(c.dataset.date ?? '', today);
    const title = c.querySelector('.ck-card__title');
    if (ph === 'today') c.classList.add('pr-card--today');
    if (ph === 'future') c.classList.add('pr-card--future');
    if (title && ph !== 'past') {
      const chip = document.createElement('span');
      chip.className = 'ck-chip';
      chip.textContent = ph === 'today' ? '今日一问' : '还没到';
      title.append(' ', chip);
    }
    if (done.includes(c.dataset.date ?? '')) {
      const m = c.querySelector('.ck-card__meta');
      if (m) m.textContent = `${m.textContent ?? ''} · 我答过`;
    }
  }
  const pick = pickToday(cards.map((c) => c.dataset.date ?? ''), today);
  const card = cards.find((c) => c.dataset.date === pick);
  const box1 = box.querySelector<HTMLElement>('[data-pr-today]');
  const link = box.querySelector<HTMLElement>('[data-pr-todaylink]');
  const a = card?.querySelector<HTMLAnchorElement>('a');
  if (box1 && link && a) {
    const l = document.createElement('a');
    l.href = a.getAttribute('href') ?? '#';
    l.textContent = card?.querySelector('.ck-card__title')?.firstChild?.textContent ?? pick;
    link.textContent = '';
    link.append(l);
    box1.hidden = false;
  }
  const stats = box.querySelector<HTMLElement>('[data-pr-stats]');
  if (stats && done.length) {
    stats.textContent = `你在这台设备上答过 ${done.length} 题，连续 ${streak(done, today)} 天。`;
    stats.hidden = false;
  }
}

function bindPrompt(box: HTMLElement): void {
  const day = box.dataset.prompt ?? '';
  const mine = box.querySelector<HTMLElement>('[data-pr-mine]');
  const text = box.querySelector<HTMLTextAreaElement>('[data-pr-text]');
  const save = box.querySelector<HTMLButtonElement>('[data-pr-save]');
  const count = box.querySelector<HTMLElement>('[data-pr-count]');
  const msg = box.querySelector<HTMLElement>('[data-pr-msg]');
  if (!day || !mine || !text || !save || !count || !msg) return;
  text.value = parseDraft(store.get(DRAFT_KEY(day)));
  const paint = () => {
    count.textContent = `${[...text.value].length} / ${MAX_DRAFT}`;
  };
  text.addEventListener('input', () => {
    paint();
    msg.textContent = '';
  });
  save.addEventListener('click', () => {
    const v = parseDraft(text.value).trim();
    const done = parseDone(readJson(DONE_KEY)).filter((d) => d !== day);
    store.set(DRAFT_KEY(day), v || null);
    saveDone(v ? [...done, day].sort() : done);
    msg.textContent = v ? '已保存到本机，这一天记为答过。' : '已清空，这一天不再记为答过。';
  });
  mine.hidden = false;
  paint();
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-prompts], [data-prompt]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.prompt !== undefined) bindPrompt(box);
    else bindList(box);
  }
}
