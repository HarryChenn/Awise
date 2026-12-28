import type { Habit } from '../engine/habits';

/**
 * 房间是一个朝我们敞开的盒子，单位是米。画面的四边正好压在盒子敞口的四边上，
 * 所以每间房都能当封面用，也能一间挨一间拼成一栋楼。
 */
export const W = 4.6;
export const H = 3.4;
export const D = 3.2;
export const ASPECT = W / H;
/** 眼睛的位置（z 从敞口算起），略高、略偏左，看得见地板和右墙 */
export const EYE = { x: -0.35, y: H / 2 + 0.55, z: 7.2 };

/** 每件事摆在哪：热点、连线都用它。z 从房间正中算起 */
export const PLACE: Record<Habit, [number, number, number]> = {
  sleep: [1.4, 2.68, -1.55],
  wake: [-0.93, 0.66, -1.28],
  clean: [0.75, 0.12, 1.12],
  cook: [0.08, 1.02, -1.25],
  guests: [-0.1, 0.32, 0.4],
  music: [-1.85, 0.5, 1.05],
  pets: [-1.6, 0.68, 0.1],
  share: [0.08, 1.78, -1.45],
  smoke: [2.06, 1.62, -1.58],
  drink: [0.08, 2.34, -1.45],
  social: [1.4, 1.15, -1.58],
  study: [1.98, 0.95, 0.05],
};

/** 书桌上方的软木板，每条底线钉一张红纸条 */
export const BOARD: [number, number, number] = [W / 2, 1.72, 0.08];

/** 有几件事，不同的答案摆在不同的地方 */
const ELSEWHERE: Partial<Record<Habit, Record<number, [number, number, number]>>> = {
  music: { 0: [-1.9, 0.45, 1.02] },
  pets: { 1: [-0.8, 0.1, 1.16], 2: [0.79, 1.5, -1.58], 3: [-0.86, 0.3, 1.12] },
  smoke: { 0: [-0.98, 1.38, -1.5], 1: [-1.02, 1.5, -1.52] },
};
/** 这个答案对应的东西在哪 */
export const spotOf = (h: Habit, answer: number) => ELSEWHERE[h]?.[answer] ?? PLACE[h];

/** 单看这件东西时放大几倍 */
export const ZOOM: Record<Habit, number> = {
  sleep: 4.2, wake: 4.4, clean: 3.4, cook: 3.4, guests: 2.5, music: 3.4,
  pets: 3.6, share: 3.8, smoke: 4.2, drink: 3.8, social: 2.3, study: 3.4,
};

/** 房间里的一点落在画面的百分之几处。画面就是敞口那个平面，从眼睛连过去取交点 */
export function project([x, y, z]: [number, number, number]) {
  const front = D / 2;
  const t = EYE.z / (EYE.z + front - z);
  return {
    left: ((EYE.x + (x - EYE.x) * t + W / 2) / W) * 100,
    top: (1 - (EYE.y + (y - EYE.y) * t) / H) * 100,
  };
}
