import React, { useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import type { ScannedPrescription } from '../../types';
import { useI18n } from '../../lib/i18n';
import { DOC_TYPES, docTypeKey, documentType } from '../../lib/patientView';
import { Card, PageTitle, fmtDate } from './ui';

interface Props {
  docs: ScannedPrescription[];
  openPage: (doc: ScannedPrescription, from: ScannedPrescription[]) => void;
}

const PatientRecords: React.FC<Props> = ({ docs, openPage }) => {
  const { t, tn, locale } = useI18n();
  const [filter, setFilter] = useState<string>('all');

  const sorted = useMemo(() => [...docs].sort((a, b) => b.date.localeCompare(a.date)), [docs]);
  const present = useMemo(() => ['all', ...[...DOC_TYPES, 'other'].filter(ty => sorted.some(d => documentType(d.notes) === ty))], [sorted]);
  const visible = sorted.filter(d => filter === 'all' || documentType(d.notes) === filter);
  const groups = useMemo(() => {
    const map = new Map<string, ScannedPrescription[]>();
    visible.forEach(d => { if (!map.has(d.date)) map.set(d.date, []); map.get(d.date)!.push(d); });
    return Array.from(map.entries());
  }, [visible]);

  const label = (ty: string) => (ty === 'all' ? t('p.r.all') : t(docTypeKey(ty)));

  return (
    <div>
      <PageTitle title={t('p.r.title')} sub={t('p.r.sub')} />
      {sorted.length === 0 ? (
        <Card className="p-8 text-center"><FileText className="w-10 h-10 mx-auto text-slate-300 mb-3" /><p className="text-lg text-slate-500">{t('p.r.empty')}</p></Card>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-3 -mx-1 px-1">
            {present.map(ty => (
              <button key={ty} onClick={() => setFilter(ty)} className={`shrink-0 h-12 px-5 rounded-2xl text-base font-bold border-2 transition ${filter === ty ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-200' : 'bg-white border-slate-200 text-slate-600'}`}>
                {label(ty)}{ty === 'all' ? ` (${sorted.length})` : ''}
              </button>
            ))}
          </div>
          <p className="text-slate-400 mb-4">{t('p.r.tapToOpen')} · {tn('p.n.page', visible.length)}</p>

          <div className="space-y-7">
            {groups.map(([date, list]) => (
              <section key={date}>
                <h2 className="text-xl font-black text-slate-700 mb-3">{fmtDate(date, locale)}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {list.map(d => (
                    <button key={d.id} onClick={() => openPage(d, visible)} className="text-left rounded-3xl bg-white border-2 border-slate-100 shadow-md shadow-slate-200/60 overflow-hidden hover:border-indigo-300 hover:-translate-y-0.5 transition">
                      <div className="h-44 bg-slate-100 overflow-hidden">
                        <img src={d.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover object-top" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      </div>
                      <div className="p-3">
                        <p className="text-sm font-black uppercase tracking-wide text-indigo-600">{label(documentType(d.notes))}</p>
                        <p className="text-base font-bold text-slate-700 leading-snug line-clamp-2">{d.hospitalName || ''}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default PatientRecords;
