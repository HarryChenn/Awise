import { describe, expect, it } from 'vitest';
import { FINAL, FIT, Habit, HABITS, lineCount, optionCount } from '../src/engine/habits';
import { house, houses } from '../src/engine/house';
import { CLASH_CAP, could, facts, match, plan, verdict } from '../src/engine/match';
import { blank, dateToDays, daysToDate, doorNumber, isDone, newId, Profile } from '../src/engine/profile';
import { Deal, readOffer, writeOffer } from '../src/engine/deal';
import { findMoving, Load, movingLink, pack, unpack } from '../src/engine/moving';
import { decode, encode, findMail, findRoom, findRooms, linkOf, mailCode } from '../src/engine/link';
import { isSample, samples } from '../src/engine/samples';
import { traits } from '../src/engine/traits';

const person = (over: Partial<Profile> = {}): Profile => ({
  ...blank(),
  name: 'Ann',
  answers: HABITS.map(() => 1),
  ...over,
});
/** 改其中几件事的答案或在意程度 */
const set = (p: Profile, field: 'answers' | 'weights', edits: Partial<Record<(typeof HABITS)[number], number>>) => ({
  ...p,
  [field]: p[field].map((v, i) => edits[HABITS[i]] ?? v),
});

describe('合得来的表', () => {
  it('都在 0 到 1 之间；越往一边差越远，越难受', () => {
    for (const h of HABITS) {
      const t = FIT[h];
      for (let a = 0; a < t.length; a++) {
        expect(t[a]).toHaveLength(t.length);
        for (let b = 0; b < t.length; b++) {
          expect(t[a][b]).toBeGreaterThanOrEqual(0);
          expect(t[a][b]).toBeLessThanOrEqual(1);
        }
        // 音乐、动物、烟、酒不是一把尺子上的刻度，不按这条
        if (['music', 'pets', 'smoke', 'drink'].includes(h)) continue;
        expect(t[a][a], h).toBe(1);
        for (let b = a + 1; b < t.length; b++) expect(t[a][b], `${h} ${a}-${b}`).toBeLessThanOrEqual(t[a][b - 1]);
        for (let b = a - 1; b >= 0; b--) expect(t[a][b], `${h} ${a}-${b}`).toBeLessThanOrEqual(t[a][b + 1]);
      }
    }
  });

  it('谁更难受分得清：爱干净的、睡得早的、怕吵的', () => {
    expect(FIT.clean[0][3]).toBeLessThan(FIT.clean[3][0]);
    expect(FIT.sleep[0][3]).toBeLessThan(FIT.sleep[3][0]);
    expect(FIT.music[0][3]).toBeLessThan(FIT.music[3][0]);
    expect(FIT.smoke[3][0]).toBeLessThan(FIT.smoke[0][3]);
  });

  it('两个都不抽烟的人，再怎么讨厌烟也合得来；碰上抽烟的才算冲突', () => {
    expect(FIT.smoke[3][2]).toBe(1);
    expect(FIT.smoke[3][0]).toBe(0);
    expect(FIT.pets[3][0]).toBe(0);
    expect(FIT.pets[3][2]).toBe(1);
  });
});

