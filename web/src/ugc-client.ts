/**
 * L16 用户内容前端（按需加载：只在 /feed/、/w/:id/、/compose/ 才下载，经由 social-client 二次分包）：
 * 动态流（关注 / 最新 / 我的，按类型筛选，游标「加载更多」）、作品页（图片 + 参数 + 拍摄手记、回应、收藏、评论、举报、编辑 / 删除）、
 * 发布器（短动态 / 长文 / 摄影作品 / 影集四种模式，图片必须写替代文字，草稿 / 发布，可见范围）。
 * 接口：/api/social/works…（演示站由浏览器内 mock 实现）。所有权限判断都在服务端，这里的按钮只是便利。
 */
import './ugc.css';
import { ApiError, API_BASE, DEMO, request } from './api';
import { currentMember } from './community';
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, userPath } from './render';
import { renderCommentHtml } from '@blog/core/comment-core';
import { preparePhoto, PhotoError } from './photo-upload';
import {
  checkWork,
  PARAM_KEYS,
  PARAM_LABEL,
  REPORT_REASONS,
  REPORT_REASON_LABEL,
  TYPE_RULES,
  VISIBILITY_LABEL,
  WORK_REACTIONS,
  WORK_REACTION_EMOJI,
  WORK_TYPE_LABEL,
  WORK_TYPES,
  type WorkParams,
  type WorkReaction,
  type WorkType,
  type WorkVisibility,
} from '@blog/core/ugc-core';
import { memberSection, type WorkSectionRef } from '@blog/core/content-sections';

