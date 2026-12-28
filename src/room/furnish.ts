import * as THREE from 'three';
import type { Habit } from '../engine/habits';
import { BED, BOARD, D, DOORWAY, H, MID, W } from './frame';
import {
  arch, ball, box, column, crumple, cut, cyl, drawn, drum, fluted, glass, glow, group, lay, mat, pill, plane, printed, put, ring, rng, rope, tablet, turned,
} from './kit';
import type { Paint } from './paints';

/**
 * 当舞台布景来做，不装真：
 * 房子和大件家具都是墙的颜色，只分深浅；你的答案才用撞色（p.pop、p.pop2）和白（p.pale）。
 * 东西沿三条竖线对齐：床和窗、灶台和吊灯、门和钟。造型只用拱、圆柱、厚板这几样。
 */

/** 底线专用的红，八种墙漆都一样 */
const RED = '#d5341c';
const BACK = -D / 2;

/** 门洞、窗洞在后墙上的位置：[左, 右, 下, 上]，上面都是半圆 */
export const DOOR = [DOORWAY - 0.43, DOORWAY + 0.43, 0, 2.16] as const;
export const WINDOW = [BED - 0.56, BED + 0.56, 1.34, 2.86] as const;

type P3 = [number, number, number];

/* ---------- 房子本身 ---------- */

/** 拱形的框：外面一圈减掉里面一圈，下面敞着 */
const archBand = (w: number, h: number, band: number, depth: number, m: THREE.Material) => {
  const s = new THREE.Shape();
  const [a, b] = [w / 2 + band, w / 2];
  const y = h - w / 2;
  s.moveTo(-a, 0);
  s.lineTo(-a, y);
  s.absarc(0, y, a, Math.PI, 0, true);
  s.lineTo(a, 0);
  s.lineTo(b, 0);
  s.lineTo(b, y);
  s.absarc(0, y, b, 0, Math.PI, false);
  s.lineTo(-b, 0);
  s.closePath();
  return cut(s, depth, m, 0.014);
};

export function shell(p: Paint) {
  const g = new THREE.Group();
  const T = 0.16;
  // 墙都往外多出一截，互相压住，墙角才不漏光
  const o = 0.3;
  const wall = new THREE.MeshStandardMaterial({ color: p.wall, roughness: 0.94, shadowSide: THREE.DoubleSide });

  const face = new THREE.Shape();
  face.moveTo(-W / 2 - o, -0.01);
  face.lineTo(W / 2 + o, -0.01);
  face.lineTo(W / 2 + o, H + o);
  face.lineTo(-W / 2 - o, H + o);
  for (const [l, r, b, t] of [DOOR, WINDOW]) {
    const x = (l + r) / 2;
    const w = (r - l) / 2;
    const hole = new THREE.Path();
    hole.moveTo(l, b);
    hole.lineTo(l, t - w);
    hole.absarc(x, t - w, w, Math.PI, 0, true);
    hole.lineTo(r, b);
    face.holes.push(hole);
  }
  const back = new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: T, bevelEnabled: false, curveSegments: 40 }), wall);
  put(back, [0, 0, BACK - T]);
  const side = (x: number) => put(new THREE.Mesh(new THREE.BoxGeometry(o, H + o, D + o), wall), [x, (H + o) / 2, -o / 2]);
  const roof = put(new THREE.Mesh(new THREE.BoxGeometry(W + o * 2, o, D + o), wall), [0, H + o / 2, -o / 2]);

  // 大块地砖，两色只差一点
  const tiles = drawn(256, 256, (c) => {
    c.fillStyle = p.floor;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = p.tile;
    c.fillRect(0, 0, 128, 128);
    c.fillRect(128, 128, 128, 128);
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(4, 4.17);
  const floor = put(new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D + 1.6), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.42 })), [0, -0.06, -0.8]);
  for (const m of [back, side(-W / 2 - o / 2), side(W / 2 + o / 2), floor, roof]) {
    m.receiveShadow = true;
    m.castShadow = m !== floor;
    g.add(m);
  }

  const trim = mat(p.body, 'satin');
  const [dl, dr, , dt] = DOOR;
  const [wl, wr, wb, wt] = WINDOW;
  g.add(
    put(archBand(dr - dl, dt, 0.085, 0.05, trim), [DOORWAY, 0, BACK - 0.005]),
    put(archBand(wr - wl, wt - wb, 0.07, 0.05, trim), [BED, wb, BACK - 0.005]),
    put(box(wr - wl + 0.3, 0.07, 0.26, trim, 0.034), [BED, wb - 0.035, BACK + 0.09]),
    // 窗只留一根竖梃
    put(box(0.035, wt - wb, 0.04, trim, 0.012), [BED, (wb + wt) / 2, BACK - 0.1]),
  );

  // 门外：开多大的门，就露出多大一块撞色
  const hall = new THREE.MeshStandardMaterial({ color: p.pop2, emissive: p.pop2, emissiveIntensity: 0.62 });
  g.add(
    put(plane(1.9, H, hall), [DOORWAY, H / 2, BACK - 1.45]),
    put(plane(1.4, H, hall), [DOORWAY + 0.8, H / 2, BACK - 0.8], [0, -Math.PI / 2, 0]),
    put(plane(1.4, H, hall), [DOORWAY - 0.85, H / 2, BACK - 0.8], [0, Math.PI / 2, 0]),
    put(plane(1.7, 1.5, hall), [DOORWAY, H - 0.6, BACK - 0.8], [Math.PI / 2, 0, 0]),
  );
  return g;
}

