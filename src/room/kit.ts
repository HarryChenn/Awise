import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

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

/** 细颗粒，做布面和墙面的凹凸 */
function grain(size: number, step: number, seed: number) {
  const t = paint(
    size,
    size,
    (c) => {
      const r = rng(seed);
      for (let y = 0; y < size; y += step)
        for (let x = 0; x < size; x += step) {
          const v = 110 + r() * 90;
          c.fillStyle = `rgb(${v},${v},${v})`;
          c.fillRect(x, y, step, step);
        }
    },
    false,
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function planks() {
  const t = paint(1024, 1024, (c) => {
    const r = rng(7);
    const rows = 8;
    const w = 1024 / rows;
    for (let i = 0; i < rows; i++) {
      let y = -r() * 500;
      while (y < 1024) {
        const len = 420 + r() * 380;
        const l = 53 + r() * 9;
        c.fillStyle = `hsl(${28 + r() * 4} ${38 + r() * 8}% ${l}%)`;
        c.fillRect(i * w, y, w, len);
        // 木纹：顺着板子走的细线
        for (let k = 0; k < 26; k++) {
          const x = i * w + r() * w;
          c.strokeStyle = `hsla(25 45% ${l - 14 - r() * 10}% / ${0.08 + r() * 0.16})`;
          c.lineWidth = 0.6 + r() * 1.6;
          c.beginPath();
          c.moveTo(x, Math.max(y, 0));
          c.bezierCurveTo(x + r() * 8 - 4, y + len * 0.3, x + r() * 8 - 4, y + len * 0.7, x + r() * 6 - 3, y + len);
          c.save();
          c.beginPath();
          c.rect(i * w, y, w, len);
          c.clip();
          c.beginPath();
          c.moveTo(x, y);
          c.bezierCurveTo(x + r() * 8 - 4, y + len * 0.3, x + r() * 8 - 4, y + len * 0.7, x + r() * 6 - 3, y + len);
          c.stroke();
          c.restore();
        }
        c.fillStyle = '#3a221266';
        c.fillRect(i * w, y + len - 2, w, 2);
        y += len;
      }
      c.fillStyle = '#3a221277';
      c.fillRect(i * w, 0, 2, 1024);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

let shared: ReturnType<typeof make> | null = null;
function make() {
  return { cloth: grain(256, 2, 1), plaster: grain(256, 1, 2), planks: planks() };
}
export const textures = () => (shared ??= make());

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
type Finish = 'matte' | 'cloth' | 'gloss' | 'metal' | 'skin';
const FINISH: Record<Finish, THREE.MeshStandardMaterialParameters> = {
  matte: { roughness: 0.78 },
  cloth: { roughness: 1 },
  gloss: { roughness: 0.25 },
  metal: { roughness: 0.32, metalness: 0.9 },
  skin: { roughness: 0.55 },
};

/** 同色同质地的东西共用一份材质 */
export function mat(color: string, finish: Finish = 'matte') {
  const key = color + finish;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, ...FINISH[finish] });
    if (finish === 'cloth') {
      m.bumpMap = textures().cloth;
      m.bumpScale = 1.2;
    }
    mats.set(key, m);
  }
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
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);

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

/** 一团布：球压扁再揉皱 */
export function lump(sx: number, sy: number, sz: number, m: THREE.Material, seed: number, rough = 0.22) {
  const g = new THREE.SphereGeometry(1, 48, 32);
  const r = rng(seed);
  const waves = Array.from({ length: 7 }, () => ({
    d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
    f: 2 + r() * 5,
    p: r() * 6,
  }));
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1;
    for (const w of waves) k += (Math.sin(v.dot(w.d) * w.f + w.p) * rough) / 3;
    v.multiplyScalar(k).multiply(new THREE.Vector3(sx, sy, sz));
    v.y = Math.max(v.y, -sy * 0.35);
    p.setXYZ(i, v.x, v.y, v.z);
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
