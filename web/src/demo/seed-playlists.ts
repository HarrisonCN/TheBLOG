/**
 * L102 / v1.102.0 歌单演示数据：主题、作者昵称、场景和内容全部虚构；草稿不公开。
 */
import type { Item, Track } from '@blog/core/playlists-core';
import type { State } from './mock-playlists';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, song: string, vibe: string, next: string): Track => ({ date, song, vibe, next });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'commute-mix', title: '通勤路上的轻快歌单', summary: '虚构示例：二十分钟通勤，从醒盹到进办公室。', date: '2026-12-15', author: '松子',
      theme: '早高峰通勤（虚构）', scene: '地铁车厢', category: 'pop', energy: 'calm', moment: 'commute',
      intro: '虚构的歌单。挑了几首节奏轻快的，顺便写下适合谁听。',
      pitch: '适合每天挤地铁、想提提神的人。',
      tracks: [
        v('2026-11-02', '晨光小调（虚构）', '一听就醒了', '接一首更快的。'),
        v('2026-11-02', '步行街（虚构）', '脚步不自觉变快', '换成纯乐器版试试。'),
        v('2026-11-03', '准点到站（虚构）', '刚好够走到公司', '结尾留一首安静的。'),
      ],
    }),
    mk({
      slug: 'desk-mix', title: '写代码时的背景歌单', summary: '虚构示例：不抢注意力的纯音乐。', date: '2026-12-10', author: '云朵',
      theme: '伏案写作（虚构）', scene: '书桌前', category: 'light', energy: 'mid', moment: 'run',
      intro: '虚构的歌单。专心做事时只想要轻轻的背景声。',
      pitch: '适合需要长时间专注的人。',
      tracks: [
        v('2026-10-05', '静水（虚构）', '不抢注意力', '再放一首更慢的。'),
        v('2026-10-12', '键盘节拍（虚构）', '节奏稳，不容易走神', '音量调低一点。'),
        v('2026-11-09', '午后窗边（虚构）', '适合收尾', '加一首钢琴曲。'),
      ],
    }),
    mk({
      slug: 'rainy-mix', title: '雨天窝在家的歌单', summary: '虚构示例：下雨天适合慢慢听的几首歌。', date: '2026-12-06', author: '北辰',
      theme: '雨天在家（虚构）', scene: '客厅沙发', category: 'rock', energy: 'mid', moment: 'desk',
      intro: '虚构的歌单。雨天不想出门，就听点柔和的。',
      pitch: '适合想静一静的人。',
      tracks: [
        v('2026-10-12', '雨声前奏（虚构）', '气氛一下就慢下来', '接一首带吉他的。'),
        v('2026-11-09', '窗边的茶（虚构）', '很适合发呆', '结尾放一首老歌。'),
      ],
    }),
    mk({
      slug: 'draft-mix', title: '草稿：还没写完的歌单', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      theme: '草稿', scene: '草稿', category: 'other', energy: 'calm', moment: 'run', intro: '草稿。', pitch: '草稿。', status: 'draft',
      tracks: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
