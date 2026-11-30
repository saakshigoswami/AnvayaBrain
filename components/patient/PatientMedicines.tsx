import React from 'react';
import { Utensils, Clock, Pill, ShieldQuestion } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import type { PatientMed } from '../../lib/patientView';
import type { Slot } from '../../lib/patientSchedule';
import { Card, PageTitle, SLOT_STYLE, fmtDate } from './ui';

const SLOTS: Slot[] = ['morning', 'afternoon', 'night'];

const MedCard: React.FC<{ m: PatientMed; muted?: boolean }> = ({ m, muted }) => {
  const { t, tn, locale } = useI18n();
  const freq =
    m.schedule.kind === 'once' ? t('p.med.once') : m.schedule.kind === 'twice' ? t('p.med.twice')
    : m.schedule.kind === 'thrice' ? t('p.med.thrice') : m.schedule.kind === 'asNeeded' ? t('p.med.whenNeeded') : t('p.med.timeNotSaid');
  const foodText =
    m.food === 'after' ? t('p.med.foodAfter') : m.food === 'before' ? t('p.med.foodBefore')
    : m.food === 'with' ? t('p.med.foodWith') : m.food === 'empty' ? t('p.med.foodEmpty') : t('p.med.foodNone');

  return (
    <Card className={`p-5 ${muted ? 'opacity-90' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${muted ? 'bg-slate-100' : 'bg-gradient-to-br from-indigo-500 to-violet-500 shadow-md shadow-indigo-200'}`}>
            <Pill className={`w-6 h-6 ${muted ? 'text-slate-400' : 'text-white'}`} />
          </span>
          <div className="min-w-0">
            <h3 className="text-2xl font-black text-slate-800 leading-tight break-words">{m.molecule}</h3>
            {m.brand && <p className="text-slate-500 mt-0.5">{t('p.med.writtenAs', { brand: m.brand })}</p>}
          </div>
        </div>
        <span className="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-lg font-black">{m.dose}</span>
      </div>

      {/* When to take it */}
      <div className="mt-4">
        {m.schedule.kind === 'slots' ? (
          <div className="grid grid-cols-3 gap-2">
            {SLOTS.map(slot => {
              const n = m.schedule.slots[slot];
              const s = SLOT_STYLE[slot];
              return (
                <div key={slot} className={`rounded-2xl border-2 px-2 py-3 text-center ${n ? `${s.bg} ${s.ring}` : 'bg-slate-50 border-slate-100'}`}>
                  <span className={`mx-auto w-10 h-10 rounded-full flex items-center justify-center ${n ? s.bubble : 'bg-slate-200'}`}><s.icon className={`w-5 h-5 ${n ? 'text-white' : 'text-slate-400'}`} /></span>
                  <p className={`mt-1.5 text-sm font-black ${n ? s.text : 'text-slate-400'}`}>{t(`p.med.${slot}` as const)}</p>
                  <p className={`text-base font-bold ${n ? 'text-slate-700' : 'text-slate-300'}`}>{n ? tn('p.med.dose', n) : '—'}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-lg font-bold text-slate-700 bg-slate-50 rounded-2xl px-4 py-3"><Clock className="w-5 h-5 text-slate-400 shrink-0" />{freq}</p>
        )}
      </div>

      <div className="mt-3 space-y-2">
        <p className={`flex items-start gap-2 text-lg rounded-2xl px-4 py-3 ${m.food ? 'bg-emerald-50 text-emerald-800 font-bold' : 'bg-slate-50 text-slate-500'}`}>
          {m.food ? <Utensils className="w-5 h-5 mt-0.5 shrink-0" /> : <ShieldQuestion className="w-5 h-5 mt-0.5 shrink-0" />}<span>{foodText}</span>
        </p>
        <div className="grid grid-cols-2 gap-2 text-base">
          <p className="bg-slate-50 rounded-2xl px-4 py-2.5"><span className="block text-sm font-bold text-slate-400">{t('p.med.howLong')}</span><span className="font-bold text-slate-700">{m.durationText || t('p.med.notWritten')}</span></p>
          <p className="bg-slate-50 rounded-2xl px-4 py-2.5"><span className="block text-sm font-bold text-slate-400">{t('p.med.prescribedOn')}</span><span className="font-bold text-slate-700">{fmtDate(m.date, locale, { day: 'numeric', month: 'short', year: 'numeric' })}</span></p>
        </div>
      </div>
    </Card>
  );
};

interface Props {
  planDate: string | null;
  meds: PatientMed[];
  earlier: PatientMed[];
}

const PatientMedicines: React.FC<Props> = ({ planDate, meds, earlier }) => {
  const { t, locale } = useI18n();
  return (
    <div>
      <PageTitle title={t('p.med.title')} sub={planDate ? t('p.med.sub', { date: fmtDate(planDate, locale) }) : undefined} />
      {meds.length === 0 ? (
        <Card className="p-8 text-center text-lg text-slate-500">{t('p.med.empty')}</Card>
      ) : (
        <div className="space-y-4">{meds.map((m, i) => <MedCard key={i} m={m} />)}</div>
      )}
      <p className="text-base text-slate-500 mt-5 text-center">{t('p.med.ask')}</p>

      {earlier.length > 0 && (
        <details className="mt-6 group">
          <summary className="cursor-pointer select-none text-xl font-black text-slate-700 bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-sm">
            {t('p.med.earlier')} ({earlier.length})
          </summary>
          <p className="text-slate-500 mt-3 mb-3 px-1">{t('p.med.earlierHint')}</p>
          <div className="space-y-4">{earlier.map((m, i) => <MedCard key={i} m={m} muted />)}</div>
        </details>
      )}
    </div>
  );
};

export default PatientMedicines;
