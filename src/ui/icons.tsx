import { DOOR, LETTERS, MARK, ROOM, S, STROKE, WORD_W } from './logo';

/** 标志：一扇门、一间房，共一个屋顶 */
export function Mark() {
  return (
    <svg className="mark" viewBox={`0 0 ${MARK.w} ${MARK.h}`} fillRule="evenodd" aria-hidden="true">
      <path className="mark-door" d={DOOR} />
      <path className="mark-room" d={ROOM} />
    </svg>
  );
}

/** 字标 AWISE；尺寸跟随 font-size */
export function Logo() {
  return (
    <svg className="logo" viewBox={`0 0 ${WORD_W} 100`} role="img" aria-label="Awise">
      <path d={LETTERS.join('')} />
      <path className="logo-s" d={S} strokeWidth={STROKE} />
    </svg>
  );
}
