import { useSyncExternalStore } from 'react';

/** 地址全在 # 后面：GitHub Pages 不用配置，房间内容也不会发给服务器 */
export type Route =
  | { at: 'home' }
  | { at: 'set' | 'edit'; step: number }
  | { at: 'room' }
  | { at: 'people' }
  | { at: 'with'; id: string }
  | { at: 'house'; ids: string[] }
  | { at: 'open' | 'move'; code: string };

/** 布置的最后一步：0 名字，1–12 题，13 哪几件最要紧，14 实际的事 */
export const PICK = 13;
export const LAST = 14;

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  if (h.startsWith('r=')) return { at: 'open', code: h.slice(2) };
  if (h.startsWith('m=')) return { at: 'move', code: h.slice(2) };
  const [at, arg = ''] = h.split('/');
  if (at === 'set' || at === 'edit') return { at, step: Math.min(LAST, Math.max(0, parseInt(arg, 10) || 0)) };
  if (at === 'with' && arg) return { at, id: arg };
  if (at === 'house' && arg) return { at, ids: arg.split('+') };
  if (at === 'room' || at === 'people') return { at };
  return { at: 'home' };
}

/**
 * 点进新的一页从头看，前进、后退回到离开时的位置。
 * 每条历史记录写一个编号：换了地址却没有编号，就是新点进来的。
 */
const spots = new Map<number, number>();
let here = 0;
const mark = () => {
  const old: unknown = history.state;
  if (typeof old === 'number') here = old;
  else history.replaceState((here = Date.now() + Math.random()), '');
};
if (typeof history !== 'undefined' && typeof addEventListener === 'function') {
  history.scrollRestoration = 'manual';
  mark();
  // 比 React 先听到，这时页面还是旧的
  addEventListener('hashchange', () => {
    spots.set(here, scrollY);
    mark();
  });
}
/** 这一页该停在哪 */
export const spot = () => spots.get(here) ?? 0;

const read = () => (typeof location === 'undefined' ? '' : location.hash);
export const useRoute = () =>
  parseRoute(
    useSyncExternalStore(
      (f) => {
        addEventListener('hashchange', f);
        return () => removeEventListener('hashchange', f);
      },
      read,
      read,
    ),
  );

export const go = (path: string) => {
  location.hash = path ? `#/${path}` : '#/';
};
/** 不留在后退记录里 */
export const swap = (path: string) => location.replace(`${location.href.split('#')[0]}#/${path}`);
