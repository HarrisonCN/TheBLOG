/**
 * 栏目页「会员投稿」（按需加载：只在收投稿的栏目列表页出现 [data-sec-ugc] 时才下载）：
 * 列出投到这个栏目、已经公开的作品（服务端只返回审核通过、公开的；被封禁成员、草稿、待审、被隐藏的一律不出现），
 * 「加载更多」走游标；投稿按钮本身是普通链接（/compose/?section=…），这里只在没登录时把它换成「登录后投稿」（指向 /join/）。
 */
import { card, errMsg, ugc, type Work } from './ugc-client';
import { currentMember } from './community';
import { escapeHtml as e } from './markdown';
import { url } from './render';
import { memberSection } from '@blog/core/content-sections';

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-sec-ugc]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    const s = memberSection(box.dataset.secUgc);
    if (!s) continue;
    const go = box.closest('.sec-ugc')?.querySelector<HTMLAnchorElement>('[data-sec-ugc-go]');
    if (go && !currentMember()) {
      go.href = url('/join/');
      go.lastChild!.textContent = `登录后投稿到「${s.label}」`;
    }
    void load(box, s.key, s.label);
  }
}

async function load(box: HTMLElement, key: string, label: string, cursor: string | null = null): Promise<void> {
  const more = box.querySelector<HTMLButtonElement>('[data-sec-ugc-more]');
  if (more) more.disabled = true;
  try {
    const r = await ugc.feed('latest', '', cursor, '', key);
    more?.remove();
    if (!cursor) box.innerHTML = r.works.length ? '<div class="sec-ugc__cards"></div>' : `<p class="muted">「${e(label)}」还没有会员投稿，来投第一篇吧。</p>`;
    const list = box.querySelector<HTMLElement>('.sec-ugc__cards');
    if (list) list.insertAdjacentHTML('beforeend', r.works.map((w: Work) => card(w)).join(''));
    if (r.nextCursor) {
      box.insertAdjacentHTML('beforeend', '<p class="sec-ugc__more"><button type="button" class="btn btn--soft btn--sm" data-sec-ugc-more>加载更多</button></p>');
      box.querySelector<HTMLButtonElement>('[data-sec-ugc-more]')!.addEventListener('click', () => void load(box, key, label, r.nextCursor), { once: true });
    }
  } catch (x) {
    if (more) more.disabled = false;
    if (!cursor) box.innerHTML = `<p class="muted small" role="status">会员投稿暂时加载不出来：${e(errMsg(x))}</p>`;
  }
}
