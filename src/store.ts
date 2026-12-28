import { useSyncExternalStore } from 'react';
import { Habit, HABITS, optionCount } from './engine/habits';
import { decode, encode } from './engine/link';
import { blank, isDone, Profile } from './engine/profile';
import { isSample } from './engine/samples';
import { load, save } from './storage';

/**
 * 全部数据都在这台设备上：自己的房间、收到的房间、打开链接后还没比的那一位。
 * 没有服务器，也就没有账号；换设备用自己的链接搬过去。
 */
interface State {
  /** 正在布置或已经布置好的自己 */
  me: Profile;
  people: Profile[];
  /** 打开了别人的链接、自己还没布置：布置完直接去比 */
  next: string | null;
  /** 和每个人谈好的约定：哪件事挑了哪几条（文案里的 deal.习惯.第几个） */
  deals: Record<string, Deal>;
}
export type Deal = Partial<Record<Habit, number[]>>;
export const DEALS = 3;

const ME = 'awise-me';
const PEOPLE = 'awise-people';
const NEXT = 'awise-next';
const RULES = 'awise-deals';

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
  if (!raw || typeof raw.id !== 'string' || !/^[0-9a-z]{5}$/.test(raw.id)) return base;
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

function readDeals(): State['deals'] {
  const raw = parse(load(RULES));
  const out: State['deals'] = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, deal] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[0-9a-z]{5}$/.test(id) || !deal || typeof deal !== 'object') continue;
    const mine: Deal = {};
    for (const h of HABITS) {
      const list = (deal as Record<string, unknown>)[h];
      if (!Array.isArray(list)) continue;
      const good = Array.from({ length: DEALS }, (_, k) => k).filter((k) => list.includes(k));
      if (good.length) mine[h] = good;
    }
    if (Object.keys(mine).length) out[id] = mine;
  }
  return out;
}

const read = (): State => ({ me: readMe(), people: readPeople(), next: load(NEXT), deals: readDeals() });
let state = read();
const subs = new Set<() => void>();

// 从聊天软件点开链接常常会多开一个标签页。另一页存了东西就重新读，不然这一页再存会把它盖掉
if (typeof addEventListener === 'function')
  addEventListener('storage', (e) => {
    if (e.key !== null && ![ME, PEOPLE, NEXT, RULES].includes(e.key)) return;
    state = read();
    subs.forEach((f) => f());
  });

function set(next: Partial<State>) {
  state = { ...state, ...next };
  save(ME, JSON.stringify(state.me));
  save(PEOPLE, state.people.length ? JSON.stringify(state.people.map(encode)) : null);
  save(NEXT, state.next);
  save(RULES, Object.keys(state.deals).length ? JSON.stringify(state.deals) : null);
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
/** 同一个人重发了新链接，就换成新的。示例的编号不收，免得有人冒充 */
export const addPerson = (p: Profile) => {
  if (!isSample(p.id)) set({ people: [p, ...state.people.filter((x) => x.id !== p.id)] });
};
export const removePerson = (id: string) => {
  const { [id]: _, ...deals } = state.deals;
  set({ people: state.people.filter((p) => p.id !== id), next: state.next === id ? null : state.next, deals });
};
/** 挑上或者去掉一条约定 */
export const agree = (id: string, habit: Habit, k: number) => {
  const { [habit]: old = [], ...rest } = state.deals[id] ?? {};
  const list = old.includes(k) ? old.filter((x) => x !== k) : [...old, k].sort();
  const deal: Deal = list.length ? { ...rest, [habit]: list } : rest;
  const { [id]: _, ...others } = state.deals;
  set({ deals: Object.keys(deal).length ? { ...others, [id]: deal } : others });
};
/** 换设备：把自己的链接在新设备上打开，认领回来 */
export const claim = (p: Profile) => set({ me: p, people: state.people.filter((x) => x.id !== p.id), next: null });