type Notify = (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => Promise<void> | void;
export interface UgcCtx { notify: Notify; navigate?: (href: string) => void }
interface Card { username: string; nickname: string; avatarUrl: string; bio: string }
interface Media { url: string; alt: string; width: number; height: number }
export interface Work {
  /** L20：作者采用过 AI 辅助建议 */
  aiAssisted?: boolean;
  id: number;
  type: WorkType;
  author: Card;
  title: string;
  body: string;
  caption: string;
  notes: string;
  params: WorkParams;
  media: Media[];
  visibility: WorkVisibility;
  status: 'draft' | 'pending' | 'published';
  modState: 'ok' | 'hidden';
  modReason: string;
  publishedAt: string | null;
  editedAt: string | null;
  createdAt: string;
  topics?: { slug: string; name: string }[];
  /** 投到的社区栏目 */
  section?: WorkSectionRef | null;
  counts: { comments: number; bookmarks: number; reactions: Partial<Record<WorkReaction, number>> };
  mine: { reactions: WorkReaction[]; bookmarked: boolean; canEdit: boolean; role?: 'owner' | 'editor' | 'contributor' | null; status?: string | null; can?: Record<'edit' | 'visibility' | 'delete' | 'publish' | 'members' | 'restore', boolean> };
  /** L18 共同作者（已加入 / 曾参与；所有者还能看到邀请中） */
  coauthors?: { user: Card; role: 'editor' | 'contributor'; status: 'invited' | 'accepted' | 'declined' | 'removed' }[];
}
interface WComment { id: number; parentId: number | null; author: Card; body: string; pending: boolean; createdAt: string; canDelete: boolean; helpful?: boolean; canMarkHelpful?: boolean }

// ---------------------------------------------------------------- 请求
const auth = (): Record<string, string> => {
  const m = currentMember();
  return m ? { authorization: `Bearer ${m.token}` } : {};
};
const JH = { 'content-type': 'application/json' };
const send = <T>(path: string, method: string, body?: unknown) => request<T>(path, { method, headers: { ...(body === undefined ? {} : JH), ...auth() }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
export const ugc = {
  feed: (tab: string, type: string, cursor?: string | null, topic = '', section = '') => request<{ works: Work[]; nextCursor: string | null }>(`/api/social/works?tab=${tab}${type ? `&type=${type}` : ''}${topic ? `&topic=${encodeURIComponent(topic)}` : ''}${section ? `&section=${encodeURIComponent(section)}` : ''}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, { headers: auth() }),
  topics: () => request<{ topics: { slug: string; name: string }[] }>('/api/social/topics', { headers: auth() }),
  helpful: (cid: number, on: boolean) => send<{ helpful: boolean }>(`/api/social/works/comments/${cid}/helpful`, on ? 'POST' : 'DELETE'),
  mine: (status: string, cursor?: string | null) => request<{ works: Work[]; counts: Record<string, number>; nextCursor: string | null }>(`/api/social/me/works?status=${status}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, { headers: auth() }),
  work: (id: number) => request<{ work: Work }>(`/api/social/works/${id}`, { headers: auth() }),
  create: (b: unknown) => send<{ work: Work; status: string }>('/api/social/works', 'POST', b),
  update: (id: number, b: unknown) => send<{ work: Work; status: string }>(`/api/social/works/${id}`, 'PUT', b),
  publish: (id: number, body: { aiConfirmed?: boolean } = {}) => send<{ work: Work; status: string }>(`/api/social/works/${id}/publish`, 'POST', body),
  remove: (id: number) => send<{ deleted: boolean }>(`/api/social/works/${id}`, 'DELETE'),
  comments: (id: number) => request<{ comments: WComment[]; nextCursor: string | null }>(`/api/social/works/${id}/comments?limit=50`, { headers: auth() }),
  comment: (id: number, body: string, parentId: number | null) => send<{ comment: WComment; status: string }>(`/api/social/works/${id}/comments`, 'POST', { body, parentId }),
  delComment: (cid: number) => send<{ deleted: boolean }>(`/api/social/works/comments/${cid}`, 'DELETE'),
  react: (id: number, kind: WorkReaction, on: boolean) => (on ? send<ReactState>(`/api/social/works/${id}/reactions`, 'POST', { kind }) : send<ReactState>(`/api/social/works/${id}/reactions/${kind}`, 'DELETE')),
  bookmark: (id: number, on: boolean) => send<ReactState>(`/api/social/works/${id}/bookmark`, on ? 'POST' : 'DELETE'),
  report: (b: { targetKind: string; targetId: number; reason: string; detail: string }) => send<{ reported: boolean; duplicate: boolean }>('/api/social/reports', 'POST', b),
  async upload(file: Blob): Promise<{ url: string }> {
    if (DEMO) {
      const dataUrl = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(new Error('读取图片失败'));
        r.readAsDataURL(file);
      });
      return send<{ url: string }>('/api/social/uploads', 'POST', { dataUrl });
    }
    const fd = new FormData();
    fd.set('file', file, 'upload');
    return request<{ url: string }>('/api/social/uploads', { method: 'POST', headers: auth(), body: fd, timeoutMs: 60_000 });
  },
};
interface ReactState { reactions: Partial<Record<WorkReaction, number>>; mine: WorkReaction[]; bookmarked: boolean; bookmarks: number }

/**
 * L18 创作者数据中心：作品 / 项目 / 专题 / 主页被浏览时 +1（服务端只按天汇总计数和来源域名，不存访客身份或 IP）。
 * 浏览器开启「请勿追踪」或 GPC 时不发送；同一页面一个会话只记一次。
 */
export function recordView(kind: 'work' | 'project' | 'feature' | 'profile', ref: string): void {
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
    const k = `blog:view:${currentMember()?.member.id ?? 'guest'}:${kind}:${ref}`; // 只在本机去重（换账号算新的一次）
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, '1');
    let referrer = '';
    try {
      referrer = document.referrer ? new URL(document.referrer).origin : '';
    } catch {
      referrer = '';
    }
    void request('/api/social/views', { method: 'POST', headers: { ...JH, ...auth() }, body: JSON.stringify({ kind, ref, referrer }) }).catch(() => undefined);
  } catch {
    /* 统计失败不影响页面 */
  }
}
export const errMsg = (x: unknown) => {
  if (x instanceof ApiError) {
    const d = Array.isArray(x.details) ? (x.details as { message: string }[]).map((y) => y.message).join('；') : '';
    return d ? `${x.message}：${d}` : x.message;
  }
  return (x as Error)?.message || '出错了，请稍后再试';
};
export const workPath = (id: number) => url(`/w/${id}/`);
const imgSrc = (u: string) => (u.startsWith('/api/') ? API_BASE + u : u);
const DATE = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Shanghai' });
export function ago(iso: string | null): string {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return '刚刚';
  if (s < 3600) return `${Math.floor(s / 60)} 分钟前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小时前`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} 天前`;
  return DATE.format(new Date(iso));
}
export function avatar(c: Card, cls = 'soc-av'): string {
  if (c.avatarUrl) return `<img class="${cls}" src="${e(imgSrc(c.avatarUrl))}" alt="" loading="lazy" decoding="async">`;
  let h = 0;
  for (const ch of c.username) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `<span class="${cls} soc-av--letter" style="--h:${h}" aria-hidden="true">${e((c.nickname || c.username).slice(0, 1))}</span>`;
}
const credits = (w: Work) => {
  const co = (w.coauthors ?? []).filter((c) => c.status === 'accepted');
  return co.length ? `<span class="muted small ugc-co">与 ${co.map((c) => `<a href="${userPath(c.user.username)}">${e(c.user.nickname)}</a>`).join('、')} 共同创作</span>` : '';
};
const byline = (w: Work) =>
  `<a class="ugc-by p-author h-card" href="${userPath(w.author.username)}">${avatar(w.author)}<span><b class="p-name">${e(w.author.nickname)}</b><span class="muted small"> @${e(w.author.username)}</span></span></a>${credits(w)}<span class="muted small ugc-meta"><span class="soc-chip">${WORK_TYPE_LABEL[w.type]}</span>${w.visibility !== 'public' ? `<span class="soc-chip soc-chip--soft">${icon('lock')}${VISIBILITY_LABEL[w.visibility]}</span>` : ''}<time class="dt-published" datetime="${e(w.publishedAt ?? w.createdAt)}">${ago(w.publishedAt ?? w.createdAt)}</time>${w.editedAt ? '<span>· 已编辑</span>' : ''}${w.aiAssisted ? '<span class="soc-chip soc-chip--ai" title="作者采用了 AI 辅助建议，并在发布前确认过">含 AI 辅助内容</span>' : ''}</span>`;
export const img = (m: Media, cls = '', eager = false) => `<img class="${cls}" src="${e(imgSrc(m.url))}" alt="${e(m.alt)}"${m.width && m.height ? ` width="${m.width}" height="${m.height}"` : ''} loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
const totalReactions = (w: Work) => Object.values(w.counts.reactions).reduce((a, b) => a + (b ?? 0), 0);
function stateBanner(w: Work): string {
  if (w.modState === 'hidden') return `<p class="ugc-state ugc-state--hidden" role="note">${icon('eye')}这条内容已被管理员隐藏，只有你能看到${w.modReason ? `：${e(w.modReason)}` : ''}。</p>`;
  if (w.status === 'draft') return `<p class="ugc-state" role="note">${icon('edit')}草稿：只有你能看到。</p>`;
  if (w.status === 'pending') return `<p class="ugc-state" role="note">${icon('clock')}等待审核：新成员的前几条内容会先经过站长审核，通过后才会公开。</p>`;
  return '';
}
/** 话题标签（链接到 /t/slug/） */
export const topicChips = (w: Work) => {
  const sec = w.section ? `<a class="soc-chip soc-chip--section" href="${url(w.section.path)}">${icon('grid')}${e(w.section.label)}</a>` : '';
  const tops = (w.topics ?? []).map((t) => `<a class="soc-chip soc-chip--topic" href="${url(`/t/${t.slug}/`)}">#${e(t.name)}</a>`).join('');
  return sec || tops ? `<span class="ugc-topics">${sec}${tops}</span>` : '';
};
export function card(w: Work): string {
  const media = w.media.slice(0, 4);
  const more = w.media.length - media.length;
  const text = w.type === 'short' ? `<p class="ugc-card__body">${e(w.body)}</p>` : `${w.title ? `<h3 class="ugc-card__title">${e(w.title)}</h3>` : ''}${w.caption || w.body ? `<p class="ugc-card__body muted">${e((w.caption || w.body).slice(0, 160))}</p>` : ''}`;
  return `<article class="ugc-card tile" aria-labelledby="w${w.id}-l">
  <header class="ugc-card__head">${byline(w)}</header>
  ${stateBanner(w)}
  <a class="ugc-card__link" id="w${w.id}-l" href="${workPath(w.id)}">${text || `<span class="visually-hidden">${WORK_TYPE_LABEL[w.type]}</span>`}</a>
  ${media.length ? `<a class="ugc-grid ugc-grid--${media.length}" href="${workPath(w.id)}" tabindex="-1" aria-hidden="true">${media.map((m, i) => `<span class="ugc-grid__cell">${img(m)}${i === media.length - 1 && more > 0 ? `<span class="ugc-grid__more">+${more}</span>` : ''}</span>`).join('')}</a>` : ''}
  <footer class="ugc-card__foot muted small">${topicChips(w)}<span>${icon('heart')}${totalReactions(w)}</span><span>${icon('message')}${w.counts.comments}</span>${w.counts.bookmarks ? `<span>${icon('bookmark')}${w.counts.bookmarks}</span>` : ''}</footer>
</article>`;
}
export function gate(what: string): string {
  return `<div class="soc-gate tile tile--full">${icon('lock')}<h2>登录后${what}</h2><p class="muted">用邮箱验证码登录好朋友账号，就能发布作品、关注创作者、参与评论。</p><a class="btn btn--primary" href="${url('/join/')}">${icon('user')}登录 / 注册</a></div>`;
}

// ---------------------------------------------------------------- 挂载
export async function mountUgc(box: HTMLElement, view: string, ctx: UgcCtx): Promise<void> {
  if (view === 'feed') return renderFeed(box, ctx);
  if (view === 'compose') return renderCompose(box, ctx);
  if (view === 'work') return renderWork(box, Number(box.dataset.id), ctx);
}

