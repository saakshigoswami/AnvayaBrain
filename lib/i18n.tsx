import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { en, type MessageKey } from '../locales/en';
import { hi } from '../locales/hi';
import { fr } from '../locales/fr';
import { ta } from '../locales/ta';
import { kn } from '../locales/kn';
import { bn } from '../locales/bn';
import { te } from '../locales/te';
import { mr } from '../locales/mr';
import { ml } from '../locales/ml';
import { gu } from '../locales/gu';
import { enPatient } from '../locales/patient/en';
import { hiPatient } from '../locales/patient/hi';
import { frPatient } from '../locales/patient/fr';
import { taPatient } from '../locales/patient/ta';
import { knPatient } from '../locales/patient/kn';
import { bnPatient } from '../locales/patient/bn';
import { tePatient } from '../locales/patient/te';
import { mrPatient } from '../locales/patient/mr';
import { mlPatient } from '../locales/patient/ml';
import { guPatient } from '../locales/patient/gu';

export type LangCode = 'en' | 'hi' | 'fr' | 'ta' | 'kn' | 'bn' | 'te' | 'mr' | 'ml' | 'gu';

export const LANGUAGES: { code: LangCode; native: string; english: string; locale: string }[] = [
  { code: 'en', native: 'English', english: 'English', locale: 'en-IN' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi', locale: 'hi-IN' },
  { code: 'fr', native: 'Français', english: 'French', locale: 'fr-FR' },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil', locale: 'ta-IN' },
  { code: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada', locale: 'kn-IN' },
  { code: 'bn', native: 'বাংলা', english: 'Bengali', locale: 'bn-IN' },
  { code: 'te', native: 'తెలుగు', english: 'Telugu', locale: 'te-IN' },
  { code: 'mr', native: 'मराठी', english: 'Marathi', locale: 'mr-IN' },
  { code: 'ml', native: 'മലയാളം', english: 'Malayalam', locale: 'ml-IN' },
  { code: 'gu', native: 'ગુજરાતી', english: 'Gujarati', locale: 'gu-IN' },
];

type Dictionary = Partial<Record<MessageKey, string>>;
// Each language = the doctor-app text plus the patient-app text.
const DICTIONARIES: Record<LangCode, Dictionary> = {
  en: { ...en, ...enPatient },
  hi: { ...hi, ...hiPatient },
  fr: { ...fr, ...frPatient },
  ta: { ...ta, ...taPatient },
  kn: { ...kn, ...knPatient },
  bn: { ...bn, ...bnPatient },
  te: { ...te, ...tePatient },
  mr: { ...mr, ...mrPatient },
  ml: { ...ml, ...mlPatient },
  gu: { ...gu, ...guPatient },
};

const STORAGE_KEY = 'eb-lang';

const readStoredLang = (): LangCode => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as LangCode | null;
    if (saved && saved in DICTIONARIES) return saved;
    const guess = navigator.language?.slice(0, 2) as LangCode;
    if (guess && guess in DICTIONARIES) return guess;
  } catch {
    /* storage can be blocked; fall through to English */
  }
  return 'en';
};

interface I18nValue {
  lang: LangCode;
  setLang: (l: LangCode) => void;
  /** Intl locale with Latin digits, so clinical numbers and dates read the same in every language. */
  locale: string;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  /** Plural-aware: picks key_one or key_other from the count and passes the count as {n}. */
  tn: (key: string, count: number, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>(readStoredLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: LangCode) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* not persisted; still applies for this visit */
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const dict = DICTIONARIES[lang];
    const fill = (template: string, vars?: Record<string, string | number>) =>
      template.replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] !== undefined ? String(vars[k]) : ''));
    const lookup = (key: string): string => (dict as Record<string, string | undefined>)[key] ?? (DICTIONARIES.en as Record<string, string>)[key] ?? key;
    const t: I18nValue['t'] = (key, vars) => fill(lookup(key), vars);
    const tn: I18nValue['tn'] = (key, count, vars) => {
      // French treats 0 and 1 as singular; the others here use the one/other split at exactly 1.
      const singular = lang === 'fr' ? count < 2 : count === 1;
      const preferred = `${key}_${singular ? 'one' : 'other'}`;
      const template = (dict as Record<string, string | undefined>)[preferred] ?? (dict as Record<string, string | undefined>)[`${key}_other`]
        ?? (DICTIONARIES.en as Record<string, string>)[preferred] ?? (DICTIONARIES.en as Record<string, string>)[`${key}_other`] ?? key;
      return fill(template, { n: count, ...vars });
    };
    const base = LANGUAGES.find(l => l.code === lang)!.locale;
    return { lang, setLang, locale: `${base}-u-nu-latn`, t, tn };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = (): I18nValue => {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <LanguageProvider>');
  return ctx;
};

export const LanguageSwitcher: React.FC<{ className?: string; dark?: boolean }> = ({ className = '', dark = false }) => {
  const { lang, setLang, t } = useI18n();
  return (
    <div className={className}>
      <label className={`block text-[10px] font-black uppercase tracking-widest mb-1 ${dark ? 'text-slate-500' : 'text-slate-400'}`} htmlFor="lang-select">
        {t('lang.label')}
      </label>
      <select
        id="lang-select"
        value={lang}
        onChange={e => setLang(e.target.value as LangCode)}
        className={`w-full rounded-lg px-3 py-2 text-sm font-semibold border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
          dark ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-white text-slate-700 border-slate-200'
        }`}
      >
        {LANGUAGES.map(l => (
          <option key={l.code} value={l.code}>{l.native}{l.code !== 'en' ? ` (${l.english})` : ''}</option>
        ))}
      </select>
      {lang !== 'en' && <p className={`text-[10px] mt-1 leading-snug ${dark ? 'text-slate-500' : 'text-slate-400'}`}>{t('lang.draft')}</p>}
    </div>
  );
};
