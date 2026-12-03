import React from 'react';
import { Pill, ChevronRight, Building2, Stethoscope, FolderOpen, Route, MapPin, HeartHandshake, ClipboardCheck, FileText, FlaskConical } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import type { Patient } from '../../types';
import type { PatientMed } from '../../lib/patientView';
import type { Slot } from '../../lib/patientSchedule';
import type { VisitStory } from '../../lib/story';
import { RESEARCH_LIBRARY } from '../../lib/researchLibrary';
import { Card, SLOT_STYLE, fmtDate } from './ui';

interface Props {
  firstName: string;
  planDate: string | null;
  meds: PatientMed[];
  lastVisit?: VisitStory;
  hospitalCount: number;
  pageCount: number;
  visitCount: number;
  go: (tab: 'medicines' | 'journey' | 'records' | 'care' | 'dailyLog' | 'checkin' | 'research') => void;
  patient: Patient;
}

const SLOTS: Slot[] = ['morning', 'afternoon', 'night'];

const PatientHome: React.FC<Props> = ({ firstName, planDate, meds, lastVisit, hospitalCount, pageCount, visitCount, go, patient }) => {
  const { t, tn, locale } = useI18n();
  const today = new Date().toISOString().split('T')[0];
  const bySlot = (slot: Slot) => meds.filter(m => m.schedule.slots[slot]);
  const unslotted = meds.filter(m => m.schedule.kind !== 'slots');
  const freqLabel = (m: PatientMed) =>
    m.schedule.kind === 'once' ? t('p.med.once') : m.schedule.kind === 'twice' ? t('p.med.twice')
    : m.schedule.kind === 'thrice' ? t('p.med.thrice') : m.schedule.kind === 'asNeeded' ? t('p.med.whenNeeded') : t('p.med.timeNotSaid');

  const todayMedsLogs = (patient.medicationLogs || []).filter(l => l.date === today);
  const todayMood = (patient.moodEntries || []).find(m => m.date.startsWith(today));
  const pendingReferrals = (patient.researchReferrals ?? []).filter(r => r.status === 'referred');
  const firstRefStudy = pendingReferrals[0] ? (RESEARCH_LIBRARY.find(e => e.id === pendingReferrals[0].studyId)?.patientTitle ?? pendingReferrals[0].studyTitle) : '';
  
  const tiles = [
    { id: 'dailyLog' as const, icon: FolderOpen, title: t('p.nav.dailyLog'), hint: todayMood ? t('p.log.mood.summary', { emotion: todayMood.emotion, energy: todayMood.energyLevel }) : 'No entry today', color: 'from-amber-400 to-orange-500' },
    { id: 'records' as const, icon: FileText, title: t('p.home.records'), hint: `${tn('p.n.page', pageCount)}`, color: 'from-sky-400 to-blue-500' },
    { id: 'journey' as const, icon: Route, title: t('p.home.journey'), hint: `${tn('p.n.visit', visitCount)} · ${tn('p.n.hospital', hospitalCount)}`, color: 'from-violet-400 to-indigo-500' },
    { id: 'care' as const, icon: MapPin, title: t('p.home.care'), hint: t('p.home.careHint'), color: 'from-emerald-400 to-teal-500' },
  ];

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-1000">
      {/* Greeting */}
      <div className="rounded-[2rem] bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-500 text-white p-6 sm:p-8 shadow-xl shadow-indigo-200 relative overflow-hidden group">
        <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/10 group-hover:scale-110 transition-transform duration-1000" />
        <div className="absolute right-10 -bottom-10 w-32 h-32 rounded-full bg-white/10 group-hover:scale-110 transition-transform duration-1000 delay-100" />
        <h1 className="text-3xl sm:text-4xl font-black leading-tight relative">{t('p.home.hello', { name: firstName })}</h1>
        <p className="text-indigo-100 text-lg mt-2 relative">{t('p.home.sub')}</p>
      </div>

      <div className="grid lg:grid-cols-5 gap-5 items-start">
        <div className="lg:col-span-3 space-y-5">
      {/* Today's medicines, by time of day */}
      <Card className="p-5 sm:p-6 transition-all hover:shadow-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-2xl font-black text-slate-800">{t('p.home.plan')}</h2>
            {planDate && <p className="text-slate-400 mt-0.5">{t('p.home.planFrom', { date: fmtDate(planDate, locale) })}</p>}
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center shrink-0"><Pill className="w-6 h-6 text-indigo-600" /></div>
        </div>

        {meds.length === 0 ? (
          <p className="text-lg text-slate-500">{t('p.home.noMeds')}</p>
        ) : (
          <div className="space-y-3">
            {SLOTS.map(slot => {
              const list = bySlot(slot);
              if (!list.length) return null;
              const s = SLOT_STYLE[slot];
              return (
                <div key={slot} className={`rounded-3xl border-2 ${s.ring} ${s.bg} p-4`}>
                  <div className="flex items-center gap-3 mb-3">
                    <span className={`w-11 h-11 rounded-2xl ${s.bubble} flex items-center justify-center shadow-md`}><s.icon className="w-6 h-6 text-white" /></span>
                    <span className={`text-xl font-black ${s.text}`}>{t(`p.med.${slot}` as const)}</span>
                  </div>
                  <ul className="space-y-2">
                    {list.map((m, i) => {
                      const isTaken = todayMedsLogs.some(l => l.medicationName === m.molecule);
                      return (
                        <li key={i} className={`flex items-center justify-between gap-3 bg-white/80 rounded-2xl px-4 py-3 border border-transparent transition-all ${isTaken ? 'opacity-60 grayscale' : 'hover:border-indigo-200'}`}>
                          <span className="min-w-0">
                            <span className="block text-lg font-bold text-slate-800 break-words">{m.molecule}</span>
                            <span className="block text-slate-500">{m.dose}</span>
                          </span>
                          <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                            isTaken ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-200'
                          }`}>
                            {isTaken && <ChevronRight className="w-5 h-5 rotate-90" />}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}

            {unslotted.length > 0 && (
              <div className="rounded-3xl border-2 border-slate-200 bg-slate-50 p-4">
                <p className="text-lg font-black text-slate-700 mb-3">{t('p.home.anyTime')}</p>
                <ul className="space-y-2">
                  {unslotted.map((m, i) => {
                    const isTaken = todayMedsLogs.some(l => l.medicationName === m.molecule);
                    return (
                      <li key={i} className={`flex items-center justify-between gap-3 bg-white rounded-2xl px-4 py-3 transition-all ${isTaken ? 'opacity-60' : ''}`}>
                        <span className="min-w-0">
                          <span className="block text-lg font-bold text-slate-800 break-words">{m.molecule}</span>
                          <span className="block text-slate-500">{m.dose}</span>
                        </span>
                        <span className="shrink-0 text-base font-bold text-slate-600 text-right">{freqLabel(m)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        <button onClick={() => go('medicines')} className="mt-4 w-full h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-lg font-black flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 transition">
          {t('p.home.seeAll')}<ChevronRight className="w-5 h-5" />
        </button>
        <p className="text-base text-slate-500 mt-4 leading-snug bg-amber-50 border border-amber-100 rounded-2xl px-4 py-3">{t('p.home.safety')}</p>
      </Card>

        </div>
        <div className="lg:col-span-2 space-y-5">
      {/* Today's Checklist Summary */}
      <Card className="p-5 sm:p-6 border-l-8 border-l-amber-400">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-black text-slate-800">Your Daily Checklist</h2>
            <p className="text-slate-500 text-sm mt-1">
              {todayMedsLogs.length} of {meds.length} meds taken · {todayMood ? 'Mood recorded' : 'Mood not recorded'}
            </p>
          </div>
          <button 
            onClick={() => go('dailyLog')}
            className="shrink-0 px-5 py-3 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-2xl transition shadow-lg shadow-amber-100"
          >
            Update Log
          </button>
        </div>
      </Card>

      {/* Check-in for the doctor */}
      <Card className="p-5 sm:p-6 bg-gradient-to-br from-emerald-50 to-white">
        <div className="flex items-start gap-4">
          <span className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center shrink-0 shadow-md"><ClipboardCheck className="w-6 h-6 text-white" /></span>
          <div className="min-w-0">
            <h2 className="text-xl font-black text-slate-800">{t((patient.testRequests?.length ? 'p.ci.req.home' : 'p.ci.title') as any)}</h2>
            <p className="text-slate-500 mt-1 leading-snug">{patient.testRequests?.length
              ? patient.testRequests.map(r => t((r.scale === 'PHQ-9' ? 'p.ci.phq9.title' : 'p.ci.gad7.title') as any)).join(' · ')
              : t('p.ci.sub' as any)}</p>
          </div>
        </div>
        <button onClick={() => go('checkin')} className="mt-4 w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center gap-2 transition">
          {t('p.ci.start' as any)}<ChevronRight className="w-5 h-5" />
        </button>
      </Card>

      {/* Research study referral */}
      {pendingReferrals.length > 0 && (
        <Card className="p-5 sm:p-6 bg-gradient-to-br from-indigo-50 to-white border-indigo-100">
          <div className="flex items-start gap-4">
            <span className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-md"><FlaskConical className="w-6 h-6 text-white" /></span>
            <div className="min-w-0">
              <h2 className="text-xl font-black text-slate-800">{t('p.rs.homeTitle' as any)}</h2>
              <p className="text-slate-600 mt-1 leading-snug">
                {pendingReferrals.length === 1
                  ? t('p.rs.homeSub' as any, { study: firstRefStudy })
                  : t('p.rs.homeMore' as any, { n: pendingReferrals.length })}
              </p>
            </div>
          </div>
          <button onClick={() => go('research')} className="mt-4 w-full h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black flex items-center justify-center gap-2 transition">
            {t('p.rs.homeBtn' as any)}<ChevronRight className="w-5 h-5" />
          </button>
        </Card>
      )}

      {/* Last visit */}
      <Card className="p-5 sm:p-6 hover:shadow-xl transition-all">
        <h2 className="text-xl font-black text-slate-800 mb-3">{t('p.home.lastVisit')}</h2>
        {lastVisit ? (
          <div className="space-y-2">
            <p className="text-2xl font-black text-indigo-600">{fmtDate(lastVisit.ms, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            {lastVisit.facility && <p className="flex items-center gap-2 text-lg text-slate-700"><Building2 className="w-5 h-5 text-slate-400 shrink-0" />{t('p.home.at', { hospital: lastVisit.facility })}</p>}
            {lastVisit.clinician && <p className="flex items-center gap-2 text-lg text-slate-700"><Stethoscope className="w-5 h-5 text-slate-400 shrink-0" />{t('p.home.with', { doctor: lastVisit.clinician })}</p>}
          </div>
        ) : (
          <p className="text-lg text-slate-500">{t('p.home.noVisit')}</p>
        )}
      </Card>

        </div>
      </div>

      {/* Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map(tile => (
          <button key={tile.id} onClick={() => go(tile.id as any)} className="text-left rounded-[1.75rem] bg-white border border-slate-100 shadow-lg shadow-slate-200/50 p-5 hover:-translate-y-0.5 hover:shadow-xl transition flex sm:flex-col items-center sm:items-start gap-4 group">
            <span className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${tile.color} flex items-center justify-center shadow-md shrink-0 group-hover:scale-110 transition-transform`}><tile.icon className="w-7 h-7 text-white" /></span>
            <span className="min-w-0">
              <span className="block text-xl font-black text-slate-800">{tile.title}</span>
              <span className="block text-slate-500 text-sm leading-snug">{tile.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="flex items-center justify-center gap-2 text-sm text-slate-400 pt-2"><HeartHandshake className="w-4 h-4" />Eklavya Bharat</p>
    </div>
  );
};

export default PatientHome;
