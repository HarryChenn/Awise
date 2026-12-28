import { useEffect } from 'react';
import { decode, findRoom } from './engine/link';
import { isDone } from './engine/profile';
import { I18nProvider } from './i18n';
import { swap, useRoute } from './route';
import { addPerson, get, setNext, useStore } from './store';
import { Home } from './ui/Home';
import { MyRoom } from './ui/MyRoom';
import { People } from './ui/People';
import { Setup } from './ui/Setup';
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
  const { me } = useStore();
  switch (route.at) {
    case 'open':
      return <Open code={route.code} />;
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
    default:
      return <Home />;
  }
}

/** 打开了一条房间链接：记下来，换成短地址，免得后退又回到这里 */
function Open({ code }: { code: string }) {
  const p = decode(code) ?? findRoom(code);
  useEffect(() => {
    if (!p) return;
    const { me } = get();
    if (p.id === me.id) return swap(isDone(me) ? 'room' : 'set/0');
    addPerson(p);
    if (!isDone(me)) setNext(p.id);
    swap(`with/${p.id}`);
    // 只看地址，p 每次重新解出来都一样
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return p ? null : <Home bad />;
}
