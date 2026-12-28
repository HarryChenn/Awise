import { CSSProperties, FormEvent, ReactNode, useEffect, useId, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { BOTTOM_LINE, HABITS, optionCount } from '../engine/habits';
import { CLASH_CAP } from '../engine/match';
import { CURRENCIES, dateToDays, daysToDate, isDone, NAME_MAX, PAINT_COUNT, TEXT_MAX } from '../engine/profile';
import { samples } from '../engine/samples';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { PLACE, project } from '../room/frame';
import { PAINTS } from '../room/paints';
import { go } from '../route';
import { editMe, get, setNext, useStore } from '../store';
import { Front, IconBtn } from './bits';
import { resumeStep } from './Home';
import { LiveRoom } from './LiveRoom';

const LAST = 13;

/** 第 0 步名字和墙漆，1–12 题，第 13 步实际的事。从「我的房间」点进来改的，改完就回去 */
export function Setup({ step: asked, edit }: { step: number; edit: boolean }) {
  const { t, lang } = useI18n();
  const { me, people, next } = useStore();
  // 前面有没答的就停在那一题，不然到了最后一步会点不动
  const step = edit ? asked : Math.min(asked, resumeStep(me.name, me.answers));

  // 改的时候边改边存；点左箭头是不改了，恢复原样。名字清空了就走开，也恢复，不然整间房都打不开
  const [was] = useState(me);
  useEffect(
    () => () => {
      if (edit && !get().me.name.trim()) editMe({ name: was.name });
    },
    [edit, was],
  );

  const habit = HABITS[step - 1];
  const i = step - 1;
  const ok = step === 0 ? me.name.trim() !== '' : step === LAST ? isDone(me) : me.answers[i] >= 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    if (step === 0) editMe({ name: me.name.trim() });
    if (edit) return go('room');
    if (step < LAST) return go(`set/${step + 1}`);
    setNext(null);
    go(next ? `with/${next}` : 'room');
  };

  const spot = habit && me.answers[i] < 0 ? project(PLACE[habit]) : null;
  const waiting = [...people, ...samples(lang)].find((p) => p.id === next);

  return (
    <Front
      neighbor={waiting}
      live={
        <LiveRoom look={me}>
          {spot && <i className="here" key={habit} style={{ left: `${spot.left}%`, top: `${spot.top}%` }} />}
        </LiveRoom>
      }
    >
      <form className="ask" onSubmit={submit}>
        <p className="note">{habit ? t('set.step', { n: step }) : ' '}</p>
        <h1 className="ask-title" tabIndex={-1}>
          {t(habit ? (`q.${habit}` as Key) : step === 0 ? 'set.name.q' : 'set.last.q')}
        </h1>

        {step === 0 && <NameStep />}
        {habit && (
          <>
            <Choices
              key={habit}
              value={me.answers[i]}
              onChange={(v) => editMe({ answers: me.answers.map((a, k) => (k === i ? v : a)) })}
              label={t(`q.${habit}`)}
              options={Array.from({ length: optionCount(habit) }, (_, k) => t(`q.${habit}.${k}` as Key))}
            />
            <div className="weigh">
              <Seg
                label={t('set.weight')}
                value={me.weights[i]}
                options={[0, 1, 2].map((w) => [w, t(`weight.${w}` as Key)])}
                onChange={(w) => editMe({ weights: me.weights.map((x, k) => (k === i ? w : x)) })}
              />
              <p className="note" role="status">
                {me.weights[i] === BOTTOM_LINE && t('weight.why', { n: CLASH_CAP })}
              </p>
            </div>
          </>
        )}
        {step === LAST && <LastStep />}

        <div className="move">
          <IconBtn
            label={t(edit ? 'set.cancel' : 'set.back')}
            onClick={() => {
              if (edit) editMe(was);
              go(edit ? 'room' : step ? `set/${step - 1}` : '');
            }}
          >
            <ArrowLeft />
          </IconBtn>
          <button className="start" disabled={!ok}>
            <span className="go">{edit || step === LAST ? <Check /> : <ArrowRight />}</span>
            {t(edit || step === LAST ? 'set.done' : 'set.next')}
          </button>
        </div>
      </form>
    </Front>
  );
}

