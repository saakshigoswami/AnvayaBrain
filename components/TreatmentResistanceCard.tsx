import React, { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, ChevronDown, ChevronUp, ExternalLink, Loader2 } from 'lucide-react';
import type { Patient } from '../types';
import type { ItemisedAssessment } from '../lib/clinicQuestions';
import { assessTreatmentResistance, type CriterionStatus, type TreatmentResistance } from '../lib/treatmentResistance';
import { fetchItemScores } from '../services/clinicItemsService';

const TONE: Record<TreatmentResistance['tone'], string> = {
  neutral: 'text-slate-800',
  amber: 'text-amber-800',
  red: 'text-rose-700',
  slate: 'text-slate-600',
};

const STATUS_LABEL: Record<CriterionStatus, string> = { met: 'Met', not_met: 'Not met', not_recorded: 'Not recorded' };
const STATUS_CHIP: Record<CriterionStatus, string> = {
  met: 'bg-indigo-600 text-white',
  not_met: 'bg-white text-slate-600 border border-slate-300',
  not_recorded: 'bg-slate-100 text-slate-500 border border-dashed border-slate-300',
};
const hatch = { backgroundImage: 'repeating-linear-gradient(45deg, #e2e8f0 0 4px, #f8fafc 4px 8px)' };

/** TRRIP: one segment per criterion. Filled = met, outlined = not met, hatched = not recorded. */
const CriteriaBar: React.FC<{ r: TreatmentResistance }> = ({ r }) => {
  const met = r.criteria.filter(c => c.status === 'met').length;
  const notMet = r.criteria.filter(c => c.status === 'not_met').length;
  const unknown = r.criteria.length - met - notMet;
  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={`${met} of ${r.criteria.length} criteria met, ${notMet} not met, ${unknown} not recorded`}>
        {r.criteria.map((c, i) => (
          <div key={i} title={`${c.label}: ${STATUS_LABEL[c.status]}`}
            className={`h-3 flex-1 rounded-sm ${c.status === 'met' ? 'bg-indigo-600' : c.status === 'not_met' ? 'bg-white border border-slate-300' : 'border border-dashed border-slate-300'}`}
            style={c.status === 'not_recorded' ? hatch : undefined} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-indigo-600" />{met} met</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-white border border-slate-300" />{notMet} not met</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm border border-dashed border-slate-300" style={hatch} />{unknown} not recorded</span>
        <span className="text-slate-400">Resistance needs every criterion met.</span>
      </div>
    </div>
  );
};

/** Maudsley: a 3–15 scale with its published bands, and the score range the records allow. */
const MsmGauge: React.FC<{ min: number; max: number }> = ({ min, max }) => {
  const pos = (v: number) => ((v - 3) / 12) * 100;
  const bands = [
    { label: 'Mild', from: 3, to: 6.5, cls: 'bg-slate-100' },
    { label: 'Moderate', from: 6.5, to: 10.5, cls: 'bg-amber-100' },
    { label: 'Severe', from: 10.5, to: 15, cls: 'bg-rose-100' },
  ];
  return (
    <div role="img" aria-label={`Maudsley score ${min === max ? min : `${min} to ${max}`} on a scale of 3 to 15`}>
      <div className="relative h-8 rounded-lg overflow-hidden flex">
        {bands.map(b => (
          <div key={b.label} className={`${b.cls} h-full flex items-end justify-center pb-0.5`} style={{ width: `${((b.to - b.from) / 12) * 100}%` }}>
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">{b.label}</span>
          </div>
        ))}
        <div className="absolute top-1 h-3 rounded-full bg-indigo-600"
          style={{ left: `calc(${pos(min)}% - 6px)`, width: `calc(${pos(max) - pos(min)}% + 12px)` }} />
      </div>
      <div className="relative h-4 text-[10px] text-slate-400 mt-1 font-mono" aria-hidden="true">
        {[[3, '3'], [6.5, '6|7'], [10.5, '10|11'], [15, '15']].map(([v, t], i) => (
          <span key={t as string} className="absolute" style={{ left: `${pos(v as number)}%`, transform: i === 0 ? 'none' : i === 3 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{t}</span>
        ))}
      </div>
    </div>
  );
};

const TreatmentResistanceCard: React.FC<{ patient: Patient }> = ({ patient }) => {
  const [items, setItems] = useState<ItemisedAssessment[] | undefined>(undefined);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    fetchItemScores([patient.id])
      .then(r => { if (!cancelled) { setItems(r.items[patient.id]); setState(r.loaded ? 'ready' : 'unavailable'); } })
      .catch(() => { if (!cancelled) setState('unavailable'); });
    return () => { cancelled = true; };
  }, [patient.id]);

  const r = useMemo(() => assessTreatmentResistance(patient, items), [patient, items]);
  const hasDetail = r.criteria.length > 0 || !!r.msm;

  return (
    <section className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-100 clinical-shadow" aria-labelledby={`tr-${patient.id}`}>
      <div className="flex flex-col gap-2 mb-4">
        <h3 id={`tr-${patient.id}`} className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center">
          <ShieldAlert className="w-4 h-4 mr-2" /> Treatment resistance
        </h3>
        <span className="text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-100 rounded-full px-3 py-1 self-start">
          Published criteria · for the clinician to confirm
        </span>
      </div>

      {state === 'loading' ? (
        <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Checking the records…</p>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-500">{r.definition}</p>
            <p className={`text-base font-bold mt-1 leading-snug ${TONE[r.tone]}`}>{r.verdict}</p>
          </div>

          {r.kind === 'trrip' && <CriteriaBar r={r} />}
          {r.kind === 'msm' && r.msm && <MsmGauge min={r.msm.min} max={r.msm.max} />}
          {r.kind === 'none' && <div className="h-3 rounded-sm border border-dashed border-slate-300" style={hatch} aria-hidden="true" />}

          {state === 'unavailable' && r.kind === 'trrip' && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              Item-level scale answers could not be loaded, so the symptom-severity criterion shows as not recorded.
            </p>
          )}

          {hasDetail && (
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded">
              {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {open ? 'Hide' : 'Show'} {r.kind === 'msm' ? 'how the score was built' : `the ${r.criteria.length} criteria`}
            </button>
          )}

          {open && r.kind === 'trrip' && (
            <ul className="space-y-2">
              {r.criteria.map((c, i) => (
                <li key={i} className="flex flex-col sm:flex-row sm:items-start gap-2 p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                  <span className={`shrink-0 self-start text-[10px] font-bold uppercase tracking-widest rounded-full px-2.5 py-1 ${STATUS_CHIP[c.status]}`}>{STATUS_LABEL[c.status]}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800">{c.label}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{c.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {open && r.kind === 'msm' && r.msm && (
            <ul className="space-y-2">
              {r.msm.parts.map((x, i) => (
                <li key={i} className="p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-slate-800">{x.label}</p>
                    <span className="text-xs font-mono font-bold text-slate-700 shrink-0">
                      {x.min === x.max ? x.min : `${x.min}–${x.max}`} <span className="text-slate-400">/ {x.outOf}</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{x.detail}</p>
                </li>
              ))}
            </ul>
          )}

          {r.notes.map((n, i) => <p key={i} className="text-xs text-slate-500">{n}</p>)}

          <p className="text-xs text-slate-500">
            Not a diagnosis: this shows how far the records meet a published definition.
            {r.source && (
              <> Source: <a href={r.source.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline inline-flex items-center gap-0.5">{r.source.title}<ExternalLink className="w-3 h-3" /></a></>
            )}
          </p>
        </div>
      )}
    </section>
  );
};

export default TreatmentResistanceCard;
