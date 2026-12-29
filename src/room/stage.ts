import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Habit, HABITS, lineCount } from '../engine/habits';
import { doorNumber, kindOf } from '../engine/profile';
import { BOARD, D, EYE, H, LAMP, PLACE, W, WINDOW } from './frame';
import { FURNISH } from './furnish';
import { basics, board, pendant, shell } from './house';
import { drawn, drop } from './kit';
import { PAINTS, SKY } from './paints';
import { rng } from './seed';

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
  /** 屋里四面八方来的光：主要是敞开的这一面，再加上墙、天花板、地板弹回来的 */
  fill: string; fillPower: number;
  /** 从左前方斜着打进来的主光，给东西切出一道影子 */
  key: string; keyPower: number;
  /** 只给反光用 */
  env: number;
  lamp: number;
  /** 窗外那几样在 paints.ts 的 SKY */
  air: string; glow: string; disc: string; high: number; lights: number;
}

const DAY: Mood = {
  sun: '#ffe2b4', sunPower: 24, sunAt: [-3.4, 5.6, -5.4], sky: '#e6f0ff', skyPower: 26,
  fill: '#fdf7f0', fillPower: 5.6, key: '#fff1dc', keyPower: 2.6, env: 0.32, lamp: 0,
  ...SKY[1],
};
const MOODS: Mood[] = [
  { ...DAY, sun: '#ffd79c', sunAt: [-4.9, 5.7, -4.7], ...SKY[0] },
  DAY,
  {
    ...DAY, sun: '#ff9a50', sunPower: 11, sunAt: [-5.8, 4.6, -4.3], sky: '#ffcfae', skyPower: 10, fill: '#ffeddd', fillPower: 5.8,
    key: '#ffcfa4', keyPower: 1.9, env: 0.26, lamp: 2.4, ...SKY[2],
  },
  {
    ...DAY, sun: '#a9bcf0', sunPower: 2.4, sky: '#8ea6e6', skyPower: 5, fill: '#ffe9d0', fillPower: 3.1,
    key: '#ffe0bd', keyPower: 0.8, env: 0.18, lamp: 7, ...SKY[3],
  },
  {
    ...DAY, sun: '#a9bcf0', sunPower: 2, sky: '#6a80cc', skyPower: 3.5, fill: '#ffe2c4', fillPower: 2.5,
    key: '#ffd9b2', keyPower: 0.6, env: 0.16, lamp: 7.4, ...SKY[4],
  },
];

const HEX = ['sun', 'sky', 'fill', 'key', 'air', 'glow', 'disc'] as const;
const NUM = ['sunPower', 'skyPower', 'fillPower', 'keyPower', 'env', 'lamp', 'high', 'lights'] as const;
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

/** 远处的几栋楼。故意画得很小，放大了边是糊的，像在窗玻璃外面。红 = 楼，绿 = 亮着的窗，蓝 = 楼有多近 */
const townArt = () =>
  drawn(
    192,
    192,
    (c) => {
      const r = rng(11);
      c.fillStyle = '#000';
      c.fillRect(0, 0, 192, 192);
      for (const near of [0, 1])
        for (let x = -6; x < 192; ) {
          const w = 15 + r() * 19;
          const h = (near ? 26 : 46) + r() * (near ? 34 : 46);
          c.fillStyle = near ? '#f0f' : '#f00';
          c.fillRect(x, 192 - h, w, h);
          c.fillStyle = near ? '#fff' : '#ff0';
          for (let y = 192 - h + 5; y < 188; y += 6) for (let k = x + 3; k < x + w - 3; k += 5) if (r() < 0.34) c.fillRect(k, y, 2, 3);
          x += w + (near ? r() * 9 : 0);
        }
    },
    false,
  );

