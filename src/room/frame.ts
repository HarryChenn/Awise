import type { Habit } from '../engine/habits';

/**
 * 房间是一个朝我们敞开的盒子，单位是米。画面的四边正好压在盒子敞口的四边上，
 * 所以每间房都能当封面用，也能一间挨一间拼成一栋楼。
 */
export const W = 4.2;
export const ASPECT = 4.6 / 3.4;
export const H = W / ASPECT;
export const D = 2.9;
/** 眼睛的位置（z 从敞口算起），略高、略偏左，看得见地板和右墙 */
export const EYE = { x: -0.25, y: H / 2 + 0.75, z: 8 };

/** 三条竖线：床和窗、灶台和架子、门和钟，东西都对着它们摆 */
export const BED = -1.4;
export const MID = 0.22;
export const DOORWAY = 1.4;

/** 门洞、窗洞在后墙上的位置：[左, 右, 下, 上] */
export const DOOR = [DOORWAY - 0.42, DOORWAY + 0.42, 0, 2.06] as const;
/** 关着的门上，门牌的正中 */
export const PLATE: [number, number, number] = [DOORWAY, 1.62, -1.42];
export const WINDOW = [BED - 0.5, BED + 0.5, 1.12, 2.44] as const;
export const LAMP: [number, number, number] = [MID, 2.7, 0.25];
/** 灶台面、上下两层架子有多高 */
export const COUNTER = 0.88;
export const LOW = 1.44;
export const HIGH = 2.0;
/** 床头柜顶上；书桌：中线、桌面多高 */
export const NIGHT: [number, number, number] = [-0.56, 0.5, -D / 2 + 0.24];
export const DESK = W / 2 - 0.31;
export const DESKTOP = 0.75;
/** 圆桌和围着它的坐垫，来一个人添一个 */
export const TABLE: [number, number, number] = [0.14, 0, 0.5];
export const SEATS: [number, number][] = [[-0.66, 0.34], [0.62, 0.4], [0.6, -0.36], [-0.62, -0.34]];
/** 收拾房间的那几样、音乐角、给动物的地方 */
export const CLEAR: [number, number, number] = [1.45, 0, 1.08];
export const TUNES: [number, number, number] = [-1.72, 0, 1.05];
export const NEST: [number, number, number] = [-0.98, 0, 1.1];

/** 同一个答案，3D 的和平面的房间要摆得一样：钟指几点、闹钟写几点、窗帘拉开几成、门开多大 */
export const HOURS = [10, 11, 0, 1, 2.5];
export const ALARMS = ['6:30', '8:00', '9:00', '10:00', '11:30'];
export const CURTAINS = [1, 0.82, 0.6, 0.34, 0.08];
export const AJAR = [1.35, 0.92, 0.5, 0];

/** 每件事摆在哪：热点、连线都用它。z 从房间正中算起 */
export const PLACE: Record<Habit, [number, number, number]> = {
  sleep: [DOORWAY, 2.56, -1.4],
  wake: [NIGHT[0], 0.62, -1.15],
  clean: [CLEAR[0], 0.25, CLEAR[2]],
  cook: [MID, 1.02, -1.1],
  guests: [TABLE[0], 0.42, TABLE[2]],
  music: [TUNES[0], 0.55, TUNES[2]],
  pets: [BED + 0.1, 0.85, 0.2],
  share: [MID, 1.58, -1.3],
  smoke: [NIGHT[0], 1.36, -1.45],
  drink: [MID, 2.17, -1.3],
  social: [DOORWAY, 1.3, -1.45],
  study: [DESK, 0.95, 0.1],
};

/** 书桌上方的软木板，每条底线钉一张红纸条 */
export const BOARD: [number, number, number] = [W / 2, 1.68, 0.1];

/** 墙上两块牌子的位置：床和灶台中间那一条，上面管动物，下面管烟 */
export const PET_SIGN: [number, number, number] = [NIGHT[0], 1.84, -D / 2];
export const SMOKE_SIGN: [number, number, number] = [NIGHT[0], 1.36, -D / 2];

/** 有几件事，不同的答案摆在不同的地方 */
const ELSEWHERE: Partial<Record<Habit, Record<number, [number, number, number]>>> = {
  guests: { 0: [TABLE[0] + SEATS[0][0], 0.2, TABLE[2] + SEATS[0][1]] },
  pets: { 1: [NEST[0], 0.14, NEST[2]], 2: PET_SIGN, 3: PET_SIGN },
  smoke: { 0: [DESK - 0.02, 0.82, 0.6], 1: [DESK - 0.02, 0.78, 0.6] },
};
/** 这个答案对应的东西在哪 */
export const spotOf = (h: Habit, answer: number) => ELSEWHERE[h]?.[answer] ?? PLACE[h];

/** 号码标在哪：钟面、闹钟、耳机这些要看得清，号码让到旁边，别盖住 */
const ASIDE: Partial<Record<Habit, [number, number]>> = { sleep: [0.29, -0.2], wake: [0.22, 0.17], music: [0, -0.3] };
export function pinOf(h: Habit, answer: number): [number, number, number] {
  const [x, y, z] = spotOf(h, answer);
  const [dx, dy] = ASIDE[h] ?? [0, 0];
  return [x + dx, y + dy, z];
}

/** 单看这件东西时放大几倍 */
export const ZOOM: Record<Habit, number> = {
  sleep: 3.8, wake: 3.9, clean: 2.9, cook: 3, guests: 2.3, music: 2.9,
  pets: 3.1, share: 3.2, smoke: 3.6, drink: 3.2, social: 2, study: 2.9,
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
