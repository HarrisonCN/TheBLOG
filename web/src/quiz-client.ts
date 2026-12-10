/**
 * L87 / v1.87.0 趣味测验（按需加载）：详情页选项可点、交卷判分、标出每题对错并展开解析、成绩记在本机（键 ck:quiz:best）、可复制成绩文字；
 * 列表页在卡片上显示你的最好成绩。没有网络请求。
 */
import { bestLine, grade, letter, parseBest, record, shareText, verdict } from '@blog/core/quiz-core';
import { store } from './ck-store';

export const BEST_KEY = 'ck:quiz:best';

function bindQuiz(box: HTMLElement, slug: string): void {
  const form = box.querySelector<HTMLFormElement>('[data-qz-form]');
  const qs = [...box.querySelectorAll<HTMLElement>('[data-qz-q]')];
  const actions = box.querySelector<HTMLElement>('[data-qz-actions]');
  const retry = box.querySelector<HTMLButtonElement>('[data-qz-retry]');
  const submit = box.querySelector<HTMLButtonElement>('[data-qz-submit]');
  const result = box.querySelector<HTMLElement>('[data-qz-result]');
  const scoreEl = box.querySelector<HTMLElement>('[data-qz-score]');
  const bestEl = box.querySelector<HTMLElement>('[data-qz-best]');
  const shareEl = box.querySelector<HTMLElement>('[data-qz-share]');
  const copy = box.querySelector<HTMLButtonElement>('[data-qz-copy]');
  if (!form || !qs.length || !actions || !retry || !submit || !result || !scoreEl) return;
  const title = (box.querySelector('h1') ?? document.querySelector('h1'))?.textContent?.trim() ?? '趣味测验';
  const answers = qs.map((q) => Number(q.dataset.ans ?? 0));
  const radios = (q: HTMLElement): HTMLInputElement[] => [...q.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  const reset = (): void => {
    for (const q of qs) {
      for (const r of radios(q)) {
        r.checked = false;
        r.disabled = false;
      }
      const m = q.querySelector<HTMLElement>('[data-qz-mark]');
      if (m) m.hidden = true;
      const w = q.querySelector<HTMLDetailsElement>('[data-qz-why]');
      if (w) {
        w.hidden = true;
        w.open = false;
      }
    }
    result.hidden = true;
    submit.hidden = false;
    retry.hidden = true;
  };
  reset();
  actions.hidden = false;
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (submit.hidden) return;
    const picks = qs.map((q) => {
      const c = radios(q).find((r) => r.checked);
      return c ? Number(c.value) : null;
    });
    const g = grade(answers.map((answer) => ({ answer })), picks);
    qs.forEach((q, i) => {
      for (const r of radios(q)) r.disabled = true;
      const m = q.querySelector<HTMLElement>('[data-qz-mark]');
      if (m) {
        m.hidden = false;
        m.textContent = picks[i] === answers[i] ? '✓ 答对了' : picks[i] === null ? `✗ 没有作答，答案是 ${letter(answers[i]!)}` : `✗ 答错了，答案是 ${letter(answers[i]!)}`;
      }
      const w = q.querySelector<HTMLDetailsElement>('[data-qz-why]');
      if (w) {
        w.hidden = false;
        w.open = true;
      }
    });
    const best = record(parseBest(store.get(BEST_KEY)), slug, g.score, g.total);
    store.set(BEST_KEY, JSON.stringify(best));
    scoreEl.textContent = `你答对了 ${g.score} / ${g.total} 题。${verdict(g.score, g.total)}${g.blank ? `（${g.blank} 题没有作答）` : ''}`;
    if (bestEl && best[slug]) bestEl.textContent = `${bestLine(best[slug]!)}（只存在你的浏览器里）`;
    const text = shareText(title, g.score, g.total);
    if (shareEl) shareEl.textContent = text;
    if (copy && navigator.clipboard) {
      copy.hidden = false;
      copy.onclick = () => {
        void navigator.clipboard.writeText(text).then(() => {
          copy.textContent = '已复制';
        });
      };
    }
    result.hidden = false;
    submit.hidden = true;
    retry.hidden = false;
  });
  retry.addEventListener('click', () => {
    reset();
    if (copy) copy.textContent = '复制成绩';
  });
}

function bindBoard(box: HTMLElement): void {
  const best = parseBest(store.get(BEST_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-qz-best]')) {
    const b = best[el.dataset.qzBest ?? ''];
    if (!b) continue;
    el.hidden = false;
    el.textContent = bestLine(b);
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-quiz], [data-quizset]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.quizset !== undefined) bindQuiz(box, box.dataset.quizset);
    else bindBoard(box);
  }
}
