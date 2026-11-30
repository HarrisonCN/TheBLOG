// @vitest-environment happy-dom
/**
 * 1.66：照片的来源凭证（C2PA Content Credentials）
 * - hasC2pa：真实样本（c2pa-rs 的 CA.jpg / XCA.jpg）里嵌着凭证；普通照片、远程凭证、损坏的文件都不算；PNG / WebP / HEIF 的容器也认；
 * - summarizeManifestStore：用 c2pa-web 读出的真实 manifest store 得到摘要（有效 / 无效、签发者、工具、操作）；AI 来源、训练声明、位置；
 * - validateCredentials：存储前的严格校验；影集照片的 cr 字段走同一份校验；
 * - 页面上的「内容凭证」小标签与后台影集编辑器（隐藏字段读回、移除）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { credentialRows, validateCredentials } from '@blog/core/content-credentials';
import { hasC2pa, summarizeManifestStore } from '@blog/core/c2pa-read';
import { validateEssay } from '@blog/core/essay-core';
import { credentialsHtml } from '../src/essay-view';
import { photoRowHtml, readPhotos } from '../src/admin-essay';

const FX = join(__dirname, 'fixtures');
const bytes = (p: string) => new Uint8Array(readFileSync(join(FX, p)));
const store = (n: string) => JSON.parse(readFileSync(join(FX, 'c2pa', `${n}.store.json`), 'utf8'));
const AT = '2026-11-30T10:00:00.000Z';

const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
const asc = (s: string) => [...s].map((c) => c.charCodeAt(0));

describe('hasC2pa（不加载 WASM 的容器嗅探）', () => {
  it('c2pa-rs 的样本里有内嵌凭证；普通照片没有', () => {
    expect(hasC2pa(bytes('c2pa/CA.jpg'))).toBe(true);
    expect(hasC2pa(bytes('c2pa/XCA.jpg'))).toBe(true);
    for (const f of ['exif/plain.jpg', 'exif/iphone-gps.jpg', 'exif/iphone-gps.png', 'exif/iphone-gps.webp']) expect(hasC2pa(bytes(f)), f).toBe(false);
  });

  it('PNG 的 caBX 块、WebP 的 C2PA 块、HEIF / AVIF 的 C2PA uuid 盒子', () => {
    const png = new Uint8Array([0x89, ...asc('PNG\r\n\x1a\n'), ...be32(4), ...asc('caBX'), 1, 2, 3, 4, 0, 0, 0, 0, ...be32(0), ...asc('IEND'), 0, 0, 0, 0]);
    expect(hasC2pa(png)).toBe(true);
    const webp = new Uint8Array([...asc('RIFF'), ...le32(20), ...asc('WEBP'), ...asc('C2PA'), ...le32(3), 1, 2, 3, 0]);
    expect(hasC2pa(webp)).toBe(true);
    const uuid = [0xd8, 0xfe, 0xc3, 0xd6, 0x1b, 0x0e, 0x48, 0x3c, 0x92, 0x97, 0x58, 0x28, 0x87, 0x7e, 0xc4, 0x81];
    const heif = new Uint8Array([...be32(16), ...asc('ftypheic'), 0, 0, 0, 0, ...be32(28), ...asc('uuid'), ...uuid, 0, 0, 0, 0]);
    expect(hasC2pa(heif)).toBe(true);
    heif[24] = 0; // 改一个字节的 uuid → 不是 C2PA
    expect(hasC2pa(heif)).toBe(false);
  });

  it('截断、乱码、空文件都返回 false，不抛错', () => {
    const ca = bytes('c2pa/CA.jpg');
    for (const b of [new Uint8Array(), new Uint8Array([0xff, 0xd8]), ca.slice(0, 30), new Uint8Array(256).fill(0xff), new Uint8Array([...asc('RIFF'), 0xff, 0xff, 0xff, 0x7f, ...asc('WEBP')])]) {
      expect(() => hasC2pa(b)).not.toThrow();
    }
    expect(hasC2pa(ca.slice(0, 30))).toBe(false);
  });
});

describe('summarizeManifestStore（真实的 manifest store）', () => {
  it('有效的凭证：签发者、签名时间、工具、操作', () => {
    expect(summarizeManifestStore(store('CA'), AT)).toEqual({
      state: 'valid',
      issuer: 'C2PA Test Signing Cert',
      signedAt: '2024-08-06T21:53:37.000Z',
      app: 'make_test_images 0.33.1',
      actions: ['opened', 'color_adjustments'],
      ai: 'none',
      location: false,
      checkedAt: AT,
    });
    expect(summarizeManifestStore(store('C'), AT)).toMatchObject({ state: 'valid', actions: ['created'] });
    expect(summarizeManifestStore(store('cloud'), AT)).toMatchObject({ state: 'valid', issuer: 'Adobe Inc.', actions: [] });
  });

  it('签名后被改过的文件：invalid', () => {
    expect(summarizeManifestStore(store('XCA'), AT)?.state).toBe('invalid');
  });

  it('AI 生成 / 含 AI、训练声明、位置、信任列表、没有活动 manifest', () => {
    const base = store('C');
    const m = base.manifests[base.active_manifest];
    const withAssertions = (assertions: unknown[], state = 'Valid') => ({ ...base, validation_state: state, manifests: { [base.active_manifest]: { ...m, assertions } } });
    const act = (dst: string) => ({ label: 'c2pa.actions.v2', data: { actions: [{ action: 'c2pa.created', digitalSourceType: `http://cv.iptc.org/newscodes/digitalsourcetype/${dst}` }] } });
    expect(summarizeManifestStore(withAssertions([act('trainedAlgorithmicMedia')]), AT)?.ai).toBe('generated');
    expect(summarizeManifestStore(withAssertions([act('compositeWithTrainedAlgorithmicMedia')]), AT)?.ai).toBe('composite');
    expect(summarizeManifestStore(withAssertions([act('digitalCapture')]), AT)?.ai).toBe('none');
    const tm = (use: string) => ({ label: 'cawg.training-mining', data: { entries: { 'cawg.ai_generative_training': { use }, 'cawg.data_mining': { use: 'allowed' } } } });
    expect(summarizeManifestStore(withAssertions([tm('notAllowed')]), AT)?.training).toBe('notAllowed');
    expect(summarizeManifestStore(withAssertions([tm('constrained')]), AT)?.training).toBe('constrained');
    expect(summarizeManifestStore(withAssertions([]), AT)?.training).toBeUndefined();
    expect(summarizeManifestStore(withAssertions([{ label: 'stds.exif', data: { 'exif:GPSLatitude': '39,21.102N' } }]), AT)?.location).toBe(true);
    expect(summarizeManifestStore(withAssertions([], 'Trusted'), AT)?.state).toBe('trusted');
    expect(summarizeManifestStore({ manifests: {}, active_manifest: 'x' }, AT)).toBeNull();
    expect(summarizeManifestStore(null, AT)).toBeNull();
  });
});

describe('validateCredentials 与影集照片的 cr 字段', () => {
  const ok = summarizeManifestStore(store('CA'), AT)!;

  it('摘要原样通过；null / undefined → null；坏数据逐项报错', () => {
    expect(validateCredentials(ok)).toEqual({ cr: ok, issues: [] });
    expect(validateCredentials(undefined)).toEqual({ cr: null, issues: [] });
    const bad = validateCredentials({ ...ok, state: 'great', issuer: '<b>x</b>', actions: ['A B'], ai: 'maybe', training: 'yes', location: 'no', checkedAt: '昨天', extra: 1 });
    expect(bad.cr).toBeNull();
    expect(bad.issues.map((i) => i.path).sort()).toEqual(['cr.actions', 'cr.ai', 'cr.checkedAt', 'cr.extra', 'cr.issuer', 'cr.location', 'cr.state', 'cr.training'].sort());
    expect(validateCredentials({ ...ok, actions: Array.from({ length: 13 }, () => 'edited') }).issues[0]?.path).toBe('cr.actions');
  });

  it('影集照片可以带 cr；坏的 cr 报在 photos.N.cr.*', () => {
    const photo = { src: 'https://img.example/a.jpg', alt: 'a', caption: '', credit: '', width: 10, height: 10, exif: {}, notes: null };
    const r = validateEssay({ layout: 'single', photos: [{ ...photo, cr: ok }, photo] });
    expect(r.issues).toEqual([]);
    expect(r.essay!.photos[0]!.cr).toEqual(ok);
    expect('cr' in r.essay!.photos[1]!).toBe(false);
    const bad = validateEssay({ layout: 'single', photos: [{ ...photo, cr: { ...ok, issuer: '' } }] });
    expect(bad.issues.map((i) => i.path)).toEqual(['photos.0.cr.issuer']);
  });

  it('说明行：状态、签发者、工具、日期、操作、AI、验证方式', () => {
    const rows = Object.fromEntries(credentialRows(ok));
    expect(rows['状态']).toBe('签名有效（没有核对信任列表）');
    expect(rows['签发者']).toBe('C2PA Test Signing Cert');
    expect(rows['记录的操作']).toBe('打开、调色');
    expect(rows['生成式 AI']).toBe('凭证里没有生成式 AI 的记录');
    expect(rows['验证']).toContain('上传时在浏览器里验证');
  });
});

describe('页面与后台', () => {
  const ok = summarizeManifestStore(store('CA'), AT)!;

  it('页面：「内容凭证」小标签，展开是说明；无效的凭证用提醒样式；数据都转义；没有凭证不输出', () => {
    document.body.innerHTML = credentialsHtml({ ...ok, issuer: 'A & <B>' });
    expect(document.querySelector('summary')!.textContent).toBe('CR内容凭证');
    expect(document.querySelector('.cred__dl')!.textContent).toContain('A & <B>');
    expect(document.querySelectorAll('.cred__dl b')).toHaveLength(0);
    expect(credentialsHtml({ ...ok, state: 'invalid' })).toContain('cred--invalid');
    expect(credentialsHtml({ ...ok, ai: 'generated' })).toContain('AI 生成');
    expect(credentialsHtml(undefined)).toBe('');
  });

  it('后台影集编辑器：凭证存在隐藏字段里，读回就是原样；「移除」后不再带', () => {
    const photo = { src: 'https://img.example/a.jpg', alt: '', caption: '', credit: '', width: 10, height: 10, exif: { camera: '', lens: '', focal: '', aperture: '', shutter: '', iso: '', date: '' }, notes: null };
    document.body.innerHTML = `<form><ol>${photoRowHtml({ ...photo, cr: ok }, 0)}${photoRowHtml(photo, 1)}</ol></form>`;
    const form = document.querySelector('form')!;
    let photos = readPhotos(form);
    expect(photos[0]!.cr).toEqual(ok);
    expect('cr' in photos[1]!).toBe(false);
    expect(document.querySelector('[data-ep-cr]')!.textContent).toContain('C2PA Test Signing Cert');
    // 隐藏字段被改坏 → 不带
    form.querySelector<HTMLInputElement>('[data-ep-f="cr"]')!.value = '{"state":"great"}';
    expect('cr' in readPhotos(form)[0]!).toBe(false);
    form.querySelector('[data-ep-cr]')!.remove();
    photos = readPhotos(form);
    expect('cr' in photos[0]!).toBe(false);
  });
});
