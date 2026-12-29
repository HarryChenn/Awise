import { BOTTOM_LINE, clashAt, FIT, Habit, HABITS, heft, weightOf, WEIGHTS } from './habits';
import { Profile } from './profile';

/** 碰到底线：再合得来，总分也不超过这个数 */
export const CLASH_CAP = 49;
/** 旧版 README 定的线：85% 以上才算配上 */
export const GOOD = 85;

export type Side = 'me' | 'them';
/** 作息这两件要看别的情况：晚睡的那个吵不吵，两个人是不是一间房 */
export type Why = 'loud' | 'quiet' | 'together' | 'apart';

export interface Row {
  habit: Habit;
  me: number;
  them: number;
  /** 0–1：这件事上我对 TA、TA 对我有多满意 */
  mine: number;
  theirs: number;
  /** 总分因为这件事少了几分 */
  cost: number;
  /** 碰到了谁的底线 */
  clash: Side[];
  /** 值得先谈：有人在意，而且过得不舒服 */
  talk: boolean;
  why: Why[];
}

export interface Match {
  /** 0–100 的整数，越高越合得来（旧版反过来，越低越好，容易看错） */
  score: number;
  /** 我对 TA 有多满意、TA 对我有多满意 */
  mine: number;
  theirs: number;
  /** 最该谈的排最前 */
  rows: Row[];
  clashes: Row[];
  /** 有人只和同性别的人住，而两个人性别不同 */
  blocked: boolean;
}

/** 在意的事差到头，扣这么多分 */
const FULL = 32;
/** 差得越远扣得越快：一件大事比好几件小事难忍 */
const pain = (fit: number) => (1 - fit) ** 1.4;
/** 总分偏向不满意的那一方：住不住得下去，看更难受的人 */
const LOW = 0.7;
/** 谈妥以后还剩多少别扭 */
const LEFT = 0.3;

/** 房间怎么住：都行的人听对方的；两边都能合住才算一间 */
const sharing = (a: Profile, b: Profile): Why | null =>
  a.room === 1 || b.room === 1 ? 'apart' : a.room > 1 && b.room > 1 && (a.room === 2 || b.room === 2) ? 'together' : null;

const at = (p: Profile, h: Habit) => p.answers[HABITS.indexOf(h)];

/** 同样差三小时，戴耳机的和练琴的不一样，一间房和两间房也不一样 */
function around(habit: Habit, me: Profile, them: Profile): Why[] {
  if ((habit !== 'sleep' && habit !== 'wake') || at(me, habit) === at(them, habit)) return [];
  const out: Why[] = [];
  if (habit === 'sleep') {
    const late = at(me, 'sleep') > at(them, 'sleep') ? me : them;
    if (at(late, 'music') === 3 || at(late, 'guests') === 3) out.push('loud');
    else if (at(late, 'music') <= 1 && at(late, 'guests') <= 1) out.push('quiet');
  }
  const room = sharing(me, them);
  if (room) out.push(room);
  return out;
}
const FACTOR: Record<Why, number> = { loud: 1.25, quiet: 0.75, together: 1.3, apart: 0.75 };

/**
 * 每人从 100 分往下扣：每件事按自己有多难受、多在意来扣，再合成一个总分。
 * agreed 是已经谈妥的事，只留三成别扭；碰到的底线谈妥了也不再算碰到。
 */
