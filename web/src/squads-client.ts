/**
 * L84 / v1.84.0 游戏组队（按需加载）：详情页把开始时间换成读者本地时间并按「现在」显示招募中 / 已满员 / 已结束（再按分钟刷新一次），
 * 列表页每个帖子显示状态、可只看招募中；「我感兴趣」只存在 localStorage（键 ck:squads:<slug>）。没有网络请求。
 */
import { store } from './ck-store';
import { formatIn, stateLabel, stateOf, untilLabel } from '@blog/core/squads-core';

export const KEY = (slug: string): string => `ck:squads:${slug}`;
const readerTz = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};
interface Src {
  ms: number;
  slots: number;
  joined: number;
}
function src(el: HTMLElement): Src | null {
  const ms = Date.parse(el.dataset.sqAt ?? '');
  const slots = Number(el.dataset.slots);
  const joined = Number(el.dataset.joined);
  return Number.isFinite(ms) && Number.isInteger(slots) && Number.isInteger(joined) ? { ms, slots, joined } : null;
}
// stateOf / stateLabel 吃「帖子写的时区钟点」；这里已经是绝对时刻，用 UTC 当写法即可
const asPost = (s: Src) => ({ startsAt: new Date(s.ms).toISOString().slice(0, 16), tz: 'UTC' as never, slots: s.slots, joined: s.joined });

export function paint(el: HTMLElement, now: number): string {
  const s = src(el);
  if (!s) return '';
  const p = asPost(s);
  const text = stateLabel(p, now);
  const left = untilLabel(p, now);
  el.textContent = left ? `${text} · ${left}后开始` : text;
  el.dataset.state = stateOf(p, now);
  return el.dataset.state;
}

function bindDetail(box: HTMLElement): void {
  const slug = box.dataset.squaditem ?? '';
  const out = box.querySelector<HTMLElement>('[data-sq-state]');
  const s = src(box);
  if (!slug || !out || !s) return;
  const local = box.querySelector<HTMLElement>('[data-sq-local]');
  if (local) {
    const tz = readerTz();
    local.textContent = `你的本地时间：${formatIn(s.ms, tz)}（${tz}）`;
    local.hidden = false;
  }
  out.dataset.sqAt = box.dataset.sqAt;
  out.dataset.slots = box.dataset.slots;
  out.dataset.joined = box.dataset.joined;
  paint(out, Date.now());
  const b = box.querySelector<HTMLButtonElement>('[data-sq-like]');
  if (b) {
    const sync = (): void => {
      const on = store.get(KEY(slug)) === '1';
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '已标记感兴趣（再点取消）' : '我感兴趣';
    };
    b.addEventListener('click', () => {
      store.set(KEY(slug), store.get(KEY(slug)) === '1' ? null : '1');
      sync();
    });
    b.hidden = false;
    sync();
  }
}

function bindList(box: HTMLElement): void {
  const now = Date.now();
  const cards = [...box.querySelectorAll<HTMLElement>('.ck-card')];
  const apply = (): void => {
    const only = box.querySelector<HTMLInputElement>('[data-sq-open]')?.checked ?? false;
    for (const c of cards) {
      const st = c.querySelector<HTMLElement>('[data-sq-state]')?.dataset.state;
      c.hidden = only && st !== 'open';
    }
  };
  for (const c of cards) {
    const el = c.querySelector<HTMLElement>('[data-sq-state]');
    if (el) paint(el, now);
  }
  const f = box.querySelector<HTMLElement>('[data-sq-filter]');
  const cb = box.querySelector<HTMLInputElement>('[data-sq-open]');
  if (f && cb) {
    f.hidden = false;
    cb.addEventListener('change', apply);
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-squads], [data-squaditem]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.squaditem !== undefined) bindDetail(box);
    else bindList(box);
  }
}
