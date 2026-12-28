import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Habit, HABITS, lineCount } from '../engine/habits';
import { doorNumber } from '../engine/profile';
import { BOARD, D, EYE, H, PLACE, W } from './frame';
import { basics, board, FURNISH, LAMP, pendant, shell, WINDOW } from './furnish';
import { drawn, drop, rng } from './kit';
import { PAINTS } from './paints';

/** 画一间房只需要这几样 */
export interface Look {
  id: string;
  paint: number;
  answers: number[];
  weights: number[];
}

/* ---------- 天色：跟着「几点睡」走，越晚窗外越黑、灯越亮 ---------- */

interface Mood {
  /** 从窗户斜着照进来的太阳或月亮 */
  sun: string; sunPower: number; sunAt: [number, number, number];
  /** 窗口透进来的天光 */
  sky: string; skyPower: number;
  /** 从敞开的这一面补进来的柔光 */
  fill: string; fillPower: number;
  /** 从左前方斜着打进来的主光，给布景切出一道影子 */
  key: string; keyPower: number;
  bounce: number; env: number;
  lamp: number;
  /** 窗外：天、太阳或月亮、它有多高、楼里亮了多少灯 */
  air: string; disc: string; high: number; lights: number;
}

const DAY: Mood = {
  sun: '#ffe2b0', sunPower: 11, sunAt: [-3.9, 7, -4.2], sky: '#eaf2ff', skyPower: 16,
  fill: '#fffaf2', fillPower: 1.45, key: '#fff0d8', keyPower: 1.7, bounce: 1.25, env: 0.3, lamp: 0,
  air: '#cfe7f3', disc: '#fff6dc', high: 0.72, lights: 0,
};
const MOODS: Mood[] = [
  { ...DAY, sun: '#ffd596', sunAt: [-4.9, 5.7, -4.7], air: '#ffe3b3', disc: '#ff9d57', high: 0.4 },
  DAY,
  {
    ...DAY, sun: '#ff9a50', sunPower: 11, sunAt: [-5.8, 4.6, -4.3], sky: '#ffd8ba', skyPower: 12, fill: '#ffeadb', fillPower: 1.3,
    key: '#ffc391', keyPower: 1.9, bounce: 0.95, env: 0.2, lamp: 2, air: '#ffb184', disc: '#ff5b3a', high: 0.28, lights: 0.4,
  },
  {
    ...DAY, sun: '#a9bcf0', sunPower: 3, sky: '#8ea6e6', skyPower: 7, fill: '#d9dcf2', fillPower: 0.6,
    key: '#b9c4f0', keyPower: 0.45, bounce: 0.5, env: 0.1, lamp: 5.2, air: '#33468a', disc: '#f6ecd2', high: 0.6, lights: 1,
  },
  {
    ...DAY, sun: '#a9bcf0', sunPower: 3, sky: '#6a80cc', skyPower: 5, fill: '#c6cdf0', fillPower: 0.5,
    key: '#a4b2ea', keyPower: 0.35, bounce: 0.42, env: 0.1, lamp: 5.6, air: '#141d45', disc: '#f6ecd2', high: 0.78, lights: 1,
  },
];

const HEX = ['sun', 'sky', 'fill', 'key', 'air', 'disc'] as const;
const NUM = ['sunPower', 'skyPower', 'fillPower', 'keyPower', 'bounce', 'env', 'lamp', 'high', 'lights'] as const;
type Live = Record<(typeof HEX)[number], THREE.Color> & Record<(typeof NUM)[number], number> & { sunAt: THREE.Vector3 };

const live = (m: Mood): Live =>
  ({
    ...Object.fromEntries(HEX.map((k) => [k, new THREE.Color(m[k])])),
    ...Object.fromEntries(NUM.map((k) => [k, m[k]])),
    sunAt: new THREE.Vector3(...m.sunAt),
  }) as Live;

function blend(out: Live, a: Live, b: Live, t: number) {
  for (const k of HEX) out[k].lerpColors(a[k], b[k], t);
  for (const k of NUM) out[k] = a[k] + (b[k] - a[k]) * t;
  out.sunAt.lerpVectors(a.sunAt, b.sunAt, t);
}

/* ---------- 窗外 ---------- */

