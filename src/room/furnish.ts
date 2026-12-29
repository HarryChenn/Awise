import * as THREE from 'three';
import type { Habit } from '../engine/habits';
import { AJAR, ALARMS, BED, CLEAR, COUNTER, CURTAINS, DESK, DESKTOP, DOOR, DOORWAY, H, HIGH, HOURS, LOW, MID, NEST, NIGHT, PET_SIGN, SEATS, SMOKE_SIGN, TABLE, TUNES, WINDOW } from './frame';
import { BACK } from './house';
import { ball, blade, box, clay, crumple, curtain, cushion, cut, cyl, drawn, drum, furry, group, laid, mesh, pill, plane, printed, put, ring, rope, sheet, tablet, turned } from './kit';
import { COATS, inkOn, Paint, PLAIN as C, RED } from './paints';
import { rng } from './seed';
import { cloth, glass, glow, leafy, mat, wood } from './stuff';

/**
 * 十二件事，每个答案一样东西。东西按真的样子做，但是挑一眼认得出的、比真的略大一点：
 * 房间缩到手机上也要看得出是什么。同一件事的几个答案要一看就不一样，不靠数杯子。
 */

type P3 = [number, number, number];
export interface Whose {
  p: Paint;
  door: string;
  coat: number;
}
type Make = (o: Whose) => THREE.Object3D;

/** 印着字或画的一块板 */
const print = (w: number, h: number, map: THREE.Texture, roughness = 0.6) => plane(w, h, new THREE.MeshStandardMaterial({ map, roughness }));

/* ---------- 几点睡、几点起 ---------- */

const clock = (p: Paint, hour: number) => {
  const face = drawn(512, 512, (c) => {
    c.fillStyle = C.paper;
    c.fillRect(0, 0, 512, 512);
    c.translate(256, 256);
    c.fillStyle = c.strokeStyle = C.black;
    for (let i = 0; i < 60; i++) {
      c.save();
      c.rotate((i / 60) * Math.PI * 2);
      c.fillRect(i % 5 ? -1.5 : -4, -246, i % 5 ? 3 : 8, i % 5 ? 12 : 26);
      c.restore();
    }
    c.font = '700 66px "Door Face", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) c.fillText(String(i), Math.sin((i * Math.PI) / 6) * 180, -Math.cos((i * Math.PI) / 6) * 180 + 5);
  });
  const hand = (len: number, w: number, a: number, z: number) => put(group(put(box(w, len, 0.006, mat(C.black), 0.003), [0, len / 2 - 0.045, 0])), [0, 0, z], [0, 0, -a]);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.27, 72), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 }));
  disc.receiveShadow = true;
  return group(
    put(turned([[0, 0.004], [0.302, 0.004], [0.3, 0.044], [0.288, 0.056], [0.27, 0.052], [0.262, 0.02]], mat(C.black, 'satin'), 80), [0, 0, 0], [Math.PI / 2, 0, 0]),
    put(disc, [0, 0, 0.024]),
    hand(0.2, 0.024, (hour * Math.PI) / 6, 0.036),
    hand(0.27, 0.016, (hour % 1) * Math.PI * 2, 0.044),
    put(drum(0.018, 0.016, mat(p.pop, 'satin'), 0.005), [0, 0, 0.04], [Math.PI / 2, 0, 0]),
  );
};

/** 两片窗帘：起得越晚，拉得越严 */
const curtains = (open: number) => {
  const [l, r, , t] = WINDOW;
  const m = cloth(C.linen);
  const y = t + 0.17;
  const z = BACK + 0.235;
  const full = (r - l + 0.28) / 2;
  const w = 0.15 + (full - 0.15) * (1 - open);
  const h = y - 0.93;
  const iron = mat(C.iron, 'satin');
  const all = group(
    put(pill(0.011, r - l + 0.34, iron), [BED, y + 0.012, z], [0, 0, Math.PI / 2]),
    ...[-1, 1].map((s) => put(ball(0.026, iron), [BED + s * ((r - l) / 2 + 0.18), y + 0.012, z])),
    put(curtain(w, h, 5, m, 2), [l - 0.14, y, z]),
    put(curtain(w, h, 5, m, 5), [r + 0.14 - w, y, z]),
  );
  // 换答案时窗帘不跟着弹
  all.userData.still = true;
  return all;
};

const alarm = (time: string) => {
  const face = new THREE.MeshStandardMaterial({
    color: '#060606', roughness: 0.2, emissive: '#ffffff', emissiveIntensity: 1.5,
    emissiveMap: printed(time, { w: 512, h: 224, size: 208, ink: '#ffb070', bg: '#000' }),
  });
  return group(
    put(cut(tablet(0.35, 0.18, 0.03), 0.12, mat(C.black, 'satin'), 0.012), [0, 0.095, -0.06]),
    put(plane(0.315, 0.138, face), [0, 0.095, 0.0605]),
    ...[-1, 1].map((s) => put(cyl(0.014, 0.014, 0.012, mat(C.black)), [s * 0.12, 0.004, 0])),
  );
};

/* ---------- 小东西 ---------- */

const mug = (color: string, s = 1) =>
  put(
    group(
      turned([[0, 0], [0.046, 0], [0.052, 0.008], [0.054, 0.112], [0.047, 0.112], [0.045, 0.02], [0, 0.018]], mat(color, 'gloss')),
      put(cyl(0.046, 0.046, 0.002, mat('#4a2a18', 'gloss')), [0, 0.092, 0]),
      put(ring(0.03, 0.0085, mat(color, 'gloss')), [0.062, 0.058, 0]),
    ),
    [0, 0, 0], [0, 0, 0], s,
  );
