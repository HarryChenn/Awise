import type { FactKey } from '../engine/match';
import { CURRENCIES, daysToDate, Profile } from '../engine/profile';
import type { Lang, T } from './index';
import type { Key } from './dict';

/** 一件实际的事写成人话；没填返回空串 */
export function factText(t: T, lang: Lang, p: Profile, key: FactKey): string {
  switch (key) {
    case 'budget':
      return p.budget === null ? '' : t('v.budget', { n: CURRENCIES[p.currency] + p.budget.toLocaleString('en-US') });
    case 'movein':
      return p.movein === null ? '' : t('v.movein', { d: dateText(lang, p.movein) });
    case 'mates':
      return p.mates === null ? '' : t(p.mates === 1 ? 'v.mates.1' : p.mates === 4 ? 'v.mates.4' : 'v.mates', { n: p.mates });
    case 'room':
      return p.room ? t(`bed.${p.room}` as Key) : '';
    case 'area':
      return p.area;
    case 'gender':
      return [p.gender ? t(`gender.${p.gender}` as Key) : '', p.sameGender ? t('f.same') : ''].filter(Boolean).join(lang === 'zh' ? '，' : ', ');
    case 'year':
      return p.year ? t(`year.${p.year}` as Key) : '';
  }
}

/** 隔开几样东西的点，断行时留在上一行末尾 */
export const DOT = '\u00a0· ';
/** 几样东西连着说 */
export const listText = (lang: Lang, words: string[]) => words.join(lang === 'zh' ? '、' : ', ');

export function dateText(lang: Lang, days: number) {
  return new Date(`${daysToDate(days)}T00:00:00Z`).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
  });
}
