import { Match, match } from './match';
import { Profile } from './profile';

/** 三个人以上一起住：看每两个人之间合不合，最难的那一对说了算大半 */
export interface Pair {
  a: Profile;
  b: Profile;
  m: Match;
}
export interface House {
  /** 第一个是我 */
  all: Profile[];
  score: number;
  /** 最难的一对排最前 */
  pairs: Pair[];
}

const WORST = 0.6;
/** 收到的房间再多，也只在和我最合的这些人里凑，免得算不完 */
const POOL = 16;

const total = (scores: number[]) =>
  Math.round(WORST * Math.min(...scores) + ((1 - WORST) * scores.reduce((a, b) => a + b, 0)) / scores.length);

export function house(all: Profile[]): House {
  const pairs = all.flatMap((a, i) => all.slice(i + 1).map((b) => ({ a, b, m: match(a, b) })));
  pairs.sort((x, y) => x.m.score - y.m.score);
  return { all, score: total(pairs.map((p) => p.m.score)), pairs };
}

/** 从 pool 里挑人，连我一共 size 个，最合的几组排最前 */
export function houses(me: Profile, pool: Profile[], size: number, top = 3): House[] {
  const near = pool
    .map((p) => ({ p, s: match(me, p).score }))
    .sort((a, b) => b.s - a.s)
    .slice(0, POOL)
    .map(({ p }) => p);
  const all = [me, ...near];
  const score = all.map((a, i) => all.map((b, k) => (i < k ? match(a, b).score : 0)));

  const best: { ids: number[]; s: number }[] = [];
  const pick = (ids: number[], from: number) => {
    if (ids.length === size) {
      const s = total(ids.flatMap((i, n) => ids.slice(n + 1).map((k) => score[i][k])));
      best.push({ ids, s });
      return;
    }
    for (let i = from; i <= all.length - (size - ids.length); i++) pick([...ids, i], i + 1);
  };
  if (size >= 2 && all.length >= size) pick([0], 1);
  return best
    .sort((a, b) => b.s - a.s)
    .slice(0, top)
    .map(({ ids }) => house(ids.map((i) => all[i])));
}
