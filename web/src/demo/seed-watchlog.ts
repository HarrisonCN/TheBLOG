/**
 * L83 / v1.83.0 观影追剧记录演示数据：片名、剧情和评论全部虚构；草稿不公开。
 */
import type { Item } from '@blog/core/watchlog-core';
import type { State } from './mock-watchlog';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "lantern-street",
      "title": "灯笼街 24 号",
      "summary": "虚构示例：十二集的温暖群像剧，每集一位街坊。",
      "fictional": true,
      "date": "2026-12-09",
      "status": "published",
      "kind": "series",
      "year": 2024,
      "episodes": 12,
      "rating": 5,
      "genres": [
        "群像",
        "治愈"
      ],
      "review": "节奏很慢但每集都有一个小小的暖点，适合睡前一集一集看。",
      "spoiler": "第七集是全剧的转折：开面馆的老板其实一直在帮邻居们悄悄垫付房租。\n结尾在冬至那晚，大家一起把灯笼挂满了整条街。"
    },
    {
      "slug": "paper-moon",
      "title": "纸月亮",
      "summary": "虚构示例：一部安静的电影，讲一位修复旧书的人。",
      "fictional": true,
      "date": "2026-12-05",
      "status": "published",
      "kind": "movie",
      "year": 2023,
      "episodes": 1,
      "rating": 4,
      "genres": [
        "剧情",
        "治愈"
      ],
      "review": "画面干净，台词很少，适合下雨天一个人看。",
      "spoiler": "女主角最后没有离开小城，而是把修复室改成了公共借阅角。"
    },
    {
      "slug": "signal-lost",
      "title": "失联信号",
      "summary": "虚构示例：八集悬疑剧，一座山间气象站的故事。",
      "fictional": true,
      "date": "2026-11-28",
      "status": "published",
      "kind": "series",
      "year": 2025,
      "episodes": 8,
      "rating": 4,
      "genres": [
        "悬疑",
        "科幻"
      ],
      "review": "前三集铺垫略慢，从第四集开始越看越紧。",
      "spoiler": "气象站的备用电台一直在重放三十年前的一段天气预报——那是凶手留下的时间线索。"
    },
    {
      "slug": "tiny-orchestra",
      "title": "小小交响乐团",
      "summary": "虚构示例：十集青少年成长剧，一支社区乐团的一年。",
      "fictional": true,
      "date": "2026-11-20",
      "status": "published",
      "kind": "series",
      "year": 2022,
      "episodes": 10,
      "rating": 3,
      "genres": [
        "成长",
        "音乐"
      ],
      "review": "配乐很好听，部分情节有点套路，但演员们很可爱。"
    },
    {
      "slug": "harbor-lights",
      "title": "港口的灯",
      "summary": "虚构示例：一部关于渔港小镇的电影。",
      "fictional": true,
      "date": "2026-11-10",
      "status": "published",
      "kind": "movie",
      "year": 2021,
      "episodes": 1,
      "rating": 4,
      "genres": [
        "剧情",
        "海边"
      ],
      "review": "镜头里的海很美，结尾不煽情，余味很长。",
      "spoiler": "最后一场戏里，老渔夫把船卖给了年轻人，却留下了船头的那盏旧灯。"
    },
    {
      "slug": "draft-title",
      "title": "草稿：还没写完的片子",
      "summary": "草稿：不对外公开。",
      "fictional": true,
      "date": "2026-12-09",
      "status": "draft",
      "kind": "movie",
      "year": 2020,
      "episodes": 1,
      "rating": 3,
      "genres": [
        "草稿"
      ],
      "review": "草稿数据。"
    }
  ];
  return { items };
}
