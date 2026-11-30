/**
 * 拍摄手记卡片、EXIF 条：正文 :::notes 块（Markdown，经过 DOMPurify，所以这里不放 SVG / 按钮）和影集页共用。
 */
import { exifLine, SHOT_NOTE_KEYS, SHOT_NOTE_LABEL, type EssayExif, type ShotNote } from '@blog/core/essay-core';
import { credentialRows, type CredentialSummary } from '@blog/core/content-credentials';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** 可折叠的拍摄手记卡片（<details>，键盘 / 读屏原生支持）。 */
export function shotNotesHtml(n: ShotNote | null, title = '拍摄手记', open = false): string {
  if (!n) return '';
  const rows = SHOT_NOTE_KEYS.filter((k) => n[k])
    .map((k) => `<div class="shot-notes__row shot-notes__row--${k}"><dt>${SHOT_NOTE_LABEL[k]}</dt><dd>${esc(n[k])}</dd></div>`)
    .join('');
  const hint = [n.place, n.light].filter(Boolean).join(' · ');
  return `<details class="shot-notes"${open ? ' open' : ''}><summary><span class="shot-notes__t">${esc(title)}</span>${hint ? `<span class="shot-notes__hint">${esc(hint)}</span>` : ''}</summary><dl class="shot-notes__dl">${rows}</dl></details>`;
}

/** 1.66：内容凭证（C2PA）小标签，展开看签发者、工具、操作、AI 与训练声明；无效的凭证用提醒样式。 */
export function credentialsHtml(c: CredentialSummary | null | undefined): string {
  if (!c) return '';
  const label = c.state === 'invalid' ? '内容凭证无效' : '内容凭证';
  const rows = credentialRows(c).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  return `<details class="cred cred--${c.state}"><summary><span class="cred__k">CR</span>${esc(label)}${c.ai !== 'none' ? `<span class="cred__ai">${c.ai === 'generated' ? 'AI 生成' : '含 AI'}</span>` : ''}</summary><dl class="cred__dl">${rows}</dl></details>`;
}

/** EXIF 条：「iPhone 15 Pro · 26mm · f/1.8 · 1/120s · ISO 64」+ 拍摄时间。 */
export function exifStripHtml(x: EssayExif | null | undefined): string {
  const line = exifLine(x);
  if (!line && !x?.date) return '';
  return `<p class="exif-strip"><span class="exif-strip__k">EXIF</span>${line ? `<span class="exif-strip__v">${esc(line)}</span>` : ''}${x?.date ? `<time class="exif-strip__d">${esc(x.date)}</time>` : ''}</p>`;
}
