import { useState } from 'react';
import { ArrowRight, Check, Copy, Share, Trash2 } from 'lucide-react';
import { HABITS } from '../engine/habits';
import { Fact, facts, match, Match, Row, verdict } from '../engine/match';
import { isDone, Profile } from '../engine/profile';
import { isSample, samples } from '../engine/samples';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { factText } from '../i18n/format';
import { PLACE, project } from '../room/frame';
import { go } from '../route';
import { claim, removePerson, setNext, useStore } from '../store';
import { ByHand, IconBtn, Nav, Room, useShare } from './bits';
import { resumeStep } from './Home';

/** 房间里最多标几处 */
const PINS = 5;

export function With({ id }: { id: string }) {
  const { t, lang } = useI18n();
  const { me, people } = useStore();
  const them = [...people, ...samples(lang)].find((p) => p.id === id);

  if (!them)
    return (
      <main className="page">
        <Nav name />
        <p className="lead">{t('people.gone')}</p>
      </main>
    );
  return isDone(me) ? <Compare me={me} them={them} /> : <Visit them={them} />;
}

/** 自己还没布置：先看看对方的房间 */
function Visit({ them }: { them: Profile }) {
  const { t, lang } = useI18n();
  const { me } = useStore();
  const list = facts(me, them);
  return (
    <main className="page">
      <Nav name />
      <div className="visit">
        <div className="floor floor-one">
          <Room look={them} />
        </div>
        <div>
          <h1 className="ask-title" tabIndex={-1}>
            {t('room.title', { name: them.name })}
          </h1>
          <p className="lead">{t('with.first')}</p>
          <button
            className="start"
            onClick={() => {
              setNext(them.id);
              go(`set/${resumeStep(me.name, me.answers)}`);
            }}
          >
            <span className="go">
              <ArrowRight />
            </span>
            {t(me.name ? 'home.resume' : 'home.start')}
          </button>
          {!isSample(them.id) && (
            <button
              className="text claim"
              onClick={() => {
                claim(them);
                go('room');
              }}
            >
              {t('with.claim')}
            </button>
          )}
          <h2 className="sub">{t('with.answers', { name: them.name })}</h2>
          <dl className="lines">
            {HABITS.map((h, i) => (
              <div key={h}>
                <dt>{t(`h.${h}`)}</dt>
                <dd>{t(`q.${h}.${them.answers[i]}` as Key)}</dd>
              </div>
            ))}
            {list.map(({ key }) => (
              <div key={key}>
                <dt>{t(`f.${key}` as Key)}</dt>
                <dd>{factText(t, lang, them, key)}</dd>
              </div>
            ))}
          </dl>
          <Contact them={them} />
        </div>
      </div>
    </main>
  );
}

function Compare({ me, them }: { me: Profile; them: Profile }) {
  const { t, lang } = useI18n();
  const m = match(me, them);
  const share = useShare(me);
  const talk = m.rows.filter((r) => r.talk);
  const fine = m.rows.filter((r) => !r.talk);
  const list = facts(me, them);
  const off = list.filter((f) => f.state === 'off').map((f) => t(`f.${f.key}` as Key));

  return (
    <main className="page">
      <Nav name />
      <div className="floor">
        <Room look={me}>
          <Pins rows={talk} />
        </Room>
        <Room look={them}>
          <Pins rows={talk} />
        </Room>
        <Score m={m} />
      </div>
      <div className="doors" aria-hidden="true">
        <span>{t('with.you')}</span>
        <span>{them.name}</span>
      </div>

      <header className="verdict">
        <h1 className="title" tabIndex={-1}>
          {t(`with.${verdict(m)}`)}
        </h1>
        <p className="lead">{t('with.sides', { name: them.name, a: m.mine, b: m.theirs })}</p>
        {off.length > 0 && <p className="offs">{t('with.offs', { list: off.join(lang === 'zh' ? '、' : ', ') })}</p>}
      </header>

      <div className="columns">
        <div>
          {talk.length > 0 && (
            <section>
              <h2 className="sub">{t('with.talk')}</h2>
              <ol className="talk">
                {talk.map((r, i) => (
                  <Talk key={r.habit} row={r} n={i + 1} name={them.name} />
                ))}
              </ol>
            </section>
          )}
          <section>
            <h2 className="sub">{t('with.fine')}</h2>
            <Sides
              name={them.name}
              rows={fine.map((r) => ({ key: r.habit, what: t(`h.${r.habit}`), me: t(`q.${r.habit}.${r.me}` as Key), them: t(`q.${r.habit}.${r.them}` as Key) }))}
            />
          </section>
        </div>
        <div>
          {list.length > 0 && (
            <section>
              <h2 className="sub">{t('with.facts')}</h2>
              <Sides
                name={them.name}
                rows={list.map(({ key, state }) => ({
                  key,
                  what: t(`f.${key}` as Key),
                  me: factText(t, lang, me, key) || t('with.unset'),
                  them: factText(t, lang, them, key) || t('with.unset'),
                  state,
                }))}
              />
            </section>
          )}
          <Contact them={them} />
          {!isSample(them.id) && (
            <div className="row acts">
              <button className="pill" onClick={share.send}>
                {share.copied ? <Check /> : share.sheet ? <Share /> : <Copy />}
                <span aria-live="polite">{t(share.copied ? 'room.copied' : 'with.reply')}</span>
              </button>
              <button
                className="text"
                onClick={() => {
                  removePerson(them.id);
                  go('people');
                }}
              >
                <Trash2 />
                {t('with.remove')}
              </button>
            </div>
          )}
          {share.failed && <ByHand me={me} />}
          {isSample(them.id) && <p className="note under">{t('people.made')}</p>}
        </div>
      </div>
    </main>
  );
}

