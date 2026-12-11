import React, { useEffect, useMemo, useState } from 'react';
import { House, Pill, Route, FolderOpen, MapPin, LogOut, LifeBuoy, X, Phone, Globe2, ClipboardCheck, FlaskConical, ArrowRightLeft, Stethoscope } from 'lucide-react';
import type { Patient, ScannedPrescription } from '../../types';
import { LANGUAGES, useI18n } from '../../lib/i18n';
import { buildVisits } from '../../lib/story';
import { currentMedicines, earlierMedicines } from '../../lib/patientView';
import { NATIONAL_NUMBERS } from '../../services/careDirectory';
import PatientHome from './PatientHome';
import PatientMedicines from './PatientMedicines';
import PatientJourneyView from './PatientJourneyView';
import PatientRecords from './PatientRecords';
import PatientCare from './PatientCare';
import DailyLog from './DailyLog';
import CheckIn from './CheckIn';
import ResearchReferrals from './ResearchReferrals';
import PageViewer from './PageViewer';

const logo = new URL('../../assets/ArogyaManas_logo.png', import.meta.url).href;

type Tab = 'home' | 'medicines' | 'journey' | 'records' | 'care' | 'dailyLog' | 'checkin' | 'research';

const HelpSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useI18n();
  const label = (n: string) => (n === '112' ? t('p.help.emergency') : n === '108' ? t('p.help.ambulance') : t('p.help.mental'));
  return (
    <div className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-md rounded-t-[2rem] sm:rounded-[2rem] p-6 pb-8" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t('p.help.title')}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-slate-800">{t('p.help.title')}</h2>
            <p className="text-lg text-slate-500 mt-1 leading-snug">{t('p.help.hint')}</p>
          </div>
          <button onClick={onClose} aria-label={t('p.help.close')} className="w-12 h-12 shrink-0 rounded-full bg-slate-100 flex items-center justify-center"><X className="w-6 h-6 text-slate-600" /></button>
        </div>
        <div className="mt-5 space-y-3">
          {NATIONAL_NUMBERS.map(n => (
            <a key={n.number} href={`tel:${n.number}`} className="flex items-center justify-between gap-3 rounded-2xl bg-rose-50 border-2 border-rose-100 px-5 py-4 hover:bg-rose-100 transition">
              <span className="min-w-0">
                <span className="block text-sm font-bold text-rose-700 leading-snug">{label(n.number)}</span>
                <span className="block text-3xl font-black text-rose-600 tracking-wide">{n.number}</span>
              </span>
              <span className="shrink-0 h-12 px-5 rounded-2xl bg-rose-600 text-white text-lg font-black flex items-center gap-2"><Phone className="w-5 h-5" />{t('p.help.call')}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};

const PatientApp: React.FC<{
  patient: Patient;
  onHome?: () => void;
  onSwitchToDoctor?: () => void;
  onSignOut: () => void;
  onUpdate: (p: Patient) => void;
}> = ({ patient, onHome, onSwitchToDoctor, onSignOut, onUpdate }) => {
  const { t, lang, setLang } = useI18n();
  const [tab, setTab] = useState<Tab>('home');
  const [helpOpen, setHelpOpen] = useState(false);
  const [viewer, setViewer] = useState<{ docs: ScannedPrescription[]; index: number } | null>(null);

  const visits = useMemo(() => buildVisits(patient), [patient]);
  const current = useMemo(() => currentMedicines(patient), [patient]);
  const earlier = useMemo(() => earlierMedicines(patient), [patient]);
  const docs = patient.prescriptions ?? [];
  const hospitalCount = new Set(visits.map(v => v.facility).filter(Boolean)).size;
  const firstName = patient.name.split(' ')[0];

  useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);

  const openPage = (doc: ScannedPrescription, from: ScannedPrescription[]) => {
    const list = [...from].sort((a, b) => b.date.localeCompare(a.date));
    setViewer({ docs: list, index: Math.max(list.findIndex(d => d.id === doc.id), 0) });
  };

  const unreadReferrals = (patient.researchReferrals ?? []).filter(r => r.status === 'referred').length;

  const items: { id: Tab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'home', label: t('p.nav.home'), icon: House },
    { id: 'checkin', label: t('p.nav.checkin' as any), icon: ClipboardCheck },
    { id: 'dailyLog', label: t('p.nav.dailyLog'), icon: FolderOpen },
    { id: 'medicines', label: t('p.nav.medicines'), icon: Pill },
    { id: 'journey', label: t('p.nav.journey'), icon: Route },
    { id: 'records', label: t('p.nav.records'), icon: MapPin },
    { id: 'research', label: t('p.nav.research' as any), icon: FlaskConical, badge: unreadReferrals },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50/70 via-white to-emerald-50/60 text-slate-800 text-[17px]">
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onHome}
              aria-label={t('p.login.back')}
              title={t('p.login.back')}
              className="flex items-center gap-2.5 min-w-0 rounded-xl p-1 -ml-1 hover:bg-slate-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <img src={logo} alt="Anvaya Brain" className="w-9 h-9 rounded-xl object-contain" />
              <span className="font-black text-slate-800 truncate hidden sm:inline">{firstName}</span>
            </button>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            {onSwitchToDoctor && (
              <button
                type="button"
                onClick={onSwitchToDoctor}
                className="group inline-flex items-center gap-1.5 h-10 px-3 sm:px-4 shrink-0 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-teal-600 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-indigo-200/70 hover:shadow-lg hover:scale-[1.03] active:scale-[0.98] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span aria-hidden className="w-2 h-2 rounded-full bg-emerald-300 animate-ping hidden sm:inline-block" />
                <Stethoscope className="w-4 h-4 transition-transform duration-300 group-hover:-rotate-12" aria-hidden />
                <span className="hidden md:inline">Switch to Doctor App Demo</span>
                <span className="md:hidden">Doctor Demo</span>
                <ArrowRightLeft className="w-3.5 h-3.5 transition-transform duration-500 group-hover:rotate-180" aria-hidden />
              </button>
            )}
            <label className="relative flex items-center min-w-0">
              <Globe2 className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <select value={lang} onChange={e => setLang(e.target.value as typeof lang)} aria-label={t('lang.label')} className="h-11 pl-9 pr-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 max-w-[7.5rem] sm:max-w-[8.5rem]">
                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.native}</option>)}
              </select>
            </label>
            <button onClick={() => setHelpOpen(true)} className="h-11 px-3 sm:px-3.5 shrink-0 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm flex items-center gap-1.5 shadow-md shadow-rose-200"><LifeBuoy className="w-5 h-5" /><span className="hidden sm:inline">{t('p.help')}</span></button>
            <button onClick={onSignOut} aria-label={t('p.signOut')} title={t('p.signOut')} className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-rose-600"><LogOut className="w-5 h-5" /></button>
          </div>
        </div>
        {/* tabs on wider screens */}
        <nav className="hidden md:block border-t border-slate-100">
          <div className="max-w-6xl mx-auto px-4 flex gap-1">
            {items.map(i => (
              <button key={i.id} onClick={() => setTab(i.id)} className={`flex items-center gap-2 px-4 py-3 text-base font-bold whitespace-nowrap border-b-4 transition ${tab === i.id ? 'border-indigo-500 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
                <i.icon className="w-5 h-5" />{i.label}
                {i.badge ? <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-xs font-black tabular-nums">{i.badge}</span> : null}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6 pb-32 md:pb-16">
        {tab === 'home' && (
          <PatientHome
            firstName={firstName}
            planDate={current.date}
            meds={current.meds}
            lastVisit={visits[visits.length - 1]}
            hospitalCount={hospitalCount}
            pageCount={docs.length}
            visitCount={visits.length}
            go={setTab}
            patient={patient}
          />
        )}
        {tab === 'medicines' && <div className="max-w-4xl mx-auto"><PatientMedicines planDate={current.date} meds={current.meds} earlier={earlier} /></div>}
        {tab === 'journey' && <div className="max-w-4xl mx-auto"><PatientJourneyView visits={visits} openPage={openPage} /></div>}
        {tab === 'records' && <PatientRecords docs={docs} openPage={openPage} />}
        {tab === 'care' && <div className="max-w-4xl mx-auto"><PatientCare /></div>}
        {tab === 'dailyLog' && <div className="max-w-4xl mx-auto"><DailyLog patient={patient} onUpdate={onUpdate} /></div>}
        {tab === 'checkin' && <div className="max-w-4xl mx-auto"><CheckIn patient={patient} onRequestDone={id => onUpdate({ ...patient, testRequests: (patient.testRequests ?? []).filter(r => r.id !== id) })} /></div>}
        {tab === 'research' && <ResearchReferrals patient={patient} onUpdate={onUpdate} />}
      </main>

      {/* bottom bar on phones */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-7 px-1 pt-1.5 pb-1.5">
          {items.map(i => (
            <button key={i.id} onClick={() => setTab(i.id)} className={`flex flex-col items-center gap-0.5 py-1.5 rounded-2xl transition ${tab === i.id ? 'text-emerald-700' : 'text-slate-400'}`} aria-current={tab === i.id ? 'page' : undefined}>
              <span className={`relative w-10 h-8 rounded-full flex items-center justify-center transition ${tab === i.id ? 'bg-emerald-100' : ''}`}>
                <i.icon className="w-5 h-5" />
                {i.badge ? <span className="absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-amber-500 text-white text-[10px] font-black flex items-center justify-center">{i.badge}</span> : null}
              </span>
              <span className="text-[10px] font-bold leading-tight text-center max-w-[4rem] truncate">{i.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {helpOpen && <HelpSheet onClose={() => setHelpOpen(false)} />}
      {viewer && <PageViewer docs={viewer.docs} index={viewer.index} onClose={() => setViewer(null)} onIndex={i => setViewer(v => (v ? { ...v, index: i } : v))} />}
    </div>
  );
};

export default PatientApp;
