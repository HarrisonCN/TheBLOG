/**
 * 1.66：上传时才用到的 C2PA 读取工具（只被 web 的 photo-upload.ts / c2pa-client.ts 按需加载，不进前台首屏）：
 * - hasC2pa：不加载 WASM，先看文件里有没有内嵌的凭证（JPEG APP11 JUMBF、PNG caBX、WebP C2PA 块、HEIF / AVIF 的 C2PA uuid 盒子）；
 * - summarizeManifestStore：@contentauth/c2pa-web 读出的 manifest store → 摘要（content-credentials.ts 的 CredentialSummary）。
 * 只认内嵌的凭证：放在 XMP 里的远程凭证地址不去取（那会把「正在上传哪张照片」告诉第三方）。
 */
import type { CredentialAi, CredentialState, CredentialSummary, CredentialTraining } from './content-credentials';

// ------------------------------------------------------------ 嗅探（不加载 WASM）
const ascii = (b: Uint8Array, at: number, s: string) => {
  if (at + s.length > b.length) return false;
  for (let i = 0; i < s.length; i++) if (b[at + i] !== s.charCodeAt(i)) return false;
  return true;
};
const indexOf = (b: Uint8Array, s: string, from: number, to: number) => {
  for (let i = from; i <= Math.min(to, b.length) - s.length; i++) if (ascii(b, i, s)) return i;
  return -1;
};
const u16 = (b: Uint8Array, i: number) => (b[i]! << 8) | b[i + 1]!;
const u32 = (b: Uint8Array, i: number) => ((b[i]! << 24) >>> 0) + ((b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!);
const u32le = (b: Uint8Array, i: number) => (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | ((b[i + 3]! << 24) >>> 0)) >>> 0;
/** C2PA 在 ISO BMFF（HEIF / AVIF / MP4）里用的 uuid 盒子 */
const C2PA_UUID = [0xd8, 0xfe, 0xc3, 0xd6, 0x1b, 0x0e, 0x48, 0x3c, 0x92, 0x97, 0x58, 0x28, 0x87, 0x7e, 0xc4, 0x81];

/** 文件里有没有 C2PA 凭证（只看容器结构，不验证）。 */
export function hasC2pa(b: Uint8Array): boolean {
  // JPEG：APP11（FFEB）段里的 JUMBF（"JP" + 盒子），超级盒子的描述里带 c2pa 标签
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) {
      const marker = b[i + 1]!;
      if (marker === 0xda || marker === 0xd9) break;
      const len = u16(b, i + 2);
      if (len < 2) break;
      if (marker === 0xeb && ascii(b, i + 4, 'JP') && indexOf(b, 'jumb', i + 4, i + 2 + len) >= 0 && indexOf(b, 'c2pa', i + 4, i + 2 + len) >= 0) return true;
      i += 2 + len;
    }
    return false;
  }
  // PNG：caBX 块
  if (ascii(b, 1, 'PNG') && b[0] === 0x89) {
    let i = 8;
    while (i + 8 <= b.length) {
      const len = u32(b, i);
      if (ascii(b, i + 4, 'caBX')) return true;
      if (ascii(b, i + 4, 'IEND')) break;
      i += 12 + len;
    }
    return false;
  }
  // WebP：RIFF 里的 C2PA 块
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')) {
    let i = 12;
    while (i + 8 <= b.length) {
      const len = u32le(b, i + 4);
      if (ascii(b, i, 'C2PA')) return true;
      i += 8 + len + (len & 1);
    }
    return false;
  }
  // HEIF / AVIF：顶层 uuid 盒子
  if (ascii(b, 4, 'ftyp')) {
    let i = 0;
    while (i + 8 <= b.length) {
      let size = u32(b, i);
      if (size === 1 && i + 16 <= b.length) size = u32(b, i + 12); // 64 位长度（只取低 32 位，足够）
      if (ascii(b, i + 4, 'uuid') && C2PA_UUID.every((x, k) => b[i + 8 + k] === x)) return true;
      if (size < 8) break;
      i += size;
    }
  }
  return false;
}