/** 谁家都有的：床、床头柜、灶台、桌椅、地毯 */
export function basics(p: Paint, seed: number) {
  const g = new THREE.Group();
  const body = mat(p.body, 'satin');
  const deep = mat(p.deep, 'satin');
  const soft = mat(p.soft);
  const pale = mat(p.pale);
  const ink = mat(p.ink);

  // 床：拱形床头正对着窗
  g.add(
    put(cut(arch(1.34, 1.14, new THREE.Shape()), 0.12, body, 0.04), [BED, 0, BACK + 0.01]),
    put(box(1.02, 0.08, 1.8, ink), [BED, 0.04, -0.56]),
    put(box(1.24, 0.24, 2.0, body, 0.07), [BED, 0.2, -0.54]),
    put(box(1.14, 0.2, 1.9, pale, 0.085), [BED, 0.4, -0.54]),
    put(box(1.21, 0.17, 1.32, soft, 0.08), [BED, 0.455, -0.2]),
    put(box(1.22, 0.075, 0.24, pale, 0.036), [BED, 0.525, -0.78]),
    put(pill(0.115, 0.74, pale), [BED, 0.6, -1.34], [0, 0, Math.PI / 2]),
    put(box(0.44, 0.3, 0.13, deep, 0.062), [BED - 0.12, 0.66, -1.16], [-0.42, 0.12, 0.05]),
  );

  // 床头柜：一截带棱的柱子
  g.add(put(column(0.19, 0.44, 20, body), [NIGHT[0], 0, NIGHT[2]]), put(drum(0.215, 0.045, body, 0.02), [NIGHT[0], 0.43, NIGHT[2]]));

  // 灶台：正面一排圆棱，上面一块厚板
  g.add(
    put(box(0.96, 0.07, 0.4, ink), [MID, 0.035, BACK + 0.24]),
    put(fluted(1.04, 0.74, 0.5, 14, body), [MID, 0.06, BACK + 0.27]),
    put(lay(tablet(1.18, 0.58, 0.07), 0.065, deep, 0.018), [MID, 0.796, BACK + 0.29]),
  );

  // 桌子：一块跑道形的厚板，两根粗柱子
  g.add(put(lay(tablet(0.62, 1.44, 0.3), 0.065, body, 0.022), [DESK, 0.69, 0.05]), put(drum(0.1, 0.7, body, 0.02), [DESK, 0, -0.42]), put(drum(0.1, 0.7, body, 0.02), [DESK, 0, 0.5]));

  // 椅子：四条粗腿，一圈靠背
  const hug = new THREE.Shape();
  const sweep = 1.25;
  hug.absarc(0, 0, 0.26, Math.PI - sweep, Math.PI + sweep, false);
  hug.absarc(0, 0, 0.19, Math.PI + sweep, Math.PI - sweep, true);
  g.add(
    put(group(put(drum(0.235, 0.1, deep, 0.045), [0, 0.36, 0]), put(lay(hug, 0.4, deep, 0.03), [0, 0.4, 0]), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => put(drum(0.05, 0.4, deep, 0.02), [x * 0.135, 0, z * 0.135]))), [1.44, 0, 0.08], [0, -0.12, 0]),
  );

  const rug = new THREE.MeshStandardMaterial({ map: rugArt(p, seed), roughness: 1 });
  g.add(put(cyl(0.98, 0.985, 0.026, rug, 96), [MID, 0.013, 0.44], [0, -0.35, 0]));
  return g;
}
/** 床头柜顶上、书桌中线 */
const NIGHT: P3 = [-0.76, 0.475, BACK + 0.26];
const DESK = W / 2 - 0.34;
const DESKTOP = 0.755;
const COUNTER = 0.861;

/** 每家的地毯不一样：偏心圆、对半错开、四分之一圆、宽条。只用墙的同色 */
export const rugArt = (p: Paint, seed: number) =>
  drawn(1024, 1024, (c) => {
    const disc = (x: number, y: number, r: number, color: string, a = 0, b = Math.PI * 2) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, a, b);
      c.fill();
    };
    c.fillStyle = p.soft;
    c.fillRect(0, 0, 1024, 1024);
    if (seed % 4 === 0) {
      disc(512, 512, 430, p.body);
      disc(440, 512, 330, p.soft);
      disc(368, 512, 220, p.deep);
    } else if (seed % 4 === 1) {
      c.fillStyle = p.body;
      c.fillRect(0, 0, 1024, 512);
      disc(330, 512, 250, p.soft, Math.PI, 0);
      disc(694, 512, 250, p.deep, 0, Math.PI);
    } else if (seed % 4 === 2) {
      const q = 256;
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const k = (x + y * 3) % 4;
          disc((x + (k % 2)) * q, (y + (k >> 1)) * q, q * 0.98, (x + y) % 2 ? p.deep : p.body, [0, Math.PI / 2, -Math.PI / 2, Math.PI][k], [0, Math.PI / 2, -Math.PI / 2, Math.PI][k] + Math.PI / 2);
        }
    } else {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? p.deep : p.body;
        c.fillRect(110 + i * 230, 0, 110, 1024);
      }
    }
  });

/** 留言板：版画是摆设，红纸条一张就是一条底线 */
export const board = (p: Paint, lines: number, seed: number) => {
  const r = rng(seed);
  const g = group(cut(tablet(1.12, 0.8, 0.12), 0.05, mat(p.body, 'satin'), 0.02), put(cut(tablet(1.0, 0.68, 0.075), 0.012, mat(p.soft), 0.004), [0, 0, 0.044]));
  const pin = (o: THREE.Object3D, x: number, y: number, top: number) => {
    g.add(put(group(o, put(ball(0.016, mat(p.ink, 'gloss')), [0, top, 0.01])), [x, y, 0.06], [0, 0, (r() - 0.5) * 0.12]));
  };
  // 小版画：一个圆、一道山
  const print = (w: number, h: number, i: number) => {
    const [paper, sun, hill] = [[p.pale, p.pop, p.deep], [p.pop2, p.pale, p.pop], [p.deep, p.pop2, p.soft]][(seed + i) % 3];
    const art = drawn(192, 256, (c) => {
      c.fillStyle = paper;
      c.fillRect(0, 0, 192, 256);
      c.fillStyle = sun;
      c.beginPath();
      c.arc(96, 100, 52, 0, 7);
      c.fill();
      c.fillStyle = hill;
      c.beginPath();
      c.arc(i % 2 ? 40 : 150, 270, 120, 0, 7);
      c.fill();
    });
    return put(plane(w, h, new THREE.MeshStandardMaterial({ map: art, roughness: 0.8 })), [0, 0, 0.003]);
  };
  // 红纸条从左边排起；版画往右让，纸条太多就不挂了
  const cols = Math.ceil(lines / 3);
  const step = Math.min(0.24, 0.86 / Math.max(cols, 1));
  for (let i = 0; i < lines; i++) pin(box(0.2, 0.17, 0.006, mat(RED), 0.002), -0.36 + Math.floor(i / 3) * step, 0.21 - (i % 3) * 0.21, 0.055);
  if (cols < 2) pin(print(0.3, 0.4, 0), 0.28, 0.06, 0.165);
  if (cols < 2) pin(print(0.18, 0.24, 1), 0.0, -0.14, 0.09);
  if (!cols) pin(box(0.17, 0.22, 0.004, mat(p.pale), 0.001), -0.3, 0.1, 0.08);
  return put(g, BOARD, [0, -Math.PI / 2, 0]);
};

/** 吊灯单独拿出来，天黑了要亮 */
export function pendant(p: Paint, shade: THREE.MeshStandardMaterial) {
  const lamp = ball(0.25, shade);
  lamp.castShadow = false;
  return put(group(lamp, put(cyl(0.006, 0.006, 0.6, mat(p.ink)), [0, 0.5, 0]), put(drum(0.075, 0.05, mat(p.deep, 'satin')), [0, 0.225, 0])), LAMP);
}
export const LAMP: P3 = [MID, 2.86, 0.1];

/* ---------- 十二件事，每个答案一样东西 ---------- */

export interface Whose {
  p: Paint;
  door: string;
  coat: number;
}
type Make = (o: Whose) => THREE.Object3D;

const bottle = (color: string, label: string, h: number, r = 0.046) =>
  group(
    turned([[0, 0], [r - 0.006, 0], [r, 0.008], [r, h * 0.56], [r * 0.86, h * 0.64], [0.018, h * 0.76], [0.016, h * 0.97], [0.021, h * 0.97], [0.021, h], [0, h]], mat(color, 'gloss')),
    put(cyl(r + 0.001, r + 0.001, h * 0.24, mat(label)), [0, h * 0.32, 0]),
  );