function NameStep() {
  const { t } = useI18n();
  const { me } = useStore();
  return (
    <>
      <label className="field">
        <span>{t('set.name')}</span>
        <input
          value={me.name}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          autoFocus={!me.name && matchMedia('(pointer: fine)').matches}
          onChange={(e) => editMe({ name: e.target.value })}
        />
      </label>
      <fieldset className="paints">
        <legend>{t('set.paint')}</legend>
        {PAINTS.slice(0, PAINT_COUNT).map(({ wall }, i) => (
          <label key={wall} style={{ '--wall': wall } as CSSProperties}>
            <input
              type="radio"
              name="paint"
              checked={me.paint === i}
              aria-label={t('set.paint.n', { n: i + 1 })}
              onChange={() => editMe({ paint: i })}
            />
          </label>
        ))}
      </fieldset>
    </>
  );
}

/** 选项就是几行大字：没选的灰，选中的黑，方向键能换 */
function Choices({ label, options, value, onChange }: { label: string; options: string[]; value: number; onChange: (v: number) => void }) {
  const name = useId();
  return (
    <fieldset className="choices" aria-label={label}>
      {options.map((o, i) => (
        <label key={i}>
          <input type="radio" name={name} checked={value === i} onChange={() => onChange(i)} />
          <span>{o}</span>
          <Check aria-hidden="true" />
        </label>
      ))}
    </fieldset>
  );
}

function Seg<V extends string | number | null>({ label, value, options, onChange }: { label: string; value: V; options: [V, ReactNode][]; onChange: (v: V) => void }) {
  const id = useId();
  return (
    <div className="count">
      <span id={id}>{label}</span>
      <div className="seg" role="group" aria-labelledby={id}>
        {options.map(([v, text]) => (
          <button type="button" key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function LastStep() {
  const { t } = useI18n();
  const { me } = useStore();
  return (
    <>
      <p className="note under">{t('set.last.note')}</p>
      <div className="facts-form">
        <div className="field">
          <label htmlFor="budget">{t('f.budget')}</label>
          <select aria-label={t('f.currency')} value={me.currency} onChange={(e) => editMe({ currency: Number(e.target.value) })}>
            {CURRENCIES.map((c, i) => (
              <option key={c} value={i}>
                {c}
              </option>
            ))}
          </select>
          <input
            id="budget"
            inputMode="numeric"
            autoComplete="off"
            value={me.budget ?? ''}
            onChange={(e) => {
              const n = e.target.value.replace(/\D/g, '').slice(0, 6);
              editMe({ budget: n ? Number(n) : null });
            }}
          />
          <span>{t('f.budget.per')}</span>
        </div>
        <label className="field">
          <span>{t('f.movein')}</span>
          <input
            type="date"
            min="2020-01-01"
            value={me.movein === null ? '' : daysToDate(me.movein)}
            onChange={(e) => editMe({ movein: dateToDays(e.target.value) })}
          />
        </label>
        <label className="field">
          <span>{t('f.area')}</span>
          <input value={me.area} maxLength={TEXT_MAX} placeholder={t('f.area.hint')} onChange={(e) => editMe({ area: e.target.value })} />
        </label>
        <label className="field">
          <span>{t('f.contact')}</span>
          <input
            value={me.contact}
            maxLength={TEXT_MAX}
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t('f.contact.hint')}
            onChange={(e) => editMe({ contact: e.target.value })}
          />
        </label>
        <Seg
          label={t('f.mates')}
          value={me.mates}
          options={[1, 2, 3, 4].map((n) => [n, n === 4 ? '4+' : n])}
          onChange={(n) => editMe({ mates: n === me.mates ? null : n })}
        />
        <div className="pair">
          <Pick label={t('f.year')} value={me.year} count={7} name={(n) => t(`year.${n}` as Key)} onChange={(year) => editMe({ year })} />
          <Pick label={t('f.gender')} value={me.gender} count={4} name={(n) => t(`gender.${n}` as Key)} onChange={(gender) => editMe({ gender })} />
        </div>
        <label className="tick">
          <input type="checkbox" checked={me.sameGender} onChange={(e) => editMe({ sameGender: e.target.checked })} />
          {t('f.same')}
        </label>
      </div>
    </>
  );
}

function Pick({ label, value, count, name, onChange }: { label: string; value: number; count: number; name: (n: number) => string; onChange: (n: number) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: count }, (_, n) => (
          <option key={n} value={n}>
            {name(n)}
          </option>
        ))}
      </select>
    </label>
  );
}
