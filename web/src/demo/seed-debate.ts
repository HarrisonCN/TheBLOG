/**
 * L88 / v1.88.0 正反方辩论演示数据：出题人、昵称和发言全部虚构；草稿不公开。
 */
import type { Item, Post, Side } from '@blog/core/debate-core';
import type { State } from './mock-debate';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const p = (side: Side, name: string, text: string, date: string, agree: number): Post => ({ side, name, text, date, agree });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'handwriting-vs-typing', title: '笔记应该手写还是打字？', summary: '虚构示例：记课堂和会议笔记，到底用笔还是用键盘。', date: '2026-12-09', author: '松子', topic: 'study',
      motion: '记笔记，手写比打字更好', intro: '虚构的辩题。大家都有自己的习惯，这里只比较记笔记这一件事。',
      posts: [
        p('pro', '夏至', '手写得挑重点，不能逐字抄，所以记完就等于在脑子里过了一遍。', '2026-12-09', 42),
        p('pro', '云朵', '纸笔不会弹通知，写的时候不会被别的东西叫走。', '2026-12-10', 31),
        p('con', '北辰', '打字快，能跟上语速，回头搜索也方便，找一句话几秒钟。', '2026-12-09', 38),
        p('con', '小柚', '我手写字太潦草，过两天自己都看不懂，还是打字稳妥。', '2026-12-10', 17),
        p('pro', '木舟', '画个箭头、圈一圈，在纸上比在软件里自由得多。', '2026-12-08', 25),
      ],
    }),
    mk({
      slug: 'cooking-at-home', title: '工作日要不要自己做饭？', summary: '虚构示例：忙了一天以后，是回家做饭还是叫外卖。', date: '2026-12-08', author: '云朵', topic: 'life',
      motion: '工作日的晚饭应该自己做', intro: '虚构的辩题。不谈谁对谁错，只摆理由。',
      posts: [
        p('pro', '豆包', '自己做可以控制油盐，也能顺便放松，切菜的时候脑子很安静。', '2026-12-08', 36),
        p('con', '海鸥', '下班已经很累，做饭加洗碗要一个多小时，不如拿来休息。', '2026-12-09', 44),
        p('con', '远山', '一个人做饭食材容易剩，算下来不一定便宜。', '2026-12-08', 21),
        p('pro', '雾港来客', '一次多做一点，第二天带饭，反而省时间也省钱。', '2026-12-10', 29),
      ],
    }),
    mk({
      slug: 'notifications-off', title: '手机通知该不该全关？', summary: '虚构示例：把通知全部关掉，是自由还是错过。', date: '2026-12-07', author: '北辰', topic: 'tech',
      motion: '手机通知应该默认全部关闭', intro: '虚构的辩题。只讨论普通应用的通知，不含来电和闹钟。',
      posts: [
        p('pro', '木舟', '没有红点催着，我才能自己决定什么时候看消息。', '2026-12-07', 33),
        p('con', '夏至', '有些消息确实要及时回，全关会让别人找不到我。', '2026-12-08', 27),
        p('pro', '小柚', '关掉以后每天早中晚各看一次，效率没降，心反而静了。', '2026-12-09', 40),
        p('con', '松子', '更好的办法是只留几个重要联系人，而不是全关。', '2026-12-10', 35),
      ],
    }),
    mk({
      slug: 'welcome-newcomers', title: '新人第一次发帖要不要先审核？', summary: '虚构示例：社区要不要让新成员的第一帖先过一遍。', date: '2026-12-06', author: '夏至', topic: 'community',
      motion: '新成员的第一条帖子应该先审核再公开', intro: '虚构的辩题。以一个小型兴趣社区为背景。',
      posts: [
        p('pro', '云朵', '先看一眼能挡掉大部分广告，也能顺手告诉新人守则在哪里。', '2026-12-06', 30),
        p('con', '海鸥', '等审核的时候热情就凉了，第一印象是“没人理我”。', '2026-12-07', 37),
        p('con', '豆包', '可以先公开，再靠举报和事后处理，这样更友好。', '2026-12-08', 22),
      ],
    }),
    mk({
      slug: 'draft-debate', title: '草稿：还没发布的辩题', summary: '草稿：不对外公开。', date: '2026-12-09', author: '草稿', topic: 'life',
      motion: '草稿辩题', intro: '草稿数据。', status: 'draft',
      posts: [p('pro', '草稿', '草稿发言。', '2026-12-09', 0), p('con', '草稿', '草稿发言。', '2026-12-09', 0)],
    }),
  ];
  return { items };
}