const bowl = (color: string, r = 0.13) => turned([[0, 0], [r * 0.45, 0], [r * 0.5, r * 0.07], [r * 0.86, r * 0.4], [r, r * 0.72], [r * 0.95, r * 0.72], [r * 0.8, r * 0.42], [r * 0.4, r * 0.14], [0, r * 0.13]], mat(color, 'gloss'));
const apple = (color: string, r = 0.045) => group(put(ball(r, mat(color, 'gloss')), [0, 0, 0], [0, 0, 0], [1, 0.92, 1]), put(cyl(0.003, 0.004, r * 0.7, mat(C.iron)), [0, r * 1.05, 0], [0, 0, 0.2]));
const book = (w: number, h: number, d: number, color: string) => group(box(w, h, d, mat(color, 'satin'), 0.004), put(box(w - 0.012, h - 0.012, d + 0.001, mat(C.paper), 0.002), [0.008, 0, 0.002]));
/** 一摞书，书脊朝前 */
const books = (p: Paint, n: number) => {
  const colors = [p.pop, '#e9e2d2', '#28435e', p.pop2, '#5b2f2a', '#d8b25c', '#3b5a49'];
  let y = 0;
  return group(
    ...Array.from({ length: n }, (_, i) => {
      const h = 0.042 + ((i * 7) % 3) * 0.012;
      y += h;
      return put(book(0.27 - ((i * 5) % 3) * 0.022, h, 0.2, colors[i % 7]), [((i * 3) % 4) * 0.008, y - h / 2, 0], [0, ((i * 5) % 7) * 0.06 - 0.18, 0]);
    }),
  );
};
/** 虎尾兰：一丛竖着的长叶子 */
const snake = (pot: string, s = 1) => {
  const r = rng(5);
  return put(
    group(
      turned([[0, 0], [0.062, 0], [0.066, 0.006], [0.085, 0.13], [0.078, 0.13], [0.072, 0.11], [0, 0.11]], mat(pot, 'satin')),
      ...Array.from({ length: 11 }, (_, i) => {
        const a = i * 2.4;
        const k = i / 11;
        return put(blade(0.3 - k * 0.12 + r() * 0.04, 0.05, 0.08 + k * 0.5, leafy(C.leaf), r() * 1.2 - 0.6), [Math.sin(a) * 0.03 * k, 0.1, Math.cos(a) * 0.03 * k], [0, a, 0]);
      }),
    ),
    [0, 0, 0], [0, 0, 0], s,
  );
};
/** 热气和烟：几缕半透明的，越往上越散 */
const steam = (h: number, r: number, power = 0.34, seed = 1) => {
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: power, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = `varying vec2 vSoft;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoft=uv;');
    s.fragmentShader = `varying vec2 vSoft;\n${s.fragmentShader}`.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\nfloat side=1.-abs(vSoft.x*2.-1.);diffuseColor.a*=side*side*smoothstep(0.,.12,vSoft.y)*pow(1.-vSoft.y,.7);',
    );
  };
  const wisp = (k: number) =>
    sheet(4, 40, (u, v) => {
      const w = r * (0.35 + v * 1.3);
      const x = Math.sin(v * 7 + k * 2.1 + seed) * r * (0.2 + v * 0.9) + (u - 0.5) * w * 2;
      return [x, v * h, Math.cos(v * 5 + k) * r * 0.3];
    }, m);
  const g = group(wisp(0), wisp(1), wisp(2));
  g.traverse((o) => (o.castShadow = o.receiveShadow = false));
  return g;
};
/** 贴着的便条，底边翘起来一点 */
const note = (text: string, s = 0.17) => {
  const g = new THREE.PlaneGeometry(s, s, 1, 8);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, 0.002 + (0.5 - at.getY(i) / s) ** 2 * 0.02);
  g.computeVertexNormals();
  return mesh(g, new THREE.MeshStandardMaterial({ map: printed(text, { w: 256, h: 256, size: 112, ink: '#2e2818', bg: '#ffdc4a' }), roughness: 0.9 }));
};

/* ---------- 牌子：一个圈一道斜杠。红色就是不行 ---------- */

type Draw = (c: CanvasRenderingContext2D) => void;
const no: Draw = (c) => {
  c.strokeStyle = RED;
  c.lineWidth = 27;
  c.beginPath();
  c.arc(128, 128, 108, 0, 7);
  c.moveTo(52, 52);
  c.lineTo(204, 204);
  c.stroke();
};
const sign = (r: number, draw: Draw, over: Draw = no) => {
  const art = drawn(512, 512, (c) => {
    c.scale(2, 2);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = c.strokeStyle = C.black;
    c.save();
    draw(c);
    c.restore();
    over(c);
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.99, 72), new THREE.MeshStandardMaterial({ map: art, roughness: 0.28 }));
  disc.receiveShadow = true;
  return group(put(drum(r, 0.014, mat('#f7f5f0', 'satin'), 0.004), [0, 0, 0.004], [Math.PI / 2, 0, 0]), put(disc, [0, 0, 0.0185]), ...[-1, 1].map((s) => put(ball(0.006, mat(C.steel, 'metal')), [0, s * r * 0.93, 0.019])));
};
const cigarette: Draw = (c) => {
  c.fillRect(44, 122, 112, 27);
  c.fillRect(163, 122, 44, 27);
  c.lineWidth = 11;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(186, 106);
  c.bezierCurveTo(206, 88, 166, 80, 188, 56);
  c.moveTo(160, 106);
  c.bezierCurveTo(178, 92, 146, 84, 160, 68);
  c.stroke();
};
const paw: Draw = (c) => {
  for (const [x, y, a, b] of [[128, 158, 42, 34], [72, 114, 18, 25], [108, 80, 18, 25], [150, 80, 18, 25], [186, 114, 18, 25]]) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, 7);
    c.fill();
  }
};
const wineglass: Draw = (c) => {
  c.beginPath();
  c.moveTo(88, 58);
  c.lineTo(168, 58);
  c.bezierCurveTo(176, 118, 152, 140, 135, 143);
  c.lineTo(135, 184);
  c.lineTo(164, 196);
  c.lineTo(92, 196);
  c.lineTo(121, 184);
  c.lineTo(121, 143);
  c.bezierCurveTo(104, 140, 80, 118, 88, 58);
  c.fill();
};

/** 绿圈：欢迎动物 */
const welcome = (r: number) =>
  sign(r, paw, (c) => {
    c.strokeStyle = '#2f8a4c';
    c.lineWidth = 27;
    c.beginPath();
    c.arc(128, 128, 108, 0, 7);
    c.stroke();
  });

/* ---------- 打扫 ---------- */

const pail = (color: string) =>
  group(
    turned([[0, 0], [0.128, 0], [0.134, 0.01], [0.17, 0.27], [0.182, 0.274], [0.182, 0.286], [0.162, 0.286], [0.126, 0.02], [0, 0.018]], mat(color, 'satin'), 64),
    put(ring(0.172, 0.0045, mat(C.steel, 'metal'), Math.PI), [0, 0.26, 0], [1.15, 0, 0]),
  );
/** 藤编的洗衣篮 */
const basket = () => {
  const m = wood(C.kraft, 0.8);
  const n = 11;
  return group(
    put(cyl(0.2, 0.17, 0.36, mat('#6d4a28')), [0, 0.19, 0]),
    ...Array.from({ length: n }, (_, i) => put(ring(0.178 + (i / n) * 0.034, 0.0185, m), [0, 0.022 + i * 0.034, 0], [Math.PI / 2, 0, i * 0.4], [1, 1, 0.95])),
    ...[-1, 1].map((s) => put(ring(0.05, 0.013, m, Math.PI), [s * 0.2, 0.39, 0], [0, Math.PI / 2, 0])),
  );
};
const SHIRT: [number, number][] = [[-0.09, 0.26], [0, 0.2], [0.09, 0.26], [0.18, 0.235], [0.4, 0.06], [0.3, -0.06], [0.2, 0.01], [0.2, -0.33], [-0.2, -0.33], [-0.2, 0.01], [-0.3, -0.06], [-0.4, 0.06], [-0.18, 0.235]];
const JEANS: [number, number][] = [[-0.17, 0.4], [0.17, 0.4], [0.24, -0.36], [0.07, -0.4], [0.0, 0.08], [-0.09, -0.42], [-0.26, -0.36]];
const SOCK: [number, number][] = [[-0.05, 0.16], [0.05, 0.16], [0.055, 0.0], [0.13, -0.045], [0.15, -0.095], [0.1, -0.13], [0, -0.13], [-0.055, -0.05]];
const DENIM = '#41597d';
const pizza = (p: Paint) => {
  const lid = drawn(256, 256, (c) => {
    c.fillStyle = C.kraft;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = p.pop === '#2a4f9e' || p.pop === '#2c7f8a' ? '#b8402a' : p.pop;
    c.beginPath();
    c.arc(128, 128, 74, 0, 7);
    c.fill();
  });
  const cheese = drawn(512, 512, (c) => {
    const r = rng(21);
    c.fillStyle = '#c98a3e';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#eebb58';
    c.beginPath();
    c.arc(256, 256, 218, 0, 7);
    c.fill();
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 2 ? '#f6d587' : '#dd9a3c';
      c.beginPath();
      c.arc(256 + (r() - 0.5) * 380, 256 + (r() - 0.5) * 380, 8 + r() * 20, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 11; i++) {
      const [a, d] = [i * 2.4, 40 + 150 * Math.sqrt(i / 11)];
      c.fillStyle = '#a8301c';
      c.beginPath();
      c.arc(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 30, 0, 7);
      c.fill();
    }
  });
  const pie = new THREE.Mesh(new THREE.CircleGeometry(0.185, 48, 0.9, Math.PI * 2 - 0.85), new THREE.MeshStandardMaterial({ map: cheese, roughness: 0.6 }));
  pie.receiveShadow = true;
  const card = mat(C.kraft);
  return group(
    put(box(0.44, 0.008, 0.44, card, 0.002), [0, 0.006, 0]),
    ...[-1, 1].flatMap((s) => [put(box(0.44, 0.045, 0.006, card, 0.002), [0, 0.024, s * 0.218]), put(box(0.006, 0.045, 0.44, card, 0.002), [s * 0.218, 0.024, 0])]),
    put(pie, [0, 0.02, 0], [-Math.PI / 2, 0, 0]),
    put(group(put(box(0.44, 0.44, 0.006, card, 0.002), [0, 0.22, 0]), put(print(0.43, 0.43, lid, 0.9), [0, 0.22, 0.0036])), [0, 0.045, -0.22], [-1.12, 0, 0]),
  );
};
const can = (color: string) => turned([[0, 0], [0.027, 0], [0.033, 0.008], [0.033, 0.112], [0.027, 0.122], [0.026, 0.119], [0, 0.119]], mat(color, 'metal'));

/* ---------- 做饭 ---------- */

const pot = (color: string, r = 0.155, h = 0.16) =>
  group(
    turned([[0, 0], [r - 0.012, 0], [r, 0.012], [r, h], [r + 0.006, h + 0.004], [0, h + 0.004]], mat(color, 'gloss'), 64),
    put(turned([[r + 0.008, 0], [r + 0.008, 0.01], [r * 0.7, 0.034], [0, 0.044]], mat(color, 'gloss'), 64), [0, h, 0]),
    put(drum(0.024, 0.028, mat(C.brass, 'metal'), 0.01), [0, h + 0.044, 0]),
    ...[-1, 1].map((s) => put(ring(0.032, 0.011, mat(color, 'gloss')), [s * (r + 0.014), h * 0.72, 0], [Math.PI / 2, 0, 0])),
  );
/** 平底锅，里面两个煎蛋 */
const pan = (eggs: boolean) => {
  const egg = (x: number, z: number, a: number) =>
    group(
      put(laid(Array.from({ length: 14 }, (_, i): [number, number] => { const t = (i / 14) * Math.PI * 2; const r = 0.052 + 0.011 * Math.sin(t * 3 + a); return [Math.cos(t) * r, Math.sin(t) * r]; }), 0.002, mat('#fffaf0', 'satin'), 3), [x, 0.012, z]),
      put(ball(0.02, mat('#f2a51f', 'gloss')), [x + 0.004, 0.026, z], [0, 0, 0], [1, 0.6, 1]),
    );
  return group(
    turned([[0, 0], [0.125, 0], [0.16, 0.046], [0.152, 0.048], [0.12, 0.01], [0, 0.01]], mat('#232120', 'satin'), 64),
    put(pill(0.013, 0.2, mat(C.black, 'satin')), [0.27, 0.048, 0], [0, 0, Math.PI / 2 + 0.08]),
    ...(eggs ? [egg(-0.045, 0.02, 0), egg(0.055, -0.03, 2)] : []),
  );
};
const onCounter = (o: THREE.Object3D, x: number, z = 0, turn = 0) => put(o, [MID + x, COUNTER, BACK + 0.28 + z], [0, turn, 0]);
const cup = (color: string) =>
  group(
    turned([[0, 0], [0.043, 0], [0.058, 0.17], [0, 0.17]], mat(color, 'satin')),
    put(turned([[0.061, 0], [0.061, 0.01], [0.05, 0.026], [0, 0.028]], mat(C.white, 'satin')), [0, 0.168, 0]),
    put(cyl(0.0055, 0.0055, 0.13, mat(RED)), [0.012, 0.25, 0], [0, 0, -0.18]),
  );
/** 纸折的外卖盒 */
const pail2go = (p: Paint) => {
  const body = new THREE.CylinderGeometry(0.105, 0.078, 0.15, 4, 1);
  body.rotateY(Math.PI / 4);
  const flat = body.toNonIndexed();
  flat.computeVertexNormals();
  return group(
    put(mesh(flat, mat(C.paper, 'satin')), [0, 0.075, 0]),
    ...[-1, 1].map((s) => put(box(0.142, 0.05, 0.004, mat(C.paper, 'satin'), 0.001), [0, 0.168, s * 0.054], [s * -0.75, 0, 0])),
    put(ring(0.075, 0.003, mat(C.steel, 'metal'), Math.PI), [0, 0.145, 0.0], [0, 0, 0]),
    put(cyl(0.032, 0.032, 0.003, mat(p.pop)), [0, 0.085, 0.068], [Math.PI / 2 - 0.12, 0, 0]),
  );
};
const bag = (p: Paint) =>
  group(
    put(box(0.27, 0.34, 0.16, mat(C.kraft), 0.004), [0, 0.17, 0]),
    put(box(0.255, 0.012, 0.145, mat('#7c5834')), [0, 0.336, 0]),
    ...[-1, 1].map((s) => put(ring(0.05, 0.006, mat('#8a6238'), Math.PI), [0, 0.336, s * 0.07])),
    put(cyl(0.066, 0.066, 0.003, mat(p.pop)), [0, 0.18, 0.081], [Math.PI / 2, 0, 0]),
  );

/* ---------- 带朋友回来 ---------- */

/** 坐垫：布面，上下两道滚边 */
const pouf = (color: string) => {
  const m = cloth(color);
  return group(
    turned([[0, 0], [0.2, 0], [0.225, 0.02], [0.238, 0.08], [0.24, 0.14], [0.236, 0.2], [0.222, 0.245], [0.17, 0.262], [0.05, 0.257], [0.02, 0.244], [0, 0.243]], m, 64),
    ...[[0.224, 0.024], [0.222, 0.243]].map(([r, y]) => put(ring(r, 0.008, m), [0, y, 0], [Math.PI / 2, 0, 0])),
    put(cyl(0.018, 0.018, 0.012, m), [0, 0.246, 0]),
  );
};
const seats = (p: Paint, n: number) => SEATS.slice(0, n).map(([x, z], i) => put(pouf([p.pop, p.pop2, p.pop, '#eee7da'][i]), [TABLE[0] + x, 0.02, TABLE[2] + z]));
const TOP = 0.39;
const table = (p: Paint, level: number) => {
  const oak = wood(p.wood);
  const g = group(
    put(drum(0.37, 0.034, oak, 0.012), [0, TOP - 0.034, 0]),
    ...[0.4, 2.5, 4.6].map((a) => put(cyl(0.02, 0.013, 0.38, oak), [Math.cos(a) * 0.2, 0.18, Math.sin(a) * 0.2], [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22])),
  );
  const cups: P3[] = [[-0.22, 0.12, 2.6], [0.24, 0.06, 0.4], [0.1, -0.24, 0], [-0.17, -0.18, 3]];
  if (level < 3) g.add(...cups.slice(0, level * 2).map(([x, z, a], i) => put(mug([p.pop2, C.paper, p.pop, C.paper][i]), [x, TOP, z], [0, a, 0])));
  if (level === 2) g.add(put(group(bowl(C.paper, 0.15), ...Array.from({ length: 26 }, (_, i) => put(cyl(0.032, 0.032, 0.003, mat('#e2ab4e')), [Math.cos(i * 2.4) * 0.1 * Math.sqrt(i / 26), 0.075 + (i % 5) * 0.012, Math.sin(i * 2.4) * 0.1 * Math.sqrt(i / 26)], [i, i * 2, i * 3]))), [0, TOP, -0.01]));
  if (level === 3) {
    // PoCow 的牌和筹码
    const card = (n: string, red: boolean) => print(0.1, 0.142, printed(n, { w: 180, h: 256, size: 150, ink: red ? RED : C.black, bg: '#fffdf8' }), 0.4);
    ['A', '10', '9', '7', '4'].forEach((n, i) => g.add(put(group(put(box(0.1, 0.002, 0.142, mat('#fffdf8', 'satin'), 0.0008), [0, 0, 0]), put(card(n, i % 2 === 0), [0, 0.0014, 0], [-Math.PI / 2, 0, 0])), [-0.17 + i * 0.082, TOP + 0.003 + i * 0.0022, 0.15 - Math.abs(i - 2) * 0.012], [0, 0.3 - i * 0.15, 0])));
    [RED, '#23456f', C.black, '#3b7a50'].forEach((c, i) => g.add(...Array.from({ length: 9 - i * 2 }, (_, k) => put(cyl(0.032, 0.032, 0.011, mat(k % 3 === 1 ? C.paper : c, 'satin')), [-0.13 + i * 0.085, TOP + 0.007 + k * 0.0118, -0.1 + (i % 2) * 0.04]))));
  }
  return put(g, [TABLE[0], 0.02, TABLE[2]]);
};
const fairyLights = () => {
  const n = 33;
  const at = (t: number): P3 => [-2.05 + t * 4.1, H - 0.05 - Math.abs(Math.sin(t * Math.PI * 4)) * 0.12, BACK + 0.05];
  return group(
    rope(Array.from({ length: 81 }, (_, i) => at(i / 80)), 0.004, mat('#2c3a2c'), 240),
    ...Array.from({ length: n }, (_, i) => {
      const [x, y, z] = at((i + 0.5) / n);
      const b = put(ball(0.026, glow('#ffd796', 3.2)), [x, y - 0.036, z + 0.012], [0, 0, 0], [1, 1.3, 1]);
      b.castShadow = false;
      return b;
    }),
  );
};

/* ---------- 音乐 ---------- */

const headphones = (p: Paint) => {
  const shell = mat(p.pop, 'satin');
  const pad = mat(C.black);
  return group(
    drum(0.1, 0.02, wood(p.wood), 0.007),
    put(cyl(0.012, 0.014, 0.3, wood(p.wood)), [0, 0.16, 0]),
    put(box(0.1, 0.03, 0.05, wood(p.wood), 0.014), [0, 0.32, 0]),
    put(ring(0.152, 0.017, pad, Math.PI), [0, 0.2, 0], [0, 0, 0], [1, 0.98, 1.6]),
    put(ring(0.163, 0.009, shell, Math.PI), [0, 0.2, 0], [0, 0, 0], [1, 0.98, 2.6]),
    ...[-1, 1].flatMap((s) => [
      put(drum(0.078, 0.045, shell, 0.018), [s * 0.142, 0.155, 0], [0, 0, s * -Math.PI / 2], [1.15, 1, 0.95]),
      put(ring(0.052, 0.024, pad), [s * 0.128, 0.155, 0], [0, Math.PI / 2, 0], [0.95, 1.15, 1]),
    ]),
  );
};
const turntable = (p: Paint) => {
  const spine = ['#c8472e', '#efe6d3', '#26282c', '#d6a743', '#2d5670', '#7a8b5d', '#b9b2a4', '#6d2b32'];
  const oak = wood(p.wood);
  const w = 0.7;
  return group(
    // 唱片柜
    ...[0.03, 0.46].map((y) => put(box(w, 0.03, 0.44, oak, 0.006), [0, y, 0])),
    ...[-1, 0, 1].map((s) => put(box(0.028, 0.42, 0.44, oak, 0.005), [s * (w / 2 - 0.014), 0.245, 0])),
    put(box(w - 0.03, 0.42, 0.012, mat('#4a3322')), [0, 0.245, -0.2]),
    ...[-1, 1].flatMap((s) => Array.from({ length: 17 }, (_, i) => put(box(0.015, 0.33 - ((i * 7) % 5) * 0.004, 0.33, mat(spine[(i * 5 + (s > 0 ? 3 : 0)) % 8], 'satin'), 0.002), [s * 0.175 + (i - 8) * 0.0176, 0.21, 0.035], [0, 0, i > 14 ? 0.05 : 0]))),
    // 唱机
    put(box(0.5, 0.055, 0.38, wood('#6f4429', 0.35), 0.01), [-0.02, 0.51, 0]),
    put(cyl(0.168, 0.168, 0.018, mat(C.steel, 'metal'), 64), [-0.08, 0.545, 0]),
    put(drawnRecord(p), [-0.08, 0.556, 0], [-Math.PI / 2, 0, 0]),
    put(drum(0.034, 0.03, mat(C.steel, 'metal'), 0.006), [0.165, 0.537, -0.12]),
    rope([[0.165, 0.575, -0.12], [0.168, 0.578, 0.0], [0.14, 0.575, 0.08], [0.06, 0.566, 0.105]], 0.0065, mat(C.steel, 'polished'), 24),
    put(box(0.032, 0.014, 0.022, mat(C.black), 0.003), [0.048, 0.565, 0.108], [0, 0.3, 0]),
    ...[0, 1].map((i) => put(drum(0.015, 0.014, mat(C.steel, 'metal'), 0.003), [0.13 + i * 0.045, 0.537, 0.15])),
  );
};
/** 黑胶：一圈一圈的纹，中间一张彩色的标 */
const drawnRecord = (p: Paint) => {
  const art = drawn(512, 512, (c) => {
    c.fillStyle = '#121213';
    c.fillRect(0, 0, 512, 512);
    for (let r = 100; r < 250; r += 5) {
      c.strokeStyle = r % 45 < 5 ? '#050505' : '#26262a';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(256, 256, r, 0, 7);
      c.stroke();
    }
    c.fillStyle = p.pop;
    c.beginPath();
    c.arc(256, 256, 88, 0, 7);
    c.fill();
    c.fillStyle = '#efe6d3';
    c.beginPath();
    c.arc(256, 256, 9, 0, 7);
    c.fill();
  });
  const o = new THREE.Mesh(new THREE.CircleGeometry(0.16, 72), new THREE.MeshStandardMaterial({ map: art, roughness: 0.25 }));
  o.receiveShadow = true;
  return o;
};
const guitar = () => {
  const outline = (k: number) => {
    const s = new THREE.Shape();
    const q = (x: number, y: number): [number, number] => [x * k, 0.25 + (y - 0.25) * k];
    s.moveTo(...q(0, 0));
    s.bezierCurveTo(...q(0.23, 0), ...q(0.27, 0.19), ...q(0.17, 0.28));
    s.bezierCurveTo(...q(0.12, 0.33), ...q(0.19, 0.45), ...q(0.09, 0.49));
    s.bezierCurveTo(...q(0.05, 0.505), ...q(-0.05, 0.505), ...q(-0.09, 0.49));
    s.bezierCurveTo(...q(-0.19, 0.45), ...q(-0.12, 0.33), ...q(-0.17, 0.28));
    s.bezierCurveTo(...q(-0.27, 0.19), ...q(-0.23, 0), ...q(0, 0));
    return s;
  };
  const dark = wood('#4a2a19', 0.35);
  const steel = mat(C.steel, 'polished');
  return group(
    cut(outline(1), 0.095, dark, 0.006),
    put(cut(outline(0.985), 0.006, wood('#d79a52', 0.28), 0.002), [0, 0, 0.0935]),
    put(cyl(0.05, 0.05, 0.002, mat('#0d0907'), 48), [0, 0.32, 0.1], [Math.PI / 2, 0, 0]),
    ...[0.056, 0.066].map((r) => put(ring(r, 0.0024, mat(r > 0.06 ? '#3a2114' : '#efe0bf')), [0, 0.32, 0.1])),
    put(box(0.15, 0.026, 0.014, dark, 0.004), [0, 0.14, 0.105]),
    // 护板
    put(cut(tablet(0.05, 0.13, 0.024), 0.002, mat('#25130b', 'gloss'), 0), [0.082, 0.265, 0.0995], [0, 0, -0.25]),
    put(box(0.056, 0.6, 0.026, dark, 0.006), [0, 0.68, 0.094]),
    ...Array.from({ length: 13 }, (_, i) => put(box(0.054, 0.0028, 0.003, steel, 0.0005), [0, 0.965 - 0.52 * (1 - 0.92 ** i), 0.108])),
    ...[0.83, 0.75, 0.69].map((y) => put(cyl(0.005, 0.005, 0.001, mat('#efe6d3')), [0, y, 0.1078], [Math.PI / 2, 0, 0])),
    put(box(0.085, 0.17, 0.02, dark, 0.008), [0, 1.055, 0.082], [-0.16, 0, 0]),
    ...[-1, 1].flatMap((s) => [1.01, 1.055, 1.1].map((y) => put(pill(0.009, 0.016, steel), [s * 0.054, y, 0.08], [0, 0, Math.PI / 2]))),
    ...Array.from({ length: 6 }, (_, i) => put(cyl(0.0011, 0.0011, 0.85, steel, 6), [(i - 2.5) * 0.0078, 0.565, 0.114])),
  );
};
const amp = () => {
  const weave = drawn(256, 200, (c) => {
    c.fillStyle = '#3b3631';
    c.fillRect(0, 0, 256, 200);
    c.strokeStyle = '#6c645a';
    c.lineWidth = 1.5;
    for (let i = -200; i < 260; i += 9) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 200, 200);
      c.moveTo(i + 200, 0);
      c.lineTo(i, 200);
      c.stroke();
    }
  });
  return group(
    put(box(0.5, 0.46, 0.25, mat('#1b1a19'), 0.022), [0, 0.24, 0]),
    put(print(0.43, 0.29, weave, 0.9), [0, 0.18, 0.1262]),
    put(box(0.43, 0.065, 0.006, mat(C.brass, 'metal'), 0.002), [0, 0.39, 0.125]),
    ...[0, 1, 2, 3, 4].map((i) => put(cyl(0.014, 0.017, 0.018, mat('#111')), [-0.16 + i * 0.07, 0.39, 0.137], [Math.PI / 2, 0, 0])),
    put(ball(0.008, glow('#ff4a2a', 3)), [0.185, 0.39, 0.13]),
    put(pill(0.013, 0.16, mat('#1b1a19')), [0, 0.485, 0], [0, 0, Math.PI / 2]),
  );
};
/** 喜欢安静：靠墙立着一张海报，大字写着 SHH */
const shh = (p: Paint) => {
  const art = drawn(640, 880, (c) => {
    c.fillStyle = p.pop2;
    c.fillRect(0, 0, 640, 880);
    c.fillStyle = inkOn(p.pop2);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 330px "Door Face", sans-serif';
    c.fillText('SHH', 320, 330);
    c.font = '700 74px "Door Face", sans-serif';
    c.fillText('QUIET PLEASE', 320, 610, 560);
    c.fillRect(270, 720, 100, 14);
  });
  const oak = wood(p.wood);
  const [w, h] = [0.62, 0.852];
  return put(
    group(
      put(box(w, h, 0.012, mat(C.paper), 0.002), [0, h / 2, 0]),
      put(print(w - 0.03, h - 0.03, art, 0.75), [0, h / 2, 0.0075]),
      ...[-1, 1].flatMap((s) => [put(box(0.03, h + 0.03, 0.034, oak, 0.005), [(s * w) / 2, h / 2, 0]), put(box(w + 0.03, 0.03, 0.034, oak, 0.005), [0, h / 2 + (s * h) / 2, 0])]),
    ),
    [0, 0.015, 0], [-0.13, 0, 0],
  );
};

/* ---------- 猫 ---------- */

let sitting: THREE.BufferGeometry | null = null;
/** 坐着的猫，脸朝着我们。身子是一整块捏出来的 */
const body = () => {
  if (sitting) return sitting;
  const blob = (x: number, y: number, z: number, [a, b, c]: P3, [p, q, r]: P3) => {
    const k = Math.hypot((x - a) / p, (y - b) / q, (z - c) / r);
    return (k - 1) * Math.min(p, q, r);
  };
  const limb = (x: number, y: number, z: number, [a, b, c]: P3, [d, e, f]: P3, r1: number, r2: number) => {
    const [u, v, w] = [d - a, e - b, f - c];
    const t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v + (z - c) * w) / (u * u + v * v + w * w)));
    return Math.hypot(x - a - u * t, y - b - v * t, z - c - w * t) - (r1 + (r2 - r1) * t);
  };
  const join = (a: number, b: number, k: number) => {
    const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
    return b + (a - b) * h - k * h * (1 - h);
  };
  const tail: P3[] = [[0.06, 0.04, -0.13], [0.16, 0.035, -0.08], [0.2, 0.03, 0.03], [0.16, 0.03, 0.13], [0.07, 0.03, 0.175], [-0.02, 0.032, 0.185]];
  const f = (x0: number, y: number, z: number) => {
    const x = Math.abs(x0);
    let d = blob(x, y, z, [0, 0.13, -0.03], [0.115, 0.13, 0.13]);
    d = join(d, blob(x, y, z, [0, 0.23, 0.015], [0.082, 0.13, 0.085]), 0.06);
    d = join(d, blob(x, y, z, [0.085, 0.075, 0.03], [0.055, 0.075, 0.095]), 0.03);
    d = join(d, limb(x, y, z, [0.043, 0.2, 0.065], [0.04, 0.03, 0.1], 0.033, 0.024), 0.025);
    d = join(d, blob(x, y, z, [0.042, 0.02, 0.118], [0.029, 0.021, 0.04]), 0.015);
    d = join(d, blob(x, y, z, [0.1, 0.018, 0.115], [0.027, 0.02, 0.04]), 0.02);
    d = join(d, blob(x, y, z, [0, 0.385, 0.045], [0.087, 0.074, 0.076]), 0.035);
    d = join(d, blob(x, y, z, [0.026, 0.36, 0.105], [0.032, 0.025, 0.026]), 0.02);
    d = join(d, blob(x, y, z, [0.045, 0.358, 0.07], [0.042, 0.036, 0.045]), 0.025);
    // 耳朵：两个扁的尖
    d = join(d, limb(x, y, (z - 0.03) * 1.7, [0.05, 0.43, 0], [0.068, 0.51, 0], 0.034, 0.006), 0.014);
    for (let i = 0; i < 5; i++) d = join(d, limb(x0, y, z, tail[i], tail[i + 1], 0.03 - i * 0.0012, 0.0288 - i * 0.0012), 0.012);
    return d;
  };
  return (sitting = clay(f, [-0.19, -0.012, -0.19], [0.25, 0.54, 0.24], 0.0105));
};
const cat = (coat: number) => {
  const c = COATS[coat % COATS.length];
  const eye = (s: number) =>
    group(
      put(ball(0.0195, mat(coat % 4 === 1 ? '#d8b63a' : coat % 4 === 2 ? '#a9b84c' : '#d0a02c', 'gloss')), [s * 0.0365, 0.398, 0.1115], [0, s * 0.3, 0], [1, 0.95, 0.6]),
      put(ball(0.0118, mat('#0c0a08', 'gloss')), [s * 0.0372, 0.398, 0.1192], [0, s * 0.3, 0], [0.7, 1.25, 0.6]),
    );
  return group(
    furry(body(), coat),
    eye(-1),
    eye(1),
    put(ball(0.0095, mat(c.base === '#2b2826' ? '#3d2b28' : '#d98a84', 'satin')), [0, 0.373, 0.1365], [0, 0, 0], [1.3, 0.85, 0.8]),
    ...[-1, 1].flatMap((s) => [-0.12, 0.02, 0.16].map((a) => put(cyl(0.0008, 0.0012, 0.085, mat('#f7f2e8'), 5), [s * 0.085, 0.362 + a * 0.06, 0.12], [0, s * -0.35, s * (Math.PI / 2 + a)]))),
    ...[-1, 1].map((s) => put(blade(0.052, 0.034, 0, mat('#d9a096')), [s * 0.054, 0.44, 0.0535], [-0.06, 0, s * -0.2])),
  );
};

/* ---------- 架子上的东西 ---------- */

const shelfBoard = (p: Paint, y: number) =>
  group(
    put(box(1.18, 0.032, 0.25, wood(p.wood), 0.005), [MID, y - 0.016, BACK + 0.13]),
    ...[-1, 1].flatMap((s) => [put(box(0.02, 0.14, 0.008, mat(C.black, 'satin'), 0.002), [MID + s * 0.48, y - 0.1, BACK + 0.006]), put(box(0.02, 0.008, 0.2, mat(C.black, 'satin'), 0.002), [MID + s * 0.48, y - 0.036, BACK + 0.1])]),
  );
const onShelf = (o: THREE.Object3D, x: number, y: number, turn = 0, z = 0) => put(o, [MID + x, y, BACK + 0.13 + z], [0, turn, 0]);

/** 玻璃罐，里面装着东西 */
const jar = (fill: string, r = 0.065, h = 0.17) =>
  group(
    put(cyl(r * 0.92, r * 0.92, h * 0.72, mat(fill)), [0, h * 0.38, 0]),
    turned([[0, 0], [r, 0], [r, h * 0.86], [r * 0.8, h * 0.94], [r * 0.8, h]], glass('#eef4f2', 0.25)),
    put(cyl(r * 0.86, r * 0.86, 0.03, wood(C.kraft)), [0, h + 0.012, 0]),
  );
const carton = (w: number, h: number, d: number, color: string, band: string) => group(put(box(w, h, d, mat(color, 'satin'), 0.003), [0, h / 2, 0]), put(box(w + 0.001, h * 0.34, d + 0.001, mat(band, 'satin'), 0.003), [0, h * 0.58, 0]));
const lockers = (p: Paint) => {
  const g = group(put(box(1.18, 0.5, 0.3, mat('#8d9296', 'satin'), 0.008), [MID, LOW + 0.2, BACK + 0.152]));
  for (const s of [-1, 1]) {
    const x = MID + s * 0.293;
    g.add(
      put(box(0.56, 0.46, 0.014, mat(s < 0 ? p.pop : p.pop2, 'satin'), 0.005), [x, LOW + 0.2, BACK + 0.308]),
      ...[0, 1, 2].map((i) => put(box(0.2, 0.011, 0.004, mat('#00000055'), 0.001), [x - s * 0.13, LOW + 0.36 - i * 0.028, BACK + 0.3155])),
      // 挂锁
      put(box(0.03, 0.09, 0.02, mat(C.steel, 'metal'), 0.003), [x - s * 0.225, LOW + 0.2, BACK + 0.322]),
      put(ring(0.032, 0.0085, mat(C.steel, 'polished')), [x - s * 0.225, LOW + 0.18, BACK + 0.343], [0, 0, 0], [1, 1.35, 1]),
      put(box(0.098, 0.082, 0.036, mat(C.brass, 'metal'), 0.01), [x - s * 0.225, LOW + 0.115, BACK + 0.345]),
      put(cyl(0.01, 0.01, 0.002, mat('#17120a')), [x - s * 0.225, LOW + 0.115, BACK + 0.364], [Math.PI / 2, 0, 0]),
    );
  }
  return g;
};

const bottle = (color: string, label: string, h: number, r = 0.044, cap: string = C.black) =>
  group(
    turned([[0, 0], [r - 0.006, 0], [r, 0.008], [r, h * 0.56], [r * 0.9, h * 0.63], [r * 0.42, h * 0.74], [r * 0.34, h * 0.8], [r * 0.34, h * 0.97], [0, h * 0.97]], mat(color, 'gloss')),
    put(cyl(r + 0.0008, r + 0.0008, h * 0.27, mat(label)), [0, h * 0.31, 0]),
    put(cyl(r * 0.4, r * 0.4, h * 0.13, mat(cap, 'satin')), [0, h * 0.94, 0]),
  );
const goblet = (wine = false) => {
  const g = group(turned([[0, 0], [0.04, 0], [0.038, 0.005], [0.006, 0.012], [0.005, 0.1], [0.02, 0.112], [0.046, 0.15], [0.05, 0.185], [0.042, 0.235]], glass('#f3f8f8', 0.38)));
  if (wine) g.add(turned([[0, 0.115], [0.018, 0.118], [0.043, 0.15], [0.046, 0.172], [0, 0.172]], mat('#5a0f1c', 'gloss')));
  return g;
};
const teapot = (color: string) => {
  const c = mat(color, 'gloss');
  return group(
    turned([[0, 0], [0.07, 0], [0.082, 0.012], [0.115, 0.07], [0.105, 0.125], [0.06, 0.158], [0, 0.164]], c, 56),
    put(ball(0.017, c), [0, 0.178, 0]),
    rope([[0.095, 0.06, 0], [0.15, 0.08, 0], [0.165, 0.13, 0], [0.19, 0.155, 0]], 0.0145, c, 20),
    put(ring(0.052, 0.0105, c, Math.PI * 1.15), [-0.112, 0.088, 0], [0, 0, Math.PI / 2 - 0.25]),
  );
};

/* ---------- 门 ---------- */

/** 门轴在右边，往走廊里开 */
const door = (p: Paint, open: number, number: string, hanger: boolean) => {
  const w = DOOR[1] - DOOR[0] - 0.012;
  const h = DOOR[3] - 0.012;
  const m = wood(p.wood, 0.4);
  const panel = (y: number, ph: number) =>
    group(
      put(box(w - 0.24, ph, 0.006, m, 0.002), [-w / 2, y, 0.0215]),
      ...[-1, 1].flatMap((s) => [put(box(0.014, ph + 0.02, 0.012, m, 0.004), [-w / 2 + (s * (w - 0.23)) / 2, y, 0.024]), put(box(w - 0.22, 0.014, 0.012, m, 0.004), [-w / 2, y + (s * (ph + 0.012)) / 2, 0.024])]),
    );
  const leaf = group(
    put(box(w, h, 0.042, m, 0.004), [-w / 2, h / 2 + 0.004, 0]),
    panel(0.5, 0.66),
    panel(1.44, 0.86),
    // 门牌
    put(box(0.24, 0.145, 0.008, mat(C.black, 'satin'), 0.003), [-w / 2, 1.62, 0.03]),
    put(print(0.23, 0.135, printed(number, { w: 368, h: 216, size: 176, ink: C.paper, bg: C.black }), 0.4), [-w / 2, 1.62, 0.0345]),
    // 把手
    put(drum(0.03, 0.01, mat(C.brass, 'metal'), 0.003), [-w + 0.075, 0.98, 0.02], [Math.PI / 2, 0, 0]),
    put(cyl(0.01, 0.01, 0.05, mat(C.brass, 'metal')), [-w + 0.075, 0.98, 0.05], [Math.PI / 2, 0, 0]),
    put(put(ball(0.031, mat(C.brass, 'polished')), [0, 0, 0], [0, 0, 0], [1, 1, 0.8]), [-w + 0.075, 0.98, 0.082]),
  );
  if (hanger) {
    const art = drawn(256, 640, (c) => {
      c.fillStyle = RED;
      c.fillRect(0, 0, 256, 640);
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 88px "Door Face", sans-serif';
      ['DO', 'NOT', 'DISTURB'].forEach((t, i) => c.fillText(t, 128, 300 + i * 112, 216));
    });
    const tag = tablet(0.17, 0.425, 0.02);
    const hole = new THREE.Path();
    hole.absarc(0, 0.135, 0.05, 0, Math.PI * 2, true);
    tag.holes.push(hole);
    const card = new THREE.Mesh(new THREE.ShapeGeometry(tag, 32), new THREE.MeshStandardMaterial({ map: art, roughness: 0.5, side: THREE.DoubleSide }));
    const uv = card.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.17 + 0.5, uv.getY(i) / 0.425 + 0.5);
    card.castShadow = card.receiveShadow = true;
    leaf.add(put(card, [-w + 0.075, 0.838, 0.06], [-0.05, 0, 0]));
  }
  leaf.name = 'door';
  return put(leaf, [DOOR[1] - 0.006, 0, BACK - 0.045], [0, -open, 0]);
};

/* ---------- 书桌 ---------- */

/** 桌上的东西朝着椅子，再转过来一点给我们看 */
const onDesk = (o: THREE.Object3D, z: number, x = 0, turn = 0.75) => put(o, [DESK + x, DESKTOP, z], [0, -Math.PI / 2 + turn, 0]);
const screen = (w: number, h: number, art: THREE.Texture) => plane(w, h, new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.2, emissive: '#fff', emissiveMap: art, emissiveIntensity: 0.95 }));
const essay = (p: Paint) =>
  drawn(480, 300, (c) => {
    c.fillStyle = '#dfe4ea';
    c.fillRect(0, 0, 480, 300);
    c.fillStyle = '#fff';
    c.fillRect(70, 18, 340, 282);
    c.fillStyle = '#26282c';
    c.fillRect(104, 48, 190, 18);
    c.fillStyle = '#a3a8ae';
    for (let i = 0; i < 9; i++) c.fillRect(104, 86 + i * 22, 270 - ((i * 53) % 90), 8);
    c.fillStyle = p.pop;
    c.fillRect(104, 152, 150, 10);
  });
const laptop = (p: Paint) => {
  const shell = mat('#b9bcc0', 'metal');
  return group(
    put(box(0.42, 0.016, 0.29, shell, 0.007), [0, 0.008, 0]),
    put(box(0.36, 0.002, 0.13, mat('#1b1c1e'), 0.001), [0, 0.0165, -0.045]),
    put(box(0.13, 0.002, 0.075, mat('#a4a7ab', 'satin'), 0.001), [0, 0.0165, 0.085]),
    put(group(put(box(0.42, 0.275, 0.01, shell, 0.005), [0, 0.1375, 0]), put(box(0.41, 0.265, 0.002, mat('#0b0b0c', 'gloss'), 0.001), [0, 0.1375, 0.0052]), put(screen(0.39, 0.244, essay(p)), [0, 0.14, 0.0068])), [0, 0.014, -0.142], [-0.28, 0, 0]),
  );
};
const deskLamp = () => {
  const m = mat(C.black, 'satin');
  return group(
    drum(0.085, 0.022, m, 0.008),
    put(cyl(0.008, 0.008, 0.34, m), [-0.045, 0.18, 0], [0, 0, 0.28]),
    put(cyl(0.008, 0.008, 0.27, m), [0.01, 0.42, 0], [0, 0, -0.92]),
    put(ball(0.016, m), [-0.092, 0.345, 0]),
    put(group(turned([[0.036, 0.08], [0.09, 0], [0.095, 0], [0.04, 0.085], [0, 0.09]], m, 48), put(ball(0.036, glow('#ffdca0', 5)), [0, 0.022, 0])), [0.13, 0.45, 0], [0, 0, 0.35]),
  );
};
const game = () =>
  drawn(480, 270, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 270);
    sky.addColorStop(0, '#2d1b5e');
    sky.addColorStop(1, '#ff7d5a');
    c.fillStyle = sky;
    c.fillRect(0, 0, 480, 270);
    c.fillStyle = '#ffd86b';
    c.beginPath();
    c.arc(330, 130, 46, 0, 7);
    c.fill();
    c.fillStyle = '#3a2450';
    c.beginPath();
    c.moveTo(0, 200);
    for (const [x, y] of [[70, 130], [130, 185], [210, 110], [290, 190], [370, 140], [480, 205], [480, 270], [0, 270]]) c.lineTo(x, y);
    c.fill();
    c.fillStyle = '#25d0a0';
    c.fillRect(0, 226, 480, 44);
    c.fillStyle = '#fff';
    c.font = '700 40px "Door Face", sans-serif';
    c.fillText('2 : 1', 22, 48);
    c.fillStyle = '#ff3f5f';
    c.fillRect(120, 176, 34, 50);
    c.fillStyle = '#4cc3ff';
    c.fillRect(262, 176, 34, 50);
  });

export const FURNISH: Record<Habit, Make[]> = {
  // 几点睡：墙上的钟；窗外的天色在 stage.ts 的 MOODS
  sleep: HOURS.map((h) => ({ p }) => put(clock(p, h), [DOORWAY, 2.56, BACK])),
  // 几点起：床头的闹钟，还有窗帘拉开多少
  wake: ALARMS.map((t, i) => () => group(put(alarm(t), NIGHT, [0, 0.06, 0]), curtains(CURTAINS[i]))),
  clean: [
    // 天天打扫：水桶、拖把、喷壶
    ({ p }) =>
      put(
        group(
          pail(p.pop),
          put(group(put(cyl(0.0125, 0.0125, 1.05, wood(C.kraft)), [0, 0.62, 0]), put(cyl(0.03, 0.045, 0.08, mat('#2d6b9c', 'satin')), [0, 0.1, 0]), ...Array.from({ length: 16 }, (_, i) => rope([[0, 0.09, 0], [Math.cos(i * 2.4) * 0.05, 0.05, Math.sin(i * 2.4) * 0.05], [Math.cos(i * 2.4) * 0.085, -0.03, Math.sin(i * 2.4) * 0.085]], 0.011, cloth('#f2efe7'), 8))), [0.02, 0.17, -0.02], [0.02, 0, -0.3]),
          put(group(put(turned([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.13], [0.022, 0.175], [0.018, 0.2], [0, 0.2]], mat(p.pop2, 'gloss')), [0, 0, 0]), put(box(0.1, 0.035, 0.034, mat(C.paper, 'satin'), 0.008), [-0.016, 0.222, 0]), put(box(0.012, 0.055, 0.014, mat(RED, 'satin'), 0.004), [-0.036, 0.186, 0], [0, 0, -0.35])), [-0.3, 0, 0.1], [0, 0.35, 0], 1.15),
        ),
        CLEAR,
      ),
    // 一周几次：叠好的毛巾放在篮子里
    ({ p }) =>
      put(group(basket(), ...[p.pop2, C.paper, p.pop].map((c, i) => put(box(0.29, 0.07, 0.23, cloth(c), 0.034), [0, 0.39 + i * 0.062, 0], [0, 0.18 + i * 0.1, 0]))), CLEAR),
    // 一周一次：篮子满了，衣服搭在外面，地上一件
    ({ p }) =>
      group(
        put(basket(), [CLEAR[0] + 0.12, 0, CLEAR[2] - 0.12]),
        put(laid(SHIRT, 0.1, cloth(p.pop2), 4), [CLEAR[0] + 0.12, 0.37, CLEAR[2] - 0.12], [0.12, 0.7, 0.16], [0.72, 1.6, 0.72]),
        put(laid(JEANS, 0.09, cloth(DENIM), 9), [CLEAR[0] + 0.04, 0.42, CLEAR[2] - 0.1], [0.3, 2.2, -0.24], [0.6, 1.2, 0.6]),
        put(laid(SHIRT, 0.075, cloth(p.pop), 2), [CLEAR[0] - 0.42, 0, CLEAR[2] + 0.14], [0, 0.5, 0]),
      ),
    // 想起来再说：衣服堆成一堆，披萨盒、易拉罐、纸团
    ({ p }) => {
      const r = rng(4);
      const [x, , z] = CLEAR;
      return group(
        put(laid(JEANS, 0.1, cloth(DENIM), 5), [x + 0.2, 0, z - 0.04], [0, 1.3, 0], 1.08),
        put(laid(SHIRT, 0.1, cloth(p.pop), 2), [x - 0.14, 0.01, z + 0.08], [0, 0.4, 0], 1.02),
        put(laid(SHIRT, 0.13, cloth(p.pop2), 6), [x + 0.16, 0.06, z - 0.16], [0.03, -0.7, 0.04], 0.95),
        put(laid(SHIRT, 0.15, cloth('#33353b'), 8), [x - 0.02, 0.1, z - 0.14], [0.03, 2.1, -0.04], 0.74),
        put(laid(SOCK, 0.04, cloth(C.linen), 3), [x - 0.52, 0, z + 0.2], [0, 0.9, 0]),
        put(laid(SOCK, 0.04, cloth(C.linen), 4), [x + 0.02, 0.13, z + 0.12], [0.3, -0.6, 0]),
        put(pizza(p), [0.3, 0.02, 1.13], [0, 0.3, 0]),
        ...[[-0.16, 1.24, RED], [-0.32, 1.06, '#2f6ea5']].map(([a, b, c], i) => put(can(c as string), [a as number, i ? 0.034 : 0.022, b as number], i ? [Math.PI / 2, 0, 0.9] : [0, 0, 0])),
        ...Array.from({ length: 5 }, (_, i) => put(crumple(0.05, mat('#d9d3c6'), 50 + i), [-0.72 + r() * 0.6, 0.04, 1.24 + r() * 0.14])),
      );
    },
  ],
  cook: [
    ({ p }) => {
      const g = group(
        onCounter(pot(p.pop), -0.44, 0.0),
        put(steam(0.42, 0.07), [MID - 0.44, COUNTER + 0.2, BACK + 0.28]),
        onCounter(pan(true), -0.08, 0.1, -0.35),
        // 砧板、番茄、胡萝卜、青菜
        onCounter(box(0.34, 0.024, 0.24, wood('#d2a268'), 0.006), 0.38, 0.08, 0.12),
        ...[[0.31, 0.05], [0.4, 0.0], [0.27, 0.13]].map(([x, z]) => onCounter(put(group(put(apple('#d23a22', 0.043), [0, 0.066, 0])), [0, 0, 0]), x, z)),
        ...[0, 1].map((i) => onCounter(group(put(cyl(0.021, 0.006, 0.17, mat('#e67a25', 'satin')), [0, 0.036, 0], [0, 0, Math.PI / 2])), 0.43, 0.1 + i * 0.045, 0.3 + i * 0.12)),
        ...Array.from({ length: 7 }, (_, i) => put(blade(0.15, 0.075, 0.7, leafy('#6fae4a')), [MID + 0.5, COUNTER + 0.03, BACK + 0.3], [-0.2, i * 0.9, 0])),
        // 挂着的铲子、勺子
        put(pill(0.007, 0.62, mat(C.steel, 'metal')), [MID + 0.24, 1.335, BACK + 0.05], [0, 0, Math.PI / 2]),
      );
      [0.02, 0.16, 0.3, 0.44].forEach((x, i) =>
        g.add(put(group(put(pill(0.006, 0.15, mat(C.steel, 'metal')), [0, -0.09, 0]), i % 2 ? put(put(ball(0.036, mat(C.steel, 'metal')), [0, 0, 0], [0, 0, 0], [1, 1.2, 0.35]), [0, -0.2, 0]) : put(box(0.062, 0.085, 0.005, mat(i ? C.black : C.steel, i ? 'satin' : 'metal'), 0.002), [0, -0.205, 0])), [MID + x, 1.335, BACK + 0.062])),
      );
      return g;
    },
    ({ p }) => group(onCounter(pot(p.pop), -0.42, 0.0), onCounter(pan(false), -0.08, 0.1, -0.35), onCounter(turned([[0, 0], [0.05, 0], [0.058, 0.01], [0.058, 0.16], [0.05, 0.16], [0.05, 0.02], [0, 0.02]], mat(C.paper, 'gloss')), 0.42, -0.05), ...[-0.18, 0.02, 0.2].map((a, i) => put(pill(0.009, 0.24, wood('#c9965a')), [MID + 0.42 + a * 0.12, COUNTER + 0.2, BACK + 0.23], [a * 0.5, 0, -a - i * 0.02]))),
    ({ p }) =>
      group(
        // 微波炉和电水壶
        put(box(0.56, 0.32, 0.36, mat('#e4e3df', 'satin'), 0.012), [MID - 0.25, COUNTER + 0.17, BACK + 0.23]),
        put(box(0.36, 0.23, 0.008, mat('#0e0f10', 'gloss'), 0.003), [MID - 0.315, COUNTER + 0.17, BACK + 0.413]),
        put(pill(0.008, 0.2, mat(C.steel, 'metal')), [MID - 0.105, COUNTER + 0.17, BACK + 0.43]),
        put(screen(0.085, 0.04, printed('0:45', { w: 256, h: 120, size: 104, ink: '#7dffb0', bg: '#04100a' })), [MID - 0.03, COUNTER + 0.265, BACK + 0.4115]),
        ...[0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => put(box(0.02, 0.016, 0.004, mat('#b9b8b3'), 0.002), [MID - 0.058 + x * 0.028, COUNTER + 0.205 - y * 0.028, BACK + 0.411]))),
        onCounter(
          group(
            drum(0.09, 0.02, mat(C.black, 'satin'), 0.006),
            put(turned([[0, 0], [0.085, 0], [0.09, 0.01], [0.066, 0.2], [0.058, 0.212], [0, 0.216]], mat(C.steel, 'metal'), 56), [0, 0.02, 0]),
            put(cut(tablet(0.034, 0.18, 0.016), 0.03, mat(C.black, 'satin'), 0.008), [0.112, 0.135, -0.015], [0, 0, 0.12]),
            put(box(0.06, 0.018, 0.03, mat(C.black, 'satin'), 0.006), [0.085, 0.222, 0]),
            put(cyl(0.012, 0.024, 0.05, mat(C.steel, 'metal')), [-0.078, 0.2, 0], [0, 0, 0.9]),
          ),
          0.36, 0.03, -0.3,
        ),
        onCounter(mug(p.pop, 1.05), 0.17, 0.12, 0.5),
      ),
    ({ p }) => group(onCounter(bag(p), -0.38, -0.02, 0.2), onCounter(pail2go(p), -0.1, 0.06, -0.15), onCounter(pail2go(p), 0.12, -0.02, 0.35), onCounter(cup(p.pop2), 0.32, 0.08), onCounter(cup(p.pop2), 0.47, -0.02), ...[0, 1].map((i) => onCounter(put(group(put(cyl(0.004, 0.003, 0.24, wood('#d8b27a')), [0, 0.008, 0], [0, 0, Math.PI / 2])), [0, 0, 0]), 0.02, 0.2 + i * 0.016, 0.12 + i * 0.05))),
  ],
  guests: [
    ({ p }) => group(...seats(p, 1)),
    ({ p }) => group(table(p, 1), ...seats(p, 2)),
    ({ p }) => group(table(p, 2), ...seats(p, 4)),
    ({ p }) => group(table(p, 3), ...seats(p, 4), fairyLights()),
  ],
  music: [
    ({ p }) => put(shh(p), [TUNES[0] + 0.05, 0, TUNES[2] - 0.08], [0, 0.16, 0]),
    ({ p }) =>
      put(
        group(
          // 小圆凳上架着耳机
          put(drum(0.2, 0.03, wood(p.wood), 0.01), [0, 0.42, 0]),
          ...[0.5, 2.6, 4.7].map((a) => put(cyl(0.017, 0.012, 0.44, wood(p.wood)), [Math.cos(a) * 0.135, 0.21, Math.sin(a) * 0.135], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12])),
          put(headphones(p), [0, 0.45, 0], [0, 0.1, 0], 1.12),
        ),
        TUNES, [0, 0.2, 0],
      ),
    // PlaVin 的唱机
    ({ p }) => put(turntable(p), [TUNES[0] + 0.04, 0, TUNES[2]], [0, 0.2, 0]),
    () =>
      group(
        put(amp(), [TUNES[0] - 0.12, 0, TUNES[2] - 0.22], [0, 0.18, 0]),
        put(guitar(), [TUNES[0] + 0.24, 0.02, TUNES[2] + 0.1], [-0.2, 0.1, 0.1]),
        ...[-1, 1].map((s) => rope([[TUNES[0] + 0.24 + s * 0.13, 0.012, TUNES[2] + 0.26], [TUNES[0] + 0.24 + s * 0.09, 0.05, TUNES[2] + 0.14], [TUNES[0] + 0.24 + s * 0.03, 0.34, TUNES[2] - 0.02]], 0.009, mat(C.black, 'satin'), 20)),
      ),
  ],
  pets: [
    ({ coat }) => put(cat(coat), [BED + 0.1, 0.605, 0.2], [0, 0.22, 0], 1.12),
    ({ p }) =>
      // 给它留着的窝、饭盆和球，墙上一块绿圈的牌子
      group(
        put(welcome(0.13), PET_SIGN),
        put(group(put(ring(0.23, 0.085, cloth(p.pop2)), [0, 0.085, 0], [Math.PI / 2, 0, 0], [1.1, 0.9, 1]), put(cushion(0.42, 0.34, 0.1, cloth('#f2ece0'), 2), [0, 0.07, 0])), NEST),
        put(
          group(
            turned([[0, 0], [0.105, 0], [0.108, 0.008], [0.088, 0.058], [0.08, 0.058], [0.07, 0.02], [0, 0.018]], mat(C.steel, 'metal'), 48),
            ...Array.from({ length: 30 }, (_, i) => put(ball(0.0125, mat('#8a552c')), [Math.cos(i * 2.4) * 0.06 * Math.sqrt(i / 30), 0.036 + (i % 3) * 0.009, Math.sin(i * 2.4) * 0.06 * Math.sqrt(i / 30)])),
          ),
          [NEST[0] + 0.44, 0, NEST[2] + 0.16],
        ),
        put(ball(0.05, cloth('#cfe04a')), [NEST[0] + 0.3, 0.05, NEST[2] + 0.3]),
      ),
    () => put(sign(0.115, paw), PET_SIGN),
    () => put(sign(0.175, paw), PET_SIGN),
  ],
  share: [
    ({ p }) =>
      group(
        shelfBoard(p, LOW),
        // 随便用：一碗水果、零食罐，立着一张卡
        onShelf(group(bowl(C.paper, 0.15), ...[[-0.06, 0.02, '#d8a321'], [0.05, 0.03, '#c8321f'], [0, -0.05, '#7aa23a'], [0.01, 0.06, '#e58427']].map(([x, z, c]) => put(apple(c as string, 0.05), [x as number, 0.125, z as number])), put(apple('#c8321f', 0.05), [0, 0.18, 0])), -0.42, LOW),
        onShelf(jar('#a8672f'), -0.18, LOW),
        onShelf(jar('#e9d9b4', 0.06, 0.21), -0.03, LOW),
        onShelf(put(group(put(box(0.36, 0.19, 0.008, mat(C.paper), 0.002), [0, 0.095, 0]), put(print(0.35, 0.18, helpYourself(), 0.8), [0, 0.095, 0.005])), [0, 0, 0]), 0.24, LOW, -0.06, 0.05),
        onShelf(mug(p.pop, 1.15), 0.52, LOW, 0.5),
      ),
    ({ p }) =>
      group(
        shelfBoard(p, LOW),
        // 先问一声：样样贴着便条
        onShelf(carton(0.2, 0.3, 0.08, p.pop, C.paper), -0.44, LOW, 0.1),
        onShelf(jar('#a8672f', 0.08, 0.2), -0.13, LOW),
        onShelf(teapot(p.pop2), 0.17, LOW),
        onShelf(mug(C.paper, 1.2), 0.5, LOW, 0.4),
        ...[[-0.43, 0.13, 0.09], [-0.12, 0.09, 0.09], [0.17, 0.08, 0.13], [0.49, 0.085, 0.07]].map(([x, y, z], i) => onShelf(note('ASK', 0.15), x, LOW + y, 0, z + i * 0.001)),
      ),
    ({ p }) =>
      group(
        shelfBoard(p, LOW),
        // 只有厨房用品：锅、盘子、碗、一罐勺子
        onShelf(pot(p.pop2, 0.125, 0.13), -0.42, LOW),
        ...Array.from({ length: 7 }, (_, i) => onShelf(turned([[0, 0], [0.07, 0], [0.13, 0.018], [0.127, 0.022], [0.066, 0.006], [0, 0.006]], mat(i % 3 ? C.paper : p.pop, 'gloss'), 56), -0.08, LOW + i * 0.0135)),
        ...[0, 1, 2].map((i) => onShelf(bowl(C.paper, 0.095), 0.2, LOW + i * 0.028)),
        onShelf(turned([[0, 0], [0.056, 0], [0.06, 0.008], [0.06, 0.15], [0.052, 0.15], [0.052, 0.02], [0, 0.02]], mat(p.pop, 'gloss')), 0.46, LOW),
        ...[-0.22, -0.05, 0.12, 0.26].map((a, i) => put(group(put(pill(0.007, 0.2, mat(C.steel, 'metal')), [0, 0.1, 0]), put(put(ball(0.022, mat(C.steel, 'metal')), [0, 0, 0], [0, 0, 0], [1, 1.4, 0.4]), [0, 0.22, 0])), [MID + 0.46 + a * 0.08, LOW + 0.06, BACK + 0.13 + (i % 2) * 0.02], [0, 0, -a])),
      ),
    // 各用各的：两个铁皮柜，各挂各的锁
    ({ p }) => lockers(p),
  ],
  smoke: [
    ({ p }) =>
      put(
        group(
          turned([[0, 0], [0.09, 0], [0.1, 0.008], [0.102, 0.04], [0.088, 0.04], [0.074, 0.014], [0, 0.012]], mat('#2f3336', 'gloss'), 56),
          ...[[-0.03, 0.02, 0.5], [0.02, -0.03, 2.2], [0.0, 0.03, 1.2]].map(([x, z, a]) => put(cyl(0.0075, 0.0075, 0.04, mat('#d9954e')), [x, 0.022, z], [Math.PI / 2, 0, a])),
          put(group(put(cyl(0.0085, 0.0085, 0.1, mat('#fdfbf5')), [0, 0.03, 0]), put(cyl(0.0087, 0.0087, 0.042, mat('#d9954e')), [0, 0.101, 0]), put(cyl(0.0088, 0.0084, 0.012, glow('#ff5a1f', 4)), [0, -0.026, 0])), [0.045, 0.05, 0.03], [0.1, 0, -1.2]),
          put(steam(0.62, 0.035, 0.6, 4), [0.018, 0.05, 0.03]),
          // 烟盒和打火机
          put(group(put(box(0.105, 0.155, 0.045, mat('#f4f1ea', 'satin'), 0.003), [0, 0.0775, 0]), put(box(0.106, 0.075, 0.046, mat('#b3261c', 'satin'), 0.003), [0, 0.118, 0])), [-0.17, 0, -0.03], [0, 0.35, 0]),
          put(group(put(cut(tablet(0.036, 0.09, 0.012), 0.02, mat(p.pop2, 'gloss'), 0.004), [0, 0.045, 0]), put(box(0.032, 0.022, 0.018, mat(C.steel, 'metal'), 0.003), [0, 0.1, 0.01])), [-0.09, 0, 0.09], [0, 0.3, 0]),
        ),
        ASH, [0, -0.4, 0], 1.12,
      ),
    // 不抽但不介意：给别人备着一只空烟灰缸
    () => put(turned([[0, 0], [0.09, 0], [0.1, 0.008], [0.102, 0.04], [0.088, 0.04], [0.074, 0.014], [0, 0.012]], mat('#b7d0cd', 'gloss'), 56), ASH),
    () => put(sign(0.115, cigarette), SMOKE_SIGN),
    () => put(sign(0.175, cigarette), SMOKE_SIGN),
  ],
  drink: [
    ({ p }) =>
      group(
        shelfBoard(p, HIGH),
        ...([[C.wine, '#efe6d0', 0.4, 0.046, '#7a1f22'], [C.amber, '#1e1b18', 0.33, 0.052, C.black], ['#5e1420', '#f0e8d6', 0.41, 0.045, '#c79f58'], [C.clear, '#2b5f94', 0.37, 0.047, '#c3c6c8'], ['#2f5a34', '#e8d9b0', 0.34, 0.043, '#c79f58'], [C.amber, '#c8472e', 0.29, 0.042, '#c79f58']] as [string, string, number, number, string][]).map(([c, l, h, r, k], i) => onShelf(bottle(c, l, h, r, k), -0.53 + i * 0.118, HIGH)),
        ...[0.28, 0.4, 0.52].map((x, i) => onShelf(goblet(i === 0), x, HIGH)),
      ),
    ({ p }) => group(shelfBoard(p, HIGH), onShelf(bottle(C.wine, '#efe6d0', 0.4, 0.047, '#7a1f22'), -0.36, HIGH), onShelf(goblet(true), -0.2, HIGH), onShelf(goblet(true), -0.07, HIGH), onShelf(snake(C.paper, 0.95), 0.4, HIGH)),
    ({ p }) =>
      group(
        shelfBoard(p, HIGH),
        // 不喝：汽水和果汁
        onShelf(carton(0.1, 0.24, 0.1, '#f39a2b', C.paper), -0.44, HIGH, 0.3),
        ...[0, 1, 2].map((i) => onShelf(can(['#c8321f', '#2f8f5b', '#c8321f'][i]), -0.27 + i * 0.085, HIGH)),
        onShelf(snake(p.pop2, 0.95), 0.36, HIGH),
      ),
    ({ p }) =>
      group(
        shelfBoard(p, HIGH),
        // 家里别有酒：一壶茶，墙上一块牌子
        onShelf(teapot(p.pop2), -0.36, HIGH),
        ...[-0.1, 0.02].map((x) => onShelf(turned([[0, 0], [0.028, 0], [0.032, 0.006], [0.047, 0.06], [0.042, 0.06], [0.026, 0.012], [0, 0.012]], mat(C.paper, 'gloss')), x, HIGH)),
        put(sign(0.175, wineglass), [MID + 0.38, HIGH + 0.2, BACK]),
      ),
  ],
  // 想和室友多亲近：门开多大
  social: AJAR.map((open, i) => ({ p, door: n }) => door(p, open, n, i === 3)),
  study: [
    ({ p }) => group(onDesk(laptop(p), 0.1, -0.06), onDesk(books(p, 7), -0.36, -0.02, 0.9), onDesk(deskLamp(), 0.44, 0.17, 1.2)),
    ({ p }) => group(onDesk(laptop(p), 0.1, -0.06), onDesk(books(p, 3), -0.36, 0, 0.9)),
    ({ p }) => group(onDesk(books(p, 2), -0.16, 0, 0.9), onDesk(mug(p.pop, 1.1), 0.12, -0.08), onDesk(snake(p.pop2, 1.1), -0.42, 0.06)),
    ({ p }) => {
      // 不学习的桌子：游戏机
      const pad = group(put(cut(tablet(0.2, 0.09, 0.044), 0.036, mat(p.pop, 'satin'), 0.014), [0, 0.036, 0], [-Math.PI / 2, 0, 0]), ...[-1, 1].map((s) => put(cyl(0.013, 0.013, 0.014, mat(C.black)), [s * 0.05, 0.043, 0.008])), ...[-1, 1].map((s) => put(pill(0.024, 0.05, mat(p.pop, 'satin')), [s * 0.085, 0.02, 0.035], [1.2, 0, 0])));
      const tv = group(put(box(0.74, 0.43, 0.028, mat('#141414', 'satin'), 0.008), [0, 0.32, 0]), put(screen(0.715, 0.402, game()), [0, 0.32, 0.0146]), put(box(0.05, 0.1, 0.02, mat('#141414', 'satin'), 0.004), [0, 0.06, -0.01]), put(box(0.28, 0.012, 0.16, mat('#141414', 'satin'), 0.005), [0, 0.006, 0]));
      return group(onDesk(tv, -0.04, 0.02, 0.8), onDesk(pad, 0.36, -0.1, 0.9));
    },
  ],
};
/** 书桌靠我们这头的角上 */
const ASH: P3 = [DESK - 0.02, DESKTOP, 0.6];

const helpYourself = () =>
  drawn(560, 288, (c) => {
    c.fillStyle = C.paper;
    c.fillRect(0, 0, 560, 288);
    c.fillStyle = C.black;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 124px "Door Face", sans-serif';
    c.fillText('HELP', 280, 88);
    c.fillText('YOURSELF', 280, 210, 500);
  });
