import * as THREE from 'three';
import type { Habit } from '../engine/habits';
import { BOARD, D, H, W } from './frame';
import {
  ball, box, cyl, drawn, glass, glow, group, lump, mat, plane, printed, put, ring, rng, rope, textures, turned,
} from './kit';

const OAK = '#c99a63';
const WALNUT = '#7a4f31';
const CREAM = '#f3eee2';
const INK = '#1c1c1c';
const RED = '#c9391b';
const BRASS = '#cfa14b';

/** 门洞、窗洞在后墙上的位置：[左, 右, 下, 上] */
export const DOOR = [0.98, 1.82, 0, 2.12] as const;
export const WINDOW = [-2.05, -0.78, 1.3, 2.62] as const;
const BACK = -D / 2;

/* ---------- 房子本身 ---------- */

export function shell(wall: THREE.MeshStandardMaterial) {
  const g = new THREE.Group();
  const T = 0.12;

  const face = new THREE.Shape();
  // 墙都往外多出一截，互相压住，墙角才不漏光
  const o = 0.3;
  face.moveTo(-W / 2 - o, 0);
  face.lineTo(W / 2 + o, 0);
  face.lineTo(W / 2 + o, H + o);
  face.lineTo(-W / 2 - o, H + o);
  for (const [l, r, b, t] of [DOOR, WINDOW]) {
    const hole = new THREE.Path();
    hole.moveTo(l, b);
    hole.lineTo(l, t);
    hole.lineTo(r, t);
    hole.lineTo(r, b);
    face.holes.push(hole);
  }
  const back = new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: T, bevelEnabled: false }), wall);
  put(back, [0, 0, BACK - T]);

  const side = (x: number) => put(new THREE.Mesh(new THREE.BoxGeometry(o, H + o, D + o), wall), [x, (H + o) / 2, -o / 2]);
  const t = textures().planks.clone();
  t.repeat.set(1.55, 1.1);
  t.needsUpdate = true;
  const floor = put(
    new THREE.Mesh(
      new THREE.BoxGeometry(W + T * 2, T, D + 1.6),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, bumpMap: t, bumpScale: 0.6 }),
    ),
    [0, -T / 2, -0.8],
  );
  const roof = put(new THREE.Mesh(new THREE.BoxGeometry(W + o * 2, o, D + o), new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: 0.95, shadowSide: THREE.DoubleSide })), [0, H + o / 2, -o / 2]);
  for (const m of [back, side(-W / 2 - o / 2), side(W / 2 + o / 2), floor, roof]) {
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }

  // 踢脚线
  const trim = mat('#f6f3ec');
  g.add(
    put(box(DOOR[0] + W / 2 - 0.07, 0.1, 0.02, trim, 0.004), [(DOOR[0] - 0.07 - W / 2) / 2, 0.05, BACK + 0.01]),
    put(box(W / 2 - DOOR[1] - 0.07, 0.1, 0.02, trim, 0.004), [(W / 2 + DOOR[1] + 0.07) / 2, 0.05, BACK + 0.01]),
    put(box(0.02, 0.1, D, trim, 0.004), [-W / 2 + 0.01, 0.05, 0]),
    put(box(0.02, 0.1, D, trim, 0.004), [W / 2 - 0.01, 0.05, 0]),
  );

  // 门框、窗框
  const frame = (l: number, r: number, b: number, t2: number, sill: boolean) => {
    const w = r - l;
    const f = 0.065;
    g.add(
      put(box(f, t2 - b + f, 0.16, trim, 0.008), [l - f / 2 + 0.01, (b + t2 + f) / 2, BACK - 0.04]),
      put(box(f, t2 - b + f, 0.16, trim, 0.008), [r + f / 2 - 0.01, (b + t2 + f) / 2, BACK - 0.04]),
      put(box(w + f * 2, f, 0.16, trim, 0.008), [(l + r) / 2, t2 + f / 2 - 0.01, BACK - 0.04]),
    );
    if (sill) g.add(put(box(w + 0.24, 0.045, 0.27, trim, 0.012), [(l + r) / 2, b - 0.02, BACK + 0.03]));
  };
  frame(DOOR[0], DOOR[1], DOOR[2], DOOR[3], false);
  frame(WINDOW[0], WINDOW[1], WINDOW[2], WINDOW[3], true);
  const [l, r, b, t2] = WINDOW;
  g.add(
    put(box(0.035, t2 - b, 0.04, trim, 0.006), [(l + r) / 2, (b + t2) / 2, BACK - 0.06]),
    put(box(r - l, 0.035, 0.04, trim, 0.006), [(l + r) / 2, b + (t2 - b) * 0.62, BACK - 0.06]),
  );

  // 走廊：门外一小段，开门才看得见
  const hall = new THREE.MeshStandardMaterial({ color: '#d9c7a6', emissive: '#e8b878', emissiveIntensity: 0.55 });
  g.add(
    put(plane(1.9, H, hall), [1.4, H / 2, BACK - 1.45]),
    put(plane(1.4, H, hall), [2.2, H / 2, BACK - 0.8], [0, -Math.PI / 2, 0]),
    put(plane(1.4, H, hall), [0.55, H / 2, BACK - 0.8], [0, Math.PI / 2, 0]),
    put(plane(1.7, 1.5, hall), [1.4, H - 0.6, BACK - 0.8], [Math.PI / 2, 0, 0]),
  );
  return g;
}

