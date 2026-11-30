// @vitest-environment happy-dom
/**
 * 1.64：MCP Apps 预览视图（@blog/core/mcp-app-preview）在 happy-dom 里按协议跑一遍：
 * 握手（ui/initialize → ui/notifications/initialized）、主题、渲染工具结果（栏目条目 / 文章 / 错误 / 已取消）、
 * 图片地址补全、只用 textContent（不执行数据里的 HTML）、链接经 ui/open-link 交给宿主、回应 ui/resource-teardown。
 * 真实宿主（官方 AppBridge + iframe）的验证见 docs/mcp-clients.md 的验收记录。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MCP_APP_PROTOCOL, previewAppHtml, previewResourceDomains } from '@blog/core/mcp-app-preview';

type Msg = { jsonrpc: string; id?: number; method?: string; params?: any; result?: any };
let sent: Msg[] = [];
const host = { postMessage: (m: Msg) => void sent.push(JSON.parse(JSON.stringify(m))) };
const realParent = Object.getOwnPropertyDescriptor(window, 'parent');
/** 每个用例的视图脚本都在同一个 window 上挂监听器；用例结束时摘掉，免得互相串。 */
let listeners: [string, EventListenerOrEventListenerObject][] = [];

function boot(o = { site: 'https://blog.example/', api: 'https://api.example' }) {
  const html = previewAppHtml(o);
  const body = /<body>([\s\S]*?)<script>/.exec(html)![1]!;
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!;
  document.body.innerHTML = body;
  document.documentElement.removeAttribute('data-theme');
  const add = window.addEventListener.bind(window);
  window.addEventListener = ((type: string, l: EventListenerOrEventListenerObject, o?: AddEventListenerOptions) => {
    listeners.push([type, l]);
    add(type, l, o);
  }) as typeof window.addEventListener;
  try {
    new Function(script)();
  } finally {
    window.addEventListener = add;
  }
}
const fromHost = (data: unknown) => window.dispatchEvent(new MessageEvent('message', { data, source: host as never }));
const tick = () => new Promise((r) => setTimeout(r, 0));
async function handshake(hostContext: Record<string, unknown> = {}) {
  const init = sent.find((m) => m.method === 'ui/initialize')!;
  fromHost({ jsonrpc: '2.0', id: init.id, result: { protocolVersion: MCP_APP_PROTOCOL, hostInfo: { name: 'test-host', version: '1' }, hostCapabilities: {}, hostContext } });
  await tick();
}
const text = (sel: string) => document.querySelector(sel)?.textContent?.trim();

beforeEach(() => {
  sent = [];
  Object.defineProperty(window, 'parent', { configurable: true, get: () => host });
});
afterEach(() => {
  for (const [t, l] of listeners) window.removeEventListener(t, l);
  listeners = [];
  if (realParent) Object.defineProperty(window, 'parent', realParent);
});