// ---------------------------------------------------------------- 动态流
const TYPES: [string, string][] = [['', '全部'], ...WORK_TYPES.map((t) => [t, WORK_TYPE_LABEL[t]] as [string, string])];
async function renderFeed(box: HTMLElement, ctx: UgcCtx): Promise<void> {
  const sp = new URLSearchParams(location.search);
  let tab = (['following', 'latest', 'mine'] as const).find((t) => t === sp.get('tab')) ?? (currentMember() ? 'following' : 'latest');
  let type = WORK_TYPES.includes(sp.get('type') as WorkType) ? sp.get('type')! : '';
  const topic = /^[a-z0-9-]{2,32}$/.test(sp.get('topic') ?? '') ? sp.get('topic')! : '';
  let status = 'all';
  let cursor: string | null = null;
  const tabBtn = (k: string, l: string) => `<button type="button" class="soc-filter js-tab" data-tab="${k}" aria-pressed="${tab === k}">${l}</button>`;
  box.innerHTML = `<div class="ugc-feed">
  <div class="ugc-bar tile tile--full">
    <div class="soc-filters" role="group" aria-label="动态分类">${tabBtn('following', '关注')}${tabBtn('latest', '最新')}${tabBtn('mine', '我的')}</div>
    <a class="btn btn--primary btn--sm" href="${url('/compose/')}">${icon('plus')}发布</a>
    <div class="soc-filters ugc-types" role="group" aria-label="只看某种内容">${TYPES.map(([k, l]) => `<button type="button" class="soc-filter js-type" data-type="${k}" aria-pressed="${type === k}">${l}</button>`).join('')}</div>
    <div class="soc-filters ugc-status js-status" role="group" aria-label="按状态筛选我的内容" hidden></div>
    ${DEMO ? `<p class="ugc-demo muted small" role="note">${icon('sparkles')}演示站：这里的作品由虚构的示例用户发布，数据只保存在你的浏览器里。</p>` : ''}
  </div>
  <p class="visually-hidden js-live" role="status" aria-live="polite"></p>
  <h2 class="visually-hidden">动态列表</h2>
  <div class="ugc-list js-list" aria-busy="true"></div>
  <button class="btn btn--ghost btn--sm ugc-more js-more" type="button" hidden>加载更多</button>
</div>`;
  const list = box.querySelector<HTMLElement>('.js-list')!;
  const more = box.querySelector<HTMLButtonElement>('.js-more')!;
  const live = box.querySelector<HTMLElement>('.js-live')!;
  const statusBox = box.querySelector<HTMLElement>('.js-status')!;
  const load = async (append: boolean) => {
    list.setAttribute('aria-busy', 'true');
    try {
      if ((tab === 'following' || tab === 'mine') && !currentMember()) {
        list.innerHTML = gate(tab === 'mine' ? '管理自己的作品' : '查看关注的人的动态');
        more.hidden = true;
        return;
      }
      let works: Work[];
      if (tab === 'mine') {
        const r = await ugc.mine(status, append ? cursor : null);
        works = r.works.filter((w) => !type || w.type === type);
        cursor = r.nextCursor;
        const lab: [string, string][] = [['all', '全部'], ['draft', `草稿 ${r.counts.draft ?? 0}`], ['pending', `待审核 ${r.counts.pending ?? 0}`], ['published', `已发布 ${r.counts.published ?? 0}`], ['hidden', `被隐藏 ${r.counts.hidden ?? 0}`]];
        statusBox.innerHTML = lab.map(([k, l]) => `<button type="button" class="soc-filter js-st" data-st="${k}" aria-pressed="${status === k}">${l}</button>`).join('');
      } else {
        const r = await ugc.feed(tab, type, append ? cursor : null, topic);
        works = r.works;
        cursor = r.nextCursor;
      }
      statusBox.hidden = tab !== 'mine';
      const html = works.map(card).join('');
      if (append) list.insertAdjacentHTML('beforeend', html);
      else
        list.innerHTML =
          html ||
          `<div class="soc-gate tile tile--full">${icon('image')}<h2>${tab === 'following' ? '关注的人还没有发布作品' : tab === 'mine' ? '你还没有作品' : '还没有作品'}</h2><p class="muted">${tab === 'following' ? '去「最新」里找找喜欢的创作者，关注后他们的新作品会出现在这里。' : '分享一张照片、一段文字，或者一组影集。'}</p><a class="btn btn--soft" href="${url('/compose/')}">${icon('plus')}发布第一条</a></div>`;
      more.hidden = !cursor;
      live.textContent = `已加载 ${list.querySelectorAll('.ugc-card').length} 条`;
    } catch (x) {
      list.innerHTML = `<p class="tile tile--full muted">${e(errMsg(x))}</p>`;
    } finally {
      list.removeAttribute('aria-busy');
    }
  };
  const sync = () => {
    const q = new URLSearchParams();
    q.set('tab', tab);
    if (type) q.set('type', type);
    if (topic) q.set('topic', topic);
    history.replaceState(history.state, '', `${location.pathname}?${q}`);
  };
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    const b = t.closest<HTMLButtonElement>('.js-tab, .js-type, .js-st');
    if (!b) return;
    if (b.classList.contains('js-tab')) tab = b.dataset.tab as typeof tab;
    else if (b.classList.contains('js-type')) type = b.dataset.type ?? '';
    else status = b.dataset.st ?? 'all';
    box.querySelectorAll('.js-tab').forEach((x) => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.tab === tab)));
    box.querySelectorAll('.js-type').forEach((x) => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.type === type)));
    sync();
    void load(false);
  });
  more.addEventListener('click', () => void load(true));
  await load(false);
  void ctx;
}

