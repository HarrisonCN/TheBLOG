/**
 * L103 / v1.103.0 小账演示数据：目的地、作者昵称、住处和内容全部虚构；草稿不公开。
 */
import type { Item, Day } from '@blog/core/trips-core';
import type { State } from './mock-trips';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, spot: string, spend: string, warn: string): Day => ({ date, spot, spend, warn });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'city-trip', title: '海边小城两天一夜的小账', summary: '虚构示例：两天一夜，把吃住行的钱都记下来。', date: '2026-12-15', author: '松子',
      dest: '海边小城（虚构）', stay: '青年旅舍', category: 'city', budget: 'thrifty', ride: 'train',
      intro: '虚构的小账。把每天的花费和踩过的坑都记下来。',
      fit: '适合想花小钱短途出行的人。',
      legs: [
        v('2026-11-02', '老街早市（虚构）', '早餐 12 元', '提前订票更便宜。'),
        v('2026-11-02', '海边步道（虚构）', '免费，风很大', '带件外套。'),
        v('2026-11-03', '返程火车站（虚构）', '车票 46 元', '早点到，排队久。'),
      ],
    }),
    mk({
      slug: 'food-trip', title: '小城吃喝三天的小账', summary: '虚构示例：三天吃遍小城，人均花费怎么控制。', date: '2026-12-10', author: '云朵',
      dest: '美食小城（虚构）', stay: '家庭旅馆', category: 'food', budget: 'normal', ride: 'walk',
      intro: '虚构的小账。想吃得开心又不超预算。',
      fit: '适合爱吃、又想记账的人。',
      legs: [
        v('2026-10-05', '夜市小吃街（虚构）', '人均 40 元', '热门摊位要早去。'),
        v('2026-10-12', '老字号面馆（虚构）', '一碗 18 元', '点小份够吃。'),
        v('2026-11-09', '茶馆（虚构）', '一壶 30 元', '别点套餐。'),
      ],
    }),
    mk({
      slug: 'nature-trip', title: '山里徒步三天的小账', summary: '虚构示例：背包徒步，住宿和补给怎么安排。', date: '2026-12-06', author: '北辰',
      dest: '山间徒步（虚构）', stay: '山屋', category: 'nature', budget: 'normal', ride: 'car',
      intro: '虚构的小账。徒步前想知道要备多少钱。',
      fit: '适合想徒步又怕花冤枉钱的人。',
      legs: [
        v('2026-10-12', '登山口（虚构）', '班车 20 元', '末班车很早。'),
        v('2026-11-09', '山屋一晚（虚构）', '住一晚 90 元', '记得提前预订。'),
      ],
    }),
    mk({
      slug: 'draft-trip', title: '草稿：还没写完的小账', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      dest: '草稿', stay: '草稿', category: 'other', budget: 'thrifty', ride: 'walk', intro: '草稿。', fit: '草稿。', status: 'draft',
      legs: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