const outside = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      map: { value: townArt() }, air: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, disc: { value: new THREE.Color() },
      high: { value: 0.6 }, lights: { value: 0 },
    },
    vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform sampler2D map;uniform vec3 air,glow,disc;uniform float high,lights;
      void main(){vec3 m=texture2D(map,p).rgb;float d=distance(p,vec2(.6,high));
      vec3 c=mix(glow,air,smoothstep(.22,.95,p.y));
      c=mix(c,disc*1.3,(1.-smoothstep(.05,.056,d)))+disc*.3*exp(-d*9.);
      vec3 far=mix(air*.42,glow,.42),close=mix(air*.2,glow,.12);
      c=mix(c,mix(far,close,m.b),m.r);gl_FragColor=vec4(c+vec3(1.5,1.05,.55)*m.g*lights,1.);}`,
  });

/* ---------- 累积：灯每一帧挪一点，几十帧平均下来，影子就是软的 ----------
 *
 * 单独一帧的影子是硬的，不能给人看。所以：
 *   刚打开：磨匀了才算好（onReady），这之前页面上是平面版；
 *   换了答案：变了以后的一帧 × （屏幕上那张 ÷ 变之前的一帧）。没变的地方正好约掉，影子还是原来那么软；
 *   影子有多深跟墙是什么颜色无关，所以换墙漆也不会闪；
 *   停下来：重新磨，磨匀了再从上面那张淡过去。没磨匀的颜色会晃，一帧都不拿出来。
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

const WHITE = new THREE.Color('#fff');
const OPEN = new THREE.Color(1.5, 1.5, 1.5);
/** 球面上均匀的一个方向 */
const sphere = (u: number, v: number) => {
  const z = 1 - 2 * u;
  const r = Math.sqrt(1 - z * z);
  return new THREE.Vector3(Math.cos(v * Math.PI * 2) * r, Math.sin(v * Math.PI * 2) * r, z);
};
/** 存一张画用的。取点时带过渡，放大缩小了也不起毛边 */
const layer = (w: number, h: number) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });

interface Slot {
  answer: number;
  root: THREE.Group;
  /** 弹出来的那部分；窗帘这类不弹 */
  pop: THREE.Object3D | null;
  start: number;
}

const POP_MS = 460;
const MOOD_MS = 900;
const FADE_MS = 350;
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
  /** 墙和地板弹回来的颜色 */
  private tint = { wall: new THREE.Color(), floor: new THREE.Color() };
  /** 动的那一帧只画一遍，来不及让补光转满一圈，用这两盏没有影子的顶：一盏管上下，一盏管前后 */
  private rest = [new THREE.HemisphereLight(), new THREE.HemisphereLight()];
  private lamp = new THREE.PointLight('#fff', 0, 0, 1);
  private view = outside();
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
  /** 磨匀的那一刻，从这时起淡过去 */
  private done = 0;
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
    [this.old, this.was, this.seen] = [layer(4, 4), layer(4, 4), layer(4, 4)];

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
    ortho(this.sun, 4.4);
    ortho(this.fill, 3.3);
    ortho(this.key, 3.5);
    this.sky.castShadow = true;
    this.sky.shadow.mapSize.set(512, 512);
    this.sky.shadow.normalBias = 0.03;
    this.sky.target.position.set(0.3, 0.2, 1.2);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(512, 512);
    this.lamp.shadow.normalBias = 0.03;
    this.lamp.shadow.camera.near = 0.3;
    this.scene.add(this.sky, this.sky.target, this.lamp, ...this.rest);
    this.rest[1].position.set(0, 0, 1);

    const town = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), this.view);
    town.position.set((WINDOW[0] + WINDOW[1]) / 2 - 0.12, 1.92, -D / 2 - 1.0);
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
    // 屏幕上已经有画了：先把它拉到新的大小顶着，按新的大小磨匀了再淡过去，不露出没磨匀的
    const shown = this.live && (this.hasOld || this.fresh > 0);
    if (shown && !this.held) this.blend(this.seen, this.sum[0], this.eased(), this.old);
    if (shown) this.old = this.scaled(this.old, w, h);
    if (shown && this.held) this.was = this.scaled(this.was, w, h);
    this.gl.setPixelRatio(1);
    this.gl.setSize(w, h, false);
    // 拍照的那台不用后面三张，省点显存
    for (const t of [this.shot, ...this.sum, ...(this.live ? [this.old, this.was, this.seen] : [])]) t.setSize(w, h);
    if (shown && !this.held) {
      this.pose(this.at);
      this.render(0);
      this.blend(this.shot, this.shot, 1, this.was);
    }
    if (shown) this.blend(this.old, this.old, 1, null);
    this.hasOld = this.held = shown;
    this.wake();
  }

  private scaled(t: THREE.WebGLRenderTarget, w: number, h: number) {
    const to = layer(w, h);
    this.blend(t, t, 1, to);
    t.dispose();
    return to;
  }

  private eased() {
    return this.fresh * this.fresh * (3 - 2 * this.fresh);
  }

  /** 把现在这张再往屏幕上画一遍 */
  paint() {
    if (this.live && this.count && (this.hasOld || this.fresh > 0)) this.blend(this.seen, this.sum[0], this.eased(), null);
  }

  /** 着色器让显卡驱动在旁边编好，别等第一帧才编，那会卡住页面 */
  async compile() {
    this.light(1);
    this.gl.setRenderTarget(this.shot);
    await this.gl.compileAsync(this.scene, this.cam);
    // 有的浏览器不会在旁边编，头一次用到才编：那就一个一个来，中间让页面喘口气
    for (const p of [...(this.gl.info.programs ?? [])]) {
      await pause();
      if (this.dead) return;
      p.getUniforms();
    }
  }

  /** 换成这间房。animate 时只有改了的那几样会动 */
  show(look: Look, animate = true) {
    this.hold();
    const t = performance.now();
    const first = !this.look;
    const move = animate && !first;
    const p = PAINTS[look.paint];
    this.tint.wall.set(p.wall).lerp(new THREE.Color('#fff'), 0.35);
    this.tint.floor.set(p.floor);
    this.lamp.color.set('#ffd2a0');

    const number = doorNumber(look.id);
    const kind = kindOf(look.id);
    const seed = [...look.id].reduce((s, c) => s + c.charCodeAt(0), 0);
    // 东西的颜色都跟着墙走，换了墙漆也得全部重做
    const other = this.look?.id !== look.id || this.look.paint !== look.paint;
    if (other) {
      this.shade.dispose();
      this.shade = new THREE.MeshStandardMaterial({ color: '#f6f0e4', emissive: '#ffd9a0', roughness: 0.9 });
      this.scene.remove(this.house);
      drop(this.house);
      this.house = new THREE.Group().add(shell(p), basics(p, kind), pendant(this.shade));
      // 四面八方来的光不被墙挡：墙自己就是光从那儿弹回来的地方。只有家具挡得住，东西底下、缝里才暗
      this.house.traverse((o) => {
        if (o.userData.wall) o.onBeforeShadow = (_gl, self, _cam, eye) => void (eye === this.fill.shadow.camera && self.modelViewMatrix.makeScale(0, 0, 0));
      });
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
      const pop = new THREE.Group().add(board(p, red, kind));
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

  /** 屋里从 way 那边来的光是什么颜色：敞开的这面最亮，天花板其次，两边带墙的颜色，底下带地板的颜色 */
  private around(way: THREE.Vector3, to: THREE.Color) {
    to.copy(this.tint.wall).multiplyScalar(0.62).lerp(WHITE, Math.max(0, way.y) * 0.6);
    return to.lerp(this.tint.floor, Math.max(0, -way.y) * 0.8).lerp(OPEN, Math.min(1, Math.max(0, way.z) * 1.5));
  }

  private light(i: number) {
    const m = this.now;
    // 第 0 帧是动的时候用的：影子淡一点、边糊一点。几个数是量出来的，这样跟磨匀了的差得最少
    for (const [l, dark, blur] of [[this.sun, 1, 3], [this.fill, 0.6, 6], [this.key, 0.8, 6], [this.sky, 0.9, 6], [this.lamp, 0.9, 5]] as const) {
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

    const way = i ? sphere(u, v) : new THREE.Vector3(-0.17, 0.48, 0.86);
    this.around(way, this.fill.color).multiply(m.fill);
    // 动的那一帧影子没法软，所以只留一点点，其余全靠 rest
    this.fill.intensity = m.fillPower * (i ? 1 : 0.06);
    const [upDown, frontBack] = this.rest;
    upDown.intensity = frontBack.intensity = i ? 0 : 1;
    if (!i) {
      // 转满一圈，平均照到一个面上有多亮（all），朝上、朝前的面比平均亮多少（up、front）
      const [all, up, front, tone] = [0, 0, 0, 0].map(() => new THREE.Color(0, 0, 0));
      const add = (to: THREE.Color, k: number) => to.setRGB(to.r + tone.r * k, to.g + tone.g * k, to.b + tone.b * k);
      const take = (w: THREE.Vector3, power: number) => {
        add(all, ((Math.abs(w.x) + Math.abs(w.y) + Math.abs(w.z)) / 6) * power);
        add(up, (w.y / 2) * power);
        add(front, (w.z / 2) * power);
      };
      for (let k = 0; k < 160; k++) {
        const w = sphere((k + 0.5) / 160, (k * 0.618034) % 1);
        this.around(w, tone).multiply(m.fill);
        take(w, m.fillPower / 160);
      }
      tone.copy(this.fill.color);
      take(way, -this.fill.intensity);
      upDown.color.copy(all).add(up);
      upDown.groundColor.copy(all).sub(up);
      frontBack.color.copy(front);
      frontBack.groundColor.setRGB(-front.r, -front.g, -front.b);
    }
    this.fill.position.copy(this.fill.target.position).add(way.multiplyScalar(8));

    this.sky.color.copy(m.sky);
    this.sky.intensity = m.skyPower;
    const [l, rr, b, t] = WINDOW;
    this.sky.position.set(l + (rr - l) * p, b + (t - b) * q, -D / 2 - 0.02);

    this.lamp.intensity = m.lamp;
    this.lamp.castShadow = m.lamp > 0.05;
    this.lamp.position.set(LAMP[0] + (p - 0.5) * 0.4, LAMP[1] - 0.42 + (q - 0.5) * 0.3, LAMP[2] + (u - 0.5) * 0.4);
    this.shade.emissiveIntensity = 0.1 + m.lamp * 0.17;
    this.scene.environmentIntensity = m.env;

    this.key.color.copy(m.key);
    this.key.intensity = m.keyPower;
    this.key.position.copy(this.key.target.position).add(new THREE.Vector3(-3.1 + (u - 0.5) * 0.7, 2.5 + (v - 0.5) * 0.7, 7.2));

    const s = this.view.uniforms;
    s.air.value.copy(m.air);
    s.disc.value.copy(m.disc);
    s.glow.value.copy(m.glow);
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
      this.blend(this.seen, this.sum[0], this.eased(), this.old);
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
    } else if (this.count <= this.samples) {
      this.grind();
      this.done = t;
      // 还没亮出来过，前面没有东西可淡
      if (this.count > this.samples && this.onReady) this.fresh = 1;
    } else this.fresh = Math.min(1, Math.max(this.fresh, (t - this.done) / FADE_MS));
    this.blend(this.seen, this.sum[0], this.eased(), null);
    return this.fresh < 1;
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
      // 连着几帧都慢：老手机，或者没有显卡。少磨几帧，总共四秒来钟。磨的时候屏幕上一直有画，不用赶
      if (last) this.slow = t - last > 45 ? this.slow + 1 : 0;
      if (this.slow === 3 && this.count <= this.samples) this.samples = Math.max(8, Math.min(this.samples, Math.round(4500 / (t - last))));
      last = t;
      const more = this.step(t);
      this.mark();
      // 头一回磨匀了才亮出来。一直有人在点、老停不下来，两秒半也亮；正磨着就等它磨完
      this.since ||= t;
      if (this.onReady && (!more || (this.count === 1 && t - this.since > 2500))) {
        this.onReady();
        this.onReady = undefined;
      }
      if (more) this.raf = requestAnimationFrame(loop);
      else this.onRest?.();
    };
    this.raf = requestAnimationFrame(loop);
  }

  private live = false;
  private slow = 0;
  private since = 0;
  private onReady?: () => void;
  private onRest?: () => void;
  /** 开始自己刷新；拍照用的那台不开。影子磨匀了、能给人看了，叫一声 onReady；每回停下来叫一声 onRest，这时画布上的画还能取走 */
  start(onReady: () => void, onRest?: () => void) {
    if (this.dead) return;
    this.live = true;
    this.onReady = onReady;
    this.onRest = onRest;
    for (const t of [this.old, this.was, this.seen]) t.setSize(this.shot.width, this.shot.height);
    this.wake();
  }

  /** 一口气画完，拿来拍照。每画几帧让出一次，不卡住页面。limit 是最多画几毫秒：慢的机器画小一点，影子粗一点 */
  async still(look: Look, limit = Infinity): Promise<Blob | null> {
    this.show(look, false);
    this.pose(performance.now());
    await this.compile();
    if (this.dead) return null;
    let t0 = performance.now();
    const some = async (n: number) => {
      for (let k = 0; k < n; k++) this.grind();
      this.mark();
      do await pause();
      while (!this.dead && this.pending());
    };
    this.count = 1;
    let batch = 4;
    if (limit < Infinity) {
      // 先画一帧掐个表
      await some(1);
      if (this.dead) return null;
      if (performance.now() - t0 > 250) {
        batch = 1;
        this.size(Math.round(this.shot.width * 0.7), Math.round(this.shot.height * 0.7));
        this.count = 1;
        t0 = performance.now();
      }
    }
    while (this.count <= this.samples && (this.count <= 8 || performance.now() - t0 < limit)) {
      await some(batch);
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

/** 让页面先干别的 */
export const pause = () => new Promise<void>((r) => setTimeout(r));

/** 字要先到，门牌和闹钟才印得上 */
export const fontReady = () =>
  document.fonts.load('700 64px "Door Face"', '0123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ').then(() => undefined, () => undefined);