// ---------------------------------------------------------------- 作品页
/** 同一个容器重新渲染时撤掉上一轮的事件监听（避免重复绑定导致一次点击触发多次）。 */
const LISTENERS = new WeakMap<HTMLElement, AbortController>();
function freshSignal(box: HTMLElement): AbortSignal {
  LISTENERS.get(box)?.abort();
  const ac = new AbortController();
  LISTENERS.set(box, ac);
  return ac.signal;
}
async function renderWork(box: HTMLElement, id: number, ctx: UgcCtx): Promise<void> {
  const { work: w } = await ugc.work(id);
  const me = currentMember();
  document.title = `${w.title || `${w.author.nickname}的${WORK_TYPE_LABEL[w.type]}`} | ${document.title.split('|').pop()?.trim() ?? ''}`;
  const params = PARAM_KEYS.filter((k) => w.params[k]);
  const media =
    w.type === 'album'
      ? `<ul class="ugc-album" aria-label="影集（${w.media.length} 张）">${w.media.map((m, i) => `<li><figure>${img(m, '', i < 2)}<figcaption class="visually-hidden">第 ${i + 1} 张：${e(m.alt)}</figcaption></figure></li>`).join('')}</ul>`
      : w.media.length
        ? `<div class="ugc-media ugc-media--${w.type}">${w.media.map((m, i) => `<figure>${img(m, '', i === 0)}</figure>`).join('')}</div>`
        : '';
  const reactBar = WORK_REACTIONS.map((k) => {
    const n = w.counts.reactions[k] ?? 0;
    const on = w.mine.reactions.includes(k);
    return `<button type="button" class="ugc-react js-react" data-k="${k}" aria-pressed="${on}" aria-label="${WORK_REACTION_EMOJI[k]} 回应（${n}）"${me ? '' : ' disabled'}><span aria-hidden="true">${WORK_REACTION_EMOJI[k]}</span><span class="ugc-react__n">${n}</span></button>`;
  }).join('');
  box.innerHTML = `<article class="ugc-work tile tile--full h-entry" aria-labelledby="ugc-title">
  <a class="u-url" href="${workPath(w.id)}" hidden>#${w.id}</a>
  <header class="ugc-work__head">${byline(w)}</header>
  ${stateBanner(w)}
  <h1 class="ugc-work__title p-name" id="ugc-title">${e(w.title || `${w.author.nickname}的${WORK_TYPE_LABEL[w.type]}`)}</h1>
  ${topicChips(w)}
  ${media}
  ${w.caption ? `<p class="ugc-caption p-summary">${e(w.caption)}</p>` : ''}
  ${w.body ? `<div class="prose ugc-body e-content">${renderCommentHtml(w.body)}</div>` : ''}
  ${params.length ? `<dl class="ugc-params" aria-label="拍摄参数">${params.map((k) => `<div><dt>${PARAM_LABEL[k]}</dt><dd>${e(w.params[k]!)}</dd></div>`).join('')}</dl>` : ''}
  ${w.notes ? `<section class="ugc-notes" aria-labelledby="ugc-notes-h"><h2 class="soc-h" id="ugc-notes-h">${icon('book')}拍摄手记</h2><div class="prose">${renderCommentHtml(w.notes)}</div></section>` : ''}
  <div class="ugc-actions">
    <div class="ugc-reacts" role="group" aria-label="回应">${reactBar}</div>
    <button type="button" class="btn btn--soft btn--sm js-wbookmark" aria-pressed="${w.mine.bookmarked}"${me ? '' : ' disabled'}>${icon('bookmark')}<span>${w.mine.bookmarked ? '已收藏' : '收藏'}</span></button>
    ${me && w.status === 'published' && w.modState === 'ok' ? `<button type="button" class="btn btn--ghost btn--sm js-collect" aria-haspopup="dialog">${icon('folder')}加入合集</button>` : ''}
    ${w.mine.canEdit ? `<a class="btn btn--ghost btn--sm" href="${url(`/compose/?edit=${w.id}`)}">${icon('edit')}编辑</a>${w.status === 'draft' && (w.mine.can?.publish ?? true) ? `<button type="button" class="btn btn--primary btn--sm js-publish">${icon('send')}发布</button>` : ''}${w.mine.can?.delete ?? true ? `<button type="button" class="btn btn--ghost btn--sm js-delete">${icon('trash')}删除</button>` : ''}` : me ? `<button type="button" class="btn btn--ghost btn--sm js-report" data-kind="work" data-id="${w.id}">${icon('flag')}举报</button>` : ''}
  </div>
  ${me ? '' : `<p class="muted small"><a href="${url('/join/')}">登录</a>后可以回应、收藏和评论。</p>`}
</article>
<section class="ugc-comments tile tile--full" aria-labelledby="ugc-c-h"><h2 class="soc-h" id="ugc-c-h">${icon('message')}评论 <span class="js-ccount">${w.counts.comments}</span></h2>
  <ul class="ugc-clist js-clist" aria-busy="true"></ul>
  ${
    me && w.status === 'published' && w.modState === 'ok'
      ? `<form class="ugc-cform js-cform" novalidate><input type="hidden" name="parentId" value=""><p class="ugc-replying js-replying muted small" hidden></p><label class="field"><span class="field__label">写评论</span><textarea name="body" rows="3" maxlength="1000" required aria-describedby="ugc-c-hint"></textarea></label><p class="muted small" id="ugc-c-hint">可以用 @用户名 提到别人。新成员的评论会先经过审核。</p><div class="ugc-row"><button class="btn btn--primary btn--sm" type="submit">${icon('send')}发表</button><button class="btn btn--ghost btn--sm js-cancel-reply" type="button" hidden>取消回复</button></div></form>`
      : ''
  }
</section>`;
  const loadComments = async () => {
    const ul = box.querySelector<HTMLElement>('.js-clist')!;
    try {
      const { comments } = await ugc.comments(w.id);
      const tops = comments.filter((c) => c.parentId === null || !comments.some((p) => p.id === c.parentId));
      const row = (c: WComment) =>
        `<li class="ugc-c${c.pending ? ' is-pending' : ''}" data-id="${c.id}"><div class="ugc-c__head">${avatar(c.author)}<a href="${userPath(c.author.username)}"><b>${e(c.author.nickname)}</b></a><time class="muted small" datetime="${e(c.createdAt)}">${ago(c.createdAt)}</time>${c.pending ? '<span class="soc-chip">待审核</span>' : ''}${c.helpful ? '<span class="soc-chip soc-chip--helpful">💡 作者觉得有帮助</span>' : ''}</div><div class="ugc-c__body">${renderCommentHtml(c.body)}</div><div class="ugc-c__act">${c.canMarkHelpful ? `<button type="button" class="ugc-link js-helpful" data-id="${c.id}" aria-pressed="${!!c.helpful}">${c.helpful ? '取消「有帮助」' : '有帮助'}</button>` : ''}${me && !c.pending ? `<button type="button" class="ugc-link js-reply" data-id="${c.id}" data-name="${e(c.author.nickname)}">回复</button>` : ''}${c.canDelete ? `<button type="button" class="ugc-link js-cdel" data-id="${c.id}">删除</button>` : me && me.member && c.author.username ? `<button type="button" class="ugc-link js-report" data-kind="comment" data-id="${c.id}">举报</button>` : ''}</div>`;
      ul.innerHTML =
        tops.map((t) => `${row(t)}${comments.filter((c) => c.parentId === t.id).length ? `<ul class="ugc-replies">${comments.filter((c) => c.parentId === t.id).map((c) => `${row(c)}</li>`).join('')}</ul>` : ''}</li>`).join('') ||
        '<li class="soc-empty muted">还没有评论。</li>';
    } catch (x) {
      ul.innerHTML = `<li class="muted">${e(errMsg(x))}</li>`;
    } finally {
      ul.removeAttribute('aria-busy');
    }
  };
  await loadComments();

  const applyReact = (r: ReactState) => {
    box.querySelectorAll<HTMLButtonElement>('.js-react').forEach((b) => {
      const k = b.dataset.k as WorkReaction;
      const n = r.reactions[k] ?? 0;
      b.setAttribute('aria-pressed', String(r.mine.includes(k)));
      b.setAttribute('aria-label', `${WORK_REACTION_EMOJI[k]} 回应（${n}）`);
      b.querySelector('.ugc-react__n')!.textContent = String(n);
    });
    const bm = box.querySelector<HTMLButtonElement>('.js-wbookmark');
    if (bm) {
      bm.setAttribute('aria-pressed', String(r.bookmarked));
      bm.querySelector('span')!.textContent = r.bookmarked ? '已收藏' : '收藏';
    }
  };
  const signal = freshSignal(box);
  box.addEventListener('click', async (ev) => {
    const t = ev.target as HTMLElement;
    const b = t.closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    try {
      if (b.classList.contains('js-react')) {
        b.disabled = true;
        applyReact(await ugc.react(w.id, b.dataset.k as WorkReaction, b.getAttribute('aria-pressed') !== 'true'));
        b.disabled = false;
      } else if (b.classList.contains('js-wbookmark')) {
        const on = b.getAttribute('aria-pressed') !== 'true';
        applyReact(await ugc.bookmark(w.id, on));
        void ctx.notify(on ? '已收藏' : '已取消收藏', on ? 'success' : 'info');
      } else if (b.classList.contains('js-delete')) {
        if (!confirm('确定删除这条内容？删除后所有人都看不到它。')) return;
        await ugc.remove(w.id);
        void ctx.notify('已删除', 'info');
        ctx.navigate?.(url('/feed/?tab=mine'));
      } else if (b.classList.contains('js-publish')) {
        // L20：草稿采用过 AI 建议 → 发布前明确确认
        if (w.aiAssisted && !confirm('这篇草稿采用了 AI 建议。确认你已经检查过 AI 生成的部分，再发布？')) return;
        const r = await ugc.publish(w.id, w.aiAssisted ? { aiConfirmed: true } : {});
        void ctx.notify(r.status === 'pending' ? '已提交，等待审核' : '已发布', 'success');
        await renderWork(box, w.id, ctx);
      } else if (b.classList.contains('js-report')) {
        openReport(b.dataset.kind!, Number(b.dataset.id), ctx, b);
      } else if (b.classList.contains('js-reply')) {
        const f = box.querySelector<HTMLFormElement>('.js-cform');
        if (!f) return;
        (f.elements.namedItem('parentId') as HTMLInputElement).value = b.dataset.id!;
        const rp = f.querySelector<HTMLElement>('.js-replying')!;
        rp.hidden = false;
        rp.textContent = `回复 ${b.dataset.name}`;
        f.querySelector<HTMLElement>('.js-cancel-reply')!.hidden = false;
        f.querySelector<HTMLTextAreaElement>('textarea')!.focus();
      } else if (b.classList.contains('js-cancel-reply')) {
        const f = b.closest('form')!;
        (f.elements.namedItem('parentId') as HTMLInputElement).value = '';
        f.querySelector<HTMLElement>('.js-replying')!.hidden = true;
        b.hidden = true;
      } else if (b.classList.contains('js-collect')) {
        (await import('./discovery-client')).openCollect('work', String(w.id), w.title || WORK_TYPE_LABEL[w.type], ctx, b);
      } else if (b.classList.contains('js-helpful')) {
        const on = b.getAttribute('aria-pressed') !== 'true';
        await ugc.helpful(Number(b.dataset.id), on);
        void ctx.notify(on ? '已标记为有帮助，评论者会获得「热心解答」徽章' : '已取消标记', on ? 'success' : 'info');
        await loadComments();
        box.querySelector<HTMLElement>(`.js-helpful[data-id="${b.dataset.id}"]`)?.focus();
      } else if (b.classList.contains('js-cdel')) {
        if (!confirm('删除这条评论？')) return;
        await ugc.delComment(Number(b.dataset.id));
        await loadComments();
        box.querySelector<HTMLElement>('#ugc-c-h')?.focus();
      }
    } catch (x) {
      b.disabled = false;
      void ctx.notify(errMsg(x), 'error');
    }
  }, { signal });
  box.querySelector<HTMLFormElement>('.js-cform')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.currentTarget as HTMLFormElement;
    const ta = f.querySelector<HTMLTextAreaElement>('textarea')!;
    const body = ta.value.trim();
    if (!body) {
      ta.setAttribute('aria-invalid', 'true');
      ta.focus();
      return void ctx.notify('评论不能为空', 'warning');
    }
    ta.removeAttribute('aria-invalid');
    const pid = Number((f.elements.namedItem('parentId') as HTMLInputElement).value) || null;
    const btn = f.querySelector<HTMLButtonElement>('button[type=submit]')!;
    btn.disabled = true;
    try {
      const r = await ugc.comment(w.id, body, pid);
      ta.value = '';
      f.querySelector<HTMLElement>('.js-cancel-reply')?.click();
      void ctx.notify(r.status === 'pending' ? '评论已提交，审核通过后公开' : '评论已发表', 'success');
      await loadComments();
    } catch (x) {
      void ctx.notify(errMsg(x), 'error');
    } finally {
      btn.disabled = false;
    }
  });
  // L18：共同作者 / 修订历史 / 协作邀请（按需加载，只在有协作信息或有权限时下载）
  if (w.coauthors?.length || w.mine.can?.members || w.mine.can?.restore || w.mine.status === 'invited') void import('./studio-client').then((m) => m.workStudio(box, w, ctx)).catch(() => undefined);
  if (w.status === 'published' && w.modState === 'ok') recordView('work', String(w.id));
}

