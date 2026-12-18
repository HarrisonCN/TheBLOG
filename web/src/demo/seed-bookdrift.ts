/**
 * L96 / v1.96.0 图书漂流演示数据：书友昵称、城市记录和留言全部虚构；书是常见的公版或泛称书目，不代表真实的漂流活动；草稿不公开。
 */
import type { Hop, Item } from '@blog/core/bookdrift-core';
import type { State } from './mock-bookdrift';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const h = (date: string, city: string, holder: string, note: string): Hop => ({ date, city, holder, note });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'little-prince-relay', title: '一本《小王子》的接力', summary: '虚构示例：从北京出发，已经传到第四位书友手里。', date: '2026-12-15', author: '松子',
      book: '小王子', bookAuthor: '圣埃克苏佩里', genre: 'novel', mode: 'relay', condition: 'good',
      intro: '虚构的漂流。薄薄一本，一个晚上就能读完，适合在冬天传来传去。每一站都在扉页写一句话。',
      rules: '读完两周内寄给排在下一位的书友；在扉页写一句话，不写真实姓名和地址。',
      hops: [
        h('2026-10-02', '北京', '松子', '第一站：在扉页画了一只小狐狸。'),
        h('2026-10-20', '天津', '海鸥', '在火车上读完的，窗外刚好是日落。'),
        h('2026-11-09', '济南', '青禾', '书角有点卷了，用书夹压了一晚。'),
        h('2026-11-30', '南京', '木舟', '读到玫瑰那一章停了很久。'),
      ],
    }),
    mk({
      slug: 'science-pocketbook', title: '口袋科普书，送给下一位', summary: '虚构示例：读完就送，不用还。', date: '2026-12-12', author: '云朵',
      book: '给孩子的星空课', bookAuthor: '佚名编者', genre: 'science', mode: 'give', condition: 'new',
      intro: '虚构的漂流。一本讲星座和月相的小书，图很多，大人看也有意思。',
      rules: '读完送给想要的下一位书友即可，送出后在这里补一站记录。',
      hops: [
        h('2026-11-18', '成都', '云朵', '买重了一本，就让它出去走走。'),
        h('2026-12-05', '重庆', '小满', '周末带去天台对着看了猎户座。'),
      ],
    }),
    mk({
      slug: 'essay-lend', title: '借你读一本散文集', summary: '虚构示例：读完请还回来，路上可以多停几站。', date: '2026-12-08', author: '北辰',
      book: '四季随笔', bookAuthor: '佚名', genre: 'essay', mode: 'lend', condition: 'worn',
      intro: '虚构的漂流。一篇一个季节，很适合睡前读一两篇。',
      rules: '借阅：每站最多一个月，最后一位读完寄回发起人。',
      hops: [
        h('2026-09-01', '杭州', '北辰', '出发前把旧书签夹在了秋天那一篇。'),
        h('2026-09-28', '苏州', '夏至', '读完夏天那篇，去河边走了一圈。'),
        h('2026-10-30', '上海', '阿栗', '在地铁上读，坐过了一站。'),
        h('2026-11-25', '杭州', '北辰', '回到发起人手里，书签换成了一片银杏叶。'),
      ],
    }),
    mk({
      slug: 'draft-drift', title: '草稿：还没出发的书', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      book: '草稿', bookAuthor: '草稿', genre: 'other', mode: 'relay', condition: 'good', intro: '草稿。', rules: '草稿。', status: 'draft',
      hops: [h('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
