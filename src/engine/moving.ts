import { Deal, isEmpty, Offer, readOffer, writeOffer } from './deal';
import { decode, encode } from './link';
import type { Profile } from './profile';
import { isSample } from './samples';

/** 这台设备上存着的全部东西 */
export interface Load {
  me: Profile;
  people: Profile[];
  /** 我给每个人挑的约定，每个人寄来的约定 */
  deals: Record<string, Deal>;
  offers: Record<string, Offer>;
}

/**
 * 搬家链接里那串字：换设备、清浏览器之前存一条，打开就全回来。
 *
 *   1.收下几间房 ~ 自己的房间 ~ 约定.别人的房间 ~ 约定.别人的房间 …
 *
 * 房间就是平时链接里的写法（link.ts）。约定是二十四位数：我挑的十二位，对方寄来的十二位。
 * 开头写着一共几间，聊天软件把长链接截断了就看得出来。
 */
const NONE = '0'.repeat(12);
const marks = (deal: Deal = {}) => writeOffer({ to: '', deal });

export function pack({ me, people, deals, offers }: Load): string {
  const list = people.filter((p) => !isSample(p.id) && p.id !== me.id);
  const rows = list.map((p) => {
    const offer = offers[p.id];
    return `${marks(deals[p.id])}${offer?.to === me.id ? marks(offer.deal) : NONE}.${encode(p)}`;
  });
  return [`1.${list.length}`, encode(me), ...rows].join('~');
}

/** missing 是链接里少了几间。自己那间都认不出来，就整条不认 */
export function unpack(code: string): { load: Load; missing: number } | null {
  const [head, mine = '', ...rows] = code.split('~');
  const count = /^1\.(\d{1,3})$/.exec(head)?.[1];
  const me = decode(mine);
  if (!count || !me) return null;

  const load: Load = { me, people: [], deals: {}, offers: {} };
  for (const row of rows) {
    const [, my, their, room] = /^([0-7]{12})([0-7]{12})\.(.+)$/.exec(row) ?? [];
    const p = room ? decode(room) : null;
    if (!p || p.id === me.id || isSample(p.id) || load.people.some((x) => x.id === p.id)) continue;
    load.people.push(p);
    const [deal, offer] = [readOffer(p.id, my).deal, readOffer(me.id, their)];
    if (!isEmpty(deal)) load.deals[p.id] = deal;
    if (!isEmpty(offer.deal)) load.offers[p.id] = offer;
  }
  return { load, missing: Math.max(0, Number(count) - load.people.length) };
}

export const movingLink = (load: Load, base: string) => `${base.split('#')[0]}#m=${pack(load)}`;
/** 粘贴进来的一段话里有没有搬家链接。它里面也有房间，要比找房间先看 */
export const findMoving = (text: string): string | null => /#m=(1\.\d{1,3}~[\w.~-]+)/.exec(text)?.[1] ?? null;
