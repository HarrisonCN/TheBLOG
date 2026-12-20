/**
 * L112 后台「自动开发日志」（按需加载）：关注的 GitHub 仓库、上次检查、每个版本的草稿状态。
 * 新的正式 Release 每小时自动生成一篇开发日志草稿；这里可以立刻检查一次、给旧版本补一篇草稿、点「审稿」打开编辑器。
 * 这里从不发布：发布还是在编辑器或文章列表里点「发布」。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';

interface Host {
  fetch: <T>(path: string, init?: RequestInit) => Promise<T>;
  msg: (text: string, err?: boolean) => void;
  errText: (err: unknown) => string;
}
export interface DevlogSourceView { repo: string; project: string; enabled: boolean; baselineAt: string | null; lastCheckedAt: string | null; lastOkAt: string | null; lastError: string }
export interface DevlogReleaseView { repo: string; tag: string; name: string; url: string; publishedAt: string | null; status: string; statusLabel: string; slug: string | null; post: string | null; mode: string; error: string }
export interface DevlogStatusView { sources: DevlogSourceView[]; releases: DevlogReleaseView[]; pending: number; ai: boolean; intervalMinutes: number; demo?: boolean }

const TIME = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmt = (iso: string | null) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? TIME.format(new Date(t)) : '—';
};
const POST_LABEL: Record<string, string> = { draft: '草稿待审', published: '已发布', deleted: '草稿已删除' };
const safeUrl = (u: string) => (/^https:\/\/github\.com\//.test(u) ? u : '');

function releaseRow(r: DevlogReleaseView): string {
  const url = safeUrl(r.url);
  const tag = url ? `<a href="${e(url)}" target="_blank" rel="noopener">${e(r.tag)}</a>` : e(r.tag);
  let state = e(r.statusLabel);
  let action = '';
  if (r.slug && r.post === 'draft') {
    state = `<span class="chip chip--draft">${POST_LABEL.draft}</span>${r.mode === 'ai' ? ' <span class="muted small">AI 写的正文</span>' : ''}`;
    action = `<button class="btn btn--soft btn--sm" type="button" data-act="edit" data-slug="${e(r.slug)}">审稿</button>`;
  } else if (r.slug && r.post === 'published') {
    state = `<span class="chip chip--pub">${POST_LABEL.published}</span>`;
  } else if (r.post === 'deleted' || r.status === 'baseline' || r.status === 'failed') {
    if (r.post === 'deleted') state = POST_LABEL.deleted;
    if (r.status === 'failed' && r.error) state += `<br><span class="muted small">${e(r.error)}</span>`;
    action = `<button class="btn btn--ghost btn--sm" type="button" data-dl="draft" data-repo="${e(r.repo)}" data-tag="${e(r.tag)}">${icon('plus')}生成草稿</button>`;
  }
  return `<tr><td><b>${e(r.repo.split('/')[1] ?? r.repo)}</b> ${tag}</td><td class="hide-sm muted small">${e(fmt(r.publishedAt))}</td><td>${state}</td><td>${action}</td></tr>`;
}

/** 面板 HTML（纯函数，便于测试）。null = 旧版 Worker 没有这个接口。 */
export function devlogHtml(s: DevlogStatusView | null): string {
  if (!s) return '<p class="muted">当前的 Worker 还没有自动开发日志（需要 1.112 及以上）。</p>';
  const src = s.sources
    .map((x) => `<li><b>${e(x.project)}</b> <span class="muted small">${e(x.repo)}${x.enabled ? '' : ' · 已停用'} · 上次检查 ${e(fmt(x.lastCheckedAt))}${x.baselineAt ? '' : ' · 还没检查过'}</span>${x.lastError ? `<br><span class="adm-msg--err small">${e(x.lastError)}</span>` : ''}</li>`)
    .join('');
  const rows = s.releases.map(releaseRow).join('') || `<tr><td colspan="4" class="empty">还没有记录。上线后第一次检查只记下已有的版本，之后每发一个新版本就会出现一篇草稿。</td></tr>`;
  return `<p class="small">${s.pending ? `有 <b>${s.pending}</b> 篇开发日志草稿等你审。` : '现在没有待审的开发日志草稿。'}新的正式版本发布后，大约 ${s.intervalMinutes} 分钟内这里会多一篇草稿；<b>只存草稿，不会自动发布</b>。${s.ai ? '正文由你配置的 AI 写成中文。' : '没配 AI：正文是中文开头 + 发布说明原文要点，发布前可以自己润色，或者让 Claude 通过连接器帮你改。'}${s.demo ? ' 演示站：数据是虚构的。' : ''}</p>
<ul class="adm-sec-evs">${src}</ul>
<div class="adm-table-wrap"><table class="adm-table"><caption class="visually-hidden">最近的版本</caption><thead><tr><th scope="col">版本</th><th scope="col" class="hide-sm">发布时间</th><th scope="col">草稿</th><th scope="col">操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** box = 列表容器；scope = 监听按钮点击的范围（含标题栏里的「现在检查」） */
export async function mountAdminDevlog(box: HTMLElement, h: Host, scope: HTMLElement = box): Promise<void> {
  const render = async () => {
    const s = await h.fetch<DevlogStatusView>('/api/admin/devlog').catch(() => null);
    box.innerHTML = devlogHtml(s);
    box.removeAttribute('aria-busy');
  };
  const run = async (fn: () => Promise<void>) => {
    box.setAttribute('aria-busy', 'true');
    try {
      await fn();
    } catch (err) {
      h.msg(h.errText(err), true);
    }
    await render();
  };
  scope.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-dl]');
    if (!b) return;
    if (b.dataset.dl === 'sync')
      void run(async () => {
        const r = await h.fetch<{ sources: { drafts: { status: string }[]; error: string }[] }>('/api/admin/devlog/sync', { method: 'POST', body: '{}' });
        const n = r.sources.reduce((k, s) => k + s.drafts.filter((d) => d.status === 'drafted').length, 0);
        const bad = r.sources.filter((s) => s.error).length;
        h.msg(n ? `生成了 ${n} 篇草稿` : bad ? '有仓库没查成，原因写在列表里' : '没有新版本', !n && !!bad);
      });
    if (b.dataset.dl === 'draft')
      void run(async () => {
        const r = await h.fetch<{ slug: string | null; status: string; existing: boolean }>('/api/admin/devlog/draft', { method: 'POST', body: JSON.stringify({ repo: b.dataset.repo, tag: b.dataset.tag }) });
        h.msg(r.existing ? '这个版本已经有草稿了' : r.status === 'drafted' ? `草稿已生成：${r.slug}` : r.status === 'exists' ? '已有同名文章，没有覆盖' : '没生成成功', r.status === 'failed');
      });
  });
  await render();
}