export function match(me: Profile, them: Profile, agreed: (h: Habit) => boolean = () => false): Match {
  const off: { mine: number; theirs: number }[] = [];

  const rows = HABITS.map((habit, i): Row => {
    const [a, b] = [me.answers[i], them.answers[i]];
    const [wm, wt] = [weightOf(me, i), weightOf(them, i)];
    const raw = [FIT[habit][a][b], FIT[habit][b][a]];
    const why = around(habit, me, them);
    const k = why.reduce((n, w) => n * FACTOR[w], agreed(habit) ? LEFT : 1);
    const [mine, theirs] = raw.map((fit) => Math.max(0, 1 - (1 - fit) * k));

    const clash: Side[] = [];
    if (!agreed(habit)) {
      if (wm === BOTTOM_LINE && raw[0] <= clashAt(habit)) clash.push('me');
      if (wt === BOTTOM_LINE && raw[1] <= clashAt(habit)) clash.push('them');
    }
    const full = FULL * heft(habit);
    off.push({ mine: WEIGHTS[wm] * pain(mine) * full, theirs: WEIGHTS[wt] * pain(theirs) * full });
    return {
      habit, me: a, them: b, mine, theirs, clash, why,
      cost: 0,
      talk: clash.length > 0 || (mine <= 0.6 && wm > 0) || (theirs <= 0.6 && wt > 0),
    };
  });

  const total = (s: 'mine' | 'theirs') => off.reduce((n, o) => n + o[s], 0);
  // 扣得多的时候慢慢趋近 0，不会扣成负数
  const left = (n: number) => 100 * Math.exp(-n / 100);
  const [mine, theirs] = [left(total('mine')), left(total('theirs'))];
  const whole = LOW * Math.min(mine, theirs) + (1 - LOW) * Math.max(mine, theirs);

  // 把总共少掉的分摊回每件事上，看得出是哪件事扣的
  const heavy = mine <= theirs ? 'mine' : 'theirs';
  const light = heavy === 'mine' ? 'theirs' : 'mine';
  const share = off.map((o) => LOW * o[heavy] + (1 - LOW) * o[light]);
  const all = share.reduce((a, b) => a + b, 0);
  rows.forEach((r, i) => (r.cost = all ? Math.round(((100 - whole) * share[i]) / all) : 0));

  const order = new Map(rows.map((r, i) => [r, share[i]]));
  // 没有哪件差得远，可小事凑多了分也不高：把扣得最多的两件拿出来谈，不能只说「先谈谈」却不说谈什么
  if (Math.round(whole) < GOOD && !rows.some((r) => r.talk))
    [...rows]
      .filter((r) => r.cost > 0 && !agreed(r.habit) && (weightOf(me, HABITS.indexOf(r.habit)) > 0 || weightOf(them, HABITS.indexOf(r.habit)) > 0))
      .sort((x, y) => order.get(y)! - order.get(x)!)
      .slice(0, 2)
      .forEach((r) => (r.talk = true));
  rows.sort((x, y) => y.clash.length - x.clash.length || Number(y.talk) - Number(x.talk) || order.get(y)! - order.get(x)!);

  const clashes = rows.filter((r) => r.clash.length > 0);
  const blocked = gender(me, them) === 'off';
  const hits = clashes.length + Number(blocked);
  return {
    // 碰到底线先打对折，每多碰一条再少一截，好分得出轻重
    score: hits ? Math.min(CLASH_CAP, Math.round(whole * 0.5 * 0.85 ** (hits - 1))) : Math.round(whole),
    mine: Math.round(mine),
    theirs: Math.round(theirs),
    rows,
    clashes,
    blocked,
  };
}

/** 要谈的都谈妥了，能到多少分 */
export const could = (me: Profile, them: Profile, m: Match) => {
  const talk = new Set(m.rows.filter((r) => r.talk).map((r) => r.habit));
  return match(me, them, (h) => talk.has(h)).score;
};

export type Verdict = 'great' | 'good' | 'far' | 'clash' | 'block';

export const verdict = (m: Match): Verdict =>
  m.clashes.length ? 'clash' : m.blocked ? 'block' : m.score >= GOOD || !m.rows.some((r) => r.talk) ? 'great' : m.score >= 65 ? 'good' : 'far';

/** 实际的事不进百分比，单独列出来：钱、日子、人数、怎么住、性别 */
export type FactKey = 'budget' | 'movein' | 'mates' | 'room' | 'area' | 'gender' | 'year';
export interface Fact {
  key: FactKey;
  /** ok 对得上，off 对不上，info 只是摆出来看 */
  state: 'ok' | 'off' | 'info';
}

function gender(me: Profile, them: Profile): Fact['state'] | null {
  if (!me.sameGender && !them.sameGender) return them.gender ? 'info' : null;
  if (!me.gender || !them.gender) return 'info';
  return me.gender === them.gender ? 'ok' : 'off';
}

export function facts(me: Profile, them: Profile): Fact[] {
  const out: Fact[] = [];
  const add = (key: FactKey, state: Fact['state']) => out.push({ key, state });

  if (me.budget !== null && them.budget !== null) {
    const [lo, hi] = [Math.min(me.budget, them.budget), Math.max(me.budget, them.budget)];
    add('budget', me.currency !== them.currency ? 'info' : lo >= hi * 0.75 ? 'ok' : 'off');
  } else if (them.budget !== null) add('budget', 'info');

  if (me.movein !== null && them.movein !== null)
    add('movein', Math.abs(me.movein - them.movein) <= 31 ? 'ok' : 'off');
  else if (them.movein !== null) add('movein', 'info');

  if (me.mates !== null && them.mates !== null) add('mates', me.mates === them.mates ? 'ok' : 'off');
  else if (them.mates !== null) add('mates', 'info');

  // 一个要自己一间，一个要合住一间
  if (them.room) add('room', !me.room ? 'info' : me.room + them.room === 3 ? 'off' : 'ok');

  if (them.area) add('area', 'info');

  const same = gender(me, them);
  if (same) add('gender', same);

  if (them.year) add('year', 'info');
  return out;
}

/** 真要一起找房：房租按出得最少的算，日子按最晚能搬的算。说不出来就是 null */
export function plan(all: Profile[]): { budget: Profile | null; movein: number | null } {
  const paid = all.filter((p) => p.budget !== null);
  const dated = all.filter((p) => p.movein !== null);
  return {
    budget:
      paid.length === all.length && paid.every((p) => p.currency === all[0].currency)
        ? paid.reduce((a, b) => (b.budget! < a.budget! ? b : a))
        : null,
    movein: dated.length === all.length ? Math.max(...dated.map((p) => p.movein!)) : null,
  };
}
