import { createElement, CSSProperties, Fragment, ReactNode, useId } from 'react';
import { HABITS, lineCount } from '../engine/habits';
import { doorNumber } from '../engine/profile';
import { AJAR, ALARMS, BED, BOARD, CLEAR, COUNTER, CURTAINS, D, DESK, DESKTOP, DOOR, DOORWAY, EYE, H, HIGH, HOURS, LAMP, LOW, MID, NEST, NIGHT, PET_SIGN, project, SEATS, SMOKE_SIGN, TABLE, TUNES, W, WINDOW } from './frame';
import { COATS, inkOn, Paint, PAINTS, PLAIN as K, RED, SKY } from './paints';
import type { Look } from './stage';

/**
 * 同一间房的平面版：不要 3D，一张 SVG，摆位和颜色跟 furnish.ts 一样。
 * 浏览器画不了 3D 时它就是房间；3D 还没下完、没下下来的时候，它先顶着。
 *
 * 画面 460 × 340。pt 把房间里的一点落到画面上；at 在那一点上摆一样正对着我们的东西，
 * 里面用厘米，x 往右，y 往上（所以下面写的都是 -y）。
 */
type P3 = [number, number, number];
const BACK = -D / 2;
const pt = (x: number, y: number, z: number): [number, number] => {
  const { left, top } = project([x, y, z]);
  return [left * 4.6, top * 3.4];
};
/** 敞口那儿一厘米是多少，越往里越小 */
const UNIT = 4.6 / W;
const near = (z: number) => (UNIT * EYE.z) / (EYE.z + D / 2 - z);
const n1 = (v: number) => Math.round(v * 10) / 10;

const all = (...c: ReactNode[]) => createElement(Fragment, null, ...c);
const at = ([x, y, z]: P3, ...c: ReactNode[]) => {
  const [a, b] = pt(x, y, z);
  return createElement('g', { transform: `translate(${n1(a)} ${n1(b)}) scale(${near(z).toFixed(3)})` }, ...c);
};

/* 正对着我们的几样：x 是中线，y 是底边 */
const rect = (x: number, y: number, w: number, h: number, c: string, r = 0) => <rect x={n1(x - w / 2)} y={n1(-y - h)} width={w} height={h} rx={r} fill={c} />;
const dot = (x: number, y: number, r: number, c: string, ry = r) => <ellipse cx={x} cy={-y} rx={r} ry={ry} fill={c} />;
const line = (d: string, c: string, w: number) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" />;

/* 有远近的几样 */
const poly = (c: string, ...p: P3[]) => <path d={`M${p.map((q) => pt(...q).map(n1).join(' ')).join('L')}z`} fill={c} stroke={c} strokeWidth="1.6" strokeLinejoin="round" />;
const LIT = '#ffffff30';
const DIM = '#00000026';
const tint = (c: string, ...p: P3[]) => <path d={`M${p.map((q) => pt(...q).map(n1).join(' ')).join('L')}z`} fill={c} />;
/** 一个箱子：看得见的是正面、顶面、朝着眼睛的那一侧 */
const block = ([x, y, z]: P3, w: number, h: number, d: number, c: string) => {
  const [l, r, b, t, f, k] = [x - w / 2, x + w / 2, y, y + h, z + d / 2, z - d / 2];
  const top: P3[] = [[l, t, f], [r, t, f], [r, t, k], [l, t, k]];
  const s = x < EYE.x ? r : l;
  const side: P3[] = [[s, b, f], [s, t, f], [s, t, k], [s, b, k]];
  return all(poly(c, ...side), tint(DIM, ...side), poly(c, ...top), tint(LIT, ...top), poly(c, [l, b, f], [r, b, f], [r, t, f], [l, t, f]));
};
/** 平放的圆 */
const disc = ([x, y, z]: P3, r: number, c: string) => {
  const [[a], [, f], [, k]] = [pt(x, y, z), pt(x, y, z + r), pt(x, y, z - r)];
  return <ellipse cx={n1(a)} cy={n1((f + k) / 2)} rx={n1(r * 100 * near(z))} ry={n1((f - k) / 2)} fill={c} />;
};
const drum = ([x, y, z]: P3, r: number, h: number, c: string) => {
  const [a, b] = pt(x, y, z);
  const [, t] = pt(x, y + h, z);
  const w = r * 100 * near(z);
  return all(disc([x, y, z], r, c), <rect x={n1(a - w)} y={n1(t)} width={n1(w * 2)} height={n1(b - t)} fill={c} />, disc([x, y + h, z], r, c), disc([x, y + h, z], r, LIT));
};
/** 平铺在地上的剪影 */
const lay = (shape: [number, number][], x: number, z: number, turn: number, c: string) =>
  poly(c, ...shape.map(([a, b]): P3 => [x + a * Math.cos(turn) - b * Math.sin(turn), 0.02, z - b * Math.cos(turn) - a * Math.sin(turn)]));
/** 贴在右墙上、朝着左边的板 */
const panel = (x: number, y: number, z: number, w: number, h: number, c: string) => poly(c, [x, y, z - w / 2], [x, y, z + w / 2], [x, y + h, z + w / 2], [x, y + h, z - w / 2]);

/* ---------- 小东西 ---------- */

const mug = (x: number, y: number, c: string) => all(<circle cx={x + 6} cy={-y - 6} r="3" fill="none" stroke={c} strokeWidth="1.8" />, rect(x, y, 10.5, 11.5, c, 1.4));
const bowl = (x: number, y: number, c: string, r = 14) => <path d={`M${x - r} ${-y - r * 0.68}h${r * 2}q${-r * 0.3} ${r * 0.68} ${-r * 0.7} ${r * 0.68}h${-r * 0.6}q${-r * 0.4} 0 ${-r * 0.7} ${-r * 0.68}z`} fill={c} />;
/** 虎尾兰 */
const plant = (x: number, y: number, pot: string) =>
  all(
    ...[-14, -8, -3, 3, 8, 14].map((d, i) => <path d={`M${x + d * 0.3 - 2} ${-y - 12}Q${x + d * 0.6 - 2} ${-y - 26} ${x + d} ${-y - 34 - (i % 3) * 5}Q${x + d * 0.7 + 3} ${-y - 26} ${x + d * 0.3 + 2.4} ${-y - 12}z`} fill={i % 2 ? K.leaf : K.dark} />),
    <path d={`M${x - 8.5} ${-y - 13}h17l-2 13h-13z`} fill={pot} />,
  );
