import React, { useMemo } from 'react';
import { Building2, Stethoscope, Plus, HeartHandshake, FileText } from 'lucide-react';
import type { ScannedPrescription } from '../../types';
import { useI18n } from '../../lib/i18n';
import type { VisitStory } from '../../lib/story';
import { Card, PageTitle, fmtDate } from './ui';

const PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];
const DAY = 86400000;

interface Props {
  visits: VisitStory[];
  openPage: (doc: ScannedPrescription, from: ScannedPrescription[]) => void;
}

const PatientJourneyView: React.FC<Props> = ({ visits, openPage }) => {
  const { t, tn, locale } = useI18n();

  const hospitals = useMemo(() => {
    const map = new Map<string, { name: string; uhid?: string; visits: number; first: number; last: number }>();
    visits.forEach(v => {
      const name = v.facility ?? '';
      if (!name) return;
      const cur = map.get(name);
      if (!cur) map.set(name, { name, uhid: v.uhid, visits: 1, first: v.ms, last: v.ms });
      else { cur.visits += 1; cur.first = Math.min(cur.first, v.ms); cur.last = Math.max(cur.last, v.ms); if (!cur.uhid && v.uhid) cur.uhid = v.uhid; }
    });
    return Array.from(map.values()).sort((a, b) => a.first - b.first);
  }, [visits]);
  const colorOf = (name?: string) => PALETTE[Math.max(hospitals.findIndex(h => h.name === name), 0) % PALETTE.length];

  const newestFirst = [...visits].reverse();

  return (
    <div>
      <PageTitle title={t('p.j.title')} sub={t('p.j.sub')} />

      {hospitals.length > 0 && (
        <section className="mb-7">
          <h2 className="text-xl font-black text-slate-800 mb-3">{t('p.j.hospitals')}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {hospitals.map(h => (
              <Card key={h.name} className="p-5 border-l-8" >
                <div style={{ borderColor: colorOf(h.name) }} className="-ml-5 pl-4 border-l-0">
                  <p className="flex items-start gap-2 text-lg font-black text-slate-800 leading-snug"><Building2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: colorOf(h.name) }} />{h.name}</p>
                  {h.uhid && (
                    <div className="mt-3 rounded-2xl bg-slate-50 px-4 py-3">
                      <p className="text-sm font-bold text-slate-400">{t('p.j.number')}</p>
                      <p className="text-xl font-black text-slate-800 tracking-wide break-all">{h.uhid}</p>
                    </div>
                  )}
                  <p className="text-slate-500 mt-3">{tn('p.n.visit', h.visits)} · {fmtDate(h.first, locale, { month: 'short', year: 'numeric' })}{h.first !== h.last ? ` – ${fmtDate(h.last, locale, { month: 'short', year: 'numeric' })}` : ''}</p>
                </div>
              </Card>
            ))}
          </div>
          <p className="text-base text-slate-500 mt-3">{t('p.j.bring')}</p>
        </section>
      )}

      {visits.length === 0 ? (
        <Card className="p-8 text-center text-lg text-slate-500">{t('p.j.empty')}</Card>
      ) : (
        <ol className="relative">
          {newestFirst.map((v, idx) => {
            const older = newestFirst[idx + 1];
            const gapDays = older ? Math.round((v.ms - older.ms) / DAY) : 0;
            const color = colorOf(v.facility);
            const isLatest = idx === 0;
            const isFirst = idx === newestFirst.length - 1;
            return (
              <li key={v.n} className="relative pl-12 pb-2">
                {/* the path */}
                {idx < newestFirst.length - 1 && <span aria-hidden className="absolute left-[19px] top-10 bottom-0 w-1 rounded-full bg-gradient-to-b from-slate-200 to-slate-100" />}
                <span aria-hidden className="absolute left-0 top-3 w-10 h-10 rounded-full border-4 border-white shadow-lg flex items-center justify-center text-white font-black" style={{ background: color }}>{v.n}</span>

                <Card className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <p className="text-2xl font-black text-slate-800">{fmtDate(v.ms, locale)}</p>
                    {isLatest && <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-sm font-black">{t('p.j.latest')}</span>}
                    {isFirst && <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-sm font-bold">{t('p.j.first')}</span>}
                  </div>
                  {v.facility && <p className="flex items-center gap-2 text-lg text-slate-700"><Building2 className="w-5 h-5 text-slate-400 shrink-0" />{v.facility}</p>}
                  {v.clinician && <p className="flex items-center gap-2 text-lg text-slate-500 mt-1"><Stethoscope className="w-5 h-5 text-slate-400 shrink-0" />{v.clinician}</p>}

                  {v.medicines.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {v.medicines.map((m, i) => (
                        <span key={i} className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-base font-bold ${m.isNew ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-200' : 'bg-indigo-50 text-indigo-700'}`}>
                          {m.isNew && <Plus className="w-4 h-4" />}{m.molecule} <span className="font-semibold opacity-70">{m.dose}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  {v.medicines.some(m => m.isNew) && <p className="text-sm text-emerald-700 font-bold mt-2">+ {t('p.j.started')}</p>}
                  {v.notRepeated.length > 0 && (
                    <p className="mt-3 text-base text-slate-500">
                      <span className="font-bold">{t('p.j.notRepeated')}: </span>{v.notRepeated.join(', ')}
                    </p>
                  )}

                  {v.therapy && (
                    <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-100 px-4 py-3 flex gap-3">
                      <HeartHandshake className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-black text-amber-700 uppercase tracking-wide">{t('p.j.advice')}</p>
                        <p className="text-lg text-slate-700 leading-snug">{v.therapy}</p>
                      </div>
                    </div>
                  )}

                  {v.documents.length > 0 && (
                    <div className="mt-4">
                      <p className="flex items-center gap-2 text-sm font-black text-slate-400 uppercase tracking-wide mb-2"><FileText className="w-4 h-4" />{t('p.j.pages')}</p>
                      <div className="flex gap-3 overflow-x-auto pb-1">
                        {v.documents.map(d => (
                          <button key={d.id} onClick={() => openPage(d, v.documents)} className="shrink-0 w-24 h-32 rounded-2xl overflow-hidden border-2 border-slate-100 bg-slate-100 hover:border-indigo-300 transition">
                            <img src={d.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover object-top" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>

                {older && gapDays > 0 && <p className="text-center text-sm font-bold text-slate-400 py-3">{t('p.j.daysLater', { n: gapDays })}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};

export default PatientJourneyView;
