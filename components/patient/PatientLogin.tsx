import React, { useRef, useState } from 'react';
import { ShieldCheck, ArrowLeft, Loader2, HeartPulse, KeyRound, Stethoscope, ArrowRightLeft } from 'lucide-react';
import type { Patient } from '../../types';
import { LanguageSwitcher, useI18n } from '../../lib/i18n';
import { patientLogin, saveSession } from '../../lib/patientSession';
import RoleToggle from './RoleToggle';

const logo = new URL('../../assets/ArogyaManas_logo.png', import.meta.url).href;

// Made-up patients so a visitor can try the app. They are real rows in the database, chosen because their records are
// the richest (many visits, several hospitals, many scanned pages, medicines with times and food advice).
// Remove, or set VITE_PATIENT_DEMO_LOGINS=off, when real patients are added.
const DEMO_LOGINS = [
  { id: 'EB-P034', name: 'Fatima Banerjee', dob: '2000-10-10', note: '6 visits · 2 hospitals · 10 pages' },
  { id: 'EB-P032', name: 'Aditya Das', dob: '1996-08-10', note: '9 visits · 2 hospitals · 13 pages' },
  { id: 'EB-P026', name: 'Imran Das', dob: '1970-06-09', note: '9 visits · 4 medicines · 16 pages' },
  { id: 'T3-P017', name: 'Rohan Joshi', dob: '1984-03-15', note: '5 visits · 13 pages' },
];
const SHOW_DEMO = (import.meta.env.VITE_PATIENT_DEMO_LOGINS as string | undefined) !== 'off';

interface Props {
  onSuccess: (patient: Patient) => void;
  onBackToDoctor: () => void;
  onSwitchToDoctor?: () => void;
}

