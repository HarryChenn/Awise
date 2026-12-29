import * as THREE from 'three';
import { D, H, W } from './frame';
import { COATS } from './paints';
import { rng } from './seed';

/**
 * 材质。木纹、布、墙面都在着色器里按位置现算，不带图片：
 * 每件东西出厂时在 kit.ts 里带一个 grain（米，x 顺着木纹），所以边角上的纹路是接着的，不会有贴图的缝。
 */

/** 一小块首尾相接的噪声。查一次表比在着色器里算八个角便宜得多，自带的缩小版还让远处的细纹不闪 */
const SIZE = 32;
const cloud = (() => {
  const r = rng(77);
  const t = new THREE.Data3DTexture(Uint8Array.from({ length: SIZE ** 3 }, () => r() * 256), SIZE, SIZE, SIZE);
  t.format = THREE.RedFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return { value: t };
})();

const NOISE = `
uniform highp sampler3D cloud;
float hh(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){return texture(cloud,x*${(1 / SIZE).toFixed(6)}).r;}
vec3 bumped(vec3 n,float h){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec3 r=cross(b,n),s=cross(n,a);float d=dot(a,r);
  return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*s));}
/* 木头：g.x 顺纹。大的年轮带一层，细的纤维一层，再撒一点深色的棕眼 */
vec2 timber(vec3 g){
  float w=vn(g*vec3(1.3,5.,5.))*1.4+vn(g*vec3(3.,14.,14.))*.35;
  float ring=.5+.5*sin((g.y*7.+g.z*5.+w*1.7)*6.2832);
  float fibre=vn(g*vec3(7.,260.,260.));
  float pore=smoothstep(.72,.96,vn(g*vec3(22.,420.,420.)));
  return vec2(ring*.55+fibre*.45,pore);}
`;

const KINDS = {
  /* 家具用的木头 */
  wood: {
    color: `vec2 t=timber(vGrain);diffuseColor.rgb*=mix(vec3(.74,.66,.57),vec3(1.1,1.08,1.04),t.x)*(1.-.28*t.y);`,
    rough: `roughnessFactor*=1.12-.2*t.x;`,
    bump: '',
  },
  /* 地板：一条条错开的木板，每条深浅不同 */
  plank: {
    color: `float row=floor(vWorld.z/.145);float x=vWorld.x+hh(vec3(row,3.,7.))*2.4;float at=floor(x/1.25);float id=hh(vec3(row,at,1.));
      vec2 t=timber(vec3(x+id*9.,vWorld.z+id*5.,id*7.));
      vec2 e=vec2(fract(x/1.25)*1.25,fract(vWorld.z/.145)*.145);
      float gap=min(min(e.x,1.25-e.x),min(e.y,.145-e.y));
      diffuseColor.rgb*=mix(vec3(.76,.68,.6),vec3(1.1,1.07,1.03),t.x)*(1.-.25*t.y)*(.84+.3*id)*mix(.42,1.,smoothstep(.0008,.0032,gap));`,
    rough: `roughnessFactor*=1.1-.2*t.x;`,
    bump: '',
  },
  /* 刷过漆的墙：几乎是平的，只有一点深浅 */
  wall: {
    color: `diffuseColor.rgb*=.985+.03*vn(vWorld*2.3);`,
    rough: '',
    bump: `normal=bumped(normal,vn(vWorld*150.)*.00035);`,
  },
  /* 布：斜着看边上发亮一点，像有绒 */
  cloth: {
    color: `float weave=vn(vGrain*vec3(330.))*.5+vn(vGrain*vec3(90.))*.5;diffuseColor.rgb*=.9+.17*weave;
      float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));diffuseColor.rgb*=1.+.35*rim*rim*rim;`,
    rough: '',
    bump: `normal=bumped(normal,weave*.0011);`,
  },
  /* 羊毛地毯：一撮一撮的 */
  wool: {
    color: `float tuft=vn(vGrain*vec3(95.));diffuseColor.rgb*=.72+.42*tuft;`,
    rough: '',
    bump: `normal=bumped(normal,tuft*.005);`,
  },
  /* 软木板 */
  cork: {
    color: `float s=vn(vGrain*vec3(120.))*.6+vn(vGrain*vec3(45.))*.4;diffuseColor.rgb*=.62+.62*s;`,
    rough: '',
    bump: '',
  },
  /* 叶子：顺着长的方向一道深一道浅 */
  leaf: {
    color: `float band=vn(vec3(vGrain.x*26.,vGrain.y*9.,vGrain.z*9.));diffuseColor.rgb*=mix(vec3(.55,.62,.5),vec3(1.25,1.2,1.05),smoothstep(.25,.75,band));`,
    rough: '',
    bump: '',
  },
} as const;
type Kind = keyof typeof KINDS;

/* 墙角、墙根暗一点：离另外几面越近越暗。只给房子本身用 */
const CORNERS = `vec3 an=abs(normalize(vFacing));vec3 near=vec3(${(W / 2).toFixed(3)}-abs(vWorld.x),min(vWorld.y,${H.toFixed(3)}-vWorld.y),vWorld.z+${(D / 2).toFixed(3)});
  vec3 dark=(1.-an)*(.2*exp(-max(near,0.)*5.)+.12*exp(-max(near,0.)*22.));diffuseColor.rgb*=1.-min(dark.x+dark.y+dark.z,.6);`;

