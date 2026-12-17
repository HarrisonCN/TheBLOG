/**
 * L91 节日卡片边框与节日勋章（按需加载：正在过节、或要显示勋章时才下载这个块和 festival.css）。
 * - mountFestival：给 <html> 标上 data-fest-frame，卡片边框全靠 CSS；已登录的好朋友顺手领一次当天的节日勋章；
 * - 发不发勋章由服务器按真实时间判断（改本地时钟没用），这里只负责提示和显示。
 */
import './festival.css';
import { request } from './api';
import { currentMember } from './community';
import { festivalIcon, icon } from './icons';
import { escapeHtml as e } from './markdown';
import { festivalFrame, type Festival, type FestivalBadge } from './demo/community-types';

const auth = (): Record<string, string> => {
  const m = currentMember();
  return m ? { authorization: `Bearer ${m.token}` } : {};
};
export const festivalApi = {
  mine: () => request<{ badges: FestivalBadge[] }>('/api/members/me/festival-badges', { headers: auth() }),
  claim: () => request<{ granted: boolean; badge: FestivalBadge | null; fresh?: FestivalBadge[]; badges: FestivalBadge[] }>('/api/members/me/festival-badges/claim', { method: 'POST', headers: { 'content-type': 'application/json', ...auth() }, body: '{}' }),
};

const THEME_OF: Partial<Record<FestivalBadge['frame'], string>> = { xmas: 'xmas', lunar: 'lunar', moon: 'lunar', halloween: 'halloween', winter: 'lunar' };
/** L94 内置节日的勋章图标（1.91 的 11 个节日在 icons.ts 里）。 */
const MEDAL_ICON: Record<string, string> = {
  longtaitou: 'dragon', chongyang: 'signpost', laba: 'flame', xiaonian: 'lantern', lichun: 'sun', qingming: 'history', dongzhi: 'moon',
  'mlk-day': 'quote', 'presidents-day': 'flag', 'mothers-day': 'heart', 'memorial-day': 'flag', 'fathers-day': 'star', 'independence-day': 'firework',
  'us-labor-day': 'tool', 'veterans-day': 'shield', thanksgiving: 'heart', 'christmas-eve': 'star', 'new-years-eve': 'clock', 'us-election': 'verified',
};

/** 一枚节日勋章（圆形小徽章 + 年份）。 */
export function medalHtml(b: FestivalBadge, fresh = false): string {
  const label = b.name.startsWith(String(b.year)) ? b.name : `${b.year} ${b.name}`;
  return `<span class="fest-medal fest-medal--${e(b.frame)}${fresh ? ' fest-medal--new' : ''}" role="img" aria-label="${b.festivalId === 'us-election' ? '见证者' : '节日'}勋章：${e(label)}" title="${e(label)}">${MEDAL_ICON[b.festivalId] ? icon(MEDAL_ICON[b.festivalId]!, 'fest-ico') : festivalIcon(b.festivalId, THEME_OF[b.frame] ?? 'fireworks')}<span class="fest-medal__yr" aria-hidden="true">${b.year}</span></span>`;
}

/** 勋章列表（名字 + 领取日期）。 */
export function medalsHtml(list: FestivalBadge[], freshKey = ''): string {
  return `<ul class="fest-medals">${list
    .map((b) => `<li>${medalHtml(b, `${b.festivalId}:${b.year}` === freshKey)}<span><b>${e(b.name)}</b><small>${b.year} 年 · ${e(b.grantedAt.slice(0, 10))} 领取</small></span></li>`)
    .join('')}</ul>`;
}

const claimKey = (id: number, f: Festival) => `fest-claim:${id}:${f.id}:${new Date().toDateString()}`;

/** 正在过节：标上边框；已登录就领一次勋章（每人每节日每天最多问一次服务器）。 */
export function mountFestival(f: Festival, notify: (msg: string, type?: 'success' | 'info') => void): void {
  // L94 见证者（美国选举日）只发勋章，不挂边框
  if (f.kind === 'witness') delete document.documentElement.dataset.festFrame;
  else document.documentElement.dataset.festFrame = festivalFrame(f);
  void claimFor(f, notify);
}

export async function claimFor(f: Festival, notify: (msg: string, type?: 'success' | 'info') => void): Promise<void> {
  const me = currentMember();
  if (!me || f.badge === false) return;
  const key = claimKey(me.member.id, f);
  if (localStorage.getItem(key)) return;
  try {
    const r = await festivalApi.claim();
    localStorage.setItem(key, '1');
    if (r.granted && r.badge) {
      const names = (r.fresh?.length ? r.fresh : [r.badge]).map((b) => `「${b.name.startsWith(String(b.year)) ? b.name : `${b.year} ${b.name}`}」`).join('');
      notify(`获得${r.badge.festivalId === 'us-election' ? '' : '节日'}勋章${names}，永久保存在你的好朋友页面`, 'success');
      document.dispatchEvent(new CustomEvent('blog:festival-badge', { detail: r.badge }));
    }
  } catch {
    /* 旧 Worker 没有这个接口、未登录或限流：静默 */
  }
}

/** 「加入好朋友」页登录后：显示我的节日勋章（没有就不显示）；刚领到新勋章时刷新一次。 */
let medalBox: HTMLElement | null = null;
async function drawMedals(fresh = ''): Promise<void> {
  const box = medalBox;
  if (!box) return;
  try {
    const { badges } = await festivalApi.mine();
    box.hidden = !badges.length;
    box.innerHTML = badges.length ? `<h3>节日勋章</h3>${medalsHtml(badges, fresh)}` : '';
  } catch {
    box.hidden = true;
  }
}
export function paintMyMedals(box: HTMLElement): Promise<void> {
  medalBox = box;
  return drawMedals();
}
document.addEventListener('blog:festival-badge', (ev) => {
  const b = (ev as CustomEvent<FestivalBadge>).detail;
  if (medalBox?.isConnected) void drawMedals(`${b.festivalId}:${b.year}`);
});