function openReport(kind: string, id: number, ctx: UgcCtx, opener: HTMLElement): void {
  const dlg = document.createElement('dialog');
  dlg.className = 'ugc-report';
  dlg.setAttribute('aria-labelledby', 'ugc-rep-h');
  dlg.innerHTML = `<form method="dialog" class="js-rep"><h2 id="ugc-rep-h">${icon('flag')}举报这条${kind === 'comment' ? '评论' : '内容'}</h2>
<fieldset><legend class="muted small">原因</legend>${REPORT_REASONS.map((r, i) => `<label class="ugc-radio"><input type="radio" name="reason" value="${r}"${i === 0 ? ' checked' : ''}>${REPORT_REASON_LABEL[r]}</label>`).join('')}</fieldset>
<label class="field"><span class="field__label">补充说明（可选）</span><textarea name="detail" rows="2" maxlength="500"></textarea></label>
<p class="muted small">举报只有站长能看到，不会通知对方。</p>
<div class="ugc-row"><button class="btn btn--soft" value="cancel" type="submit">取消</button><button class="btn btn--primary js-rep-send" value="send" type="submit">提交举报</button></div></form>`;
  document.body.append(dlg);
  dlg.addEventListener('close', async () => {
    const f = dlg.querySelector<HTMLFormElement>('form')!;
    const send = dlg.returnValue === 'send';
    const reason = (f.querySelector<HTMLInputElement>('input[name=reason]:checked')?.value ?? 'other') as string;
    const detail = f.querySelector<HTMLTextAreaElement>('textarea')!.value;
    dlg.remove();
    opener.focus();
    if (!send) return;
    try {
      const r = await ugc.report({ targetKind: kind, targetId: id, reason, detail });
      void ctx.notify(r.duplicate ? '你已经举报过了，站长会尽快处理' : '已提交举报，谢谢你', 'success');
    } catch (x) {
      void ctx.notify(errMsg(x), 'error');
    }
  });
  dlg.showModal();
  dlg.querySelector<HTMLInputElement>('input[name=reason]')?.focus();
}

