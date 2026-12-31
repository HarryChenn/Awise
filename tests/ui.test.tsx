// @ts-expect-error 测试跑在 Node 里，项目没装它的类型
import { readFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HABITS, optionCount } from '../src/engine/habits';
import { encode } from '../src/engine/link';
import { blank, doorNumber, kindOf, PAINT_COUNT, Profile } from '../src/engine/profile';
import { en, Key, zh } from '../src/i18n/dict';
import { traits } from '../src/engine/traits';
import { detectLang, I18nProvider, translate } from '../src/i18n';
import { BOARD, D, H, project, spotOf, W } from '../src/room/frame';
import { inkOn, PAINTS } from '../src/room/paints';
import { photo } from '../src/room/snap';
import { DOOR, LETTERS, ROOM } from '../src/ui/logo';
import { LAST, parseRoute, PICK } from '../src/route';
import { titleOf } from '../src/ui/title';

// 纯 node 环境（无 jsdom）：补上组件一渲染就要用的那几样，effect 在 SSR 下不执行
const box = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) },
  matchMedia: () => ({ matches: false }),
  location: { hash: '', href: 'https://x.github.io/Awise/' },
});

const ann = (over: Partial<Profile> = {}): Profile => ({ ...blank(), name: 'Ann', answers: HABITS.map(() => 1), ...over });

/** 存好数据再载入一遍，等于重新打开网页 */
async function page(lang: 'en' | 'zh', me: Partial<Profile> | null, people: Profile[], make: () => Promise<ReactNode>) {
  box.clear();
  box.set('awise-lang', lang);
  if (me) box.set('awise-me', JSON.stringify(me));
  if (people.length) box.set('awise-people', JSON.stringify(people.map(encode)));
  vi.resetModules();
  const node = await make();
  const { I18nProvider: Fresh } = await import('../src/i18n');
  return renderToStaticMarkup(<Fresh>{node}</Fresh>).replace(/<button class="ic lang"[\s\S]*?<\/button>/g, '');
}
afterEach(() => vi.resetModules());

describe('文案', () => {
  it('中英文键一致，除了英文副标题都不空，占位符也一致', () => {
    const slots = (s: string) => (s.match(/\{(\w+)\}/g) ?? []).sort();
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(en) as Key[]) {
      if (k !== 'home.sub') expect(en[k].length, k).toBeGreaterThan(0);
      expect(zh[k].length, k).toBeGreaterThan(0);
      expect(slots(zh[k]), k).toEqual(slots(en[k]));
      expect(/[一-鿿]/.test(en[k]), k).toBe(false);
    }
  });

  it('每道题、每个选项、每条约定都有字，也没有多出来的', () => {
    const want = HABITS.flatMap((h) => [`h.${h}`, `q.${h}`, ...[0, 1, 2].map((k) => `deal.${h}.${k}`), ...Array.from({ length: optionCount(h) }, (_, i) => `q.${h}.${i}`)]);
    expect(Object.keys(en).filter((k) => /^(h|q|deal)\./.test(k)).sort()).toEqual(want.sort());
    expect(translate('zh', 'set.step', { n: 3 })).toBe('第 3 题，共 12 题');
  });

  it('短句对得上真有的答案', () => {
    const all = Object.keys(en).filter((k) => k.startsWith('s.') && k !== 's.none');
    for (const k of all) expect(en, k).toHaveProperty([k.replace('s.', 'q.')]);
    // 每个答案都是极端的人，短句一条不缺
    for (const last of [false, true]) {
      const answers = HABITS.map((h) => (last ? optionCount(h) - 1 : 0));
      for (const k of traits({ answers, weights: HABITS.map(() => 1) }, 12)) expect(all).toContain(`s.${k}`);
    }
  });
});

