// @vitest-environment happy-dom
/**
 * L87 / v1.87.0 趣味测验（按需加载脚本）：选项可点、交卷判分与标记、解析展开、成绩记在本机、再做一次；列表页显示最好成绩。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { BEST_KEY, bind } from '../src/quiz-client';

const detail = () =>
  `<h1>日常小测</h1><div class="ck qz" data-quizset="q1"><form data-qz-form>` +
  [0, 1]
    .map(
      (i) =>
        `<fieldset data-qz-q="${i}" data-ans="${i === 0 ? 1 : 0}"><input type="radio" name="qz-${i}" value="0" disabled><input type="radio" name="qz-${i}" value="1" disabled><details data-qz-why><summary>看答案</summary><p>答案</p></details><p data-qz-mark hidden></p></fieldset>`,
    )
    .join('') +
  `<p data-qz-actions hidden><button type="submit" data-qz-submit>交卷</button><button type="button" data-qz-retry hidden>再做一次</button></p></form>` +
  `<div data-qz-result hidden><p data-qz-score></p><p data-qz-best></p><output data-qz-share></output><button type="button" data-qz-copy hidden>复制成绩</button></div></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const pick = (q: number, v: number) => (document.querySelector<HTMLInputElement>(`[name="qz-${q}"][value="${v}"]`)!.checked = true);
const submit = () => $('form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('quiz-client 详情', () => {
  it('绑定前选项不可点、答案折叠隐藏；绑定后可点，重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($<HTMLInputElement>('input').disabled).toBe(true);
    bind(document);
    bind(document);
    expect($<HTMLInputElement>('input').disabled).toBe(false);
    expect($('[data-qz-actions]').hidden).toBe(false);
    expect($('[data-qz-why]').hidden).toBe(true);
    expect($('[data-qz-result]').hidden).toBe(true);
  });
  it('交卷：判分、标记对错、展开解析、锁住选项、记成绩', () => {
    document.body.innerHTML = detail();
    bind(document);
    pick(0, 1);
    pick(1, 1);
    submit();
    expect($('[data-qz-score]').textContent).toBe('你答对了 1 / 2 题。过半了，再看看解析。');
    expect(document.querySelectorAll('[data-qz-mark]')[0]!.textContent).toBe('✓ 答对了');
    expect(document.querySelectorAll('[data-qz-mark]')[1]!.textContent).toBe('✗ 答错了，答案是 A');
    expect($<HTMLDetailsElement>('[data-qz-why]').open).toBe(true);
    expect($<HTMLInputElement>('input').disabled).toBe(true);
    expect($('[data-qz-result]').hidden).toBe(false);
    expect($('[data-qz-share]').textContent).toBe('我在「日常小测」答对了 1/2（虚构示例题）');
    expect($('[data-qz-best]').textContent).toContain('最好 1/2 · 做过 1 次');
    expect(JSON.parse(localStorage.getItem(BEST_KEY)!)).toEqual({ q1: { score: 1, total: 2, tries: 1 } });
    expect($('[data-qz-submit]').hidden).toBe(true);
    expect($('[data-qz-retry]').hidden).toBe(false);
  });
  it('没作答的题不得分并说明；再做一次清空，最好成绩保留较高者、次数累加', () => {
    document.body.innerHTML = detail();
    bind(document);
    pick(0, 1);
    submit();
    expect($('[data-qz-score]').textContent).toContain('（1 题没有作答）');
    expect(document.querySelectorAll('[data-qz-mark]')[1]!.textContent).toBe('✗ 没有作答，答案是 A');
    $('[data-qz-retry]').click();
    expect($<HTMLInputElement>('input').checked).toBe(false);
    expect($<HTMLInputElement>('input').disabled).toBe(false);
    expect($('[data-qz-result]').hidden).toBe(true);
    expect($('[data-qz-why]').hidden).toBe(true);
    pick(0, 0);
    pick(1, 1);
    submit();
    expect(JSON.parse(localStorage.getItem(BEST_KEY)!)).toEqual({ q1: { score: 1, total: 2, tries: 2 } });
    $('[data-qz-retry]').click();
    pick(0, 1);
    pick(1, 0);
    submit();
    expect($('[data-qz-score]').textContent).toBe('你答对了 2 / 2 题。全对！');
    expect(JSON.parse(localStorage.getItem(BEST_KEY)!)).toEqual({ q1: { score: 2, total: 2, tries: 3 } });
  });
  it('已交卷后再次触发提交不重复记录', () => {
    document.body.innerHTML = detail();
    bind(document);
    pick(0, 1);
    submit();
    submit();
    expect(JSON.parse(localStorage.getItem(BEST_KEY)!).q1.tries).toBe(1);
  });
});

describe('quiz-client 列表', () => {
  it('只在做过的测验卡片上显示最好成绩；坏数据忽略', () => {
    localStorage.setItem(BEST_KEY, JSON.stringify({ one: { score: 3, total: 5, tries: 2 } }));
    document.body.innerHTML = `<div data-quiz><span data-qz-best="one" hidden></span><span data-qz-best="two" hidden></span></div>`;
    bind(document);
    const [a, b] = [...document.querySelectorAll<HTMLElement>('[data-qz-best]')];
    expect(a!.hidden).toBe(false);
    expect(a!.textContent).toBe('最好 3/5 · 做过 2 次');
    expect(b!.hidden).toBe(true);
    localStorage.setItem(BEST_KEY, 'junk');
    document.body.innerHTML = `<div data-quiz><span data-qz-best="one" hidden></span></div>`;
    bind(document);
    expect(document.querySelector<HTMLElement>('[data-qz-best]')!.hidden).toBe(true);
  });
});
