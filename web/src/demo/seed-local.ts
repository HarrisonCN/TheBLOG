/**
 * L76 / v1.76.0 同城与校园演示数据：地名、昵称和推荐全部虚构。
 */
import type { Item } from '@blog/core/local-core';
import type { State } from './mock-local';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "qinghe-city",
      "title": "青禾市",
      "summary": "虚构的江边小城：通勤、早餐和周末去哪儿。",
      "fictional": true,
      "date": "2026-11-22",
      "status": "published",
      "kind": "city",
      "place": "青禾市（虚构）",
      "posts": [
        {
          "id": "p1",
          "author": "阿禾",
          "day": "2026-12-03",
          "tag": "ask",
          "text": "有人知道江边步道晚上几点关灯吗？想晚饭后散步。"
        },
        {
          "id": "p2",
          "author": "小满",
          "day": "2026-12-01",
          "tag": "share",
          "text": "新开的早餐摊在渡口旁边，豆浆很稠，七点前去不用排队。"
        },
        {
          "id": "p3",
          "author": "夏至",
          "day": "2026-11-29",
          "tag": "event",
          "text": "周六下午两点江边落叶清扫，带手套就行，结束后一起喝茶。"
        },
        {
          "id": "p4",
          "author": "木木",
          "day": "2026-11-25",
          "tag": "trade",
          "text": "出一台九成新的小电风扇，换一本旧书就行。"
        }
      ],
      "recs": [
        {
          "id": "r1",
          "name": "渡口豆浆铺",
          "cat": "eat",
          "note": "豆浆现磨，早上七点前不用排队。",
          "votes": 86
        },
        {
          "id": "r2",
          "name": "江边步道",
          "cat": "walk",
          "note": "全程平整，晚上有灯，适合饭后走一圈。",
          "votes": 132
        },
        {
          "id": "r3",
          "name": "老街修鞋摊",
          "cat": "service",
          "note": "手艺好，补一只鞋跟只要几分钟。",
          "votes": 41
        },
        {
          "id": "r4",
          "name": "河湾图书角",
          "cat": "study",
          "note": "安静，有插座，周末下午人少。",
          "votes": 58
        }
      ]
    },
    {
      "slug": "mingde-campus",
      "title": "明德大学",
      "summary": "虚构的校园分版：选课、自习室和食堂窗口。",
      "fictional": true,
      "date": "2026-11-18",
      "status": "published",
      "kind": "campus",
      "place": "明德大学（虚构）",
      "posts": [
        {
          "id": "p1",
          "author": "墨墨",
          "day": "2026-12-04",
          "tag": "ask",
          "text": "期末周图书馆几点开门？有没有人排队占座的经验？"
        },
        {
          "id": "p2",
          "author": "青禾",
          "day": "2026-12-02",
          "tag": "share",
          "text": "三食堂二楼新开了砂锅窗口，十二点前去不用等。"
        },
        {
          "id": "p3",
          "author": "北辰",
          "day": "2026-11-30",
          "tag": "event",
          "text": "周五晚七点，教学楼 B 区有一场旧书交换，欢迎带书来。"
        }
      ],
      "recs": [
        {
          "id": "r1",
          "name": "图书馆东区自习室",
          "cat": "study",
          "note": "插座多，晚上十点才关门。",
          "votes": 210
        },
        {
          "id": "r2",
          "name": "三食堂砂锅窗口",
          "cat": "eat",
          "note": "分量足，价格不贵。",
          "votes": 97
        },
        {
          "id": "r3",
          "name": "操场西侧小路",
          "cat": "walk",
          "note": "傍晚人少，适合边走边背书。",
          "votes": 64
        }
      ]
    },
    {
      "slug": "lakeside-city",
      "title": "湖滨市",
      "summary": "虚构的湖畔城市：骑行路线、市集和老房子。",
      "fictional": true,
      "date": "2026-10-28",
      "status": "published",
      "kind": "city",
      "place": "湖滨市（虚构）",
      "posts": [
        {
          "id": "p1",
          "author": "云朵",
          "day": "2026-11-27",
          "tag": "share",
          "text": "环湖骑行一圈约一小时，北岸那段最好看，建议逆时针骑。"
        },
        {
          "id": "p2",
          "author": "小棠",
          "day": "2026-11-20",
          "tag": "event",
          "text": "周日上午湖边市集，手作和旧物为主，十点开始。"
        }
      ],
      "recs": [
        {
          "id": "r1",
          "name": "北岸骑行道",
          "cat": "walk",
          "note": "风景好，周末有人租车。",
          "votes": 150
        },
        {
          "id": "r2",
          "name": "周日湖边市集",
          "cat": "eat",
          "note": "小吃和手作都有，别空腹去。",
          "votes": 73
        }
      ]
    },
    {
      "slug": "draft-board",
      "title": "北坡镇",
      "summary": "草稿：山脚小镇的分版，还在整理。",
      "fictional": true,
      "date": "2026-12-05",
      "status": "draft",
      "kind": "city",
      "place": "北坡镇（虚构）",
      "posts": [
        {
          "id": "p1",
          "author": "阿杰",
          "day": "2026-12-05",
          "tag": "ask",
          "text": "想在这里开一个读书角，有没有合适的铺面？"
        }
      ],
      "recs": [
        {
          "id": "r1",
          "name": "山脚茶铺",
          "cat": "eat",
          "note": "草稿数据。",
          "votes": 0
        }
      ]
    }
  ];
  return { items };
}