/** 两间房中间那面墙上的圆牌 */
const Score = ({ m }: { m: Match }) => (
  <p className="score" data-clash={m.clashes.length > 0} data-full={m.score === 100}>
    <b>{m.score}</b>%
  </p>
);

/** 要谈的事标在两间房的同一处，号码和下面的单子对得上 */
const Pins = ({ rows }: { rows: Row[] }) => (
  <>
    {rows.slice(0, PINS).map((r, i) => {
      const { left, top } = project(PLACE[r.habit]);
      return (
        <i className="pin" key={r.habit} aria-hidden="true" style={{ left: `${left}%`, top: `${top}%` }}>
          {i + 1}
        </i>
      );
    })}
  </>
);

function Talk({ row, n, name }: { row: Row; n: number; name: string }) {
  const { t } = useI18n();
  const { habit, clash } = row;
  return (
    <li>
      <i className="pin" aria-hidden="true">
        {n}
      </i>
      <div>
        <h3>
          {t(`h.${habit}`)}
          {clash.length > 0 && <small className="tag tag-red">{t(clash.length === 2 ? 'with.clash.both' : `with.clash.${clash[0]}`, { name })}</small>}
        </h3>
        <p className="sides">
          <span>
            {t('with.you')} <b>{t(`q.${habit}.${row.me}` as Key)}</b>
          </span>
          <span>
            {name} <b>{t(`q.${habit}.${row.them}` as Key)}</b>
          </span>
        </p>
        <p className="note">{t(`tip.${habit}`)}</p>
      </div>
    </li>
  );
}

interface SideRow {
  key: string;
  what: string;
  me: string;
  them: string;
  state?: Fact['state'];
}
function Sides({ rows, name }: { rows: SideRow[]; name: string }) {
  const { t } = useI18n();
  return (
    <table className="compare">
      <thead>
        <tr>
          <td />
          <th scope="col">{t('with.you')}</th>
          <th scope="col">{name}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">
              {r.what}{' '}
              {r.state === 'ok' && <Check aria-label={t('with.ok')} />}
              {r.state === 'off' && <em>{t('with.off')}</em>}
            </th>
            <td>{r.me}</td>
            <td>{r.them}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Contact({ them }: { them: Profile }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  if (!them.contact) return null;
  return (
    <section>
      <h2 className="sub">{t('with.contact', { name: them.name })}</h2>
      <p className="contact">
        <b>{them.contact}</b>
        <IconBtn
          label={t(copied ? 'room.copied' : 'with.copy')}
          onClick={() => navigator.clipboard?.writeText(them.contact).then(() => setCopied(true), () => undefined)}
        >
          {copied ? <Check /> : <Copy />}
        </IconBtn>
      </p>
    </section>
  );
}
