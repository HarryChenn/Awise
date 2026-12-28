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

/** 三条竖线：床和窗、灶台和吊灯、门和钟，东西都对着它们摆 */
export const BED = -1.6;
export const MID = 0.12;
export const DOORWAY = 1.4;

/** 门洞、窗洞在后墙上的位置：[左, 右, 下, 上]，上面都是半圆 */
export const DOOR = [DOORWAY - 0.43, DOORWAY + 0.43, 0, 2.16] as const;
export const WINDOW = [BED - 0.56, BED + 0.56, 1.34, 2.86] as const;
export const LAMP: [number, number, number] = [MID, 2.86, 0.1];
/** 灶台面、上下两层架子有多高 */
export const COUNTER = 0.861;
export const LOW = 1.5;
export const HIGH = 2.08;
/** 圆墩子，来一个人添一个：离吊灯那条线多远，多靠前 */
export const SEATS: [number, number][] = [[-0.62, 0.8], [0.6, 0.86], [0.68, 0.06], [-0.66, 0.02]];

/** 同一个答案，3D 的和平面的房间要摆得一样：钟指几点、闹钟写几点、帘子收起几成、门开多大 */
export const HOURS = [10, 11, 0, 1, 2.5];
export const ALARMS = ['6:30', '8:00', '9:00', '10:00', '11:30'];
export const BLINDS = [1, 0.86, 0.68, 0.42, 0.12];
export const AJAR = [1.35, 0.92, 0.56, 0];

/** 每件事摆在哪：热点、连线都用它。z 从房间正中算起 */
export const PLACE: Record<Habit, [number, number, number]> = {
  sleep: [DOORWAY, 2.74, -1.55],
  wake: [-0.76, 0.6, -1.28],
  clean: [1.3, 0.1, 1.12],
  cook: [MID, 1.0, -1.25],
  guests: [MID, 0.32, 0.44],
  music: [-1.86, 0.5, 1.0],
  pets: [BED + 0.08, 0.7, 0.1],
  share: [MID, 1.62, -1.45],
  smoke: [2.095, 1.5, -1.56],
  drink: [MID, 2.17, -1.45],
  social: [DOORWAY, 1.15, -1.6],
  study: [W / 2 - 0.36, 0.95, 0.05],
};

/** 书桌上方的留言板，每条底线钉一张红纸条 */
export const BOARD: [number, number, number] = [W / 2, 1.72, 0.05];

/** 有几件事，不同的答案摆在不同的地方 */
const ELSEWHERE: Partial<Record<Habit, Record<number, [number, number, number]>>> = {
  guests: { 0: [MID - 0.62, 0.16, 0.8] },
  pets: { 1: [-1.12, 0.12, 1.14], 2: [-0.72, 1.78, -1.56], 3: [-1.12, 0.32, 1.14] },
  smoke: { 0: [BED + 0.4, 1.46, -1.5], 1: [BED + 0.4, 1.58, -1.5] },
};
/** 这个答案对应的东西在哪 */
export const spotOf = (h: Habit, answer: number) => ELSEWHERE[h]?.[answer] ?? PLACE[h];

/** 号码标在哪：钟面、闹钟、耳机这些要看得清，号码让到旁边，别盖住 */
const ASIDE: Partial<Record<Habit, [number, number]>> = { sleep: [0.31, -0.2], wake: [0.2, 0.17], music: [0, -0.3] };
export function pinOf(h: Habit, answer: number): [number, number, number] {
  const [x, y, z] = spotOf(h, answer);
  const [dx, dy] = ASIDE[h] ?? [0, 0];
  return [x + dx, y + dy, z];
}

/** 单看这件东西时放大几倍 */
export const ZOOM: Record<Habit, number> = {
  sleep: 4.2, wake: 4.4, clean: 3.4, cook: 3.4, guests: 2.5, music: 3.4,
  pets: 3.6, share: 3.8, smoke: 4.2, drink: 4.1, social: 2.3, study: 3.4,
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