/** 谁家都有的：床、床头柜、灶台、桌椅、地毯、吊灯 */
export function basics(bed: THREE.MeshStandardMaterial, rug: THREE.MeshStandardMaterial) {
  const g = new THREE.Group();
  const oak = mat(OAK);
  const white = mat('#f7f4ee', 'cloth');

  // 床
  const x = -W / 2 + 0.6;
  g.add(
    put(box(1.12, 0.2, 2.05, oak, 0.03), [x, 0.2, -0.52]),
    put(box(1.12, 0.62, 0.07, oak, 0.03), [x, 0.52, BACK + 0.06]),
    put(box(1.04, 0.2, 1.94, white, 0.07), [x, 0.38, -0.5]),
    put(box(1.12, 0.12, 1.34, bed, 0.055), [x, 0.46, -0.17]),
    put(box(1.11, 0.05, 0.26, white, 0.025), [x, 0.525, -0.76]),
    put(lump(0.36, 0.11, 0.2, white, 3, 0.1), [x, 0.53, -1.2], [0.12, 0.06, 0]),
  );
  for (const [dx, dz] of [[-0.48, 0.42], [0.48, 0.42], [-0.48, -1.46], [0.48, -1.46]])
    g.add(put(cyl(0.028, 0.02, 0.12, oak), [x + dx, 0.06, dz]));

  // 床头柜
  g.add(
    put(box(0.42, 0.34, 0.38, oak, 0.02), [-0.93, 0.36, BACK + 0.24]),
    put(box(0.37, 0.13, 0.02, mat('#d8ab74'), 0.008), [-0.93, 0.44, BACK + 0.435]),
    put(ball(0.016, mat(BRASS, 'metal')), [-0.93, 0.44, BACK + 0.455]),
  );
  for (const [dx, dz] of [[-0.16, 0.1], [0.16, 0.1], [-0.16, 0.38], [0.16, 0.38]])
    g.add(put(cyl(0.018, 0.012, 0.2, oak), [-0.93 + dx, 0.1, BACK + dz]));

  // 灶台
  const cab = mat(CREAM);
  g.add(
    put(box(1.02, 0.78, 0.5, cab, 0.015), [0.08, 0.43, BACK + 0.27]),
    put(box(1.08, 0.045, 0.55, mat(WALNUT), 0.012), [0.08, 0.84, BACK + 0.28]),
  );
  for (const dx of [-0.25, 0.25])
    g.add(
      put(box(0.47, 0.66, 0.02, mat('#faf7f0'), 0.01), [0.08 + dx, 0.43, BACK + 0.525]),
      put(box(0.016, 0.16, 0.02, mat(BRASS, 'metal'), 0.007), [0.08 + dx * 0.24, 0.55, BACK + 0.545]),
    );

  // 桌椅，贴着右墙
  const dx = W / 2 - 0.31;
  g.add(put(box(0.6, 0.045, 1.36, oak, 0.014), [dx, 0.73, 0.05]));
  for (const [lx, lz] of [[-0.25, -0.6], [0.25, -0.6], [-0.25, 0.6], [0.25, 0.6]])
    g.add(put(cyl(0.024, 0.017, 0.7, oak), [dx + lx, 0.35, 0.05 + lz]));
  const seat = mat(INK);
  g.add(
    put(box(0.4, 0.045, 0.42, seat, 0.02), [1.42, 0.45, 0.1]),
    put(box(0.04, 0.28, 0.4, seat, 0.018), [1.21, 0.78, 0.1], [0, 0, 0.12]),
  );
  for (const [lx, lz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]])
    g.add(put(cyl(0.013, 0.011, 0.46, seat), [1.42 + lx * 1.05, 0.22, 0.1 + lz * 1.05], [lz * 0.35, 0, -lx * 0.35]));
  for (const lz of [-0.15, 0.15]) g.add(put(cyl(0.011, 0.011, 0.34, seat), [1.235, 0.6, 0.1 + lz], [0, 0, 0.12]));

  // 地毯
  g.add(put(cyl(0.86, 0.87, 0.022, rug, 72), [-0.1, 0.011, 0.42]));
  return g;
}

/** 每家的地毯不一样：两圈、条纹、花瓣、棋盘，配色也轮着来 */
const DYES = [['#efe7d6', '#c96a4a', '#e2b86a'], ['#e9dcc3', '#44607a', '#c96a4a'], ['#d9c39c', '#7a4f31', '#f3eee2'], ['#c9d0bd', '#4f6b52', '#f3eee2']];
export const rugArt = (seed: number) =>
  drawn(512, 512, (c) => {
    const [base, a, b] = DYES[(seed >> 2) % DYES.length];
    const loop = (r: number, color: string, w: number) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.arc(256, 256, r, 0, 7);
      c.stroke();
    };
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    if (seed % 4 === 0) {
      loop(120, a, 9);
      loop(214, b, 9);
    } else if (seed % 4 === 1) {
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? b : a;
        c.fillRect(0, 34 + i * 54, 512, i % 2 ? 9 : 22);
      }
    } else if (seed % 4 === 2) {
      for (let i = 0; i < 10; i++) {
        c.save();
        c.translate(256, 256);
        c.rotate((i * Math.PI) / 5);
        c.fillStyle = i % 2 ? b : a;
        c.beginPath();
        c.ellipse(0, -128, 30, 78, 0, 0, 7);
        c.fill();
        c.restore();
      }
    } else {
      c.fillStyle = a;
      for (let y = 0; y < 8; y++) for (let x = y % 2; x < 8; x += 2) c.fillRect(x * 64, y * 64, 64, 64);
    }
    loop(240, seed % 4 === 3 ? b : a, 18);
  });

/** 软木板：明信片是摆设，红纸条一张就是一条底线 */
export const board = (lines: number, seed: number) => {
  const r = rng(seed);
  const g = group(
    put(box(0.98, 0.7, 0.026, mat(OAK), 0.008), [0, 0, 0.013]),
    put(box(0.92, 0.64, 0.012, mat('#c69c6d', 'cloth'), 0.003), [0, 0, 0.024]),
  );
  const pin = (o: THREE.Object3D, x: number, y: number, top: number) => {
    const tilt = (r() - 0.5) * 0.22;
    g.add(put(group(o, put(ball(0.012, mat(INK, 'gloss')), [0, top, 0.008])), [x, y, 0.034], [0, 0, tilt]));
  };
  const card = (w: number, h: number, i: number) => {
    const [sky, land, sun] = [['#bcd6e2', '#6f9168', '#f6efdd'], ['#f0c9a0', '#8c5a48', '#e8703f'], ['#e8dfc8', '#44607a', '#dcae52']][(seed + i) % 3];
    const art = drawn(128, 96, (c) => {
      c.fillStyle = sky;
      c.fillRect(0, 0, 128, 96);
      c.fillStyle = sun;
      c.beginPath();
      c.arc(88, 34, 13, 0, 7);
      c.fill();
      c.fillStyle = land;
      c.beginPath();
      c.ellipse(40, 98, 80, 42, 0, 0, 7);
      c.fill();
      c.strokeStyle = '#fffdf8';
      c.lineWidth = 10;
      c.strokeRect(0, 0, 128, 96);
    });
    return put(plane(w, h, new THREE.MeshStandardMaterial({ map: art, roughness: 0.7 })), [0, 0, 0.002]);
  };
  // 红纸条从左边排起；明信片往右让，纸条太多就不挂了
  const cols = Math.ceil(lines / 3);
  const step = Math.min(0.24, 0.86 / Math.max(cols, 1));
  for (let i = 0; i < lines; i++) pin(box(0.2, 0.16, 0.003, mat('#d5401f'), 0.001), -0.34 + Math.floor(i / 3) * step, 0.2 - (i % 3) * 0.2, 0.05);
  if (cols < 2) pin(card(0.3, 0.22, 0), 0.27, 0.13, 0.085);
  if (cols < 2) pin(card(0.24, 0.18, 1), 0.3, -0.16, 0.065);
  if (!cols) pin(box(0.15, 0.19, 0.003, mat('#fffdf8'), 0.001), 0.02, 0.02, 0.07);
  if (!cols) pin(box(0.13, 0.13, 0.003, mat('#f4d85c'), 0.001), -0.26, 0.08, 0.045);
  return put(g, BOARD, [0, -Math.PI / 2, 0]);
};

