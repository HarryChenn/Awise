import { CSSProperties, ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { doorNumber } from '../engine/profile';
import { PLATE, project } from '../room/frame';
import { isReady, listen, seat, warm, wear } from '../room/own';
import { PAINTS } from '../room/paints';
import { photo } from '../room/snap';
import type { Look } from '../room/stage';
import { Wait } from './bits';

/** 会动的那间房：答一题，添一样东西。3D 没画好之前是一张画好的照片；没有照片，或者画不了 3D，是平面的那张 */
export function LiveRoom({ look, children }: { look: Look; children?: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const last = useRef(look);
  last.current = look;
  const ready = useSyncExternalStore(listen, isReady, () => false);
  const [bad, setBad] = useState('');

  useLayoutEffect(() => seat(box.current!, last.current), []);

  const key = `${look.id}/${look.paint}/${look.answers.join()}/${look.weights.join()}`;
  useEffect(() => wear(last.current, !matchMedia('(prefers-reduced-motion: reduce)').matches), [key]);

  const url = photo(look);
  const { left, top } = project(PLATE);
  // 字高 0.11 米，换成房间宽度的百分之几
  const tall = project([PLATE[0] + 0.11, PLATE[1], PLATE[2]]).left - left;
  return (
    <div className="room live" data-ready={ready} style={{ '--wall': PAINTS[look.paint].wall } as CSSProperties}>
      <Wait look={look} />
      {url && bad !== url && (
        <>
          <img src={url} alt="" draggable={false} decoding="sync" onError={() => setBad(url)} />
          {/* 空房间的照片大家共用，门牌是各人的 */}
          {look.answers.every((a) => a < 0) && (
            <b className="plate" aria-hidden="true" style={{ left: `${left}%`, top: `${top}%`, fontSize: `${tall}cqw` }}>
              {doorNumber(look.id)}
            </b>
          )}
        </>
      )}
      <span className="screen" ref={box} />
      {children}
    </div>
  );
}

/** 这一页的下一步多半是去布置：等这一页自己的图都到了，就在后面把房间画好 */
export function useWarm(look: Look, go = true) {
  const last = useRef(look);
  last.current = look;
  useEffect(() => {
    if (!go) return;
    let leave: (() => void) | undefined;
    let timer = 0;
    const soon = () => {
      timer = window.setTimeout(() => {
        leave = warm(last.current, innerWidth > 820 ? (document.querySelector('.tower')?.clientWidth ?? innerWidth / 2) : innerWidth);
      }, 250);
    };
    if (document.readyState === 'complete') soon();
    else addEventListener('load', soon, { once: true });
    return () => {
      removeEventListener('load', soon);
      clearTimeout(timer);
      leave?.();
    };
  }, [go]);
}