const SPINES = (p: Paint) => [p.pop, '#e9e2d2', '#28435e', p.pop2, '#5b2f2a', '#d8b25c', '#3b5a49'];
const books = (p: Paint, x: number, y: number, n: number) => {
  let h = y;
  return all(
    ...Array.from({ length: n }, (_, i) => {
      const k = 4.2 + ((i * 7) % 3) * 1.2;
      h += k;
      return rect(x + ((i * 3) % 4) * 0.8, h - k, 27 - ((i * 5) % 3) * 2.2, k - 0.4, SPINES(p)[i % 7], 0.6);
    }),
  );
};
const bottle = (x: number, y: number, c: string, label: string, h: number, cap = K.black as string) =>
  all(rect(x, y + h * 0.5, 3.2, h * 0.5, c, 0.6), rect(x, y, 9, h * 0.66, c, 2.6), rect(x, y + h * 0.18, 9, h * 0.27, label), rect(x, y + h * 0.88, 3.6, h * 0.12, cap, 0.6));
const goblet = (x: number, y: number, wine = false) => (
  <path d={`M${x - 3.8} ${-y}h7.6M${x} ${-y}v-11M${x - 4} ${-y - 23}q-2 12 4 12t4 -12z`} fill={wine ? '#5a0f1cc0' : '#f3f8f866'} stroke="#e4eceb" strokeWidth="0.9" />
);
const pot = (x: number, y: number, c: string, s = 1) =>
  all(rect(x, y + 10 * s, 39 * s, 3 * s, c, 1.5), rect(x, y, 31 * s, 16 * s, c, 2.4), rect(x, y + 15.6 * s, 33 * s, 3.4 * s, c, 1.7), tint2(x, y, 31 * s, 16 * s), dot(x, y + 20.5 * s, 2.2, K.brass));
/** 圆的东西右半边暗一点 */
const tint2 = (x: number, y: number, w: number, h: number) => rect(x + w * 0.3, y, w * 0.4, h, '#0000001c', 2);
const pan = (x: number, y: number) => all(line(`M${x + 14} ${-y - 4}l24 -1.5`, K.black, 2.6), <path d={`M${x - 16} ${-y - 4.6}h32l-4 4.6h-24z`} fill="#232120" />);
const wisp = (x: number, y: number, h: number) => <g opacity="0.55">{line(`M${x} ${-y}q5 ${-h / 6} 0 ${-h / 3}t0 ${-h / 3}t0 ${-h / 3}`, '#fff', 3.4)}</g>;
const can = (x: number, y: number, c: string) => all(rect(x, y, 6.6, 12, c, 1.2), rect(x, y + 11.4, 5.2, 0.9, K.steel));
const teapot = (x: number, y: number, c: string) =>
  all(line(`M${x + 9} ${-y - 6}q8 -1 10 -9`, c, 3.2), <circle cx={x - 12} cy={-y - 9} r="5" fill="none" stroke={c} strokeWidth="2.2" />, dot(x, y + 7.8, 11.5, c, 7.8), rect(x, y, 14, 3, c, 1), dot(x, y + 17.4, 1.8, c));
const jar = (x: number, y: number, c: string, h = 17) => all(rect(x, y, 13, h, '#ffffff66', 2), rect(x, y, 12, h * 0.72, c, 1.6), rect(x, y + h, 11.4, 3, K.kraft, 0.8));
const words = (x: number, y: number, size: number, c: string, text: string, width?: number) => (
  <text x={x} y={-y} textAnchor="middle" fontFamily="Door Face" fontWeight="700" fontSize={size} fill={c} textLength={width} lengthAdjust={width ? 'spacingAndGlyphs' : undefined}>
    {text}
  </text>
);
const note = (x: number, y: number) => all(rect(x, y - 7.5, 15, 15, '#ffdc4a'), words(x, y - 2.2, 6.4, '#2e2818', 'ASK'));
const shelf = (p: Paint, y: number, ...c: ReactNode[]) =>
  all(at([MID, y, BACK], ...[-48, 48].map((x) => rect(x, -17, 2, 14, K.black))), block([MID, y - 0.032, BACK + 0.13], 1.18, 0.032, 0.25, p.wood), at([MID, y, BACK + 0.13], ...c));
/** 圆牌子：先画里面的，再压一道斜杠。红色就是不行 */
const sign = (where: P3, r: number, ...c: ReactNode[]) =>
  at(where, dot(0, 0, r, '#fbf9f4'), <g transform={`scale(${r / 13})`}>{all(...c)}<path d="M-7.8 -7.8L7.8 7.8" stroke={RED} strokeWidth="2.8" /><circle r="11.3" fill="none" stroke={RED} strokeWidth="2.8" /></g>);
const cigarette = all(<path d="M-8.4 -0.6h11.4v2.8h-11.4zM3.7 -0.6h4.4v2.8h-4.4z" fill={K.black} />, line('M5.8 -2.6q2 -1.9 0 -3.400t0 -2.8', K.black, 1.2));
const paw = all(dot(0, -3, 4.3, K.black, 3.5), ...[[-5.7, 1.5], [-2, 5], [2.3, 5], [5.9, 1.5]].map(([x, y]) => dot(x, y, 1.9, K.black, 2.6)));
const wineglass = <path d="M-4.1 -7.200h8.200c.8 6 -1.7 8.3 -3.4 8.600v4.300l3 1.200h-7.400l3 -1.200v-4.300c-1.7 -.3 -4.2 -2.6 -3.4 -8.600z" fill={K.black} />;

const SHIRT: [number, number][] = [[-0.09, 0.26], [0, 0.2], [0.09, 0.26], [0.18, 0.235], [0.4, 0.06], [0.3, -0.06], [0.2, 0.01], [0.2, -0.33], [-0.2, -0.33], [-0.2, 0.01], [-0.3, -0.06], [-0.4, 0.06], [-0.18, 0.235]];
const JEANS: [number, number][] = [[-0.17, 0.4], [0.17, 0.4], [0.24, -0.36], [0.07, -0.4], [0, 0.08], [-0.09, -0.42], [-0.26, -0.36]];
const SOCK: [number, number][] = [[-0.05, 0.16], [0.05, 0.16], [0.055, 0], [0.13, -0.045], [0.15, -0.095], [0.1, -0.13], [0, -0.13], [-0.055, -0.05]];
const DENIM = '#41597d';
const basket = (x: number, z: number, ...over: ReactNode[]) =>
  at([x, 0, z], <path d="M-21 -38h42l-4 38h-34z" fill={K.kraft} />, ...Array.from({ length: 8 }, (_, i) => line(`M${-20.4 + i * 0.4} ${-34 + i * 4.4}h${40.8 - i * 0.8}`, '#00000026', 1.1)), ...over);