/** 吊灯单独拿出来，天黑了要亮 */
export function pendant(shade: THREE.MeshStandardMaterial) {
  const lamp = ball(0.19, shade);
  lamp.scale.y = 0.82;
  lamp.castShadow = false;
  return put(group(lamp, put(cyl(0.004, 0.004, 0.6, mat(INK)), [0, 0.45, 0]), put(cyl(0.035, 0.05, 0.05, mat(INK)), [0, 0.165, 0])), [
    0.25, 2.9, 0.1,
  ]);
}

/* ---------- 十二件事，每个答案一样东西 ---------- */

type Make = (o: { door: string; coat: number }) => THREE.Object3D;

const bottle = (color: string, h = 0.3) =>
  group(
    turned([[0, 0], [0.036, 0], [0.038, 0.01], [0.038, h * 0.58], [0.013, h * 0.76], [0.013, h * 0.95], [0.016, h * 0.95], [0.016, h], [0, h]], mat(color, 'gloss')),
    put(cyl(0.0388, 0.0388, h * 0.26, mat('#efe5cd')), [0, h * 0.34, 0]),
  );
const wineGlass = () =>
  turned([[0.032, 0], [0.03, 0.004], [0.004, 0.008], [0.004, 0.075], [0.03, 0.1], [0.034, 0.13], [0.028, 0.17]], glass('#dfeaf0', 0.45));
const mug = (color: string) =>
  group(
    turned([[0, 0], [0.036, 0], [0.04, 0.008], [0.04, 0.085], [0.034, 0.085], [0.034, 0.02], [0, 0.02]], mat(color, 'gloss')),
    put(ring(0.024, 0.006, mat(color, 'gloss')), [0.047, 0.043, 0]),
  );
const plant = (s = 1, seed = 5) => {
  const g = new THREE.Group();
  const r = rng(seed);
  g.add(turned([[0, 0], [0.075, 0], [0.1, 0.17], [0.092, 0.17], [0.085, 0.15], [0, 0.15]], mat('#c8704a')));
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const lean = 0.25 + r() * 0.75;
    const leaf = ball(1, mat(['#4c7a4b', '#5f8f55', '#3d6743'][i % 3], 'skin'));
    leaf.scale.set(0.042, 0.15 + r() * 0.07, 0.01);
    leaf.position.y = 0.17;
    const stem = group(leaf);
    stem.position.y = 0.14;
    stem.rotation.set(Math.cos(a) * lean, a, Math.sin(a) * lean);
    g.add(stem);
  }
  g.scale.setScalar(s);
  return g;
};
const book = (w: number, h: number, d: number, color: string) =>
  group(box(w, h, d, mat(color), 0.006), put(box(w - 0.012, h - 0.012, d, mat('#f6f0e0'), 0.003), [0.008, 0, 0.004]));
const cushion = (color: string, seed: number) => lump(0.24, 0.13, 0.24, mat(color, 'cloth'), seed, 0.06);
const steam = (n: number) => {
  const m = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.16, depthWrite: false });
  return group(...Array.from({ length: n }, (_, i) => put(ball(0.03 + i * 0.012, m), [Math.sin(i * 1.7) * 0.025, i * 0.055, 0])));
};
/** 圆牌子：红圈一道杠，中间画什么由 draw 决定 */
const sign = (r: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const art = drawn(256, 256, (c) => {
    c.fillStyle = '#fffdf8';
    c.fillRect(0, 0, 256, 256);
    c.save();
    draw(c);
    c.restore();
    c.strokeStyle = RED;
    c.lineWidth = 22;
    c.beginPath();
    c.arc(128, 128, 104, 0, 7);
    c.moveTo(55, 55);
    c.lineTo(201, 201);
    c.stroke();
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: art, roughness: 0.5 }));
  disc.receiveShadow = true;
  return group(put(cyl(r, r, 0.012, mat('#fffdf8')), [0, 0, 0.006], [Math.PI / 2, 0, 0]), put(disc, [0, 0, 0.013]));
};
const cigarette = (c: CanvasRenderingContext2D) => {
  c.fillStyle = INK;
  c.fillRect(56, 122, 96, 22);
  c.fillStyle = '#d98a3d';
  c.fillRect(156, 122, 40, 22);
  c.strokeStyle = INK;
  c.lineWidth = 8;
  c.beginPath();
  c.moveTo(66, 108);
  c.bezierCurveTo(50, 90, 82, 80, 66, 60);
  c.stroke();
};
const paw = (c: CanvasRenderingContext2D) => {
  c.fillStyle = INK;
  for (const [x, y, a, b] of [[128, 150, 34, 28], [80, 112, 15, 20], [112, 84, 15, 20], [146, 84, 15, 20], [178, 112, 15, 20]]) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, 7);
    c.fill();
  }
};

/** 蜷着睡的猫 */
const cat = (coat: number) => {
  const [fur, patch] = [['#d98d45', '#f3e3cb'], ['#2b2927', '#2b2927'], ['#efe9dd', '#8d8378'], ['#8c8781', '#e9e4da']][coat % 4];
  const f = mat(fur, 'cloth');
  const p = mat(patch, 'cloth');
  const ear = (x: number) => put(cyl(0, 0.03, 0.055, f, 4), [x, 0.072, 0], [0, Math.PI / 4, x * -3]);
  const head = group(
    put(ball(0.078, f), [0, 0, 0], [0, 0, 0], [1.08, 0.9, 0.95]),
    put(ball(0.036, p), [0, -0.022, 0.056], [0, 0, 0], [1.15, 0.75, 0.8]),
    put(ball(0.009, mat('#c9776a')), [0, -0.004, 0.084]),
    ear(-0.045),
    ear(0.045),
    ...[-0.032, 0.032].map((x) => put(ring(0.013, 0.0028, mat('#171312'), Math.PI), [x, 0.008, 0.069], [0, 0, Math.PI])),
  );
  return group(
    put(ball(0.19, f), [0, 0.09, 0], [0, 0, 0], [1.15, 0.62, 0.86]),
    put(ball(0.12, f), [0.11, 0.115, -0.02], [0, 0, 0], [1, 0.72, 0.95]),
    put(head, [-0.14, 0.115, 0.1], [0.1, -0.25, 0.12]),
    rope([[0.2, 0.05, 0.02], [0.2, 0.045, 0.13], [0.08, 0.045, 0.19], [-0.04, 0.045, 0.19]], 0.026, f),
    put(ball(0.027, p), [-0.05, 0.045, 0.19]),
  );
};