const goblet = (m: THREE.Material) => turned([[0, 0], [0.036, 0], [0.036, 0.006], [0.006, 0.012], [0.006, 0.08], [0.034, 0.105], [0.042, 0.14], [0.034, 0.18]], m);
const mug = (color: string) => group(drum(0.05, 0.1, mat(color, 'satin'), 0.014), put(cyl(0.04, 0.04, 0.002, mat('#00000033')), [0, 0.1, 0]), put(ring(0.028, 0.01, mat(color, 'satin')), [0.055, 0.052, 0]));
const bowl = (color: string) => turned([[0, 0], [0.05, 0], [0.055, 0.008], [0.14, 0.085], [0.13, 0.088], [0.05, 0.02], [0, 0.02]], mat(color, 'satin'));
/** 球形的盆栽 */
const topiary = (p: Paint, pot: string, s = 1) => put(group(drum(0.075, 0.12, mat(pot, 'satin'), 0.02), put(cyl(0.01, 0.01, 0.1, mat(p.deep)), [0, 0.16, 0]), put(ball(0.115, mat(p.leaf)), [0, 0.28, 0])), [0, 0, 0], [0, 0, 0], s);
/** 带两只胳膊的仙人掌 */
const cactus = (p: Paint, pot: string) => {
  const m = mat(p.leaf);
  const arm = (s: number, y: number, len: number) =>
    group(rope([[0, y, 0], [s * 0.13, y, 0], [s * 0.19, y + 0.03, 0], [s * 0.2, y + 0.1, 0]], 0.052, m, 24), put(pill(0.052, len, m), [s * 0.2, y + 0.1 + len / 2, 0]));
  return group(drum(0.2, 0.26, mat(pot, 'satin'), 0.05), put(cyl(0.165, 0.165, 0.01, mat(p.deep)), [0, 0.258, 0]), put(pill(0.09, 0.6, m), [0, 0.6, 0]), arm(-1, 0.5, 0.12), arm(1, 0.62, 0.16));
};
const book = (w: number, h: number, d: number, color: string, page: string) => group(box(w, h, d, mat(color), 0.008), put(box(w - 0.014, h - 0.014, d, mat(page), 0.003), [0.01, 0, 0.004]));
const books = (p: Paint, n: number, s = 1) => {
  const colors = [p.pop, p.pale, p.deep, p.pop2, p.soft, p.ink];
  let y = 0;
  return put(
    group(
      ...Array.from({ length: n }, (_, i) => {
        const h = 0.036 + ((i * 7) % 3) * 0.012;
        y += h;
        return put(book(0.23 - ((i * 5) % 3) * 0.018, h, 0.17, colors[i % 6], p.pale), [((i * 3) % 4) * 0.008, y - h / 2, 0], [0, ((i * 5) % 7) * 0.07 - 0.2, 0]);
      }),
    ),
    [0, 0, 0], [0, 0, 0], s,
  );
};
/** 一缕烟或热气：一根弯弯的线，不是一团雾 */
const wisp = (color: string, h: number, r = 0.008) =>
  rope(Array.from({ length: 9 }, (_, i): P3 => [Math.sin((i / 8) * Math.PI * 2.5) * (0.02 + (i / 8) * 0.03), (i / 8) * h, 0]), r, mat(color), 60);
/** 圆牌子：一道斜杠，中间画什么由 draw 决定 */
const sign = (p: Paint, r: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const art = drawn(512, 512, (c) => {
    c.scale(2, 2);
    c.fillStyle = p.pale;
    c.fillRect(0, 0, 256, 256);
    c.save();
    draw(c);
    c.restore();
    c.strokeStyle = RED;
    c.lineWidth = 30;
    c.beginPath();
    c.arc(128, 128, 110, 0, 7);
    c.moveTo(50, 50);
    c.lineTo(206, 206);
    c.stroke();
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.985, 64), new THREE.MeshStandardMaterial({ map: art, roughness: 0.5 }));
  disc.receiveShadow = true;
  return group(put(drum(r, 0.04, mat(RED, 'satin'), 0.012), [0, 0, 0], [Math.PI / 2, 0, 0]), put(disc, [0, 0, 0.0412]));
};
const cigarette = (ink: string) => (c: CanvasRenderingContext2D) => {
  c.fillStyle = ink;
  c.fillRect(52, 118, 100, 26);
  c.fillRect(160, 118, 40, 26);
  c.strokeStyle = ink;
  c.lineWidth = 11;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(66, 104);
  c.bezierCurveTo(44, 86, 86, 78, 66, 58);
  c.stroke();
};
const paw = (ink: string) => (c: CanvasRenderingContext2D) => {
  c.fillStyle = ink;
  for (const [x, y, a, b] of [[128, 152, 38, 31], [76, 112, 17, 23], [110, 80, 17, 23], [148, 80, 17, 23], [182, 112, 17, 23]]) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, 7);
    c.fill();
  }
};

/** 团成一团睡的猫 */
const cat = (p: Paint, coat: number) => {
  const [fur, patch] = [[p.pop, p.pale], [p.ink, p.ink], [p.pale, p.pop], [p.ink, p.pale]][coat % 4];
  const f = mat(fur);
  const q = mat(patch);
  // 嘴边只用白的或者跟身上一样，撞色会像鸭子
  const muzzle = mat(patch === p.pop ? fur : patch);
  const line = mat(fur === p.ink ? p.pale : p.ink);
  const ear = (x: number) => put(cyl(0, 0.038, 0.07, f, 32), [x, 0.078, 0], [0, 0, x * -4], [1, 1, 0.6]);
  const head = group(
    put(ball(0.09, f), [0, 0, 0], [0, 0, 0], [1.08, 0.92, 0.95]),
    put(ball(0.04, muzzle), [0, -0.026, 0.062], [0, 0, 0], [1.2, 0.72, 0.8]),
    put(ball(0.01, mat(p.pop2)), [0, -0.006, 0.095]),
    ear(-0.052),
    ear(0.052),
    ...[-0.038, 0.038].map((x) => put(ring(0.016, 0.0036, line, Math.PI), [x, 0.012, 0.079], [0, 0, Math.PI])),
  );
  return group(
    put(ball(0.2, f), [0.02, 0.1, 0], [0, 0, 0], [1.2, 0.68, 0.9]),
    put(head, [-0.15, 0.12, 0.12], [0.1, -0.2, 0.1]),
    rope([[0.24, 0.05, 0.02], [0.22, 0.042, 0.14], [0.1, 0.042, 0.21], [-0.02, 0.042, 0.215]], 0.033, f),
    put(ball(0.0335, q), [-0.03, 0.042, 0.215]),
    ...(patch === p.pop ? [put(ball(0.1, q), [0.1, 0.165, 0.03], [0, 0, -0.25], [1.15, 0.72, 1.1])] : []),
  );
};

