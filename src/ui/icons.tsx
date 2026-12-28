import { FLIP, HALF, LETTERS, MARK, S, STROKE, WORD_W } from './logo';

/** 标志：两半房子合成一个屋顶，中间是门 */
export function Mark() {
  return (
    <svg className="mark" viewBox={`0 0 ${MARK.w} ${MARK.h}`} aria-hidden="true">
      <path className="mark-blue" d={HALF} />
      <path className="mark-ink" d={HALF} transform={FLIP} />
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