const clock = (hour: number) => {
  const z = 0.032;
  const hand = (len: number, w: number, a: number) =>
    put(group(put(box(w, len, 0.004, mat(INK), 0.002), [0, len / 2 - 0.02, 0])), [0, 0, z], [0, 0, -a]);
  return group(
    put(cyl(0.2, 0.2, 0.03, mat('#fbf8f1')), [0, 0, 0.015], [Math.PI / 2, 0, 0]),
    put(ring(0.2, 0.014, mat(INK)), [0, 0, 0.02]),
    ...Array.from({ length: 12 }, (_, i) =>
      put(box(0.008, i % 3 ? 0.018 : 0.034, 0.003, mat(INK), 0.001), [Math.sin((i * Math.PI) / 6) * 0.165, Math.cos((i * Math.PI) / 6) * 0.165, z - 0.001], [0, 0, (-i * Math.PI) / 6]),
    ),
    hand(0.12, 0.014, (hour * Math.PI) / 6),
    hand(0.165, 0.009, 0),
    put(cyl(0.012, 0.012, 0.01, mat(RED)), [0, 0, z], [Math.PI / 2, 0, 0]),
  );
};

/** 拉开多少的窗帘，0 是全拉上 */
const curtains = (open: number) => {
  const m = mat('#f1e9da', 'cloth');
  const [l, r, b, t] = WINDOW;
  const half = (r - l) / 2 + 0.1;
  const w = half * (1 - open * 0.72);
  const h = t - b + 0.42;
  const cloth = () => {
    const g = new THREE.PlaneGeometry(w, h, 60, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * (48 + open * 50)) * 0.022);
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, m.clone());
    (o.material as THREE.Material).side = THREE.DoubleSide;
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  const y = (b + t) / 2 - 0.08;
  const all = group(
    put(cyl(0.011, 0.011, r - l + 0.44, mat(BRASS, 'metal')), [(l + r) / 2, t + 0.14, BACK + 0.09], [0, 0, Math.PI / 2]),
    put(cloth(), [l - 0.1 + w / 2, y, BACK + 0.09]),
    put(cloth(), [r + 0.1 - w / 2, y, BACK + 0.09]),
  );
  // 换答案时窗帘不跟着弹
  all.userData.still = true;
  return all;
};

const alarm = (time: string) => {
  const face = new THREE.MeshStandardMaterial({
    color: '#111',
    roughness: 0.3,
    emissive: '#ffffff',
    emissiveMap: printed(time, { w: 256, h: 128, size: 84, ink: '#ffb48a', bg: '#140b08' }),
    emissiveIntensity: 1.1,
  });
  return group(
    put(box(0.26, 0.14, 0.09, mat(CREAM), 0.025), [0, 0.07, 0]),
    put(plane(0.22, 0.105, face), [0, 0.07, 0.0462]),
  );
};

const pot = (color: string, r = 0.13, h = 0.13) =>
  group(
    turned([[0, 0], [r * 0.94, 0], [r, 0.015], [r, h], [r * 0.93, h], [r * 0.93, 0.02], [0, 0.02]], mat(color, 'gloss')),
    put(turned([[0, 0.035], [r * 0.5, 0.028], [r * 1.02, 0], [0, 0]], mat(color, 'gloss')), [0, h, 0]),
    put(ball(0.018, mat(BRASS, 'metal')), [0, h + 0.05, 0]),
    ...[-1, 1].map((s) => put(ring(0.026, 0.008, mat(color, 'gloss')), [s * (r + 0.014), h * 0.75, 0], [Math.PI / 2, 0, 0])),
  );
const stove = () =>
  group(
    put(box(0.5, 0.02, 0.4, mat(INK, 'gloss'), 0.008), [0, 0.01, 0]),
    ...[-0.13, 0.13].map((x) => put(ring(0.08, 0.006, mat('#5a5a5a', 'metal')), [x, 0.024, 0], [Math.PI / 2, 0, 0])),
  );
const pan = () =>
  group(
    turned([[0, 0], [0.1, 0], [0.13, 0.035], [0.122, 0.035], [0.095, 0.01], [0, 0.01]], mat('#2a2a2a')),
    put(box(0.2, 0.014, 0.024, mat(WALNUT), 0.006), [0.22, 0.032, 0]),
  );

const shelfBoard = (y: number) =>
  group(
    put(box(1.08, 0.035, 0.24, mat(OAK), 0.008), [0.08, y, BACK + 0.12]),
    ...[-0.4, 0.56].map((x) => put(box(0.02, 0.1, 0.16, mat(INK), 0.004), [x, y - 0.06, BACK + 0.09])),
  );
const LOW = 1.56;
const HIGH = 2.12;

const table = (cards: boolean) => {
  const g = group(
    put(cyl(0.29, 0.29, 0.032, mat(WALNUT), 60), [0, 0.29, 0]),
    ...[0, 1, 2].map((i) => put(cyl(0.016, 0.012, 0.29, mat(WALNUT)), [Math.cos(i * 2.1) * 0.2, 0.145, Math.sin(i * 2.1) * 0.2])),
  );
  if (cards) {
    // PoCow 的牌和筹码
    for (let i = 0; i < 5; i++)
      g.add(put(box(0.062, 0.002, 0.088, mat(i === 4 ? INK : '#fffdf8'), 0.001), [-0.1 + i * 0.042, 0.309 + i * 0.0015, 0.1], [0, 0.28 - i * 0.14, 0]));
    [RED, INK, '#dfa62f'].forEach((c, i) =>
      g.add(...Array.from({ length: 5 - i }, (_, k) => put(cyl(0.026, 0.026, 0.009, mat(k % 2 ? '#fffaf0' : c)), [-0.02 + i * 0.065, 0.311 + k * 0.0095, -0.1 - i * 0.012]))),
    );
  } else g.add(put(mug('#5f8294'), [0.08, 0.306, 0.05], [0, 0.8, 0]), put(mug('#d9a14c'), [-0.1, 0.306, -0.06], [0, 2.6, 0]));
  return g;
};

const SEATS: [number, number, string][] = [
  [-0.66, 0.62, '#c96a4a'],
  [0.42, 0.72, '#5f7f86'],
  [0.4, 0.0, '#dcae52'],
  [-0.58, -0.02, '#8a9b77'],
];
const seats = (n: number) => SEATS.slice(0, n).map(([x, z, c], i) => put(cushion(c, 20 + i), [x, 0.06, z], [0, i, 0]));
const fairyLights = () => {
  const pts: [number, number, number][] = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return [-2.2 + t * 4.4, 3.14 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.2, BACK + 0.05];
  });
  return group(
    rope(pts, 0.005, mat(INK), 140),
    ...pts.map((p, i) => {
      const b = put(ball(0.024, glow(['#ffcf87', '#ffb0a0', '#ffe3b0'][i % 3], 2.6)), [p[0], p[1] - 0.035, p[2] + 0.01]);
      b.castShadow = false;
      return b;
    }),
  );
};

