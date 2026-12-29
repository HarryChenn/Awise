import * as THREE from 'three';
import { BED, BOARD, D, DESK, DESKTOP, DOOR, DOORWAY, H, LAMP, MID, NIGHT, TABLE, W, WINDOW } from './frame';
import { box, cushion, cyl, drape, drawn, drum, group, lay, pill, plane, put, ring, rope, tablet, turned } from './kit';
import { Paint, PLAIN as C, RED } from './paints';
import { rng } from './seed';
import { cloth, cork, mat, planks, plaster, wood, wool } from './stuff';

/** 谁家都有的：房子、床、灶台、桌椅。颜色都是木头、白漆、亚麻，不抢答案 */

export const BACK = -D / 2;
/** 墙厚 */
const T = 0.14;

/** 门窗外面那圈白框：上、左、右三条，bottom 给了就再加一条 */
const casing = (l: number, r: number, b: number, t: number, w: number, bottom = false) => {
  const m = mat(C.white, 'satin');
  const wide = r - l + w * 2;
  return group(
    put(box(w, t - b, 0.035, m, 0.006), [l - w / 2, (b + t) / 2, BACK + 0.012]),
    put(box(w, t - b, 0.035, m, 0.006), [r + w / 2, (b + t) / 2, BACK + 0.012]),
    put(box(wide + 0.03, w, 0.045, m, 0.008), [(l + r) / 2, t + w / 2, BACK + 0.016]),
    ...(bottom ? [put(box(wide + 0.1, 0.045, 0.2, m, 0.012), [(l + r) / 2, b - 0.022, BACK + 0.07])] : []),
  );
};

