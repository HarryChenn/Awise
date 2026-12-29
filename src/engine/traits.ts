import { BOTTOM_LINE, Habit, HABITS, weightOf } from './habits';
import type { Profile } from './profile';

/**
 * 一眼看出这个人的几件事：只有特别的答案才算，中间的答案说了等于没说。
 * 按对合住的影响从大到小排；每个答案的短句在 dict.ts 的 s.*。
 */
const TELLING = {
  smoke: [0, 3],
  pets: [0, 3],
  guests: [3, 0],
  music: [3, 0],
  clean: [3, 0],
  sleep: [4, 0, 3],
  drink: [0, 3],
  cook: [0, 3],
  social: [0, 3],
  study: [0],
  share: [3, 0],
  wake: [4, 0],
} as const satisfies Partial<Record<Habit, readonly number[]>>;
const ORDER = Object.keys(TELLING) as Habit[];

export type Trait = { [H in keyof typeof TELLING]: `${H}.${(typeof TELLING)[H][number]}` }[keyof typeof TELLING];

/** 最多 n 条，自己标成底线的排前面 */
export function traits(p: Pick<Profile, 'answers' | 'weights'>, n = 3): Trait[] {
  const line = (h: Habit) => (weightOf(p, HABITS.indexOf(h)) === BOTTOM_LINE ? 0 : 1);
  return ORDER.filter((h) => (TELLING[h] as readonly number[]).includes(p.answers[HABITS.indexOf(h)]))
    .sort((a, b) => line(a) - line(b))
    .slice(0, n)
    .map((h) => `${h}.${p.answers[HABITS.indexOf(h)]}` as Trait);
}
