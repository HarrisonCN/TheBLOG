/**
 * L115 / v1.115.0 今日所学演示数据：作者昵称、说明和示例代码全部虚构（通用写法，不出自任何真实项目）；草稿不公开。
 */
import type { Item, Piece } from '@blog/core/til-core';
import type { State } from './mock-til';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const p = (name: string, code: string, explain: string): Piece => ({ name, code, explain });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'tz-store-utc', title: '时间：存 UTC，显示再转本地', summary: '虚构示例：记时间别记“当地几点”，要显示时才换算。', date: '2026-12-27', author: '松子',
      lang: 'book', category: 'tech', level: 'solid', tags: ['时间', '习惯'],
      intro: '虚构的所学。跨时区约会总差几个小时，根子是存了当地时间。',
      caveat: '夏令时切换那天的“凌晨两点”到底算哪一个，我还没弄清。',
      pieces: [
        p('存储', '数据库里一律存 UTC 时间戳', '不带时区的字符串最容易出错。'),
        p('显示', '读出来再按读者所在时区转换', '同一个时刻，各地读者看到不同钟点。'),
        p('例外', '“每天早上八点”这类提醒要连同时区一起存', '它说的是当地的墙上时间。'),
      ],
    }),
    mk({
      slug: 'sourdough-hydration', title: '酸面包：水多一点更蓬松', summary: '虚构示例：面团含水量从六成加到七成，气孔明显大了。', date: '2026-12-24', author: '云朵',
      lang: 'try', category: 'craft', level: 'wow', tags: ['烘焙', '面包'],
      intro: '虚构的所学。以前总嫌面团太黏、加粉，这次忍住没加。',
      caveat: '水多了更难整形，我还在摸索怎么不粘手。',
      pieces: [
        p('比例', '粉 500 克，水 350 克，约七成', '以粉的重量当作一百份来算水。'),
        p('手法', '沾点水再整形，别撒干粉', '干粉加得多，面包会变紧。'),
      ],
    }),
    mk({
      slug: 'word-petrichor', title: '雨后泥土的味道有个名字', summary: '虚构示例：一个词，说的是雨后泥土的气味。', date: '2026-12-20', author: '北辰',
      lang: 'web', category: 'words', level: 'small', tags: ['词语', '气味'],
      intro: '虚构的所学。散步时闻到雨后的味道，回家查了一下。',
      caveat: '词的来历是书上写的，我没有去核对原始出处。',
      pieces: [
        p('这个词', '英文里叫 petrichor，意思是雨后泥土的气息', '词源是希腊语里“石头”和“神的血液”。'),
      ],
    }),
    mk({
      slug: 'draft-til', title: '草稿：还没整理的所学', summary: '草稿：不对外公开。', date: '2026-12-28', author: '草稿',
      lang: 'other', category: 'other', level: 'small', tags: [], intro: '草稿。', caveat: '草稿。', status: 'draft',
      pieces: [p('草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
