import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Habit, HABITS, lineCount } from '../engine/habits';
import { doorNumber } from '../engine/profile';
import { BOARD, D, EYE, H, LAMP, PLACE, W, WINDOW } from './frame';
import { basics, board, FURNISH, pendant, shell } from './furnish';
import { drawn, drop, rng } from './kit';
import { PAINTS, SKY } from './paints';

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
  /** 窗外那几样在 paints.ts 的 SKY */
  air: string; disc: string; high: number; lights: number;
}

const DAY: Mood = {
  sun: '#ffe2b0', sunPower: 11, sunAt: [-3.9, 7, -4.2], sky: '#eaf2ff', skyPower: 16,
  fill: '#fffaf2', fillPower: 1.45, key: '#fff0d8', keyPower: 1.7, bounce: 1.25, env: 0.3, lamp: 0,
  ...SKY[1],
};
const MOODS: Mood[] = [
  { ...DAY, sun: '#ffd596', sunAt: [-4.9, 5.7, -4.7], ...SKY[0] },
  DAY,
  {
    ...DAY, sun: '#ff9a50', sunPower: 11, sunAt: [-5.8, 4.6, -4.3], sky: '#ffd8ba', skyPower: 12, fill: '#ffeadb', fillPower: 1.3,
    key: '#ffc391', keyPower: 1.9, bounce: 0.95, env: 0.2, lamp: 2, ...SKY[2],
  },
  {
    ...DAY, sun: '#a9bcf0', sunPower: 3, sky: '#8ea6e6', skyPower: 7, fill: '#d9dcf2', fillPower: 0.6,
    key: '#b9c4f0', keyPower: 0.45, bounce: 0.5, env: 0.1, lamp: 5.2, ...SKY[3],
  },
  {
    ...DAY, sun: '#a9bcf0', sunPower: 3, sky: '#6a80cc', skyPower: 5, fill: '#c6cdf0', fillPower: 0.5,
    key: '#a4b2ea', keyPower: 0.35, bounce: 0.42, env: 0.1, lamp: 5.6, ...SKY[4],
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

/* ---------- 累积：灯每一帧挪一点，几十帧平均下来，影子就是软的 ----------
 *
 * 单独一帧的影子是硬的，不能给人看。所以：
 *   刚打开：磨匀了才算好（onReady），这之前页面上是平面版；
 *   换了答案：变了以后的一帧 × （屏幕上那张 ÷ 变之前的一帧）。没变的地方正好约掉，影子还是原来那么软；
 *   影子有多深跟墙是什么颜色无关，所以换墙漆也不会闪；
 *   停下来：重新磨，一边磨一边从上面那张慢慢换过去。
 */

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
  private mood: Mood | null = null;
  private moodStart = -1;

  private shot: THREE.WebGLRenderTarget;
  private sum: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** 变之前：屏幕上那张、那一刻单独的一帧；变的时候合出来的那张 */
  private old: THREE.WebGLRenderTarget;
  private was: THREE.WebGLRenderTarget;
  private seen: THREE.WebGLRenderTarget;
  private mix = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
    vertexShader: SCREEN,
    fragmentShader: 'varying vec2 p;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,p),texture2D(b,p),k);}',
    depthTest: false,
  });
  private swap = new THREE.ShaderMaterial({
    uniforms: { shot: { value: null }, old: { value: null }, was: { value: null }, k: { value: 1 }, px: { value: new THREE.Vector2() } },
    vertexShader: SCREEN,
    // 没变的点直接用屏幕上那张。变了的，比例取周围九个点的中位数：拿走的东西边上那圈细线就滤掉了，影子的边还在
    fragmentShader: `varying vec2 p;uniform sampler2D shot,old,was;uniform float k;uniform vec2 px;
      vec3 r[9];
      void sort(int a,int b){vec3 t=min(r[a],r[b]);r[b]=max(r[a],r[b]);r[a]=t;}
      void main(){
        vec3 now=texture2D(shot,p).rgb,then=texture2D(was,p).rgb,c=now;
        if(k>0.){
          for(int i=0;i<9;i++){vec2 q=p+px*vec2(float(i%3)-1.,float(i/3)-1.);r[i]=clamp((texture2D(old,q).rgb+.002)/(texture2D(was,q).rgb+.002),.3,3.);}
          sort(1,2);sort(4,5);sort(7,8);sort(0,1);sort(3,4);sort(6,7);sort(1,2);sort(4,5);sort(7,8);sort(0,3);
          sort(5,8);sort(4,7);sort(3,6);sort(1,4);sort(2,5);sort(4,7);sort(4,2);sort(6,4);sort(4,2);
          vec3 d=abs(now-then)/(then+.02);
          c=mix(texture2D(old,p).rgb,now*r[4],smoothstep(.002,.02,max(d.r,max(d.g,d.b))));
        }
        gl_FragColor=vec4(c,1.);}`,
    depthTest: false,
  });
  private out = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
    vertexShader: SCREEN,
    fragmentShader: `varying vec2 p;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=vec4(mix(texture2D(a,p).rgb,texture2D(b,p).rgb,k),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    depthTest: false,
  });
  private count = 0;
  /** 屏幕上现在有几成是重新磨的那张 */
  private fresh = 0;
  /** 上一帧的时刻 */
  private at = 0;
  /** old 和 was 里有没有东西；这次变动之前的样子留好了没有 */
  private hasOld = false;
  private held = false;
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
    const plain = () => rt({ type: THREE.HalfFloatType, depthBuffer: false });
    [this.old, this.was, this.seen] = [plain(), plain(), plain()];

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
    // 拍照的那台不用后面三张，省点显存
    for (const t of [this.shot, ...this.sum, ...(this.live ? [this.old, this.was, this.seen] : [])]) t.setSize(w, h);
    this.hasOld = this.held = false;
    this.wake();
  }

  /** 换成这间房。animate 时只有改了的那几样会动 */
  show(look: Look, animate = true) {
    this.hold();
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
        this.swing = { from: move && !other ? this.angle(t) : to, to, start: move && !other ? t : -1e9 };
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
    if (mood !== this.mood) {
      this.mood = mood;
      blend(this.from, this.now, this.now, 1);
      this.to = live(mood);
      this.moodStart = move ? t : -1;
    }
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
    // 第 0 帧是动的时候用的：影子淡一点、边糊一点。几个数是量出来的，这样跟磨匀了的差得最少
    for (const [l, dark, blur] of [[this.sun, 1, 3], [this.fill, 0.6, 6], [this.key, 0.8, 6], [this.sky, 0.8, 6], [this.lamp, 0.9, 5]] as const) {
      l.shadow.intensity = i ? 1 : dark;
      l.shadow.radius = i ? 1 : blur;
    }
    // 灯摆在正中，动的时候一直不挪，画面才不闪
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
    this.fill.intensity = m.fillPower * (i ? 1 : 0.72);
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

  /** a、b 按 k 混在一起。to 留空就是画到屏幕上 */
  private blend(a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, k: number, to: THREE.WebGLRenderTarget | null) {
    const m = to ? this.mix : this.out;
    m.uniforms.a.value = a.texture;
    m.uniforms.b.value = b.texture;
    m.uniforms.k.value = k;
    this.pass(m, to);
  }

  /** 按第 i 个灯位画一帧到 shot */
  private render(i: number) {
    this.light(i);
    this.aim(i ? halton(i, 2) - 0.5 : 0, i ? halton(i, 3) - 0.5 : 0);
    this.gl.setRenderTarget(this.shot);
    this.gl.render(this.scene, this.cam);
  }

  /** 再磨一帧：从第 1 帧开始平均 */
  private grind() {
    const i = Math.max(1, this.count);
    this.render(i);
    const [prev, next] = this.sum;
    this.blend(prev, this.shot, 1 / i, next);
    this.sum = [next, prev];
    this.count = i + 1;
  }

  /** 房间要变了：留下屏幕上这张，再照这一刻的样子单画一帧，等着跟变了以后的比 */
  private hold() {
    if (!this.live || !this.look || !this.at || this.held) return;
    if (this.hasOld || this.fresh > 0) {
      this.blend(this.seen, this.sum[0], this.fresh, this.old);
      this.pose(this.at);
      this.render(0);
      this.blend(this.shot, this.shot, 1, this.was);
      this.hasOld = true;
    }
    this.held = true;
  }

  /** 画到屏幕上。还没完就返回 true */
  private step(t: number) {
    this.at = t;
    const moving = this.pose(t);
    if (moving || !this.count) {
      this.render(0);
      const u = this.swap.uniforms;
      u.shot.value = this.shot.texture;
      u.old.value = this.old.texture;
      u.was.value = this.was.texture;
      u.k.value = this.hasOld ? 1 : 0;
      // 隔两三个像素取一点，比边上那圈线宽
      u.px.value.set(2.5 / this.shot.width, 2.5 / this.shot.height);
      this.pass(this.swap, this.seen);
      this.held = false;
      this.count = 1;
      this.fresh = 0;
    } else {
      this.grind();
      // 头几帧还没磨匀，先不用；后面越匀用得越多，磨到七成就全换过来
      const k = Math.min(1, Math.max(0, (this.count - 1) / this.samples - 0.15) / 0.55);
      this.fresh = k * k * (3 - 2 * k);
    }
    this.blend(this.seen, this.sum[0], this.fresh, null);
    return this.count <= this.samples;
  }

  private fences: WebGLSync[] = [];
  /** 在这里插个记号，好知道显卡画到哪了 */
  private mark() {
    const c = this.gl.getContext() as WebGL2RenderingContext;
    const f = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0);
    c.flush();
    if (f) this.fences.push(f);
  }
  /** 显卡手上还压着几份没画完。只管往里塞，慢的机器会攒下十几秒的活，页面也跟着卡 */
  private pending() {
    const c = this.gl.getContext() as WebGL2RenderingContext;
    while (this.fences.length && (c.isContextLost() || c.getSyncParameter(this.fences[0], c.SYNC_STATUS) === c.SIGNALED)) c.deleteSync(this.fences.shift()!);
    return this.fences.length;
  }

  private wake() {
    this.count = 0;
    if (!this.live || this.raf || this.dead) return;
    let last = 0;
    const loop = (t: number) => {
      this.raf = 0;
      if (this.dead) return;
      if (this.pending() > 1) {
        this.raf = requestAnimationFrame(loop);
        return;
      }
      // 连着几帧都慢：老手机，或者没有显卡。影子粗一点，总共只磨两秒来钟
      if (last) this.slow = t - last > 70 ? this.slow + 1 : 0;
      if (this.slow === 3) this.samples = Math.max(8, Math.min(this.samples, Math.round(2000 / (t - last))));
      last = t;
      const more = this.step(t);
      this.mark();
      // 头一回磨匀了才亮出来。一直有人在点、老停不下来，两秒半也亮
      this.since ||= t;
      if (this.onReady && (!more || t - this.since > 2500)) {
        this.onReady();
        this.onReady = undefined;
      }
      if (more) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private live = false;
  private slow = 0;
  private since = 0;
  private onReady?: () => void;
  /** 开始自己刷新；拍照用的那台不开。影子磨匀了、能给人看了，叫一声 onReady */
  start(onReady: () => void) {
    this.live = true;
    this.onReady = onReady;
    for (const t of [this.old, this.was, this.seen]) t.setSize(this.shot.width, this.shot.height);
    this.wake();
  }

  /** 一口气画完，拿来拍照。每画几帧让出一次，不卡住页面。limit 是最多画几毫秒，慢的机器影子粗一点 */
  async still(look: Look, limit = Infinity): Promise<Blob | null> {
    this.show(look, false);
    this.pose(performance.now());
    this.count = 1;
    const t0 = performance.now();
    while (this.count <= this.samples && (this.count < 12 || performance.now() - t0 < limit)) {
      for (let k = 0; k < 4; k++) this.grind();
      this.mark();
      do await new Promise((r) => setTimeout(r));
      while (!this.dead && this.pending());
      if (this.dead) return null;
    }
    // 画完当场取图：画布的内容过了这一拍就没了
    this.blend(this.sum[0], this.sum[0], 1, null);
    return new Promise((r) => this.gl.domElement.toBlob(r, 'image/webp', 0.88));
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    for (const t of [this.shot, ...this.sum, this.old, this.was, this.seen]) t.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

/** 字要先到，门牌和闹钟才印得上 */
export const fontReady = () =>
  document.fonts.load('700 64px "Door Face"', '0123456789:ABCDEF').then(() => undefined, () => undefined);
