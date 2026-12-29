/**
 * 墙是主人自己挑的颜色，家具是木头、白漆、亚麻这些真东西本来的颜色，不跟着墙走，
 * 这样摆在前面的东西才看得出来。pop、pop2 是布和搪瓷的颜色，只给答案用。
 * 个数和 engine/profile.ts 的 PAINT_COUNT 对应；次序写在链接里，只能调色，不能换位置。
 */
export interface Paint {
  wall: string;
  /** 地板、家具的木头 */
  floor: string; wood: string;
  /** 地毯：底色、花纹 */
  rug: string; line: string;
  pop: string; pop2: string;
}
/** 底线专用的红，八种墙漆都一样 */
export const RED = '#cf2e1a';

/** 哪间房都一样的颜色 */
export const PLAIN = {
  white: '#e9e5dc', linen: '#d9cfbd', sheet: '#e8e4db', cabinet: '#dfd9cd', stone: '#cbc5b9',
  steel: '#c3c6c8', brass: '#c79f58', black: '#1f1d1c', iron: '#34302d',
  leaf: '#4c7a43', dark: '#2f5232', clay: '#b9653f', kraft: '#bd8d58', cork: '#c99e6d', paper: '#fbf8f0',
  wine: '#20301f', amber: '#9a5418', clear: '#dfe9e4',
} as const;

/** 窗外：天的上头和天边、太阳或月亮、它有多高、楼里亮了多少灯。跟着「几点睡」走，没答之前用 SKY[1] */
export const SKY = [
  { air: '#8fc0e2', glow: '#ffe0ae', disc: '#fff0c4', high: 0.42, lights: 0 },
  { air: '#7db6e4', glow: '#dcecf6', disc: '#ffffff', high: 0.8, lights: 0 },
  { air: '#6f7fb0', glow: '#ff9a5c', disc: '#ffcf8a', high: 0.3, lights: 0.55 },
  { air: '#141f45', glow: '#46538a', disc: '#f4ecd6', high: 0.7, lights: 1 },
  { air: '#070c20', glow: '#1c2650', disc: '#f4ecd6', high: 0.82, lights: 0.7 },
];

/** 猫的毛色：底色、花纹、浅的地方。stripe 是虎斑有多重，0 是一块一块的花 */
export const COATS = [
  { base: '#c8772f', dark: '#8a4316', light: '#f1d3a4', stripe: 1 },
  { base: '#2b2826', dark: '#171514', light: '#3a3532', stripe: 0.2 },
  { base: '#8f8a83', dark: '#45403b', light: '#e8e3da', stripe: 1 },
  { base: '#e9dfcf', dark: '#b8662c', light: '#fbf7ef', stripe: 0 },
];

export const PAINTS: Paint[] = [
  { wall: '#e3d6bd', floor: '#c39a69', wood: '#a8764a', rug: '#efe8d9', line: '#b5a180', pop: '#cc4a2a', pop2: '#2d5b93' },
  { wall: '#a3b494', floor: '#c49c6e', wood: '#b98757', rug: '#efeadc', line: '#7c8f6b', pop: '#dc6234', pop2: '#e9b9aa' },
  { wall: '#c67b57', floor: '#8a5d3d', wood: '#7c5033', rug: '#f0e2ce', line: '#a65c3d', pop: '#2c7f8a', pop2: '#efcb7c' },
  { wall: '#35577f', floor: '#ad7f55', wood: '#b88856', rug: '#e6e4de', line: '#5d7ea6', pop: '#f08838', pop2: '#f1c3bd' },
  { wall: '#dcab42', floor: '#9b6c44', wood: '#855735', rug: '#f4ead0', line: '#b98a2c', pop: '#2a4f9e', pop2: '#d9583a' },
  { wall: '#dfa59b', floor: '#c2966b', wood: '#a87750', rug: '#f6ebe4', line: '#c07f76', pop: '#b93324', pop2: '#2f6d52' },
  { wall: '#41664f', floor: '#b78a5c', wood: '#bb8c5a', rug: '#eae8da', line: '#64896f', pop: '#ee9398', pop2: '#ecb84f' },
  { wall: '#a3c1d6', floor: '#cba679', wood: '#b88a5c', rug: '#f3f0e8', line: '#7ea3bd', pop: '#de5531', pop2: '#efbf45' },
];

/** 写在这个颜色上的字用黑的还是白的：挑看得清的那个 */
export const inkOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? PLAIN.black : PLAIN.paper;
};
