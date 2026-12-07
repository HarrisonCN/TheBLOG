/**
 * L79 / v1.79.0 时间胶囊（按需加载）：详情页显示倒计时（按信里写的时区）并可下载 .ics 日历提醒；列表页把「还没到期」的卡片标上还剩几天。
 * 没有网络请求，没有计时器，不读写本机存储；只在页面上加载时算一次。
 */
import { buildIcs, daysLeft, isOpen, opensLabel, type Zone } from '@blog/core/capsule-core';

const zoneOf = (v: string | undefined): Zone => (v === 'utc' || v === 'jp' ? v : 'cn');

function bindDetail(box: HTMLElement): void {
  const opens = box.dataset.opens ?? '';
  const zone = zoneOf(box.dataset.zone);
  const slug = box.dataset.capsule ?? '';
  const tools = box.querySelector<HTMLElement>('[data-cp-tools]');
  const left = box.querySelector<HTMLElement>('[data-cp-left]');
  const btn = box.querySelector<HTMLButtonElement>('[data-cp-ics]');
  if (!opens || !slug || !tools || !left || !btn) return;
  const now = Date.now();
  left.textContent = isOpen(opens, zone, now) ? '已经到了开启时间，重新加载页面就能读到这封信。' : `还剩 ${daysLeft(opens, zone, now)} 天开启（${opensLabel(opens, zone)}）。`;
  btn.addEventListener('click', () => {
    const title = document.querySelector('h1')?.textContent ?? slug;
    const ics = buildIcs({ slug, title, opens, zone }, location.href.split('#')[0] ?? '', Date.now());
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    a.download = `capsule-${slug}.ics`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  tools.hidden = false;
}

function bindList(box: HTMLElement): void {
  const now = Date.now();
  for (const c of box.querySelectorAll<HTMLElement>('.ck-card[data-opens]')) {
    const zone = zoneOf(c.dataset.zone);
    const opens = c.dataset.opens ?? '';
    const m = c.querySelector('[data-cp-meta]');
    if (!m || isOpen(opens, zone, now)) continue;
    m.textContent = `${m.textContent ?? ''} · 还剩 ${daysLeft(opens, zone, now)} 天`;
  }
}

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-capsules], [data-capsule]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.capsule !== undefined) bindDetail(box);
    else bindList(box);
  }
}