const seat = (p: Paint, i: number) => {
  const [x, z] = SEATS[i];
  const c = [p.pop, p.pop2, p.pop, '#eee7da'][i];
  return at([TABLE[0] + x, 0.02, TABLE[2] + z], rect(0, -3, 48, 27, c, 9), dot(0, 23, 23, c, 5), dot(0, 23, 23, '#ffffff26', 5), line('M-22.4 -1.500q22 6 44.8 0', '#00000026', 1));
};

/** 坐着的猫，脸朝我们 */
const cat = (coat: number) => {
  const c = COATS[coat % COATS.length];
  const patch = c.stripe ? c.base : c.dark;
  const eye = ['#d0a02c', '#d8b63a', '#a9b84c', '#d0a02c'][coat % COATS.length];
  return at(
    [BED + 0.1, 0.605, 0.2],
    <g transform="scale(1.12)">
      {all(
        line('M10 -4q16 1 12 -8', c.base, 6.4),
        <path d="M-13 0q-4 -16 6 -31h14q10 15 6 31z" fill={c.base} />,
        dot(9, 7, 7, patch, 7.5),
        c.stripe > 0.5 && all(...[12, 18, 24].map((y) => line(`M-9 ${-y}q9 3 18 0`, c.dark, 1.8))),
        rect(-4, 0, 6, 15, c.stripe ? c.base : c.light, 3),
        rect(4, 0, 6, 15, c.stripe ? c.base : c.light, 3),
        dot(-4, 2, 4, c.light, 2),
        dot(4, 2, 4, c.light, 2),
        <path d="M-9.5 -43l1.5 -9l6 5.500zM9.5 -43l-1.5 -9l-6 5.500z" fill={patch} />,
        dot(0, 38.5, 10, c.base, 8.4),
        !c.stripe && dot(-5, 42, 4.6, c.dark, 4),
        dot(0, 35, 4.4, c.light, 2.9),
        ...[-1, 1].map((s) => all(dot(s * 4, 39.6, 2.2, eye), dot(s * 4, 39.6, 1.2, '#0c0a08', 1.7))),
        dot(0, 36.6, 1.2, '#d98a84', 0.9),
      )}
    </g>,
  );
};

/* ---------- 整间 ---------- */

const onCounter = (...c: ReactNode[]) => at([MID, COUNTER, BACK + 0.3], ...c);
/** 灶台正面的一块：x 是离正中多远（米） */
const face = (x: number, y: number, w: number, h: number, c: string) => at([MID + x, y, BACK + 0.545], rect(0, 0, w, h, c, 0.6));

