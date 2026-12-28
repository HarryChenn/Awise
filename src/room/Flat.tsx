import { createElement, CSSProperties, Fragment, ReactNode, useId } from 'react';
import { HABITS, lineCount } from '../engine/habits';
import { doorNumber } from '../engine/profile';
import { AJAR, ALARMS, BED, BLINDS, BOARD, COUNTER, D, DOOR, DOORWAY, EYE, H, HIGH, HOURS, LAMP, LOW, MID, project, SEATS, W, WINDOW } from './frame';
import { Paint, PAINTS, RED, SKY } from './paints';
import type { Look } from './stage';

/**
 * 同一间房的平面版：不要 3D，一张 SVG，摆位和颜色跟 furnish.ts 一样。
 * 浏览器画不了 3D 时它就是房间；3D 还没下完、没下下来的时候，它先顶着。
 *
 * 画面 460 × 340，一米是 100。pt 把房间里的一点落到画面上；at 在那一点上摆一样正对着我们的东西，
 * 里面用厘米，x 往右，y 往上（所以下面写的都是 -y）。
 */
type P3 = [number, number, number];
const BACK = -D / 2;
const pt = (x: number, y: number, z: number): [number, number] => {
  const { left, top } = project([x, y, z]);
  return [left * 4.6, top * 3.4];
};
const near = (z: number) => EYE.z / (EYE.z + D / 2 - z);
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
const arch = (x: number, y: number, w: number, h: number, c: string) => <path d={`M${x - w / 2} ${-y}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`} fill={c} />;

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
/** 圆柱外面的棱 */
const ribs = (p: P3, w: number, h: number, n: number) =>
  at(p, <path d={Array.from({ length: n - 1 }, (_, i) => `M${n1(-w / 2 + (w * (i + 1)) / n)} -1v${-h + 2}`).join('')} stroke={DIM} strokeWidth="1.2" />);
/** 平铺在地上的剪影 */
const lay = (shape: [number, number][], x: number, z: number, turn: number, c: string) =>
  poly(c, ...shape.map(([a, b]): P3 => [x + a * Math.cos(turn) - b * Math.sin(turn), 0.02, z - b * Math.cos(turn) - a * Math.sin(turn)]));
/** 贴在右墙上、朝着左边的板 */
const panel = (x: number, y: number, z: number, w: number, h: number, c: string) => poly(c, [x, y, z - w / 2], [x, y, z + w / 2], [x, y + h, z + w / 2], [x, y + h, z - w / 2]);

/* ---------- 小东西 ---------- */

const mug = (x: number, y: number, c: string) => all(<circle cx={x + 5} cy={-y - 5} r="2.8" fill="none" stroke={c} strokeWidth="1.8" />, rect(x, y, 10, 10, c, 1.6));
const bowl = (x: number, y: number, c: string) => <path d={`M${x - 14} ${-y - 8.5}h28q-4 8.5 -10 8.5h-8q-6 0 -10 -8.5z`} fill={c} />;
const plant = (p: Paint, x: number, y: number, pot: string) => all(rect(x, y + 11, 2, 12, p.deep), rect(x, y, 15, 12, pot, 2), dot(x, y + 28, 11.5, p.leaf));
const books = (p: Paint, x: number, y: number, n: number) => {
  let h = y;
  return all(
    ...Array.from({ length: n }, (_, i) => {
      const k = 3.6 + ((i * 7) % 3) * 1.2;
      h += k;
      return rect(x + ((i * 3) % 4) * 0.8, h - k, 23 - ((i * 5) % 3) * 1.8, k, [p.pop, p.pale, p.deep, p.pop2, p.soft, p.ink][i % 6], 0.6);
    }),
  );
};
const bottle = (x: number, y: number, c: string, label: string, h: number) => all(rect(x, y + h * 0.5, 3.4, h * 0.5, c, 0.8), rect(x, y, 9, h * 0.64, c, 2.4), rect(x, y + h * 0.2, 9, h * 0.24, label));
const goblet = (x: number, y: number, c: string) => <path d={`M${x - 3.6} ${-y}h7.2M${x} ${-y}v-9M${x - 3.6} ${-y - 18}q-1.6 9 3.6 9t3.6 -9z`} fill={`${c}66`} stroke={c} strokeWidth="0.9" />;
const pot = (p: Paint, x: number, y: number, c: string, s = 1) =>
  all(rect(x, y + 9 * s, 38 * s, 3 * s, c, 1.5), rect(x, y, 30 * s, 14 * s, c, 3.5), rect(x, y + 13 * s, 32 * s, 2.8 * s, c, 1.4), dot(x, y + 17.5 * s, 2.4, p.pale));
