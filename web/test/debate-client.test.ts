// @vitest-environment happy-dom
/**
 * L88 / v1.88.0 正反方辩论（按需加载脚本）：读前投票、读后再投、前后对比、重投清掉读后、清除；发言按时间 / 赞同重排；列表页显示读前 / 读后立场。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { VOTES_KEY, bind } from '../src/debate-client';

const stance = (k: string) => ['pro', 'con', 'unsure'].map((s) => `<button type="button" data-db-pick="${k}" data-stance="${s}" aria-pressed="false">${s}</button>`).join('');
const detail = () =>
  `<div class="ck db" data-debateitem="d1"><section data-db-vote hidden>${stance('before')}</section>` +
  `<p data-db-sort hidden><button type="button" data-db-order="time" aria-pressed="true">按时间</button><button type="button" data-db-order="agree" aria-pressed="false">按赞同</button></p>` +
  `<ul data-db-posts="pro"><li id="a" data-date="2026-12-03" data-agree="1"></li><li id="b" data-date="2026-12-01" data-agree="9"></li><li id="c" data-date="2026-12-02" data-agree="5"></li></ul>` +
  `<section data-db-after hidden>${stance('after')}<p data-db-shift></p><button type="button" data-db-clear>清除</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const click = (s: string) => $(s).click();
const ids = () => [...document.querySelectorAll('li')].map((l) => l.id).join('');

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('debate-client 详情', () => {
  it('绑定前投票区隐藏；绑定后显示投票与排序，读后区仍隐藏；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-db-vote]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-db-vote]').hidden).toBe(false);
    expect($('[data-db-sort]').hidden).toBe(false);
    expect($('[data-db-after]').hidden).toBe(true);
  });
  it('读前投票：记在本机、标出所选、出现读后区与提示', () => {
    document.body.innerHTML = detail();
    bind(document);
    click('[data-db-pick="before"][data-stance="pro"]');
    expect(JSON.parse(localStorage.getItem(VOTES_KEY)!)).toEqual({ d1: { before: 'pro' } });
    expect($('[data-db-pick="before"][data-stance="pro"]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-db-pick="before"][data-stance="con"]').getAttribute('aria-pressed')).toBe('false');
    expect($('[data-db-after]').hidden).toBe(false);
    expect($('[data-db-shift]').textContent).toContain('读完发言后再投一次');
  });
  it('读后投票：没变 / 变了；重投读前清掉读后；清除后读后区隐藏', () => {
    document.body.innerHTML = detail();
    bind(document);
    click('[data-db-pick="before"][data-stance="pro"]');
    click('[data-db-pick="after"][data-stance="pro"]');
    expect($('[data-db-shift]').textContent).toContain('没有变');
    click('[data-db-pick="after"][data-stance="con"]');
    expect($('[data-db-shift]').textContent).toContain('从「正方」变成了「反方」');
    expect(JSON.parse(localStorage.getItem(VOTES_KEY)!)).toEqual({ d1: { before: 'pro', after: 'con' } });
    click('[data-db-pick="before"][data-stance="unsure"]');
    expect(JSON.parse(localStorage.getItem(VOTES_KEY)!)).toEqual({ d1: { before: 'unsure' } });
    click('[data-db-clear]');
    expect(localStorage.getItem(VOTES_KEY)).toBe('{}');
    expect($('[data-db-after]').hidden).toBe(true);
  });
  it('已有本机投票时，打开页面就显示读后区与对比', () => {
    localStorage.setItem(VOTES_KEY, JSON.stringify({ d1: { before: 'con', after: 'pro' } }));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-db-after]').hidden).toBe(false);
    expect($('[data-db-shift]').textContent).toContain('从「反方」变成了「正方」');
    expect($('[data-db-pick="after"][data-stance="pro"]').getAttribute('aria-pressed')).toBe('true');
  });
  it('排序：按赞同、再按时间，并标出当前排序', () => {
    document.body.innerHTML = detail();
    bind(document);
    click('[data-db-order="agree"]');
    expect(ids()).toBe('bca');
    expect($('[data-db-order="agree"]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-db-order="time"]').getAttribute('aria-pressed')).toBe('false');
    click('[data-db-order="time"]');
    expect(ids()).toBe('acb');
  });
});

describe('debate-client 列表', () => {
  it('卡片上显示读前 / 读后立场；没投的保持隐藏', () => {
    localStorage.setItem(VOTES_KEY, JSON.stringify({ one: { before: 'pro', after: 'con' }, two: { before: 'unsure' } }));
    document.body.innerHTML = `<div data-debates><span data-db-chip="one" hidden></span><span data-db-chip="two" hidden></span><span data-db-chip="three" hidden></span></div>`;
    bind(document);
    expect($('[data-db-chip="one"]').textContent).toBe('读前：正方 → 读后：反方');
    expect($('[data-db-chip="two"]').textContent).toBe('读前：还没想好');
    expect($('[data-db-chip="three"]').hidden).toBe(true);
  });
});
