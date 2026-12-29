/**
 * L117 / v1.117.0 事故复盘（按需加载）：详情页每段「复制」（剪贴板不可用时选中代码并提示手动复制）、
 * 「收藏」加入 / 取消、清空，读出排在第几位；列表页在卡片上标出你清单里的片段。
 * 收藏清单只记在本机（键 ck:postmortems:saves），没有网络请求。
 */
import { copyLine, parseSaves, toggleSave, saveChip, saveLine } from '@blog/core/postmortems-core';
import { store } from './ck-store';

export const SAVE_KEY = 'ck:postmortems:saves';

async function writeClip(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function selectCode(code: HTMLElement): void {
  const sel = window.getSelection?.();
  if (!sel) return;
  const r = document.createRange();
  r.selectNodeContents(code);
  sel.removeAllRanges();
  sel.addRange(r);
}

function bindCopy(box: HTMLElement): void {
  const status = box.querySelector<HTMLElement>('[data-cx-status]');
  const buttons = box.querySelectorAll<HTMLButtonElement>('[data-cx-copy]');
  for (const b of buttons) b.hidden = false;
  box.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-cx-copy]');
    if (!b) return;
    const li = b.closest('li');
    const code = li?.querySelector<HTMLElement>('pre code');
    const name = li?.querySelector('h3')?.textContent ?? '';
    if (!code) return;
    const text = code.textContent ?? '';
    void writeClip(text).then((ok) => {
      if (!ok) selectCode(code);
      if (status) status.textContent = copyLine(name, text, ok);
      b.textContent = ok ? '已收藏' : '收藏';
    });
  });
}

function bindItem(box: HTMLElement, slug: string): void {
  bindCopy(box);
  const panel = box.querySelector<HTMLElement>('[data-cx-want]');
  const line = box.querySelector<HTMLElement>('[data-cx-line]');
  const btn = box.querySelector<HTMLButtonElement>('[data-cx-toggle]');
  if (!panel || !line || !btn) return;
  const paint = (): void => {
    const w = parseSaves(store.get(SAVE_KEY));
    const on = w.includes(slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '取消收藏' : '收藏';
    line.textContent = saveLine(w, slug);
  };
  panel.hidden = false;
  paint();
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest('[data-cx-toggle]')) store.set(SAVE_KEY, JSON.stringify(toggleSave(parseSaves(store.get(SAVE_KEY)), slug)));
    else if (t.closest('[data-cx-clear]')) store.set(SAVE_KEY, '[]');
    else return;
    paint();
  });
}

function bindBoard(box: HTMLElement): void {
  const w = parseSaves(store.get(SAVE_KEY));
  for (const el of box.querySelectorAll<HTMLElement>('[data-cx-chip]')) {
    const text = saveChip(w, el.dataset.cxChip ?? '');
    if (!text) continue;
    el.hidden = false;
    el.textContent = text;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-postmortems], [data-postmortemsitem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.postmortemsitem !== undefined) bindItem(box, box.dataset.postmortemsitem);
    else bindBoard(box);
  }
}
