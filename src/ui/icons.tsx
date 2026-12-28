/** 标志：一块黑色圆锁片，中间是钥匙孔。钥匙孔正好也是 Awise 里的那个 i */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 40 40" aria-hidden="true">
      <circle className="mark-disc" cx="20" cy="20" r="20" />
      <path className="mark-hole" d="M20 8.6a6.1 6.1 0 0 1 3.1 11.35L25.6 31H14.4l2.5-11.05A6.1 6.1 0 0 1 20 8.6z" />
    </svg>
  );
}

/** 字标：Aw●se，i 换成钥匙孔；尺寸跟随 font-size */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label="Awise">
      <span aria-hidden="true">Aw</span>
      <svg viewBox="0 0 24 74" aria-hidden="true">
        <path d="M12 0a12 12 0 0 1 6.2 22.3L23 74H1l4.8-51.7A12 12 0 0 1 12 0z" />
      </svg>
      <span aria-hidden="true">se</span>
    </span>
  );
}
