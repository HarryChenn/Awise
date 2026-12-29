import { Habit, HABITS } from './habits';

/** 两个人谈好的约定：哪件事挑了哪几条（文案里的 deal.习惯.第几个） */
export type Deal = Partial<Record<Habit, number[]>>;
/** 每件事有几条可以挑 */
export const DEALS = 3;

/** 跟着链接寄过去的约定：写给谁、挑了哪几条。编号对不上就不是写给这个人的，不给看 */
export interface Offer {
  to: string;
  deal: Deal;
}

/** 存着的、寄来的都查一遍：越界的扔掉，空的不留 */
export function tidyDeal(raw: unknown): Deal {
  const out: Deal = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const h of HABITS) {
    const list = (raw as Record<string, unknown>)[h];
    if (!Array.isArray(list)) continue;
    const good = Array.from({ length: DEALS }, (_, k) => k).filter((k) => list.includes(k));
    if (good.length) out[h] = good;
  }
  return out;
}
export const isEmpty = (d: Deal) => Object.keys(d).length === 0;

/** 对方编号，后面十二件事一位一件：第 k 条挑了就加 2 的 k 次方 */
export const writeOffer = ({ to, deal }: Offer) => to + HABITS.map((h) => (deal[h] ?? []).reduce((n, k) => n + 2 ** k, 0)).join('');
export const readOffer = (to: string, marks: string): Offer => ({
  to,
  deal: tidyDeal(Object.fromEntries(HABITS.map((h, i) => [h, Array.from({ length: DEALS }, (_, k) => k).filter((k) => Number(marks[i]) & (2 ** k))]))),
});

/** 两份约定合在一起 */
export const both = (a: Deal, b: Deal): Deal => tidyDeal(Object.fromEntries(HABITS.map((h) => [h, [...(a[h] ?? []), ...(b[h] ?? [])]])));
