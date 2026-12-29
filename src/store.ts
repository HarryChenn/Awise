import { useSyncExternalStore } from 'react';
import { both, Deal, isEmpty, Offer, tidyDeal } from './engine/deal';
import { Habit, HABITS, optionCount } from './engine/habits';
import { decode, encode } from './engine/link';
import type { Load } from './engine/moving';
import { blank, isDone, Profile } from './engine/profile';
import { isSample } from './engine/samples';
import { load, save } from './storage';

/**
 * 全部数据都在这台设备上：自己的房间、收到的房间、打开链接后还没比的那一位。
 * 没有服务器，也就没有账号；换设备用搬家链接（engine/moving.ts）。me 可能还没布置完。
 */
interface State extends Load {
  /** 打开了别人的链接、自己还没布置：布置完直接去比 */
  next: string | null;
}

const ME = 'awise-me';
const PEOPLE = 'awise-people';
const NEXT = 'awise-next';
const RULES = 'awise-deals';
const OFFERS = 'awise-offers';
const ID = /^[0-9a-z]{5}$/;

function parse(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** 布置到一半也要记得，所以自己的房间存成 JSON；读回来补齐缺的、扔掉越界的 */
function readMe(): Profile {
  const base = blank();
  const raw = parse(load(ME)) as Partial<Profile> | null;
  if (!raw || typeof raw.id !== 'string' || !ID.test(raw.id)) return base;
  const list = (v: unknown, i: number, max: number, no: number) => {
    const n = Array.isArray(v) ? v[i] : no;
    return Number.isInteger(n) && n >= 0 && n < max ? (n as number) : no;
  };
  const me: Profile = {
    ...base,
    ...raw,
    answers: HABITS.map((h, i) => list(raw.answers, i, optionCount(h), -1)),
    weights: HABITS.map((_, i) => list(raw.weights, i, 3, 1)),
  };
  // 布置好的再过一遍链接的检查，坏了就从头来
  return isDone(me) ? (decode(encode(me)) ?? base) : me;
}

function readPeople(): Profile[] {
  const raw = parse(load(PEOPLE));
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((c) => (typeof c === 'string' ? (decode(c) ?? []) : []));
}

/** 按人存的表：编号不像样的、check 说没有的都不要 */
function readTable<V>(key: string, check: (v: unknown) => V | null): Record<string, V> {
  const raw = parse(load(key));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).flatMap(([id, v]) => {
      const good = ID.test(id) ? check(v) : null;
      return good ? [[id, good]] : [];
    }),
  );
}
const someDeal = (v: unknown) => {
  const deal = tidyDeal(v);
  return isEmpty(deal) ? null : deal;
};
const someOffer = (v: unknown): Offer | null => {
  const { to, deal } = (v ?? {}) as Partial<Offer>;
  const good = someDeal(deal);
  return good && typeof to === 'string' && ID.test(to) ? { to, deal: good } : null;
};

const read = (): State => ({
  me: readMe(),
  people: readPeople(),
  next: load(NEXT),
  deals: readTable(RULES, someDeal),
  offers: readTable(OFFERS, someOffer),
});
let state = read();
const subs = new Set<() => void>();

// 从聊天软件点开链接常常会多开一个标签页。另一页存了东西就重新读，不然这一页再存会把它盖掉
if (typeof addEventListener === 'function')
  addEventListener('storage', (e) => {
    if (e.key !== null && ![ME, PEOPLE, NEXT, RULES, OFFERS].includes(e.key)) return;
    state = read();
    subs.forEach((f) => f());
  });

function set(next: Partial<State>) {
  state = { ...state, ...next };
  save(ME, JSON.stringify(state.me));
  save(PEOPLE, state.people.length ? JSON.stringify(state.people.map(encode)) : null);
  save(NEXT, state.next);
  for (const [key, table] of [[RULES, state.deals], [OFFERS, state.offers]] as const) save(key, Object.keys(table).length ? JSON.stringify(table) : null);
  subs.forEach((f) => f());
}

export const get = () => state;
export const useStore = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    get,
    get,
  );

export const editMe = (edit: Partial<Profile>) => set({ me: { ...state.me, ...edit } });
export const setNext = (next: string | null) => set({ next });
const without = <V>(table: Record<string, V>, id: string): Record<string, V> => Object.fromEntries(Object.entries(table).filter(([k]) => k !== id));
/**
 * 同一个人重发了新链接，就换成新的。示例的编号不收，免得有人冒充。
 * 链接里带着约定就一起换；没带的是发给大家的那种，之前寄来的还算数。
 */
export const addPerson = (p: Profile, offer?: Offer) => {
  if (isSample(p.id)) return;
  const rest = without(state.offers, p.id);
  const offers = !offer ? state.offers : isEmpty(offer.deal) ? rest : { ...rest, [p.id]: offer };
  set({ people: [p, ...state.people.filter((x) => x.id !== p.id)], offers });
};
export const removePerson = (id: string) =>
  set({
    people: state.people.filter((p) => p.id !== id),
    next: state.next === id ? null : state.next,
    deals: without(state.deals, id),
    offers: without(state.offers, id),
  });
/** 挑上或者去掉一条约定 */
export const agree = (id: string, habit: Habit, k: number) => {
  const { [habit]: old = [], ...rest } = state.deals[id] ?? {};
  const list = old.includes(k) ? old.filter((x) => x !== k) : [...old, k].sort();
  const deal: Deal = list.length ? { ...rest, [habit]: list } : rest;
  const others = without(state.deals, id);
  set({ deals: isEmpty(deal) ? others : { ...others, [id]: deal } });
};
/** 对方挑的这几件事，全都同意。自己另外挑的留着 */
export const agreeAll = (id: string, deal: Deal) => set({ deals: { ...state.deals, [id]: both(state.deals[id] ?? {}, deal) } });
/** 换设备：把自己的链接在新设备上打开，认领回来 */
export const claim = (p: Profile) => set({ me: p, people: state.people.filter((x) => x.id !== p.id), next: null });
/** 从搬家链接里全搬过来：同一个人以链接里的为准，这台设备上别的人留着 */
export const moveIn = ({ me, people, deals, offers }: Load) =>
  set({
    me,
    people: [...people, ...state.people.filter((x) => x.id !== me.id && !people.some((p) => p.id === x.id))],
    deals: { ...state.deals, ...deals },
    offers: { ...state.offers, ...offers },
    next: null,
  });