export function shell(p: Paint) {
  const g = new THREE.Group();
  // 墙都往外多出一截，互相压住，墙角才不漏光
  const o = 0.3;
  const wall = plaster(p.wall);
  const ceiling = plaster(C.white);
  // 两面都记进影子图，不然墙角会漏进一条亮线
  wall.shadowSide = ceiling.shadowSide = THREE.DoubleSide;
  const face = new THREE.Shape();
  face.moveTo(-W / 2 - o, -0.01);
  face.lineTo(W / 2 + o, -0.01);
  face.lineTo(W / 2 + o, H + o);
  face.lineTo(-W / 2 - o, H + o);
  for (const [l, r, b, t] of [DOOR, WINDOW]) face.holes.push(new THREE.Path([new THREE.Vector2(l, b), new THREE.Vector2(l, t), new THREE.Vector2(r, t), new THREE.Vector2(r, b)]));
  const slab = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const floor = put(slab(W, 0.12, D + 1.6, planks(p.floor)), [0, -0.06, -0.8]);
  const parts = [
    put(new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: T, bevelEnabled: false }), wall), [0, 0, BACK - T]),
    put(slab(o, H + o, D + o, wall), [-W / 2 - o / 2, (H + o) / 2, -o / 2]),
    put(slab(o, H + o, D + o, wall), [W / 2 + o / 2, (H + o) / 2, -o / 2]),
    put(slab(W + o * 2, o, D + o, ceiling), [0, H + o / 2, -o / 2]),
    floor,
  ];
  for (const m of parts) {
    m.receiveShadow = true;
    m.castShadow = m !== floor;
    m.userData.wall = true;
    g.add(m);
  }

  const trim = mat(C.white, 'satin');
  const [dl, dr, , dt] = DOOR;
  const [wl, wr, wb, wt] = WINDOW;
  const skirt = (from: number, to: number) => put(box(to - from, 0.11, 0.022, trim, 0.006), [(from + to) / 2, 0.055, BACK + 0.01]);
  g.add(
    casing(dl, dr, 0, dt, 0.09),
    casing(wl, wr, wb, wt, 0.075, true),
    skirt(-W / 2, dl - 0.09),
    skirt(dr + 0.09, W / 2),
    ...[-1, 1].map((s) => put(box(0.022, 0.11, D, trim, 0.006), [s * (W / 2 - 0.01), 0.055, 0])),
    // 门洞、窗洞的内侧
    ...[dl, dr].map((x) => put(box(0.02, dt, T + 0.02, trim, 0.003), [x, dt / 2, BACK - T / 2])),
    put(box(dr - dl, 0.02, T + 0.02, trim, 0.003), [DOORWAY, dt, BACK - T / 2]),
    // 推拉窗：一圈窗框，中间一横
    ...[wl + 0.025, wr - 0.025].map((x) => put(box(0.05, wt - wb, 0.05, trim, 0.008), [x, (wb + wt) / 2, BACK - 0.07])),
    ...[wb + 0.03, (wb + wt) / 2 + 0.02, wt - 0.025].map((y) => put(box(wr - wl, 0.05, 0.05, trim, 0.008), [BED, y, BACK - 0.07])),
    put(box(0.026, wt - wb, 0.03, trim, 0.006), [BED, (wb + wt) / 2, BACK - 0.075]),
  );

  // 门外的走廊：亮着灯，门开多大就露出多少
  const lit = (c: string, k: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.9 });
  const cream = lit('#f0dcb6', 0.62);
  g.add(
    put(plane(2.2, H, cream), [DOORWAY, H / 2, BACK - 1.5]),
    put(plane(1.5, H, cream), [DOORWAY + 0.85, H / 2, BACK - 0.86], [0, -Math.PI / 2, 0]),
    put(plane(1.5, H, cream), [DOORWAY - 0.9, H / 2, BACK - 0.86], [0, Math.PI / 2, 0]),
    put(plane(1.9, 1.5, lit('#fff6e2', 0.9)), [DOORWAY, H - 0.6, BACK - 0.86], [Math.PI / 2, 0, 0]),
    put(box(2.2, 0.12, 0.02, trim, 0.004), [DOORWAY, 0.06, BACK - 1.49]),
    // 走廊墙上一幅画
    put(box(0.36, 0.46, 0.02, mat(C.iron), 0.004), [DOORWAY - 0.12, 1.52, BACK - 1.48]),
    put(plane(0.3, 0.4, lit('#d9c39a', 0.4)), [DOORWAY - 0.12, 1.52, BACK - 1.465]),
    put(plane(0.16, 0.16, lit(p.pop, 0.35)), [DOORWAY - 0.12, 1.55, BACK - 1.46]),
  );
  return g;
}

/** 一格抽屉或柜门：面板加一个拉手 */
const front = (w: number, h: number, m: THREE.Material, pull: THREE.Material, side = 0) =>
  group(
    box(w, h, 0.02, m, 0.005),
    side ? put(pill(0.006, 0.12, pull), [side * (w / 2 - 0.035), h / 2 - 0.12, 0.024]) : put(pill(0.006, 0.12, pull), [0, h / 2 - 0.045, 0.024], [0, 0, Math.PI / 2]),
  );