// ------------------------------------------------------------ manifest store → 摘要
type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '');

const DST = 'digitalsourcetype/';
function aiOf(sourceTypes: string[]): CredentialAi {
  const t = sourceTypes.map((s) => s.slice(s.lastIndexOf(DST) >= 0 ? s.lastIndexOf(DST) + DST.length : 0));
  if (t.includes('compositeWithTrainedAlgorithmicMedia')) return 'composite';
  if (t.includes('trainedAlgorithmicMedia')) return 'generated';
  return 'none';
}

function trainingOf(assertions: Json[]): CredentialTraining | undefined {
  const uses: string[] = [];
  for (const a of assertions) {
    if (!/^(c2pa|cawg)\.training-mining$/.test(String(a.label))) continue;
    const entries = isObj(a.data) && isObj(a.data.entries) ? a.data.entries : {};
    for (const e of Object.values(entries)) if (isObj(e) && typeof e.use === 'string') uses.push(e.use);
  }
  if (uses.includes('notAllowed')) return 'notAllowed';
  if (uses.includes('constrained')) return 'constrained';
  if (uses.includes('allowed')) return 'allowed';
  return undefined;
}

function appOf(m: Json): string {
  const info = m.claim_generator_info;
  if (Array.isArray(info) && isObj(info[0])) {
    const first = info[0];
    return str([first.name, first.version].filter((x) => typeof x === 'string' && x).join(' '), 80);
  }
  if (isObj(info)) return str([info.name, info.version].filter((x) => typeof x === 'string' && x).join(' '), 80);
  return str(typeof m.claim_generator === 'string' ? m.claim_generator.split(' ')[0] : '', 80);
}

/** c2pa-web Reader.manifestStore() 的结果 → 摘要；没有活动 manifest 时 null。 */
export function summarizeManifestStore(store: unknown, checkedAt: string): CredentialSummary | null {
  if (!isObj(store) || !isObj(store.manifests)) return null;
  const m = typeof store.active_manifest === 'string' ? store.manifests[store.active_manifest] : undefined;
  if (!isObj(m)) return null;
  const vs = String(store.validation_state ?? '');
  const state: CredentialState = vs === 'Trusted' ? 'trusted' : vs === 'Valid' ? 'valid' : 'invalid';
  const sig = isObj(m.signature_info) ? m.signature_info : {};
  const assertions = Array.isArray(m.assertions) ? m.assertions.filter(isObj) : [];
  const actions: string[] = [];
  const sourceTypes: string[] = [];
  let location = false;
  for (const a of assertions) {
    const label = String(a.label ?? '');
    if (/^c2pa\.actions(\.v2)?$/.test(label) && isObj(a.data) && Array.isArray(a.data.actions)) {
      for (const act of a.data.actions) {
        if (!isObj(act)) continue;
        const name = str(act.action, 60).replace(/^c2pa\./, '');
        if (/^[a-z_.]{1,40}$/.test(name) && !actions.includes(name)) actions.push(name);
        if (typeof act.digitalSourceType === 'string') sourceTypes.push(act.digitalSourceType);
      }
    }
    if (/^stds\.exif$/.test(label) && isObj(a.data) && Object.keys(a.data).some((k) => /GPS/i.test(k))) location = true;
    if (/^c2pa\.location/.test(label) || /^stds\.metadata/.test(label) && JSON.stringify(a.data ?? '').includes('GPS')) location = true;
  }
  const signedAt = typeof sig.time === 'string' && !Number.isNaN(Date.parse(sig.time)) ? new Date(sig.time).toISOString() : undefined;
  const app = appOf(m);
  const training = trainingOf(assertions);
  return {
    state,
    issuer: str(sig.issuer, 80) || str(sig.common_name, 80) || '未知签发者',
    ...(signedAt ? { signedAt } : {}),
    ...(app ? { app } : {}),
    actions: actions.slice(0, 12),
    ai: aiOf(sourceTypes),
    ...(training ? { training } : {}),
    location,
    checkedAt,
  };
}