/** 门轴在右边，往走廊里开 */
const door = (open: number, number: string, hanger: boolean) => {
  const w = DOOR[1] - DOOR[0] - 0.02;
  const h = DOOR[3] - 0.02;
  const m = mat('#efe9dc');
  const leaf = group(
    put(box(w, h, 0.045, m, 0.008), [-w / 2, h / 2 + 0.01, 0]),
    ...[0.52, 1.45].map((y) => put(box(w - 0.24, y < 1 ? 0.66 : 0.86, 0.012, mat('#e4dccb'), 0.005), [-w / 2, y, 0.021])),
    put(cyl(0.03, 0.03, 0.02, mat(BRASS, 'metal')), [-w + 0.08, 1.02, 0.03], [Math.PI / 2, 0, 0]),
    put(ball(0.034, mat(BRASS, 'metal')), [-w + 0.08, 1.02, 0.07]),
  );
  const plate = new THREE.MeshStandardMaterial({ map: printed(number, { w: 256, h: 160, size: 118, ink: '#fff', bg: INK }), roughness: 0.4 });
  leaf.add(put(box(0.19, 0.12, 0.012, mat(INK), 0.01), [-w / 2, 1.68, 0.032]), put(plane(0.176, 0.106, plate), [-w / 2, 1.68, 0.0392]));
  if (hanger)
    leaf.add(
      put(ring(0.042, 0.007, mat(RED)), [-w + 0.08, 1.0, 0.075]),
      put(box(0.1, 0.24, 0.008, mat(RED), 0.004), [-w + 0.08, 0.84, 0.075]),
      put(box(0.056, 0.012, 0.004, mat('#fff'), 0.002), [-w + 0.08, 0.84, 0.081]),
    );
  return put(leaf, [DOOR[1] - 0.01, 0, BACK - 0.05], [0, -open, 0]);
};

const screenArt = () =>
  drawn(256, 160, (c) => {
    c.fillStyle = '#f7f7f5';
    c.fillRect(0, 0, 256, 160);
    c.fillStyle = INK;
    c.fillRect(22, 24, 96, 14);
    c.fillStyle = '#c9c9c5';
    for (let i = 0; i < 6; i++) c.fillRect(22, 54 + i * 15, 210 - ((i * 37) % 70), 6);
  });
const laptop = () =>
  group(
    put(box(0.34, 0.014, 0.23, mat('#c9cccf', 'metal'), 0.006), [0, 0.007, 0]),
    put(box(0.29, 0.003, 0.11, mat('#3b3d40'), 0.001), [0, 0.0155, -0.03]),
    put(
      group(
        put(box(0.34, 0.22, 0.01, mat('#c9cccf', 'metal'), 0.005), [0, 0.11, 0]),
        put(plane(0.32, 0.2, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: screenArt(), emissiveIntensity: 0.75 })), [0, 0.11, 0.0055]),
      ),
      [0, 0.012, -0.112],
      [-0.3, 0, 0],
    ),
  );
const deskLamp = () =>
  group(
    put(cyl(0.07, 0.075, 0.018, mat(RED, 'gloss')), [0, 0.009, 0]),
    put(cyl(0.008, 0.008, 0.36, mat(BRASS, 'metal')), [0, 0.19, 0], [0, 0, 0.12]),
    put(cyl(0.008, 0.008, 0.24, mat(BRASS, 'metal')), [-0.12, 0.41, 0], [0, 0, 1.1]),
    put(turned([[0.075, 0], [0.03, 0.09], [0.012, 0.1]], mat(RED, 'gloss')), [-0.23, 0.38, 0], [0, 0, 0.25]),
    put(ball(0.03, glow('#ffd9a0', 3)), [-0.232, 0.385, 0]),
  );
const books = (n: number) => {
  const colors = ['#c65b3c', '#33506a', '#e0b04a', '#5f7a5c', '#efe6d2', '#8c3f3a', '#2f2f2f'];
  let y = 0;
  return group(
    ...Array.from({ length: n }, (_, i) => {
      const h = 0.026 + ((i * 7) % 4) * 0.007;
      y += h;
      return put(book(0.2 + ((i * 5) % 3) * 0.012, h, 0.15, colors[i % 7]), [((i * 3) % 4) * 0.007, y - h / 2, 0], [0, ((i * 5) % 7) * 0.09 - 0.2, 0]);
    }),
  );
};
/** 桌面上的东西都朝着椅子 */
const onDesk = (o: THREE.Object3D, z: number, x = 0) => put(o, [W / 2 - 0.31 + x, 0.753, z], [0, -Math.PI / 2, 0]);