describe('配对', () => {
  it('一模一样就是 100，没有要谈的', () => {
    const m = match(person(), person());
    expect(m.score).toBe(100);
    expect(m.rows.some((r) => r.talk)).toBe(false);
    expect(verdict(m)).toBe('great');
  });

  it('换过来看，总分一样，满意度对调', () => {
    const a = set(set(person(), 'answers', { sleep: 4, clean: 0 }), 'weights', { sleep: 0, clean: 2 });
    const b = set(person(), 'answers', { sleep: 1, clean: 2 });
    const [x, y] = [match(a, b), match(b, a)];
    expect(x.score).toBe(y.score);
    expect(x.mine).toBe(y.theirs);
    expect(x.mine).not.toBe(x.theirs);
  });

  it('越在意，同样的差别扣得越多', () => {
    const other = set(person(), 'answers', { clean: 3 });
    const by = (w: number) => match(set(person(), 'weights', { clean: w }), other).mine;
    expect(by(0)).toBeGreaterThan(by(1));
    expect(by(1)).toBeGreaterThan(by(2));
  });

  it('碰到底线：封顶 49，写明是谁的底线，排在最前', () => {
    const me = set(set(person(), 'answers', { smoke: 3 }), 'weights', { smoke: 2 });
    const them = set(person(), 'answers', { smoke: 0 });
    const m = match(me, them);
    expect(m.score).toBeLessThanOrEqual(CLASH_CAP);
    expect(m.rows[0]).toMatchObject({ habit: 'smoke', clash: ['me'], talk: true });
    expect(verdict(m)).toBe('clash');
    expect(match(them, me).rows[0].clash).toEqual(['them']);
  });

  it('话说死的答案本来就是底线，不标也算，标成随便也算', () => {
    for (const [h, a] of Object.entries(FINAL) as [Habit, number][])
      for (const w of [0, 1, 2]) {
        const me = set(set(person(), 'answers', { [h]: a }), 'weights', { [h]: w });
        const m = match(me, set(person(), 'answers', { [h]: 0 }));
        expect(verdict(m), h).toBe('clash');
        expect(m.rows[0]).toMatchObject({ habit: h, clash: ['me'] });
        expect(lineCount(me)).toBe(1);
      }
  });

  it('底线分方向：不打扫的人标了底线，碰上爱干净的不算碰到', () => {
    const lazy = set(set(person(), 'answers', { clean: 3 }), 'weights', { clean: 2 });
    const tidy = set(person(), 'answers', { clean: 0 });
    expect(match(lazy, tidy).clashes).toEqual([]);
    const strict = set(tidy, 'weights', { clean: 2 });
    expect(match(strict, set(person(), 'answers', { clean: 3 })).clashes).toHaveLength(1);
  });

  it('一件大事不会被别的都合得来盖过去', () => {
    const tidy = set(person(), 'answers', { clean: 0 });
    const messy = set(person(), 'answers', { clean: 3 });
    expect(verdict(match(tidy, messy))).toBe('good');
    // 九件小事各差一档，还是比它好住
    const near = set(person(), 'answers', { sleep: 0, wake: 0, clean: 0, cook: 0, guests: 0, share: 0, social: 0, study: 0 });
    expect(match(near, person()).score).toBeGreaterThan(match(tidy, messy).score);
  });

  it('多碰一条底线，分数更低', () => {
    const me = set(person(), 'answers', { smoke: 3, pets: 3, drink: 3 });
    const by = (e: Partial<Record<Habit, number>>) => match(me, set(person({ answers: HABITS.map(() => 1) }), 'answers', e)).score;
    expect(by({ smoke: 0 })).toBeGreaterThan(by({ smoke: 0, pets: 0 }));
    expect(by({ smoke: 0, pets: 0 })).toBeGreaterThan(by({ smoke: 0, pets: 0, drink: 0 }));
  });

  it('作息差得一样，晚睡的吵不吵、住几间房，结果不同，也说得出为什么', () => {
    const early = set(person(), 'answers', { sleep: 0 });
    const late = (music: number, room = 0) => person({ room, answers: set(person(), 'answers', { sleep: 3, music }).answers });
    const sleep = (me: Profile, them: Profile) => match(me, them).rows.find((r) => r.habit === 'sleep')!;
    expect(sleep(early, late(3)).why).toEqual(['loud']);
    expect(sleep(early, late(1)).why).toEqual(['quiet']);
    expect(sleep(early, late(1)).mine).toBeGreaterThan(sleep(early, late(3)).mine);
    const share = { ...early, room: 2 };
    expect(sleep(share, late(2, 3)).why).toEqual(['together']);
    expect(sleep({ ...early, room: 3 }, late(2, 1)).why).toEqual(['apart']);
    expect(sleep(share, late(2, 3)).mine).toBeLessThan(sleep({ ...early, room: 3 }, late(2, 1)).mine);
    expect(sleep({ ...early, room: 3 }, late(2, 3)).why).toEqual([]);
  });

  it('每件事扣的分加起来，就是少掉的分', () => {
    for (const p of samples('zh'))
      for (const q of samples('zh')) {
        const m = match(p, q);
        if (m.clashes.length || m.blocked) continue;
        const sum = m.rows.reduce((n, r) => n + r.cost, 0);
        expect(Math.abs(sum - (100 - m.score)), `${p.name} ${q.name}`).toBeLessThanOrEqual(4);
      }
  });

  it('谈妥了只会更高；只谈一件也算数', () => {
    const me = set(person(), 'answers', { clean: 0, guests: 0 });
    const them = set(person(), 'answers', { clean: 3, guests: 3 });
    const m = match(me, them);
    const one = match(me, them, (h) => h === 'clean').score;
    expect(one).toBeGreaterThan(m.score);
    expect(could(me, them, m)).toBeGreaterThan(one);
  });

  it('只和同性别住，对方不是：和碰到底线一样封顶', () => {
    const m = match(person({ sameGender: true, gender: 1 }), person({ gender: 2 }));
    expect(m).toMatchObject({ blocked: true, clashes: [] });
    expect(m.score).toBeLessThanOrEqual(CLASH_CAP);
    expect(verdict(m)).toBe('block');
    expect(match(person({ sameGender: true, gender: 1 }), person()).blocked).toBe(false);
  });

  it('每件事标成底线都真的碰得到，碰到的也一定列进要谈的', () => {
    HABITS.forEach((h, i) => {
      const hits = FIT[h].flatMap((row, a) =>
        row.map((_, b) => {
          const p = person({ answers: HABITS.map((_, k) => (k === i ? a : 1)), weights: HABITS.map((_, k) => (k === i ? 2 : 1)) });
          const q = person({ answers: HABITS.map((_, k) => (k === i ? b : 1)) });
          return match(p, q).rows.find((r) => r.habit === h)!;
        }),
      );
      expect(hits.some((r) => r.clash.length > 0), h).toBe(true);
      for (const r of hits) if (r.clash.length) expect(r.talk, h).toBe(true);
    });
  });

  it('两个人都随便的事，差得再远也不用谈', () => {
    const a = set(set(person(), 'answers', { study: 0, guests: 0 }), 'weights', { study: 0, guests: 0 });
    const b = set(set(person(), 'answers', { study: 3, guests: 3 }), 'weights', { study: 0, guests: 0 });
    expect(match(a, b).rows.filter((r) => r.talk)).toEqual([]);
  });

  it('全都选随便也算得出数', () => {
    const a = person({ weights: HABITS.map(() => 0) });
    expect(match(a, a).score).toBe(100);
  });

  it('示例之间分得开：有合得来的，也有碰到底线的', () => {
    const [all, me] = [samples('zh'), samples('zh')[7]];
    const scores = all.filter((p) => p.id !== me.id).map((p) => match(me, p).score);
    expect(Math.max(...scores)).toBeGreaterThanOrEqual(85);
    expect(Math.min(...scores)).toBeLessThan(75);
  });
});