/** L18：删除其他作者上传的图片前的确认对话框（列出上传者和仍引用它的历史版本数）。 */
export function confirmMediaRemoval(items: { url: string; alt: string; uploadedBy: string | null; revisions: number }[], opener: HTMLElement): Promise<boolean> {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'soc-dialog';
    dlg.setAttribute('aria-labelledby', 'mi-h');
    dlg.innerHTML = `<form method="dialog" class="soc-form"><h2 id="mi-h" class="soc-h">${icon('trash')}删除其他作者的图片？</h2>
<p>这是多人共同创作的作品，下面的图片由其他作者上传。删除后它们不再出现在作品里；历史版本里的记录会保留，恢复旧版本时可以找回。</p>
<ul class="ugc-impact">${items.map((m) => `<li>${img({ url: m.url, alt: m.alt, width: 0, height: 0 })}<span><b>${e(m.alt || '图片')}</b><span class="muted small">上传者 @${e(m.uploadedBy ?? '作品所有者')} · ${m.revisions} 个历史版本里有它</span></span></li>`).join('')}</ul>
<div class="ugc-row"><button class="btn btn--soft" value="cancel" type="submit">取消</button><button class="btn btn--primary js-mi-yes" value="yes" type="submit">确认删除并保存</button></div></form>`;
    document.body.append(dlg);
    dlg.addEventListener('close', () => {
      const yes = dlg.returnValue === 'yes';
      dlg.remove();
      opener.focus?.();
      resolve(yes);
    });
    dlg.showModal();
    dlg.querySelector<HTMLElement>('.js-mi-yes')?.focus();
  });
}

