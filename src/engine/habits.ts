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

/** 从我这边看：TA 的答案比我大几档、比我小几档，我过得怎么样（1 = 没问题，0 = 没法住） */
const by = (n: number, more: number[], less: number[]) =>
  Array.from({ length: n }, (_, me) => Array.from({ length: n }, (_, them) => (them >= me ? more[them - me] : less[me - them])));

/**
 * FIT[习惯][我的答案][TA 的答案]：我对 TA 这一点有多满意。
 * 不对称：爱干净的人和邋遢的人住很难受，反过来只是被念叨几句。
 */
export const FIT: Record<Habit, number[][]> = {
  // TA 睡得比我晚会吵到我；睡得比我早，是我得轻一点
  sleep: by(5, [1, 0.85, 0.5, 0.2, 0], [1, 0.95, 0.8, 0.6, 0.45]),
  // TA 起得比我早会吵醒我；起得比我晚，是我早上得轻一点
  wake: by(5, [1, 0.95, 0.85, 0.7, 0.6], [1, 0.9, 0.65, 0.4, 0.2]),
  clean: by(4, [1, 0.75, 0.35, 0], [1, 0.95, 0.85, 0.7]),
  // 做饭多的占厨房、有味道，但各做各的也能住
  cook: by(4, [1, 0.95, 0.9, 0.8], [1, 0.95, 0.85, 0.7]),
  guests: by(4, [1, 0.75, 0.35, 0], [1, 0.95, 0.8, 0.6]),
  // 喜欢安静 / 戴耳机 / 小声外放 / 经常放：戴耳机的谁也吵不到
  music: [
    [1, 1, 0.5, 0],
    [1, 1, 0.75, 0.3],
    [0.8, 0.95, 1, 0.75],
    [0.5, 0.8, 0.95, 1],
  ],
  // 我养 / 喜欢 / 别进我房间 / 不行：只有一方真养，才会碰上
  pets: [
    [0.9, 1, 0.6, 0.2],
    [1, 1, 1, 0.9],
    [0.7, 1, 1, 1],
    [0, 0.9, 1, 1],
  ],
  // TA 比我随便，会动我的东西；比我分得清，只是客气一点
  share: by(4, [1, 0.95, 0.75, 0.5], [1, 0.8, 0.5, 0.2]),
  // 我抽 / 不介意 / 别在屋里抽 / 不和抽烟的人住
  smoke: [
    [1, 1, 0.7, 0.2],
    [0.95, 1, 1, 1],
    [0.45, 1, 1, 1],
    [0, 1, 1, 1],
  ],
  // 常喝 / 偶尔喝 / 不喝但不介意 / 家里别有酒
  drink: [
    [1, 0.95, 0.9, 0.2],
    [0.85, 1, 1, 0.4],
    [0.8, 1, 1, 1],
    [0, 0.3, 1, 1],
  ],
  // 想热闹的碰上冷淡的会失落，想安静的碰上黏人的会累
  social: by(4, [1, 0.85, 0.55, 0.3], [1, 0.85, 0.5, 0.2]),
  // 要学习的怕吵，不学习的只是得轻一点
  study: by(4, [1, 0.9, 0.7, 0.45], [1, 0.95, 0.85, 0.7]),
};

/**
 * 差到什么地步算碰到底线。多数事是 0.2 以下；
 * 做饭、学习差到头也还有五六成，那就差到头才算，不然标了底线也永远碰不到。
 */
export const clashAt = (h: Habit) => Math.max(0.2, Math.min(...FIT[h].flat()));

/** 每件事有几个选项 */
export const optionCount = (h: Habit) => FIT[h].length;

/**
 * 两个人都一样在意时，哪几件更伤和气。顺序照学生调查：打扫、作息、吵总在最前面，
 * 想不想做朋友很少有人列成矛盾。差多少倍是按常识定的，调查里没有这个数。出处见 README「怎么算」。
 */
const HEFT: Partial<Record<Habit, number>> = { clean: 1.2, sleep: 1.2, music: 1.2, social: 0.8 };
export const heft = (h: Habit) => HEFT[h] ?? 1;

/** 随便 / 在意 / 底线 */
export const WEIGHTS = [0.25, 1, 1.8] as const;
export const BOTTOM_LINE = 2;

/** 这几句话本身就把话说死了：「不和抽烟的人住」。选了就是底线，不用再标一次 */
export const FINAL: Partial<Record<Habit, number>> = { pets: 3, smoke: 3, drink: 3 };
export const isFinal = (h: Habit, answer: number) => FINAL[h] === answer;

interface Asked {
  answers: number[];
  weights: number[];
}
/** 这个人对第 i 件事到底有多在意 */
export const weightOf = (p: Asked, i: number) => (isFinal(HABITS[i], p.answers[i]) ? BOTTOM_LINE : p.weights[i]);
/** 一共几条底线 */
export const lineCount = (p: Asked) => HABITS.filter((_, i) => weightOf(p, i) === BOTTOM_LINE).length;
