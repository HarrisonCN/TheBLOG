/**
 * L75 / v1.75.0 社区维基（按需加载）：词条页的「对比这两个版本」——从页面里每个修订版的正文（修订历史里的 [data-rev]）取出文字，
 * 用 wiki-core.diffParas 逐段对比，结果写进「版本差异」。没有网络请求，没有本机存储，没有计时器。
 */
import { diffParas, diffStat } from '@blog/core/wiki-core';
import { diffHtml } from './wiki-view';

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-wiki]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    const form = box.querySelector<HTMLFormElement>('[data-wk-cmp]');
    const from = box.querySelector<HTMLSelectElement>('[data-wk-from]');
    const to = box.querySelector<HTMLSelectElement>('[data-wk-to]');
    const out = box.querySelector<HTMLElement>('[data-wk-diff]');
    const stat = box.querySelector<HTMLElement>('[data-wk-stat]');
    if (!form || !from || !to) continue;
    const body = (rev: string): string[] | null => {
      const li = box.querySelector<HTMLElement>(`[data-rev="${CSS.escape(rev)}"]`);
      return li ? [...li.querySelectorAll<HTMLElement>('[data-wk-p]')].map((p) => p.textContent ?? '') : null;
    };
    // 默认选中「上一版 → 当前版」
    if (to.options.length > 1) from.selectedIndex = 1;
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const a = body(from.value);
      const b = body(to.value);
      if (!a || !b) return;
      const ops = diffParas(a, b);
      const text = `第 ${from.value} 版 → 第 ${to.value} 版：${diffStat(ops)}`;
      if (out) out.innerHTML = diffHtml(ops);
      else {
        const d = document.createElement('div');
        d.dataset.wkDiff = '';
        d.innerHTML = diffHtml(ops);
        form.before(d);
      }
      if (stat) stat.textContent = text;
    });
    form.hidden = false;
  }
}