// ---------------------------------------------------------------- 发布器
interface Draft { type: WorkType; title: string; body: string; caption: string; notes: string; params: WorkParams; media: Media[]; visibility: WorkVisibility; topics: string[]; section: string | null }
async function renderCompose(box: HTMLElement, ctx: UgcCtx): Promise<void> {
  if (!currentMember()) return void (box.innerHTML = gate('发布作品'));
  const editId = Number(new URLSearchParams(location.search).get('edit')) || 0;
  let editing: Work | null = null;
  if (editId) {
    editing = (await ugc.work(editId)).work;
    if (!editing.mine.canEdit) throw new ApiError(403, '只能编辑自己的内容');
  }
  const d: Draft = editing
    ? { type: editing.type, title: editing.title, body: editing.body, caption: editing.caption, notes: editing.notes, params: { ...editing.params }, media: editing.media.map((m) => ({ ...m })), visibility: editing.visibility, topics: (editing.topics ?? []).map((t) => t.slug), section: editing.section?.key ?? null }
    : { type: 'photo', title: '', body: '', caption: '', notes: '', params: {}, media: [], visibility: 'public', topics: [], section: null };
  // 从栏目页的「投稿到这个栏目」进来：?section=qa 预选栏目，默认写一篇长文（照片栏目已收起，社区栏目多是文字）
  const preSection = memberSection(new URLSearchParams(location.search).get('section'));
  if (!editing && preSection) {
    d.section = preSection.key;
    d.type = 'article';
  }
  // 只有所有者能改投到的栏目（和可见范围一样）
  const sectionLocked = !!editing && !!editing.mine.can && !editing.mine.can.visibility;
  // 表单里可以取消勾选；取消后重绘（换类型）也要留着这个选项
  const offeredSection = memberSection(d.section);
  // L17 话题（关联表，不是自由标签）：最多 3 个；?topic= 预选
  const allTopics = await ugc.topics().then((r) => r.topics).catch(() => [] as { slug: string; name: string }[]);
  // L20：采用过 AI 建议的内容发布前需要确认（服务端同样校验）
  let aiUsed = !!editing?.aiAssisted;
  const pre = new URLSearchParams(location.search).get('topic');
  if (!editing && pre && allTopics.some((t) => t.slug === pre)) d.topics = [pre];
  const draw = () => {
    const r = TYPE_RULES[d.type];
    const field = (name: keyof Draft, label: string, max: number, min: number, rows = 0, hint = '') => {
      if (max === 0) return '';
      const v = String(d[name] ?? '');
      const req = min > 0;
      const id = `ugc-f-${name}`;
      const ctl = rows
        ? `<textarea id="${id}" name="${name}" rows="${rows}" maxlength="${max}"${req ? ' required aria-required="true"' : ''}${hint ? ` aria-describedby="${id}-h"` : ''}>${e(v)}</textarea>`
        : `<input id="${id}" name="${name}" value="${e(v)}" maxlength="${max}"${req ? ' required aria-required="true"' : ''}${hint ? ` aria-describedby="${id}-h"` : ''}>`;
      return `<div class="field"><label class="field__label" for="${id}">${label}${req ? '<span aria-hidden="true"> *</span>' : '<span class="muted small">（可选）</span>'}</label>${ctl}${hint ? `<p class="muted small" id="${id}-h">${hint}</p>` : ''}<p class="field__err js-err" data-for="${name}" hidden></p></div>`;
    };
    const mediaHtml =
      r.media[1] > 0
        ? `<fieldset class="ugc-mediabox"><legend>图片 <span class="muted small">${r.media[0] === r.media[1] ? `需要 ${r.media[0]} 张` : r.media[0] ? `${r.media[0]}–${r.media[1]} 张` : `最多 ${r.media[1]} 张，可选`}</span></legend>
  <ol class="ugc-thumbs">${d.media
    .map(
      (m, i) =>
        `<li class="ugc-thumb">${img(m, '', true)}<div class="field"><label class="field__label" for="ugc-alt-${i}">替代文字（必填）</label><input id="ugc-alt-${i}" class="js-alt" data-i="${i}" value="${e(m.alt)}" maxlength="200" required aria-required="true" aria-describedby="ugc-alt-hint"><p class="field__err js-err" data-for="media.${i}.alt" hidden></p></div><div class="ugc-row">${i > 0 ? `<button type="button" class="adm-icon-btn js-up" data-i="${i}" aria-label="把第 ${i + 1} 张往前移">${icon('arrowUp')}</button>` : ''}<button type="button" class="adm-icon-btn js-rm" data-i="${i}" aria-label="移除第 ${i + 1} 张">${icon('trash')}</button></div></li>`,
    )
    .join('')}</ol>
  ${d.media.length < r.media[1] ? `<label class="btn btn--soft btn--sm ugc-upload">${icon('upload')}<span>选择图片</span><input class="visually-hidden js-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif"${r.media[1] > 1 ? ' multiple' : ''}></label>` : ''}
  <p class="muted small" id="ugc-alt-hint">替代文字写给看不见图片的读者：描述画面里有什么。上传前会在你的浏览器里去掉 GPS 位置等元数据。</p>
  <p class="field__err js-err" data-for="media" hidden></p><p class="visually-hidden js-up-live" role="status" aria-live="polite"></p></fieldset>`
        : '';
    const paramsHtml = r.params
      ? `<fieldset class="ugc-paramsbox"><legend>拍摄参数 <span class="muted small">（可选，选择 JPEG 时会自动读取）</span></legend><div class="ugc-pgrid">${PARAM_KEYS.map((k) => `<div class="field"><label class="field__label" for="ugc-p-${k}">${PARAM_LABEL[k]}</label><input id="ugc-p-${k}" class="js-param" data-k="${k}" value="${e(d.params[k] ?? '')}" maxlength="60"></div>`).join('')}</div></fieldset>`
      : '';
    const sectionField = () => {
      const cur = offeredSection;
      if (!cur) return '';
      return `<fieldset class="ugc-sectionpick"><legend>投稿到栏目</legend><label class="soc-check"><input type="checkbox" class="js-section" value="${e(cur.key)}"${d.section === cur.key ? ' checked' : ''}${sectionLocked ? ' disabled' : ''}><span>发到「${e(cur.label)}」栏目：公开后出现在这个栏目页面的「会员投稿」里</span></label><p class="muted small">新成员的前几条内容会先经过站长审核，通过后才会公开。</p><p class="field__err js-err" data-for="section" hidden></p></fieldset>`;
    };
    box.innerHTML = `<form class="ugc-compose tile tile--full js-compose" novalidate aria-labelledby="ugc-compose-h">
  <h2 class="soc-h" id="ugc-compose-h">${icon(editing ? 'edit' : 'plus')}${editing ? '编辑' : preSection ? `投稿到「${e(preSection.label)}」` : '发布新内容'}</h2>
  ${editing ? stateBanner(editing) : ''}
  <fieldset class="ugc-types-pick"${editing ? ' disabled' : ''}><legend>类型${editing ? '<span class="muted small">（发布后不能更改）</span>' : ''}</legend><div class="soc-filters">${WORK_TYPES.map((t) => `<label class="ugc-type${d.type === t ? ' is-on' : ''}"><input type="radio" name="type" value="${t}"${d.type === t ? ' checked' : ''}>${WORK_TYPE_LABEL[t]}</label>`).join('')}</div></fieldset>
  ${field('title', d.type === 'article' ? '标题' : d.type === 'album' ? '影集名' : '标题', r.title[1], r.title[0])}
  ${mediaHtml}
  ${field('caption', '图注', r.caption, 0, 2, '一句话说明这张 / 这组照片。')}
  ${field('body', d.type === 'short' ? '想说点什么' : d.type === 'article' ? '正文' : '描述', r.body[1], r.body[0], d.type === 'article' ? 14 : 4, d.type === 'article' ? '支持 **粗体**、*斜体*、`代码`、> 引用 和 https 链接；空行分段。可以用 @用户名 提到别人。' : '可以用 @用户名 提到别人。')}
  ${paramsHtml}
  ${field('notes', '拍摄手记', r.notes, 0, 4, '这张照片背后的故事：怎么拍的、当时的天气和心情。')}
  ${allTopics.length ? `<fieldset class="ugc-topicpick"><legend>话题 <span class="muted small">（可选，最多 3 个；会出现在话题页，订阅了话题的人能看到）</span></legend><div class="soc-filters">${allTopics.map((t) => `<label class="ugc-type${d.topics.includes(t.slug) ? ' is-on' : ''}"><input type="checkbox" class="js-topic" value="${e(t.slug)}"${d.topics.includes(t.slug) ? ' checked' : ''}>#${e(t.name)}</label>`).join('')}</div><p class="field__err js-err" data-for="topics" hidden></p></fieldset>` : ''}
  ${sectionField()}
  <div class="field"><label class="field__label" for="ugc-vis">谁可以看${editing && editing.mine.can && !editing.mine.can.visibility ? '<span class="muted small">（只有作品所有者可以修改）</span>' : ''}</label><select id="ugc-vis" name="visibility"${editing && editing.mine.can && !editing.mine.can.visibility ? ' disabled' : ''}>${(['public', 'followers', 'private'] as const).map((v) => `<option value="${v}"${d.visibility === v ? ' selected' : ''}>${VISIBILITY_LABEL[v]}</option>`).join('')}</select></div>
  <div class="js-ai-slot" hidden></div>
  <div class="field ugc-aiconfirm js-aiconfirm"${aiUsed ? '' : ' hidden'}><label class="soc-check"><input type="checkbox" name="aiConfirmed" id="ugc-aiconfirm"><span>我已检查并按需修改了 AI 建议生成的内容（发布后作品会标注「含 AI 辅助内容」）</span></label><p class="field__err js-err" data-for="aiConfirmed" hidden></p></div>
  <p class="field__err js-err" data-for="" role="alert" hidden></p>
  <div class="ugc-row ugc-submit">${!editing || editing.status === 'draft' ? `<button class="btn btn--soft js-save-draft" type="submit" value="draft">${icon('file')}${editing ? '保存草稿' : '存为草稿'}</button>` : ''}<button class="btn btn--primary js-submit" type="submit" value="publish">${icon('send')}${editing ? (editing.status === 'draft' ? '发布' : '保存修改') : '发布'}</button></div>
</form>`;
  };
  const readForm = () => {
    const f = box.querySelector<HTMLFormElement>('.js-compose')!;
    for (const k of ['title', 'body', 'caption', 'notes'] as const) {
      const el = f.elements.namedItem(k) as HTMLInputElement | null;
      if (el) d[k] = el.value;
      else d[k] = '';
    }
    d.visibility = (f.elements.namedItem('visibility') as HTMLSelectElement).value as WorkVisibility;
    d.topics = [...f.querySelectorAll<HTMLInputElement>('.js-topic:checked')].map((x) => x.value);
    const secBox = f.querySelector<HTMLInputElement>('.js-section');
    if (secBox && !secBox.disabled) d.section = secBox.checked ? secBox.value : null;
    f.querySelectorAll<HTMLInputElement>('.js-alt').forEach((a) => (d.media[Number(a.dataset.i)]!.alt = a.value));
    if (TYPE_RULES[d.type].params) {
      const p: WorkParams = {};
      f.querySelectorAll<HTMLInputElement>('.js-param').forEach((x) => x.value.trim() && (p[x.dataset.k as keyof WorkParams] = x.value.trim()));
      d.params = p;
    } else d.params = {};
  };
  const showErr = (path: string, msg: string) => {
    box.querySelectorAll<HTMLElement>('.js-err').forEach((x) => (x.hidden = true));
    box.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
    const slot = box.querySelector<HTMLElement>(`.js-err[data-for="${CSS.escape(path)}"]`) ?? box.querySelector<HTMLElement>(`.js-err[data-for="${CSS.escape(path.split('.')[0]!)}"]`) ?? box.querySelector<HTMLElement>('.js-err[data-for=""]')!;
    slot.hidden = false;
    slot.textContent = msg;
    const ctl = slot.parentElement?.querySelector<HTMLElement>('input, textarea, select') ?? null;
    if (ctl && slot.dataset.for !== '') {
      ctl.setAttribute('aria-invalid', 'true');
      const id = slot.id || `${ctl.id}-err`;
      slot.id = id;
      ctl.setAttribute('aria-describedby', `${ctl.getAttribute('aria-describedby') ?? ''} ${id}`.trim());
      ctl.focus();
    } else slot.setAttribute('tabindex', '-1'), slot.focus();
  };
  const mountAi = () => {
    const slot = box.querySelector<HTMLElement>('.js-ai-slot');
    const form = box.querySelector<HTMLFormElement>('.js-compose');
    if (!slot || !form) return;
    void import('./open-client').then((m) =>
      m.mountAiPanel(slot, {
        form,
        notify: ctx.notify,
        onAccept: () => {
          aiUsed = true;
          const c = box.querySelector<HTMLElement>('.js-aiconfirm');
          if (c) c.hidden = false;
        },
      }),
    );
  };
  draw();
  mountAi();
  box.addEventListener('change', async (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.name === 'type') {
      readForm();
      d.type = t.value as WorkType;
      const r = TYPE_RULES[d.type];
      if (d.media.length > r.media[1]) d.media = d.media.slice(0, r.media[1]);
      draw();
      mountAi();
      box.querySelector<HTMLInputElement>(`input[name=type][value=${d.type}]`)?.focus();
      return;
    }
    if (t.classList.contains('js-topic')) {
      const on = [...box.querySelectorAll<HTMLInputElement>('.js-topic:checked')];
      if (on.length > 3) {
        t.checked = false;
        return void ctx.notify('最多选 3 个话题', 'warning');
      }
      t.closest('label')?.classList.toggle('is-on', t.checked);
      return;
    }
    if (t.classList.contains('js-file') && t.files?.length) {
      readForm();
      const r = TYPE_RULES[d.type];
      const files = [...t.files].slice(0, r.media[1] - d.media.length);
      const live = box.querySelector<HTMLElement>('.js-up-live');
      for (const file of files) {
        try {
          if (live) live.textContent = `正在处理 ${file.name}…`;
          const p = await preparePhoto(file);
          const up = await ugc.upload(p.file);
          d.media.push({ url: up.url, alt: '', width: p.width, height: p.height });
          // 摄影作品：用 EXIF 预填参数（不含 GPS）
          if (r.params && p.fields && d.media.length === 1) {
            const f = p.fields;
            d.params = { ...{ camera: f.camera, lens: f.lens, focal: f.focal, aperture: f.aperture, shutter: f.shutter, iso: f.iso, takenAt: f.date }, ...d.params };
            for (const k of Object.keys(d.params) as (keyof WorkParams)[]) if (!d.params[k]) delete d.params[k];
          }
        } catch (x) {
          void ctx.notify(x instanceof PhotoError ? x.message : `上传失败：${errMsg(x)}`, 'error');
        }
      }
      draw();
      if (live) live.textContent = `已添加 ${d.media.length} 张图片，请为每张写替代文字`;
      box.querySelector<HTMLInputElement>(`#ugc-alt-${Math.max(0, d.media.length - files.length)}`)?.focus();
    }
  });
  box.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('.js-rm, .js-up');
    if (!b) return;
    readForm();
    const i = Number(b.dataset.i);
    if (b.classList.contains('js-rm')) d.media.splice(i, 1);
    else [d.media[i - 1], d.media[i]] = [d.media[i]!, d.media[i - 1]!];
    draw();
    box.querySelector<HTMLElement>('.js-file')?.closest('label')?.focus();
  });
  box.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const submitter = (ev as SubmitEvent).submitter as HTMLButtonElement | null;
    const asDraft = submitter?.value === 'draft';
    readForm();
    const c = checkWork(d, { allowDataUrl: DEMO });
    if (!c.ok) return showErr(c.path, c.error);
    const aiConfirmed = !!box.querySelector<HTMLInputElement>('#ugc-aiconfirm')?.checked;
    const publishing = !asDraft && (!editing || editing.status !== 'draft' || !asDraft);
    if (aiUsed && publishing && !aiConfirmed) return showErr('aiConfirmed', '这篇内容采用了 AI 建议：请先检查，并勾选上面的确认');
    const ai = aiUsed ? { aiAssisted: true, aiConfirmed } : {};
    box.querySelectorAll<HTMLButtonElement>('button[type=submit]').forEach((x) => (x.disabled = true));
    try {
      let res: { work: Work; status: string };
      if (editing) {
        const body = { ...c.value, topics: d.topics, ...(sectionLocked ? {} : { section: d.section }), ...(editing.status === 'draft' ? (aiUsed ? { aiAssisted: true } : {}) : ai) };
        try {
          res = await ugc.update(editing.id, body);
        } catch (x) {
          // L18 多人作品：删除其他作者上传的图片要先确认影响（只有所有者能删；可编辑的共同作者会收到 403 media_not_yours）
          if (!(x instanceof ApiError && x.code === 'media_impact')) throw x;
          const items = ((x.details as { items?: { url: string; alt: string; uploadedBy: string | null; revisions: number }[] } | undefined)?.items ?? []);
          if (!(await confirmMediaRemoval(items, submitter ?? box))) throw new ApiError(409, '已取消：图片没有删除，修改未保存', 'cancelled');
          res = await ugc.update(editing.id, { ...body, confirmMediaRemoval: true });
        }
        if (editing.status === 'draft' && !asDraft) res = await ugc.publish(editing.id, aiUsed ? { aiConfirmed } : {});
      } else res = await ugc.create({ ...c.value, topics: d.topics, ...(d.section ? { section: d.section } : {}), draft: asDraft, ...ai });
      void ctx.notify(res.status === 'draft' ? '草稿已保存，只有你能看到' : res.status === 'pending' ? '已提交，等待站长审核后公开' : editing ? '修改已保存' : '发布成功', 'success');
      ctx.navigate?.(workPath(res.work.id));
    } catch (x) {
      const det = x instanceof ApiError && Array.isArray(x.details) ? (x.details as { path: string; message: string }[])[0] : null;
      showErr(det?.path ?? '', det ? det.message : errMsg(x));
      box.querySelectorAll<HTMLButtonElement>('button[type=submit]').forEach((y) => (y.disabled = false));
    }
  });
}