/** 墙上最大的一样东西：一整块撞色，两根粗针 */
const clock = (p: Paint, hour: number) => {
  const hand = (len: number, w: number, a: number) => put(group(put(box(w, len, 0.012, mat(p.pale), 0.006), [0, len / 2 - 0.03, 0])), [0, 0, 0.068], [0, 0, -a]);
  return group(
    put(drum(0.3, 0.06, mat(p.pop, 'satin'), 0.024), [0, 0, 0], [Math.PI / 2, 0, 0]),
    ...[0, 3, 6, 9].map((h) => put(cyl(0.013, 0.013, 0.006, mat(p.pale)), [Math.sin((h * Math.PI) / 6) * 0.245, Math.cos((h * Math.PI) / 6) * 0.245, 0.06], [Math.PI / 2, 0, 0])),
    hand(0.17, 0.03, (hour * Math.PI) / 6),
    hand(0.235, 0.018, (hour % 1) * Math.PI * 2),
    put(drum(0.026, 0.022, mat(p.pale), 0.008), [0, 0, 0.06], [Math.PI / 2, 0, 0]),
  );
};

/** 卷帘：起得越晚，放得越低 */
const blind = (p: Paint, open: number) => {
  const [l, r, b, t] = WINDOW;
  const w = r - l + 0.2;
  const h = (t - b + 0.1) * (1 - open) + 0.06;
  const m = mat(p.soft);
  const all = group(
    put(pill(0.05, w - 0.02, mat(p.body, 'satin')), [BED, t + 0.13, BACK + 0.11], [0, 0, Math.PI / 2]),
    put(box(w - 0.06, h, 0.008, m, 0.002), [BED, t + 0.13 - h / 2, BACK + 0.15]),
    put(pill(0.018, w - 0.08, mat(p.deep, 'satin')), [BED, t + 0.13 - h, BACK + 0.15], [0, 0, Math.PI / 2]),
    put(cyl(0.004, 0.004, 0.12, mat(p.ink)), [BED, t + 0.05 - h, BACK + 0.155]),
    put(ball(0.022, mat(p.pop, 'satin')), [BED, t - 0.02 - h, BACK + 0.155]),
  );
  // 放下来的帘子上露出半个圆
  if (h > 0.5) all.add(put(new THREE.Mesh(new THREE.CircleGeometry(0.4, 64, 0, Math.PI), mat(p.body)), [BED, t + 0.15 - h, BACK + 0.1555]));
  // 换答案时帘子不跟着弹
  all.userData.still = true;
  return all;
};

const alarm = (p: Paint, time: string) => {
  const face = new THREE.MeshStandardMaterial({
    color: '#111',
    roughness: 0.3,
    emissive: '#ffffff',
    emissiveMap: printed(time, { w: 512, h: 256, size: 178, ink: '#fff6e6', bg: p.ink }),
    emissiveIntensity: 1,
  });
  return group(put(cut(tablet(0.36, 0.2, 0.09), 0.13, mat(p.pop, 'satin'), 0.02), [0, 0.1, -0.065]), put(cut(tablet(0.3, 0.14, 0.06), 0.004, mat(p.ink), 0), [0, 0.1, 0.064]), put(plane(0.25, 0.125, face), [0, 0.1, 0.0695]));
};

const pot = (p: Paint, color: string, r = 0.15, h = 0.14) =>
  group(
    drum(r, h, mat(color, 'satin'), 0.035),
    put(drum(r + 0.008, 0.028, mat(color, 'satin'), 0.012), [0, h - 0.004, 0]),
    put(drum(0.026, 0.035, mat(p.pale), 0.012), [0, h + 0.022, 0]),
    ...[-1, 1].map((s) => put(ring(0.03, 0.012, mat(color, 'satin')), [s * (r + 0.012), h * 0.7, 0], [Math.PI / 2, 0, 0])),
  );
const pan = (p: Paint) => group(turned([[0, 0], [0.12, 0], [0.15, 0.042], [0.14, 0.042], [0.112, 0.012], [0, 0.012]], mat(p.ink, 'satin')), put(pill(0.015, 0.2, mat(p.pop2)), [0.26, 0.036, 0], [0, 0, Math.PI / 2]));

/** 上下两层厚板 */
const LOW = 1.5;
const HIGH = 2.08;
const shelfBoard = (p: Paint, y: number) => put(lay(tablet(1.18, 0.27, 0.13), 0.055, mat(p.body, 'satin'), 0.018), [MID, y - 0.055, BACK + 0.13]);
const onShelf = (o: THREE.Object3D, x: number, y: number, turn = 0) => put(o, [MID + x, y, BACK + 0.13], [0, turn, 0]);

const table = (p: Paint, cards: boolean) => {
  const top = 0.33;
  const g = group(drum(0.12, 0.3, mat(p.deep, 'satin'), 0.02), put(drum(0.32, 0.055, mat(p.deep, 'satin'), 0.026), [0, top - 0.055, 0]));
  if (cards) {
    // PoCow 的牌和筹码
    for (let i = 0; i < 5; i++) g.add(put(box(0.075, 0.003, 0.105, mat(i === 4 ? p.ink : p.pale), 0.001), [-0.11 + i * 0.05, top + 0.004 + i * 0.002, 0.11], [0, 0.28 - i * 0.14, 0]));
    [p.pop, p.ink, p.pop2].forEach((c, i) => g.add(...Array.from({ length: 6 - i }, (_, k) => put(cyl(0.034, 0.034, 0.012, mat(k % 2 ? p.pale : c)), [-0.02 + i * 0.085, top + 0.008 + k * 0.0125, -0.11]))));
  } else g.add(put(mug(p.pale), [0.1, top, 0.04], [0, 0.6, 0]), put(mug(p.pop2), [-0.11, top, -0.05], [0, 2.4, 0]));
  return g;
};

/** 圆墩子，来一个人添一个 */
const SEATS: [number, number][] = [[-0.62, 0.8], [0.6, 0.86], [0.68, 0.06], [-0.66, 0.02]];
const seats = (p: Paint, n: number) =>
  SEATS.slice(0, n).map(([x, z], i) => {
    const c = [p.pop, p.pop2, p.pop, p.pale][i];
    return put(group(drum(0.225, 0.25, mat(c), 0.1), put(ring(0.224, 0.007, mat(p.deep)), [0, 0.125, 0], [Math.PI / 2, 0, 0])), [MID + x, 0.026, z]);
  });
const fairyLights = (p: Paint) => {
  const pts: P3[] = Array.from({ length: 31 }, (_, i) => {
    const t = i / 30;
    return [-2.22 + t * 4.44, 3.33 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.17, BACK + 0.05];
  });
  return group(
    rope(pts, 0.006, mat(p.ink), 160),
    ...pts.map((q, i) => {
      const b = put(ball(0.034, glow(i % 2 ? '#ffe2ae' : p.pop2, i % 2 ? 1.9 : 1.2)), [q[0], q[1] - 0.045, q[2] + 0.02]);
      b.castShadow = false;
      return b;
    }),
  );
};

