import { DOOR, FRAME, KNOB, LETTERS, MARK, S, WORD_W } from './logo';

/** 标志：开着门的一间房 */
export function Mark() {
  return (
    <svg className="mark" viewBox={`0 0 ${MARK.w} ${MARK.h}`} strokeWidth={MARK.round} strokeLinejoin="round" fillRule="evenodd" aria-hidden="true">
      <path className="mark-door" d={DOOR} />
      <path className="mark-frame" d={FRAME} />
    </svg>
  );
}

/** 字标 AWISE；尺寸跟随 font-size */
export function Logo() {
  return (
    <svg className="logo" viewBox={`0 0 ${WORD_W} 100`} role="img" aria-label="Awise">
      <path d={LETTERS.join('')} />
      <path className="logo-s" d={S} />
      <circle className="logo-knob" cx={KNOB.x} cy={KNOB.y} r={KNOB.r} />
    </svg>
  );
}
