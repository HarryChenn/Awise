/**
 * 十二件住在一起会碰到的事，来自旧版 Awise 的问卷（legacy-ios/QuizPage.swift）。
 * 旧版每件事填一个 1–10 的数，没法知道填的是「我会这样」还是「我受得了」；
 * 这里换成几句具体的话，抽烟、喝酒、动物把两层意思一起问掉。
 */
export const HABITS = [
  'sleep',
  'wake',
  'clean',
  'cook',
  'guests',
  'music',
  'pets',
  'share',
  'smoke',
  'drink',
  'social',
  'study',
] as const;

export type Habit = (typeof HABITS)[number];

/** 两个人答案差几档，合得来多少（1 = 没问题，0 = 没法住） */
const byGap = (n: number, fit: number[]) =>
  Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => fit[Math.abs(a - b)]));

/**
 * FIT[习惯][我的答案][TA 的答案]，都是对称的。
 * 差一档一般不碍事；做饭、学习本来就各做各的，差得远也还能住。
 */
export const FIT: Record<Habit, number[][]> = {
  sleep: byGap(5, [1, 0.85, 0.5, 0.2, 0]),
  wake: byGap(5, [1, 0.9, 0.6, 0.35, 0.15]),
  clean: byGap(4, [1, 0.75, 0.35, 0]),
  cook: byGap(4, [1, 0.95, 0.8, 0.6]),
  guests: byGap(4, [1, 0.75, 0.35, 0]),
  music: byGap(4, [1, 0.8, 0.4, 0]),
  // 我养 / 喜欢 / 别进我房间 / 不行：只有一方真养，才会碰上
  pets: [
    [0.9, 1, 0.5, 0],
    [1, 1, 1, 1],
    [0.5, 1, 1, 1],
    [0, 1, 1, 1],
  ],
  share: byGap(4, [1, 0.8, 0.45, 0.15]),
  // 我抽 / 不介意 / 别在屋里抽 / 不和抽烟的人住
  smoke: [
    [1, 1, 0.5, 0],
    [1, 1, 1, 1],
    [0.5, 1, 1, 1],
    [0, 1, 1, 1],
  ],
  // 常喝 / 偶尔喝 / 不喝但不介意 / 家里别有酒
  drink: [
    [1, 0.95, 0.8, 0],
    [0.95, 1, 1, 0.3],
    [0.8, 1, 1, 1],
    [0, 0.3, 1, 1],
  ],
  social: byGap(4, [1, 0.85, 0.5, 0.2]),
  study: byGap(4, [1, 0.95, 0.75, 0.55]),
};

/**
 * 合得来到什么地步算碰到底线。多数事是 0.2 以下；
 * 做饭、学习差到头也还有五六成，那就差到头才算，不然标了底线也永远碰不到。
 */
export const clashAt = (h: Habit) => Math.max(0.2, Math.min(...FIT[h].flat()));

/** 每件事有几个选项 */
export const optionCount = (h: Habit) => FIT[h].length;

/** 随便 / 在意 / 底线 */
export const WEIGHTS = [0.2, 1, 3] as const;
export const BOTTOM_LINE = 2;
