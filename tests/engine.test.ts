import { describe, expect, it } from 'vitest';
import { FIT, HABITS, optionCount } from '../src/engine/habits';
import { CLASH_CAP, facts, match, verdict } from '../src/engine/match';
import { blank, dateToDays, daysToDate, doorNumber, isDone, Profile } from '../src/engine/profile';
import { decode, encode, findRoom, linkOf } from '../src/engine/link';
import { isSample, samples } from '../src/engine/samples';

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
  it('对称，都在 0 到 1 之间', () => {
    for (const h of HABITS) {
      const t = FIT[h];
      for (let a = 0; a < t.length; a++) {
        expect(t[a]).toHaveLength(t.length);
        for (let b = 0; b < t.length; b++) {
          expect(t[a][b], `${h} ${a}-${b}`).toBe(t[b][a]);
          expect(t[a][b]).toBeGreaterThanOrEqual(0);
          expect(t[a][b]).toBeLessThanOrEqual(1);
        }
      }
    }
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

describe('实际的事', () => {
  const state = (a: Partial<Profile>, b: Partial<Profile>, key: string) =>
    facts(person(a), person(b)).find((f) => f.key === key)?.state;

  it('预算差四分之一以内算对得上；货币不同不硬比', () => {
    expect(state({ budget: 1000 }, { budget: 800 }, 'budget')).toBe('ok');
    expect(state({ budget: 1000 }, { budget: 600 }, 'budget')).toBe('off');
    expect(state({ budget: 1000 }, { budget: 600, currency: 1 }, 'budget')).toBe('info');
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
    name: '小满🐈', paint: 7, budget: 1250, currency: 1, movein: dateToDays('2027-08-01'), mates: 4,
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
    expect(link).toMatch(/^https:\/\/x\.github\.io\/Awise\/#r=1/);
    expect(findRoom(`这是我的房间 ${link}。你看看`)).toEqual(full);
    expect(findRoom(`(${link}).`)).toEqual(full);
    expect(findRoom('你好')).toBeNull();
  });

  it('改坏的、越界的一律不认', () => {
    const code = encode(person());
    const swap = (i: number, c: string) => code.slice(0, i) + c + code.slice(i + 1);
    for (const bad of ['', '1', code.slice(1), swap(0, '2'), code + '!', swap(18, '9'), swap(8, 'e'), code.replace(/\.[^.]*$/, '.')])
      expect(decode(bad), bad).toBeNull();
    // 乱码的文字
    expect(decode(code.replace(/\.[^.]*$/, '._____'))).toBeNull();
  });

  it('名字里的换行和超长的字会收拾干净', () => {
    const p = decode(encode(person({ name: 'a\nb', area: '长'.repeat(99) })))!;
    expect(p.name).toBe('a b');
    expect([...p.area]).toHaveLength(40);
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
