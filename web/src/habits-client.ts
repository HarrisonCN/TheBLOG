/**
 * L74 / v1.74.0 习惯打卡（按需加载）：详情页的「我的打卡」——按 Asia/Shanghai 的今天打卡 / 补卡（规则见 habits-core），
 * 显示当前连续、最长连续、剩余补卡次数和每天的格子。记录只存在 localStorage（键 ck:habits:<slug>，坏数据会被丢掉）；没有网络请求，没有计时器。
 */
import { store } from './ck-store';
import { checkIn, current, HABIT_KEY, longest, makeupOptions, makeupsLeft, makeUp, parseRec, shDay, addDays, stage, type Cfg, type Rec } from '@blog/core/habits-core';

export function bind(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-habit]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    const slug = box.dataset.habit ?? '';
    const cfg: Cfg = { start: box.dataset.hbStart ?? '', days: Number(box.dataset.hbDays), makeupLimit: Number(box.dataset.hbLimit), makeupWindow: Number(box.dataset.hbWindow) };
    const sec = box.querySelector<HTMLElement>('[data-hb-me]');
    const stats = box.querySelector<HTMLElement>('[data-hb-stats]');
    const inBtn = box.querySelector<HTMLButtonElement>('[data-hb-in]');
    const pick = box.querySelector<HTMLSelectElement>('[data-hb-pick]');
    const fix = box.querySelector<HTMLButtonElement>('[data-hb-fix]');
    const reset = box.querySelector<HTMLButtonElement>('[data-hb-reset]');
    const msg = box.querySelector<HTMLElement>('[data-hb-msg]');
    const grid = box.querySelector<HTMLElement>('[data-hb-grid]');
    if (!slug || !sec || !stats || !inBtn || !pick || !fix || !reset || !msg || !grid || !Number.isInteger(cfg.days) || cfg.days < 1) continue;
    const today = shDay(new Date());
    const read = (): Rec => {
      try {
        return parseRec(JSON.parse(store.get(HABIT_KEY(slug)) ?? '{}'), cfg, today);
      } catch {
        return { days: [], makeups: [] };
      }
    };
    const write = (r: Rec) => store.set(HABIT_KEY(slug), r.days.length ? JSON.stringify(r) : null);
    let armed = false;
    const paint = () => {
      const r = read();
      const st = stage(cfg, today);
      const left = makeupsLeft(r, cfg);
      stats.textContent = `已打卡 ${r.days.length} / ${cfg.days} 天 · 当前连续 ${current(r.days, today)} 天 · 最长连续 ${longest(r.days)} 天${cfg.makeupLimit > 0 ? ` · 还能补卡 ${left} 次` : ''}`;
      inBtn.disabled = st.s !== 'on' || r.days.includes(today);
      const opts = makeupOptions(r, cfg, today);
      pick.textContent = '';
      for (const d of opts) pick.append(new Option(d, d));
      pick.disabled = fix.disabled = opts.length === 0;
      pick.hidden = fix.hidden = cfg.makeupLimit === 0;
      reset.textContent = armed ? '再点一次确认清空' : '清空记录';
      grid.textContent = '';
      for (let i = 0; i < cfg.days; i++) {
        const d = addDays(cfg.start, i);
        const li = document.createElement('li');
        const on = r.days.includes(d);
        li.className = `hb-day${on ? ' hb-day--on' : ''}${d === today ? ' hb-day--today' : ''}`;
        li.textContent = `${i + 1}${on ? (r.makeups.includes(d) ? ' 补' : ' ✓') : ''}`;
        li.title = `${d}${on ? '（已打卡）' : ''}`;
        grid.append(li);
      }
    };
    const say = (t: string) => {
      msg.textContent = t;
    };
    inBtn.addEventListener('click', () => {
      const res = checkIn(read(), cfg, today);
      if (res.error) say(`没有打卡：${res.error}。`);
      else {
        write(res.rec);
        say(`今天（${today}）打卡成功。`);
      }
      armed = false;
      paint();
    });
    fix.addEventListener('click', () => {
      const res = makeUp(read(), cfg, today, pick.value);
      if (res.error) say(`没有补卡：${res.error}。`);
      else {
        write(res.rec);
        say(`已补卡 ${pick.value}。`);
      }
      armed = false;
      paint();
    });
    reset.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        say('再点一次「清空记录」确认；清空后无法恢复。');
      } else {
        armed = false;
        write({ days: [], makeups: [] });
        say('已清空这个挑战的本机记录。');
      }
      paint();
    });
    sec.hidden = false;
    paint();
  }
}