/** 剪纸一样的几栋楼。红 = 楼的轮廓，绿 = 亮着的窗，蓝 = 星星 */
const townArt = () =>
  drawn(
    1024,
    1024,
    (c) => {
      const r = rng(11);
      c.fillStyle = '#000';
      c.fillRect(0, 0, 1024, 1024);
      c.fillStyle = '#00f';
      for (let i = 0; i < 26; i++) {
        c.beginPath();
        c.arc(r() * 1024, r() * 560, 4, 0, 7);
        c.fill();
      }
      for (const [x, w, h, round] of [[40, 170, 330, 1], [230, 130, 210, 0], [380, 190, 400, 0], [590, 150, 260, 1], [760, 210, 350, 0]]) {
        c.fillStyle = '#f00';
        c.beginPath();
        if (round) c.arc(x + w / 2, 1024 - h, w / 2, Math.PI, 0);
        c.rect(x, 1024 - h, w, h);
        c.fill();
        c.fillStyle = '#ff0';
        for (let y = 1024 - h + 34; y < 1000; y += 62) for (let k = x + 26; k < x + w - 30; k += 46) if (r() < 0.45) c.fillRect(k, y, 20, 32);
      }
    },
    false,
  );

const outside = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      map: { value: townArt() }, air: { value: new THREE.Color() }, disc: { value: new THREE.Color() }, town: { value: new THREE.Color() },
      high: { value: 0.6 }, lights: { value: 0 },
    },
    vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform sampler2D map;uniform vec3 air,disc,town;uniform float high,lights;
      void main(){vec3 m=texture2D(map,p).rgb;float d=distance(p,vec2(.6,high));
      vec3 c=mix(air,disc,max(1.-smoothstep(.125,.128,d),m.b*step(.9,lights)*step(.16,d)));
      c=mix(c,town,m.r);gl_FragColor=vec4(mix(c,vec3(1.,.84,.5),m.g*lights),1.);}`,
  });

/* ---------- 累积：灯每一帧挪一点，几十帧平均下来，影子就是软的 ---------- */

const SCREEN = 'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}';

/** 低差异序列，比随机数更快铺匀 */
function halton(i: number, base: number) {
  let f = 1;
  let r = 0;
  for (let n = i; n > 0; n = Math.floor(n / base)) {
    f /= base;
    r += f * (n % base);
  }
  return r;
}

interface Slot {
  answer: number;
  root: THREE.Group;
  /** 弹出来的那部分；窗帘这类不弹 */
  pop: THREE.Object3D | null;
  start: number;
}

const POP_MS = 460;
const MOOD_MS = 900;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const spring = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

export class Stage {
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera();
  /** 房子和大件家具。换了墙漆、换了人就整个重做 */
  private house = new THREE.Group();
  private shade = new THREE.MeshStandardMaterial();
  private sun = new THREE.DirectionalLight();
  private fill = new THREE.DirectionalLight();
  private key = new THREE.DirectionalLight();
  private sky = new THREE.SpotLight('#fff', 1, 0, 1.25, 1, 2);
  private bounce = new THREE.HemisphereLight('#fff', '#c79a68');
  private lamp = new THREE.PointLight('#fff', 0, 0, 1);
  private view = outside();
  private town = new THREE.Color();
  private slots = new Map<Habit | 'board', Slot>();
  private swing = { from: 0, to: 0, start: -1 };
  private look: Look | null = null;

  private from = live(DAY);
  private to = live(DAY);
  private now = live(DAY);
  private moodStart = -1;

  private shot: THREE.WebGLRenderTarget;
  private sum: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mix = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
    vertexShader: SCREEN,
    fragmentShader: 'varying vec2 p;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,p),texture2D(b,p),k);}',
    depthTest: false,
  });
  private out = new THREE.ShaderMaterial({
    uniforms: { a: { value: null } },
    vertexShader: SCREEN,
    fragmentShader: `varying vec2 p;uniform sampler2D a;void main(){gl_FragColor=vec4(texture2D(a,p).rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    depthTest: false,
  });
  private count = 0;
  private raf = 0;
  private dead = false;

  constructor(
    canvas: HTMLCanvasElement,
    private samples = 56,
  ) {
    const gl = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1;

    const type = gl.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
    const rt = (o: THREE.RenderTargetOptions) => new THREE.WebGLRenderTarget(4, 4, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, ...o });
    this.shot = rt({ type: THREE.HalfFloatType, samples: 4 });
    this.sum = [rt({ type, depthBuffer: false }), rt({ type, depthBuffer: false })];

    const pm = new THREE.PMREMGenerator(gl);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();

    const ortho = (l: THREE.DirectionalLight, reach: number) => {
      l.castShadow = true;
      l.shadow.mapSize.set(1024, 1024);
      Object.assign(l.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 16 });
      l.shadow.normalBias = 0.02;
      l.shadow.bias = -0.0006;
      l.target.position.set(0, H * 0.42, -0.2);
      this.scene.add(l, l.target);
    };
    ortho(this.sun, 3.9);
    ortho(this.fill, 3.5);
    ortho(this.key, 3.5);
    this.sky.castShadow = true;
    this.sky.shadow.mapSize.set(512, 512);
    this.sky.shadow.normalBias = 0.03;
    this.sky.target.position.set(0.3, 0.2, 1.2);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(512, 512);
    this.lamp.shadow.normalBias = 0.03;
    this.lamp.shadow.camera.near = 0.3;
    this.scene.add(this.sky, this.sky.target, this.lamp, this.bounce);

    const town = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), this.view);
    town.position.set((WINDOW[0] + WINDOW[1]) / 2 - 0.12, 2.02, -D / 2 - 1.0);
    this.scene.add(town, this.house);
  }

  /** 画面就是盒子的敞口：视锥的四边正好卡在敞口的四边上 */
  private aim(dx = 0, dy = 0) {
    const near = 0.5;
    const k = near / EYE.z;
    const px = (dx * W) / this.shot.width;
    const py = (dy * H) / this.shot.height;
    this.cam.position.set(EYE.x, EYE.y, D / 2 + EYE.z);
    this.cam.projectionMatrix.makePerspective(
      (-W / 2 - EYE.x + px) * k, (W / 2 - EYE.x + px) * k, (H - EYE.y + py) * k, (-EYE.y + py) * k,
      near, 30, this.cam.coordinateSystem,
    );
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
  }

  size(w: number, h: number) {
    if (w === this.shot.width && h === this.shot.height) return;
    this.gl.setPixelRatio(1);
    this.gl.setSize(w, h, false);
    for (const t of [this.shot, ...this.sum]) t.setSize(w, h);
    this.wake();
  }

  /** 换成这间房。animate 时只有改了的那几样会动 */
  show(look: Look, animate = true) {
    const t = performance.now();
    const first = !this.look;
    const move = animate && !first;
    const p = PAINTS[look.paint];
    this.bounce.color.set(p.wall).lerp(new THREE.Color('#fff'), 0.5);
    this.bounce.groundColor.set(p.wall).lerp(new THREE.Color('#fff'), 0.45).multiplyScalar(1.45);
    // 灯光往墙的浅色上靠，不然暖灯照蓝墙是灰的
    this.lamp.color.set('#ffd7a3').lerp(new THREE.Color(p.soft), 0.5);
    this.town.set(p.deep);

    const number = doorNumber(look.id);
    const seed = [...look.id].reduce((s, c) => s + c.charCodeAt(0), 0);
    // 东西的颜色都跟着墙走，换了墙漆也得全部重做
    const other = this.look?.id !== look.id || this.look.paint !== look.paint;
    if (other) {
      this.shade.dispose();
      this.shade = new THREE.MeshStandardMaterial({ color: p.pale, emissive: '#ffdca8', roughness: 0.6 });
      this.scene.remove(this.house);
      drop(this.house);
      this.house = new THREE.Group().add(shell(p), basics(p, seed), pendant(p, this.shade));
      this.scene.add(this.house);
    }
    const red = lineCount(look);
    const pinned = this.slots.get('board');
    if (other || pinned?.answer !== red) {
      if (pinned) {
        this.scene.remove(pinned.root);
        drop(pinned.root);
      }
      const root = new THREE.Group();
      const pop = new THREE.Group().add(board(p, red, seed));
      this.scene.add(root.add(pop));
      this.slots.set('board', { answer: red, root, pop, start: move && !other ? t : -1 });
    }
    HABITS.forEach((h, i) => {
      const answer = look.answers[i];
      const old = this.slots.get(h);
      if (old && old.answer === answer && !other) return;
      if (old) {
        this.scene.remove(old.root);
        drop(old.root);
      }
      const root = new THREE.Group();
      let pop: THREE.Object3D | null = null;
      const make = FURNISH[h][answer] as (typeof FURNISH)[Habit][number] | undefined;
      if (h === 'social') {
        // 还没答时门关着
        const leaf = (make ?? FURNISH.social[2])({ p, door: number, coat: seed });
        const to = make ? leaf.rotation.y : 0;
        this.swing = { from: move && !other ? this.angle(t) : to, to, start: move ? t : -1e9 };
        leaf.name = 'door';
        root.add(leaf);
      } else if (make) {
        const thing = make({ p, door: number, coat: seed });
        const still = thing.children.find((c) => c.userData.still);
        if (still) root.add(still);
        // 外面套一层再弹：东西自己的位置不能动
        pop = new THREE.Group().add(thing);
        root.add(pop);
      }
      this.scene.add(root);
      this.slots.set(h, { answer, root, pop, start: move && !other ? t : -1 });
    });

    const mood = MOODS[look.answers[0]] ?? DAY;
    blend(this.from, this.now, this.now, 1);
    this.to = live(mood);
    this.moodStart = move ? t : -1;
    this.look = { ...look };
    this.wake();
  }

  private angle(t: number) {
    const k = Math.min(1, Math.max(0, (t - this.swing.start) / 700));
    return this.swing.from + (this.swing.to - this.swing.from) * easeOut(k);
  }

  /** 摆好这一刻的样子；还有东西在动就返回 true */
  private pose(t: number) {
    let moving = false;
    for (const [h, s] of this.slots) {
      if (h === 'social') {
        const leaf = s.root.getObjectByName('door');
        if (leaf) leaf.rotation.y = this.angle(t);
        if (t - this.swing.start < 700) moving = true;
      } else if (s.pop) {
        const k = s.start < 0 ? 1 : Math.min(1, (t - s.start) / POP_MS);
        const size = k >= 1 ? 1 : 0.72 + 0.28 * spring(k);
        const [x, y, z] = h === 'board' ? BOARD : PLACE[h];
        s.pop.scale.setScalar(size);
        s.pop.position.set(x * (1 - size), y * (1 - size) + (k >= 1 ? 0 : (1 - easeOut(k)) * 0.22), z * (1 - size));
        s.pop.visible = k > 0;
        if (k < 1) moving = true;
      }
    }
    const k = this.moodStart < 0 ? 1 : Math.min(1, (t - this.moodStart) / MOOD_MS);
    blend(this.now, this.from, this.to, easeOut(k));
    if (k < 1) moving = true;
    return moving;
  }

  private light(i: number) {
    const m = this.now;
    // 第 0 帧摆在正中，动的时候一直用它，画面才不闪
    const u = i ? halton(i, 2) : 0.5;
    const v = i ? halton(i, 3) : 0.35;
    const p = i ? halton(i, 5) : 0.5;
    const q = i ? halton(i, 7) : 0.5;

    this.sun.color.copy(m.sun);
    this.sun.intensity = m.sunPower;
    this.sun.position.copy(m.sunAt).add(new THREE.Vector3(u - 0.5, v - 0.5, 0).multiplyScalar(0.22));

    // 敞口外的半个天空，按余弦取方向
    const r = Math.sqrt(u) * 0.94;
    const a = i ? v * Math.PI * 2 : 1.9;
    const z = Math.sqrt(1 - r * r);
    this.fill.color.copy(m.fill);
    this.fill.intensity = m.fillPower;
    this.fill.position.copy(this.fill.target.position).add(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.8 + 0.18, z).normalize().multiplyScalar(8));

    this.sky.color.copy(m.sky);
    this.sky.intensity = m.skyPower;
    const [l, rr, b, t] = WINDOW;
    this.sky.position.set(l + (rr - l) * p, b + (t - b) * q, -D / 2 - 0.02);

    this.lamp.intensity = m.lamp;
    this.lamp.castShadow = m.lamp > 0.05;
    this.lamp.position.set(LAMP[0] + (p - 0.5) * 0.4, LAMP[1] - 0.42 + (q - 0.5) * 0.3, LAMP[2] + (u - 0.5) * 0.4);
    this.shade.emissiveIntensity = 0.16 + m.lamp * 0.14;
    this.bounce.intensity = m.bounce;
    this.scene.environmentIntensity = m.env;

    this.key.color.copy(m.key);
    this.key.intensity = m.keyPower;
    this.key.position.copy(this.key.target.position).add(new THREE.Vector3(-3.1 + (u - 0.5) * 0.7, 2.5 + (v - 0.5) * 0.7, 7.2));

    const s = this.view.uniforms;
    s.air.value.copy(m.air);
    s.disc.value.copy(m.disc);
    s.town.value.copy(this.town).lerp(m.air, 0.35);
    s.high.value = m.high;
    s.lights.value = m.lights;
  }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.gl.setRenderTarget(to);
    this.gl.render(this.quad, this.flat);
  }

  private frame(t: number) {
    const moving = this.pose(t);
    if (moving) this.count = 0;
    const i = this.count;
    this.light(i);
    this.aim(i ? halton(i, 2) - 0.5 : 0, i ? halton(i, 3) - 0.5 : 0);
    this.gl.setRenderTarget(this.shot);
    this.gl.render(this.scene, this.cam);

    // 第 0 帧影子是硬的，只在动的时候用；停下来以后从第 1 帧重新平均
    const [prev, next] = this.sum;
    this.mix.uniforms.a.value = prev.texture;
    this.mix.uniforms.b.value = this.shot.texture;
    this.mix.uniforms.k.value = i <= 1 ? 1 : 1 / i;
    this.pass(this.mix, next);
    this.sum = [next, prev];
    this.count = i + 1;
    return moving || this.count <= this.samples;
  }

  private present() {
    this.out.uniforms.a.value = this.sum[0].texture;
    this.pass(this.out, null);
  }

  private wake() {
    this.count = 0;
    if (!this.live || this.raf || this.dead) return;
    let last = 0;
    const loop = (t: number) => {
      this.raf = 0;
      if (this.dead) return;
      // 连着几帧都慢：老手机，或者没有显卡。影子粗一点，总共只磨一秒出头，别让人点不动
      if (last) this.slow = t - last > 70 ? this.slow + 1 : 0;
      if (this.slow === 3) this.samples = Math.max(4, Math.min(this.samples, Math.round(1200 / (t - last))));
      last = t;
      const more = this.frame(t);
      // 停下来以后，头几帧的影子还没磨匀，先留着动的时候最后那一张，免得闪
      if (this.count === 1 || this.count > 10 || !more) this.present();
      if (more) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private live = false;
  private slow = 0;
  /** 开始自己刷新；拍照用的那台不开 */
  start() {
    this.live = true;
    this.wake();
  }

  /** 一口气画完，拿来拍照。每画几帧让出一次，不卡住页面 */
  async still(look: Look, batch = 6, draft?: (b: Blob) => void): Promise<Blob | null> {
    this.show(look, false);
    this.count = 1;
    let samples = this.samples;
    const t0 = performance.now();
    while (this.count <= samples) {
      for (let k = 0; k < batch && this.count <= samples; k++) this.frame(performance.now());
      await new Promise((r) => setTimeout(r));
      if (this.dead) return null;
      if (draft) {
        const rough = await this.photo();
        if (rough) draft(rough);
        draft = undefined;
        // 有人等着看：按头几帧的速度，剩下的最多再画五秒
        samples = Math.min(samples, batch + Math.round((5000 * batch) / (performance.now() - t0)));
      }
    }
    return this.photo();
  }

  /** 画完当场取图：画布的内容过了这一拍就没了 */
  private photo(): Promise<Blob | null> {
    this.present();
    return new Promise((r) => this.gl.domElement.toBlob(r, 'image/webp', 0.88));
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    for (const t of [this.shot, ...this.sum]) t.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

/** 字要先到，门牌和闹钟才印得上 */
export const fontReady = () =>
  document.fonts.load('700 64px "Door Face"', '0123456789:ABCDEF').then(() => undefined, () => undefined);
