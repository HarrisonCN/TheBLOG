# 照片来源凭证（C2PA Content Credentials，L66 · 1.66.0）

相机（Nikon Z6III 等）、Adobe 的软件、OpenAI / Google 的生图工具都开始给图片写入 **C2PA 内容凭证**：谁签的名、用什么软件、
做过哪些操作、有没有用生成式 AI、作者是否允许拿去训练。这一版让博客在上传照片时读取并验证这些凭证，在影集里显示出来。

## 和隐私怎么取舍

上传照片时，博客一直会在浏览器里去掉文件里的全部元数据（EXIF、GPS……），这也会去掉凭证——凭证绑定的是文件的字节，
去掉任何一段元数据都会让它失效。所以这一版的做法是：

1. **去元数据之前先验证**：`web/src/photo-upload.ts` 先用 `@blog/core/c2pa-read` 的 `hasC2pa` 看文件里有没有内嵌的凭证
   （JPEG 的 APP11 JUMBF、PNG 的 `caBX` 块、WebP 的 `C2PA` 块、HEIF / AVIF 的 C2PA uuid 盒子）；没有就什么都不加载。
2. **有凭证才按需加载官方库**：`web/src/c2pa-client.ts` 加载 `@contentauth/c2pa-web` 0.17.2（JS 约 13 KB gzip；WASM 约 9 MB，从本站加载、带 SRI 校验，
   在 Web Worker 里运行），读出 manifest store，压成一份小摘要（`@blog/core/content-credentials` 的 `CredentialSummary`）。
3. **照旧去掉元数据再上传**；摘要跟着影集照片保存（`essay.photos[].cr`），页面上显示。

验证时**不发任何网络请求**：不取远程凭证（有的图片把凭证放在 XMP 里的一个网址上，去取就等于告诉第三方「正在上传哪张照片」）、
不查 OCSP、也不下载 C2PA 信任列表。所以签名有效时显示的是「签名有效（没有核对信任列表）」，而不是「可信」。

## 显示什么

影集里每张带凭证的照片，在 EXIF 条下面有一个「CR 内容凭证」小标签，展开是：

| 行 | 来源 |
|---|---|
| 状态 | 签名有效（没有核对信任列表）/ 无效：文件在签名后被改过，或签名有问题 |
| 签发者 | 签名证书里的组织名 |
| 生成工具 | claim generator（相机固件或软件） |
| 签名时间 | 签名时的时间戳 |
| 记录的操作 | `c2pa.actions`：创建 / 拍摄、打开、调色、裁剪…… |
| 生成式 AI | 由 IPTC 的 digitalSourceType 判断：AI 生成 / 包含 AI 生成的部分 / 凭证里没有记录 |
| AI 训练 | `c2pa.training-mining` / `cawg.training-mining`：允许 / 不允许 / 有条件允许（没声明就不显示） |
| 验证 | 上传时在浏览器里验证的日期；发布的图片已去掉元数据，凭证不随图片公开 |

AI 生成或含 AI 的照片，小标签上直接带一个「AI 生成 / 含 AI」标记；无效的凭证用提醒色。凭证里有没有位置信息只记一个布尔值，不存坐标，也不显示。

**不做「是不是 AI 图」的检测**：只读带签名的凭证。水印检测（例如 SynthID）有误判过真实照片的报道，而没有凭证的照片什么也证明不了。

## 后台

- 写文章 → 类型选「影集」→ 上传照片：带凭证的照片在列表里多一行绿色（有效）或琥珀色（无效）的说明，可以「移除」（移除后不随文章保存）。
- 插入正文的图片（不是影集照片）上传时也会验证，并在 EXIF 面板里说明「插入正文的图片不保存凭证」。
- 摘要也能经 MCP / REST 写入（`essay.photos[].cr`），用与前端同一份校验（多余字段、超长、控制字符、尖括号、不认识的值都会被拒）；
  不要手写——它只应该来自上传时的验证。

## CSP

正式站（Cloudflare Pages 的 `_headers`）的 CSP 多了两项：`script-src 'self' 'wasm-unsafe-eval'`（只放开 WASM 编译，不放开 `eval`）、
`worker-src 'self' blob:`（官方库在 blob: Worker 里运行）。浏览器验收里同时跑了旧 CSP 作对照：验证会被拦下，照片照常上传、不带凭证。

## 验收

- 单测：`hasC2pa` 用 c2pa-rs 的真实样本（`web/test/fixtures/c2pa/`）与合成的 PNG / WebP / HEIF 容器；`summarizeManifestStore` 用 c2pa-web 读出的真实 manifest store；
  AI 来源、训练声明、位置、信任状态；`validateCredentials` 与影集照片的 `cr` 字段；页面小标签（转义）；后台编辑器的隐藏字段读回与移除。Worker 端 MCP 写入读回与拒绝坏数据。
- `npm run e2e`：MCP 写入带凭证的影集 → 正式构建 → 影集页有小标签；`_headers` 的 CSP 带 `wasm-unsafe-eval` 与 `worker-src blob:`。
- 浏览器（演示站构建 + 正式 CSP）：普通照片不加载任何 C2PA 代码；有效样本约 0.35 秒验证完、WASM 只加载一次；被改过的样本显示无效；
  发布后公开页有两个小标签；axe 0 个严重问题（1280 浅色 / 390 深色）；无页面报错。

## 还没做

- **保留原文件**：让站长选择不去元数据、直接发布原文件，这样任何人都能用 Content Credentials 的验证工具再验证（需要确认文件和凭证里都没有位置信息，
  服务端也要相应放行）。
- **核对信任列表**：需要下载 C2PA 信任列表（网络请求 + CSP 放行），之后状态才能显示「可信」。
- **会员作品（社区发布）**：上传时已经会验证，但还没有地方保存和显示。
