import { useState } from 'react';
import { ArrowRight, Check, Copy, Share, Trash2 } from 'lucide-react';
import { HABITS } from '../engine/habits';
import { could, Fact, facts, match, Match, plan, Row, verdict } from '../engine/match';
import { isDone, Profile } from '../engine/profile';
import { isSample, samples } from '../engine/samples';
import { Lang, T, useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { dateText, factText, listText } from '../i18n/format';
import { pinOf, project } from '../room/frame';
import { useCover } from '../room/snap';
import { go } from '../route';
import { agree, claim, Deal, DEALS, removePerson, setNext, useStore } from '../store';
import { ByHand, IconBtn, Nav, Peek, Room, Tags, useShare } from './bits';
import { resumeStep } from './Home';
import { useWarm } from './LiveRoom';

/** 房间里最多标几处 */
const PINS = 5;

export function With({ id }: { id: string }) {
  const { t, lang } = useI18n();
  const { me, people } = useStore();
  const them = [...people, ...samples(lang)].find((p) => p.id === id);

  if (!them)
    return (
      <main className="page">
        <Nav />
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
  // 先画完对方的，再备自己的
  useWarm(me, !!useCover(them));
  return (
    <main className="page">
      <Nav />
      <div className="visit">
        <div>
          <div className="floor floor-one">
            <Room look={them}>
              <Tags look={them} />
            </Room>
          </div>
          <p className="note tap">{t('with.tap')}</p>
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
          <dl className="lines">
            {list.map(({ key }) => (
              <div key={key}>
                <dt>{t(`f.${key}` as Key)}</dt>
                <dd>{factText(t, lang, them, key)}</dd>
              </div>
            ))}
          </dl>
          {/* 先看了对方的答案，自己就容易跟着选，所以收着 */}
          <details className="hush">
            <summary>{t('with.answers', { name: them.name })}</summary>
            <p className="note">{t('with.sway')}</p>
            <dl className="lines">
              {HABITS.map((h, i) => (
                <div key={h}>
                  <dt>{t(`h.${h}`)}</dt>
                  <dd>{t(`q.${h}.${them.answers[i]}` as Key)}</dd>
                </div>
              ))}
            </dl>
          </details>
          <Contact them={them} />
        </div>
      </div>
    </main>
  );
}

function Compare({ me, them }: { me: Profile; them: Profile }) {
  const { t, lang } = useI18n();
  const deal = useStore().deals[them.id] ?? {};
  const m = match(me, them);
  const share = useShare(me);
  const talk = m.rows.filter((r) => r.talk);
  const fine = m.rows.filter((r) => !r.talk);
  const list = facts(me, them);
  const off = list.filter((f) => f.state === 'off').map((f) => t(`f.${f.key}` as Key));
  const best = could(me, them, m);
  const pinned = talk.slice(0, PINS).map((r) => r.habit);

  return (
    <main className="page">
      <Nav />
      <div className="floor">
        <Room look={me}>
          <Pins rows={talk} side="me" deal={deal} />
          <Tags look={me} pinned={pinned} />
        </Room>
        <Room look={them}>
          <Pins rows={talk} side="them" deal={deal} />
          <Tags look={them} pinned={pinned} />
        </Room>
        <Score n={m.score} clash={hits(m)} />
      </div>
      <div className="doors" aria-hidden="true">
        <span>{t('with.you')}</span>
        <span>{them.name}</span>
      </div>
      <p className="note tap">{t('with.tap')}</p>

      <header className="verdict">
        <h1 className="title" tabIndex={-1}>
          {t(`with.${verdict(m)}`)}
        </h1>
        <p className="lead">{t('with.sides', { name: them.name, a: m.mine, b: m.theirs })}</p>
        {m.clashes.some((r) => !deal[r.habit]) ? (
          <p className="next">{t('with.stuck')}</p>
        ) : (
          talk.length > 0 && !m.blocked && best > m.score && <p className="next">{t('with.could', { n: best })}</p>
        )}
        {off.length > 0 && <p className="offs">{t('with.offs', { list: listText(lang, off) })}</p>}
      </header>

      <div className="columns">
        <div>
          {talk.length > 0 && (
            <section className="s-talk">
              <h2 className="sub">{t('with.talk')}</h2>
              <ol className="talk">
                {talk.map((r, i) => (
                  <Talk key={r.habit} row={r} n={i + 1} me={me} them={them} picked={deal[r.habit] ?? []} />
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
        <div className="along">
          {talk.length > 0 && <Rules me={me} them={them} talk={talk} deal={deal} />}
          {list.length > 0 && (
            <section>
              <h2 className="sub">{t('with.facts')}</h2>
              <PlanLine all={[me, them]} />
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
export const Score = ({ n, clash }: { n: number; clash: boolean }) => (
  <p className="score" data-clash={clash} data-full={n === 100}>
    <b>{n}</b>%
  </p>
);
export const hits = (m: Match) => m.clashes.length > 0 || m.blocked;

/** 要谈的事标在两间房里那样东西上，号码和下面的单子对得上；谈好了就变黑 */
const Pins = ({ rows, side, deal }: { rows: Row[]; side: 'me' | 'them'; deal: Deal }) => (
  <>
    {rows.slice(0, PINS).map((r, i) => {
      const { left, top } = project(pinOf(r.habit, r[side]));
      return (
        <i className="pin" key={r.habit} aria-hidden="true" data-done={!!deal[r.habit]} style={{ left: `${left}%`, top: `${top}%` }}>
          {i + 1}
        </i>
      );
    })}
  </>
);

/** 一件要谈的事：两边那样东西放大了摆在一起，下面挑几条做得到的 */
function Talk({ row, n, me, them, picked }: { row: Row; n: number; me: Profile; them: Profile; picked: number[] }) {
  const { t } = useI18n();
  const { habit, clash, cost, why } = row;
  const name = them.name;
  return (
    <li>
      <i className="pin" aria-hidden="true" data-done={picked.length > 0}>
        {n}
      </i>
      <div>
        <h3>
          {t(`h.${habit}`)}
          {clash.length > 0 ? (
            <small className="tag tag-red">{t(clash.length === 2 ? 'with.clash.both' : `with.clash.${clash[0]}`, { name })}</small>
          ) : (
            <small className="note">{t('with.cost', { n: cost })}</small>
          )}
        </h3>
        <div className="peeks">
          {([['with.you', me, row.me], ['', them, row.them]] as const).map(([you, p, answer], i) => (
            <p key={i}>
              <Peek look={p} habit={habit} answer={answer} />
              <span>
                {you ? t(you) : name} <b>{t(`q.${habit}.${answer}` as Key)}</b>
              </span>
            </p>
          ))}
        </div>
        {why.map((w) => (
          <p className="note" key={w}>
            {t(`with.${w}`)}
          </p>
        ))}
        <div className="deals" role="group" aria-label={`${t(`h.${habit}`)}: ${t('with.pick')}`}>
          {Array.from({ length: DEALS }, (_, k) => (
            <button key={k} aria-pressed={picked.includes(k)} onClick={() => agree(them.id, habit, k)}>
              {picked.includes(k) && <Check />}
              {t(`deal.${habit}.${k}` as Key)}
            </button>
          ))}
        </div>
      </div>
    </li>
  );
}

/** 挑好的几条凑成一张约定，能整张发给对方 */
function Rules({ me, them, talk, deal }: { me: Profile; them: Profile; talk: Row[]; deal: Deal }) {
  const { t, lang } = useI18n();
  const [copied, setCopied] = useState('');
  const done = talk.filter((r) => deal[r.habit]);
  const rows = done.map((r) => ({ habit: r.habit, what: t(`h.${r.habit}`), list: deal[r.habit]!.map((k) => t(`deal.${r.habit}.${k}` as Key)) }));
  const colon = lang === 'zh' ? '：' : ': ';
  const text = [
    t('with.deal.title', { a: me.name, b: them.name }),
    ...rows.map((r) => r.what + colon + r.list.join(lang === 'zh' ? '；' : '; ')),
    planText(t, lang, [me, them]),
  ]
    .filter(Boolean)
    .join('\n');
  const sheet = typeof navigator !== 'undefined' && 'share' in navigator && matchMedia('(pointer: coarse)').matches;

  const send = async () => {
    try {
      if (sheet) return await navigator.share({ text });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    // 复制不了也不要紧，字就在上面，能自己选中
    await navigator.clipboard?.writeText(text).then(() => setCopied(text), () => undefined);
  };

  return (
    <section className="s-rules">
      <h2 className="sub">
        {t('with.deal')}
        <small className="note">{t('with.deal.count', { n: done.length, all: talk.length })}</small>
      </h2>
      {rows.length === 0 ? (
        <p className="note">{t('with.deal.none')}</p>
      ) : (
        <>
          <p className="plan" role="status">
            {t('with.now', { n: match(me, them, (h) => done.some((r) => r.habit === h)).score })}
          </p>
          <dl className="rules">
            {rows.map((r) => (
              <div key={r.habit}>
                <dt>{r.what}</dt>
                {r.list.map((line) => (
                  <dd key={line}>{line}</dd>
                ))}
              </div>
            ))}
          </dl>
          <button className="pill" onClick={send}>
            {copied === text ? <Check /> : sheet ? <Share /> : <Copy />}
            <span aria-live="polite">{t(copied === text ? 'room.copied' : sheet ? 'with.deal.send' : 'with.deal.copy')}</span>
          </button>
        </>
      )}
    </section>
  );
}

/** 「一起找的话」：房租按出得最少的算，日子按最晚能搬的算 */
function planText(t: T, lang: Lang, all: Profile[]) {
  const { budget, movein } = plan(all);
  const n = budget ? factText(t, lang, budget, 'budget') : '';
  const d = movein === null ? '' : t('v.movein', { d: dateText(lang, movein) });
  return n && d ? t('with.plan', { n, d }) : n ? t('with.plan.budget', { n }) : d ? t('with.plan.movein', { d }) : '';
}
export function PlanLine({ all }: { all: Profile[] }) {
  const { t, lang } = useI18n();
  const text = planText(t, lang, all);
  return text ? <p className="plan">{text}</p> : null;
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