/** 门轴在右边，往走廊里开。门牌号直接刷在门上，刷得很大 */
const door = (p: Paint, open: number, number: string, hanger: boolean) => {
  const w = DOOR[1] - DOOR[0] - 0.02;
  const h = DOOR[3] - 0.012;
  const plate = new THREE.MeshStandardMaterial({ map: printed(number, { w: 512, h: 320, size: 270, ink: p.soft }), transparent: true, roughness: 0.6 });
  const leaf = group(
    put(cut(arch(w, h, new THREE.Shape()), 0.05, mat(p.deep, 'satin'), 0.008), [-w / 2, 0.004, -0.025]),
    put(plane(0.56, 0.35, plate), [-w / 2, 1.5, 0.0262]),
    put(drum(0.044, 0.05, mat(p.pale, 'satin'), 0.02), [-w + 0.1, 1.0, 0.025], [Math.PI / 2, 0, 0]),
  );
  if (hanger) {
    const tag = tablet(0.15, 0.34, 0.07);
    const hole = new THREE.Path();
    hole.absarc(0, 0.095, 0.05, 0, Math.PI * 2, true);
    tag.holes.push(hole);
    leaf.add(put(cut(tag, 0.014, mat(p.pop), 0.004), [-w + 0.1, 0.905, 0.045]), put(box(0.08, 0.02, 0.004, mat(p.pale), 0.001), [-w + 0.1, 0.83, 0.061]));
  }
  return put(leaf, [DOOR[1] - 0.01, 0, BACK - 0.06], [0, -open, 0]);
};

const screenArt = (p: Paint) =>
  drawn(320, 200, (c) => {
    c.fillStyle = '#fffdf8';
    c.fillRect(0, 0, 320, 200);
    c.fillStyle = p.pop;
    c.fillRect(26, 28, 120, 22);
    c.fillStyle = p.soft;
    for (let i = 0; i < 5; i++) c.fillRect(26, 74 + i * 22, 262 - ((i * 37) % 90), 9);
  });
const laptop = (p: Paint) =>
  group(
    put(box(0.38, 0.018, 0.26, mat(p.pale, 'satin'), 0.008), [0, 0.009, 0]),
    put(box(0.32, 0.003, 0.12, mat(p.ink), 0.001), [0, 0.019, -0.03]),
    put(
      group(
        put(box(0.38, 0.25, 0.014, mat(p.pale, 'satin'), 0.007), [0, 0.125, 0]),
        put(plane(0.35, 0.22, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: screenArt(p), emissiveIntensity: 0.8 })), [0, 0.125, 0.0075]),
      ),
      [0, 0.014, -0.125],
      [-0.3, 0, 0],
    ),
  );
/** 蘑菇灯 */
const deskLamp = (p: Paint) =>
  group(
    drum(0.085, 0.03, mat(p.pop, 'satin'), 0.012),
    put(cyl(0.016, 0.022, 0.28, mat(p.pop, 'satin')), [0, 0.16, 0]),
    put(turned(Array.from({ length: 17 }, (_, i): [number, number] => [Math.cos((i / 16) * (Math.PI / 2)) * 0.15, Math.sin((i / 16) * (Math.PI / 2)) * 0.13]), mat(p.pop, 'satin')), [0, 0.28, 0]),
    put(ball(0.05, glow('#ffe0b0', 2)), [0, 0.285, 0], [0, 0, 0], [1, 0.7, 1]),
  );
/** 桌面上的东西都朝着椅子 */
const onDesk = (o: THREE.Object3D, z: number, x = 0) => put(o, [DESK + x, DESKTOP, z], [0, -Math.PI / 2, 0]);

