/**
 * 1.64：MCP Apps（io.modelcontextprotocol/ui）预览视图——get_post / get_content / upsert_content 的结果
 * 在支持 MCP Apps 的客户端（Claude、VS Code……）里显示成一张排版好的卡片，而不只是 JSON。
 *
 * 视图是一个自包含的 HTML（内联样式与脚本，不加载任何外部脚本），宿主把它放进沙箱 iframe，
 * 通过 postMessage 上的 JSON-RPC 通信（MCP Apps 协议 2026-01-26）：
 *   视图 → 宿主  ui/initialize（请求）→ ui/notifications/initialized；ui/notifications/size-changed；ui/open-link（请求）
 *   宿主 → 视图  ui/notifications/tool-input、ui/notifications/tool-result、ui/notifications/host-context-changed；
 *               ui/resource-teardown、ping（请求，回 {}）
 * 数据一律用 textContent / setAttribute 写进 DOM，不拼 HTML；图片只接受 http(s) 地址，相对地址按来源补全
 * （/api/… 是 Worker 上的 R2 图片，其余相对地址属于站点）。
 * worker 在 resources/read 里返回它；web 的单测在 happy-dom 里跑它的脚本。
 */

export const MCP_APP_MIME = 'text/html;profile=mcp-app';
export const MCP_APP_PROTOCOL = '2026-01-26';
export const MCP_UI_EXTENSION = 'io.modelcontextprotocol/ui';
export const PREVIEW_URI = 'ui://winston-blog/preview.html';

export interface PreviewOrigins {
  /** 站点（前端）地址，例如 https://blog.example.com/；没有配置时只显示不带链接的卡片 */
  site?: string;
  /** Worker（API）的 origin，例如 https://api.example.com */
  api?: string;
}

const originOf = (u?: string): string | undefined => {
  if (!u) return undefined;
  try {
    const url = new URL(u);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : undefined;
  } catch {
    return undefined;
  }
};

/** 视图需要放行的图片来源（写进 resources/read 的 _meta.ui.csp.resourceDomains）。 */
export function previewResourceDomains(o: PreviewOrigins): string[] {
  return [...new Set([originOf(o.site), originOf(o.api)].filter((x): x is string => !!x))];
}