export const FURNISH: Record<Habit, Make[]> = {
  // 几点睡：墙上的钟；窗外的天色在 stage.ts 的 MOODS
  sleep: [10, 11, 0, 1, 2.5].map((h) => () => put(clock(h), [1.4, 2.68, BACK])),
  // 几点起：床头的闹钟，还有窗帘拉开多少
  wake: ['6:30', '8:00', '9:00', '10:00', '11:30'].map((t, i) => () =>
    group(put(alarm(t), [-0.93, 0.53, BACK + 0.28], [0, 0.12, 0]), curtains([1, 0.85, 0.65, 0.4, 0.12][i])),
  ),
  clean: [
    () => {
      const m = mat('#f1f1ee', 'gloss');
      return group(
        put(cyl(0.17, 0.175, 0.075, m, 60), [0.85, 0.045, 1.12]),
        put(cyl(0.05, 0.05, 0.02, mat(INK, 'gloss')), [0.85, 0.09, 1.12]),
        put(ball(0.008, glow('#7dffb0', 2)), [0.85, 0.086, 1.24]),
      );
    },
    () => {
      const g = group(put(turned([[0, 0], [0.17, 0], [0.21, 0.28], [0.2, 0.3], [0.19, 0.28], [0.16, 0.02], [0, 0.02]], mat('#d9bd8c', 'cloth')), [0.85, 0, 1.05]));
      ['#5f8294', '#f3eee2', '#c96a4a'].forEach((c, i) => g.add(put(box(0.27, 0.06, 0.21, mat(c, 'cloth'), 0.025), [0.85, 0.25 + i * 0.055, 1.05], [0, i * 0.3, 0])));
      return g;
    },
    () =>
      group(
        put(lump(0.2, 0.06, 0.15, mat('#5f8294', 'cloth'), 31, 0.5), [0.72, 0.02, 1.15]),
        put(lump(0.09, 0.04, 0.05, mat('#f3eee2', 'cloth'), 32, 0.4), [1.15, 0.015, 1.24], [0, 0.6, 0]),
        put(lump(0.09, 0.04, 0.05, mat('#f3eee2', 'cloth'), 33, 0.4), [0.36, 0.015, 1.3], [0, -0.7, 0]),
      ),
    () => {
      const r = rng(4);
      const g = group(
        put(lump(0.3, 0.17, 0.24, mat('#5f8294', 'cloth'), 41, 0.5), [0.95, 0.05, 1.02]),
        put(lump(0.22, 0.13, 0.19, mat('#c96a4a', 'cloth'), 42, 0.55), [0.78, 0.12, 1.14]),
        put(lump(0.18, 0.09, 0.15, mat('#2f3336', 'cloth'), 43, 0.5), [1.13, 0.13, 1.14]),
        put(box(0.34, 0.035, 0.34, mat('#c79a66'), 0.004), [0.2, 0.018, 1.27], [0, 0.5, 0]),
        put(box(0.34, 0.012, 0.34, mat('#d9ae7a'), 0.003), [0.13, 0.16, 1.13], [-1.15, 0.5, 0, ]),
        put(box(0.3, 0.26, 0.26, mat('#b98a57'), 0.004), [1.72, 0.13, 1.22], [0, -0.35, 0]),
      );
      for (let i = 0; i < 6; i++) g.add(put(lump(0.04, 0.035, 0.04, mat('#fffdf8'), 50 + i, 0.7), [-0.95 + r() * 1.5, 0.018, 1.18 + r() * 0.25]));
      return g;
    },
  ],
  cook: [
    () => {
      const g = group(
        put(stove(), [-0.12, 0.863, BACK + 0.28]),
        put(pot(RED), [-0.25, 0.89, BACK + 0.28]),
        put(steam(4), [-0.25, 1.1, BACK + 0.28]),
        put(pan(), [0.01, 0.89, BACK + 0.28], [0, -0.9, 0]),
        put(box(0.26, 0.02, 0.18, mat(OAK), 0.006), [0.42, 0.873, BACK + 0.3], [0, 0.15, 0]),
        put(ball(0.036, mat('#d5402b', 'gloss')), [0.37, 0.915, BACK + 0.28]),
        put(ball(0.034, mat('#d5402b', 'gloss')), [0.44, 0.913, BACK + 0.32]),
        put(cyl(0.012, 0.022, 0.17, mat('#5f9150', 'skin')), [0.45, 0.9, BACK + 0.24], [0, 0.5, Math.PI / 2]),
      );
      // 挂着的铲子、勺子
      g.add(put(cyl(0.007, 0.007, 0.8, mat(BRASS, 'metal')), [0.08, 1.4, BACK + 0.04], [0, 0, Math.PI / 2]));
      [-0.22, -0.1, 0.26].forEach((x, i) =>
        g.add(put(group(put(box(0.014, 0.17, 0.008, mat(i ? WALNUT : INK), 0.003), [0, -0.085, 0]), put(box(0.05, 0.075, 0.008, mat(i ? OAK : INK), 0.015), [0, -0.2, 0])), [x, 1.4, BACK + 0.05])),
      );
      return g;
    },
    () => group(put(stove(), [-0.12, 0.863, BACK + 0.28]), put(pot('#e8c25a'), [-0.25, 0.89, BACK + 0.28]), put(pan(), [0.01, 0.89, BACK + 0.28], [0, -0.9, 0])),
    () => {
      const white = mat('#fbfaf6', 'gloss');
      return group(
        put(box(0.26, 0.17, 0.25, white, 0.06), [-0.18, 0.95, BACK + 0.28]),
        put(box(0.08, 0.012, 0.02, mat(INK), 0.004), [-0.18, 0.96, BACK + 0.41]),
        put(ball(0.007, glow('#ff8a4c', 3)), [-0.18, 0.93, BACK + 0.408]),
        put(turned([[0, 0], [0.075, 0], [0.06, 0.16], [0.03, 0.18], [0, 0.18]], mat('#9fb0b8', 'metal')), [0.28, 0.863, BACK + 0.28]),
        put(ring(0.05, 0.008, mat(INK), Math.PI), [0.35, 0.95, BACK + 0.28], [0, 0, -Math.PI / 2]),
      );
    },
    () => {
      const kraft = mat('#cfa06a');
      const cup = (x: number, z: number, c: string) =>
        group(put(turned([[0, 0], [0.045, 0], [0.06, 0.12], [0, 0.12]], mat(c)), [x, 0.863, z]), put(cyl(0.061, 0.061, 0.006, mat('#fffdf8')), [x, 0.986, z]));
      return group(
        put(box(0.25, 0.27, 0.15, kraft, 0.006), [-0.2, 0.998, BACK + 0.26], [0, 0.18, 0]),
        put(ring(0.045, 0.006, mat('#a87843'), Math.PI), [-0.2, 1.13, BACK + 0.26], [0, 0.18, 0]),
        cup(0.1, BACK + 0.32, RED),
        cup(0.27, BACK + 0.26, '#e0b04a'),
      );
    },
  ],
  guests: [
    () => group(...seats(1)),
    () => group(put(table(false), [-0.1, 0.02, 0.4]), ...seats(2)),
    () => group(put(table(false), [-0.1, 0.02, 0.4]), ...seats(4)),
    () => group(put(table(true), [-0.1, 0.02, 0.4]), ...seats(4), fairyLights()),
  ],
  music: [
    () => put(plant(1.7, 9), [-1.9, 0, 1.02]),
    () => {
      const m = mat(INK);
      return put(
        group(
          put(box(0.36, 0.42, 0.34, mat(OAK), 0.015), [0, 0.21, 0]),
          put(cyl(0.06, 0.065, 0.014, m), [0, 0.427, 0]),
          put(cyl(0.008, 0.008, 0.22, m), [0, 0.53, 0]),
          put(ring(0.085, 0.01, m, Math.PI), [0, 0.565, 0]),
          ...[-1, 1].map((s) => put(cyl(0.05, 0.05, 0.035, mat(RED)), [s * 0.08, 0.55, 0], [0, 0, Math.PI / 2])),
        ),
        [-1.88, 0, 1.05],
      );
    },
    () => {
      // PlaVin 的唱机
      const black = mat('#141414', 'gloss');
      return put(
        group(
          put(box(0.5, 0.36, 0.4, mat(WALNUT), 0.012), [0, 0.2, 0]),
          ...Array.from({ length: 12 }, (_, i) => put(box(0.03, 0.26, 0.02, mat(['#c65b3c', '#efe6d2', '#33506a', '#1c1c1c', '#e0b04a', '#7f9478'][(i * 5) % 6]), 0.002), [-0.2 + i * 0.036, 0.2, 0.196])),
          put(box(0.44, 0.05, 0.34, mat(OAK), 0.01), [0, 0.415, 0]),
          put(cyl(0.145, 0.145, 0.014, black, 64), [-0.05, 0.45, 0]),
          put(cyl(0.05, 0.05, 0.004, mat(RED)), [-0.05, 0.459, 0]),
          put(cyl(0.024, 0.024, 0.03, mat('#c9cccf', 'metal')), [0.16, 0.455, -0.1]),
          put(box(0.012, 0.01, 0.2, mat('#c9cccf', 'metal'), 0.004), [0.125, 0.476, 0.0], [0, -0.36, 0]),
        ),
        [-1.86, 0, 1.05],
        [0, 0.22, 0],
      );
    },
    () => {
      const wood = mat('#d08a45', 'gloss');
      const body = new THREE.Shape();
      body.moveTo(0, 0);
      body.bezierCurveTo(0.2, 0, 0.24, 0.17, 0.15, 0.25);
      body.bezierCurveTo(0.11, 0.3, 0.17, 0.4, 0.08, 0.44);
      body.lineTo(-0.08, 0.44);
      body.bezierCurveTo(-0.17, 0.4, -0.11, 0.3, -0.15, 0.25);
      body.bezierCurveTo(-0.24, 0.17, -0.2, 0, 0, 0);
      const b = new THREE.Mesh(new THREE.ExtrudeGeometry(body, { depth: 0.07, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 24 }), wood);
      b.castShadow = b.receiveShadow = true;
      const guitar = group(
        b,
        put(cyl(0.047, 0.047, 0.004, mat('#1c120b')), [0, 0.28, 0.079], [Math.PI / 2, 0, 0]),
        put(box(0.11, 0.022, 0.014, mat('#2a1a10'), 0.004), [0, 0.14, 0.084]),
        put(box(0.046, 0.5, 0.022, mat('#3a2415'), 0.005), [0, 0.64, 0.075]),
        put(box(0.07, 0.13, 0.02, mat('#2a1a10'), 0.008), [0, 0.94, 0.068]),
        ...[-1, 1].flatMap((s) => [0.91, 0.945, 0.98].map((y) => put(ball(0.009, mat('#d8d8d4', 'metal')), [s * 0.044, y, 0.068]))),
        ...[-0.014, -0.005, 0.005, 0.014].map((x) => put(box(0.0016, 0.78, 0.0016, mat('#e8e4da', 'metal'), 0.0005), [x, 0.53, 0.0895])),
      );
      return group(
        put(box(0.4, 0.38, 0.22, mat(INK), 0.02), [-1.98, 0.19, 0.86]),
        put(box(0.35, 0.27, 0.01, mat('#4a4338', 'cloth'), 0.005), [-1.98, 0.165, 0.973]),
        ...[0, 1, 2].map((i) => put(cyl(0.013, 0.013, 0.014, mat(BRASS, 'metal')), [-2.08 + i * 0.06, 0.335, 0.972], [Math.PI / 2, 0, 0])),
        put(guitar, [-1.6, 0.02, 1.08], [-0.24, 0.12, 0.05]),
      );
    },
  ],
  pets: [
    ({ coat }) => put(cat(coat), [-1.62, 0.52, 0.12], [0, 0.35, 0], 1.25),
    () =>
      // 给它留着的窝和饭碗
      group(
        put(ring(0.2, 0.07, mat('#d9c3a0', 'cloth')), [-0.86, 0.07, 1.16], [Math.PI / 2, 0, 0]),
        put(cyl(0.2, 0.2, 0.04, mat('#f3eee2', 'cloth')), [-0.86, 0.03, 1.16]),
        put(ball(0.045, mat(RED, 'cloth')), [-0.42, 0.045, 1.28]),
      ),
    () => put(sign(0.12, paw), [0.79, 1.5, BACK]),
    () => {
      const w = mat('#fbfaf6', 'gloss');
      return put(
        group(
          put(cyl(0.12, 0.13, 0.5, w, 60), [0, 0.25, 0]),
          ...Array.from({ length: 9 }, (_, i) => put(ring(0.1255, 0.0035, mat('#c9c9c4')), [0, 0.07 + i * 0.03, 0], [Math.PI / 2, 0, 0])),
          put(cyl(0.085, 0.085, 0.006, mat(INK)), [0, 0.502, 0]),
          put(ball(0.008, glow('#8fd0ff', 2.5)), [0, 0.43, 0.124]),
        ),
        [-0.86, 0, 1.12],
      );
    },
  ],
  share: [
    () =>
      group(
        shelfBoard(LOW),
        ...['#c96a4a', '#5f8294', '#dcae52', '#8a9b77'].map((c, i) => put(mug(c), [-0.36 + i * 0.115, LOW + 0.018, BACK + 0.12], [0, 0.5, 0])),
        put(turned([[0, 0], [0.09, 0], [0.13, 0.07], [0.122, 0.07], [0.085, 0.01], [0, 0.01]], mat(CREAM, 'gloss')), [0.24, LOW + 0.018, BACK + 0.12]),
        ...[[0.2, '#d5402b'], [0.28, '#e2a33b'], [0.24, '#7ea04d']].map(([x, c], i) => put(ball(0.042, mat(c as string, 'skin')), [x as number, LOW + 0.085, BACK + 0.1 + i * 0.03])),
        put(books(4), [0.5, LOW + 0.018, BACK + 0.12]),
      ),
    () =>
      group(
        shelfBoard(LOW),
        ...['#c96a4a', '#5f8294'].map((c, i) => put(mug(c), [-0.34 + i * 0.13, LOW + 0.018, BACK + 0.12], [0, 0.5, 0])),
        put(turned([[0, 0], [0.09, 0], [0.13, 0.07], [0.122, 0.07], [0.085, 0.01], [0, 0.01]], mat(CREAM, 'gloss')), [0.1, LOW + 0.018, BACK + 0.12]),
        // 便利贴：用之前说一声
        ...[[0.36, '#f4d85c', 0.06], [0.47, '#f3a9a0', -0.09]].map(([x, c, a]) => put(box(0.085, 0.085, 0.003, mat(c as string), 0.001), [x as number, LOW + 0.14, BACK + 0.004], [0, 0, a as number])),
        put(books(2), [0.42, LOW + 0.018, BACK + 0.12]),
      ),
    () =>
      group(
        shelfBoard(LOW),
        put(pot('#5f8294', 0.1, 0.1), [-0.28, LOW + 0.018, BACK + 0.12]),
        ...[0, 1, 2, 3].map((i) => put(turned([[0, 0], [0.06, 0], [0.105, 0.03], [0.1, 0.034], [0.055, 0.008], [0, 0.008]], mat(CREAM, 'gloss')), [0.1, LOW + 0.018 + i * 0.013, BACK + 0.12])),
        put(turned([[0, 0], [0.05, 0], [0.05, 0.14], [0.044, 0.14], [0.044, 0.01], [0, 0.01]], mat('#c8704a')), [0.42, LOW + 0.018, BACK + 0.12]),
        ...[0, 1, 2].map((i) => put(box(0.012, 0.2, 0.01, mat(OAK), 0.004), [0.4 + i * 0.02, LOW + 0.16, BACK + 0.12], [0, i, (i - 1) * 0.18])),
      ),
    () => {
      // 两扇小柜门，各挂各的锁
      const g = group(put(box(1.08, 0.42, 0.25, mat(OAK), 0.01), [0.08, LOW + 0.19, BACK + 0.13]));
      for (const s of [-1, 1])
        g.add(
          put(box(0.5, 0.36, 0.016, mat(s < 0 ? '#5f8294' : '#c96a4a'), 0.008), [0.08 + s * 0.264, LOW + 0.19, BACK + 0.262]),
          put(ring(0.018, 0.005, mat('#d8d8d4', 'metal')), [0.08 + s * 0.07, LOW + 0.21, BACK + 0.28]),
          put(box(0.05, 0.042, 0.02, mat(BRASS, 'metal'), 0.006), [0.08 + s * 0.07, LOW + 0.178, BACK + 0.284]),
        );
      return g;
    },
  ],
  smoke: [
    () =>
      group(
        put(turned([[0, 0], [0.055, 0], [0.065, 0.028], [0.055, 0.028], [0.048, 0.01], [0, 0.01]], mat('#33506a', 'gloss')), [-1.02, WINDOW[2] + 0.004, BACK + 0.09]),
        put(cyl(0.006, 0.006, 0.085, mat('#fffdf8')), [-0.985, WINDOW[2] + 0.04, BACK + 0.1], [0, 0, -1.15]),
        put(ball(0.0075, glow('#ff6a2c', 3)), [-0.945, WINDOW[2] + 0.057, BACK + 0.1]),
        put(steam(6), [-0.94, WINDOW[2] + 0.1, BACK + 0.1], [0, 0, 0], 0.6),
      ),
    // 不介意：窗台上放盆绿的，开着通风
    () => put(plant(0.8, 3), [-1.02, WINDOW[2], BACK + 0.08]),
    () => put(sign(0.12, cigarette), [2.06, 1.62, BACK]),
    () => put(sign(0.19, cigarette), [2.06, 1.62, BACK]),
  ],
  drink: [
    () =>
      group(
        shelfBoard(HIGH),
        ...[['#23402c', 0.32], ['#5b1f1c', 0.3], ['#c08a3a', 0.26], ['#23402c', 0.32], ['#d8d2c2', 0.28]].map(([c, h], i) =>
          put(bottle(c as string, h as number), [-0.36 + i * 0.11, HIGH + 0.018, BACK + 0.12]),
        ),
        ...[0.3, 0.4, 0.5].map((x) => put(wineGlass(), [x, HIGH + 0.018, BACK + 0.12])),
      ),
    () => group(shelfBoard(HIGH), put(bottle('#5b1f1c'), [-0.3, HIGH + 0.018, BACK + 0.12]), ...[-0.14, -0.04].map((x) => put(wineGlass(), [x, HIGH + 0.018, BACK + 0.12])), put(plant(0.8, 12), [0.4, HIGH + 0.018, BACK + 0.12])),
    () => group(shelfBoard(HIGH), ...['#efe6d2', '#c96a4a', '#5f8294'].map((c, i) => put(mug(c), [-0.34 + i * 0.12, HIGH + 0.018, BACK + 0.12], [0, 0.5, 0])), put(plant(0.95, 14), [0.36, HIGH + 0.018, BACK + 0.12])),
    () => {
      const c = mat('#7f9a92', 'gloss');
      return group(
        shelfBoard(HIGH),
        put(turned([[0, 0], [0.06, 0], [0.09, 0.05], [0.075, 0.11], [0.03, 0.125], [0.012, 0.15], [0, 0.152]], c), [-0.16, HIGH + 0.018, BACK + 0.12]),
        put(rope([[-0.09, HIGH + 0.06, BACK + 0.12], [-0.04, HIGH + 0.08, BACK + 0.12], [-0.015, HIGH + 0.125, BACK + 0.12]], 0.012, c, 16), [0, 0, 0]),
        put(ring(0.045, 0.008, c, Math.PI), [-0.235, HIGH + 0.08, BACK + 0.12], [0, 0, Math.PI / 2]),
        ...[0.12, 0.22].map((x) => put(turned([[0, 0], [0.022, 0], [0.036, 0.045], [0.031, 0.045], [0.018, 0.006], [0, 0.006]], c), [x, HIGH + 0.018, BACK + 0.12])),
        put(cyl(0.045, 0.045, 0.12, mat('#c8704a')), [0.44, HIGH + 0.078, BACK + 0.12]),
      );
    },
  ],
  // 想和室友多亲近：门开多大
  social: [1.35, 0.8, 0.3, 0].map((open, i) => ({ door: n }) => door(open, n, i === 3)),
  study: [
    () => group(onDesk(laptop(), 0.1, -0.02), onDesk(books(7), -0.38, 0.06), onDesk(books(3), 0.55, 0.08), onDesk(deskLamp(), -0.32, 0.19)),
    () => group(onDesk(laptop(), 0.1, -0.02), onDesk(books(3), -0.36, 0.06)),
    () => group(onDesk(books(2), -0.2, 0), onDesk(mug('#dcae52'), 0.2, -0.04), onDesk(plant(0.8, 21), 0.5, 0.1)),
    () => {
      // 不学习的桌子：电视和手柄
      const pad = group(put(box(0.15, 0.03, 0.07, mat(INK), 0.015), [0, 0.016, 0]), ...[-1, 1].map((s) => put(ball(0.03, mat(INK)), [s * 0.06, 0.018, 0.03], [0, 0, 0], [1, 0.7, 1.3])));
      const tv = group(
        put(box(0.62, 0.38, 0.03, mat(INK, 'gloss'), 0.012), [0, 0.25, 0]),
        put(plane(0.58, 0.34, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: gameArt(), emissiveIntensity: 0.8 })), [0, 0.25, 0.016]),
        put(box(0.2, 0.012, 0.14, mat(INK), 0.005), [0, 0.006, 0]),
        put(box(0.04, 0.08, 0.02, mat(INK), 0.005), [0, 0.04, -0.005]),
      );
      return group(onDesk(tv, 0.0, 0.14), onDesk(pad, 0.1, -0.16));
    },
  ],
};

const gameArt = () =>
  drawn(256, 150, (c) => {
    c.fillStyle = '#8fc9e8';
    c.fillRect(0, 0, 256, 150);
    c.fillStyle = '#fff';
    c.fillRect(40, 28, 46, 12);
    c.fillRect(52, 18, 24, 12);
    c.fillStyle = '#5b9b52';
    c.fillRect(0, 118, 256, 32);
    c.fillStyle = '#e0a63a';
    for (const x of [120, 144, 168]) c.fillRect(x, 66, 20, 20);
    c.fillStyle = RED;
    c.fillRect(84, 94, 16, 24);
  });