function solid(m: THREE.MeshStandardMaterial, kind: Kind) {
  const k = KINDS[kind];
  const house = kind === 'wall' || kind === 'plank';
  m.userData.grain = true;
  m.customProgramCacheKey = () => kind;
  m.onBeforeCompile = (s) => {
    s.uniforms.cloud = cloud;
    const vary = 'varying vec3 vGrain,vWorld,vFacing;\n';
    s.vertexShader = `attribute vec3 grain;\n${vary}${s.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvGrain=grain;vWorld=(modelMatrix*vec4(position,1.)).xyz;vFacing=mat3(modelMatrix)*normal;',
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${vary}`)
      .replace('void main() {', `${NOISE}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${k.color}\n${house ? CORNERS : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${k.rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${k.bump}`);
  };
  return m;
}

/* ---------- 同色同质地的共用一份 ---------- */

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** 共用的材质不跟着东西一起释放 */
export const shared = (m: THREE.Material) => mats.has(m.userData.key as string);
const once = (key: string, make: () => THREE.MeshStandardMaterial) => {
  let m = mats.get(key);
  if (!m) {
    m = make();
    m.userData.key = key;
    mats.set(key, m);
  }
  return m;
};

const FINISH = {
  matte: { roughness: 0.85 },
  satin: { roughness: 0.45 },
  /* 上了釉的瓷、瓶子 */
  gloss: { roughness: 0.14 },
  metal: { roughness: 0.3, metalness: 1 },
  /* 磨亮了的铜、钢 */
  polished: { roughness: 0.16, metalness: 1 },
} satisfies Record<string, THREE.MeshStandardMaterialParameters>;

export const mat = (color: string, finish: keyof typeof FINISH = 'matte') =>
  once(color + finish, () => new THREE.MeshStandardMaterial({ color, ...FINISH[finish] }));
export const wood = (color: string, roughness = 0.5) => once(`${color}wood${roughness}`, () => solid(new THREE.MeshStandardMaterial({ color, roughness }), 'wood'));
export const cloth = (color: string) => once(`${color}cloth`, () => solid(new THREE.MeshStandardMaterial({ color, roughness: 0.96, side: THREE.DoubleSide }), 'cloth'));
export const leafy = (color: string) => once(`${color}leaf`, () => solid(new THREE.MeshStandardMaterial({ color, roughness: 0.42, side: THREE.DoubleSide }), 'leaf'));
export const cork = (color: string) => once(`${color}cork`, () => solid(new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), 'cork'));
export const wool = (map: THREE.Texture) => solid(new THREE.MeshStandardMaterial({ map, roughness: 1 }), 'wool');
export const planks = (color: string) => solid(new THREE.MeshStandardMaterial({ color, roughness: 0.46 }), 'plank');
export const plaster = (color: string) => solid(new THREE.MeshStandardMaterial({ color, roughness: 0.92 }), 'wall');

export const glow = (color: string, power = 1) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: power });
export const glass = (color: string, opacity = 0.3) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.04, envMapIntensity: 2.4, transparent: true, opacity, depthWrite: false });

/* ---------- 猫毛：同一个身子往外套二十来层，每层只留下毛尖那几个点 ---------- */

export const SHELLS = 14;
export function fur(coat: number, long = 0.017) {
  const c = COATS[coat % COATS.length];
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const tone = { base: { value: new THREE.Color(c.base) }, dark: { value: new THREE.Color(c.dark) }, light: { value: new THREE.Color(c.light) }, stripe: { value: c.stripe }, hairs: { value: long } };
  m.customProgramCacheKey = () => 'fur';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, tone, { cloud });
    s.vertexShader = `varying vec3 vAt;varying float vUp;uniform float hairs;\n${s.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vAt=position;
#ifdef USE_INSTANCING
vUp=float(gl_InstanceID+1)/${SHELLS.toFixed(1)};
#else
vUp=0.;
#endif
      // 脸和前爪的毛短，不然眼睛、腿都埋进去了
      float trim=max(smoothstep(.07,.105,position.z)*smoothstep(.33,.36,position.y),smoothstep(.06,.09,position.z)*smoothstep(.16,.1,position.y));
      transformed+=(normalize(normal)*vUp+vec3(0.,-.45,.1)*vUp*vUp)*hairs*(1.-.72*trim);`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;varying float vUp;uniform vec3 base,dark,light;uniform float stripe;')
      .replace('void main() {', `${NOISE}\nvoid main() {`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float hair=vn(vAt*300.)*.65+vn(vAt*620.)*.35;
        if(vUp>.02&&hair<.24+vUp*.5)discard;
        vec3 q=vAt;float wob=vn(q*9.)*2.2;
        float lines=smoothstep(.35,.85,sin(q.y*62.+abs(q.x)*26.+q.z*20.+wob*2.)*.5+.5);
        float spots=smoothstep(.56,.6,vn(q*8.5+3.));
        vec3 coat=mix(base,dark,stripe>.05?lines*stripe*.8:spots);
        // 胸口、嘴边、爪子浅一些
        float pale=max(smoothstep(.1,.15,q.z)*smoothstep(.36,.2,q.y),smoothstep(.13,.155,q.z)*smoothstep(.4,.38,q.y));
        coat=mix(coat,light,pale*(stripe>.5?.75:.35));
        diffuseColor.rgb=coat*(.5+.62*vUp)*(.86+.3*hair);`,
      );
  };
  return m;
}
