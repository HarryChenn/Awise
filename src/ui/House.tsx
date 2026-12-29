import { Habit, HABITS } from '../engine/habits';
import { house } from '../engine/house';
import { GOOD } from '../engine/match';
import { isDone } from '../engine/profile';
import { samples } from '../engine/samples';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { listText } from '../i18n/format';
import { useStore } from '../store';
import { Nav, Room, Tags } from './bits';
import { Home } from './Home';
import { called } from './People';
import { hits, PlanLine, Score } from './With';

/** 三到五个人住一屋：每两个人都比一遍，再把要谈的事合在一起 */
export function House({ ids }: { ids: string[] }) {
  const { t, lang } = useI18n();
  const { me, people } = useStore();
  if (!isDone(me)) return <Home />;

  const known = [...people, ...samples(lang)];
  const others = [...new Set(ids)].flatMap((id) => known.find((p) => p.id === id) ?? []).slice(0, 4);
  if (others.length < 2 || others.length < new Set(ids).size)
    return (
      <main className="page">
        <Nav at="people" />
        <p className="lead">{t('people.gone')}</p>
      </main>
    );

  const { all, score, pairs } = house([me, ...others]);
  const hard = pairs[0];
  const clash = pairs.some((p) => hits(p.m));

  // 哪件事让几对人不舒服，按一共扣了多少分排
  const pain = new Map<Habit, { cost: number; hit: boolean }>();
  for (const { m } of pairs)
    for (const r of m.rows)
      if (r.talk) {
        const old = pain.get(r.habit);
        pain.set(r.habit, { cost: (old?.cost ?? 0) + r.cost, hit: old?.hit || r.clash.length > 0 });
      }
  const talk = [...pain].sort(([, a], [, b]) => Number(b.hit) - Number(a.hit) || b.cost - a.cost);

  return (
    <main className="page">
      <Nav at="people" />
      <div className="floor floor-many" data-n={all.length}>
        {all.map((p) => (
          <Room key={p.id} look={p}>
            <Tags look={p} />
            <span className="who">{called(t, me, p)}</span>
          </Room>
        ))}
        <Score n={score} clash={clash} />
      </div>

      <p className="note tap">{t('with.tap')}</p>
      <header className="verdict">
        <h1 className="title" tabIndex={-1}>
          {t(clash ? 'house.clash' : score >= GOOD || !talk.length ? 'house.great' : score >= 65 ? 'house.good' : 'house.far')}
        </h1>
        <p className="lead">{t('house.hard', { a: called(t, me, hard.a), b: called(t, me, hard.b), n: hard.m.score })}</p>
        <PlanLine all={all} />
      </header>

      <div className="columns">
        {talk.length > 0 && (
          <div>

            <section>
              <h2 className="sub">{t('house.talk')}</h2>
              <ol className="talk">
                {talk.map(([h, { hit }], i) => (
                  <li key={h}>
                    <i className="pin" aria-hidden="true">
                      {i + 1}
                    </i>
                    <div>
                      <h3>
                        {t(`h.${h}`)}
                        {hit && <small className="tag tag-red">{t('weight.2')}</small>}
                      </h3>
                      <p className="sides">
                        {all.map((p) => (
                          <span key={p.id}>
                            {called(t, me, p)} <b>{t(`q.${h}.${p.answers[HABITS.indexOf(h)]}` as Key)}</b>
                          </span>
                        ))}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
        <div>
          <section>
            <h2 className="sub">{t('house.pairs')}</h2>
            <ul className="duos">
              {pairs.map(({ a, b, m }) => {
                const other = a.id === me.id ? b : b.id === me.id ? a : null;
                const rows = m.clashes.length ? m.clashes : m.rows.filter((r) => r.talk);
                const body = (
                  <>
                    <span className="line">
                      <strong>{t('house.pair', { a: called(t, me, a), b: called(t, me, b) })}</strong>
                      <b>{m.score}%</b>
                    </span>
                    <span className={hits(m) ? 'why hit' : 'why'}>
                      {m.clashes.length || m.blocked
                        ? t('people.clash', { list: m.clashes.length ? listText(lang, rows.map((r) => t(`h.${r.habit}`))) : t('f.same') })
                        : rows.length
                          ? t('people.talk', { list: listText(lang, rows.map((r) => t(`h.${r.habit}`))) })
                          : t('people.fine')}
                    </span>
                  </>
                );
                return <li key={a.id + b.id}>{other ? <a href={`#/with/${other.id}`}>{body}</a> : body}</li>;
              })}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
