import { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { BedDouble, LayoutGrid } from 'lucide-react';
import { linkOf } from '../engine/link';
import { isDone, Profile } from '../engine/profile';
import { samples } from '../engine/samples';
import { LangSwitch, useI18n } from '../i18n';
import { PAINTS } from '../room/paints';
import { useCover } from '../room/snap';
import type { Look } from '../room/stage';
import { useStore } from '../store';
import { Mark } from './icons';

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

/** at 是现在在哪页，对应的图标涂黑 */
export function Nav({ at, name = false }: { at?: 'room' | 'people'; name?: boolean }) {
  const { t } = useI18n();
  const { me } = useStore();
  return (
    <nav className="nav">
      <a className="home" href="#/" aria-label={t('nav.home')} title={t('nav.home')}>
        <Mark />
        {name && <strong>Awise</strong>}
      </a>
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
      <Nav at={at} />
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

/** 换了一页就从头看，读屏也从标题读起 */
export function usePage(key: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo(0, 0);
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [key]);
}

export const myLink = (me: Profile) => linkOf(me, location.href);

/** 手机上弹系统的分享菜单，电脑上复制链接 */
export function useShare(me: Profile) {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const sheet = typeof navigator !== 'undefined' && 'share' in navigator && matchMedia('(pointer: coarse)').matches;

  const send = async () => {
    const url = myLink(me);
    if (sheet) {
      try {
        await navigator.share({ title: t('room.title', { name: me.name }), url });
        return;
      } catch (e) {
        // 自己关掉菜单不算失败；别的原因就改成复制
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState('idle'), 2400);
    } catch {
      setState('failed');
    }
  };
  return { send, sheet, copied: state === 'copied', failed: state === 'failed' };
}