const pan = (p: Paint, x: number, y: number) => all(rect(x + 24, y + 2.4, 22, 3, p.pop2, 1.5), <path d={`M${x - 15} ${-y - 4.2}h30l-3 4.2h-24z`} fill={p.ink} />);
const wisp = (x: number, y: number, h: number, c: string) => line(`M${x} ${-y}q5 ${-h / 6} 0 ${-h / 3}t0 ${-h / 3}t0 ${-h / 3}`, c, 2);
const shelf = (p: Paint, y: number, ...c: ReactNode[]) => all(block([MID, y - 0.055, BACK + 0.13], 1.18, 0.055, 0.27, p.body), at([MID, y, BACK + 0.13], ...c));
/** 圆牌子：先画里面的，再压一道斜杠 */
const sign = (p: Paint, where: P3, r: number, ...c: ReactNode[]) =>
  at(where, dot(0, 0, r, p.pale), <g transform={`scale(${r / 13})`}>{all(...c)}<path d="M-7.6 -7.6L7.6 7.6" stroke={RED} strokeWidth="2.8" /><circle r="11.6" fill="none" stroke={RED} strokeWidth="2.8" /></g>);
const cigarette = (p: Paint) => all(<path d="M-7.6 -0.6h10v2.8h-10zM3.4 -0.6h4v2.8h-4z" fill={p.ink} />, line('M-6 -2.6q-2.4 -2 0 -3.4t0 -2.8', p.ink, 1.2));

const SHIRT: [number, number][] = [[-0.075, 0.2], [0, 0.16], [0.075, 0.2], [0.14, 0.18], [0.28, 0.06], [0.2, -0.03], [0.145, 0.02], [0.15, -0.24], [-0.15, -0.24], [-0.145, 0.02], [-0.2, -0.03], [-0.28, 0.06], [-0.14, 0.18]];
const SOCK: [number, number][] = [[-0.04, 0.13], [0.04, 0.13], [0.04, 0], [0.1, -0.03], [0.14, -0.07], [0.1, -0.11], [0, -0.11], [-0.04, -0.03]];

const seat = (p: Paint, i: number) => {
  const [x, z] = SEATS[i];
  const c = [p.pop, p.pop2, p.pop, p.pale][i];
  return at([MID + x, 0.026, z], rect(0, -1, 46, 29, c, 13), line('M-22.4 -13q22 4 44.8 0', p.deep, 1.3));
};

const cat = (p: Paint, coat: number) => {
  const [fur, patch] = [[p.pop, p.pale], [p.ink, p.ink], [p.pale, p.pop], [p.ink, p.pale]][coat % 4];
  const face = fur === p.ink ? p.pale : p.ink;
  return at(
    [BED + 0.08, 0.535, 0.1],
    <g transform="scale(1.45)">
      {all(
        dot(3, 11, 24, fur, 13.5),
        patch === p.pop && dot(12, 19, 11, patch, 6),
        line('M26 -5q-4 4 -26 2', fur, 6.4),
        dot(-3, 3.4, 3.3, patch),
        <path d="M-24.5 -17l1 -9l6 4zM-9.5 -17l-1 -9l-6 4z" fill={fur} />,
        dot(-17, 14, 9.6, fur, 8.4),
        dot(-17, 11.4, 4.4, patch === p.pop ? fur : patch, 2.8),
        dot(-17, 13.2, 1, p.pop2),
        line('M-22.6 -15.6q1.6 1.8 3.2 0M-14.6 -15.6q1.6 1.8 3.2 0', face, 0.7),
      )}
    </g>,
  );
};

