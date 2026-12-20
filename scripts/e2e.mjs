#!/usr/bin/env node
/**
 * 端到端：wrangler dev（本地 D1/R2）→ 用官方 MCP SDK 客户端调用工具创建 / 修改 / 发布文章
 * → 后台 REST 登录 → 前端构建（预渲染）→ 确认文章出现在构建产物中。
 * 用法：npm run e2e   （不需要任何 Cloudflare 凭据）
 */
import { spawn, execFileSync } from 'node:child_process';
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const workerDir = join(root, 'worker');
const webDir = join(root, 'web');
const state = join(root, '.e2e', 'state');
const PORT = Number(process.env.E2E_PORT ?? 8799);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = 'e2e-password-' + randomBytes(6).toString('hex');
const TOKEN = 'blog_e2e_' + randomBytes(24).toString('base64url');
const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' };

const step = (m) => console.log(`\n▶ ${m}`);
const assert = (cond, m) => {
  if (!cond) throw new Error(`断言失败：${m}`);
  console.log(`  ✓ ${m}`);
};

rmSync(join(root, '.e2e'), { recursive: true, force: true });
mkdirSync(state, { recursive: true });

step('应用 D1 迁移（本地）');
execFileSync(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), 'd1', 'migrations', 'apply', 'blog', '--local', '--persist-to', state], { cwd: workerDir, env, stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });

const salt = randomBytes(16);
const pwHash = `pbkdf2$100000$${salt.toString('base64')}$${pbkdf2Sync(PASSWORD, salt, 100_000, 32, 'sha256').toString('base64')}`;
const vars = {
  JWT_SECRET: randomBytes(32).toString('base64url'),
  ADMIN_PASSWORD_HASH: pwHash,
  API_TOKEN_HASH: createHash('sha256').update(TOKEN).digest('hex'),
  COOKIE_SECURE: 'false',
};

step(`启动 wrangler dev :${PORT}`);
const dev = spawn(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state,
  // 1.92：wrangler.jsonc 里有 routes 时，dev 默认把请求的 URL 改写成线上域名；OAuth 的 issuer / resource 取自请求 URL，要保持本地地址
  '--local-upstream', `127.0.0.1:${PORT}`, '--upstream-protocol', 'http', ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], {
  cwd: workerDir,
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
  detached: true,
});
let devLog = '';
dev.stdout.on('data', (d) => (devLog += d));
dev.stderr.on('data', (d) => (devLog += d));
const stop = () => {
  try {
    process.kill(-dev.pid, 'SIGTERM');
  } catch {
    /* already gone */
  }
};
process.on('exit', stop);