/** 放进 <script> 的 JSON：</script>、<!-- 之类都转义掉。 */
const scriptJson = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function previewAppHtml(o: PreviewOrigins = {}): string {
  const site = o.site && originOf(o.site) ? o.site.replace(/\/?$/, '/') : '';
  const api = originOf(o.api) ?? '';
  const img = previewResourceDomains(o).join(' ');
  const csp = `default-src 'none'; img-src ${img ? `${img} ` : ''}data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>博客内容预览</title>
<style>
:root { color-scheme: light dark; --bg: #ffffff; --fg: #1f2937; --heading: #0f172a; --muted: #556070; --line: #e2e8f0; --soft: #f1f5f9; --accent: #1d4ed8; --pub-bg: #dcfce7; --pub-fg: #166534; --draft-bg: #fef3c7; --draft-fg: #854d0e; --err: #b91c1c; }
:root[data-theme="dark"] { --bg: #111827; --fg: #d6dde8; --heading: #f8fafc; --muted: #a3aec0; --line: #273244; --soft: #1b2434; --accent: #8ab4ff; --pub-bg: #14532d; --pub-fg: #bbf7d0; --draft-bg: #713f12; --draft-fg: #fde68a; --err: #fca5a5; }
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--bg); color: var(--fg); font: 14px/1.6 system-ui, -apple-system, "Segoe UI", "PingFang SC", "Noto Sans SC", sans-serif; }
main { padding: 16px 18px 18px; }
.k { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 0 0 6px; color: var(--muted); font-size: 12.5px; }
.chip { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--soft); color: var(--fg); }
.chip--pub { background: var(--pub-bg); color: var(--pub-fg); }
.chip--draft { background: var(--draft-bg); color: var(--draft-fg); }
h1 { margin: 0 0 6px; color: var(--heading); font-size: 19px; line-height: 1.35; }
.sum { margin: 0 0 12px; }
figure { margin: 0 0 12px; }
figure img { display: block; width: 100%; max-height: 260px; object-fit: cover; border-radius: 10px; background: var(--soft); }
figcaption { color: var(--muted); font-size: 12px; margin-top: 4px; }
.body { margin: 0 0 12px; white-space: pre-line; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; margin: 0 0 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; font-size: 13px; }
dt { color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 12px; padding: 0; list-style: none; }
.acts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
button { font: inherit; font-weight: 600; border: 0; border-radius: 999px; padding: 6px 14px; background: var(--accent); color: var(--bg); cursor: pointer; }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.note { color: var(--muted); font-size: 12.5px; }
.err { color: var(--err); }
.empty { color: var(--muted); }
</style>
</head>
<body>
<main id="app" aria-live="polite"><p class="empty">正在等待工具结果…</p></main>
<script>
(function () {
  var SITE = ${scriptJson(site)};
  var API = ${scriptJson(api)};
  var root = document.documentElement;
  var app = document.getElementById('app');
  var nextId = 1;
  var pending = {};
  function send(m) { window.parent.postMessage(m, '*'); }
  function request(method, params) {
    var id = nextId++;
    return new Promise(function (resolve, reject) {
      pending[id] = { resolve: resolve, reject: reject };
      send({ jsonrpc: '2.0', id: id, method: method, params: params || {} });
    });
  }
  function notify(method, params) { send({ jsonrpc: '2.0', method: method, params: params || {} }); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function absUrl(u) {
    if (typeof u !== 'string' || !u) return '';
    if (/^https?:\\/\\//i.test(u)) return u;
    if (u.charAt(0) !== '/' || u.charAt(1) === '/') return '';
    if (u.indexOf('/api/') === 0) return API ? API + u : '';
    return SITE ? SITE.replace(/\\/$/, '') + u : '';
  }
  function firstImage(v, depth) {
    if (!v || typeof v !== 'object' || depth > 3) return null;
    if (!Array.isArray(v) && typeof v.src === 'string' && absUrl(v.src)) return { src: absUrl(v.src), alt: typeof v.alt === 'string' ? v.alt : '' };
    var keys = Array.isArray(v) ? v.map(function (_, i) { return i; }) : ['cover', 'image', 'hero', 'photo', 'photos', 'images', 'pages', 'works', 'items'];
    for (var i = 0; i < keys.length; i++) {
      var hit = firstImage(v[keys[i]], depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  var STATUS = { published: '已发布', draft: '草稿' };
  var SKIP = { slug: 1, title: 1, name: 1, summary: 1, status: 1, date: 1, fictional: 1, contentMd: 1, tags: 1, coverUrl: 1, id: 1 };
  function brief(v) {
    if (Array.isArray(v)) return v.length + ' 项';
    if (v && typeof v === 'object') return Object.keys(v).length + ' 个字段';
    if (typeof v === 'boolean') return v ? '是' : '否';
    var s = String(v);
    return s.length > 80 ? s.slice(0, 80) + '…' : s;
  }
  function plain(md) {
    return String(md || '')
      .replace(/\`\`\`[\\s\\S]*?\`\`\`/g, ' ')
      .replace(/!\\[[^\\]]*\\]\\([^)]*\\)/g, ' ')
      .replace(/\\[([^\\]]*)\\]\\([^)]*\\)/g, '$1')
      .replace(/^#{1,6}\\s+/gm, '')
      .replace(/[*_\`>~]/g, '')
      .replace(/\\n{3,}/g, '\\n\\n')
      .trim();
  }
  function openLink(url) {
    request('ui/open-link', { url: url }).catch(function () {});
  }
  function card(o) {
    app.textContent = '';
    var meta = el('p', 'k');
    if (o.kind) meta.appendChild(el('span', '', o.kind));
    if (o.status) meta.appendChild(el('span', 'chip ' + (o.status === 'draft' ? 'chip--draft' : 'chip--pub'), STATUS[o.status] || o.status));
    if (o.date) meta.appendChild(el('span', '', o.date));
    if (o.slug) meta.appendChild(el('code', '', o.slug));
    app.appendChild(meta);
    app.appendChild(el('h1', '', o.title || o.slug || '（无标题）'));
    if (o.summary) app.appendChild(el('p', 'sum', o.summary));
    if (o.image) {
      var fig = el('figure');
      var im = el('img');
      im.setAttribute('src', o.image.src);
      im.setAttribute('alt', o.image.alt || '');
      im.setAttribute('loading', 'lazy');
      fig.appendChild(im);
      if (o.image.alt) fig.appendChild(el('figcaption', '', o.image.alt));
      app.appendChild(fig);
    }
    if (o.tags && o.tags.length) {
      var ul = el('ul', 'tags');
      o.tags.slice(0, 12).forEach(function (t) { ul.appendChild(el('li', 'chip', '#' + t)); });
      app.appendChild(ul);
    }
    if (o.body) app.appendChild(el('p', 'body', o.body));
    if (o.fields && o.fields.length) {
      var dl = el('dl');
      o.fields.forEach(function (f) { dl.appendChild(el('dt', '', f[0])); dl.appendChild(el('dd', '', f[1])); });
      app.appendChild(dl);
    }
    var acts = el('div', 'acts');
    if (o.url) {
      var b = el('button', '', '在站点打开');
      b.type = 'button';
      b.addEventListener('click', function () { openLink(o.url); });
      acts.appendChild(b);
    } else if (o.status === 'draft') {
      acts.appendChild(el('span', 'note', '草稿还没有公开页面；发布后可在站点查看。'));
    }
    if (acts.childNodes.length) app.appendChild(acts);
    resized();
  }
  function render(result) {
    if (!result || typeof result !== 'object') return;
    var sc = result.structuredContent;
    if (result.isError || !sc || typeof sc !== 'object') {
      app.textContent = '';
      var text = result.content && result.content[0] && result.content[0].text;
      app.appendChild(el('p', result.isError ? 'err' : 'empty', text || '没有可预览的内容。'));
      resized();
      return;
    }
    if (sc.cancelled) {
      app.textContent = '';
      app.appendChild(el('p', 'empty', '已取消，没有执行。'));
      resized();
      return;
    }
    if (sc.item && typeof sc.item === 'object' && sc.section) {
      var it = sc.item;
      var fields = Object.keys(it).filter(function (k) { return !SKIP[k] && it[k] !== '' && it[k] !== null && it[k] !== undefined; }).slice(0, 10).map(function (k) { return [k, brief(it[k])]; });
      card({ kind: sc.label || sc.section, status: it.status, date: it.date, slug: it.slug, title: it.title || it.name, summary: it.summary, image: firstImage(it, 0), fields: fields, url: typeof sc.url === 'string' && /^https?:/.test(sc.url) ? sc.url : '' });
      return;
    }
    if (typeof sc.slug === 'string' && ('contentMd' in sc || 'title' in sc)) {
      var body = plain(sc.contentMd);
      card({ kind: sc.kind === 'essay' ? '影集' : '文章', status: sc.status, date: (sc.publishedAt || sc.updatedAt || sc.createdAt || '').slice(0, 10), slug: sc.slug, title: sc.title, summary: sc.summary, image: sc.coverUrl ? { src: absUrl(sc.coverUrl), alt: sc.title || '' } : null, tags: Array.isArray(sc.tags) ? sc.tags : [], body: body.length > 280 ? body.slice(0, 280) + '…' : body, url: typeof sc.url === 'string' && /^https?:/.test(sc.url) ? sc.url : '' });
      if (sc.coverUrl && !absUrl(sc.coverUrl)) { var f = app.querySelector('figure'); if (f) f.remove(); }
      return;
    }
    app.textContent = '';
    app.appendChild(el('p', 'empty', '没有可预览的内容。'));
    resized();
  }
  function applyContext(ctx) {
    if (!ctx || typeof ctx !== 'object') return;
    if (ctx.theme === 'dark' || ctx.theme === 'light') root.setAttribute('data-theme', ctx.theme);
  }
  var lastH = 0;
  function resized() {
    // 内容本身的高度（documentElement.scrollHeight 至少是 iframe 当前高度，宿主就没法把框缩小）
    var h = Math.ceil(document.body.getBoundingClientRect().height);
    if (h === lastH) return;
    lastH = h;
    notify('ui/notifications/size-changed', { height: h });
  }

  window.addEventListener('message', function (ev) {
    if (ev.source && ev.source !== window.parent) return;
    var m = ev.data;
    if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0') return;
    if (m.method === undefined && m.id !== undefined && m.id !== null) {
      var p = pending[m.id];
      if (!p) return;
      delete pending[m.id];
      if (m.error) p.reject(m.error); else p.resolve(m.result);
      return;
    }
    switch (m.method) {
      case 'ui/notifications/tool-result': render(m.params); break;
      case 'ui/notifications/tool-input': app.textContent = ''; app.appendChild(el('p', 'empty', '正在读取…')); break;
      case 'ui/notifications/tool-cancelled': app.textContent = ''; app.appendChild(el('p', 'empty', '已取消。')); resized(); break;
      case 'ui/notifications/host-context-changed': applyContext(m.params); break;
      case 'ui/resource-teardown':
      case 'ping':
        if (m.id !== undefined && m.id !== null) send({ jsonrpc: '2.0', id: m.id, result: {} });
        break;
    }
  });

  request('ui/initialize', { appInfo: { name: 'winston-blog-preview', version: '1.0.0' }, appCapabilities: {}, protocolVersion: ${scriptJson(MCP_APP_PROTOCOL)} })
    .then(function (r) {
      applyContext(r && r.hostContext);
      notify('ui/notifications/initialized');
      resized();
    })
    .catch(function () {});
})();
</script>
</body>
</html>
`;
}
