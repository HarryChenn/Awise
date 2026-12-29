import { CSSProperties, FormEvent, useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { BOTTOM_LINE, HABITS, isFinal, optionCount, weightOf } from '../engine/habits';
import { CLASH_CAP } from '../engine/match';
import { CURRENCIES, dateToDays, daysToDate, isDone, NAME_MAX, PAINT_COUNT, TEXT_MAX } from '../engine/profile';
import { samples } from '../engine/samples';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/dict';
import { PLACE, project } from '../room/frame';
import { PAINTS } from '../room/paints';
import { go, LAST, PICK } from '../route';
import { editMe, get, setNext, useStore } from '../store';
import { Front, IconBtn, Seg } from './bits';
import { resumeStep } from './Home';
import { LiveRoom } from './LiveRoom';

/** 点了答案，等东西落进房间再翻页 */
const PAUSE = 800;

/** 步骤见 route.ts。从「我的房间」点进来改的，改完就回去 */
export function Setup({ step: asked, edit }: { step: number; edit: boolean }) {
  const { t, lang } = useI18n();
  const { me, people, next } = useStore();
  // 前面有没答的就停在那一题，不然到了最后一步会点不动
  const upTo = resumeStep(me.name, me.answers);
  const step = edit || upTo === PICK ? asked : Math.min(asked, upTo);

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
  const ok = step === 0 ? me.name.trim() !== '' : habit ? me.answers[i] >= 0 : isDone(me);

  // 手指或鼠标点了答案就自己翻到下一题；用键盘的还是按回车，不然方向键一动就走了
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), [step]);
  const picked = () => {
    clearTimeout(timer.current);
    if (!edit) timer.current = window.setTimeout(() => go(`set/${step + 1}`), PAUSE);
  };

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
        {habit && !edit && (
          <p className="ticks" aria-hidden="true">
            {HABITS.map((h, k) => (
              <i key={h} data-on={k < step} />
            ))}
          </p>
        )}
        {habit && !edit && <p className="note">{t('set.step', { n: step })}</p>}
        <h1 className="ask-title" tabIndex={-1}>
          {t(habit ? (`q.${habit}` as Key) : step === 0 ? 'set.name.q' : step === PICK ? 'set.pick.q' : 'set.last.q')}
        </h1>

        {step === 0 && <NameStep />}
        {habit && (
          <>
            <Choices
              key={habit}
              value={me.answers[i]}
              onChange={(v) => editMe({ answers: me.answers.map((a, k) => (k === i ? v : a)) })}
              onPick={picked}
              label={t(`q.${habit}`)}
              options={Array.from({ length: optionCount(habit) }, (_, k) => t(`q.${habit}.${k}` as Key))}
            />
            {edit && (
              <div className="weigh">
                {isFinal(habit, me.answers[i]) ? (
                  <p className="note">{t('weight.final')}</p>
                ) : (
                  <Weight i={i} label={t('set.weight')} />
                )}
                <p className="note" role="status">
                  {weightOf(me, i) === BOTTOM_LINE && t('weight.why', { n: CLASH_CAP })}
                </p>
              </div>
            )}
          </>
        )}
        {step === PICK && <PickStep />}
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
            {t(edit || step === LAST ? 'set.done' : step === PICK ? 'set.on' : 'set.next')}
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

/** 随便 / 在意 / 底线 */
function Weight({ i, label, bare }: { i: number; label: string; bare?: boolean }) {
  const { t } = useI18n();
  const { me } = useStore();
  return (
    <Seg
      label={label}
      bare={bare}
      value={me.weights[i]}
      options={[0, 1, 2].map((w) => [w, t(`weight.${w}` as Key)])}
      onChange={(w) => editMe({ weights: me.weights.map((x, k) => (k === i ? w : x)) })}
    />
  );
}

/** 十二件事摆在一起才比得出轻重，所以放到最后一次标完 */
function PickStep() {
  const { t } = useI18n();
  const { me } = useStore();
  return (
    <>
      <p className="note under">{t('set.pick.note', { n: CLASH_CAP })}</p>
      <ul className="picks">
        {HABITS.map((h, i) => (
          <li key={h}>
            <p>
              <b>{t(`h.${h}`)}</b>
              <span>{t(`q.${h}.${me.answers[i]}` as Key)}</span>
            </p>
            {isFinal(h, me.answers[i]) ? (
              <small className="tag tag-ink" title={t('weight.final')}>
                {t('weight.2')}
              </small>
            ) : (
              <Weight i={i} label={t(`h.${h}`)} bare />
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** 选项就是几行大字：没选的灰，选中的黑，方向键能换。onPick 只在真用手点的时候叫 */
function Choices({ label, options, value, onChange, onPick }: { label: string; options: string[]; value: number; onChange: (v: number) => void; onPick: () => void }) {
  const name = useId();
  return (
    <fieldset className="choices" aria-label={label}>
      {options.map((o, i) => (
        <label key={i} onClick={(e) => e.detail > 0 && !(e.target as Element).matches('input') && onPick()}>
          <input type="radio" name={name} checked={value === i} onChange={() => onChange(i)} />
          <span>{o}</span>
          <Check aria-hidden="true" />
        </label>
      ))}
    </fieldset>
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
        <Seg
          label={t('f.room')}
          value={me.room}
          options={[1, 2, 3].map((n) => [n, t(`bed.${n}` as Key)])}
          onChange={(n) => editMe({ room: n === me.room ? 0 : n })}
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
