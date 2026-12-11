/**
 * L89 / v1.89.0 新人引导演示数据：带路人、结伴人昵称和内容全部虚构；草稿不公开。
 */
import type { Item, Step } from '@blog/core/welcome-core';
import type { State } from './mock-welcome';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const s = (title: string, text: string, path: Step['path'], minutes: number): Step => ({ title, text, path, minutes });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'first-visit', title: '第一次来：先逛逛', summary: '虚构示例：不急着发言，十来分钟熟悉这里的样子。', date: '2026-12-10', author: '松子', audience: 'reader',
      intro: '虚构的引导。适合刚到、想先看看再决定要不要参与的人。', buddy: '夏至', buddyLine: '我也是先潜水了一个星期才开口的，慢慢来。',
      steps: [
        s('读一遍社区守则', '大概三分钟，知道什么能做、什么不能做。', '/guidelines/', 3),
        s('翻翻使用指南', '看看怎么阅读、订阅和找东西。', '/guide/', 4),
        s('去「发现」逛一圈', '从话题和精选创作者开始，找两三个感兴趣的。', '/discover/', 5),
        s('看看新增栏目一览', '知道最近多了哪些栏目。', '/explore/', 3),
      ],
    }),
    mk({
      slug: 'first-post', title: '第一次发帖：从自我介绍开始', summary: '虚构示例：写下第一句话，并找到合适的地方。', date: '2026-12-09', author: '云朵', audience: 'writer',
      intro: '虚构的引导。适合想写点什么、又怕写不好的人。', buddy: '北辰', buddyLine: '第一帖写三句话就够了，我会第一个回你。',
      steps: [
        s('先读守则', '发之前先看一遍，少走弯路。', '/guidelines/', 3),
        s('看看别人怎么聊', '在话题串里读几条，感受一下口气。', '/threads/', 6),
        s('找一个兴趣小组', '挑一个离你兴趣最近的小组。', '/groups/', 5),
        s('在留言板打个招呼', '写一两句话就行，不用很长。', '/guestbook/', 4),
        s('把第一个问题放进问答', '不确定的事，直接问。', '/qa/', 5),
      ],
    }),
    mk({
      slug: 'find-friends', title: '想找人聊：三个入口', summary: '虚构示例：线上笔友、小组和线下聚会，挑一个开始。', date: '2026-12-08', author: '海鸥', audience: 'talker',
      intro: '虚构的引导。适合想认识同好、而不只是看内容的人。', buddy: '豆包', buddyLine: '先写一封短信吧，不用等想好了再写。',
      steps: [
        s('认识几位成员', '看看成员页，找几个口味相近的。', '/members/', 4),
        s('给一位笔友写信', '写三五句，说说你最近在做什么。', '/penpals/', 10),
        s('加入一个小组', '小组里的话题更集中，也更容易接上话。', '/groups/', 5),
        s('看看线下聚会', '附近有没有活动，先收藏。', '/meetups/', 4),
      ],
    }),
    mk({
      slug: 'lend-a-hand', title: '想帮点忙：从回答问题开始', summary: '虚构示例：做一个让新人愿意再来的老成员。', date: '2026-12-07', author: '北辰', audience: 'helper',
      intro: '虚构的引导。适合已经熟悉社区、想帮新人的人。', buddy: '木舟', buddyLine: '结伴不是教，是陪着走一小段。',
      steps: [
        s('重读守则', '带新人之前，自己先再对一遍。', '/guidelines/', 3),
        s('回答一个问答', '挑一个没人回的，认真答一条。', '/qa/', 8),
        s('在留言板欢迎新人', '写一句真诚的欢迎，不用长。', '/guestbook/', 3),
        s('约一位新人结伴', '一起走完「第一次来」那份清单。', '/members/', 6),
        s('分享你的经验', '写一条给后来人的小提醒。', '/threads/', 7),
      ],
    }),
    mk({
      slug: 'draft-guide', title: '草稿：还没发布的引导', summary: '草稿：不对外公开。', date: '2026-12-09', author: '草稿', audience: 'reader',
      intro: '草稿数据。', buddy: '草稿', buddyLine: '草稿。', status: 'draft',
      steps: [s('草稿一', '草稿。', '/guide/', 1), s('草稿二', '草稿。', '/guide/', 1), s('草稿三', '草稿。', '/guide/', 1)],
    }),
  ];
  return { items };
}
