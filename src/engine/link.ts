import { Offer, readOffer, writeOffer } from './deal';
import { HABITS, optionCount } from './habits';
import { CURRENCIES, NAME_MAX, PAINT_COUNT, Profile, TEXT_MAX } from './profile';

/**
 * 房间 ↔ 链接里那串字。整间房都写在 # 后面，浏览器不会把它发给服务器。
 *
 *   2 xxxxx aaaaaaaaaaaa pcmgsyr . 预算 . 搬入日 . 名字/地点/联系方式
 *   │   │        │         └ 墙漆、货币、室友数、性别、只和同性、年级、住几间
 *   │   │        └ 十二题，每题一位三十六进制：答案 × 3 + 在意程度
 *   │   └ id
 *   └ 格式版本。第 1 版没有最后那位「住几间」，已经发出去的链接照样认
 *
 * 发给某一个人时，后面还可以接一段 .约定（deal.ts）。它不算房间的一部分：
 * 没有它的旧链接照样认，没更新的旧页面读到它也只是跳过。
 */
const SHAPE = /([12])([0-9a-z]{5})([0-9a-e]{12})([0-9]{6,7})\.([0-9a-z]{0,5})\.([0-9a-z]{0,4})\.([\w-]*)(?:\.([0-9a-z]{5})([0-7]{12}))?/;

const toB64 = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const fromB64 = (s: string) =>
  new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  );

/** 去掉控制字符和首尾空白，按字数截断（不把一个表情切成两半） */
export const tidy = (s: string, max: number) =>
  [...s.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').trim()].slice(0, max).join('');

const num = (n: number | null) => (n === null ? '' : n.toString(36));

export function encode(p: Profile): string {
  const habits = p.answers.map((a, i) => (a * 3 + p.weights[i]).toString(36)).join('');
  const bits = [p.paint, p.currency, p.mates ?? 0, p.gender, p.sameGender ? 1 : 0, p.year, p.room].join('');
  const text = [tidy(p.name, NAME_MAX), tidy(p.area, TEXT_MAX), tidy(p.contact, TEXT_MAX)];
  return `2${p.id}${habits}${bits}.${num(p.budget)}.${num(p.movein)}.${toB64(text.join('\n'))}`;
}

/** 链接是别人给的，每一位都要查；有一处不对就当没有 */
export function decode(code: string): Profile | null {
  const m = SHAPE.exec(code);
  if (!m || m[0] !== code) return null;
  const [, version, id, habits, bits, budget, movein, text] = m;
  if (bits.length !== (version === '1' ? 6 : 7)) return null;

  const cells = [...habits].map((c) => parseInt(c, 36));
  const answers = cells.map((c) => Math.floor(c / 3));
  if (answers.some((a, i) => a >= optionCount(HABITS[i]))) return null;

  const [paint, currency, mates, gender, same, year, room = 0] = [...bits].map(Number);
  if (paint >= PAINT_COUNT || currency >= CURRENCIES.length) return null;
  if (mates > 4 || gender > 3 || same > 1 || year > 6 || room > 3) return null;

  let parts: string[];
  try {
    parts = fromB64(text).split('\n');
  } catch {
    return null;
  }
  const name = tidy(parts[0] ?? '', NAME_MAX);
  if (parts.length !== 3 || !name) return null;

  return {
    id,
    name,
    paint,
    answers,
    weights: cells.map((c) => c % 3),
    budget: budget ? parseInt(budget, 36) : null,
    currency,
    movein: movein ? parseInt(movein, 36) : null,
    mates: mates || null,
    room,
    gender,
    sameGender: same === 1,
    year,
    area: tidy(parts[1], TEXT_MAX),
    contact: tidy(parts[2], TEXT_MAX),
  };
}

/** 从粘贴的一整段话里把房间找出来：微信里转发常常带着别的字 */
export const findRoom = (text: string): Profile | null => findRooms(text)[0] ?? null;
/** 群里的聊天记录整段粘进来，里面有几间就收几间 */
export const findRooms = (text: string): Profile[] => findMail(text).map((m) => m.room);

/** 一条链接里的东西：一间房，可能还带着写给某个人的约定 */
export interface Mail {
  room: Profile;
  offer?: Offer;
}
export const findMail = (text: string): Mail[] =>
  [...text.matchAll(new RegExp(SHAPE, 'g'))].flatMap((m) => {
    const room = decode(m[0]);
    return room ? { room, offer: m[8] ? readOffer(m[8], m[9]) : undefined } : [];
  });

export const mailCode = ({ room, offer }: Mail) => encode(room) + (offer ? `.${writeOffer(offer)}` : '');
export const linkOf = (p: Profile, base: string, offer?: Offer) => `${base.split('#')[0]}#r=${mailCode({ room: p, offer })}`;