/* ---------- 整间 ---------- */

/** 书桌、灶台、床头柜的位置，和 furnish.ts 的 basics 一致 */
const DESK = W / 2 - 0.34;
const DESKTOP = 0.755;
const onCounter = (...c: ReactNode[]) => at([MID, COUNTER, BACK + 0.29], ...c);
const NIGHT: P3 = [-0.76, 0.475, BACK + 0.26];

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

  return all(
    // 墙、天花板、地
    <path d="M0 0h460v340H0z" fill={p.wall} />,
    tint('#0000001f', [L, H, F], [R, H, F], [R, H, BACK], [L, H, BACK]),
    tint('#00000014', [L, 0, F], [L, H, F], [L, H, BACK], [L, 0, BACK]),
    tint('#0000000d', [R, 0, F], [R, H, F], [R, H, BACK], [R, 0, BACK]),
    tint(p.floor, [L, 0, F], [R, 0, F], [R, 0, BACK], [L, 0, BACK]),
    ...Array.from({ length: 8 }, (_, i) => i % 2 === 0 && tint(p.tile, [L + (W * i) / 8, 0, F], [L + (W * (i + 1)) / 8, 0, F], [L + (W * (i + 1)) / 8, 0, BACK], [L + (W * i) / 8, 0, BACK])),

    // 窗和窗外
    at(
      [BED, wb, BACK],
      <clipPath id={mask}>{arch(0, 0, ww, wh, '#000')}</clipPath>,
      arch(0, 0, ww + 14, wh + 7, p.body),
      <g clipPath={`url(#${mask})`}>
        {all(
          rect(0, 0, ww, wh, sky.air),
          dot(ww * 0.14, wh * sky.high, 28, sky.disc),
          rect(-14, 0, 42, 44, sky.lights ? '#00000055' : '#00000030'),
          arch(30, 0, 34, 30, sky.lights ? '#00000044' : '#00000026'),
          sky.lights > 0 && all(...[[-24, 28], [-8, 28], [-24, 12]].map(([x, y]) => rect(x, y, 6, 8, '#ffd680'))),
        )}
      </g>,
      rect(0, 0, 3.5, wh, p.body),
      rect(0, -7, ww + 30, 7, p.body, 3),
    ),
    pick(smoke, () => at([BED + 0.4, wb, BACK + 0.12], wisp(11, 9, 50, p.pale), line('M4 -4l6 -3', p.pale, 2), <path d="M-8.5 -3.6h17l-1 3.6h-15z" fill={p.pop} />), () => at([BED + 0.4, wb, BACK + 0.12], plant(p, 0, 0, p.pop))),
    wake >= 0 &&
      (() => {
        const h = (wh + 10) * (1 - BLINDS[wake]) + 6;
        return at([BED, wt + 0.13, BACK + 0.15], rect(0, -h, ww + 14, h, p.soft), h > 50 && <path d={`M-40 ${h}a40 40 0 0 1 80 0z`} fill={p.body} />, rect(0, -5, ww + 20, 10, p.body, 5), rect(0, -h - 2, ww + 12, 3.6, p.deep, 1.8), line(`M0 ${h}v13`, p.ink, 0.8), dot(0, -h - 14, 2.2, p.pop));
      })(),

    // 门：门开多大，就露出多大一块撞色
    at(
      [DOORWAY, 0, BACK],
      arch(0, 0, dw + 17, dh + 8.5, p.body),
      arch(0, 0, dw, dh, social === 3 ? p.deep : p.pop2),
      <g transform={`translate(${dw / 2} 0) scale(${ajar.toFixed(3)} 1)`}>
        {all(
          arch(-dw / 2, 0, dw, dh, p.deep),
          <text x={-dw / 2} y="-141" textAnchor="middle" fontFamily="Door Face" fontWeight="700" fontSize="29" fill={p.soft}>
            {doorNumber(look.id)}
          </text>,
          social === 3 && all(rect(-dw + 10, 73, 15, 34, p.pop, 7), rect(-dw + 10, 82, 8, 2, p.pale)),
          dot(-dw + 10, 100, 4.4, p.pale),
        )}
      </g>,
    ),

    // 墙上
    pick(smoke, () => null, () => null, () => sign(p, [2.1, 1.5, BACK], 13, cigarette(p)), () => sign(p, [2.095, 1.5, BACK], 18.5, cigarette(p))),
    pets === 2 && sign(p, [-0.72, 1.78, BACK], 15, dot(0, -2.4, 3.8, p.ink, 3), ...[[-5.2, 1.6], [-1.8, 4.8], [2, 4.8], [5.4, 1.6]].map(([x, y]) => dot(x, y, 1.7, p.ink, 2.3))),
    sleep >= 0 &&
      at(
        [DOORWAY, 2.74, BACK],
        dot(0, 0, 30, p.pop),
        ...[0, 3, 6, 9].map((h) => dot(Math.round(Math.sin((h * Math.PI) / 6) * 24.5), Math.round(Math.cos((h * Math.PI) / 6) * 24.5), 1.3, p.pale)),
        <path d="M0 3v-17" stroke={p.pale} strokeWidth="3" strokeLinecap="round" transform={`rotate(${HOURS[sleep] * 30})`} />,
        <path d="M0 3v-23.5" stroke={p.pale} strokeWidth="1.8" strokeLinecap="round" transform={`rotate(${(HOURS[sleep] % 1) * 360})`} />,
        dot(0, 0, 2.6, p.pale),
      ),
    pick(
      drink,
      () => shelf(p, HIGH, ...[[p.deep, p.pale, 34], [p.pop, p.pale, 31], [p.pale, p.pop, 36], [p.leaf, p.pop2, 32], [p.pop2, p.ink, 28]].map(([c, l, h], i) => bottle(-47 + i * 12.5, 0, c as string, l as string, h as number)), ...[24, 35, 46].map((x) => goblet(x, 0, p.pale))),
      () => shelf(p, HIGH, bottle(-40, 0, p.pop, p.pale, 34), goblet(-23, 0, p.pale), goblet(-11, 0, p.pale), plant(p, 38, 0, p.pop2)),
      () => shelf(p, HIGH, ...[p.pale, p.pop, p.pop2].map((c, i) => mug(-42 + i * 15, 0, c)), plant(p, 36, 0, p.pale)),
      () => shelf(p, HIGH, line('M-14 -7q8 -1 9 -8', p.pop, 3.4), <circle cx="-35" cy="-9" r="5.6" fill="none" stroke={p.pop} strokeWidth="2.4" />, dot(-24, 8, 12, p.pop, 8.4), dot(-24, 17.6, 2.2, p.pop), bowl(10, 0, p.pale), rect(44, 0, 13, 17, p.pop2, 2)),
    ),
    pick(
      share,
      () => shelf(p, LOW, ...[p.pop, p.pale, p.pop2, p.pale].map((c, i) => mug(-46 + i * 14.5, 0, c)), dot(15, 10, 5.2, p.pop), dot(25, 10, 5.2, p.pop), dot(20, 13, 5.2, p.leaf), bowl(20, 0, p.pale), books(p, 45, 0, 3)),
      () => shelf(p, LOW, mug(-42, 0, p.pop), mug(-26, 0, p.pop2), bowl(6, 0, p.pale), books(p, 40, 0, 2), rect(32, 15, 11.5, 11.5, p.pop2), rect(47, 15, 11.5, 11.5, p.pop)),
      () => shelf(p, LOW, pot(p, -36, 0, p.pop2, 0.8), ...[0, 1, 2, 3].map((i) => rect(0, i * 2.4, 26, 2.2, i % 2 ? p.pop : p.pale, 1)), line('M36 -10l-3 -18M38 -10v-19M40 -10l3 -18', p.pale, 1.6), rect(38, 0, 12, 15, p.pop, 1.5)),
      () =>
        all(
          block([MID, LOW - 0.06, BACK + 0.14], 1.18, 0.46, 0.28, p.body),
          at([MID, LOW - 0.01, BACK + 0.28], ...[-1, 1].map((s) => all(rect(s * 27.5, 0, 52, 36, s < 0 ? p.pop : p.pop2, 5), <circle cx={s * 9} cy="-20" r="2.8" fill="none" stroke={p.pale} strokeWidth="1.6" />, rect(s * 9, 12.6, 7.5, 6.2, p.ink, 1.4)))),
        ),
    ),
    guests === 3 && all(line(`M${Array.from({ length: 31 }, (_, i) => pt(-2.22 + (i / 30) * 4.44, 3.33 - Math.abs(Math.sin((i / 30) * Math.PI * 3)) * 0.17, BACK).map(n1).join(' ')).join('L')}`, p.ink, 0.9), ...Array.from({ length: 31 }, (_, i) => at([-2.22 + (i / 30) * 4.44, 3.285 - Math.abs(Math.sin((i / 30) * Math.PI * 3)) * 0.17, BACK], dot(0, 0, 3.4, i % 2 ? '#ffe2ae' : p.pop2)))),

    // 留言板：红纸条一张就是一条底线
    panel(R, BOARD[1] - 0.4, BOARD[2], 1.12, 0.8, p.body),
    panel(R, BOARD[1] - 0.34, BOARD[2], 1.0, 0.68, p.soft),
    ...Array.from({ length: red }, (_, i) => panel(R, BOARD[1] + 0.125 - (i % 3) * 0.21, BOARD[2] - 0.36 + Math.floor(i / 3) * Math.min(0.24, 0.86 / Math.ceil(red / 3)), 0.2, 0.17, RED)),
    red < 4 && all(panel(R, BOARD[1] - 0.14, BOARD[2] + 0.28, 0.3, 0.4, p.deep), panel(R, BOARD[1] - 0.02, BOARD[2] + 0.28, 0.16, 0.18, p.pop2), panel(R, BOARD[1] - 0.26, BOARD[2], 0.18, 0.24, p.pale), panel(R, BOARD[1] - 0.18, BOARD[2], 0.09, 0.1, p.pop)),

    // 灶台
    block([MID, 0, BACK + 0.24], 0.96, 0.07, 0.4, p.ink),
    block([MID, 0.06, BACK + 0.27], 1.04, 0.74, 0.5, p.body),
    ribs([MID, 0.06, BACK + 0.52], 104, 73, 14),
    block([MID, 0.796, BACK + 0.29], 1.18, 0.065, 0.58, p.deep),
    pick(
      cook,
      () =>
        all(
          at([MID, 1.34, BACK + 0.05], rect(0, -1, 84, 2.2, p.deep, 1), ...[p.pop2, p.pale, p.pop2].map((c, i) => all(rect(12 + i * 12, -18, 1.8, 17, c), rect(12 + i * 12, -24, 7.5, 7.5, c, i === 1 ? 1.5 : 3.7)))),
          onCounter(wisp(-32, 24, 32, p.pale), pot(p, -32, 0, p.pop), pan(p, 2, 0), rect(40, 0, 28, 2.4, p.soft, 1), dot(35, 6.8, 4.5, p.pop), dot(45, 6.8, 4.5, p.pop)),
        ),
      () => onCounter(pot(p, -24, 0, p.pop), pan(p, 14, 0)),
      () => onCounter(rect(-22, 0, 46, 27, p.pale, 5), rect(-28, 4.5, 27, 18, p.ink, 4), dot(-6, 17, 3, p.pop), <path d="M38 -17a6 6 0 0 1 0 12" fill="none" stroke={p.ink} strokeWidth="2.6" />, <path d="M20 0l3 -20q7 -4 14 0l3 20z" fill={p.pop} />, dot(30, 23, 2, p.ink)),
      () => onCounter(<path d="M-29 -34a5 5 0 0 1 10 0" fill="none" stroke={p.ink} strokeWidth="1.8" />, rect(-24, 0, 30, 34, p.pop2, 0.6), dot(-24, 18, 7, p.pop), ...[10, 32].map((x) => all(line(`M${x + 1} -16l3 -12`, p.ink, 1.4), <path d={`M${x - 5} 0l-1.8 -15h13.6l-1.8 15z`} fill={p.pop} />, rect(x, 15, 14.6, 1.8, p.pale, 0.8)))),
    ),

    // 床
    at([BED, 0, BACK + 0.1], arch(0, 0, 134, 114, p.body)),
    block([BED, 0.02, -0.56], 1.02, 0.08, 1.8, p.ink),
    block([BED, 0.08, -0.54], 1.24, 0.24, 2.0, p.body),
    block([BED, 0.32, -0.54], 1.14, 0.17, 1.9, p.pale),
    at([BED, 0.5, -1.3], rect(0, 0, 100, 22, p.pale, 11), rect(-12, 0, 44, 29, p.deep, 6)),
    block([BED, 0.38, -0.2], 1.21, 0.15, 1.32, p.soft),
    drum([NIGHT[0], 0, NIGHT[2]], 0.19, 0.43, p.body),
    ribs([NIGHT[0], 0, NIGHT[2] + 0.1], 36, 43, 8),
    drum([NIGHT[0], 0.43, NIGHT[2]], 0.215, 0.045, p.body),
    wake >= 0 &&
      at(
        NIGHT,
        rect(0, 0, 36, 20, p.pop, 8),
        rect(0, 3, 30, 14, p.ink, 5),
        <text x="0" y="-7" textAnchor="middle" fontFamily="Door Face" fontWeight="700" fontSize="8.8" fill="#fff6e6">
          {ALARMS[wake]}
        </text>,
      ),
    pets === 0 && cat(p, seed),

    // 书桌：板、两根柱子，桌上的东西朝着椅子
    drum([DESK, 0, -0.42], 0.1, 0.7, p.body),
    drum([DESK, 0, 0.5], 0.1, 0.7, p.body),
    block([DESK, 0.69, 0.05], 0.62, 0.065, 1.44, p.body),
    study >= 0 && study < 2 && at([DESK + 0.02, DESKTOP, -0.34], books(p, 0, 0, study ? 3 : 6)),
    study >= 0 && study < 2 && all(block([DESK - 0.04, DESKTOP, 0.14], 0.26, 0.018, 0.38, p.pale), poly(p.pale, [DESK + 0.09, DESKTOP, -0.05], [DESK + 0.09, DESKTOP, 0.33], [DESK + 0.16, DESKTOP + 0.24, 0.33], [DESK + 0.16, DESKTOP + 0.24, -0.05]), poly(p.pop, [DESK + 0.12, DESKTOP + 0.16, 0], [DESK + 0.12, DESKTOP + 0.16, 0.14], [DESK + 0.13, DESKTOP + 0.2, 0.14], [DESK + 0.13, DESKTOP + 0.2, 0])),
    pick(
      study,
      () => at([DESK + 0.12, DESKTOP, 0.52], rect(0, 0, 17, 3, p.pop, 1.4), rect(0, 0, 3.6, 29, p.pop), <path d="M-15 -28a15 13 0 0 1 30 0z" fill={p.pop} />),
      () => null,
      () => all(at([DESK, DESKTOP, -0.24], books(p, 0, 0, 2)), at([DESK - 0.04, DESKTOP, 0.16], mug(0, 0, p.pop)), at([DESK + 0.06, DESKTOP, 0.5], plant(p, 0, 0, p.pop2))),
      () => all(drum([DESK + 0.12, DESKTOP, -0.02], 0.12, 0.05, p.pop2), panel(DESK + 0.13, DESKTOP + 0.07, -0.02, 0.7, 0.46, p.pop2), panel(DESK + 0.12, DESKTOP + 0.13, -0.02, 0.58, 0.34, p.ink), panel(DESK + 0.12, DESKTOP + 0.13, -0.02, 0.58, 0.07, p.leaf), panel(DESK + 0.12, DESKTOP + 0.22, 0.02, 0.14, 0.08, p.pop), at([DESK - 0.18, DESKTOP, 0.3], rect(0, 0, 14, 5, p.pop, 2.4))),
    ),
    // 椅子
    ...[[1.32, -0.05], [1.58, -0.05], [1.32, 0.2], [1.58, 0.2]].map(([x, z]) => drum([x, 0, z], 0.05, 0.38, p.deep)),
    at([1.25, 0.38, 0.02], rect(0, 0, 17, 44, p.deep, 6), rect(0, 0, 17, 44, LIT, 6)),
    drum([1.44, 0.36, 0.08], 0.235, 0.09, p.deep),

    // 地毯和围着坐的人
    disc([MID, 0.02, 0.44], 0.98, p.soft),
    disc([MID - 0.1, 0.02, 0.44], 0.74, p.body),
    disc([MID - 0.2, 0.02, 0.44], 0.46, seed % 2 ? p.deep : p.soft),
    guests > 1 && all(seat(p, 3), seat(p, 2)),
    guests > 0 && all(drum([MID, 0.026, 0.44], 0.12, 0.28, p.deep), drum([MID, 0.3, 0.44], 0.32, 0.055, p.deep)),
    (guests === 1 || guests === 2) && at([MID, 0.35, 0.44], mug(-11, 1, p.pop2), mug(10, -2, p.pale)),
    guests === 3 && at([MID, 0.35, 0.44], ...[-15, -9, -3].map((x) => <path d={`M${x} 6h7l2 -5h-7z`} fill={p.pale} stroke={p.deep} strokeWidth="0.4" />), ...[p.pop, p.ink, p.pop2].map((c, i) => all(rect(-2 + i * 8.5, 0, 6.8, 7 - i * 1.2, c, 0.6), rect(-2 + i * 8.5, 2, 6.8, 1.2, p.pale)))),
    guests > 0 && seat(p, 1),
    guests >= 0 && seat(p, 0),

    // 地上
    pick(
      pets,
      () => null,
      () => all(at([-1.12, 0, 1.14], dot(0, 9, 29, p.pop2, 13), dot(0, 12.5, 14, DIM, 5), dot(0, 11.5, 12, p.pale, 3.6)), at([-0.7, 0, 1.26], dot(0, 5.8, 5.8, p.pop))),
      () => null,
      () => all(drum([-1.12, 0, 1.14], 0.15, 0.56, p.pale), at([-1.12, 0, 1.29], ...Array.from({ length: 6 }, (_, i) => line(`M-13 ${-10 - i * 4}q13 3 26 0`, p.body, 0.9))), disc([-1.12, 0.565, 1.14], 0.09, p.pop)),
    ),
    pick(
      clean,
      () => all(drum([1.3, 0.012, 1.12], 0.2, 0.085, p.pale), disc([1.3, 0.11, 1.12], 0.075, p.pop)),
      () => all(drum([1.3, 0, 1.12], 0.21, 0.32, p.pop2), ribs([1.3, 0, 1.22], 41, 31, 9), at([1.3, 0.3, 1.14], ...[p.pale, p.pop, p.pale].map((c, i) => rect((i - 1) * 0.8, 1 + i * 6.6, 31, 7, c, 3)))),
      () => all(lay(SHIRT, 1.3, 1.12, 0.5, p.pop), lay(SOCK, 0.8, 1.32, 0.4, p.pale), lay(SOCK, 1.75, 0.9, -1.1, p.pale)),
      () =>
        all(
          lay(SHIRT, 0.88, 0.92, 1.9, p.ink), lay(SHIRT, 1.25, 1.14, 0.5, p.pop), lay(SHIRT, 1.6, 1.0, -0.7, p.pop2), lay(SOCK, 0.75, 1.38, 0.9, p.pale), lay(SOCK, 1.82, 1.32, -0.6, p.pale),
          // 披萨盒和纸团
          poly(p.pop2, [-0.1, 0.03, 1.02], [0.32, 0.03, 1.02], [0.24, 0.36, 0.9], [-0.16, 0.36, 0.9]), tint(DIM, [-0.1, 0.03, 1.02], [0.32, 0.03, 1.02], [0.24, 0.36, 0.9], [-0.16, 0.36, 0.9]),
          block([0.12, 0, 1.24], 0.42, 0.045, 0.42, p.pop2), disc([0.12, 0.05, 1.24], 0.165, p.pale), ...[[0.05, 1.2], [0.18, 1.18], [0.16, 1.32], [0.03, 1.3]].map(([x, z]) => disc([x, 0.052, z], 0.032, p.pop)),
          ...[[-1.05, 1.24], [-0.82, 1.4], [-0.58, 1.27], [-0.36, 1.38], [-0.22, 1.26]].map(([x, z]) => at([x, 0, z], <path d="M-5 -2l2 -6l5 -2l4 4l-1 5l-6 2z" fill={p.pale} stroke="#00000022" strokeWidth="0.6" />)),
        ),
    ),
    pick(
      music,
      () => all(drum([-1.86, 0, 1.0], 0.19, 0.25, p.pop2), at([-1.86, 0.25, 1.0], line('M0 0v-60M-19 -44v-14M-19 -34q0 6 19 6M20 -56v-16M20 -46q0 6 -20 6', p.leaf, 11), rect(0, -1, 17, 61, p.leaf, 8))),
      () => all(drum([-1.88, 0, 1.0], 0.19, 0.44, p.body), ribs([-1.88, 0, 1.1], 37, 44, 8), at([-1.88, 0.45, 1.0], dot(0, 12, 12, p.pale), line('M-14.5 -13a14.5 14.5 0 0 1 29 0', p.pop, 3.6), rect(-13, 5, 7, 15, p.pop, 3), rect(13, 5, 7, 15, p.pop, 3))),
      () =>
        all(
          block([-1.84, 0.02, 1.0], 0.62, 0.41, 0.44, p.body),
          at([-1.84, 0.02, 1.22], rect(0, 5, 52, 31, p.deep), ...Array.from({ length: 13 }, (_, i) => rect(-22.8 + i * 3.8, 5, 3.4, 28 - ((i * 3) % 4), [p.pop, p.pale, p.deep, p.pop2, p.ink, p.soft][(i * 5) % 6]))),
          block([-1.84, 0.43, 1.0], 0.5, 0.06, 0.38, p.pop), disc([-1.89, 0.5, 1.0], 0.17, p.ink), disc([-1.89, 0.505, 1.0], 0.058, p.pop2),
          line(`M${pt(-1.66, 0.52, 0.89).map(n1).join(' ')}L${pt(-1.76, 0.52, 1.06).map(n1).join(' ')}`, p.pale, 1.8),
        ),
      () =>
        all(
          block([-1.98, 0, 0.84], 0.5, 0.44, 0.24, p.ink),
          at([-1.98, 0, 0.96], rect(0, 4, 41, 28, p.deep, 3), ...[0, 1, 2].map((i) => dot(-12 + i * 7.5, 38, 1.8, p.pale))),
          at(
            [-1.62, 0.01, 1.08],
            <g transform="rotate(-3)">
              <path d="M0 0c23 0 27 -19 17 -28c-5 -5 2 -17 -8 -21c-4 -1.500 -14 -1.500 -18 0c-10 4 -3 16 -8 21c-10 9 -6 28 17 28z" fill={p.pop} />
              {all(dot(0, 31, 5.8, p.ink), rect(0, 43, 5.4, 54, p.ink), rect(0, 14, 14, 3, p.ink, 1), rect(0, 95.5, 9, 15, p.pop, 1.5), line('M-1.2 -15v-86M1.2 -15v-86', p.pale, 0.5), ...[99, 103, 107].flatMap((y) => [dot(-5.6, y, 1.3, p.pale), dot(5.6, y, 1.3, p.pale)]))}
            </g>,
          ),
        ),
    ),

    // 天黑了整间压暗一点，灯还亮着
    sleep > 2 && <path d="M0 0h460v340H0z" fill="#0a1030" opacity={sleep === 3 ? 0.14 : 0.2} />,
    at(LAMP, line('M0 -24v-28', p.ink, 1.2), rect(0, 22, 15, 5, p.deep, 2), dot(0, 0, 25, p.pale), sleep > 2 && dot(0, 0, 25, '#ffdca8aa')),
  );
}

export function Flat({ look, style }: { look: Look; style?: CSSProperties }) {
  const mask = useId();
  return (
    <svg className="flat" viewBox="0 0 460 340" style={style} aria-hidden="true">
      {draw(look, mask)}
    </svg>
  );
}
