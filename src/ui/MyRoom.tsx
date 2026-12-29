import { ArrowRight, Check, Copy, Share } from 'lucide-react';
import { HABITS, lineCount, weightOf } from '../engine/habits';
import type { FactKey } from '../engine/match';
import { movingLink } from '../engine/moving';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { factText } from '../i18n/format';
import { BOARD, project, spotOf } from '../room/frame';
import { LAST, PICK } from '../route';
import { useStore } from '../store';
import { ByHand, Dots, Front, useSend, useShare } from './bits';
import { LiveRoom } from './LiveRoom';

const FACTS: FactKey[] = ['budget', 'movein', 'mates', 'room', 'area', 'year', 'gender'];

export function MyRoom() {
  const { t, lang } = useI18n();
  const { me } = useStore();
  const share = useShare(me);
  const spots = [
    ...HABITS.map((h, i) => ({ step: i + 1, at: project(spotOf(h, me.answers[i])), what: t(`h.${h}`), answer: t(`q.${h}.${me.answers[i]}` as Key) })),
    { step: PICK, at: project(BOARD), what: t('weight.lines'), answer: t('weight.lines.n', { n: lineCount(me) }) },
  ];

  return (
    <Front
      at="room"
      live={
        <LiveRoom look={me}>
          {/* 点房间里的东西就改那一题；和右边的单子是同一套，读屏只读单子 */}
          <div className="spots" aria-hidden="true">
            {spots.map(({ step, at, what, answer }) => (
              <a key={step} href={`#/edit/${step}`} tabIndex={-1} data-side={at.left > 70 ? 'left' : 'right'} style={{ left: `${at.left}%`, top: `${at.top}%` }}>
                <span>
                  {what} <b>{answer}</b>
                </span>
              </a>
            ))}
          </div>
        </LiveRoom>
      }
    >
      <h1 className="ask-title" tabIndex={-1}>
        {t('room.title', { name: me.name })}
      </h1>
      <Dots words={FACTS.map((k) => factText(t, lang, me, k))} />

      <button className="start" onClick={share.send}>
        <span className="go">{share.copied ? <Check /> : share.sheet ? <Share /> : <Copy />}</span>
        <span aria-live="polite">{t(share.copied ? 'room.copied' : share.sheet ? 'room.share' : 'room.copy')}</span>
      </button>
      {share.failed && <ByHand url={share.url} />}
      <p className="note under">{t(share.stale ? 'room.stale' : 'room.note')}</p>
      <a className="text strong" href="#/people">
        {t('room.others')}
        <ArrowRight />
      </a>

      <ul className="lines">
        {HABITS.map((h, i) => (
          <li key={h}>
            <a href={`#/edit/${i + 1}`} aria-label={`${t('room.redo', { what: t(`h.${h}`) })}: ${t(`q.${h}.${me.answers[i]}` as Key)}`}>
              <span>{t(`h.${h}`)}</span>
              <b>{t(`q.${h}.${me.answers[i]}` as Key)}</b>
              {weightOf(me, i) !== 1 && <small className={weightOf(me, i) === 2 ? 'tag tag-ink' : 'tag'}>{t(`weight.${weightOf(me, i)}` as Key)}</small>}
            </a>
          </li>
        ))}
      </ul>
      <div className="row rest">
        <a className="text" href={`#/edit/${PICK}`}>
          {t('room.edit', { what: t('weight.lines') })}
        </a>
        <a className="text" href="#/edit/0">
          {t('room.edit', { what: `${t('set.name')}${lang === 'zh' ? '、' : ', '}${t('set.paint')}` })}
        </a>
        <a className="text" href={`#/edit/${LAST}`}>
          {t('room.edit', { what: t('with.facts') })}
        </a>
      </div>
      <Moving />
    </Front>
  );
}

/** 换设备：一条链接带走这台设备上的全部东西 */
function Moving() {
  const { t } = useI18n();
  const all = useStore();
  const url = movingLink(all, location.href);
  const { send, sheet, copied, failed } = useSend(url, { title: t('move.title'), url });
  const n = all.people.length;
  return (
    <section className="more moving">
      <h2>{t('move.title')}</h2>
      <p className="note">{t('move.note')}</p>
      {n > 0 && <p className="note mind">{t(n === 1 ? 'move.private.1' : 'move.private', { n })}</p>}
      <button className="text strong" onClick={send}>
        {copied ? <Check /> : sheet ? <Share /> : <Copy />}
        <span aria-live="polite">{t(copied ? 'room.copied' : sheet ? 'move.send' : 'move.copy')}</span>
      </button>
      {failed && <ByHand url={url} />}
    </section>
  );
}