describe('随机抽几千对，分数和直觉对得上', () => {
  // 固定的种子：每次抽到的都是同一批，没过就能重来一遍
  let seed = 7;
  const pick = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  const pairs = Array.from({ length: 4000 }, (_, k) => {
    const one = (answers: number[]) => person({ answers, weights: HABITS.map(() => [0, 1, 1, 1, 1, 2][pick(6)]), room: pick(4) });
    const a = one(HABITS.map((h) => pick(optionCount(h))));
    // 一半的人只差一档以内，像真会考虑住一起的
    const b = one(HABITS.map((h, i) => (k % 2 ? pick(optionCount(h)) : Math.min(optionCount(h) - 1, Math.max(0, a.answers[i] + pick(3) - 1)))));
    return [a, b] as const;
  });
  const say = ([a, b]: readonly [Profile, Profile]) => `${a.answers}/${a.weights}/${a.room} | ${b.answers}/${b.weights}/${b.room}`;

  it('说了先谈谈，就一定列得出谈什么', () => {
    for (const p of pairs) {
      const m = match(...p);
      if (verdict(m) !== 'great') expect(m.rows.some((r) => r.talk), say(p)).toBe(true);
      else expect(Math.min(m.mine, m.theirs), say(p)).toBeGreaterThan(70);
    }
  });

  it('一件事改得更像对方，分数不会更低', () => {
    // 带朋友、放音乐除外：晚睡的那个开始带人、放音乐，就更吵了，掉一两分是对的
    for (const p of pairs)
      for (const [i, h] of HABITS.entries()) {
        const [x, y] = [p[0].answers[i], p[1].answers[i]];
        if (x === y || ['guests', 'music', 'pets', 'smoke', 'drink'].includes(h)) continue;
        const closer = { ...p[1], answers: p[1].answers.map((v, j) => (j === i ? v + Math.sign(x - y) : v)) };
        expect(match(p[0], closer).score, `${h}: ${say(p)}`).toBeGreaterThanOrEqual(match(...p).score);
      }
  });

  it('更在意一件事，分数不会更高', () => {
    for (const p of pairs) {
      const i = pick(HABITS.length);
      if (p[1].weights[i] === 2) continue;
      const more = { ...p[1], weights: p[1].weights.map((w, j) => (j === i ? w + 1 : w)) };
      expect(match(p[0], more).score, `${HABITS[i]}: ${say(p)}`).toBeLessThanOrEqual(match(...p).score);
    }
  });

  it('平均下来，打扫、作息、音乐扣得比来往、做饭、学习多', () => {
    const cost = new Map(HABITS.map((h) => [h, 0]));
    for (const p of pairs) for (const r of match(...p).rows) cost.set(r.habit, cost.get(r.habit)! + r.cost);
    const low = Math.max(...(['social', 'cook', 'study', 'wake'] as const).map((h) => cost.get(h)!));
    for (const h of ['clean', 'sleep', 'music'] as const) expect(cost.get(h), h).toBeGreaterThan(low);
  });
});