function draw(look: Look, mask: string): ReactNode {
  const p = PAINTS[look.paint];
  const seed = [...look.id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const [sleep, wake, clean, cook, guests, music, pets, share, smoke, drink, social, study] = HABITS.map((_, i) => look.answers[i] ?? -1);
  /** 只画选了的那个 */
  const pick = (a: number, ...made: (() => ReactNode)[]) => made[a]?.();
  const sky = SKY[sleep] ?? SKY[1];
  const [wl, wr, wb, wt] = WINDOW;
  const [ww, wh] = [(wr - wl) * 100, (wt - wb) * 100];
  const [dw, dh] = [(DOOR[1] - DOOR[0]) * 100, DOOR[3] * 100];
  // 门往走廊里转过去以后，还看得见多宽
  const turn = AJAR[social] ?? AJAR[2];
  const hinge = pt(DOOR[1], 0, BACK)[0];
  const ajar = (hinge - pt(DOOR[1] - (dw / 100) * Math.cos(turn), 0, BACK - (dw / 100) * Math.sin(turn))[0]) / (dw * near(BACK));
  const [L, R] = [-W / 2, W / 2];
  const F = D / 2;
  const red = lineCount(look);
  const curtain = 13 + (ww / 2 + 1) * (1 - (CURTAINS[wake] ?? 0));
  const [tx, , tz] = TABLE;
  const [cx, , cz] = CLEAR;
  const [mx, , mz] = TUNES;
  const [nx, , nz] = NEST;

  return all(
    // 墙、天花板、地
    <path d="M0 0h460v340H0z" fill={p.wall} />,
    tint(K.white, [L, H, F], [R, H, F], [R, H, BACK], [L, H, BACK]),
    tint('#0000001c', [L, H, F], [R, H, F], [R, H, BACK], [L, H, BACK]),
    tint('#0000001f', [L, 0, F], [L, H, F], [L, H, BACK], [L, 0, BACK]),
    tint('#00000012', [R, 0, F], [R, H, F], [R, H, BACK], [R, 0, BACK]),
    tint(p.floor, [L, 0, F], [R, 0, F], [R, 0, BACK], [L, 0, BACK]),
    ...Array.from({ length: 9 }, (_, i) => line(`M${pt(L, 0, BACK + 0.29 + i * 0.29).map(n1).join(' ')}L${pt(R, 0, BACK + 0.29 + i * 0.29).map(n1).join(' ')}`, '#0000001f', 0.7)),
    tint(K.white, [L, 0, BACK], [R, 0, BACK], [R, 0.11, BACK], [L, 0.11, BACK]),
    ...[L, R].map((x) => tint(K.white, [x, 0, F], [x, 0, BACK], [x, 0.11, BACK], [x, 0.11, F])),

    // 窗和窗外
    at(
      [BED, wb, BACK],
      <clipPath id={mask}>{rect(0, 0, ww, wh, '#000')}</clipPath>,
      rect(0, -4, ww + 26, 5, K.white, 1),
      rect(0, 0, ww + 15, wh + 7.5, K.white),
      <g clipPath={`url(#${mask})`}>
        {all(
          rect(0, 0, ww, wh, sky.glow),
          <rect x={-ww / 2} y={-wh} width={ww} height={wh * 0.6} fill={sky.air} />,
          <rect x={-ww / 2} y={-wh * 0.5} width={ww} height={wh * 0.16} fill={sky.air} opacity="0.5" />,
          dot(ww * 0.2, wh * sky.high, 7, sky.disc),
          ...[[-38, 24, 40], [-10, 26, 56], [22, 34, 34], [46, 22, 62]].map(([x, w, h]) => rect(x, 0, w, h, sky.lights ? '#1a1c3acc' : '#5f7a94aa')),
          sky.lights > 0 && all(...[[-42, 26], [-34, 12], [-14, 42], [-6, 30], [-14, 16], [16, 20], [28, 8], [44, 46], [44, 24]].map(([x, y]) => rect(x, y, 4, 5, '#ffd680'))),
        )}
      </g>,
      rect(0, 0, ww, 4, K.white),
      rect(0, wh / 2, ww, 5, K.white),
      rect(0, 0, 2.6, wh, K.white),
      ...[-1, 1].map((s) => rect(s * (ww / 2 - 2), 0, 5, wh, K.white)),
    ),
    wake >= 0 &&
      at(
        [BED, wt + 0.17, BACK + 0.2],
        ...[-1, 1].map((s) => all(rect(s * (ww / 2 + 14 - curtain / 2), -(wt + 0.17 - 0.93) * 100, curtain, (wt + 0.17 - 0.93) * 100, K.linen), ...Array.from({ length: 4 }, (_, i) => line(`M${n1(s * (ww / 2 + 14) - (s * curtain * (i + 0.5)) / 4)} 0v${n1((wt + 0.17 - 0.93) * 100)}`, '#0000001c', n1(curtain / 11))))),
        line(`M${-ww / 2 - 17} -1h${ww + 34}`, K.iron, 2.2),
      ),

    // 门：开多大，就露出多大一块亮着的走廊
    at(
      [DOORWAY, 0, BACK],
      rect(0, 0, dw + 18, dh + 9, K.white),
      rect(0, 0, dw, dh, '#f0dcb6'),
      <g transform={`translate(${dw / 2} 0) scale(${ajar.toFixed(3)} 1)`}>
        {all(
          rect(-dw / 2, 0, dw, dh, p.wood),
          ...[[17, 66], [101, 86]].map(([y, h]) => <rect x={-dw + 12} y={-y - h} width={dw - 24} height={h} fill="none" stroke="#00000033" strokeWidth="1.4" />),
          rect(-dw / 2, 154.7, 24, 14.5, K.black, 1),
          words(-dw / 2, 158, 11, K.paper, doorNumber(look.id)),
          social === 3 && all(rect(-dw + 9, 63, 17, 38, RED, 2), ...['DO', 'NOT', 'DISTURB'].map((w, i) => words(-dw + 9, 83.5 - i * 7, 5.6, '#fff', w, i === 2 ? 14 : undefined))),
          dot(-dw + 8, 98, 3.4, K.brass),
        )}
      </g>,
    ),

    // 墙上
    pets > 1 && sign(PET_SIGN, pets === 3 ? 17.5 : 11.5, paw),
    pets === 1 && at(PET_SIGN, dot(0, 0, 13, '#fbf9f4'), paw, <circle r="11.3" fill="none" stroke="#2f8a4c" strokeWidth="2.8" />),
    smoke > 1 && sign(SMOKE_SIGN, smoke === 3 ? 17.5 : 11.5, cigarette),
    sleep >= 0 &&
      at(
        [DOORWAY, 2.56, BACK],
        dot(0, 0, 30, K.black),
        dot(0, 0, 26.5, K.paper),
        ...Array.from({ length: 12 }, (_, i) => <path d="M0 -25.500v3.6" stroke={K.black} strokeWidth={i % 3 ? 0.9 : 1.8} transform={`rotate(${i * 30})`} />),
        ...[12, 3, 6, 9].map((h) => words(Math.round(Math.sin((h * Math.PI) / 6) * 17.5), Math.round(Math.cos((h * Math.PI) / 6) * 17.5) - 2.4, 7, K.black, String(h))),
        <path d="M0 3v-18" stroke={K.black} strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${HOURS[sleep] * 30})`} />,
        <path d="M0 3v-24" stroke={K.black} strokeWidth="1.7" strokeLinecap="round" transform={`rotate(${(HOURS[sleep] % 1) * 360})`} />,
        dot(0, 0, 2, p.pop),
      ),
    // 灶台后面的白瓷砖
    at([MID, 0.885, BACK], rect(0, 0, 120, 48, '#ece9e1'), ...[1, 2, 3, 4, 5, 6].map((i) => line(`M-60 ${-i * 6.9}h120`, '#0000000f', 0.7))),
    pick(
      drink,
      () => shelf(p, HIGH, ...[[K.wine, '#efe6d0', 40, '#7a1f22'], [K.amber, '#1e1b18', 33, K.black], ['#5e1420', '#f0e8d6', 41, K.brass], [K.clear, '#2b5f94', 37, K.steel], ['#2f5a34', '#e8d9b0', 34, K.brass], [K.amber, '#c8472e', 29, K.brass]].map(([c, l, h, k], i) => bottle(-53 + i * 11.8, 0, c as string, l as string, h as number, k as string)), ...[28, 40, 52].map((x, i) => goblet(x, 0, i === 0))),
      () => shelf(p, HIGH, bottle(-36, 0, K.wine, '#efe6d0', 40, '#7a1f22'), goblet(-20, 0, true), goblet(-7, 0, true), plant(40, 0, K.paper)),
      () => shelf(p, HIGH, rect(-44, 0, 11, 24, '#f39a2b', 0.5), rect(-44, 10, 11, 8, K.paper), ...['#c8321f', '#2f8f5b', '#c8321f'].map((c, i) => can(-27 + i * 8.5, 0, c)), plant(36, 0, p.pop2)),
      () => all(shelf(p, HIGH, teapot(-36, 0, p.pop2), bowl(-10, 0, K.paper, 5), bowl(2, 0, K.paper, 5)), sign([MID + 0.38, HIGH + 0.2, BACK], 17.5, wineglass)),
    ),
    pick(
      share,
      () => shelf(p, LOW, ...[['#d8a321', -48], ['#c8321f', -42], ['#7aa23a', -36]].map(([c, x]) => dot(x as number, 12, 5, c as string)), dot(-42, 18, 5, '#c8321f'), bowl(-42, 0, K.paper), jar(-18, 0, '#a8672f'), jar(-3, 0, '#e9d9b4', 21), rect(24, 0, 36, 19, K.paper), words(24, 10.5, 7, K.black, 'HELP'), words(24, 3, 7, K.black, 'YOURSELF', 32), mug(52, 0, p.pop)),
      () => shelf(p, LOW, rect(-44, 0, 20, 30, p.pop), jar(-13, 0, '#a8672f', 20), teapot(17, 0, p.pop2), mug(49, 0, K.paper), note(-44, 13), note(-13, 9), note(17, 8), note(49, 8)),
      () => shelf(p, LOW, pot(-42, 0, p.pop2, 0.8), ...Array.from({ length: 6 }, (_, i) => rect(-8, i * 1.7, 26, 1.5, i % 3 ? K.paper : p.pop, 0.7)), ...[0, 1, 2].map((i) => bowl(20, i * 2.8, K.paper, 9.5)), line('M43 -12l-4 -18M46 -12v-20M49 -12l4 -18', K.steel, 1.4), ...[[39, 31], [46, 33], [53, 31]].map(([x, y]) => dot(x, y, 2.2, K.steel, 3)), rect(46, 0, 12, 15, p.pop, 1)),
      () =>
        all(
          block([MID, LOW - 0.05, BACK + 0.15], 1.18, 0.5, 0.3, '#8d9296'),
          at([MID, LOW - 0.03, BACK + 0.31], ...[-1, 1].map((s) => all(rect(s * 29, 0, 56, 46, s < 0 ? p.pop : p.pop2, 1), ...[0, 1, 2].map((i) => rect(s * 16, 35 + i * 2.8, 20, 1.1, '#00000033')), <path d={`M${s * 7 - 3} -18v-4a3 4 0 0 1 6 0v4`} fill="none" stroke={K.steel} strokeWidth="1.7" />, rect(s * 7, 10, 10, 8.4, K.brass, 1.2)))),
        ),
    ),
    guests === 3 && all(line(`M${Array.from({ length: 41 }, (_, i) => pt(-2.05 + (i / 40) * 4.1, H - 0.05 - Math.abs(Math.sin((i / 40) * Math.PI * 4)) * 0.12, BACK).map(n1).join(' ')).join('L')}`, '#2c3a2c', 0.7), ...Array.from({ length: 33 }, (_, i) => at([-2.05 + ((i + 0.5) / 33) * 4.1, H - 0.086 - Math.abs(Math.sin(((i + 0.5) / 33) * Math.PI * 4)) * 0.12, BACK], dot(0, 0, 2.7, '#ffe2ae', 3.5)))),

    // 软木板：红纸条一张就是一条底线
    panel(R, BOARD[1] - 0.44, BOARD[2], 1.24, 0.88, p.wood),
    panel(R, BOARD[1] - 0.4, BOARD[2], 1.16, 0.8, K.cork),
    ...Array.from({ length: red }, (_, i) => panel(R, BOARD[1] + 0.16 - (i % 3) * 0.25, BOARD[2] - 0.43 + Math.floor(i / 3) * Math.min(0.27, 0.96 / Math.ceil(red / 3)), 0.23, 0.2, RED)),
    red < 7 && all(panel(R, BOARD[1] - 0.02, BOARD[2] + 0.38, 0.27, 0.315, K.paper), panel(R, BOARD[1] + 0.04, BOARD[2] + 0.38, 0.22, 0.22, '#9cc3dc')),
    red < 4 && all(panel(R, BOARD[1] - 0.25, BOARD[2] + 0.06, 0.22, 0.257, K.paper), panel(R, BOARD[1] - 0.2, BOARD[2] + 0.06, 0.18, 0.18, '#f0b27e')),

    // 灶台：左边烤箱，右边两扇柜门
    block([MID, 0, BACK + 0.24], 1.16, 0.09, 0.44, K.black),
    block([MID, 0.09, BACK + 0.27], 1.2, 0.75, 0.52, K.cabinet),
    face(-0.31, 0.17, 54, 54, K.steel),
    face(-0.31, 0.25, 42, 32, '#0d0d0e'),
    face(-0.31, 0.64, 42, 2.2, K.paper),
    face(-0.31, 0.725, 54, 10, K.steel),
    at([MID - 0.31, 0.775, BACK + 0.56], ...[-18, -6, 6, 18].map((x) => dot(x, 0, 1.8, K.black))),
    at([MID + 0.28, 0.14, BACK + 0.545], ...[-15, 15].map((x) => all(<rect x={x - 14.5} y="-66" width="29" height="66" fill="none" stroke="#0000001f" strokeWidth="0.9" />, rect(x < 0 ? -4 : 4, 46, 1.3, 12, K.iron)))),
    block([MID, 0.84, BACK + 0.285], 1.25, 0.04, 0.57, K.stone),
    poly('#17171a', [MID - 0.58, 0.885, BACK + 0.06], [MID - 0.04, 0.885, BACK + 0.06], [MID - 0.04, 0.885, BACK + 0.5], [MID - 0.58, 0.885, BACK + 0.5]),
    pick(
      cook,
      () =>
        all(
          at([MID, 1.335, BACK + 0.05], rect(24, -0.5, 62, 1.4, K.steel, 0.7), ...[2, 16, 30, 44].map((x, i) => all(rect(x, -17, 1.2, 17, K.steel), i % 2 ? dot(x, -20, 3.6, K.steel, 4.3) : rect(x, -25, 6.2, 8.5, i ? K.black : '#aeb2b4', 0.6)))),
          onCounter(wisp(-46, 22, 36), pot(-44, 0, p.pop), pan(-8, 0), rect(38, 0, 34, 2.4, '#d2a268', 0.8), ...[27, 35, 31].map((x, i) => dot(x, 6.6 + (i === 2 ? 3 : 0), 4.3, '#d23a22')), <path d="M34 -4l16 -2.500v4z" fill="#e67a25" />, ...[-1, 0, 1].map((d) => <path d={`M50 -3q${d * 8 - 4} -8 ${d * 7} -14q6 6 ${2 - d * 4} 14z`} fill={d ? '#6fae4a' : K.leaf} />)),
        ),
      () => onCounter(pot(-42, 0, p.pop), pan(-8, 0), line('M39 -14l-3 -13M42 -14v-15M45 -14l4 -13', '#c9965a', 1.9), rect(42, 0, 11.6, 16, K.paper, 1)),
      () => onCounter(rect(-25, 1, 56, 32, '#d9d8d3', 1.5), rect(-31.5, 5.5, 36, 23, '#0e0f10', 0.8), rect(-10.5, 7, 1.5, 20, K.steel), rect(-3, 24, 8.5, 4, '#04100a'), words(-3, 24.8, 3.2, '#7dffb0', '0:45'), mug(17, 0, p.pop), <path d="M28 -2l2.6 -20h11.500l2.6 20z" fill={K.steel} />, line('M46.5 -20q3 7 0 13', K.black, 3), rect(36.5, 0, 18, 2.2, K.black, 0.8)),
      () =>
        onCounter(
          line('M-43 -34a5 5.5 0 0 1 10 0', '#8a6238', 1.2), rect(-38, 0, 27, 34, K.kraft), dot(-38, 18, 6.6, p.pop),
          ...[-10, 12].map((x) => all(<path d={`M${x - 6} 0l-2.2 -15l3 -4h10.400l3 4l-2.2 15z`} fill={K.paper} />, dot(x, 8.5, 3.2, p.pop))),
          ...[32, 47].map((x) => all(line(`M${x + 1} -18l2.4 -13`, RED, 1.2), <path d={`M${x - 4.3} 0l-1.5 -17h11.600l-1.5 17z`} fill={p.pop2} />, rect(x, 17, 12.2, 2, K.paper, 0.8))),
        ),
    ),

    // 床：木头架子、白枕头、米色被子
    block([BED, 0, BACK + 0.04], 1.36, 0.98, 0.05, p.wood),
    block([BED, 0.1, -0.42], 1.34, 0.26, 1.96, p.wood),
    block([BED, 0.32, -0.43], 1.26, 0.22, 1.92, K.sheet),
    at([BED, 0.53, -1.17], ...[-30, 30].map((x) => rect(x, 0, 57, 26, K.sheet, 7)), line('M0 -4v-18', '#0000001a', 1.5)),
    block([BED, 0.35, -0.1], 1.33, 0.25, 1.3, '#d4c9b6'),
    block([BED, 0.57, -0.7], 1.31, 0.045, 0.26, K.sheet),
    // 床头柜
    ...[-0.14, 0.14].map((x) => at([NIGHT[0] + x, 0, NIGHT[2] + 0.13], rect(0, 0, 2.4, 21, p.wood))),
    block([NIGHT[0], 0.2, NIGHT[2]], 0.36, 0.3, 0.34, p.wood),
    at([NIGHT[0], 0.2, NIGHT[2] + 0.172], line('M-17 -15h34', '#00000033', 0.9), rect(0, 21, 12, 1.3, K.brass), rect(0, 7, 12, 1.3, K.brass)),
    wake >= 0 && at([NIGHT[0], NIGHT[1], NIGHT[2] + 0.06], rect(0, 0.5, 35, 18, K.black, 3), words(0, 5.2, 11.4, '#ffb070', ALARMS[wake], ALARMS[wake].length > 4 ? 28 : undefined)),
    pets === 0 && cat(seed),

    // 书桌
    ...[[-0.26, -0.5], [0.26, -0.5], [-0.26, 0.7], [0.26, 0.7]].map(([x, z]) => at([DESK + x, 0, z], rect(0, 0, 2.5, 73, K.black))),
    block([DESK, DESKTOP - 0.035, 0.1], 0.6, 0.035, 1.3, p.wood),
    study >= 0 && study < 2 && at([DESK - 0.02, DESKTOP, -0.36], books(p, 0, 0, study ? 3 : 7)),
    study >= 0 && study < 2 && at([DESK - 0.06, DESKTOP, 0.08], <path d="M-22 0l6 -5h36l-4 5z" fill="#b9bcc0" />, <path d="M-16 -5l3 -26h36l-3 26z" fill="#1b1c1e" />, <path d="M-14 -6.500l2.6 -23h33l-2.6 23z" fill="#dfe4ea" />, <path d="M-5 -8l2.2 -20h17l-2.2 20z" fill="#fff" />, line('M0 -23.500h9M-0.5 -19h11M-1 -15h9', '#8d9298', 1.2)),
    pick(
      study,
      () => at([DESK + 0.17, DESKTOP, 0.44], rect(0, 0, 17, 2.2, K.black, 1), line('M0 -2l-6 -30l19 -14', K.black, 1.7), <path d="M8 -42l11 -8l6 13l-14 4z" fill={K.black} />, dot(16, 36, 3, '#ffdca0')),
      () => null,
      () => all(at([DESK + 0.04, DESKTOP, -0.42], plant(0, 0, p.pop2)), at([DESK, DESKTOP, -0.16], books(p, 0, 0, 2)), at([DESK - 0.08, DESKTOP, 0.12], mug(0, 0, p.pop))),
      () => all(at([DESK + 0.02, DESKTOP, -0.04], rect(0, 0, 26, 1.5, '#141414'), rect(0, 1, 5, 10, '#141414'), <path d="M-31 -10l62 -1v-43l-62 3z" fill="#141414" />, <path d="M-29 -12l58 -1v-39l-58 3z" fill="#4a2a6a" />, <path d="M-29 -18l14 -14l10 9l14 -15l20 15v10l-58 1z" fill="#ff7d5a" />, <path d="M-29 -12l58 -1v-6l-58 1z" fill="#25d0a0" />, dot(14, 37, 4.5, '#ffd86b')), at([DESK - 0.1, DESKTOP, 0.36], rect(0, 0, 21, 5, p.pop, 2.5), rect(-8, -1.5, 5, 6, p.pop, 2), rect(8, -1.5, 5, 6, p.pop, 2))),
    ),
    pick(
      smoke,
      () => at([DESK - 0.02, DESKTOP, 0.6], wisp(4, 6, 58), rect(-19, 0, 11, 9, K.paper), rect(-19, 9, 11, 8, '#b3261c'), rect(-9, 0, 4, 10, p.pop2, 1), rect(4, 0, 22, 4.4, '#2f3336', 1.5), line('M4 -4l10 -4.5', '#fdfbf5', 2), line('M11 -7.200l4 -1.8', '#d9954e', 2)),
      () => at([DESK - 0.02, DESKTOP, 0.6], rect(0, 0, 20, 4, '#b7d0cd', 1.5)),
    ),
    // 椅子
    ...[[-0.15, -0.04], [0.15, -0.04], [-0.15, 0.28], [0.15, 0.28]].map(([x, z]) => at([1.3 + x, 0, z], rect(0, 0, 3, 43, p.wood))),
    ...[-0.02, 0.26].map((z) => at([1.1, 0.42, z], rect(0, 0, 2.6, 44, p.wood))),
    poly(p.wood, [1.08, 0.64, -0.04], [1.08, 0.64, 0.28], [1.08, 0.8, 0.28], [1.08, 0.8, -0.04]),
    block([1.3, 0.42, 0.12], 0.4, 0.03, 0.4, p.wood),

    // 地毯和围着坐的人
    disc([tx, 0.01, tz - 0.02], 1.02, p.rug),
    pick(
      seed % 4,
      () => all(ringOn([tx, 0.01, tz], 0.88, p.line, 3), ringOn([tx, 0.01, tz], 0.76, p.line, 0.9), ringOn([tx, 0.01, tz], 0.26, p.line, 0.9)),
      () => all(...[-0.6, -0.3, 0, 0.3, 0.6].map((z) => line(`M${pt(tx - Math.sqrt(1 - z * z) * 0.94, 0.01, tz + z).map(n1).join(' ')}L${pt(tx + Math.sqrt(1 - z * z) * 0.94, 0.01, tz + z - 0.02).map(n1).join(' ')}`, p.line, 3.4))),
      () => all(ringOn([tx, 0.01, tz], 0.97, p.line, 3.5), ...[-0.5, 0, 0.5].flatMap((d) => [-1, 1].map((s) => line(`M${pt(tx + d - 0.45 * s, 0.01, tz - 0.6).map(n1).join(' ')}L${pt(tx + d + 0.45 * s, 0.01, tz + 0.6).map(n1).join(' ')}`, p.line, 0.9)))),
      () => all(ringOn([tx, 0.01, tz], 0.9, p.line, 1.4), ...Array.from({ length: 34 }, (_, i) => disc([tx + Math.cos(i * 0.349) * (i < 18 ? 0.76 : 0.5), 0.011, tz + Math.sin(i * 0.349) * (i < 18 ? 0.76 : 0.5)], 0.03, p.line))),
    ),
    guests > 1 && all(seat(p, 3), seat(p, 2)),
    guests > 0 && all(...[[-0.17, 0.02], [0.14, 0.12], [0.02, -0.2]].map(([x, z]) => at([tx + x, 0.02, tz + z], rect(0, 0, 3, 37, p.wood))), drum([tx, 0.376, tz], 0.37, 0.034, p.wood)),
    guests > 0 && guests < 3 && at([tx, 0.41, tz], ...([[-22, -2, p.pop2], [24, -1, K.paper], [10, 7, p.pop], [-17, 6, K.paper]] as [number, number, string][]).slice(0, guests * 2).map(([x, y, c]) => mug(x, y, c)), guests === 2 && all(...[-7, -2, 4, 8].map((x, i) => dot(x, 11 + (i % 2) * 2, 4, '#e2ab4e', 3)), bowl(0, 0, K.paper))),
    guests === 3 && at([tx, 0.41, tz], ...[-20, -12, -4, 4, 12].map((x, i) => all(<path d={`M${x} 5h8l1.5 -8h-8z`} fill="#fffdf8" stroke="#00000033" strokeWidth="0.5" />, dot(x + 4.5, -1, 1.5, i % 2 ? K.black : RED))), ...[RED, '#23456f', K.black, '#3b7a50'].map((c, i) => all(rect(-13 + i * 8.5, 3, 6.4, 10 - i * 2, c, 0.6), rect(-13 + i * 8.5, 5.5, 6.4, 1.3, K.paper)))),
    guests > 0 && seat(p, 1),
    guests >= 0 && seat(p, 0),

    // 地上
    pets === 1 && all(at([nx, 0, nz], dot(0, 9, 34, p.pop2, 12), dot(0, 12.5, 19, '#00000026', 6), dot(0, 11, 17, '#f2ece0', 4.5)), at([nx + 0.44, 0, nz + 0.16], <path d="M-10.8 0h21.600l-2.5 -6h-16.600z" fill={K.steel} />, dot(0, 6, 8, '#8a552c', 1.8)), at([nx + 0.3, 0, nz + 0.3], dot(0, 5, 5, '#cfe04a'))),
    pick(
      clean,
      () => at([cx, 0, cz], line('M4 -24l33 -96', K.kraft, 2.5), <path d="M-18 -28h36l-5 28h-26z" fill={p.pop} />, dot(0, 28, 18, p.pop, 4.5), dot(0, 28, 15.5, '#00000040', 3.5), line('M-17 -27a17 17 0 0 0 34 0', K.steel, 1), rect(-34, 0, 10, 14, p.pop2, 2), rect(-34, 14, 4, 8, p.pop2), rect(-36, 21, 11, 4, K.paper, 1)),
      () => basket(cx, cz, ...[p.pop2, K.paper, p.pop].map((c, i) => rect(0, 36 + i * 6.2, 29, 7, c, 3))),
      () => all(basket(cx + 0.12, cz - 0.12, <path d="M-22 -38q-3 -12 8 -14q6 -7 14 -2q10 -4 13 4q10 1 9 14q-4 8 -9 0q-14 4 -24 0q-6 9 -11 -2z" fill={p.pop2} />, <path d="M-24 -30q-1 -16 10 -17q7 1 5 9q-7 1 -8 12q-4 3 -7 -4z" fill={DENIM} />), lay(SHIRT, cx - 0.42, cz + 0.14, 0.5, p.pop)),
      () =>
        all(
          lay(JEANS, cx + 0.2, cz - 0.04, 1.3, DENIM), lay(SHIRT, cx - 0.14, cz + 0.08, 0.4, p.pop), at([cx + 0.14, 0.04, cz - 0.16], <path d="M-34 0q2 -12 14 -12q4 -9 16 -6q14 -6 20 4q14 2 16 14z" fill={p.pop2} />, <path d="M-26 -10q4 -11 16 -10q10 -7 18 2q8 2 8 9q-20 5 -42 -1z" fill="#33353b" />), lay(SOCK, cx - 0.52, cz + 0.2, 0.9, K.linen),
          // 披萨盒、易拉罐、纸团
          poly(K.kraft, [0.08, 0.04, 0.94], [0.52, 0.04, 0.94], [0.44, 0.24, 0.56], [0.02, 0.24, 0.56]), disc([0.27, 0.15, 0.74], 0.12, RED),
          block([0.3, 0.02, 1.13], 0.44, 0.045, 0.44, K.kraft), disc([0.3, 0.068, 1.13], 0.185, '#eebb58'), ...[[0.22, 1.08], [0.38, 1.06], [0.36, 1.22], [0.2, 1.2], [0.3, 1.14]].map(([x, z]) => disc([x, 0.07, z], 0.03, '#a8301c')),
          at([-0.16, 0, 1.24], can(0, 0, RED)), at([-0.32, 0, 1.06], rect(0, 0, 12, 6.6, '#2f6ea5', 1.2)),
          ...[[-0.68, 1.26], [-0.5, 1.34], [-0.3, 1.28]].map(([x, z]) => at([x, 0, z], <path d="M-5 -2l2 -6l5 -2l4 4l-1 5l-6 2z" fill="#d9d3c6" stroke="#00000022" strokeWidth="0.6" />)),
        ),
    ),
    pick(
      music,
      () => at([mx + 0.05, 0, mz - 0.08], rect(0, 0, 65, 88, p.wood), rect(0, 3, 59, 82, p.pop2), words(0, 45, 27, inkOn(p.pop2), 'SHH'), words(0, 22, 6.8, inkOn(p.pop2), 'QUIET PLEASE', 48)),
      () => all(...[-0.13, 0.13].map((x) => at([mx + x, 0, mz], rect(0, 0, 3, 42, p.wood))), drum([mx, 0.42, mz], 0.2, 0.03, p.wood), at([mx, 0.45, mz], rect(0, 0, 20, 2, p.wood, 1), rect(0, 2, 2.6, 34, p.wood), line('M-17 -20v-4a17 17 0 0 1 34 0v4', p.pop, 3.2), ...[-1, 1].map((s) => all(rect(s * 13.5, 9, 6, 17, K.black, 3), rect(s * 17.5, 8, 6, 19, p.pop, 3))))),
      () =>
        all(
          block([mx + 0.04, 0.02, mz], 0.7, 0.45, 0.44, p.wood),
          at([mx + 0.04, 0.02, mz + 0.22], rect(-17, 3, 31, 39, '#4a3322'), rect(17, 3, 31, 39, '#4a3322'), ...Array.from({ length: 16 }, (_, i) => rect((i < 8 ? -30.3 : 3.7) + (i % 8) * 3.8, 3, 3.4, 33 - ((i * 7) % 5) * 0.4, ['#c8472e', '#efe6d3', '#26282c', '#d6a743', '#2d5670', '#7a8b5d', '#b9b2a4', '#6d2b32'][(i * 5) % 8]))),
          block([mx + 0.02, 0.48, mz], 0.5, 0.055, 0.38, '#6f4429'), disc([mx - 0.04, 0.55, mz], 0.17, '#121213'), disc([mx - 0.04, 0.553, mz], 0.06, p.pop),
          line(`M${pt(mx + 0.2, 0.57, mz - 0.12).map(n1).join(' ')}L${pt(mx + 0.09, 0.56, mz + 0.1).map(n1).join(' ')}`, K.steel, 1.8),
        ),
      () =>
        all(
          block([mx - 0.12, 0.01, mz - 0.22], 0.5, 0.46, 0.25, '#1b1a19'),
          at([mx - 0.12, 0, mz - 0.09], rect(0, 4, 43, 29, '#4d463e', 1), rect(0, 36, 43, 6.5, K.brass), ...[-16, -9, -2, 5, 12].map((x) => dot(x, 39, 1.5, '#111'))),
          at(
            [mx + 0.24, 0.02, mz + 0.1],
            <g transform="rotate(-5)">
              <path d="M0 0c23 0 27 -19 17 -28c-5 -5 2 -17 -8 -21c-4 -1.5 -14 -1.5 -18 0c-10 4 -3 16 -8 21c-10 9 -6 28 17 28z" fill="#d79a52" stroke="#4a2a19" strokeWidth="1.6" />
              {all(dot(0, 32, 5.2, '#0d0907'), rect(0, 38, 5.6, 60, '#4a2a19'), rect(0, 13, 15, 2.6, '#4a2a19', 1), rect(0, 97, 8.5, 17, '#4a2a19', 1.5), line('M-1.2 -14v-84M1.2 -14v-84', K.steel, 0.5), ...[101, 105.5, 110].flatMap((y) => [dot(-5.4, y, 1.2, K.steel), dot(5.4, y, 1.2, K.steel)]))}
            </g>,
          ),
        ),
    ),

    // 天黑了整间压暗一点，灯还亮着
    sleep > 2 && <path d="M0 0h460v340H0z" fill="#0a1030" opacity={sleep === 3 ? 0.16 : 0.22} />,
    at(LAMP, line(`M0 -19v${-n1((H - LAMP[1]) * 100 - 19)}`, K.black, 0.9), dot(0, 0, 21, '#f6f0e4', 19.5), sleep > 1 && dot(0, 0, 21, '#ffdca8aa', 19.5), ...[-12, -6, 0, 6, 12].map((y) => line(`M${-n1(Math.sqrt(1 - (y / 19.5) ** 2) * 21)} ${-y}h${n1(Math.sqrt(1 - (y / 19.5) ** 2) * 42)}`, '#00000012', 0.7))),
  );
}
/** 平放的一个圈 */
const ringOn = ([x, y, z]: P3, r: number, c: string, w: number) => {
  const [[a], [, f], [, k]] = [pt(x, y, z), pt(x, y, z + r), pt(x, y, z - r)];
  return <ellipse cx={n1(a)} cy={n1((f + k) / 2)} rx={n1(r * 100 * near(z))} ry={n1((f - k) / 2)} fill="none" stroke={c} strokeWidth={w} />;
};

/** soft：先虚着，等照片 */
export function Flat({ look, style, soft }: { look: Look; style?: CSSProperties; soft?: boolean }) {
  const mask = useId();
  return (
    <svg className="flat" data-soft={soft} viewBox="0 0 460 340" style={style} aria-hidden="true">
      {draw(look, mask)}
    </svg>
  );
}
