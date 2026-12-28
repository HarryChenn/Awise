import { FormEvent, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { encode, findRoom } from '../engine/link';
import { isDone } from '../engine/profile';
import { useI18n } from '../i18n';
import { go } from '../route';
import { useStore } from '../store';
import { Front, IconBtn } from './bits';
import { Logo, Mark } from './icons';

/** 布置到哪一步了：没写名字从头来，否则接着第一道没答的 */
export const resumeStep = (name: string, answers: number[]) => {
  if (!name.trim()) return 0;
  const i = answers.indexOf(-1);
  return i < 0 ? 13 : i + 1;
};

export function Home({ bad = false }: { bad?: boolean }) {
  const { t } = useI18n();
  const { me } = useStore();
  const done = isDone(me);
  const step = resumeStep(me.name, me.answers);

  return (
    <Front>
      <h1 className="title" tabIndex={-1}>
        <Mark />
        <Logo />
        {t('home.sub') && <small>{t('home.sub')}</small>}
      </h1>
      <p className="lead">{t('home.lead')}</p>
      <a className="start" href={done ? '#/room' : `#/set/${step}`}>
        <span className="go">
          <ArrowRight />
        </span>
        {t(done ? 'home.mine' : step ? 'home.resume' : 'home.start')}
      </a>
      <section className="more">
        <h2>{t('home.friend')}</h2>
        <PasteLink bad={bad} />
        <a className="text" href="#/people">
          {t('home.samples')}
          <ArrowRight />
        </a>
      </section>
    </Front>
  );
}

/** 粘贴别人的链接。首页是普通的框，「别人的房间」那页是一整行大字 */
export function PasteLink({ big = false, bad = false }: { big?: boolean; bad?: boolean }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(bad);

  const open = (value: string) => {
    const p = findRoom(value);
    if (p) go(`r=${encode(p)}`);
    else setWrong(value.trim() !== '');
    return !!p;
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    open(text);
  };

  return (
    <>
      <form className={big ? 'seek' : 'field'} onSubmit={submit}>
        {!big && <label htmlFor="paste">{t('home.paste')}</label>}
        <input
          id="paste"
          value={text}
          autoComplete="off"
          spellCheck={false}
          inputMode="url"
          aria-label={t(big ? 'people.paste' : 'home.paste')}
          placeholder={big ? t('people.paste') : 'awise/#r=…'}
          onChange={(e) => {
            setText(e.target.value);
            setWrong(false);
          }}
          // 粘贴进来是完整链接就直接打开，不用再按一下
          onPaste={(e) => {
            if (findRoom(e.clipboardData.getData('text'))) {
              e.preventDefault();
              open(e.clipboardData.getData('text'));
            }
          }}
        />
        {(!big || text) && (
          <IconBtn label={t('home.open')} type="submit" disabled={!text.trim()}>
            <ArrowRight />
          </IconBtn>
        )}
      </form>
      <p className="note bad" role="status">
        {wrong && t('link.bad')}
      </p>
    </>
  );
}
