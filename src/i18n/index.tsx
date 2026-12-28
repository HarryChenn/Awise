import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { load, save } from '../storage';
import { en, Key, zh } from './dict';

export type Lang = 'en' | 'zh';

const DICTS: Record<Lang, Record<Key, string>> = { en, zh };
const STORE_KEY = 'awise-lang';

export type Params = Record<string, string | number>;
export type T = (key: Key, params?: Params) => string;

/** 取文案并插值；缺键时回退英文，再回退键名本身（便于发现漏译） */
export function translate(lang: Lang, key: Key, params?: Params): string {
  const raw = DICTS[lang][key] ?? en[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

/** 保存的偏好 > 浏览器为中文 > 英文 */
export function detectLang(): Lang {
  const saved = load(STORE_KEY);
  if (saved === 'en' || saved === 'zh') return saved;
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: T;
}

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = lang === 'zh' ? 'Awise 找室友' : 'Awise';
  }, [lang]);

  const setLang = (l: Lang) => {
    setLangState(l);
    save(STORE_KEY, l);
  };

  const t: T = (key, params) => translate(lang, key, params);
  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n 必须在 <I18nProvider> 内使用');
  return ctx;
}

/** 语言切换：只有两种语言，一个按钮显示「另一种」即可 */
export function LangSwitch() {
  const { lang, setLang } = useI18n();
  const zh = lang === 'zh';
  return (
    <button
      className="ic lang"
      lang={zh ? 'en' : 'zh-CN'}
      aria-label={zh ? 'EN, switch to English' : '中，切换到中文'}
      onClick={() => setLang(zh ? 'en' : 'zh')}
    >
      {zh ? 'EN' : '中'}
    </button>
  );
}
