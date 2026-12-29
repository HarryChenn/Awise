import { HABITS } from '../engine/habits';
import { isDone, type Profile } from '../engine/profile';
import { samples } from '../engine/samples';
import { type Lang, type T, translate } from '../i18n';
import type { Key } from '../i18n/dict';
import { listText } from '../i18n/format';
import { PICK, type Route } from '../route';

/** 浏览器标签页和历史记录里写的字：先写这一页是谁的、在看什么，标签窄了也认得出 */
export function titleOf(lang: Lang, route: Route, me: Profile, people: Profile[]): string {
  const t: T = (key, params) => translate(lang, key, params);
  const page = nameOf(t, lang, route, me, people);
  return page ? `${page} · Awise` : `Awise ${t('home.sub')}`.trim();
}

function nameOf(t: T, lang: Lang, route: Route, me: Profile, people: Profile[]): string {
  const find = (id: string) => [...people, ...samples(lang)].find((p) => p.id === id)?.name;
  const done = isDone(me);
  switch (route.at) {
    case 'set':
      return t('home.start');
    case 'edit': {
      const habit = HABITS[route.step - 1];
      if (habit) return t('room.redo', { what: t(`h.${habit}`) });
      const what: Key = route.step === 0 ? 'set.name' : route.step === PICK ? 'weight.lines' : 'with.facts';
      return t('room.edit', { what: t(what) });
    }
    case 'move':
      return t('move.title');
    case 'room':
      return done ? t('home.mine') : '';
    case 'people':
      return t('nav.people');
    case 'with': {
      const them = find(route.id);
      if (!them) return t('nav.people');
      return done ? t('house.pair', { a: t('with.you'), b: them }) : t('room.title', { name: them });
    }
    case 'house': {
      const names = [...new Set(route.ids)].flatMap((id) => find(id) ?? []);
      return done ? (names.length > 1 ? listText(lang, [t('with.you'), ...names]) : t('nav.people')) : '';
    }
    default:
      return '';
  }
}