describe('房间', () => {
  it('海报上的字跟底色分得开', () => {
    const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    for (const { pop2 } of PAINTS) {
      const [hi, lo] = [light(pop2), light(inkOn(pop2))].sort((a, b) => b - a);
      expect((hi + 0.05) / (lo + 0.05), pop2).toBeGreaterThan(4);
    }
  });

  it('空房间预先画好的照片：四种摆设各有一张，门牌空着', () => {
    const kinds = ['-0', '-1', '-2', '-3'].map(kindOf);
    expect([...kinds].sort()).toEqual([0, 1, 2, 3]);
    for (const k of kinds) expect(readFileSync(`public/empty/${k}.webp`).length).toBeGreaterThan(5000);
    expect(doorNumber('-0')).toBe('');
    // 没动过的房间用得上；挑了墙漆、答了题就用不上了
    const me = blank();
    expect(photo(me)).toMatch(/empty\/[0-3]\.webp$/);
    expect(photo({ ...me, paint: 1 })).toBeNull();
    expect(photo({ ...me, answers: me.answers.map((a, i) => (i ? a : 2)) })).toBeNull();
  });

  it('墙漆个数对得上；每件事摆的地方都在画面里', () => {
    expect(PAINTS).toHaveLength(PAINT_COUNT);
    const spots = HABITS.flatMap((h) => Array.from({ length: optionCount(h) }, (_, a) => [`${h} ${a}`, spotOf(h, a)] as const));
    for (const [h, at] of [...spots, ['留言板', BOARD] as const]) {
      const { left, top } = project(at);
      expect(left, h).toBeGreaterThan(2);
      expect(left, h).toBeLessThan(98);
      expect(top, h).toBeGreaterThan(2);
      expect(top, h).toBeLessThan(98);
    }
    // 敞口的四角就是画面的四角
    const [a, b] = [project([-W / 2, 0, D / 2]), project([W / 2, H, D / 2])];
    expect([a.left, a.top, b.left, b.top].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([0, 100, 100, 0]);
  });
});

describe('平面的房间', () => {
  it('每道题的每个答案都画得不一样，没答的那件事不画', async () => {
    const { Flat } = await import('../src/room/Flat');
    const draw = (answers: number[]) => renderToStaticMarkup(<Flat look={{ id: 'abcde', paint: 2, answers, weights: HABITS.map(() => 1) }} />);
    const bare = HABITS.map(() => -1);
    for (const [i, h] of HABITS.entries()) {
      const seen = Array.from({ length: optionCount(h) }, (_, a) => draw(bare.map((v, k) => (k === i ? a : v))));
      expect(new Set(seen).size, h).toBe(optionCount(h));
      // 门没答之前是半开的，和「在走廊打个招呼」一样；别的事没答就什么也没有
      if (h !== 'social') expect(seen, h).not.toContain(draw(bare));
      for (const out of seen) expect(out, h).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe('地址', () => {
  it('认得每一页，乱写的回首页', () => {
    expect(parseRoute('')).toEqual({ at: 'home' });
    expect(parseRoute('#/set/3')).toEqual({ at: 'set', step: 3 });
    expect(parseRoute('#/edit/99')).toEqual({ at: 'edit', step: LAST });
    expect(parseRoute('#/set/abc')).toEqual({ at: 'set', step: 0 });
    expect(parseRoute('#/with/smp01')).toEqual({ at: 'with', id: 'smp01' });
    expect(parseRoute('#/house/smp01+smp02')).toEqual({ at: 'house', ids: ['smp01', 'smp02'] });
    expect(parseRoute('#r=1abc')).toEqual({ at: 'open', code: '1abc' });
    expect(parseRoute('#/nope')).toEqual({ at: 'home' });
  });
});

describe('浏览器标题', () => {
  const bo = ann({ id: 'bobob', name: '小波' });
  const at = (lang: 'en' | 'zh', hash: string, me = ann()) => titleOf(lang, parseRoute(hash), me, [bo]);

  it('写清是谁的房间、和谁的比较', () => {
    expect(at('zh', '#/with/bobob')).toBe('你和小波 · Awise');
    expect(at('zh', '#/with/bobob', blank())).toBe('小波的房间 · Awise');
    expect(at('en', '#/with/bobob', blank())).toBe('小波’s Room · Awise');
    expect(at('en', '#/house/bobob+smp02')).toBe('You, 小波, Leo · Awise');
    expect(at('zh', '')).toBe('Awise 找室友');
    expect(at('en', '')).toBe('Awise');
  });

  it('每一页都不一样，没有漏掉的占位符', () => {
    for (const lang of ['en', 'zh'] as const) {
      const all = ['', '#/set/3', ...Array.from({ length: LAST + 1 }, (_, k) => `#/edit/${k}`), '#/room', '#/people', '#/with/bobob', '#/with/smp02', '#/house/bobob+smp02'].map((h) => at(lang, h));
      expect(new Set(all).size, lang).toBe(all.length);
      for (const s of all) expect(s).not.toMatch(/[{}]|undefined/);
    }
  });

  it('这台设备上没有的人、还没布置好时，也有说得通的标题', () => {
    expect(at('zh', '#/with/nope')).toBe('别人的房间 · Awise');
    expect(at('zh', '#/house/nope+bobob')).toBe('别人的房间 · Awise');
    expect(at('zh', '#/room', blank())).toBe('Awise 找室友');
  });
});

describe('整页渲染', () => {
  const clean = (out: string, lang: string) => {
    expect(out).not.toMatch(/\{\w+\}/);
    expect(out).not.toMatch(/>(home|set|room|people|with|house|deal|weight|bed|q|h|s|f|v)\.[a-z]/);
    if (lang === 'en') expect(out).not.toMatch(/[一-鿿]/);
  };

  for (const lang of ['en', 'zh'] as const) {
    it(`首页、布置的十五步、我的房间、别人的房间 ${lang}`, async () => {
      const home = await page(lang, null, [], async () => { const { Home } = await import('../src/ui/Home'); return <Home />; });
      expect(home).toContain('#/set/0');
      expect(home.match(/mark-door/g), '标志在首页只出现一次').toHaveLength(1);
      clean(home, lang);
      for (let step = 0; step <= LAST; step++) {
        const out = await page(lang, ann(), [], async () => { const { Setup } = await import('../src/ui/Setup'); return <Setup step={step} edit={false} />; });
        clean(out, lang);
        if (step > 0 && step < PICK) expect(out.split('type="radio"').length - 1).toBe(optionCount(HABITS[step - 1]));
      }
      const mine = await page(lang, ann({ budget: 900, area: 'x' }), [], async () => { const { MyRoom } = await import('../src/ui/MyRoom'); return <MyRoom />; });
      expect(mine).toContain('$900');
      clean(mine, lang);
      const people = await page(lang, ann(), [ann({ id: 'bbbbb', name: 'Bob' })], async () => { const { People } = await import('../src/ui/People'); return <People />; });
      expect(people).toContain('Bob');
      // 每张卡都写着这个人是什么样；样样居中的也照实写
      expect(people.split('class="traits"').length - 1).toBe(9);
      expect(people).toContain((lang === 'en' ? en : zh)['s.none']);
      // 一间收到的、八间示例、三组一起住的
      expect(people.split('%</b>').length - 1).toBe(12);
      clean(people, lang);
      const house = await page(lang, ann(), [], async () => { const { House } = await import('../src/ui/House'); return <House ids={['smp02', 'smp05', 'smp07']} />; });
      expect(house.split('%</b>').length - 1, '四个人有六对').toBe(6);
      expect(house).toContain('class="score"');
      clean(house, lang);
    });
  }

  it('升级前发过链接、之后没改过房间，不提醒重发；真改过才提醒', async () => {
    const me = ann({ budget: 900 });
    const old = encode(me).replace(/^2(.{23})./, '1$1');
    const show = (p: Profile) => page('en', p, [], async () => {
      box.set('awise-sent', old);
      const { MyRoom } = await import('../src/ui/MyRoom');
      return <MyRoom />;
    });
    expect(await show(me)).not.toContain(en['room.stale']);
    expect(await show({ ...me, budget: 800 })).toContain(en['room.stale']);
  });

  it('没答的题不能往下走；布置到一半回来接着答', async () => {
    const me = ann({ answers: HABITS.map((_, i) => (i < 4 ? 1 : -1)) });
    const step = await page('en', me, [], async () => { const { Setup } = await import('../src/ui/Setup'); return <Setup step={5} edit={false} />; });
    expect(step).toMatch(/<button class="start" disabled="">/);
    const home = await page('en', me, [], async () => { const { Home } = await import('../src/ui/Home'); return <Home />; });
    expect(home).toContain('#/set/5');
    expect(home).toContain('Keep Furnishing');
  });

  it('碰到底线：写明是谁的，两间房同一处标号码，附几条能挑的约定', async () => {
    const me = ann({ answers: HABITS.map((h) => (h === 'smoke' ? 3 : 1)), weights: HABITS.map((h) => (h === 'smoke' ? 2 : 1)) });
    const bob = ann({ id: 'bbbbb', name: 'Bob', contact: 'bob@x', answers: HABITS.map((h) => (h === 'smoke' ? 0 : 1)) });
    const out = await page('en', me, [bob], async () => { const { With } = await import('../src/ui/With'); return <With id="bbbbb" />; });
    expect(out).toContain('Your dealbreaker');
    expect(out).toContain('data-clash="true"');
    expect(out.match(/aria-pressed="false"/g)).toHaveLength(3);
    expect(out).toContain('0 of 1 settled');
    expect(out).toContain('bob@x');
    expect(out.split('class="pin"').length - 1).toBe(3);
    clean(out, 'en');
  });

  it('自己还没布置就打开别人的：先看对方的答案，不算分', async () => {
    const out = await page('zh', null, [ann({ id: 'bbbbb', name: '小王' })], async () => { const { With } = await import('../src/ui/With'); return <With id="bbbbb" />; });
    expect(out).toContain('小王的房间');
    expect(out).toContain('这就是我自己的房间');
    expect(out).not.toContain('class="score"');
    const none = await page('zh', null, [], async () => { const { With } = await import('../src/ui/With'); return <With id="zzzzz" />; });
    expect(none).toContain('请对方再发一次链接');
  });

  it('谈好的约定存得住：标成谈好，写进约定；移走这个人就一起删掉', async () => {
    const me = ann({ answers: HABITS.map((h) => (h === 'clean' ? 0 : 1)) });
    const bob = ann({ id: 'bbbbb', name: 'Bob', answers: HABITS.map((h) => (h === 'clean' ? 3 : 1)) });
    const out = await page('en', me, [bob], async () => {
      const { agree } = await import('../src/store');
      agree('bbbbb', 'clean', 2);
      agree('bbbbb', 'clean', 0);
      agree('bbbbb', 'clean', 2);
      const { With } = await import('../src/ui/With');
      return <With id="bbbbb" />;
    });
    expect(box.get('awise-deals')).toBe('{"bbbbb":{"clean":[0]}}');
    expect(out).toContain('1 of 1 settled');
    expect(out).toContain('Copy the Rules');
    expect(out.match(/data-done="true"/g)).toHaveLength(3);
    expect(out).toMatch(/Stick to these and you’d be at \d+%/);
    const { removePerson } = await import('../src/store');
    removePerson('bbbbb');
    expect(box.has('awise-deals')).toBe(false);
  });

  it('对方寄来的约定：标出谁选了什么，能一条条同意，也能全都同意；写给别人的不算', async () => {
    const me = ann({ id: 'aaaaa', answers: HABITS.map((h) => (h === 'clean' ? 0 : 1)) });
    const bob = ann({ id: 'bbbbb', name: 'Bob', answers: HABITS.map((h) => (h === 'clean' ? 3 : 1)) });
    const see = (to: string, act: (s: typeof import('../src/store')) => void = () => {}) =>
      page('en', me, [], async () => {
        const store = await import('../src/store');
        store.addPerson(bob, { to, deal: { clean: [0, 2] } });
        act(store);
        const { With } = await import('../src/ui/With');
        return <With id="bbbbb" />;
      });

    const fresh = await see('aaaaa');
    expect(fresh).toContain('Bob picked 2 rules');
    expect(fresh.match(/Bob picked this/g)).toHaveLength(2);
    expect(fresh).toContain('0 of 1 agreed by both');
    expect(fresh).toContain('Agree to All');
    expect(fresh).not.toContain('Copy the Rules');

    const half = await see('aaaaa', (s) => { s.agree('bbbbb', 'clean', 0); s.agree('bbbbb', 'clean', 1); });
    expect(half).toContain('Bob picked a rule');
    expect(half).toContain('1 of 1 agreed by both');
    expect(half).toContain('waiting for Bob');
    expect(half).toContain('Copy the Rules');

    const done = await see('aaaaa', (s) => s.agreeAll('bbbbb', { clean: [0, 2] }));
    expect(done).toContain('You and Bob picked the same rules');
    expect(done).not.toContain('Agree?');
    expect(box.get('awise-deals')).toBe('{"bbbbb":{"clean":[0,2]}}');

    const other = await see('ccccc');
    expect(other).not.toContain('Bob picked');
    expect(other).toContain('0 of 1 settled');
    for (const out of [fresh, half, done, other]) clean(out, 'en');
  });

  it('寄来的约定：重发就换新的，撤空了就没有；不带约定的链接不动它；移走这个人一起删掉', async () => {
    box.clear();
    vi.resetModules();
    const store = await import('../src/store');
    const bob = ann({ id: 'bbbbb', name: 'Bob' });
    store.addPerson(bob, { to: 'aaaaa', deal: { clean: [0] } });
    store.addPerson(bob);
    expect(store.get().offers.bbbbb).toEqual({ to: 'aaaaa', deal: { clean: [0] } });
    store.addPerson(bob, { to: 'aaaaa', deal: { clean: [1] } });
    expect(JSON.parse(box.get('awise-offers')!)).toEqual({ bbbbb: { to: 'aaaaa', deal: { clean: [1] } } });
    store.addPerson(bob, { to: 'aaaaa', deal: {} });
    expect(box.has('awise-offers')).toBe(false);
    store.addPerson(bob, { to: 'aaaaa', deal: { clean: [1] } });
    store.removePerson('bbbbb');
    expect(box.has('awise-offers')).toBe(false);
    // 存坏了的扔掉，不影响别的
    box.set('awise-offers', '{"bbbbb":{"to":"??","deal":{"clean":[0]}},"ccccc":{"to":"aaaaa","deal":{"clean":[7,1]}},"ddddd":null}');
    vi.resetModules();
    expect((await import('../src/store')).get().offers).toEqual({ ccccc: { to: 'aaaaa', deal: { clean: [1] } } });
  });

  it('搬家链接：先问一声，会换掉什么写清楚；搬过来以后，这台设备上别的人还在', async () => {
    const { pack } = await import('../src/engine/moving');
    const [bob, cat] = [ann({ id: 'bbbbb', name: 'Bob' }), ann({ id: 'ccccc', name: 'Cat' })];
    const code = pack({ me: ann({ id: 'aaaaa' }), people: [bob], deals: { bbbbb: { clean: [1] } }, offers: {} });
    const see = (me: Partial<Profile> | null, c = code) => page('en', me, [cat], async () => { const { Move } = await import('../src/ui/Move'); return <Move code={c} />; });

    const empty = await see(null);
    expect(empty).toContain('Move Ann’s Room to this device?');
    expect(empty).toContain('The room you received comes along');
    expect(empty).not.toContain('replace');
    expect(await see(ann({ id: 'aaaaa' }))).not.toContain('replace');
    expect(await see(ann({ id: 'aaaaa', paint: 3 }))).toContain('same room with different answers');
    expect(await see(ann({ id: 'zzzzz', name: 'Zoe' }))).toContain('Zoe’s Room is on this device now');
    expect(await see(null, code.replace('1.1~', '1.3~'))).toContain('2 rooms are missing');
    expect(await see(null, 'nope')).toContain('That isn’t a room link');
    clean(empty, 'en');

    // 光看不点，什么都没动
    expect(JSON.parse(box.get('awise-people')!)).toHaveLength(1);
    const { unpack } = await import('../src/engine/moving');
    const store = await import('../src/store');
    store.moveIn(unpack(code)!.load);
    expect(store.get().me.id).toBe('aaaaa');
    expect(store.get().people.map((p) => p.name)).toEqual(['Bob', 'Cat']);
    expect(JSON.parse(box.get('awise-deals')!)).toEqual({ bbbbb: { clean: [1] } });
  });

  it('存的数据坏了也打得开', async () => {
    for (const bad of ['{', '[]', '{"id":"??"}', '{"id":"aaaaa","name":"A","answers":[99,"x"],"weights":null}']) {
      box.clear();
      box.set('awise-me', bad);
      box.set('awise-people', bad);
      box.set('awise-deals', bad);
      vi.resetModules();
      const { get } = await import('../src/store');
      expect(get().me.answers).toHaveLength(12);
      expect(get().me.answers.every((a) => a === -1)).toBe(true);
      expect(get().people).toEqual([]);
      expect(get().deals).toEqual({});
    }
  });
});

it('另一个标签页收到的房间不会被这一页盖掉；冒充示例编号的不收', async () => {
  box.clear();
  vi.resetModules();
  const heard: ((e: { key: string | null }) => void)[] = [];
  vi.stubGlobal('addEventListener', (_: string, f: (typeof heard)[0]) => heard.push(f));
  const store = await import('../src/store');
  const bob = ann({ id: 'bobbb', name: 'Bob' });
  box.set('awise-people', JSON.stringify([encode(bob)]));
  heard.forEach((f) => f({ key: 'awise-people' }));
  store.editMe({ name: 'Me' });
  expect(JSON.parse(box.get('awise-people')!)).toEqual([encode(bob)]);
  store.addPerson(ann({ id: 'smp01' }));
  expect(store.get().people.map((p) => p.id)).toEqual(['bobbb']);
  vi.unstubAllGlobals();
});

it('第一次打开是英文，浏览器是中文也一样；自己选过的照旧', () => {
  vi.stubGlobal('navigator', { language: 'zh-CN' });
  box.clear();
  expect(detectLang()).toBe('en');
  box.set('awise-lang', 'zh');
  expect(detectLang()).toBe('zh');
  box.clear();
  vi.unstubAllGlobals();
});

it('I18nProvider 能包住东西', () => {
  expect(renderToStaticMarkup(<I18nProvider><b>x</b></I18nProvider>)).toBe('<b>x</b>');
});

it('图标文件和页面上的标志是同一个；改了图形就重跑 npm run logo', () => {
  for (const file of ['public/icon.svg', 'docs/logo.svg', 'docs/logo-dark.svg']) {
    const svg = readFileSync(file, 'utf8');
    for (const d of [DOOR, ROOM]) expect(svg, file).toContain(d);
    if (file.startsWith('docs')) expect(svg, file).toContain(LETTERS.join(''));
  }
});
