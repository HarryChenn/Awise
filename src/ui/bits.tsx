import { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { BedDouble, LayoutGrid } from 'lucide-react';
import type { Offer } from '../engine/deal';
import { decode, encode, linkOf } from '../engine/link';
import { Habit, HABITS } from '../engine/habits';
import { isDone, Profile } from '../engine/profile';
import { isSample, samples } from '../engine/samples';
import { LangSwitch, useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { Flat } from '../room/Flat';
import { ASPECT, pinOf, project, spotOf, ZOOM } from '../room/frame';
import { can3D, hasKit } from '../room/load';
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

/**
 * 照片还没好时垫着的平面版。先虚着，照片一到就清楚了，看着是一张图慢慢对上焦，不是从卡通变成真的。
 * 等了六秒，3D 部分还没下来，或者这个浏览器画不了：就用它，画清楚。已经下来了、只是机器慢，就接着等，免得清楚了一下又换掉。
 */
export function Wait({ look, style }: { look: Look; style?: CSSProperties }) {
  const [soft, setSoft] = useState(can3D);
  useEffect(() => {
    let timer = setTimeout(() => {
      if (hasKit()) timer = setTimeout(() => setSoft(false), 14000);
      else setSoft(false);
    }, 6000);
    return () => clearTimeout(timer);
  }, []);
  return <Flat look={look} style={style} soft={soft} />;
}

/** 一间房的照片。没画好、画不出来、图没下下来，都有平面版垫着 */
export function Room({ look, children }: { look: Look; children?: ReactNode }) {
  const url = useCover(look);
  const [bad, setBad] = useState('');
  return (
    <div className="room" style={{ '--wall': PAINTS[look.paint].wall } as CSSProperties}>
      {(!isSample(look.id) || bad === url) && <Wait look={look} />}
      {url && bad !== url && <img src={url} alt="" draggable={false} onError={() => setBad(url)} />}
      {children}
    </div>
  );
}

/**
 * 点（或者指着）房间里的一样东西，写出它说的是哪件事、怎么答的。东西挨得近，所以认离手指最近的那样，不各做一个按钮。
 * 页面下面有同样内容的单子，所以键盘和读屏不进来。pinned 是已经标了号码的，不再加圆点。
 */
export function Tags({ look, pinned = [] }: { look: Look; pinned?: Habit[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(-1);
  const spots = HABITS.map((h, i) => project((pinned.includes(h) ? pinOf : spotOf)(h, look.answers[i])));
  const near = (e: { clientX: number; clientY: number; currentTarget: Element }) => {
    const box = e.currentTarget.getBoundingClientRect();
    const far = spots.map(({ left, top }) => Math.hypot(((e.clientX - box.left) / box.width) * 100 - left, (((e.clientY - box.top) / box.height) * 100 - top) / ASPECT));
    const best = far.indexOf(Math.min(...far));
    return far[best] < 12 ? best : -1;
  };
  const at = spots[open];
  return (
    <div
      className="tags"
      aria-hidden="true"
      onPointerMove={(e) => e.pointerType === 'mouse' && setOpen(near(e))}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(-1)}
      onClick={(e) => {
        const i = near(e);
        setOpen((o) => (o === i && !matchMedia('(hover: hover)').matches ? -1 : i));
      }}
    >
      {spots.map(({ left, top }, i) => !pinned.includes(HABITS[i]) && <i key={i} data-on={i === open} style={{ left: `${left}%`, top: `${top}%` }} />)}
      {at && (
        <p data-up={at.top > 30} style={{ left: `${at.left}%`, top: `${at.top}%`, '--in': `${-at.left}%` } as CSSProperties}>
          {t(`h.${HABITS[open]}`)} <b>{t(`q.${HABITS[open]}.${look.answers[open]}` as Key)}</b>
        </p>
      )}
    </div>
  );
}

/** 房间里的一样东西，凑近了看 */
export function Peek({ look, habit, answer }: { look: Look; habit: Habit; answer: number }) {
  const url = useCover(look);
  const z = ZOOM[habit];
  const { left, top } = project(spotOf(habit, answer));
  // 尽量放在正中，但不露出房间外面
  const off = (at: number) => `${Math.min(0, Math.max(100 - 100 * z, 50 - at * z))}%`;
  const [bad, setBad] = useState('');
  const style = { width: `${z * 100}%`, left: off(left), top: off(top) };
  return (
    <span className="peek" style={{ '--wall': PAINTS[look.paint].wall } as CSSProperties}>
      {(!isSample(look.id) || bad === url) && <Wait look={look} style={style} />}
      {url && bad !== url && <img src={url} alt="" draggable={false} style={style} onError={() => setBad(url)} />}
    </span>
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

/** 几选一的胶囊。bare 是旁边已经写着名字，这里只留给读屏 */
export function Seg<V extends string | number | null>({ label, bare, value, options, onChange }: { label: string; bare?: boolean; value: V; options: [V, ReactNode][]; onChange: (v: V) => void }) {
  const buttons = (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button type="button" key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
  if (bare) return buttons;
  return (
    <div className="count">
      <span aria-hidden="true">{label}</span>
      {buttons}
    </div>
  );
}

const SENT = 'awise-sent';

const plain = (s: string) => s.replaceAll('\u00a0', ' ');

/** 手机上弹系统的分享菜单，电脑上复制。shown 是要复制的字，card 是给分享菜单的 */
export function useSend(shown: string, card: ShareData, after: () => void = () => {}) {
  // 页面上为了不断行用的空格，发到聊天里换回普通的
  const text = plain(shown);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const sheet = typeof navigator !== 'undefined' && 'share' in navigator && matchMedia('(pointer: coarse)').matches;

  const send = async () => {
    if (sheet) {
      try {
        await navigator.share(card);
        return after();
      } catch (e) {
        // 自己关掉菜单不算失败；别的原因就改成复制
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      after();
      setState('copied');
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState('idle'), 2400);
    } catch {
      setState('failed');
    }
  };
  return { send, sheet, copied: state === 'copied', failed: state === 'failed' };
}

/**
 * 发自己的房间。offer 是写给这个人的约定，接在链接后面；words 把链接写进一段话里，发的就是整段。
 */
export function useShare(me: Profile, { offer, words }: { offer?: Offer; words?: (url: string) => string } = {}) {
  const { t } = useI18n();
  // 上次发出去的是什么样：房间改过以后，对方手里的链接还是旧的，要提醒再发一次
  const [sent, setSent] = useState(() => {
    // 第 1 版格式的链接换成现在的写法再比，不然没改过也说改了
    const old = decode(load(SENT) ?? '');
    return old && encode(old);
  });
  const code = encode(me);
  const url = linkOf(me, location.href, offer);
  const text = words ? words(url) : url;
  const sender = useSend(text, words ? { text: plain(text) } : { title: t('room.title', { name: me.name }), url }, () => {
    if (!text.includes(url)) return;
    save(SENT, code);
    setSent(code);
  });
  return { ...sender, url, stale: sent !== null && sent !== code };
}

/** 没复制上：把链接摆出来自己复制 */
export function ByHand({ url }: { url: string }) {
  const { t } = useI18n();
  return (
    <div className="by-hand">
      <p className="note bad" role="status">
        {t('room.copyFail')}
      </p>
      <label className="field">
        <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label={t('home.paste')} />
      </label>
    </div>
  );
}
