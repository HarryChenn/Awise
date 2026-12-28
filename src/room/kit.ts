import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** 固定种子的随机数：同一件东西每次长得一样 */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

/* ---------- 材质 ---------- */

const mats = new Map<string, THREE.MeshStandardMaterial>();
type Finish = 'matte' | 'satin' | 'gloss' | 'metal';
const FINISH: Record<Finish, THREE.MeshStandardMaterialParameters> = {
  matte: { roughness: 0.85 },
  satin: { roughness: 0.48 },
  gloss: { roughness: 0.22 },
  metal: { roughness: 0.32, metalness: 0.9 },
};

/** 同色同质地的东西共用一份材质 */
export function mat(color: string, finish: Finish = 'matte') {
  const key = color + finish;
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color, ...FINISH[finish] })));
  return m;
}

export const glow = (color: string, power = 1) =>
  new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: power });

export const glass = (color: string, opacity = 0.35) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, transparent: true, opacity, depthWrite: false });

/* ---------- 形状 ---------- */

type P3 = [number, number, number];

export function put<T extends THREE.Object3D>(o: T, at: P3, turn: P3 = [0, 0, 0], scale: number | P3 = 1): T {
  o.position.set(...at);
  o.rotation.set(...turn);
  if (typeof scale === 'number') o.scale.setScalar(scale);
  else o.scale.set(...scale);
  return o;
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = !(m as THREE.MeshStandardMaterial).transparent;
  o.receiveShadow = true;
  return o;
}

export const box = (w: number, h: number, d: number, m: THREE.Material, r = 0.012) =>
  mesh(new RoundedBoxGeometry(w, h, d, r > 0.03 ? 8 : 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);

export const cyl = (top: number, bottom: number, h: number, m: THREE.Material, n = 40) =>
  mesh(new THREE.CylinderGeometry(top, bottom, h, n), m);

export const ball = (r: number, m: THREE.Material) => mesh(new THREE.SphereGeometry(r, 32, 20), m);

export const ring = (r: number, tube: number, m: THREE.Material, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 12, 48, arc), m);

export const plane = (w: number, h: number, m: THREE.Material) => mesh(new THREE.PlaneGeometry(w, h), m);

/** 车出来的东西：瓶子、锅、灯罩。点是 [半径, 高度]，从下往上 */
export const turned = (pts: [number, number][], m: THREE.Material, n = 40) =>
  mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), m);

export const rope = (pts: P3[], r: number, m: THREE.Material, n = 48) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8), m);

/** 上下边都倒圆的圆柱：凳子、圆桌、底座 */
export function drum(r: number, h: number, m: THREE.Material, soft = 0.016, n = 72) {
  const k = Math.min(soft, r * 0.98, h / 2);
  const arc = (from: number, y: number) =>
    Array.from({ length: 9 }, (_, i): [number, number] => {
      const a = from + (i / 8) * (Math.PI / 2);
      return [r - k + Math.cos(a) * k, y + Math.sin(a) * k];
    });
  const inner = Math.max(r - k - 0.001, 0);
  return turned([[0, 0], [inner, 0], ...arc(-Math.PI / 2, k), ...arc(0, h - k), [inner, h], [0, h]], m, n);
}

export const pill = (r: number, len: number, m: THREE.Material) => mesh(new THREE.CapsuleGeometry(r, len, 16, 40), m);

/** 照着轮廓切一块板，边倒圆。前后从 z=0 到 z=depth */
export function cut(shape: THREE.Shape, depth: number, m: THREE.Material, soft = 0.01) {
  const k = Math.min(soft, depth / 2.01);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - k * 2, bevelEnabled: k > 0, bevelSize: k, bevelThickness: k, bevelOffset: -k, bevelSegments: 4, curveSegments: 40,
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
/** 正面一排半圆棱的柜子 */
export function fluted(w: number, h: number, d: number, n: number, m: THREE.Material) {
  const s = new THREE.Shape();
  const r = w / n / 2;
  s.moveTo(w / 2, d / 2);
  s.lineTo(-w / 2, d / 2);
  s.lineTo(-w / 2, -d / 2 + r);
  for (let i = 0; i < n; i++) s.absarc(-w / 2 + r + i * r * 2, -d / 2 + r, r * 0.995, Math.PI, 0, false);
  return lay(s, h, m, 0);
}
/** 一圈半圆棱的圆柱 */
export function column(r: number, h: number, n: number, m: THREE.Material) {
  const s = new THREE.Shape();
  const lobe = (Math.PI * r) / n;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    s.absarc(Math.cos(a) * (r - lobe), Math.sin(a) * (r - lobe), lobe, a - Math.PI / 2, a + Math.PI / 2, false);
  }
  return lay(s, h, m, 0);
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
    if ([...mats.values()].includes(m)) return;
    m.map?.dispose();
    m.emissiveMap?.dispose();
    m.dispose();
  });
}
