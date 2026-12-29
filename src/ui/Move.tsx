import { ArrowRight } from 'lucide-react';
import { encode } from '../engine/link';
import { unpack } from '../engine/moving';
import { isDone } from '../engine/profile';
import { useI18n } from '../i18n';
import { swap } from '../route';
import { moveIn, useStore } from '../store';
import { Nav, Room, Tags } from './bits';
import { Home } from './Home';

/** 打开了搬家链接：先看清是什么、会换掉什么，点了才搬。地址里有别人的联系方式，搬不搬都不留在后退记录里 */
export function Move({ code }: { code: string }) {
  const { t } = useI18n();
  const { me: here } = useStore();
  const found = unpack(code);
  if (!found) return <Home bad />;

  const { load, missing } = found;
  const { me, people } = load;
  const n = people.length;
  const clash = isDone(here) && encode(here) !== encode(me);
  return (
    <main className="page">
      <Nav />
      <div className="visit">
        <div className="floor floor-one">
          <Room look={me}>
            <Tags look={me} />
          </Room>
        </div>
        <div>
          <h1 className="ask-title" tabIndex={-1}>
            {t('move.q', { name: me.name })}
          </h1>
          {n > 0 && <p className="lead">{t(n === 1 ? 'move.with.1' : 'move.with', { n })}</p>}
          {missing > 0 && <p className="next">{t(missing === 1 ? 'move.short.1' : 'move.short', { n: missing })}</p>}
          {clash && <p className="next">{t(here.id === me.id ? 'move.same' : 'move.warn', { name: here.name })}</p>}
          <button
            className="start"
            onClick={() => {
              moveIn(load);
              swap('room');
            }}
          >
            <span className="go">
              <ArrowRight />
            </span>
            {t('move.go')}
          </button>
          <button className="text claim" onClick={() => swap(isDone(here) ? 'room' : '')}>
            {t('move.no')}
          </button>
        </div>
      </div>
    </main>
  );
}
