/**
 * 一间房一个颜色刷到底：墙、地、大件家具都是同一个颜色的深浅，只有你的答案用 pop、pop2 和 pale。
 * 个数和 engine/profile.ts 的 PAINT_COUNT 对应；次序写在链接里，只能调色，不能换位置。
 */
export interface Paint {
  wall: string;
  /** 地砖两色，深浅只差一点 */
  floor: string; tile: string;
  /** 床架、柜子、门 */
  body: string;
  /** 椅子、矮桌：同色里最深的一档 */
  deep: string;
  /** 被子、地毯：同色里最浅的一档 */
  soft: string;
  /** 带一点墙色的白 */
  pale: string;
  /** 撞色，答案专用 */
  pop: string; pop2: string;
  leaf: string;
  /** 带一点墙色的黑 */
  ink: string;
}
/** 底线专用的红，八种墙漆都一样 */
export const RED = '#d5341c';

/** 窗外：天、太阳或月亮、它有多高、楼里亮了多少灯。跟着「几点睡」走，没答之前用 SKY[1] */
export const SKY = [
  { air: '#ffe3b3', disc: '#ff9d57', high: 0.4, lights: 0 },
  { air: '#cfe7f3', disc: '#fff6dc', high: 0.72, lights: 0 },
  { air: '#ffb184', disc: '#ff5b3a', high: 0.28, lights: 0.4 },
  { air: '#33468a', disc: '#f6ecd2', high: 0.6, lights: 1 },
  { air: '#141d45', disc: '#f6ecd2', high: 0.78, lights: 1 },
];

export const PAINTS: Paint[] = [
  { wall: '#e8d9bd', floor: '#d3b48a', tile: '#dcc19b', body: '#dcc6a0', deep: '#a97c4f', soft: '#f6ecd9', pale: '#fffaf0', pop: '#dc4a2a', pop2: '#2f5196', leaf: '#4d7350', ink: '#2b211a' },
  { wall: '#a9bb98', floor: '#7f966f', tile: '#8ba27b', body: '#93a983', deep: '#4f6845', soft: '#dbe4cd', pale: '#f8f7ec', pop: '#ef6237', pop2: '#f3bcb4', leaf: '#3f6a42', ink: '#1f2a1b' },
  { wall: '#cf7d58', floor: '#a9573a', tile: '#b56243', body: '#bd6a48', deep: '#7a3420', soft: '#f0c5a6', pale: '#fdf1e4', pop: '#9fd0dc', pop2: '#f4cf6b', leaf: '#3d5f45', ink: '#34150d' },
  { wall: '#33598a', floor: '#223f68', tile: '#294975', body: '#426a9c', deep: '#1b3660', soft: '#9dbbd9', pale: '#eef3f7', pop: '#ff8a3c', pop2: '#f6c3c4', leaf: '#5fa184', ink: '#0d1828' },
  { wall: '#e4b13f', floor: '#c48823', tile: '#cf952f', body: '#d39d2d', deep: '#8a5912', soft: '#f8e2a4', pale: '#fff8e6', pop: '#2b50a8', pop2: '#e8593a', leaf: '#3f7150', ink: '#33220a' },
  { wall: '#e9aba3', floor: '#cd7f78', tile: '#d68c84', body: '#dd958d', deep: '#96423f', soft: '#fadbd5', pale: '#fff5f1', pop: '#c5341f', pop2: '#35694f', leaf: '#35694f', ink: '#3b1416' },
  { wall: '#416a52', floor: '#294a39', tile: '#315543', body: '#527f64', deep: '#1e4336', soft: '#aecbb0', pale: '#f2f4e8', pop: '#f59fa6', pop2: '#f0bf4c', leaf: '#7fb074', ink: '#0f1f18' },
  { wall: '#a8c8de', floor: '#769dbb', tile: '#84aac6', body: '#8fb5cf', deep: '#3d6685', soft: '#e0edf5', pale: '#fbfdfe', pop: '#ea5530', pop2: '#f4c645', leaf: '#3f7d62', ink: '#14283a' },
];
