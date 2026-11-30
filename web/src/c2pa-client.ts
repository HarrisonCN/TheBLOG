/**
 * 1.66：在浏览器里读取并验证照片自带的 C2PA 内容凭证（官方 @contentauth/c2pa-web）。
 * 只在 photo-upload.ts 发现文件里嵌着凭证时才按需加载：JS 约 13 KB（gzip），WASM 约 9 MB（只从本站加载，
 * 带 SRI 校验，用完留在浏览器缓存里）。验证在 Web Worker 里跑，不发任何网络请求：
 * 不拉远程 manifest（那会把「正在上传哪张照片」告诉第三方），不查 OCSP，也不下载 C2PA 信任列表——
 * 所以签名有效时的状态是「签名有效（没有核对信任列表）」。
 * 需要 CSP 允许 'wasm-unsafe-eval'（编译 WASM）与 blob: Worker（prerender 生成的 _headers 已放开）。
 */
import { Context, createC2pa, Reader, type C2pa } from '@contentauth/c2pa-web';
import wasmSrc from '@contentauth/c2pa-web/resources/c2pa.wasm?url';
import type { CredentialSummary } from '@blog/core/content-credentials';
import { summarizeManifestStore } from '@blog/core/c2pa-read';

let c2pa: Promise<C2pa> | null = null;
const context = () => new Context({ verify: { remoteManifestFetch: false, ocspFetch: false } });

/** 读取并验证；文件里没有凭证时 null。失败（格式不支持、文件损坏）抛错，由调用方提示。 */
export async function readCredentials(file: Blob, type: string, now: Date = new Date()): Promise<CredentialSummary | null> {
  c2pa ??= createC2pa({ wasmSrc }).catch((e) => {
    c2pa = null;
    throw e;
  });
  const reader = await Reader.fromBlob(await c2pa, type || undefined, file, context());
  if (!reader) return null;
  return summarizeManifestStore(await reader.manifestStore(), now.toISOString());
}
