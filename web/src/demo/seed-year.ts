/**
 * L90 / v1.90.0 年度回顾演示数据：编辑昵称、年度数据和内容全部虚构；草稿不公开。
 */
import type { Highlight, Item, Stat } from '@blog/core/year-core';
import type { State } from './mock-year';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const h = (month: number, title: string, text: string, path: Highlight['path']): Highlight => ({ month, title, text, path });
const t = (label: string, value: string, note: string): Stat => ({ label, value, note });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'community-2026', title: '2026 社区年度回顾', summary: '虚构示例：这一年新来了很多人，也多了很多新栏目。', date: '2026-12-10', author: '松子', year: 2026, mood: 'lively',
      intro: '虚构的回顾。这一年社区从安静的小院变成了热闹的集市：新栏目一个接一个，新朋友也越来越多。',
      stats: [t('新成员', '312', '比去年多了一倍'), t('新栏目', '24', '从 1.67 到 1.90'), t('话题串', '1,208', '最长的一串有 86 条回复'), t('线下聚会', '9', '去了三座城市')],
      highlights: [
        h(3, '线下聚会第一次办起来', '周末在咖啡馆，十几个人从线上聊到线下。', '/meetups/'),
        h(6, '问答突破一百个问题', '几乎每个问题都有人认真回答。', '/qa/'),
        h(9, '笔友信开始慢慢寄', '第一批笔友在两周后收到了回信。', '/penpals/'),
        h(11, '新人引导上线', '不用再问「从哪里开始」，几步就能走完。', '/welcome/'),
        h(12, '新增栏目一览', '一页看完这一年多出来的所有栏目。', '/explore/'),
      ],
      thanks: '夏至', thanksLine: '谢谢每一位在凌晨回答问题的人。',
    }),
    mk({
      slug: 'quiet-corner', title: '安静角落的一年', summary: '虚构示例：不太吵，但很稳的一年。', date: '2026-12-08', author: '云朵', year: 2026, mood: 'steady',
      intro: '虚构的回顾。这个小角落的人不多，每个人都认真写、认真读。',
      stats: [t('留言', '640', '平均每天近两条'), t('小组', '7', '最活跃的是读书组'), t('回头读者', '58%', '一半以上会再来')],
      highlights: [
        h(2, '留言板迎来第一百条', '一条一条，写得都很用心。', '/guestbook/'),
        h(5, '读书小组开了第三季', '这一季读的都是短篇。', '/groups/'),
        h(10, '社区守则改了一版', '更短，也更好懂。', '/guidelines/'),
      ],
      thanks: '北辰', thanksLine: '谢谢你们让这里一直安安静静的。',
    }),
    mk({
      slug: 'fresh-faces', title: '新面孔的一年', summary: '虚构示例：写给今年刚加入的朋友。', date: '2026-12-06', author: '木舟', year: 2026, mood: 'fresh',
      intro: '虚构的回顾。今年加入的人，带来了很多新的话题。',
      stats: [t('新话题', '96', '来自新成员的占一半'), t('第一帖', '210', '大多只有三句话'), t('欢迎留言', '1,030', '几乎每个新人都被欢迎过')],
      highlights: [
        h(1, '加入社区的人多了起来', '一月的新成员比去年全年的一半还多。', '/join/'),
        h(4, '新手问答专区', '再小的问题也值得问。', '/qa/'),
        h(8, '发现页的新推荐', '新成员的作品也被看见了。', '/discover/'),
        h(12, '给明年新朋友的话', '先逛逛，再开口，不着急。', '/guide/'),
      ],
      thanks: '海鸥', thanksLine: '谢谢每一位愿意说「你好」的新人。',
    }),
    mk({
      slug: 'draft-year', title: '草稿：还没发布的回顾', summary: '草稿：不对外公开。', date: '2026-12-09', author: '草稿', year: 2026, mood: 'warm',
      intro: '草稿数据。', thanks: '草稿', thanksLine: '草稿。', status: 'draft',
      stats: [t('草稿一', '1', '草稿'), t('草稿二', '2', '草稿'), t('草稿三', '3', '草稿')],
      highlights: [h(1, '草稿一', '草稿。', '/guide/'), h(2, '草稿二', '草稿。', '/guide/'), h(3, '草稿三', '草稿。', '/guide/')],
    }),
  ];
  return { items };
}
