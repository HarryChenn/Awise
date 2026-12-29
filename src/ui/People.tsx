import { useState } from 'react';
import { houses } from '../engine/house';
import { match, Match } from '../engine/match';
import { isDone, Profile } from '../engine/profile';
import { samples } from '../engine/samples';
import { traits } from '../engine/traits';
import { Lang, T, useI18n } from '../i18n';
import { DOT, factText, listText } from '../i18n/format';
import { useStore } from '../store';
import { Nav, Room, Seg } from './bits';
import { PasteLink } from './Home';
import { hits } from './With';

/** 别人的房间，像唱片封面那样排开；自己布置好了就按合得来的程度排 */
export function People() {
  const { t, lang } = useI18n();
  const { me, people } = useStore();
  const Samples = people.length ? 'h2' : 'h1';
  const made = samples(lang);
  // 只想找一个室友的人用不上「几个人一起住」
  const many = isDone(me) && me.mates !== 1;
  return (
    <main className="page">
      <Nav at="people" />
      <PasteLink big />
      {people.length > 0 && (
        <section>
          <h1 className="count-title" tabIndex={-1}>
            {t(people.length === 1 ? 'people.count.1' : 'people.count', { n: people.length })}
          </h1>
          <Grid list={people} />
        </section>
      )}
      {many && people.length > 1 && <Together me={me} pool={people} />}
      <section>
        <Samples className="count-title" tabIndex={-1}>
          {t('people.samples')}
          <small>{t('people.made')}</small>
        </Samples>
        <Grid list={made} />
      </section>
      {many && people.length < 2 && <Together me={me} pool={made} />}
    </main>
  );
}

/** 一句话说清这个分数是怎么来的 */
function reason(t: T, lang: Lang, m: Match) {
  const names = (rows: Match['rows']) => listText(lang, rows.slice(0, 3).map((r) => t(`h.${r.habit}`)));
  if (m.clashes.length) return t('people.clash', { list: names(m.clashes) });
  if (m.blocked) return t('people.clash', { list: t('f.same') });
  const talk = m.rows.filter((r) => r.talk);
  return talk.length ? t('people.talk', { list: names(talk) }) : t('people.fine');
}

function Grid({ list }: { list: Profile[] }) {
  const { t, lang } = useI18n();
  const { me } = useStore();
  const rows = list.map((p) => ({ p, m: isDone(me) ? match(me, p) : null }));
  if (isDone(me)) rows.sort((a, b) => b.m!.score - a.m!.score);
  return (
    <ul className="crates">
      {rows.map(({ p, m }) => (
        <li key={p.id}>
          <a href={`#/with/${p.id}`}>
            <Room look={p} />
            <span className="line">
              <strong>{p.name}</strong>
              {m && <b>{m.score}%</b>}
            </span>
            <span className="traits">{traits(p).map((k) => t(`s.${k}`)).join(DOT) || t('s.none')}</span>
            {m && <span className={hits(m) ? 'why hit' : 'why'}>{reason(t, lang, m)}</span>}
            <span className="note">{[factText(t, lang, p, 'area'), factText(t, lang, p, 'budget')].filter(Boolean).join(DOT)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** 想找两个以上室友：挑出最合得来的几组 */
function Together({ me, pool }: { me: Profile; pool: Profile[] }) {
  const { t } = useI18n();
  const most = Math.min(5, pool.length + 1);
  const [size, setSize] = useState(Math.min(most, (me.mates ?? 2) + 1));
  return (
    <section>
      <h2 className="count-title">
        {t('house.title')}
        <small>{t('house.note')}</small>
      </h2>
      {most > 3 && (
        <div className="sizes">
          <Seg label={t('house.size')} value={size} options={Array.from({ length: most - 2 }, (_, i) => [i + 3, i + 3])} onChange={setSize} />
        </div>
      )}
      <ul className="crates">
        {houses(me, pool, size).map(({ all, score, pairs }) => (
          <li key={all.map((p) => p.id).join()}>
            <a href={`#/house/${all.slice(1).map((p) => p.id).join('+')}`}>
              <span className="strip" data-n={all.length}>
                {all.map((p) => (
                  <Room key={p.id} look={p} />
                ))}
              </span>
              <span className="line">
                <strong>{[t('with.you'), ...all.slice(1).map((p) => p.name)].join(' + ')}</strong>
                <b>{score}%</b>
              </span>
              <span className={hits(pairs[0].m) ? 'why hit' : 'why'}>
                {t('house.hard', { a: called(t, me, pairs[0].a), b: called(t, me, pairs[0].b), n: pairs[0].m.score })}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const called = (t: T, me: Profile, p: Profile) => (p.id === me.id ? t('with.you') : p.name);