try {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) break;
    } catch {
      /* not yet */
    }
    if (i > 120) throw new Error(`wrangler dev 启动超时\n${devLog}`);
    await new Promise((r) => setTimeout(r, 500));
  }
  assert(true, 'Worker 已就绪');

  step('运维接口（L21）：/api/health、/api/version、/api/status');
  const rootPkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const latestMig = readdirSync(join(root, 'worker', 'migrations')).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort().at(-1);
  const health = await (await fetch(`${BASE}/api/health`)).json();
  assert(health.ok === true && health.checks?.d1 === 'ok', `health ok，D1 ${health.checks?.d1}`);
  const verRes = await fetch(`${BASE}/api/version`);
  const ver = await verRes.json();
  assert(verRes.status === 200 && ver.version === rootPkg.version, `version = package.json（${ver.version}）`);
  assert(typeof ver.commit === 'string' && ver.commit.length > 0, `version 带 commit（${ver.commit}）`);
  assert(ver.migration?.latest === latestMig.replace(/\.sql$/, '') || ver.migration?.latest === latestMig, `version 报告最新迁移 ${ver.migration?.latest}（磁盘上 ${latestMig}）`);
  assert(ver.migration?.ok === true, '迁移级别 = 期望');
  const stRes = await fetch(`${BASE}/api/status`);
  const st = await stRes.json();
  const keys = (st.components ?? []).map((c) => c.key).join(',');
  assert(stRes.status === 200 && keys === 'api,d1,r2,do,cron', `status 组件 ${keys}`);
  assert(st.version === rootPkg.version && ['24h', '7d', '30d'].every((k) => k in (st.uptime ?? {})) && Array.isArray(st.days) && st.days.length === 30, 'status 含版本、24h / 7d / 30d 可用率与 30 天条形');
  assert(!/@|\b\d{1,3}(\.\d{1,3}){3}\b|Bearer|mcp_/.test(JSON.stringify(st)), 'status 不含邮箱 / IP / 令牌');

  step('账号安全（L22）：/api/security/*、管理员二次验证');
  const secRes = await fetch(`${BASE}/api/security/overview`);
  assert(secRes.status === 401, `未登录访问隐私与安全中心 → 401（${secRes.status}）`);
  const tfa = await fetch(`${BASE}/api/admin/security/2fa`, { headers: { Authorization: `Bearer ${TOKEN}` } });
  const tfaBody = await tfa.json();
  assert(tfa.status === 200 && tfaBody.enabled === false && Array.isArray(tfaBody.events), '二次验证状态：默认未开启，带后台安全记录');

  step('MCP 客户端 v2（@modelcontextprotocol/client，Streamable HTTP）');
  const mcpTransport = () => new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${TOKEN}` } } });
  // 2026-07-28 修订：固定版本（不回退），server/discover + 每个请求自带 _meta 信封与标准请求头
  const modern = new Client({ name: 'blog-e2e-2026', version: '1.0.0' }, { versionNegotiation: { mode: { pin: '2026-07-28' } } });
  await modern.connect(mcpTransport());
  assert(modern.getProtocolEra() === 'modern' && modern.getNegotiatedProtocolVersion() === '2026-07-28', `2026-07-28 修订：server/discover 成功（${modern.getProtocolEra()} / ${modern.getNegotiatedProtocolVersion()}）`);
  const modernTools = (await modern.listTools()).tools;
  assert(modernTools.length === 55, `2026 修订 tools/list 返回 ${modernTools.length} 个工具`);
  const prof = await modern.callTool({ name: 'get_profile', arguments: {} });
  assert(!prof.isError && typeof prof.structuredContent === 'object', '2026 修订 tools/call（get_profile）');
  await modern.close();

  // 1.64：删除前确认（2026 多轮请求 + elicitation）。客户端声明表单 elicitation，SDK 用注册的处理函数自动回应并重试。
  const asked = [];
  const confirming = (answer) => {
    const c = new Client({ name: 'blog-e2e-confirm', version: '1.0.0' }, { capabilities: { elicitation: { form: {} } }, versionNegotiation: { mode: { pin: '2026-07-28' } } });
    c.setRequestHandler('elicitation/create', async (req) => {
      asked.push(req.params.message);
      return answer;
    });
    return c;
  };
  const yes = confirming({ action: 'accept', content: { confirm: true } });
  await yes.connect(mcpTransport());
  let cr = await yes.callTool({ name: 'create_post', arguments: { title: 'E2E 确认删除', slug: 'e2e-confirm-delete', contentMd: 'x' } });
  assert(!cr.isError && asked.length === 0, '新建不需要确认');
  const no = confirming({ action: 'decline' });
  await no.connect(mcpTransport());
  cr = await no.callTool({ name: 'delete_post', arguments: { slug: 'e2e-confirm-delete' } });
  assert(asked.length === 1 && asked[0].includes('e2e-confirm-delete') && cr.structuredContent?.cancelled === true, `delete_post 先请用户确认；拒绝时不执行（${asked[0] ?? '没有确认请求'}）`);
  assert(!(await yes.callTool({ name: 'get_post', arguments: { slug: 'e2e-confirm-delete' } })).isError, '拒绝后文章仍在');
  cr = await yes.callTool({ name: 'delete_post', arguments: { slug: 'e2e-confirm-delete' } });
  assert(!cr.isError && asked.length === 2 && cr.structuredContent?.cancelled !== true, '确认后 delete_post 执行');
  assert((await yes.callTool({ name: 'get_post', arguments: { slug: 'e2e-confirm-delete' } })).isError, '确认后文章已删除');
  await no.close();

  // 1.64：MCP Apps 预览视图 + Skills（官方 SkillsClient 校验每个文件的摘要与字节数）
  const uiTools = (await yes.listTools()).tools.filter((t) => t._meta?.ui?.resourceUri).map((t) => t.name).sort();
  assert(uiTools.join(',') === 'get_content,get_post,upsert_content', `带 MCP Apps 视图的工具：${uiTools.join(', ')}`);
  const view = await yes.readResource({ uri: 'ui://winston-blog/preview.html' });
  assert(view.contents[0]?.mimeType === 'text/html;profile=mcp-app' && view.contents[0].text.includes('ui/initialize'), 'resources/read 返回 MCP Apps 预览视图');
  const skills = new SkillsClient(yes);
  const { skills: entries } = await skills.list();
  assert(entries.length === 1 && entries[0].frontmatter.name === 'blog-content', `skills/list：${entries.map((e) => e.frontmatter.name).join(', ')}`);
  const manifest = await skills.read(entries[0]);
  assert(manifest.verified === true && manifest.body?.includes('upsert_content'), 'SKILL.md 摘要校验通过');
  const ref = await skills.read(entries[0], 'references/glossary.md');
  assert(ref.verified === true && ref.text?.includes('section: "glossary"'), '栏目说明 references/glossary.md 摘要校验通过');
  await yes.close();

  // 2025 握手修订：客户端默认（initialize），老客户端走这条路
  const client = new Client({ name: 'blog-e2e', version: '1.0.0' });
  await client.connect(mcpTransport());
  assert(client.getServerVersion()?.name === 'winston-blog' && client.getProtocolEra() === 'legacy', `initialize 成功，协议 ${client.getNegotiatedProtocolVersion() ?? '(未知)'}`);
  const { tools } = await client.listTools();
  // 站长令牌 = admin 作用域：29 个站长工具 + L20 的 16 个分级开放工具 + 1.63 的 4 个内容栏目工具
  assert(tools.length === 55, `tools/list 返回 ${tools.length} 个工具（站长令牌 = 全部）`);

  const slug = 'e2e-hello-mcp';
  let r = await client.callTool({ name: 'create_post', arguments: { title: 'E2E 初稿', slug, contentMd: '初稿内容', tags: ['e2e'] } });
  assert(!r.isError && r.structuredContent.status === 'draft', 'create_post 创建草稿');
  r = await client.callTool({ name: 'update_post', arguments: { slug, title: '来自 MCP 的文章', summary: '通过 MCP 工具创建并发布', contentMd: '## MCP 写的小节\n\n这段文字由 **MCP** 客户端写入。\n\n<script>alert(1)</script>' } });
  assert(!r.isError && r.structuredContent.title === '来自 MCP 的文章', 'update_post 修改标题与正文');
  const draftPublic = await fetch(`${BASE}/api/posts/${slug}`);
  assert(draftPublic.status === 404, '草稿对公开接口不可见');
  r = await client.callTool({ name: 'publish_post', arguments: { slug } });
  assert(!r.isError && r.structuredContent.status === 'published', 'publish_post 发布');
  r = await client.callTool({ name: 'update_settings', arguments: { featuredSlugs: ['welcome', slug] } });
  assert(!r.isError, 'update_settings 设置精选');
  // 1.66：带内容凭证（C2PA 摘要）的影集；构建后影集页上要有「内容凭证」小标签
  const crSummary = { state: 'valid', issuer: 'E2E Test Signer', signedAt: '2026-11-01T08:00:00.000Z', app: 'e2e-camera 1.0', actions: ['created'], ai: 'none', location: false, checkedAt: '2026-11-30T10:00:00.000Z' };
  r = await client.callTool({ name: 'create_post', arguments: { title: 'E2E 凭证影集', slug: 'e2e-cr-essay', kind: 'essay', status: 'published', essay: { layout: 'single', photos: [{ src: 'https://img.example/e2e.jpg', alt: '示例', caption: '示例照片', credit: '', width: 1200, height: 800, exif: { camera: '', lens: '', focal: '', aperture: '', shutter: '', iso: '', date: '' }, notes: null, cr: crSummary }] } } });
  assert(!r.isError && r.structuredContent.essay?.photos?.[0]?.cr?.issuer === 'E2E Test Signer', 'create_post 写入带内容凭证的影集');
  // 1.65：AI 爬虫策略——关掉问答类，下面的构建应写出对应的 robots.txt（训练类默认就不允许）
  r = await client.callTool({ name: 'update_settings', arguments: { ai: { answer: false } } });
  assert(!r.isError && r.structuredContent.ai?.answer === false && r.structuredContent.ai?.train === false, 'update_settings 设置 AI 爬虫策略');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  r = await client.callTool({ name: 'upload_image', arguments: { dataBase64: png.toString('base64'), contentType: 'image/png', alt: 'pixel' } });
  assert(!r.isError && (await fetch(BASE + r.structuredContent.url)).status === 200, 'upload_image 写入 R2 并可读取');
  // 1.63 内容栏目工具：用 MCP 写一条术语 → 公开接口读得到 → 校验不过的被拒 → 删除
  const term = { slug: 'e2e-term', title: 'E2E 术语', en: 'E2E term', reading: 'e2e', aliases: [], category: 'post', summary: '通过 MCP 写入的术语。', body: [], related: [], date: '2026-11-29', status: 'published' };
  r = await client.callTool({ name: 'upsert_content', arguments: { section: 'glossary', item: term } });
  assert(!r.isError && r.structuredContent.item?.slug === 'e2e-term', 'upsert_content 写入术语表');
  assert((await fetch(`${BASE}/api/glossary/e2e-term`)).status === 200, '公开接口读到 MCP 写入的术语');
  r = await client.callTool({ name: 'list_content', arguments: { section: 'glossary', status: 'published' } });
  assert(!r.isError && r.structuredContent.items.some((t) => t.slug === 'e2e-term'), 'list_content 列出术语');
  r = await client.callTool({ name: 'upsert_content', arguments: { section: 'glossary', item: { ...term, title: '' } } });
  assert(r.isError, 'upsert_content 校验不过的条目被拒');
  r = await client.callTool({ name: 'delete_content', arguments: { section: 'glossary', slug: 'e2e-term' } });
  assert(!r.isError && r.structuredContent.deleted === true, 'delete_content 删除术语');
  r = await client.callTool({ name: 'get_content', arguments: { section: 'glossary', slug: 'e2e-term' } });
  assert(r.isError, '删除后 get_content 读不到');
  await client.close();

  step('1.92 MCP OAuth：官方 SDK 客户端走 401 → 元数据发现 → 动态注册 → PKCE → 站长同意页 → 令牌 → 自动刷新');
  {
    const cb = 'http://127.0.0.1:53682/callback';
    const store = { client: undefined, tokens: undefined, verifier: '', authUrl: null, discovery: undefined };
    const provider = {
      get redirectUrl() {
        return cb;
      },
      get clientMetadata() {
        return { client_name: 'Blog E2E OAuth', redirect_uris: [cb], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' };
      },
      state: () => 'e2e-state',
      clientInformation: () => store.client,
      saveClientInformation: (c) => void (store.client = c),
      tokens: () => store.tokens,
      saveTokens: (t) => void (store.tokens = t),
      redirectToAuthorization: (u) => void (store.authUrl = new URL(u)),
      saveCodeVerifier: (v) => void (store.verifier = v),
      codeVerifier: () => store.verifier,
      saveDiscoveryState: (d) => void (store.discovery = d),
      discoveryState: () => store.discovery,
    };
    const oauthTransport = () => new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { authProvider: provider });
    let oc = new Client({ name: 'blog-e2e-oauth', version: '1.0.0' });
    let unauthorized = false;
    try {
      await oc.connect(oauthTransport());
    } catch (e) {
      unauthorized = /unauthori[sz]ed/i.test(`${e?.name} ${e?.message}`);
      if (!unauthorized) console.error('OAuth 连接出错：', e);
    }
    assert(unauthorized && store.authUrl && store.client?.client_id?.startsWith('dcr_'), '首次连接 401 → SDK 发现元数据、动态注册，拿到授权页地址');
    assert(store.authUrl.searchParams.get('code_challenge_method') === 'S256' && store.authUrl.searchParams.get('resource') === `${BASE}/mcp`, '授权请求带 PKCE S256 和 resource');
    // 模拟站长在浏览器里打开授权页、输入后台密码、点「允许连接」
    const page = await fetch(store.authUrl);
    const html = await page.text();
    const req = /name="req" value="([^"]+)"/.exec(html)?.[1]?.replace(/&amp;/g, '&');
    assert(page.status === 200 && req && html.includes('Blog E2E OAuth') && html.includes('name="password"'), '授权页显示应用名，要求输入后台密码');
    const wrong = await fetch(`${BASE}/api/oauth/authorize`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: BASE }, body: new URLSearchParams({ req, password: 'wrong', action: 'allow' }) });
    assert(wrong.status === 401 && !wrong.headers.get('location'), '密码错不发授权码、不跳转');
    const consent = await fetch(`${BASE}/api/oauth/authorize`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: BASE }, body: new URLSearchParams({ req, password: PASSWORD, action: 'allow', scope: 'admin' }) });
    const back = new URL(consent.headers.get('location') ?? 'http://invalid/');
    assert(consent.status === 303 && back.origin + back.pathname === cb && back.searchParams.get('state') === 'e2e-state' && back.searchParams.get('iss') === BASE, '确认后带着授权码、state、iss 跳回应用');
    await oauthTransport().finishAuth(back.searchParams);
    assert(store.tokens?.access_token?.startsWith('oat_') && store.tokens?.refresh_token?.startsWith('ort_'), 'SDK 用授权码 + PKCE 换到访问令牌和刷新令牌');
    oc = new Client({ name: 'blog-e2e-oauth', version: '1.0.0' });
    await oc.connect(oauthTransport());
    const oTools = (await oc.listTools()).tools;
    assert(oTools.length === 55, `OAuth 连接的 tools/list 返回 ${oTools.length} 个工具（站长授权 = 全部）`);
    const lp = await oc.callTool({ name: 'list_posts', arguments: {} });
    assert(!lp.isError && lp.structuredContent?.posts?.some((p) => p.slug === slug), 'OAuth 连接调用 list_posts 读到刚才的文章');
    await oc.close();
    // 访问令牌失效（模拟过期）→ SDK 自动用刷新令牌续期，刷新令牌轮换
    const oldRefresh = store.tokens.refresh_token;
    store.tokens = { ...store.tokens, access_token: 'oat_' + 'x'.repeat(43) };
    oc = new Client({ name: 'blog-e2e-oauth', version: '1.0.0' });
    await oc.connect(oauthTransport());
    assert((await oc.listTools()).tools.length === 55 && store.tokens.refresh_token !== oldRefresh, '访问令牌失效时 SDK 自动刷新，刷新令牌已轮换');
    await oc.close();
  }

  step('后台 REST：密码登录 → Cookie 会话 + CSRF');
  const login = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: PASSWORD }) });
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
  const { csrfToken } = await login.json();
  assert(login.status === 200 && cookie.startsWith('blog_session='), '登录成功并下发 httpOnly Cookie');
  const noCsrf = await fetch(`${BASE}/api/admin/profile`, { method: 'PATCH', headers: { cookie, 'content-type': 'application/json' }, body: '{"location":"x"}' });
  assert(noCsrf.status === 403, '缺少 CSRF token 的写请求被拒');
  const withCsrf = await fetch(`${BASE}/api/admin/profile`, { method: 'PATCH', headers: { cookie, 'content-type': 'application/json', 'x-csrf-token': csrfToken }, body: '{"location":"长沙"}' });
  assert(withCsrf.status === 200, '带 CSRF token 的写请求成功');

  step('前端构建 + 预渲染（BLOG_API_URL 指向本地 Worker）');
  execFileSync('npm', ['run', 'build'], { cwd: webDir, env: { ...env, BLOG_API_URL: BASE, BLOG_SITE_URL: 'https://blog.example.com/', PRERENDER_STRICT: '1' }, stdio: 'pipe' });
  const postHtml = join(webDir, 'dist', 'posts', slug, 'index.html');
  assert(existsSync(postHtml), `生成 dist/posts/${slug}/index.html`);
  const html = readFileSync(postHtml, 'utf8');
  assert(html.includes('<title>来自 MCP 的文章 | Winston 的博客</title>'), '文章页 <title> 正确');
  assert(/<h2 id="[^"]+">MCP 写的小节<\/h2>/.test(html) && html.includes('<strong>MCP</strong>'), 'Markdown 正文已渲染进 HTML');
  assert(!html.includes('<script>alert(1)</script>') && html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), '正文中的 <script> 被转义');
  const home = readFileSync(join(webDir, 'dist', 'index.html'), 'utf8');
  assert(home.includes(`href="/posts/${slug}/"`) && home.includes('精选'), '首页列出该文章且显示精选');
  assert(existsSync(join(webDir, 'dist', 'tags', 'e2e', 'index.html')), '生成标签页 /tags/e2e/');
  assert(readFileSync(join(webDir, 'dist', 'about', 'index.html'), 'utf8').includes('长沙'), '关于页包含后台修改的资料');
  for (const p of ['now', 'works', 'gear', 'shelf', 'timeline', 'changelog', 'opensource', 'stats', 'search', 'subscribe']) assert(existsSync(join(webDir, 'dist', p, 'index.html')), `生成扩展栏目 /${p}/`);
  const rss = readFileSync(join(webDir, 'dist', 'rss.xml'), 'utf8');
  assert(rss.includes(`<link>https://blog.example.com/posts/${slug}/</link>`), 'rss.xml 含 MCP 发布的文章（绝对链接）');
  assert(JSON.parse(readFileSync(join(webDir, 'dist', 'feed.json'), 'utf8')).items.length > 0, 'feed.json 有效');
  assert(readFileSync(join(webDir, 'dist', '_headers'), 'utf8').includes('https://api.github.com'), 'CSP 允许读取 GitHub 公开 API（开源页星标）');
  // 1.66：影集页上的内容凭证小标签；CSP 允许编译 WASM 与 blob: Worker（上传时验证凭证用）
  const crHtml = readFileSync(join(webDir, 'dist', 'posts', 'e2e-cr-essay', 'index.html'), 'utf8');
  assert(crHtml.includes('class="cred cred--valid"') && crHtml.includes('E2E Test Signer'), '影集页显示内容凭证（签发者、状态）');
  const headers = readFileSync(join(webDir, 'dist', '_headers'), 'utf8');
  assert(headers.includes("script-src 'self' 'wasm-unsafe-eval'") && headers.includes("worker-src 'self' blob:"), "CSP 允许 'wasm-unsafe-eval' 与 blob: Worker");
  // 1.65：robots.txt（Content Signals + 两组爬虫）、Markdown 副本、llms.txt
  const robots = readFileSync(join(webDir, 'dist', 'robots.txt'), 'utf8');
  assert(robots.includes('Content-Signal: search=yes, ai-input=no, ai-train=no') && /User-agent: GPTBot[\s\S]*?Disallow: \//.test(robots) && /User-agent: OAI-SearchBot[\s\S]*?Disallow: \//.test(robots), 'robots.txt 按设置写出 Content Signals 与训练 / 问答两组');
  const postMd = join(webDir, 'dist', 'posts', slug, 'index.md');
  assert(existsSync(postMd) && readFileSync(postMd, 'utf8').startsWith('# 来自 MCP 的文章\n') && readFileSync(postMd, 'utf8').includes('## MCP 写的小节'), `生成 Markdown 副本 posts/${slug}/index.md`);
  assert(html.includes(`<link rel="alternate" type="text/markdown" title="Markdown" href="/posts/${slug}/index.md" />`), '文章页 <head> 指向 Markdown 副本');
  const llms = readFileSync(join(webDir, 'dist', 'llms.txt'), 'utf8');
  assert(llms.startsWith('# Winston 的博客\n') && llms.includes(`(https://blog.example.com/posts/${slug}/index.md)`), 'llms.txt 列出文章的 Markdown 副本');
  const bi = JSON.parse(readFileSync(join(webDir, 'dist', 'build.json'), 'utf8'));
  assert(bi.version === rootPkg.version && /^[0-9a-f]{64}$/.test(bi.bundleHash ?? ''), `dist/build.json 版本 ${bi.version}、bundle ${String(bi.bundleHash).slice(0, 12)}`);
  console.log('\n✅ E2E 全部通过');
} catch (e) {
  console.error('\n❌ E2E 失败：', e.message);
  console.error(devLog.split('\n').slice(-30).join('\n'));
  process.exitCode = 1;
} finally {
  stop();
}
