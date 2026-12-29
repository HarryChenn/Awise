import { useEffect, useLayoutEffect, useRef } from 'react';
import { findMail } from './engine/link';
import { isDone } from './engine/profile';
import { I18nProvider, useI18n } from './i18n';
import { spot, swap, useRoute } from './route';
import { addPerson, get, setNext, useStore } from './store';
import { Home } from './ui/Home';
import { House } from './ui/House';
import { Move } from './ui/Move';
import { MyRoom } from './ui/MyRoom';
import { People } from './ui/People';
import { Setup } from './ui/Setup';
import { titleOf } from './ui/title';
import { With } from './ui/With';

export default function App() {
  return (
    <I18nProvider>
      <Pages />
    </I18nProvider>
  );
}

function Pages() {
  const route = useRoute();
  const { lang } = useI18n();
  const { me, people } = useStore();
  usePage(Object.values(route).join('/'));
  const title = titleOf(lang, route, me, people);
  useEffect(() => {
    document.title = title;
  }, [title]);
  switch (route.at) {
    case 'open':
      return <Open code={route.code} />;
    case 'move':
      return <Move code={route.code} />;
    case 'set':
      return <Setup step={route.step} edit={false} />;
    case 'edit':
      return <Setup step={route.step} edit />;
    case 'room':
      return isDone(me) ? <MyRoom /> : <Home />;
    case 'people':
      return <People />;
    case 'with':
      return <With key={route.id} id={route.id} />;
    case 'house':
      return <House ids={route.ids} />;
    default:
      return <Home />;
  }
}

/** 换了一页：滚到该在的位置，读屏从标题读起。名字框自己抢了焦点就让给它 */
function usePage(key: string) {
  const last = useRef(key);
  useLayoutEffect(() => {
    if (last.current === key) return;
    last.current = key;
    scrollTo(0, spot());
    if (!document.activeElement?.matches('input')) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [key]);
}

/** 打开了一条房间链接：记下来，换成短地址，免得后退又回到这里 */
function Open({ code }: { code: string }) {
  const { room: p, offer } = findMail(code)[0] ?? {};
  useEffect(() => {
    if (!p) return;
    const { me } = get();
    if (p.id === me.id) return swap(isDone(me) ? 'room' : 'set/0');
    addPerson(p, offer);
    if (!isDone(me)) setNext(p.id);
    swap(`with/${p.id}`);
    // 只看地址，p 每次重新解出来都一样
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return p ? null : <Home bad />;
}
