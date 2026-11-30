/**
 * 1.66：照片的来源凭证（C2PA Content Credentials）。
 *
 * 上传前在浏览器里（web/src/c2pa-client.ts，按需加载官方 @contentauth/c2pa-web）读取并验证照片自带的凭证，
 * 把结果压成一份小的摘要存进影集照片（essay photo 的 cr 字段），然后照旧去掉文件里的全部元数据（保护隐私）。
 * 发布的图片已经不带凭证，所以页面上写明「上传时验证」。不做「是不是 AI 图」的检测：只读带签名的凭证。
 *
 * 这个模块是纯函数、零依赖，web 与 worker 共用（页面渲染与影集校验都要用，保持很小）：
 * - validateCredentials：存储前的严格校验（worker 与前端同一份）；
 * - credentialRows / CREDENTIAL_STATE_LABEL：页面与后台的中文说明。
 * 只在上传时用到的「嗅探文件里有没有凭证」与「manifest store → 摘要」在 c2pa-read.ts（按需加载，不进前台首屏）。
 */

export type CredentialState = 'trusted' | 'valid' | 'invalid';
export type CredentialAi = 'none' | 'generated' | 'composite';
export type CredentialTraining = 'allowed' | 'notAllowed' | 'constrained';

export interface CredentialSummary {
  /** trusted：签名有效且签发者在信任列表里；valid：签名有效（未核对信任列表）；invalid：签名或内容校验失败 */
  state: CredentialState;
  /** 签发者（证书里的组织名） */
  issuer: string;
  /** 签名时间（ISO 8601，可能没有） */
  signedAt?: string;
  /** 写入凭证的软件 / 设备（claim generator） */
  app?: string;
  /** 记录的操作（去掉 c2pa. 前缀，例如 created、opened、color_adjustments） */
  actions: string[];
  /** 生成式 AI：none / generated（AI 生成）/ composite（含 AI 生成的部分） */
  ai: CredentialAi;
  /** 作者对 AI 训练 / 数据挖掘的声明 */
  training?: CredentialTraining;
  /** 凭证里带了位置信息（只记有没有，不存坐标） */
  location: boolean;
  /** 上传者的浏览器验证的时间（ISO 8601） */
  checkedAt: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// ------------------------------------------------------------ 存储前校验
export interface CredentialIssue {
  path: string;
  message: string;
}
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const TEXT = /^[^\u0000-\u001f\u007f<>]*$/;
const KEYS = ['state', 'issuer', 'signedAt', 'app', 'actions', 'ai', 'training', 'location', 'checkedAt'];

/** 严格校验一份摘要（多余字段、超长、控制字符、尖括号都报错）；undefined / null 返回 null 且没有问题。 */
export function validateCredentials(v: unknown, path = 'cr'): { cr: CredentialSummary | null; issues: CredentialIssue[] } {
  const issues: CredentialIssue[] = [];
  if (v === undefined || v === null) return { cr: null, issues };
  const bad = (k: string, message: string) => issues.push({ path: k ? `${path}.${k}` : path, message });
  if (!isObj(v)) return { cr: null, issues: [{ path, message: '内容凭证必须是对象' }] };
  for (const k of Object.keys(v)) if (!KEYS.includes(k)) bad(k, '不认识的字段');
  if (!['trusted', 'valid', 'invalid'].includes(v.state as string)) bad('state', '只能是 trusted / valid / invalid');
  const text = (k: string, max: number, required: boolean) => {
    const s = v[k];
    if (s === undefined && !required) return undefined;
    if (typeof s !== 'string' || !s.trim() || s.length > max || !TEXT.test(s)) {
      bad(k, `需要 1–${max} 字，不能有控制字符或尖括号`);
      return undefined;
    }
    return s.trim();
  };
  const issuer = text('issuer', 80, true);
  const app = text('app', 80, false);
  for (const k of ['signedAt', 'checkedAt'] as const) {
    const s = v[k];
    if (s === undefined && k === 'signedAt') continue;
    if (typeof s !== 'string' || !ISO.test(s)) bad(k, '时间格式：2026-11-30T09:00:00Z');
  }
  const actions = Array.isArray(v.actions) ? v.actions : [];
  if (!Array.isArray(v.actions) || actions.length > 12 || actions.some((a) => typeof a !== 'string' || !/^[a-z_.]{1,40}$/.test(a))) bad('actions', '最多 12 个操作，每个是小写字母、下划线或点');
  if (!['none', 'generated', 'composite'].includes(v.ai as string)) bad('ai', '只能是 none / generated / composite');
  if (v.training !== undefined && !['allowed', 'notAllowed', 'constrained'].includes(v.training as string)) bad('training', '只能是 allowed / notAllowed / constrained');
  if (typeof v.location !== 'boolean') bad('location', '只能是 true / false');
  if (issues.length) return { cr: null, issues };
  return {
    cr: {
      state: v.state as CredentialState,
      issuer: issuer!,
      ...(v.signedAt ? { signedAt: v.signedAt as string } : {}),
      ...(app ? { app } : {}),
      actions: actions as string[],
      ai: v.ai as CredentialAi,
      ...(v.training ? { training: v.training as CredentialTraining } : {}),
      location: v.location as boolean,
      checkedAt: v.checkedAt as string,
    },
    issues,
  };
}

// ------------------------------------------------------------ 中文说明
export const CREDENTIAL_STATE_LABEL: Record<CredentialState, string> = {
  trusted: '签名有效，签发者在 C2PA 信任列表里',
  valid: '签名有效（没有核对信任列表）',
  invalid: '无效：文件在签名后被改过，或签名有问题',
};
export const CREDENTIAL_AI_LABEL: Record<CredentialAi, string> = { none: '凭证里没有生成式 AI 的记录', generated: 'AI 生成', composite: '包含 AI 生成的部分' };
export const CREDENTIAL_TRAINING_LABEL: Record<CredentialTraining, string> = { allowed: '允许', notAllowed: '不允许', constrained: '有条件允许' };
const ACTION_LABEL: Record<string, string> = {
  created: '创建 / 拍摄', opened: '打开', edited: '编辑', color_adjustments: '调色', cropped: '裁剪', resized: '缩放', filtered: '滤镜',
  placed: '置入', converted: '转换格式', drawing: '绘制', published: '发布', removed: '移除', transcoded: '转码', orientation: '旋转',
  repackaged: '重新封装', unknown: '其他',
};
export const actionLabel = (a: string) => ACTION_LABEL[a] ?? a;

/** 页面 / 后台显示用的行：[名称, 值]。 */
export function credentialRows(c: CredentialSummary): [string, string][] {
  return [
    ['状态', CREDENTIAL_STATE_LABEL[c.state]],
    ['签发者', c.issuer],
    ...(c.app ? ([['生成工具', c.app]] as [string, string][]) : []),
    ...(c.signedAt ? ([['签名时间', c.signedAt.slice(0, 10)]] as [string, string][]) : []),
    ...(c.actions.length ? ([['记录的操作', c.actions.map(actionLabel).join('、')]] as [string, string][]) : []),
    ['生成式 AI', CREDENTIAL_AI_LABEL[c.ai]],
    ...(c.training ? ([['AI 训练', CREDENTIAL_TRAINING_LABEL[c.training]]] as [string, string][]) : []),
    ['验证', `上传时在浏览器里验证（${c.checkedAt.slice(0, 10)}）；发布的图片已去掉元数据，凭证不随图片公开`],
  ];
}
