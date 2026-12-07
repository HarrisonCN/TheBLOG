/**
 * L80 / v1.80.0 社区导航演示数据：路线和推荐理由全部虚构（每一站都是站内真实存在的栏目入口）。
 */
import type { Item } from '@blog/core/explore-core';
import type { State } from './mock-explore';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "first-week",
      "title": "新人第一周",
      "summary": "虚构示例：刚来的第一周，按这个顺序逛一圈。",
      "fictional": true,
      "date": "2026-12-07",
      "status": "published",
      "interest": "social",
      "minutes": 30,
      "stops": [
        {
          "id": "s1",
          "path": "/members/",
          "why": "先看看别人的主页，想想自己的怎么写。"
        },
        {
          "id": "s2",
          "path": "/guidelines/",
          "why": "读一遍社区守则，知道哪些事不用担心。"
        },
        {
          "id": "s3",
          "path": "/local/",
          "why": "找到离你最近的分版。"
        },
        {
          "id": "s4",
          "path": "/swap/",
          "why": "看看有没有能互相帮忙的小事。"
        }
      ]
    },
    {
      "slug": "daily-rituals",
      "title": "每天一点小仪式",
      "summary": "虚构示例：每天花二十分钟，给生活留一点缝隙。",
      "fictional": true,
      "date": "2026-12-05",
      "status": "published",
      "interest": "life",
      "minutes": 20,
      "stops": [
        {
          "id": "s1",
          "path": "/prompts/",
          "why": "先回答今天的一问。"
        },
        {
          "id": "s2",
          "path": "/habits/",
          "why": "给自己挑一个小习惯来打卡。"
        },
        {
          "id": "s3",
          "path": "/life/",
          "why": "读一篇别人的生活记录。"
        },
        {
          "id": "s4",
          "path": "/lists/",
          "why": "收藏一份喜欢的清单。"
        }
      ]
    },
    {
      "slug": "write-to-future",
      "title": "写给未来和朋友",
      "summary": "虚构示例：把想说的话留给以后，也分享给身边的人。",
      "fictional": true,
      "date": "2026-12-03",
      "status": "published",
      "interest": "write",
      "minutes": 25,
      "stops": [
        {
          "id": "s1",
          "path": "/capsule/",
          "why": "写一封要等一阵子才能拆的信。"
        },
        {
          "id": "s2",
          "path": "/weekly/",
          "why": "看看这周大家都写了什么。"
        },
        {
          "id": "s3",
          "path": "/bookmarks/",
          "why": "分享一个你最近读到的好链接。"
        },
        {
          "id": "s4",
          "path": "/treehole/",
          "why": "有些话适合匿名说。"
        }
      ]
    },
    {
      "slug": "build-knowledge",
      "title": "一起把知识写下来",
      "summary": "虚构示例：从维基到清单，把零散的经验整理成能找到的东西。",
      "fictional": true,
      "date": "2026-11-28",
      "status": "published",
      "interest": "learn",
      "minutes": 40,
      "stops": [
        {
          "id": "s1",
          "path": "/wiki/",
          "why": "从一个词条开始，看看它的修订历史。"
        },
        {
          "id": "s2",
          "path": "/lists/",
          "why": "把常用的工具整理成清单。"
        },
        {
          "id": "s3",
          "path": "/bookmarks/",
          "why": "给词条补几个参考链接。"
        }
      ]
    },
    {
      "slug": "draft-route",
      "title": "草稿：周末慢慢逛",
      "summary": "草稿：还没公布的路线。",
      "fictional": true,
      "date": "2026-12-06",
      "status": "draft",
      "interest": "play",
      "minutes": 15,
      "stops": [
        {
          "id": "s1",
          "path": "/habits/",
          "why": "草稿数据。"
        },
        {
          "id": "s2",
          "path": "/prompts/",
          "why": "草稿数据。"
        },
        {
          "id": "s3",
          "path": "/lists/",
          "why": "草稿数据。"
        }
      ]
    }
  ];
  return { items };
}
