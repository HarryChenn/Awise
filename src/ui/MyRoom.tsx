import { ArrowRight, Check, Copy, Share } from 'lucide-react';
import { HABITS } from '../engine/habits';
import type { FactKey } from '../engine/match';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { factText } from '../i18n/format';
import { PLACE, project } from '../room/frame';
import { useStore } from '../store';
import { Dots, Front, myLink, usePage, useShare } from './bits';
import { LiveRoom } from './LiveRoom';

const FACTS: FactKey[] = ['budget', 'movein', 'mates', 'area', 'year', 'gender'];

export function MyRoom() {
  const { t, lang } = useI18n();
  const { me } = useStore();
  const share = useShare(me);
  usePage('room');

  return (
    <Front
      at="room"
      live={
        <LiveRoom look={me}>
          {/* 点房间里的东西就改那一题；和右边的单子是同一套，读屏只读单子 */}
          <div className="spots" aria-hidden="true">
            {HABITS.map((h, i) => {
              const { left, top } = project(PLACE[h]);
              return <a key={h} href={`#/edit/${i + 1}`} tabIndex={-1} title={t(`h.${h}`)} style={{ left: `${left}%`, top: `${top}%` }} />;
            })}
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
      {share.failed && (
        <div className="by-hand">
          <p className="note bad">{t('room.copyFail')}</p>
          <label className="field">
            <input readOnly value={myLink(me)} onFocus={(e) => e.target.select()} aria-label={t('home.paste')} />
          </label>
        </div>
      )}
      <p className="note under">{t('room.note')}</p>
      <a className="text strong" href="#/people">
        {t('room.others')}
        <ArrowRight />
      </a>

      <ul className="lines">
        {HABITS.map((h, i) => (
          <li key={h}>
            <a href={`#/edit/${i + 1}`} aria-label={`${t('room.edit', { what: t(`h.${h}`) })}: ${t(`q.${h}.${me.answers[i]}` as Key)}`}>
              <span>{t(`h.${h}`)}</span>
              <b>{t(`q.${h}.${me.answers[i]}` as Key)}</b>
              {me.weights[i] !== 1 && <small className={me.weights[i] === 2 ? 'tag tag-ink' : 'tag'}>{t(`weight.${me.weights[i]}` as Key)}</small>}
            </a>
          </li>
        ))}
      </ul>
      <div className="row rest">
        <a className="text" href="#/edit/0">
          {t('room.edit', { what: `${t('set.name')}${lang === 'zh' ? '、' : ', '}${t('set.paint')}` })}
        </a>
        <a className="text" href="#/edit/13">
          {t('room.edit', { what: t('with.facts') })}
        </a>
      </div>
    </Front>
  );
}