/** kind 是四种摆设里的哪一种，见 profile.ts 的 kindOf */
export function basics(p: Paint, seed: number) {
  const g = new THREE.Group();
  const oak = wood(p.wood);
  const white = cloth(C.sheet);
  const steel = mat(C.steel, 'metal');
  const black = mat(C.black, 'satin');

  // 床：木床架、床垫、铺开的被子、两只枕头
  const foot = 0.56;
  g.add(
    put(box(1.36, 0.98, 0.05, oak, 0.014), [BED, 0.49, BACK + 0.04]),
    ...[-1, 1].map((s) => put(box(0.035, 0.2, 1.96, oak, 0.01), [BED + s * 0.655, 0.27, -0.42])),
    put(box(1.34, 0.2, 0.035, oak, 0.01), [BED, 0.27, foot]),
    ...[-1, 1].map((s) => put(box(0.06, 0.3, 0.06, oak, 0.01), [BED + s * 0.63, 0.15, foot - 0.02])),
    put(box(1.26, 0.24, 1.92, white, 0.07), [BED, 0.42, -0.43]),
    put(drape(0.6, -0.72, foot - 0.03, 0.06, 0.25, cloth('#d4c9b6'), 3 + seed), [BED, 0.6, 0]),
    // 翻下来的被头
    put(box(1.29, 0.05, 0.3, white, 0.024), [BED, 0.6, -0.72], [0.02, 0, 0]),
    ...[-1, 1].map((s) => put(box(0.03, 0.17, 0.3, white, 0.014), [BED + s * 0.655, 0.53, -0.72])),
    ...[-0.3, 0.3].map((x, i) => put(cushion(0.58, 0.42, 0.2, white, 4 + i), [BED + x, 0.68, -1.17], [0.62, i ? -0.05 : 0.06, 0])),
  );

  // 床头柜
  const [nx, ny, nz] = NIGHT;
  g.add(
    put(box(0.36, 0.3, 0.34, oak, 0.01), [nx, ny - 0.15, nz]),
    put(front(0.32, 0.13, oak, mat(C.brass, 'metal')), [nx, ny - 0.085, nz + 0.175]),
    put(front(0.32, 0.12, oak, mat(C.brass, 'metal')), [nx, ny - 0.215, nz + 0.175]),
    ...[-1, 1].flatMap((s) => [-1, 1].map((t) => put(cyl(0.014, 0.009, 0.2, oak), [nx + s * 0.14, 0.1, nz + t * 0.13]))),
  );

  // 灶台：左边烤箱，右边两扇柜门，石台面，后面贴一片白瓷砖
  const cab = mat(C.cabinet, 'satin');
  const cw = 1.2;
  const deep = 0.52;
  const cz = BACK + deep / 2 + 0.01;
  g.add(
    put(box(cw - 0.04, 0.09, deep - 0.08, black, 0.004), [MID, 0.045, cz - 0.03]),
    put(box(cw, 0.75, deep, cab, 0.006), [MID, 0.465, cz]),
    put(box(cw + 0.05, 0.04, deep + 0.05, mat(C.stone, 'satin'), 0.01), [MID, 0.86, cz + 0.015]),
    // 烤箱
    put(box(0.54, 0.1, 0.022, mat(C.steel, 'metal'), 0.004), [MID - 0.31, 0.775, cz + deep / 2 + 0.006]),
    ...[0, 1, 2, 3].map((i) => put(cyl(0.017, 0.019, 0.026, black), [MID - 0.49 + i * 0.12, 0.775, cz + deep / 2 + 0.026], [Math.PI / 2, 0, 0])),
    put(box(0.54, 0.54, 0.022, mat(C.steel, 'metal'), 0.006), [MID - 0.31, 0.44, cz + deep / 2 + 0.006]),
    put(box(0.42, 0.32, 0.006, mat('#0d0d0e', 'gloss'), 0.002), [MID - 0.31, 0.42, cz + deep / 2 + 0.019]),
    put(pill(0.011, 0.42, steel), [MID - 0.31, 0.655, cz + deep / 2 + 0.05], [0, 0, Math.PI / 2]),
    ...[0, 1].map((i) => put(front(0.29, 0.66, cab, mat(C.iron, 'metal'), i ? -1 : 1), [MID + 0.13 + i * 0.3, 0.47, cz + deep / 2 + 0.006])),
    // 灶眼
    put(box(0.54, 0.012, 0.44, mat('#141414', 'gloss'), 0.005), [MID - 0.31, 0.882, cz + 0.01]),
    ...[[-0.44, 0.08], [-0.18, 0.08], [-0.44, -0.12], [-0.18, -0.12]].map(([x, z]) => put(ring(0.075, 0.0035, mat('#4a4745')), [MID + x, 0.889, cz + z], [Math.PI / 2, 0, 0])),
  );
  const tiles = drawn(480, 224, (c) => {
    const r = rng(9);
    c.fillStyle = '#cfcabf';
    c.fillRect(0, 0, 480, 224);
    for (let y = 0; y < 7; y++)
      for (let x = -1; x < 15; x++) {
        const k = 240 + r() * 12;
        c.fillStyle = `rgb(${k},${k - 2},${k - 7})`;
        c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 32 + 1, 30, 30);
      }
  });
  g.add(put(plane(1.2, 0.48, new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.18 })), [MID, 1.125, BACK + 0.003]));

  // 书桌：木桌面，两副黑铁腿
  g.add(
    put(box(0.6, 0.035, 1.3, oak, 0.008), [DESK, DESKTOP - 0.0175, 0.1]),
    ...[-0.5, 0.7].flatMap((z) => [
      put(box(0.025, DESKTOP - 0.03, 0.025, black, 0.004), [DESK - 0.26, (DESKTOP - 0.03) / 2, z]),
      put(box(0.025, DESKTOP - 0.03, 0.025, black, 0.004), [DESK + 0.26, (DESKTOP - 0.03) / 2, z]),
      put(box(0.52, 0.025, 0.025, black, 0.004), [DESK, 0.014, z]),
      put(box(0.52, 0.025, 0.025, black, 0.004), [DESK, DESKTOP - 0.05, z]),
    ]),
  );
  // 椅子：木头的，弯靠背
  const bend = new THREE.Shape();
  bend.absarc(0, 0, 0.3, Math.PI - 0.72, Math.PI + 0.72, false);
  bend.absarc(0, 0, 0.278, Math.PI + 0.72, Math.PI - 0.72, true);
  g.add(
    put(
      group(
        put(lay(tablet(0.4, 0.4, 0.09), 0.03, oak, 0.012), [0, 0.43, 0]),
        ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => put(cyl(0.017, 0.012, 0.45, oak), [x * 0.155, 0.215, z * 0.155], [z * 0.09, 0, x * -0.09])),
        ...[-1, 1].map((z) => put(cyl(0.012, 0.014, 0.42, oak), [-0.2, 0.64, z * 0.16], [z * 0.03, 0, 0.12])),
        put(lay(bend, 0.15, oak, 0.008), [0.06, 0.7, 0]),
      ),
      [1.3, 0, 0.12], [0, -0.35, 0],
    ),
  );

  const rug = wool(rugArt(p, seed));
  g.add(put(cyl(1.02, 1.02, 0.022, rug, 96), [TABLE[0], 0.011, TABLE[2] - 0.02], [0, -0.35, 0]));
  return g;
}

