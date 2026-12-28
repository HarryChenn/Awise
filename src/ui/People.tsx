import { match } from '../engine/match';
import { isDone, Profile } from '../engine/profile';
import { samples } from '../engine/samples';
import { useI18n } from '../i18n';
import { factText } from '../i18n/format';
import { useStore } from '../store';
import { Nav, Room } from './bits';
import { PasteLink } from './Home';

/** 别人的房间，像唱片封面那样排开；自己布置好了就按合得来的程度排 */
export function People() {
  const { t, lang } = useI18n();
  const { people } = useStore();
  const Samples = people.length ? 'h2' : 'h1';
  return (
    <main className="page">
      <Nav at="people" name />
      <PasteLink big />
      {people.length > 0 && (
        <section>
          <h1 className="count-title" tabIndex={-1}>
            {t(people.length === 1 ? 'people.count.1' : 'people.count', { n: people.length })}
          </h1>
          <Grid list={people} />
        </section>
      )}
      <section>
        <Samples className="count-title" tabIndex={-1}>
          {t('people.samples')}
          <small>{t('people.made')}</small>
        </Samples>
        <Grid list={samples(lang)} />
      </section>
    </main>
  );
}

function Grid({ list }: { list: Profile[] }) {
  const { t, lang } = useI18n();
  const { me } = useStore();
  const rows = list.map((p) => ({ p, score: isDone(me) ? match(me, p).score : null }));
  if (isDone(me)) rows.sort((a, b) => b.score! - a.score!);
  return (
    <ul className="crates">
      {rows.map(({ p, score }) => (
        <li key={p.id}>
          <a href={`#/with/${p.id}`}>
            <Room look={p} />
            <span className="line">
              <strong>{p.name}</strong>
              {score !== null && <b>{score}%</b>}
            </span>
            <span className="note">{[factText(t, lang, p, 'area'), factText(t, lang, p, 'budget')].filter(Boolean).join(' · ')}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
