import { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { BedDouble, LayoutGrid } from 'lucide-react';
import { encode, linkOf } from '../engine/link';
import { isDone, Profile } from '../engine/profile';
import { samples } from '../engine/samples';
import { LangSwitch, useI18n } from '../i18n';
import { PAINTS } from '../room/paints';
import { useCover } from '../room/snap';
import type { Look } from '../room/stage';
import { load, save } from '../storage';
import { useStore } from '../store';
import { Logo, Mark } from './icons';

/** 只有图标的圆按钮：含义写在 aria-label 和悬停提示里 */
export function IconBtn({ label, className = '', children, ...rest }: { label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`ic ${className}`.trim()} aria-label={label} title={label} {...rest}>
      {children}
    </button>
  );
}

function IconLink({ label, children, ...rest }: { label: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className="ic" aria-label={label} title={label} {...rest}>
      {children}
    </a>
  );
}

/** at 是现在在哪页，对应的图标涂黑。首页的标志在标题里，角上不再放一个 */
export function Nav({ at, home = true }: { at?: 'room' | 'people'; home?: boolean }) {
  const { t } = useI18n();
  const { me } = useStore();
  return (
    <nav className="nav">
      {home && (
        <a className="home" href="#/" aria-label={t('nav.home')} title={t('nav.home')}>
          <Mark />
          <Logo />
        </a>
      )}
      <div>
        {isDone(me) && (
          <IconLink label={t('nav.room')} href="#/room" aria-current={at === 'room' ? 'page' : undefined}>
            <BedDouble />
          </IconLink>
        )}
        <IconLink label={t('nav.people')} href="#/people" aria-current={at === 'people' ? 'page' : undefined}>
          <LayoutGrid />
        </IconLink>
        <LangSwitch />
      </div>
    </nav>
  );
}

/** 一间房的照片。没画好之前先露出墙漆的颜色 */
export function Room({ look, children }: { look: Look; children?: ReactNode }) {
  const url = useCover(look);
  return (
    <div className="room" style={{ '--wall': PAINTS[look.paint].wall } as CSSProperties}>
      {url && <img src={url} alt="" draggable={false} />}
      {children}
    </div>
  );
}

/** 首页、布置、我的房间：左边一栋楼的剖面，右边白底写字。live 是正在布置的那一间，上下住着邻居 */
export function Front({ live, neighbor, at, children }: { live?: ReactNode; neighbor?: Profile; at?: 'room'; children: ReactNode }) {
  const { lang } = useI18n();
  const all = samples(lang);
  return (
    <main className={live ? 'front front-live' : 'front'}>
      <div className="street">
        <div className="tower">
          {live ? (
            <>
              <Room look={neighbor ?? all[2]} />
              {live}
              <Room look={all[3]} />
            </>
          ) : (
            [1, 0, 2, 7, 4, 6, 5, 3].map((i) => <Room key={i} look={all[i]} />)
          )}
        </div>
      </div>
      <Nav at={at} home={!!live} />
      <div className="about">{children}</div>
    </main>
  );
}

/** 一串用点隔开的短信息：换行只在两条之间换，不把一个词拆成两半 */
export const Dots = ({ words }: { words: string[] }) => (
  <p className="lead dots">
    {words.filter(Boolean).map((w) => (
      <Fragment key={w}>
        <span>{w}</span>{' '}
      </Fragment>
    ))}
  </p>
);

const SENT = 'awise-sent';
const myLink = (me: Profile) => linkOf(me, location.href);

/** 手机上弹系统的分享菜单，电脑上复制链接 */
export function useShare(me: Profile) {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  // 上次发出去的是什么样：房间改过以后，对方手里的链接还是旧的，要提醒再发一次
  const [sent, setSent] = useState(() => load(SENT));
  const code = encode(me);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const sheet = typeof navigator !== 'undefined' && 'share' in navigator && matchMedia('(pointer: coarse)').matches;

  const done = () => {
    save(SENT, code);
    setSent(code);
  };
  const send = async () => {
    const url = myLink(me);
    if (sheet) {
      try {
        await navigator.share({ title: t('room.title', { name: me.name }), url });
        return done();
      } catch (e) {
        // 自己关掉菜单不算失败；别的原因就改成复制
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      done();
      setState('copied');
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState('idle'), 2400);
    } catch {
      setState('failed');
    }
  };
  return { send, sheet, copied: state === 'copied', failed: state === 'failed', stale: sent !== null && sent !== code };
}

/** 没复制上：把链接摆出来自己复制 */
export function ByHand({ me }: { me: Profile }) {
  const { t } = useI18n();
  return (
    <div className="by-hand">
      <p className="note bad" role="status">
        {t('room.copyFail')}
      </p>
      <label className="field">
        <input readOnly value={myLink(me)} onFocus={(e) => e.target.select()} aria-label={t('home.paste')} />
      </label>
    </div>
  );
}