/** 地上的衣服：剪出来的样子，一眼认得出是什么 */
const shirt = (color: string) => {
  const s = new THREE.Shape();
  s.moveTo(-0.075, 0.2);
  s.quadraticCurveTo(0, 0.12, 0.075, 0.2);
  s.lineTo(0.14, 0.18);
  s.lineTo(0.28, 0.06);
  s.lineTo(0.2, -0.03);
  s.lineTo(0.145, 0.02);
  s.lineTo(0.15, -0.24);
  s.lineTo(-0.15, -0.24);
  s.lineTo(-0.145, 0.02);
  s.lineTo(-0.2, -0.03);
  s.lineTo(-0.28, 0.06);
  s.lineTo(-0.14, 0.18);
  s.closePath();
  return lay(s, 0.036, mat(color), 0.016);
};
const sock = (color: string, band: string) => {
  const s = new THREE.Shape();
  s.moveTo(-0.04, 0.13);
  s.lineTo(0.04, 0.13);
  s.lineTo(0.04, 0.0);
  s.quadraticCurveTo(0.05, -0.02, 0.1, -0.03);
  s.absarc(0.1, -0.07, 0.04, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(0, -0.11);
  s.quadraticCurveTo(-0.045, -0.1, -0.04, -0.03);
  s.closePath();
  return group(lay(s, 0.03, mat(color), 0.013), put(box(0.086, 0.034, 0.03, mat(band), 0.008), [0, 0.016, -0.115]));
};

/** 收拾房间的几样，摆在右前方的空地上 */
const CLEAR: P3 = [1.3, 0, 1.12];

export const FURNISH: Record<Habit, Make[]> = {
  // 几点睡：墙上的钟；窗外的天色在 stage.ts 的 MOODS
  sleep: [10, 11, 0, 1, 2.5].map((h) => ({ p }) => put(clock(p, h), [DOORWAY, 2.74, BACK])),
  // 几点起：床头的闹钟，还有卷帘放多低
  wake: ['6:30', '8:00', '9:00', '10:00', '11:30'].map((t, i) => ({ p }) => group(put(alarm(p, t), NIGHT, [0, 0.1, 0]), blind(p, [1, 0.86, 0.68, 0.42, 0.12][i]))),
  clean: [
    ({ p }) =>
      put(group(drum(0.2, 0.085, mat(p.pale, 'satin'), 0.03), put(drum(0.075, 0.026, mat(p.pop, 'satin'), 0.01), [0, 0.078, 0]), put(ball(0.01, glow('#8dffb8', 2)), [0, 0.06, 0.196])), [CLEAR[0], 0.012, CLEAR[2]]),
    ({ p }) =>
      put(
        group(column(0.21, 0.32, 18, mat(p.pop2)), ...[p.pale, p.pop, p.pale].map((c, i) => put(box(0.3, 0.07, 0.24, mat(c), 0.034), [0, 0.33 + i * 0.066, 0], [0, 0.2 + i * 0.12, 0]))),
        CLEAR,
      ),
    ({ p }) => group(put(shirt(p.pop), [CLEAR[0], 0, CLEAR[2]], [0, 0.5, 0]), put(sock(p.pale, p.pop2), [CLEAR[0] - 0.5, 0, CLEAR[2] + 0.2], [0, 0.4, 0]), put(sock(p.pale, p.pop2), [CLEAR[0] + 0.45, 0, CLEAR[2] - 0.22], [0, -1.1, 0])),
    ({ p }) => {
      const r = rng(4);
      const g = group(
        put(shirt(p.pop), [CLEAR[0] - 0.05, 0, CLEAR[2] + 0.02], [0, 0.5, 0]),
        put(shirt(p.pop2), [CLEAR[0] + 0.3, 0.036, CLEAR[2] - 0.12], [0.03, -0.7, 0.05]),
        put(shirt(p.ink), [CLEAR[0] - 0.42, 0.02, CLEAR[2] - 0.2], [0, 1.9, 0.04]),
        put(sock(p.pale, p.pop), [CLEAR[0] - 0.55, 0, CLEAR[2] + 0.26], [0, 0.9, 0]),
        put(sock(p.pale, p.pop), [CLEAR[0] + 0.52, 0, CLEAR[2] + 0.2], [0, -0.6, 0]),
        // 吃完没扔的披萨盒
        put(box(0.4, 0.045, 0.4, mat(p.pop2), 0.006), [0.16, 0.05, 1.26], [0, 0.4, 0]),
        put(box(0.4, 0.014, 0.4, mat(p.pop2), 0.004), [0.08, 0.22, 1.08], [-1.1, 0.4, 0]),
        put(drum(0.165, 0.016, mat(p.pale), 0.007), [0.16, 0.072, 1.26]),
        ...[[-0.07, 0.03], [0.05, 0.08], [0.06, -0.06], [-0.04, -0.09]].map(([x, z]) => put(cyl(0.032, 0.032, 0.006, mat(p.pop)), [0.16 + x, 0.09, 1.26 + z])),
      );
      for (let i = 0; i < 6; i++) g.add(put(crumple(0.055, mat(p.pale), 50 + i), [-1.1 + r() * 1.0, 0.045, 1.22 + r() * 0.24]));
      return g;
    },
  ],
  cook: [
    ({ p }) => {
      const z = BACK + 0.29;
      const g = group(
        put(pot(p, p.pop), [MID - 0.32, COUNTER, z]),
        put(wisp(p.pale, 0.34, 0.011), [MID - 0.32, COUNTER + 0.24, z]),
        put(pan(p), [MID + 0.02, COUNTER, z], [0, -0.7, 0]),
        put(lay(tablet(0.3, 0.2, 0.05), 0.024, mat(p.soft), 0.008), [MID + 0.38, COUNTER, z + 0.03], [0, 0.15, 0]),
        put(ball(0.045, mat(p.pop, 'satin')), [MID + 0.33, COUNTER + 0.066, z]),
        put(ball(0.045, mat(p.pop, 'satin')), [MID + 0.43, COUNTER + 0.066, z + 0.05]),
        put(pill(0.026, 0.12, mat(p.leaf)), [MID + 0.42, COUNTER + 0.05, z - 0.05], [0, 0.4, Math.PI / 2]),
        // 挂着的铲子、勺子
        put(pill(0.011, 0.84, mat(p.deep, 'satin')), [MID, 1.34, BACK + 0.05], [0, 0, Math.PI / 2]),
      );
      [[0.12, p.pop2], [0.24, p.pale], [0.36, p.pop2]].forEach(([x, c], i) =>
        g.add(put(group(put(box(0.018, 0.17, 0.012, mat(c as string), 0.005), [0, -0.085, 0]), put(cut(i === 1 ? tablet(0.075, 0.1, 0.036) : tablet(0.075, 0.075, 0.0374), 0.012, mat(c as string), 0.004), [0, -0.2, -0.006])), [MID + (x as number), 1.34, BACK + 0.07])),
      );
      return g;
    },
    ({ p }) => group(put(pot(p, p.pop), [MID - 0.24, COUNTER, BACK + 0.29]), put(pan(p), [MID + 0.14, COUNTER, BACK + 0.29], [0, -0.7, 0])),
    ({ p }) =>
      group(
        // 微波炉和水壶
        put(cut(tablet(0.46, 0.27, 0.06), 0.3, mat(p.pale, 'satin'), 0.02), [MID - 0.22, COUNTER + 0.135, BACK + 0.12]),
        put(cut(tablet(0.27, 0.18, 0.05), 0.006, mat(p.ink, 'gloss'), 0.002), [MID - 0.28, COUNTER + 0.135, BACK + 0.419]),
        put(drum(0.03, 0.02, mat(p.pop, 'satin'), 0.008), [MID - 0.06, COUNTER + 0.17, BACK + 0.415], [Math.PI / 2, 0, 0]),
        put(turned([[0, 0], [0.095, 0], [0.1, 0.01], [0.075, 0.2], [0.06, 0.215], [0, 0.22]], mat(p.pop, 'satin')), [MID + 0.3, COUNTER, BACK + 0.29]),
        put(ring(0.075, 0.014, mat(p.ink), Math.PI), [MID + 0.375, COUNTER + 0.115, BACK + 0.29], [0, 0, -Math.PI / 2]),
        put(ball(0.02, mat(p.ink)), [MID + 0.3, COUNTER + 0.235, BACK + 0.29]),
      ),
    ({ p }) => {
      const cup = (x: number, z: number, c: string) =>
        group(put(turned([[0, 0], [0.05, 0], [0.068, 0.15], [0, 0.15]], mat(c)), [x, COUNTER, z]), put(drum(0.073, 0.018, mat(p.pale), 0.006), [x, COUNTER + 0.15, z]), put(cyl(0.007, 0.007, 0.12, mat(p.ink)), [x + 0.02, COUNTER + 0.21, z], [0, 0, -0.2]));
      return group(
        put(box(0.3, 0.34, 0.18, mat(p.pop2), 0.006), [MID - 0.24, COUNTER + 0.17, BACK + 0.28], [0, 0.16, 0]),
        put(ring(0.055, 0.009, mat(p.ink), Math.PI), [MID - 0.24, COUNTER + 0.34, BACK + 0.28], [0, 0.16, 0]),
        put(cyl(0.07, 0.07, 0.004, mat(p.pop)), [MID - 0.225, COUNTER + 0.18, BACK + 0.372], [Math.PI / 2, 0, -0.16]),
        cup(MID + 0.1, BACK + 0.34, p.pop),
        cup(MID + 0.32, BACK + 0.27, p.pop),
      );
    },
  ],
  guests: [
    ({ p }) => group(...seats(p, 1)),
    ({ p }) => group(put(table(p, false), [MID, 0.026, 0.44]), ...seats(p, 2)),
    ({ p }) => group(put(table(p, false), [MID, 0.026, 0.44]), ...seats(p, 4)),
    ({ p }) => group(put(table(p, true), [MID, 0.026, 0.44]), ...seats(p, 4), fairyLights(p)),
  ],
  music: [
    ({ p }) => put(cactus(p, p.pop2), [-1.86, 0, 1.0], [0, 0.25, 0]),
    ({ p }) => {
      const m = mat(p.pop, 'satin');
      return put(
        group(
          column(0.18, 0.42, 18, mat(p.body, 'satin')),
          put(drum(0.2, 0.04, mat(p.body, 'satin')), [0, 0.42, 0]),
          // 架在一颗球上的耳机
          put(ball(0.12, mat(p.pale)), [0, 0.57, 0]),
          put(ring(0.145, 0.018, m, Math.PI), [0, 0.585, 0]),
          ...[-1, 1].map((s) => put(drum(0.075, 0.06, m, 0.022), [s * 0.12, 0.57, 0], [0, 0, s * -Math.PI / 2])),
        ),
        [-1.88, 0, 1.0],
        [0, 0.3, 0],
      );
    },
    ({ p }) => {
      // PlaVin 的唱机
      const spine = [p.pop, p.pale, p.deep, p.pop2, p.ink, p.soft];
      return put(
        group(
          put(box(0.62, 0.06, 0.44, mat(p.body, 'satin'), 0.02), [0, 0.4, 0]),
          put(box(0.62, 0.06, 0.44, mat(p.body, 'satin'), 0.02), [0, 0.05, 0]),
          ...[-1, 1].map((s) => put(box(0.05, 0.36, 0.44, mat(p.body, 'satin'), 0.018), [s * 0.285, 0.225, 0])),
          put(box(0.52, 0.3, 0.02, mat(p.deep)), [0, 0.225, -0.2]),
          ...Array.from({ length: 13 }, (_, i) => put(box(0.034, 0.27 - ((i * 3) % 4) * 0.005, 0.3, mat(spine[(i * 5) % 6]), 0.003), [-0.228 + i * 0.038, 0.216, 0.03])),
          put(box(0.5, 0.06, 0.38, mat(p.pop, 'satin'), 0.024), [0, 0.46, 0]),
          put(drum(0.17, 0.016, mat(p.ink, 'gloss'), 0.004), [-0.05, 0.49, 0]),
          put(cyl(0.058, 0.058, 0.004, mat(p.pop2)), [-0.05, 0.508, 0]),
          put(drum(0.03, 0.045, mat(p.pale, 'satin'), 0.01), [0.18, 0.49, -0.11]),
          put(pill(0.009, 0.2, mat(p.pale, 'satin')), [0.145, 0.53, -0.01], [Math.PI / 2, 0, 0.33]),
        ),
        [-1.84, 0, 1.0],
        [0, 0.24, 0],
      );
    },
    ({ p }) => {
      const body = new THREE.Shape();
      body.moveTo(0, 0);
      body.bezierCurveTo(0.23, 0, 0.27, 0.19, 0.17, 0.28);
      body.bezierCurveTo(0.12, 0.33, 0.19, 0.45, 0.09, 0.49);
      body.bezierCurveTo(0.05, 0.505, -0.05, 0.505, -0.09, 0.49);
      body.bezierCurveTo(-0.19, 0.45, -0.12, 0.33, -0.17, 0.28);
      body.bezierCurveTo(-0.27, 0.19, -0.23, 0, 0, 0);
      const guitar = group(
        cut(body, 0.09, mat(p.pop, 'satin'), 0.024),
        put(cyl(0.058, 0.058, 0.004, mat(p.ink)), [0, 0.31, 0.09], [Math.PI / 2, 0, 0]),
        put(box(0.14, 0.03, 0.016, mat(p.ink), 0.007), [0, 0.15, 0.094]),
        put(box(0.054, 0.54, 0.026, mat(p.ink), 0.008), [0, 0.7, 0.086]),
        put(box(0.09, 0.15, 0.024, mat(p.pop, 'satin'), 0.011), [0, 1.03, 0.08]),
        ...[-1, 1].flatMap((s) => [0.99, 1.03, 1.07].map((y) => put(ball(0.013, mat(p.pale)), [s * 0.056, y, 0.08]))),
        ...[-0.015, -0.005, 0.005, 0.015].map((x) => put(box(0.0024, 0.86, 0.0024, mat(p.pale), 0.0005), [x, 0.58, 0.103])),
      );
      return group(
        put(cut(tablet(0.5, 0.44, 0.06), 0.24, mat(p.ink, 'satin'), 0.02), [-1.98, 0.22, 0.72]),
        put(cut(tablet(0.41, 0.28, 0.04), 0.006, mat(p.deep), 0.002), [-1.98, 0.18, 0.957]),
        ...[0, 1, 2].map((i) => put(drum(0.018, 0.016, mat(p.pale), 0.005), [-2.1 + i * 0.075, 0.385, 0.956], [Math.PI / 2, 0, 0])),
        put(guitar, [-1.62, 0.01, 1.08], [-0.22, 0.12, 0.06]),
      );
    },
  ],
  pets: [
    ({ p, coat }) => put(cat(p, coat), [BED + 0.08, 0.535, 0.1], [0, 0.35, 0], 1.45),
    ({ p }) =>
      // 给它留着的窝和球
      group(put(ring(0.21, 0.085, mat(p.pop2)), [NEST[0], 0.085, NEST[2]], [Math.PI / 2, 0, 0]), put(drum(0.2, 0.06, mat(p.pale), 0.02), NEST), put(ball(0.058, mat(p.pop, 'satin')), [NEST[0] + 0.42, 0.058, NEST[2] + 0.12])),
    ({ p }) => put(sign(p, 0.15, paw(p.ink)), [-0.72, 1.78, BACK]),
    ({ p }) =>
      put(
        group(
          drum(0.15, 0.56, mat(p.pale, 'satin'), 0.045),
          ...Array.from({ length: 7 }, (_, i) => put(ring(0.1495, 0.005, mat(p.body)), [0, 0.09 + i * 0.035, 0], [Math.PI / 2, 0, 0])),
          put(drum(0.09, 0.01, mat(p.pop, 'satin'), 0.004), [0, 0.556, 0]),
          put(ball(0.012, glow('#9fd8ff', 2)), [0, 0.45, 0.148]),
        ),
        NEST,
      ),
  ],
  share: [
    ({ p }) =>
      group(
        shelfBoard(p, LOW),
        ...[p.pop, p.pale, p.pop2, p.pale].map((c, i) => onShelf(mug(c), -0.46 + i * 0.145, LOW, 0.4)),
        onShelf(bowl(p.pale), 0.2, LOW),
        ...[[0.15, p.pop], [0.25, p.pop], [0.2, p.leaf]].map(([x, c], i) => put(ball(0.052, mat(c as string, 'satin')), [MID + (x as number), LOW + 0.1, BACK + 0.1 + i * 0.03])),
        onShelf(books(p, 3), 0.45, LOW),
      ),
    ({ p }) =>
      group(
        shelfBoard(p, LOW),
        ...[p.pop, p.pop2].map((c, i) => onShelf(mug(c), -0.42 + i * 0.16, LOW, 0.4)),
        onShelf(bowl(p.pale), 0.06, LOW),
        onShelf(books(p, 2), 0.4, LOW),
        // 便利贴：用之前说一声
        ...[[0.32, p.pop2, 0.06], [0.47, p.pop, -0.08]].map(([x, c, a]) => put(box(0.115, 0.115, 0.004, mat(c as string), 0.001), [MID + (x as number), LOW + 0.21, BACK + 0.004], [0, 0, a as number])),
      ),
    ({ p }) =>
      group(
        shelfBoard(p, LOW),
        onShelf(pot(p, p.pop2, 0.12, 0.12), -0.36, LOW),
        ...[0, 1, 2, 3].map((i) => onShelf(turned([[0, 0], [0.075, 0], [0.13, 0.024], [0.126, 0.03], [0.07, 0.01], [0, 0.01]], mat(i % 2 ? p.pop : p.pale, 'satin')), 0.0, LOW + i * 0.02)),
        onShelf(turned([[0, 0], [0.056, 0], [0.062, 0.008], [0.062, 0.15], [0.052, 0.15], [0.052, 0.01], [0, 0.01]], mat(p.pop, 'satin')), 0.38, LOW),
        ...[0, 1, 2].map((i) => put(pill(0.009, 0.22, mat(p.pale)), [MID + 0.36 + i * 0.022, LOW + 0.17, BACK + 0.13], [0, i, (i - 1) * 0.2])),
      ),
    ({ p }) => {
      // 两扇小柜门，各挂各的锁
      const g = group(put(cut(tablet(1.18, 0.46, 0.08), 0.28, mat(p.body, 'satin'), 0.024), [MID, LOW + 0.17, BACK + 0.005]));
      for (const s of [-1, 1])
        g.add(
          put(cut(tablet(0.52, 0.36, 0.05), 0.022, mat(s < 0 ? p.pop : p.pop2, 'satin'), 0.008), [MID + s * 0.275, LOW + 0.17, BACK + 0.283]),
          put(ring(0.026, 0.008, mat(p.pale, 'satin')), [MID + s * 0.09, LOW + 0.195, BACK + 0.315]),
          put(cut(tablet(0.075, 0.062, 0.016), 0.026, mat(p.ink, 'satin'), 0.007), [MID + s * 0.09, LOW + 0.15, BACK + 0.304]),
        );
      return g;
    },
  ],
  smoke: [
    ({ p }) =>
      put(
        group(
          turned([[0, 0], [0.075, 0], [0.085, 0.036], [0.072, 0.036], [0.062, 0.014], [0, 0.014]], mat(p.pop, 'satin')),
          put(pill(0.011, 0.1, mat(p.pale)), [0.05, 0.05, 0.01], [0, 0, -1.15]),
          put(ball(0.013, glow('#ff6a2c', 3)), [0.104, 0.074, 0.01]),
          put(wisp(p.pale, 0.52, 0.01), [0.105, 0.1, 0.01]),
        ),
        SILL,
      ),
    // 不介意：窗台上放盆绿的，开着通风
    ({ p }) => put(topiary(p, p.pop, 1.05), SILL),
    ({ p }) => put(sign(p, 0.13, cigarette(p.ink)), [2.1, 1.5, BACK]),
    ({ p }) => put(sign(p, 0.185, cigarette(p.ink)), [2.095, 1.5, BACK]),
  ],
  drink: [
    ({ p }) =>
      group(
        shelfBoard(p, HIGH),
        ...([[p.deep, p.pale, 0.34], [p.pop, p.pale, 0.31], [p.pale, p.pop, 0.36], [p.leaf, p.pop2, 0.32], [p.pop2, p.ink, 0.28]] as const).map(([c, l, h], i) => onShelf(bottle(c, l, h), -0.47 + i * 0.125, HIGH)),
        ...[0.24, 0.35, 0.46].map((x) => onShelf(goblet(glass(p.pale, 0.6)), x, HIGH)),
      ),
    ({ p }) => group(shelfBoard(p, HIGH), onShelf(bottle(p.pop, p.pale, 0.34), -0.4, HIGH), ...[-0.23, -0.11].map((x) => onShelf(goblet(glass(p.pale, 0.6)), x, HIGH)), onShelf(topiary(p, p.pop2, 0.92), 0.38, HIGH)),
    ({ p }) => group(shelfBoard(p, HIGH), ...[p.pale, p.pop, p.pop2].map((c, i) => onShelf(mug(c), -0.42 + i * 0.15, HIGH, 0.4)), onShelf(topiary(p, p.pale, 0.98), 0.36, HIGH)),
    ({ p }) => {
      const c = mat(p.pop, 'satin');
      return group(
        // 茶壶和两只杯子
        shelfBoard(p, HIGH),
        onShelf(turned([[0, 0], [0.075, 0], [0.12, 0.06], [0.105, 0.135], [0.05, 0.16], [0.03, 0.165], [0, 0.167]], c), -0.24, HIGH),
        onShelf(ball(0.022, c), -0.24, HIGH + 0.18),
        rope([[MID - 0.15, HIGH + 0.07, BACK + 0.13], [MID - 0.08, HIGH + 0.095, BACK + 0.13], [MID - 0.05, HIGH + 0.155, BACK + 0.13]], 0.017, c, 16),
        put(ring(0.058, 0.013, c, Math.PI), [MID - 0.345, HIGH + 0.09, BACK + 0.13], [0, 0, Math.PI / 2]),
        ...[0.1, 0.23].map((x) => onShelf(turned([[0, 0], [0.03, 0], [0.052, 0.062], [0.045, 0.062], [0.026, 0.01], [0, 0.01]], mat(p.pale, 'satin')), x, HIGH)),
        onShelf(drum(0.065, 0.17, mat(p.pop2, 'satin'), 0.02), 0.44, HIGH),
      );
    },
  ],
  // 想和室友多亲近：门开多大
  social: [1.35, 0.92, 0.56, 0].map((open, i) => ({ p, door: n }) => door(p, open, n, i === 3)),
  study: [
    ({ p }) => group(onDesk(laptop(p), 0.14, -0.04), onDesk(books(p, 6), -0.34, 0.02), onDesk(deskLamp(p), 0.52, 0.12)),
    ({ p }) => group(onDesk(laptop(p), 0.14, -0.04), onDesk(books(p, 3), -0.34, 0.02)),
    ({ p }) => group(onDesk(books(p, 2), -0.24, 0), onDesk(mug(p.pop), 0.16, -0.04), onDesk(topiary(p, p.pop2, 0.95), 0.5, 0.06)),
    ({ p }) => {
      // 不学习的桌子：电视和手柄
      const pad = group(put(cut(tablet(0.19, 0.085, 0.042), 0.034, mat(p.pop, 'satin'), 0.014), [0, 0.034, 0], [-Math.PI / 2, 0, 0]), ...[-1, 1].map((s) => put(ball(0.014, mat(p.pale)), [s * 0.05, 0.036, 0])));
      const tv = group(
        put(cut(tablet(0.7, 0.46, 0.07), 0.07, mat(p.pop2, 'satin'), 0.024), [0, 0.3, -0.05]),
        put(plane(0.58, 0.34, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: gameArt(p), emissiveIntensity: 0.85 })), [0, 0.3, 0.0212]),
        put(drum(0.12, 0.03, mat(p.pop2, 'satin'), 0.012), [0, 0, -0.01]),
        put(cyl(0.03, 0.03, 0.08, mat(p.pop2, 'satin')), [0, 0.06, -0.01]),
      );
      return group(onDesk(tv, -0.02, 0.12), onDesk(pad, 0.3, -0.18));
    },
  ],
};
/** 窗台右头、床脚前的空地 */
const SILL: P3 = [BED + 0.4, WINDOW[2], BACK + 0.12];
const NEST: P3 = [-1.12, 0, 1.14];

const gameArt = (p: Paint) =>
  drawn(256, 150, (c) => {
    c.fillStyle = p.ink;
    c.fillRect(0, 0, 256, 150);
    c.fillStyle = p.pale;
    c.beginPath();
    c.arc(196, 44, 20, 0, 7);
    c.fill();
    c.fillStyle = p.leaf;
    c.fillRect(0, 118, 256, 32);
    c.fillStyle = p.pop2;
    for (const x of [96, 120, 144]) c.fillRect(x, 66, 20, 20);
    c.fillStyle = p.pop;
    c.fillRect(58, 94, 18, 24);
  });