describe('MCP Apps 预览视图', () => {
  it('启动即发 ui/initialize（协议 2026-01-26），收到结果后应用主题并发 initialized', async () => {
    boot();
    const init = sent.find((m) => m.method === 'ui/initialize')!;
    expect(init.params.protocolVersion).toBe('2026-01-26');
    expect(init.params.appInfo.name).toBe('winston-blog-preview');
    await handshake({ theme: 'dark' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(sent.some((m) => m.method === 'ui/notifications/initialized')).toBe(true);
    fromHost({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'light' } });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('栏目条目：标题、状态、栏目名、字段概览；图片地址补全；「在站点打开」走 ui/open-link', async () => {
    boot();
    await handshake();
    fromHost({
      jsonrpc: '2.0',
      method: 'ui/notifications/tool-result',
      params: {
        isError: false,
        content: [{ type: 'text', text: '{}' }],
        structuredContent: {
          section: 'glossary',
          label: '术语表',
          url: 'https://blog.example/glossary/golden-hour/',
          item: { slug: 'golden-hour', title: '黄金时刻', summary: '日出后和日落前。', category: 'light', aliases: ['魔幻时刻'], image: { src: '/demo/photos/palm.webp', alt: '棕榈树' }, date: '2026-10-17', status: 'published', fictional: true },
        },
      },
    });
    expect(text('h1')).toBe('黄金时刻');
    expect(text('.chip--pub')).toBe('已发布');
    expect(text('.k')).toContain('术语表');
    expect(document.querySelector('img')!.getAttribute('src')).toBe('https://blog.example/demo/photos/palm.webp');
    expect([...document.querySelectorAll('dt')].map((d) => d.textContent)).toEqual(['category', 'aliases', 'image']);
    expect(text('dd')).toBe('light');
    sent = [];
    (document.querySelector('button') as HTMLButtonElement).click();
    const open = sent.find((m) => m.method === 'ui/open-link')!;
    expect(open.params.url).toBe('https://blog.example/glossary/golden-hour/');
  });

  it('文章：标签、正文摘录去掉 Markdown 标记，R2 封面按 Worker 地址补全；草稿没有链接按钮', async () => {
    boot();
    await handshake();
    fromHost({
      jsonrpc: '2.0',
      method: 'ui/notifications/tool-result',
      params: { isError: false, content: [], structuredContent: { slug: 'hello', title: '你好', summary: '摘要', status: 'draft', tags: ['e2e', '摄影'], coverUrl: '/api/images/2026/11/a.webp', contentMd: '## 小节\n\n**粗体** 和 [链接](https://x.example) ![图](/a.png)', updatedAt: '2026-11-30T01:02:03Z' } },
    });
    expect(text('h1')).toBe('你好');
    expect(text('.chip--draft')).toBe('草稿');
    expect([...document.querySelectorAll('.tags li')].map((l) => l.textContent)).toEqual(['#e2e', '#摄影']);
    expect(text('.body')).toBe('小节\n\n粗体 和 链接');
    expect(document.querySelector('img')!.getAttribute('src')).toBe('https://api.example/api/images/2026/11/a.webp');
    expect(document.querySelector('button')).toBeNull();
    expect(text('.note')).toContain('草稿');
  });

  it('数据里的 HTML 只当文字；非 http(s) 的链接与图片被忽略', async () => {
    boot();
    await handshake();
    fromHost({
      jsonrpc: '2.0',
      method: 'ui/notifications/tool-result',
      params: { structuredContent: { section: 'qa', label: '问答区', url: 'javascript:alert(1)', item: { slug: 'x', title: '<img src=x onerror="alert(1)">', status: 'published', cover: { src: 'javascript:alert(2)', alt: 'x' } } } },
    });
    expect(text('h1')).toBe('<img src=x onerror="alert(1)">');
    expect(document.querySelectorAll('img')).toHaveLength(0);
    expect(document.querySelector('button')).toBeNull();
  });

  it('错误结果、已取消（确认被拒绝）、没有内容', async () => {
    boot();
    await handshake();
    fromHost({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { isError: true, content: [{ type: 'text', text: 'not_found: 内容不存在' }] } });
    expect(text('.err')).toBe('not_found: 内容不存在');
    fromHost({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { isError: false, content: [], structuredContent: { cancelled: true, action: 'decline' } } });
    expect(text('main')).toBe('已取消，没有执行。');
    fromHost({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { isError: false, content: [], structuredContent: { other: 1 } } });
    expect(text('main')).toBe('没有可预览的内容。');
  });

  it('回应宿主的 ui/resource-teardown 与 ping；其他来源的消息不理会', async () => {
    boot();
    await handshake();
    sent = [];
    fromHost({ jsonrpc: '2.0', id: 77, method: 'ui/resource-teardown', params: {} });
    fromHost({ jsonrpc: '2.0', id: 78, method: 'ping' });
    expect(sent).toEqual([{ jsonrpc: '2.0', id: 77, result: {} }, { jsonrpc: '2.0', id: 78, result: {} }]);
    window.dispatchEvent(new MessageEvent('message', { data: { jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { slug: 'evil', title: '外来' } } }, source: {} as never }));
    expect(text('h1')).toBeUndefined();
  });

  it('CSP 只放行站点与 Worker 的图片来源；没有站点时不出链接也不补站点图片', () => {
    expect(previewResourceDomains({ site: 'https://blog.example/sub/', api: 'https://api.example' })).toEqual(['https://blog.example', 'https://api.example']);
    expect(previewResourceDomains({ site: 'javascript:x', api: 'ftp://x' })).toEqual([]);
    const html = previewAppHtml({ api: 'https://api.example' });
    expect(html).toContain("img-src https://api.example data:");
    expect(html).toContain('var SITE = ""');
    expect(previewAppHtml({ site: 'https://a.example/</script><script>alert(1)</script>' })).not.toContain('</script><script>alert(1)');
  });
});
