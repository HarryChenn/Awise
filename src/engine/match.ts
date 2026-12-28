import { BOTTOM_LINE, clashAt, FIT, Habit, HABITS, WEIGHTS } from './habits';
import { Profile } from './profile';

/** 碰到底线：再合得来，总分也不超过这个数 */
export const CLASH_CAP = 49;
/** 旧版 README 定的线：85% 以上才算配上 */
export const GOOD = 85;

export type Side = 'me' | 'them';

export interface Row {
  habit: Habit;
  me: number;
  them: number;
  /** 0–1，两个答案合得来多少 */
  fit: number;
  /** 这件事让总分掉了多少，用来排先后 */
  loss: number;
  /** 碰到了谁的底线 */
  clash: Side[];
  /** 值得先谈：差得多，而且至少一个人在意 */
  talk: boolean;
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
}

const pct = (n: number) => Math.round(n * 100);

/**
 * 各自按自己在意的程度给对方打分，再取几何平均。
 * 一个人很满意、另一个很勉强时，几何平均比算术平均低，不会把勉强的那一方抹掉。
 */
export function match(me: Profile, them: Profile): Match {
  const sum = (p: Profile) => p.weights.reduce((s, w) => s + WEIGHTS[w], 0);
  const [allMe, allThem] = [sum(me), sum(them)];

  const rows = HABITS.map((habit, i): Row => {
    const fit = FIT[habit][me.answers[i]][them.answers[i]];
    const [wm, wt] = [me.weights[i], them.weights[i]];
    const clash: Side[] = [];
    if (fit <= clashAt(habit)) {
      if (wm === BOTTOM_LINE) clash.push('me');
      if (wt === BOTTOM_LINE) clash.push('them');
    }
    return {
      habit,
      me: me.answers[i],
      them: them.answers[i],
      fit,
      loss: (1 - fit) * (WEIGHTS[wm] / allMe + WEIGHTS[wt] / allThem),
      clash,
      talk: fit <= 0.6 && (wm > 0 || wt > 0),
    };
  });

  const side = (p: Profile, all: number) =>
    rows.reduce((s, r, i) => s + WEIGHTS[p.weights[i]] * r.fit, 0) / all;
  const [mine, theirs] = [side(me, allMe), side(them, allThem)];
  const clashes = rows.filter((r) => r.clash.length > 0);
  const raw = pct(Math.sqrt(mine * theirs));

  return {
    score: clashes.length ? Math.min(raw, CLASH_CAP) : raw,
    mine: pct(mine),
    theirs: pct(theirs),
    rows: rows.sort((a, b) => b.clash.length - a.clash.length || b.loss - a.loss),
    clashes,
  };
}

export type Verdict = 'great' | 'good' | 'far' | 'clash';

export const verdict = (m: Match): Verdict =>
  m.clashes.length ? 'clash' : m.score >= GOOD ? 'great' : m.score >= 70 ? 'good' : 'far';

/** 实际的事不进百分比，单独列出来：钱、日子、人数、性别 */
export type FactKey = 'budget' | 'movein' | 'mates' | 'area' | 'gender' | 'year';
export interface Fact {
  key: FactKey;
  /** ok 对得上，off 对不上，info 只是摆出来看 */
  state: 'ok' | 'off' | 'info';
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

  if (them.area) add('area', 'info');

  if (me.sameGender || them.sameGender) {
    const known = me.gender > 0 && them.gender > 0;
    add('gender', !known ? 'info' : me.gender === them.gender ? 'ok' : 'off');
  } else if (them.gender) add('gender', 'info');

  if (them.year) add('year', 'info');
  return out;
}
