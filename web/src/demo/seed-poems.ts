/**
 * L106 / v1.106.0 诗歌角演示数据：主题、作者昵称、来处和内容全部虚构；草稿不公开。
 */
import type { Item, Stanza } from '@blog/core/poems-core';
import type { State } from './mock-poems';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, couplet: string, imagery: string, felt: string): Stanza => ({ date, couplet, imagery, felt });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'rain-window', title: '雨天窗边的现代诗', summary: '虚构示例：一首写雨天窗边的现代诗，意象怎么落到句子里。', date: '2026-12-15', author: '松子',
      theme: '窗边的雨（虚构）', place: '旧书桌', category: 'modern', mood: 'calm', rhyme: 'rhymed',
      intro: '虚构的诗歌角。把每一节的句子和意象都写下来。',
      fit: '适合刚开始写现代诗的人。',
      stanzas: [
        v('2026-11-02', '雨落在窗台（虚构）', '雨滴', '先写眼前的东西。'),
        v('2026-11-02', '玻璃上的水痕（虚构）', '水痕', '慢一点读。'),
        v('2026-11-03', '灯亮了（虚构）', '灯光', '结尾留一点空白。'),
      ],
    }),
    mk({
      slug: 'autumn-night', title: '秋夜怀远的古风绝句', summary: '虚构示例：一首秋夜怀远的绝句，四句怎么押韵。', date: '2026-12-10', author: '云朵',
      theme: '秋夜怀远（虚构）', place: '小院', category: 'classic', mood: 'lively', rhyme: 'mixed',
      intro: '虚构的诗歌角。想试试古风的平仄。',
      fit: '适合想练古风绝句的人。',
      stanzas: [
        v('2026-10-05', '月上枝头（虚构）', '月光', '起句别太满。'),
        v('2026-10-12', '风过竹林（虚构）', '竹影', '承句要接得住。'),
        v('2026-11-09', '灯下思远（虚构）', '远行', '结句留余味。'),
      ],
    }),
    mk({
      slug: 'spring-pond', title: '春天池塘的俳句', summary: '虚构示例：一首春天池塘的俳句，十七音怎么取舍。', date: '2026-12-06', author: '北辰',
      theme: '池塘青蛙（虚构）', place: '河边', category: 'haiku', mood: 'calm', rhyme: 'free',
      intro: '虚构的诗歌角。刚学俳句，想记下取舍。',
      fit: '适合想写极短诗的人。',
      stanzas: [
        v('2026-10-12', '池塘（虚构）', '池水', '只写一个画面。'),
        v('2026-11-09', '蛙声（虚构）', '蛙跃', '最后一句要轻。'),
      ],
    }),
    mk({
      slug: 'draft-poem', title: '草稿：还没写完的诗', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      theme: '草稿', place: '草稿', category: 'other', mood: 'calm', rhyme: 'mixed', intro: '草稿。', fit: '草稿。', status: 'draft',
      stanzas: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