describe('几个人一起住', () => {
  const [me, ...pool] = samples('zh');
  it('最难的一对排最前，也把总分往下拉', () => {
    const h = house([me, ...pool.slice(0, 3)]);
    const scores = h.pairs.map((p) => p.m.score);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    expect(scores).toHaveLength(6);
    expect(h.score).toBeLessThan(scores.reduce((a, b) => a + b) / 6);
    expect(h.score).toBeGreaterThanOrEqual(scores[0]);
  });

  it('挑出来的真是最合的几组，每组都有我，人数对', () => {
    for (const size of [3, 4, 5]) {
      const got = houses(me, pool, size);
      expect(got).toHaveLength(3);
      for (const h of got) {
        expect(h.all[0].id).toBe(me.id);
        expect(new Set(h.all.map((p) => p.id)).size).toBe(size);
      }
      expect(got[0].score).toBeGreaterThanOrEqual(got[2].score);
    }
    const all = pool.flatMap((a, i) => pool.slice(i + 1).map((b) => house([me, a, b]).score));
    expect(houses(me, pool, 3)[0].score).toBe(Math.max(...all));
    expect(houses(me, pool.slice(0, 1), 3)).toEqual([]);
  });

  it('收到两百间也算得很快', () => {
    const many = Array.from({ length: 200 }, (_, i) => ({ ...pool[i % 7], id: `x${1000 + i}` }));
    const t = performance.now();
    expect(houses(me, many, 5)).toHaveLength(3);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('实际的事', () => {
  it('一起找：房租听出得少的，日子听来得晚的；有人没填、货币不同就不下结论', () => {
    const [a, b] = [person({ budget: 900, movein: 100 }), person({ budget: 700, movein: 130 })];
    expect(plan([a, b])).toEqual({ budget: b, movein: 130 });
    expect(plan([a, person()])).toEqual({ budget: null, movein: null });
    expect(plan([a, { ...b, currency: 1 }]).budget).toBeNull();
  });

  const state = (a: Partial<Profile>, b: Partial<Profile>, key: string) =>
    facts(person(a), person(b)).find((f) => f.key === key)?.state;

  it('预算差四分之一以内算对得上；货币不同不硬比', () => {
    expect(state({ budget: 1000 }, { budget: 800 }, 'budget')).toBe('ok');
    expect(state({ budget: 1000 }, { budget: 600 }, 'budget')).toBe('off');
    expect(state({ budget: 1000 }, { budget: 600, currency: 1 }, 'budget')).toBe('info');
  });

  it('一个要自己一间、一个要合住才算对不上', () => {
    expect(state({ room: 1 }, { room: 2 }, 'room')).toBe('off');
    expect(state({ room: 1 }, { room: 3 }, 'room')).toBe('ok');
    expect(state({ room: 2 }, { room: 2 }, 'room')).toBe('ok');
    expect(state({}, { room: 2 }, 'room')).toBe('info');
  });

  it('对方没填就不列', () => {
    expect(facts(person({ budget: 900, movein: 10, mates: 1, year: 2 }), person())).toEqual([]);
  });

  it('只和同性别住：不同性别对不上，没说的不下结论', () => {
    expect(state({ sameGender: true, gender: 1 }, { gender: 2 }, 'gender')).toBe('off');
    expect(state({ sameGender: true, gender: 1 }, { gender: 1 }, 'gender')).toBe('ok');
    expect(state({ sameGender: true, gender: 1 }, {}, 'gender')).toBe('info');
    expect(state({ gender: 1 }, { gender: 2 }, 'gender')).toBe('info');
  });
});

describe('房间链接', () => {
  const full = person({
    name: '小满🐈', paint: 7, room: 2, budget: 1250, currency: 1, movein: dateToDays('2027-08-01'), mates: 4,
    gender: 3, sameGender: true, year: 6, area: '学校东门，走路十分钟', contact: 'wx: xiaoman_01',
    answers: HABITS.map((h) => optionCount(h) - 1), weights: HABITS.map((_, i) => i % 3),
  });

  it('存进去什么，取出来就是什么', () => {
    expect(decode(encode(full))).toEqual(full);
    const bare = person();
    expect(decode(encode(bare))).toEqual(bare);
  });

  it('夹在一段话里也找得到，后面跟着标点也行', () => {
    const link = linkOf(full, 'https://x.github.io/Awise/#/room');
    expect(link).toMatch(/^https:\/\/x\.github\.io\/Awise\/#r=2/);
    expect(findRoom(`这是我的房间 ${link}。你看看`)).toEqual(full);
    expect(findRoom(`(${link}).`)).toEqual(full);
    expect(findRoom('你好')).toBeNull();
  });

  it('第 1 版的链接照样认，只是没说住几间', () => {
    const old = encode(full).replace(/^2(.{23})./, '1$1');
    expect(decode(old)).toEqual({ ...full, room: 0 });
  });

  it('一段聊天记录里有几间就收几间', () => {
    const [a, b] = [person({ id: 'aaaaa' }), person({ id: 'bbbbb', name: 'Bob' })];
    expect(findRooms(`小A：${linkOf(a, 'https://x/')}\n小B: ${linkOf(b, 'https://x/')} 看看`)).toEqual([a, b]);
    expect(findRooms('没有')).toEqual([]);
  });

  it('约定跟在房间后面，写给谁、挑了哪几条都不丢；没带的就是没有', () => {
    const deal: Deal = { sleep: [0, 2], smoke: [1], study: [0, 1, 2] };
    const link = linkOf(full, 'https://x.github.io/Awise/#/with/bobob', { to: 'bobob', deal });
    expect(findMail(`约定\n点开就能看：${link}\n好吗`)).toEqual([{ room: full, offer: { to: 'bobob', deal } }]);
    expect(findMail(`${link}. ok`)).toEqual([{ room: full, offer: { to: 'bobob', deal } }]);
    expect(findMail(linkOf(full, 'https://x/'))).toEqual([{ room: full, offer: undefined }]);
    // 一条都没挑也写上：对方那边收着的旧约定要跟着撤掉
    expect(findMail(linkOf(full, 'https://x/', { to: 'bobob', deal: {} }))[0].offer).toEqual({ to: 'bobob', deal: {} });
    for (let n = 0; n < 8; n++) expect(writeOffer(readOffer('aaaaa', String(n).repeat(12)))).toBe(`aaaaa${String(n).repeat(12)}`);
  });

  it('没更新的旧页面也打得开带约定的链接：它只认前面那间房', () => {
    // 加约定之前线上用的那一行，一字不改
    const OLD = /([12])([0-9a-z]{5})([0-9a-e]{12})([0-9]{6,7})\.([0-9a-z]{0,5})\.([0-9a-z]{0,4})\.([\w-]*)/;
    const code = mailCode({ room: full, offer: { to: 'bobob', deal: { clean: [1] } } });
    expect(OLD.exec(code)![0]).toBe(encode(full));
    expect(findRoom(code)).toEqual(full);
  });

  it('约定那段被截断或改坏，房间照样打得开，只是没有约定', () => {
    const code = mailCode({ room: full, offer: { to: 'bobob', deal: { clean: [1] } } });
    for (const bad of [code.slice(0, -1), code.slice(0, -14), code.slice(0, -1) + '9', code.slice(0, -12) + 'xxxxxxxxxxxx']) expect(findMail(bad), bad).toEqual([{ room: full, offer: undefined }]);
  });

  it('改坏的、越界的一律不认', () => {
    const code = encode(person());
    const swap = (i: number, c: string) => code.slice(0, i) + c + code.slice(i + 1);
    for (const bad of ['', '1', code.slice(1), swap(0, '1'), swap(0, '3'), swap(24, '4'), code + '!', swap(18, '9'), swap(8, 'e'), code.replace(/\.[^.]*$/, '.')])
      expect(decode(bad), bad).toBeNull();
    // 乱码的文字
    expect(decode(code.replace(/\.[^.]*$/, '._____'))).toBeNull();
  });

  it('新编号都用字母开头，链接丢了第一个字也不会错认成别的房间；以前数字开头的照样认', () => {
    for (let k = 0; k < 2000; k++) {
      const p = person({ id: newId() });
      expect(p.id).toMatch(/^[a-z][0-9a-z]{4}$/);
      expect(decode(encode(p).slice(1)), p.id).toBeNull();
    }
    for (const id of ['1ok0x', '2ab3c', '00000']) expect(decode(encode(person({ id })))?.id).toBe(id);
  });

  it('名字里的换行和超长的字会收拾干净', () => {
    const p = decode(encode(person({ name: 'a\nb', area: '长'.repeat(99) })))!;
    expect(p.name).toBe('a b');
    expect([...p.area]).toHaveLength(40);
  });
});

describe('搬家链接', () => {
  const me = person({ id: 'aaaaa', name: '小满🐈', contact: 'wx: xm' });
  const load: Load = {
    me,
    people: [person({ id: 'bbbbb', name: 'Bob', contact: 'bob@x.edu', area: '东门' }), person({ id: 'ccccc', name: '小波' })],
    deals: { bbbbb: { sleep: [0, 2], study: [1] }, ccccc: { smoke: [1] } },
    offers: { bbbbb: { to: 'aaaaa', deal: { clean: [0, 1, 2] } } },
  };

  it('房间、收下的人、两边的约定，一样不少', () => {
    expect(unpack(pack(load))).toEqual({ load, missing: 0 });
    expect(unpack(pack({ me, people: [], deals: {}, offers: {} }))).toEqual({ load: { me, people: [], deals: {}, offers: {} }, missing: 0 });
    const text = `存一下 ${movingLink(load, 'https://x.github.io/Awise/#/room')}\n别弄丢`;
    expect(unpack(findMoving(text)!)).toEqual({ load, missing: 0 });
    expect(findMoving(linkOf(me, 'https://x/'))).toBeNull();
  });

  it('写给以前那个自己的约定、示例的人不带走', () => {
    const odd = { ...load, people: [...load.people, person({ id: 'smp01' })], offers: { bbbbb: { to: 'zzzzz', deal: { clean: [0] } } } };
    expect(unpack(pack(odd))).toEqual({ load: { ...load, offers: {} }, missing: 0 });
  });

  it('被截断了，说得出少几间；自己那间都不全，就整条不认', () => {
    const code = pack(load);
    for (let n = 0; n < code.length; n++) {
      const got = unpack(code.slice(0, n));
      if (!got) continue;
      expect(got.load.me.id).toBe('aaaaa');
      // 名字后半截没了也还是一间认得出的房，除此以外少的都要报出来
      expect(got.load.people.length + got.missing, String(n)).toBe(2);
    }
    expect(unpack(code.slice(0, 30))).toBeNull();
    for (const bad of ['', '1', '2.0~' + encode(me), '1.x~' + encode(me), '1.0', '1.0~~', encode(me)]) expect(unpack(bad), bad).toBeNull();
    expect(unpack(`1.3~${encode(me)}~000~${'0'.repeat(24)}.${encode(load.people[0])}~${'9'.repeat(24)}.${encode(load.people[1])}`)).toEqual({ load: { ...load, people: [load.people[0]], deals: {}, offers: {} }, missing: 2 });
  });
});

describe('零碎', () => {
  it('日期来回不差一天', () => {
    for (const d of ['2027-01-01', '2028-02-29', '2027-12-31']) expect(daysToDate(dateToDays(d)!)).toBe(d);
    expect(dateToDays('')).toBeNull();
    expect(dateToDays('1999-01-01')).toBeNull();
  });

  it('门牌号固定；示例齐全', () => {
    expect(doorNumber('smp01')).toBe(doorNumber('smp01'));
    expect(doorNumber('abcde')).toMatch(/^[1-9][A-F]$/);
    for (const lang of ['zh', 'en'] as const)
      for (const p of samples(lang)) {
        expect(isDone(p) && isSample(p.id)).toBe(true);
        expect(decode(encode(p))).toEqual(p);
      }
  });
});

describe('一眼看出这个人的几件事', () => {
  it('答得都不特别就不写；自己标了底线的排最前；最多三条', () => {
    expect(traits(person())).toEqual([]);
    const p = set(person(), 'answers', { pets: 0, clean: 3, cook: 0, sleep: 4, wake: 4 });
    expect(traits(p)).toEqual(['pets.0', 'clean.3', 'sleep.4']);
    expect(traits(set(p, 'weights', { cook: 2 }))).toEqual(['cook.0', 'pets.0', 'clean.3']);
    // 不和抽烟的人住，这句话本身就是底线
    expect(traits(set(p, 'answers', { smoke: 3 }))[0]).toBe('smoke.3');
  });
  it('示例里七个人各有两三条，剩下那个样样居中，一条没有', () => {
    expect(samples('zh').map((p) => traits(p).length >= 2)).toEqual([true, true, true, true, true, true, true, false]);
    expect(traits(samples('zh')[7])).toEqual([]);
  });
});
