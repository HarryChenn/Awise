import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './seed';
import { fur, shared, SHELLS } from './stuff';

/* ---------- 贴图：都在画布上现画，不带图片文件 ---------- */

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, color = true) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 印在物件上的字，一律用 Archivo（字体名见 fonts/face.css） */
export function printed(text: string, o: { w: number; h: number; size: number; ink: string; bg?: string; y?: number }) {
  return paint(o.w, o.h, (c) => {
    if (o.bg) {
      c.fillStyle = o.bg;
      c.fillRect(0, 0, o.w, o.h);
    }
    c.fillStyle = o.ink;
    c.font = `700 ${o.size}px "Door Face", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, o.w / 2, o.h * (o.y ?? 0.54));
  });
}
export const drawn = paint;

/* ---------- 形状 ---------- */

type P3 = [number, number, number];

export function put<T extends THREE.Object3D>(o: T, at: P3, turn: P3 = [0, 0, 0], scale: number | P3 = 1): T {
  o.position.set(...at);
  o.rotation.set(...turn);
  if (typeof scale === 'number') o.scale.setScalar(scale);
  else o.scale.set(...scale);
  return o;
}

/** 木头和布要知道纹路朝哪：最长的那条边就是顺纹的方向。几样东西共用一种木头，纹路也要错开 */
let piece = 0;
function grained(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const s = g.boundingBox!.getSize(new THREE.Vector3());
  const order = (['x', 'y', 'z'] as const).map((k, i) => [s[k], i] as const).sort((a, b) => b[0] - a[0]);
  const p = g.attributes.position;
  const out = new Float32Array(p.count * 3);
  piece = (piece + 1) % 97;
  for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = p.getComponent(i, order[k][1]) + piece * [0.73, 0.19, 0.31][k];
  g.setAttribute('grain', new THREE.BufferAttribute(out, 3));
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material) {
  if (m.userData.grain) grained(g);
  const o = new THREE.Mesh(g, m);
  o.castShadow = !(m as THREE.MeshStandardMaterial).transparent;
  o.receiveShadow = true;
  return o;
}

/** 一圈分几段：小零件不用那么圆 */
const round = (r: number, most = 72) => Math.min(most, Math.round(8 + 120 * r ** 0.6 * 1.4));

export const box = (w: number, h: number, d: number, m: THREE.Material, r = 0.012) =>
  mesh(new RoundedBoxGeometry(w, h, d, r > 0.03 ? 6 : Math.max(w, h, d) < 0.1 ? 1 : 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);

export const cyl = (top: number, bottom: number, h: number, m: THREE.Material, n = round(Math.max(top, bottom))) =>
  mesh(new THREE.CylinderGeometry(top, bottom, h, n), m);

export const ball = (r: number, m: THREE.Material) => mesh(new THREE.SphereGeometry(r, round(r, 40), round(r, 40) >> 1), m);

export const ring = (r: number, tube: number, m: THREE.Material, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, tube < 0.01 ? 6 : 10, round(r, 56), arc), m);

export const plane = (w: number, h: number, m: THREE.Material) => mesh(new THREE.PlaneGeometry(w, h), m);

/** 车出来的东西：瓶子、锅、灯罩。点是 [半径, 高度]，从下往上 */
export const turned = (pts: [number, number][], m: THREE.Material, n = round(Math.max(...pts.map(([x]) => x)))) =>
  mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), m);

export const rope = (pts: P3[], r: number, m: THREE.Material, n = 48) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, r < 0.01 ? 5 : 8), m);

/** 上下边都倒圆的圆柱：凳子、圆桌、底座 */
export function drum(r: number, h: number, m: THREE.Material, soft = 0.016, n = round(r)) {
  const k = Math.min(soft, r * 0.98, h / 2);
  const arc = (from: number, y: number) =>
    Array.from({ length: 5 }, (_, i): [number, number] => {
      const a = from + (i / 4) * (Math.PI / 2);
      return [r - k + Math.cos(a) * k, y + Math.sin(a) * k];
    });
  const inner = Math.max(r - k - 0.001, 0);
  return turned([[0, 0], [inner, 0], ...arc(-Math.PI / 2, k), ...arc(0, h - k), [inner, h], [0, h]], m, n);
}

export const pill = (r: number, len: number, m: THREE.Material) => mesh(new THREE.CapsuleGeometry(r, len, r < 0.015 ? 3 : 8, round(r)), m);

/** 照着轮廓切一块板，边倒圆。前后从 z=0 到 z=depth */
export function cut(shape: THREE.Shape, depth: number, m: THREE.Material, soft = 0.01) {
  const k = Math.min(soft, depth / 2.01);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - k * 2, bevelEnabled: k > 0, bevelSize: k, bevelThickness: k, bevelOffset: -k, bevelSegments: 3, curveSegments: 12,
  });
  g.translate(0, 0, k);
  return mesh(toCreasedNormals(g, 0.6), m);
}
/** 同上，但是平放着：从 y=0 往上长 */
export function lay(shape: THREE.Shape, h: number, m: THREE.Material, soft = 0.01) {
  const o = cut(shape, h, m, soft);
  o.geometry.rotateX(-Math.PI / 2);
  return o;
}

/** 拱：直的两边加一个半圆顶，底边中点在原点 */
export function arch<T extends THREE.Path>(w: number, h: number, path: T): T {
  path.moveTo(-w / 2, 0);
  path.lineTo(-w / 2, h - w / 2);
  path.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
  path.lineTo(w / 2, 0);
  path.closePath();
  return path;
}
/** 圆角方块的轮廓，正中在原点。r 取到短边一半就是跑道形 */
export function tablet(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const [x, y] = [w / 2 - r, h / 2 - r];
  s.absarc(x, y, r, 0, Math.PI / 2, false);
  s.absarc(-x, y, r, Math.PI / 2, Math.PI, false);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false);
  s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2, false);
  return s;
}
/* ---------- 软的东西 ---------- */

const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
};
/** 平滑的噪声，-1 到 1 */
export function noise(x: number, y: number, z = 0) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const edge = (y0: number, z0: number) => mix(hash(i, y0, z0), hash(i + 1, y0, z0), u);
  return mix(mix(edge(j, k), edge(j + 1, k), v), mix(edge(j, k + 1), edge(j + 1, k + 1), v), w);
}
/** 布上的褶子：一道一道的脊，方向慢慢变 */
export const folds = (x: number, y: number, seed: number) => {
  const a = noise(x * 1.3, y * 1.3, seed) * 2.2;
  const [p, q] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  return (1 - Math.abs(noise(p * 6, q * 1.8, seed + 7))) ** 2 * 0.7 + (1 - Math.abs(noise(p * 13, q * 4, seed + 13))) ** 2 * 0.3;
};

/** 一张曲面：u、v 从 0 到 1，at 给出那一点在哪 */
export function sheet(nu: number, nv: number, at: (u: number, v: number) => P3, m: THREE.Material) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...at(i / nu, j / nv));
      uv.push(i / nu, j / nv);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(g, m);
}

/** 枕头、靠垫：四角尖、中间鼓，角上往里收几道褶。正中在原点，平躺 */
export function cushion(w: number, d: number, h: number, m: THREE.Material, seed = 1) {
  const half = (up: number) =>
    sheet(28, 22, (a, b) => {
      const [u, v] = [(a * 2 - 1) * up, b * 2 - 1];
      const puff = ((1 - u ** 4) * (1 - v ** 4)) ** 0.5;
      const pinch = 1 - 0.07 * (1 - Math.abs(u) ** 2) * Math.abs(v) ** 3;
      const pinch2 = 1 - 0.07 * (1 - Math.abs(v) ** 2) * Math.abs(u) ** 3;
      const crease = (folds(u * 0.5, v * 0.5, seed + up) - 0.5) * 0.12 * puff;
      return [(u * w * pinch2) / 2, up * (puff * h * (0.5 + crease)), (v * d * pinch) / 2];
    }, m);
  return group(half(1), half(-1));
}

/** 铺在床垫上的被子：到边上拐下去，垂着的部分起波浪。a 是半宽，从 back 铺到 front，drop 是垂下去多长 */
export function drape(a: number, back: number, front: number, r: number, drop: number, m: THREE.Material, seed = 3) {
  const reach = drop + r;
  return sheet(90, 76, (u, v) => {
    const px = (u * 2 - 1) * (a + reach);
    const pz = back + v * (front + reach - back);
    const [ex, ez] = [Math.max(-a, Math.min(a, px)), Math.min(front, pz)];
    const [dx, dz] = [px - ex, pz - ez];
    const d = Math.min(Math.hypot(dx, dz), reach);
    const [nx, nz] = d > 1e-6 ? [dx / Math.hypot(dx, dz), dz / Math.hypot(dx, dz)] : [0, 0];
    const bend = Math.min(d / r, Math.PI / 2);
    const hang = Math.max(0, d - (r * Math.PI) / 2);
    // 沿着床边走多远，波浪就按它排
    const along = Math.abs(nx) > Math.abs(nz) ? pz + ez * 0.2 : px;
    const wave = (Math.sin(along * 21 + noise(along * 4, seed) * 3) * 0.5 + noise(along * 9, seed + 2)) * 0.02 * Math.min(1, hang / 0.12);
    const out = r * Math.sin(bend) + hang * 0.06 + wave;
    const top = (folds(px * 0.8, pz * 0.8, seed) - 0.45) * 0.03 + noise(px * 2.4, pz * 2.4, seed) * 0.012;
    return [ex + nx * out, -r * (1 - Math.cos(bend)) - hang + top * Math.max(0, 1 - d / 0.2), ez + nz * out];
  }, m);
}

/** 扔在地上的布：照着轮廓（从中间看得到边的形状）摊开，起褶子 */
export function laid(outline: [number, number][], high: number, m: THREE.Material, seed = 1) {
  const reach = (a: number) => {
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    let best = 0.01;
    outline.forEach(([x1, y1], i) => {
      const [x2, y2] = outline[(i + 1) % outline.length];
      const den = cx * (y2 - y1) - cy * (x2 - x1);
      if (Math.abs(den) < 1e-9) return;
      const t = (x1 * (y2 - y1) - y1 * (x2 - x1)) / den;
      const s = (x1 * cy - y1 * cx) / den;
      if (t > 0 && s >= 0 && s <= 1) best = Math.max(best, t);
    });
    return best;
  };
  const far = Array.from({ length: 145 }, (_, i) => reach((i / 144) * Math.PI * 2));
  return sheet(144, 30, (u, v) => {
    const a = u * Math.PI * 2;
    const r = far[Math.round(u * 144)] * v * (1 + 0.05 * noise(Math.cos(a) * 3, Math.sin(a) * 3, seed));
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    // 中间拱起来，上面压着几道圆的长褶
    const turn = noise(x * 1.5, y * 1.5, seed) * 1.9 + seed;
    const [p, q] = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
    const ridge = (n: number) => 1 - Math.sqrt(n * n + 0.02);
    const fold = ridge(noise(p * 11, q * 2.8, seed + 7)) ** 2 + ridge(noise(p * 19, q * 5, seed + 13)) * 0.2;
    const rim = 1 - v ** 8;
    return [x, 0.004 + rim * (0.01 + high * (0.5 * (1 - v * v) + 0.72 * fold * (1 - 0.35 * v))), -y];
  }, m);
}

/** 窗帘：竖着的褶子，上面细密下面松开。左上角在原点 */
export const curtain = (w: number, h: number, n: number, m: THREE.Material, seed = 1) =>
  sheet(n * 14, 30, (u, v) => {
    const a = u * n * Math.PI * 2 + noise(u * n * 0.7, v * 1.2, seed) * 1.3 * v;
    const deep = 0.032 + 0.016 * v + 0.012 * noise(u * n, seed, v * 2);
    return [u * w + Math.sin(a * 2) * 0.006 + (noise(u * 5, v * 2, seed) * 0.02 * v), -v * h + 0.008 * Math.cos(a), Math.cos(a) * deep];
  }, m);

/** 一片长叶子：从根往上长，往外弯，中间一道折 */
export const blade = (len: number, w: number, lean: number, m: THREE.Material, twist = 0) =>
  sheet(6, 22, (u, v) => {
    const s = (u - 0.5) * w * Math.min(1, 0.55 + v * 1.6) * Math.sqrt(Math.max(0, 1 - v ** 3.2));
    const a = twist * v;
    const out = lean * v * v * len;
    return [s * Math.cos(a), v * len * (1 - lean * lean * v * 0.35), out + s * Math.sin(a) + Math.abs(s) * 0.35];
  }, m);

/** 几团东西黏在一起捏成一个身子：f 小于 0 是里面 */
export function clay(f: (x: number, y: number, z: number) => number, lo: P3, hi: P3, cell: number) {
  const n = lo.map((v, k) => Math.ceil((hi[k] - v) / cell) + 1);
  const val = new Float32Array(n[0] * n[1] * n[2]);
  const id = (x: number, y: number, z: number) => x + n[0] * (y + n[1] * z);
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) val[id(x, y, z)] = f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  const at = new Int32Array(val.length).fill(-1);
  const pos: number[] = [];
  const idx: number[] = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const pairs = corner.flatMap((_, a) => [1, 2, 4].filter((b) => !(a & b)).map((b) => [a, a | b]));
  for (let z = 0; z < n[2] - 1; z++)
    for (let y = 0; y < n[1] - 1; y++)
      for (let x = 0; x < n[0] - 1; x++) {
        const v = corner.map(([i, j, k]) => val[id(x + i, y + j, z + k)]);
        const s = [0, 0, 0];
        let hit = 0;
        for (const [a, b] of pairs)
          if (v[a] < 0 !== v[b] < 0) {
            const t = v[a] / (v[a] - v[b]);
            for (let k = 0; k < 3; k++) s[k] += corner[a][k] + (corner[b][k] - corner[a][k]) * t;
            hit++;
          }
        if (!hit) continue;
        at[id(x, y, z)] = pos.length / 3;
        pos.push(lo[0] + (x + s[0] / hit) * cell, lo[1] + (y + s[1] / hit) * cell, lo[2] + (z + s[2] / hit) * cell);
        // 往左、下、后三个方向看：那条棱穿过表面，就把周围四格连成一块
        const step = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        for (let k = 0; k < 3; k++) {
          const [p, q] = [step[(k + 1) % 3], step[(k + 2) % 3]];
          if (x * p[0] + y * p[1] + z * p[2] < 1 || x * q[0] + y * q[1] + z * q[2] < 1) continue;
          const far = v[1 << k];
          if (v[0] < 0 === far < 0) continue;
          const c = [id(x, y, z), id(x - p[0], y - p[1], z - p[2]), id(x - p[0] - q[0], y - p[1] - q[1], z - p[2] - q[2]), id(x - q[0], y - q[1], z - q[2])].map((i) => at[i]);
          if (v[0] < 0) idx.push(c[0], c[1], c[2], c[0], c[2], c[3]);
          else idx.push(c[0], c[2], c[1], c[0], c[3], c[2]);
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 给一个身子长上毛 */
export function furry(g: THREE.BufferGeometry, coat: number) {
  const skin = fur(coat);
  // 身子只画一遍，也只有它投影子；毛一层层套在外面
  const coats = new THREE.InstancedMesh(g, skin, SHELLS);
  for (let i = 0; i < SHELLS; i++) coats.setMatrixAt(i, new THREE.Matrix4());
  coats.receiveShadow = true;
  return group(mesh(g, skin), coats);
}

/** 纸团：棱角分明的，不是一坨 */
export function crumple(r: number, m: THREE.Material, seed: number) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position;
  const k = new Map<string, number>();
  const next = rng(seed);
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join();
    if (!k.has(at)) k.set(at, 0.72 + next() * 0.45);
    p.setXYZ(i, p.getX(i) * k.get(at)!, p.getY(i) * k.get(at)!, p.getZ(i) * k.get(at)!);
  }
  g.computeVertexNormals();
  return mesh(g, m);
}

export function group(...items: THREE.Object3D[]) {
  const g = new THREE.Group();
  g.add(...items);
  return g;
}

/** 释放一组东西的几何体和只属于它的贴图；共用的材质留着 */
export function drop(o: THREE.Object3D) {
  o.traverse((x) => {
    if (!(x instanceof THREE.Mesh)) return;
    x.geometry.dispose();
    const m = x.material as THREE.MeshStandardMaterial;
    if (shared(m)) return;
    m.map?.dispose();
    m.emissiveMap?.dispose();
    m.dispose();
  });
}
