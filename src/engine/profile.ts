import { HABITS } from './habits';

/** 墙漆颜色的个数，颜色本身在 room/paints.ts */
export const PAINT_COUNT = 8;
export const CURRENCIES = ['$', '¥', '€', '£'] as const;
export const NAME_MAX = 12;
export const TEXT_MAX = 40;

/** 一个人的房间：十二个答案，加上几件实际的事。没填的是 null 或空串 */
export interface Profile {
  /** 第一次布置时随机取，重发链接时认得出是同一个人 */
  id: string;
  name: string;
  paint: number;
  /** 和 HABITS 一一对应，-1 是还没答 */
  answers: number[];
  /** 0 随便，1 在意，2 底线 */
  weights: number[];
  /** 每人每月最多付多少 */
  budget: number | null;
  currency: number;
  /** 最早哪天搬：2020-01-01 起的天数 */
  movein: number | null;
  /** 想找几个室友，4 是四个以上 */
  mates: number | null;
  /** 1 要自己一间，2 合住一间，3 都行，0 没说 */
  room: number;
  /** 1 女 2 男 3 其他，0 没说 */
  gender: number;
  /** 只和同性别的人住 */
  sameGender: boolean;
  /** 1–4 大一到大四，5 研究生，6 工作了，0 没说 */
  year: number;
  area: string;
  contact: string;
}

/** 第一位只用字母：用了 1 的话，链接丢了开头的版本号，剩下的会被当成第 1 版，答案错开一位 */
export const newId = () =>
  Array.from({ length: 5 }, (_, i) => (i ? Math.floor(Math.random() * 36) : 10 + Math.floor(Math.random() * 26)).toString(36)).join('');

export const blank = (): Profile => ({
  id: newId(),
  name: '',
  paint: 0,
  answers: HABITS.map(() => -1),
  weights: HABITS.map(() => 1),
  budget: null,
  currency: 0,
  movein: null,
  mates: null,
  room: 0,
  gender: 0,
  sameGender: false,
  year: 0,
  area: '',
  contact: '',
});

/** 十二题都答了、也有名字，才算布置好 */
export const isDone = (p: Profile) => p.name.trim() !== '' && p.answers.every((a) => a >= 0);

const EPOCH = Date.UTC(2020, 0, 1);
const DAY = 86400000;

/** 'YYYY-MM-DD' ↔ 天数，按 UTC 算，换时区不会差一天 */
export function dateToDays(iso: string): number | null {
  const ms = Date.parse(`${iso}T00:00:00Z`);
  const days = Math.round((ms - EPOCH) / DAY);
  return Number.isFinite(days) && days >= 0 && days < 36500 ? days : null;
}
export const daysToDate = (days: number) => new Date(EPOCH + days * DAY).toISOString().slice(0, 10);

/** 门牌号：由 id 算出来，同一个人永远是同一间 */
export function doorNumber(id: string): string {
  // 预先画的空房间谁都能用，门牌空着
  if (id.startsWith('-')) return '';
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${(h % 9) + 1}${'ABCDEF'[(h >>> 4) % 6]}`;
}

/** 地毯、床搭、墙上的照片有四种，也由 id 定。不是答案，只是免得家家一样 */
export const kindOf = (id: string) => [...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 4;
