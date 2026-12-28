import { useSyncExternalStore } from 'react';

/** 地址全在 # 后面：GitHub Pages 不用配置，房间内容也不会发给服务器 */
export type Route =
  | { at: 'home' }
  | { at: 'set' | 'edit'; step: number }
  | { at: 'room' }
  | { at: 'people' }
  | { at: 'with'; id: string }
  | { at: 'open'; code: string };

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  if (h.startsWith('r=')) return { at: 'open', code: h.slice(2) };
  const [at, arg = ''] = h.split('/');
  if (at === 'set' || at === 'edit') return { at, step: Math.min(13, Math.max(0, parseInt(arg, 10) || 0)) };
  if (at === 'with' && arg) return { at, id: arg };
  if (at === 'room' || at === 'people') return { at };
  return { at: 'home' };
}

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
