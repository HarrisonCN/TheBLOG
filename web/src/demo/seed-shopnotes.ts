/**
 * L97 / v1.97.0 探店笔记演示数据：店名、探店人昵称、街区和评价全部虚构，不指任何真实店铺；草稿不公开。
 */
import type { Item, Visit } from '@blog/core/shopnotes-core';
import type { State } from './mock-shopnotes';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, dish: string, who: string, note: string): Visit => ({ date, dish, who, note });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'quiet-corner-cafe', title: '巷口那家安静的咖啡馆', summary: '虚构示例：适合一个人带书去坐一下午。', date: '2026-12-15', author: '松子',
      venue: '转角咖啡（虚构）', area: '老城区', category: 'cafe', price: 'mid', vibe: 'quiet',
      intro: '虚构的探店。靠窗的位置有插座，下午三点后人很少，咖啡和小点心都不贵。',
      tips: '周末下午两点前后要排队；靠门的位置冬天有风。',
      visits: [
        v('2026-10-03', '手冲咖啡', '独自', '第一次去，挑了靠窗的位置。'),
        v('2026-10-24', '肉桂卷', '海鸥', '卷子是温的，咖啡稍微有点酸。'),
        v('2026-11-21', '热可可', '独自', '下雨天坐了一下午，看完了半本书。'),
      ],
    }),
    mk({
      slug: 'noodle-house-notes', title: '一碗面的三次复访', summary: '虚构示例：同一家小馆子，每次换一种面。', date: '2026-12-10', author: '云朵',
      venue: '老街面馆（虚构）', area: '大学城', category: 'meal', price: 'low', vibe: 'lively',
      intro: '虚构的探店。中午很热闹，出餐快，一个人也能坐吧台，适合赶时间的午饭。',
      tips: '十二点到一点最挤，建议十一点半前到；汤面偏咸，可以要一碗清汤。',
      visits: [
        v('2026-09-12', '牛肉面', '同学', '汤头很香，面量足够。'),
        v('2026-10-17', '葱油拌面', '独自', '拌面比汤面更合我口味。'),
        v('2026-11-14', '番茄鸡蛋面', '小满', '酸甜适中，是三次里最爱的一次。'),
        v('2026-12-05', '牛肉面', '独自', '又回来吃第一次的那碗。'),
      ],
    }),
    mk({
      slug: 'bakery-takeaway', title: '早上带走一袋面包', summary: '虚构示例：开门就卖完的几款，要早点去。', date: '2026-12-06', author: '北辰',
      venue: '麦穗烘焙（虚构）', area: '新区', category: 'bakery', price: 'mid', vibe: 'takeaway',
      intro: '虚构的探店。店很小，只做外带，欧包和软面包都不错，早上刚出炉的最好。',
      tips: '下午常常卖完；想要热的，直接问店员下一炉几点。',
      visits: [
        v('2026-11-08', '全麦欧包', '独自', '外皮脆，第二天回烤一下也好吃。'),
        v('2026-11-29', '牛奶软包', '夏至', '带去公司分着吃，一会儿就没了。'),
      ],
    }),
    mk({
      slug: 'draft-place', title: '草稿：还没写完的探店', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      venue: '草稿', area: '草稿', category: 'other', price: 'low', vibe: 'quiet', intro: '草稿。', tips: '草稿。', status: 'draft',
      visits: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