/** 每家的地毯不一样：两圈边、宽条、菱格、一圈小点 */
export const rugArt = (p: Paint, seed: number) =>
  drawn(1024, 1024, (c) => {
    c.fillStyle = p.rug;
    c.fillRect(0, 0, 1024, 1024);
    c.strokeStyle = c.fillStyle = p.line;
    const circle = (r: number, w: number) => {
      c.lineWidth = w;
      c.beginPath();
      c.arc(512, 512, r, 0, 7);
      c.stroke();
    };
    if (seed % 4 === 0) {
      circle(440, 34);
      circle(380, 9);
      circle(130, 9);
    } else if (seed % 4 === 1) {
      for (let i = 0; i < 9; i++) c.fillRect(0, 60 + i * 112, 1024, i % 2 ? 14 : 44);
    } else if (seed % 4 === 2) {
      c.lineWidth = 11;
      for (let i = -8; i < 9; i++) {
        c.beginPath();
        c.moveTo(512 + i * 150 - 600, 0);
        c.lineTo(512 + i * 150 + 600, 1024);
        c.moveTo(512 + i * 150 + 600, 0);
        c.lineTo(512 + i * 150 - 600, 1024);
        c.stroke();
      }
      circle(490, 40);
    } else {
      circle(450, 16);
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < 28 - k * 8; i++) {
          const a = (i / (28 - k * 8)) * Math.PI * 2;
          c.beginPath();
          c.arc(512 + Math.cos(a) * (390 - k * 105), 512 + Math.sin(a) * (390 - k * 105), 15, 0, 7);
          c.fill();
        }
    }
  });

