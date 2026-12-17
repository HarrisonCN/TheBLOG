import type { NoteStyle } from '@blog/core/note-style';
import type { BadgeDesign } from '@blog/core/badge-design';
/** 社区功能（好朋友、上传、语音、便利贴、节日、徽章）的数据类型：前端、演示 mock 与 Worker 保持一致。 */
export type BadgeStyle = 'pearlescent' | 'brushed-metal';
export interface Badge {
  /** 刻在徽章上的自定义编号，例如 FRIEND-0001 */
  code: string;
  label: string;
  style: BadgeStyle;
  /** DIY 设计（白名单校验；旧数据没有 → 按 style 显示预设） */
  design?: BadgeDesign;
  grantedAt: string;
}
export interface Member {
  id: number;
  email: string;
  name: string;
  avatarUrl: string;
  bio: string;
  website: string;
  badges: Badge[];
  joinedAt: string;
  provider: 'email' | 'google';
}
export type PublicMember = Omit<Member, 'email'>;
export interface Festival {
  id: string;
  name: string;
  /** MM-DD（每年）或 YYYY-MM-DD（农历节日等只在那一年） */
  date: string;
  days: number;
  theme: 'lunar' | 'xmas' | 'halloween' | 'fireworks';
  message: string;
  /** L91 卡片边框（不填按 theme） */
  frame?: 'xmas' | 'lunar' | 'moon' | 'love' | 'halloween' | 'fireworks' | 'winter' | 'harvest' | 'solemn' | 'spring' | 'civic';
  /** L91 节日期间登录是否发勋章（不填 = 发） */
  badge?: boolean;
  /** L94 witness = 只发见证者勋章，不出边框和横幅 */
  kind?: 'festival' | 'witness';
  /** L94 图标名 */
  icon?: string;
  /** L91 服务端换算好的开始日期（去年 / 今年 / 明年；农历节日靠它） */
  occurrences?: string[];
}
/** L91 节日勋章 */
export interface FestivalBadge { festivalId: string; name: string; year: number; frame: NonNullable<Festival['frame']>; grantedAt: string }
export const festivalFrame = (f: Pick<Festival, 'frame' | 'theme'>): NonNullable<Festival['frame']> => f.frame ?? (f.theme === 'lunar' || f.theme === 'xmas' || f.theme === 'halloween' ? f.theme : 'fireworks');
export interface Project {
  name: string;
  title: string;
  version: string;
  author: string;
  engine: string;
  downloads: number;
  url: string;
  description: string;
}
export interface GuestbookItem {
  id: number;
  name: string;
  content: string;
  website: string;
  status: 'pending' | 'approved' | 'hidden';
  createdAt: string;
}
export interface StickyNote {
  id: number;
  name: string;
  content: string;
  color: 'yellow' | 'pink' | 'blue' | 'green';
  /** 发帖人 DIY 的文字样式（严格校验过的对象；旧便签为 null → 默认样式）。 */
  style?: NoteStyle | null;
  reports: number;
  hidden: boolean;
  createdAt: string;
}
export interface UploadedFile {
  id: number;
  memberId: number;
  memberName: string;
  name: string;
  size: number;
  contentType: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  /** 演示模式：小文件以 data URL 保存在本地 */
  dataUrl?: string;
  /** 正式站：站长下载地址（/api/admin/inbox/files/:id/raw） */
  url?: string;
}
export interface VoiceMessage {
  id: number;
  name: string;
  durationMs: number;
  size: number;
  contentType: string;
  createdAt: string;
  read: boolean;
  dataUrl?: string;
  /** 正式站：站长试听地址（/api/admin/inbox/voice/:id/raw） */
  url?: string;
}
export interface Viewer {
  sid: string;
  name: string;
  avatar: string;
  member: boolean;
  page: string;
}

/** 某天是否在节日范围内：优先用服务端换算好的 occurrences（农历节日只有它）；旧数据按 MM-DD / YYYY-MM-DD 自己算。持续 days 天。 */
export function activeFestival(list: Festival[], now: Date): Festival | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const y = today.getFullYear();
  for (const f of list) {
    const starts = f.occurrences?.length ? f.occurrences : /^\d{4}-/.test(f.date) ? [f.date] : [`${y - 1}-${f.date}`, `${y}-${f.date}`];
    for (const s of starts) {
      const [sy, m, d] = s.split('-').map(Number);
      if (!sy || !m || !d) continue;
      if (today >= new Date(sy, m - 1, d) && today < new Date(sy, m - 1, d + Math.max(1, f.days))) return f;
    }
  }
  return null;
}