const PatientLogin: React.FC<Props> = ({ onSuccess, onBackToDoctor, onSwitchToDoctor }) => {
  const { t } = useI18n();
  const [patientId, setPatientId] = useState('');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const d = Number(day), m = Number(month), y = Number(year);
    const plausible = d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1900 && y <= new Date().getFullYear();
    if (!patientId.trim() || !plausible) {
      setError(t('p.login.error'));
      return;
    }
    const dob = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const id = patientId.trim().toUpperCase();
    setBusy(true);
    const result = await patientLogin(id, dob);
    setBusy(false);
    if (result.ok === true) {
      saveSession(id, dob);
      onSuccess(result.patient);
    } else {
      setError(result.reason === 'rate' ? t('p.login.tooMany') : result.reason === 'network' ? t('p.login.network') : t('p.login.error'));
    }
  };

  const useDemo = (demo: (typeof DEMO_LOGINS)[number]) => {
    const [y, m, d] = demo.dob.split('-');
    setPatientId(demo.id);
    setYear(y);
    setMonth(m);
    setDay(d);
    setError('');
  };

  const field = 'w-full h-14 px-4 rounded-2xl border-2 border-slate-200 bg-white text-xl font-semibold text-slate-800 placeholder:text-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 transition';

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-indigo-50 flex flex-col">
      <header className="px-4 sm:px-8 py-4 flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onBackToDoctor}
          aria-label={t('p.login.back')}
          className="flex items-center gap-3 rounded-xl p-1 -ml-1 hover:bg-white/70 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <img src={logo} alt="Anvaya Brain" className="w-10 h-10 rounded-xl object-contain" />
          <span className="text-xl font-black text-slate-800 tracking-tight hidden sm:inline">Anvaya Brain</span>
        </button>
        <div className="flex items-center gap-3 flex-wrap">
          {onSwitchToDoctor && (
            <button
              type="button"
              onClick={onSwitchToDoctor}
              className="group inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-teal-600 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-indigo-200/70 hover:shadow-lg hover:scale-[1.03] active:scale-[0.98] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span aria-hidden className="w-2 h-2 rounded-full bg-emerald-300 animate-ping" />
              <Stethoscope className="w-4 h-4 transition-transform duration-300 group-hover:-rotate-12" aria-hidden />
              <span>Switch to Doctor App Demo</span>
              <ArrowRightLeft className="w-3.5 h-3.5 transition-transform duration-500 group-hover:rotate-180" aria-hidden />
            </button>
          )}
          <RoleToggle value="patient" onChange={r => r === 'doctor' && onBackToDoctor()} />
          <LanguageSwitcher className="w-40" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-[2rem] shadow-2xl shadow-emerald-100/60 border border-emerald-50 p-6 sm:p-8">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-200 mb-5">
              <HeartPulse className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-black text-slate-800">{t('p.login.title')}</h1>
            <p className="text-slate-500 mt-2 text-lg leading-snug">{t('p.login.sub')}</p>

            <form onSubmit={submit} className="mt-7 space-y-5" noValidate>
              <div>
                <label htmlFor="pid" className="block text-sm font-bold text-slate-700 mb-2">{t('p.login.id')}</label>
                <input
                  id="pid"
                  value={patientId}
                  onChange={e => setPatientId(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="characters"
                  placeholder="EB-P034"
                  className={field}
                />
                <p className="text-sm text-slate-400 mt-1.5">{t('p.login.idHint')}</p>
              </div>

              <fieldset>
                <legend className="block text-sm font-bold text-slate-700 mb-2">
                  <KeyRound className="inline w-4 h-4 mr-1.5 -mt-0.5" />{t('p.login.dob')}
                </legend>
                <div className="grid grid-cols-[1fr_1fr_1.6fr] gap-3">
                  <div>
                    <input
                      aria-label={t('p.login.day')}
                      inputMode="numeric"
                      autoComplete="bday-day"
                      placeholder={t('p.login.day')}
                      value={day}
                      onChange={e => { const v = digits(e.target.value, 2); setDay(v); if (v.length === 2) monthRef.current?.focus(); }}
                      className={`${field} text-center px-2`}
                    />
                  </div>
                  <div>
                    <input
                      ref={monthRef}
                      aria-label={t('p.login.month')}
                      inputMode="numeric"
                      autoComplete="bday-month"
                      placeholder={t('p.login.month')}
                      value={month}
                      onChange={e => { const v = digits(e.target.value, 2); setMonth(v); if (v.length === 2) yearRef.current?.focus(); }}
                      className={`${field} text-center px-2`}
                    />
                  </div>
                  <div>
                    <input
                      ref={yearRef}
                      aria-label={t('p.login.year')}
                      inputMode="numeric"
                      autoComplete="bday-year"
                      placeholder={t('p.login.year')}
                      value={year}
                      onChange={e => setYear(digits(e.target.value, 4))}
                      className={`${field} text-center px-2`}
                    />
                  </div>
                </div>
              </fieldset>

              {error && (
                <p role="alert" className="text-base font-semibold text-rose-700 bg-rose-50 border border-rose-100 rounded-2xl px-4 py-3">{error}</p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xl font-black shadow-lg shadow-emerald-200 transition flex items-center justify-center gap-2"
              >
                {busy ? <><Loader2 className="w-5 h-5 animate-spin" />{t('p.login.checking')}</> : t('p.login.submit')}
              </button>
            </form>

            <p className="flex items-start gap-2 text-sm text-slate-400 mt-6">
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" />{t('p.login.private')}
            </p>
          </div>

          {SHOW_DEMO && (
            <details className="mt-5 bg-white/70 border border-slate-200 rounded-2xl px-5 py-3 group">
              <summary className="cursor-pointer text-base font-bold text-slate-600 select-none">{t('p.login.demo')}</summary>
              <p className="text-sm text-slate-400 mt-2">{t('p.login.demoNote')}</p>
              <div className="mt-3 space-y-2">
                {DEMO_LOGINS.map(d => (
                  <div key={d.id} className="flex items-center justify-between gap-3 bg-white border border-slate-100 rounded-xl px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-700 truncate">{d.name}</p>
                      <p className="text-sm text-slate-400">{d.id} · {d.dob.split('-').reverse().join('-')}</p>
                      <p className="text-xs text-emerald-700 font-semibold mt-0.5">{d.note}</p>
                    </div>
                    <button type="button" onClick={() => useDemo(d)} className="shrink-0 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-sm hover:bg-emerald-100">
                      {t('p.login.use')}
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}

          <button type="button" onClick={onBackToDoctor} className="mt-5 mx-auto flex items-center gap-2 text-slate-500 font-semibold hover:text-slate-700">
            <ArrowLeft className="w-4 h-4" />{t('p.login.back')}
          </button>
        </div>
      </main>
    </div>
  );
};

export default PatientLogin;