/** 软木板：照片和便条是摆设，红纸条一张就是一条底线 */
export const board = (p: Paint, lines: number, seed: number) => {
  const r = rng(seed);
  const frame = wood(p.wood);
  const g = group(
    put(box(1.2, 0.84, 0.012, cork(C.cork), 0.002), [0, 0, 0.012]),
    ...[-1, 1].flatMap((s) => [put(box(1.24, 0.035, 0.032, frame, 0.005), [0, s * 0.42, 0.016]), put(box(0.035, 0.84, 0.032, frame, 0.005), [s * 0.602, 0, 0.016])]),
  );
  const pin = (o: THREE.Object3D, x: number, y: number, top: number) =>
    g.add(put(group(o, put(cyl(0.011, 0.014, 0.022, mat(p.pop2, 'gloss')), [0, top, 0.012], [Math.PI / 2, 0, 0])), [x, y, 0.022], [0, 0, (r() - 0.5) * 0.14]));
  const photo = (w: number, h: number, i: number) => {
    const art = drawn(192, 224, (c) => {
      const [sky, land] = [['#9cc3dc', '#4d7a55'], ['#f0b27e', '#6b4a63'], ['#c9d6d8', '#7c8a74']][(seed + i) % 3];
      c.fillStyle = C.paper;
      c.fillRect(0, 0, 192, 224);
      c.fillStyle = sky;
      c.fillRect(12, 12, 168, 158);
      c.fillStyle = '#fff3d6';
      c.beginPath();
      c.arc(132, 58, 17, 0, 7);
      c.fill();
      c.fillStyle = land;
      c.beginPath();
      c.moveTo(12, 170);
      c.lineTo(12, 128);
      c.quadraticCurveTo(60, 78, 104, 130);
      c.quadraticCurveTo(140, 100, 180, 138);
      c.lineTo(180, 170);
      c.fill();
    });
    return put(plane(w, h, new THREE.MeshStandardMaterial({ map: art, roughness: 0.4 })), [0, 0, 0.003]);
  };
  // 红纸条从靠门口这头排起，照片往里让，纸条太多就不挂了
  const cols = Math.ceil(lines / 3);
  const step = Math.min(0.27, 0.96 / Math.max(cols, 1));
  for (let i = 0; i < lines; i++) pin(box(0.23, 0.2, 0.004, mat(RED), 0.001), -0.43 + Math.floor(i / 3) * step, 0.26 - (i % 3) * 0.25, 0.075);
  if (cols < 3) pin(photo(0.27, 0.315, 0), 0.38, 0.14, 0.13);
  if (cols < 2) pin(photo(0.22, 0.257, 1), 0.06, -0.12, 0.1);
  if (!cols) pin(box(0.2, 0.26, 0.003, mat(C.paper), 0.001), -0.34, 0.1, 0.1);
  return put(g, BOARD, [0, -Math.PI / 2, 0]);
};

/** 纸灯笼。单独拿出来，天黑了要亮 */
export function pendant(shade: THREE.MeshStandardMaterial) {
  const r = 0.21;
  const n = 11;
  const lamp = turned(
    Array.from({ length: n * 8 + 1 }, (_, i): [number, number] => {
      const a = (i / (n * 8)) * Math.PI;
      return [Math.max(0.03, Math.sin(a) * r * (1 - 0.028 * Math.abs(Math.cos((i / 8) * Math.PI)))), -Math.cos(a) * r * 0.92];
    }),
    shade, 64,
  );
  lamp.castShadow = false;
  return put(group(lamp, rope([[0, r, 0], [0, H - LAMP[1], 0]], 0.005, mat(C.black), 4), put(drum(0.045, 0.02, mat(C.white, 'satin'), 0.006), [0, H - LAMP[1] - 0.02, 0])), LAMP);
}

