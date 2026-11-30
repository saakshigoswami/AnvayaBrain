import React, { useEffect, useMemo, useState } from 'react';
import {
  Play, Pause, ChevronLeft, ChevronRight, X, Pill, FileText, MapPin, Stethoscope, Scale, Activity,
  AlertTriangle, CheckCircle2, CircleDashed, HelpCircle, Building2, ArrowRight, Plus,
} from 'lucide-react';
import type { Patient, ScannedPrescription } from '../types';
import type { MessageKey } from '../locales/en';
import PatientDocuments, { PaperTrail } from './PatientDocuments';
import { ADEQUATE_TRIAL_DAYS, buildTrials, findCareGaps, isPsychosisDiagnosis, summariseFacilities, toMs, trripCriteria } from '../lib/journey';
import { buildSummary, buildVisits } from '../lib/story';
import { useI18n } from '../lib/i18n';

const DAY = 86400000;
const MISSING = 'Facility not recorded'; // internal lane key; shown translated
const PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];
const LABEL_W = 'w-56';
const LABEL_OFFSET = '14.75rem'; // label column (14rem) + gap (0.75rem)


interface Tick { ms: number; label: string }

/** Month ticks for long spans, weekly ticks for short ones, thinned so labels never collide. */
function makeTicks(minMs: number, maxMs: number, locale: string): Tick[] {
  const days = (maxMs - minMs) / DAY;
  const out: Tick[] = [];
  if (days <= 75) {
    for (let t = minMs; t <= maxMs; t += 7 * DAY) out.push({ ms: t, label: new Date(t).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) });
  } else {
    const step = days <= 420 ? 1 : days <= 900 ? 3 : 6;
    const d = new Date(minMs);
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    if (d.getTime() < minMs) d.setMonth(d.getMonth() + 1);
    
    let lastYear = -1;
    while (d.getTime() <= maxMs) {
      const month = d.toLocaleDateString(locale, { month: 'short' });
      const year = d.getFullYear();
      // Show year on every Jan, and whenever it changes from the previous tick.
      const showYear = year !== lastYear || out.length === 0;
      out.push({ ms: d.getTime(), label: showYear ? `${month} ’${String(year).slice(2)}` : month });
      lastYear = year;
      d.setMonth(d.getMonth() + step);
    }
  }
  return out;
}

const STATUS_KEY: Record<string, MessageKey> = {
  met: 'crit.status.met',
  'not met': 'crit.status.notMet',
  unclear: 'crit.status.unclear',
  'not assessed': 'crit.status.notAssessed',
  'cannot assess': 'crit.status.cannotAssess',
};

const STATUS_STYLE: Record<string, { cls: string; icon: React.ElementType }> = {
  met: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-100', icon: CheckCircle2 },
  'not met': { cls: 'bg-rose-50 text-rose-700 border-rose-100', icon: AlertTriangle },
  unclear: { cls: 'bg-amber-50 text-amber-700 border-amber-100', icon: HelpCircle },
  'not assessed': { cls: 'bg-amber-50 text-amber-700 border-amber-100', icon: CircleDashed },
  'cannot assess': { cls: 'bg-slate-100 text-slate-600 border-slate-200', icon: CircleDashed },
};

const calcAge = (dob: string) => {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  return Math.floor((Date.now() - d.getTime()) / (365.25 * DAY));
};

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`bg-white rounded-3xl border border-slate-100 clinical-shadow ${className}`}>{children}</div>
);

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{children}</p>
);

// A row on the shared axis: label on the left, track on the right.
const Row: React.FC<{ label: React.ReactNode; height?: string; children: React.ReactNode }> = ({ label, height = 'h-10', children }) => (
  <div className="flex items-center gap-3">
    <div className={`${LABEL_W} shrink-0 pr-2`}>{label}</div>
    <div className={`relative flex-1 ${height}`}>{children}</div>
  </div>
);
const BandTitle: React.FC<{ icon: React.ElementType; children: React.ReactNode }> = ({ icon: Icon, children }) => (
  <div className="flex items-center gap-2 pt-6 pb-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
    <Icon className="w-3 h-3" /> {children}
  </div>
);

const PatientJourney: React.FC<{ patient: Patient }> = ({ patient }) => {
  const { t: tx, tn, locale } = useI18n();
  const genderLabel = (g: string) => (/^f/i.test(g) ? tx('gender.female') : /^m/i.test(g) ? tx('gender.male') : g ? tx('gender.other') : '');
  const fmt = (ms: number) => new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtShort = (ms: number) => new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  const fmtLong = (ms: number) => new Date(ms).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const visits = useMemo(() => buildVisits(patient), [patient]);
  const trials = useMemo(() => buildTrials(patient.medicationHistory), [patient.medicationHistory]);
  const facilitySummary = useMemo(() => summariseFacilities(patient.clinicalJourney), [patient.clinicalJourney]);
  const gaps = useMemo(() => findCareGaps(patient.clinicalJourney), [patient.clinicalJourney]);
  const summary = useMemo(() => buildSummary(patient, visits, trials, tx, tn), [patient, visits, trials, tx, tn]);
  const docs = patient.prescriptions ?? [];
  const scores = patient.scaleScores ?? [];
  const weights = patient.biomarkers?.weight ?? [];

  const [sel, setSel] = useState(visits.length ? visits.length - 1 : 0);
  const [playing, setPlaying] = useState(false);
  const [openDoc, setOpenDoc] = useState<ScannedPrescription | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (sel >= visits.length - 1) { setPlaying(false); return; }
    const id = setTimeout(() => setSel(sel + 1), 2600);
    return () => clearTimeout(id);
  }, [playing, sel, visits.length]);

  // One shared time window for every band.
  const allMs = [
    ...visits.map(v => v.ms),
    ...trials.flatMap(t => t.courses.flatMap(c => [c.startMs, c.endMs])),
    ...docs.map(d => toMs(d.date)),
    ...scores.map(s => toMs(s.date)),
    ...weights.map(w => toMs(w.date)),
    ...(patient.clinicalJourney ?? []).flatMap(j => [toMs(j.date), j.endDate ? toMs(j.endDate) : NaN]),
  ].filter(n => !Number.isNaN(n));

  if (!allMs.length) {
    return (
      <Card className="p-12 text-center text-slate-400 border-dashed">
        <MapPin className="w-10 h-10 mx-auto mb-4" />
        <p className="font-bold text-slate-600">{tx('j.none')}</p>
        <p className="text-sm mt-1">{tx('j.noneHint')}</p>
      </Card>
    );
  }

  const rawMin = Math.min(...allMs);
  const rawMax = Math.max(...allMs);
  const pad = Math.max((rawMax - rawMin) * 0.05, 7 * DAY);
  const minMs = rawMin - pad;
  const maxMs = rawMax + pad;
  const span = maxMs - minMs;
  const pos = (ms: number) => ((ms - minMs) / span) * 100;
  const ticks = makeTicks(minMs, maxMs, locale);

  // Lanes come from where each visit happened.
  const laneNames = Array.from(new Set(visits.map(v => v.facility ?? MISSING)));
  const lanes = laneNames.map((name, i) => {
    const stays = (patient.clinicalJourney ?? []).filter(j => j.facility === name);
    return { name, color: PALETTE[i % PALETTE.length], uhid: stays.find(j => j.facilityUhid)?.facilityUhid ?? visits.find(v => v.facility === name)?.uhid, stays };
  });
  const colorOf = (facility?: string) => lanes.find(l => l.name === (facility ?? MISSING))?.color ?? '#94a3b8';

  const visit = visits[Math.min(sel, Math.max(visits.length - 1, 0))];
  const age = calcAge(patient.dob);
  const showCriteria = isPsychosisDiagnosis(patient);
  const criteria = showCriteria ? trripCriteria(trials, tx) : [];
  const metCount = criteria.filter(c => c.status === 'met').length;

  const scaleNames = Array.from(new Set(scores.map(s => s.scale))).slice(0, 2);
  const sortedWeights = [...weights].sort((a, b) => a.date.localeCompare(b.date));

  const step = (delta: number) => { setPlaying(false); setSel(Math.min(Math.max(sel + delta, 0), visits.length - 1)); };
  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (sel >= visits.length - 1) setSel(0);
    setPlaying(true);
  };

  const medianGap = useMemo(() => {
    if (gaps.length === 0) return 0;
    const sorted = gaps.map(g => g.days).sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }, [gaps]);

  const longestGap = useMemo(() => {
    if (gaps.length === 0) return 0;
    return Math.max(...gaps.map(g => g.days));
  }, [gaps]);

  const lastVisit = visits[visits.length - 1];

  const handleTrialClick = (ms: number) => {
    const visit = visits.find(v => v.ms === ms);
    if (visit && visit.documents.length > 0) {
      const doc = visit.documents.find(d => (d.notes ?? '').toLowerCase().includes('prescription')) ?? visit.documents[0];
      setOpenDoc(doc);
      setImgFailed(false);
    } else {
      // Fallback: look for any prescription on this day
      const dStr = new Date(ms).toISOString().split('T')[0];
      const doc = (patient.prescriptions ?? []).find(d => d.date.startsWith(dStr));
      if (doc) {
        setOpenDoc(doc);
        setImgFailed(false);
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Summary Card */}
      <Card className="p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <h3 className="text-3xl font-black text-slate-800 tracking-tight">{patient.name}</h3>
            <span className="text-slate-400 text-lg font-medium">
              {age} M · {patient.diagnosis}
            </span>
            <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-bold tracking-wider">
              {patient.id}
            </span>
            {lanes.length > 1 && (
              <span className="px-3 py-1 bg-orange-50 text-orange-700 rounded-lg text-[11px] font-bold tracking-wider">
                {lanes.length} hospital numbers, no shared identifier
              </span>
            )}
          </div>
        </div>

        <p className="text-slate-600 text-lg font-medium mb-8">
          {age}M with {patient.diagnosis}, {trials.length} medication trials across {visits.length} visits
        </p>

        <div className="grid grid-cols-3 md:grid-cols-6 gap-8 pt-6 border-t border-slate-100">
          <div>
            <Label>Under Care</Label>
            <p className="text-xl font-black text-slate-800 mt-1">
              {Math.floor((rawMax - rawMin) / DAY)} <span className="text-sm font-bold text-slate-500">days</span>
            </p>
          </div>
          <div>
            <Label>Visits</Label>
            <p className="text-xl font-black text-slate-800 mt-1">{visits.length}</p>
          </div>
          <div>
            <Label>Median Gap</Label>
            <p className="text-xl font-black text-slate-800 mt-1">
              {medianGap} <span className="text-sm font-bold text-slate-500">d</span>
            </p>
          </div>
          <div>
            <Label>Longest Gap</Label>
            <p className="text-xl font-black text-slate-800 mt-1">
              {longestGap} <span className="text-sm font-bold text-slate-500">d</span>
            </p>
          </div>
          <div>
            <Label>Drug Trials</Label>
            <p className="text-xl font-black text-slate-800 mt-1">{trials.length}</p>
          </div>
          <div>
            <Label>Pages in Record</Label>
            <p className="text-xl font-black text-slate-800 mt-1">{docs.length}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Regimen Card */}
        <Card className="p-6">
          <h4 className="text-sm font-black text-slate-800 uppercase tracking-[0.2em] mb-6">Regimen at the last visit</h4>
          <div className="overflow-hidden">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-50">
                  <th className="pb-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Written As</th>
                  <th className="pb-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Molecule</th>
                  <th className="pb-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Dose</th>
                  <th className="pb-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Since</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {lastVisit?.medicines.map((m, i) => {
                  const trial = trials.find(t => t.name.toLowerCase() === m.molecule.toLowerCase());
                  const firstCourse = trial?.courses[0];
                  const sinceVisit = visits.findIndex(v => v.ms === firstCourse?.startMs) + 1;
                  return (
                    <tr key={i} className="group hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 text-sm font-medium text-slate-800">{m.brand || m.molecule}</td>
                      <td className="py-4 text-sm font-medium text-indigo-600">{m.molecule}</td>
                      <td className="py-4 text-sm font-medium text-slate-600">{m.dose} · {m.frequency}</td>
                      <td className="py-4 text-sm font-medium text-slate-400 text-right">visit {sinceVisit || 1}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Facilities Card */}
        <Card className="p-6">
          <h4 className="text-sm font-black text-slate-800 uppercase tracking-[0.2em] mb-6">Facilities and their hospital numbers</h4>
          <div className="space-y-4">
            <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 pb-3">
              <span>Facility</span>
              <span>Visits</span>
            </div>
            {lanes.map((l, i) => (
              <div key={i} className="flex justify-between items-center group">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-sm" style={{ background: l.color }} />
                  <div>
                    <p className="text-sm font-black text-slate-700 uppercase">{l.name === MISSING ? "External Record" : l.name}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{l.uhid || "No hospital ID recorded"}</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-slate-600 group-hover:text-indigo-600 transition-colors">{visits.filter(v => (v.facility ?? MISSING) === l.name).length}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <p className="text-xs text-slate-400 font-medium italic mt-4">
        Synthetic records, generated for this prototype. No real patient appears here. Derived figures — trial length, adequacy, care gaps — are computed from the dates and doses in the records and from nothing else.
      </p>
      
      {/* Paper Trail Plot */}
      <PaperTrail documents={docs} onOpen={(d) => { setOpenDoc(d); setImgFailed(false); }} />

      {/* Medication Trials Timeline */}
      <Card className="p-8">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h4 className="text-xl font-black text-slate-800 tracking-tight">Medication trials</h4>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-slate-500">Bar length is days on the drug.</p>
            <p className="text-xs font-bold text-slate-400">The mark is six weeks, the point a trial becomes adequate.</p>
          </div>
        </div>

        <div className="relative mt-12 pb-12 overflow-x-auto">
          <div className="min-w-[800px]">
            {/* Date axis */}
            <div className="flex gap-4 mb-4 border-b border-slate-100 pb-2">
              <div className="w-48 shrink-0" />
              <div className="relative flex-1 h-6">
                {ticks.map(t => (
                  <span key={t.ms} className="absolute -translate-x-1/2 text-[10px] font-bold text-slate-400 uppercase tracking-widest" style={{ left: `${pos(t.ms)}%` }}>
                    {t.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-6 relative">
              {/* Vertical Gridlines */}
              <div className="absolute top-0 bottom-0 right-0 pointer-events-none" style={{ left: '13rem' }}>
                {ticks.map(t => <i key={t.ms} className="absolute top-0 bottom-0 w-px bg-slate-50" style={{ left: `${pos(t.ms)}%` }} />)}
              </div>

              {trials.map((t, idx) => {
                const color = t.days >= ADEQUATE_TRIAL_DAYS ? '#10b981' : '#f59e0b';
                const statusColor = t.days >= ADEQUATE_TRIAL_DAYS ? '#10b981' : t.days > 20 ? '#d97706' : '#be123c';
                return (
                  <div key={idx} className="flex gap-4 group">
                    <div className="w-48 shrink-0">
                      <p className="text-sm font-black text-slate-800 leading-tight">{t.name}</p>
                      <p className="text-[10px] font-bold text-slate-400 mt-0.5">{t.dosages[0]}</p>
                    </div>
                    <div className="relative flex-1 h-8 flex items-center">
                      {t.courses.map((c, ci) => (
                        <button 
                             key={ci} 
                             onClick={() => handleTrialClick(c.startMs)}
                             className="absolute h-6 rounded shadow-sm flex items-center justify-center transition-all hover:scale-[1.05] hover:z-10 cursor-pointer border-none outline-none group/bar" 
                             style={{ 
                               left: `${pos(c.startMs)}%`, 
                               width: `${Math.max(pos(c.endMs) - pos(c.startMs), 1)}%`, 
                               background: statusColor,
                               boxShadow: `0 4px 12px ${statusColor}33`
                             }}>
                           <span className="text-[10px] font-black text-white px-2 whitespace-nowrap overflow-hidden">{t.days} d</span>
                           {/* 6 week mark */}
                           <div className="absolute top-[-4px] bottom-[-4px] w-px border-l border-white/50 border-dotted pointer-events-none" 
                                style={{ left: `${(ADEQUATE_TRIAL_DAYS * DAY / (c.endMs - c.startMs)) * 100}%` }} />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-4 mt-10 ml-52">
               <div className="flex items-center gap-2">
                 <div className="w-3 h-3 rounded bg-emerald-500" />
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Response</span>
               </div>
               <div className="flex items-center gap-2">
                 <div className="w-3 h-3 rounded bg-orange-600" />
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Partial</span>
               </div>
               <div className="flex items-center gap-2">
                 <div className="w-3 h-3 rounded bg-rose-700" />
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No response</span>
               </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Symptoms & Weight Chart */}
      <Card className="p-8">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h4 className="text-xl font-black text-slate-800 tracking-tight">What the numbers did</h4>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-slate-500">Same axis as above, so a change of drug</p>
            <p className="text-xs font-bold text-slate-400">can be read against what followed it.</p>
          </div>
        </div>

        <div className="relative mt-8 pb-8 overflow-x-auto">
          <div className="min-w-[800px]">
            {/* Date axis */}
            <div className="flex gap-4 mb-4 border-b border-slate-100 pb-2">
              <div className="w-48 shrink-0" />
              <div className="relative flex-1 h-6">
                {ticks.map(t => (
                  <span key={t.ms} className="absolute -translate-x-1/2 text-[10px] font-bold text-slate-400 uppercase tracking-widest" style={{ left: `${pos(t.ms)}%` }}>
                    {t.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-12 relative">
              {/* Vertical Gridlines */}
              <div className="absolute top-0 bottom-0 right-0 pointer-events-none" style={{ left: '13rem' }}>
                {ticks.map(t => <i key={t.ms} className="absolute top-0 bottom-0 w-px bg-slate-50" style={{ left: `${pos(t.ms)}%` }} />)}
              </div>

              {/* Symptom Scale Chart */}
              {scaleNames.map((name, idx) => {
                const pts = scores.filter(s => s.scale === name).sort((a, b) => a.date.localeCompare(b.date));
                const vals = pts.map(p => p.score);
                const lo = Math.min(...vals);
                const hi = Math.max(...vals);
                const first = vals[0];
                const last = vals[vals.length - 1];
                const y = (v: number) => 40 - ((v - lo) / Math.max(hi - lo, 1)) * 30;
                return (
                  <div key={name} className="flex gap-4">
                    <div className="w-48 shrink-0">
                      <p className="text-sm font-black text-slate-800 leading-tight">{name}</p>
                      <p className="text-[10px] font-bold text-slate-400 mt-1">{first} → {last} · {last < first ? "partial response" : "no response"}</p>
                    </div>
                    <div className="relative flex-1 h-24">
                       <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
                          <polyline 
                            points={pts.map(p => `${pos(toMs(p.date))},${y(p.score)}`).join(' ')} 
                            fill="none" 
                            stroke="#6366f1" 
                            strokeWidth="2" 
                            vectorEffect="non-scaling-stroke"
                          />
                          {pts.map((p, i) => (
                            <circle key={i} cx={pos(toMs(p.date))} cy={y(p.score)} r="4" fill="#6366f1" className="cursor-help shadow-lg" />
                          ))}
                       </svg>
                    </div>
                  </div>
                );
              })}

              {/* Weight Chart */}
              {sortedWeights.length > 0 && (() => {
                const vals = sortedWeights.map(w => w.value);
                const lo = Math.min(...vals);
                const hi = Math.max(...vals);
                const first = vals[0];
                const last = vals[vals.length - 1];
                const y = (v: number) => 40 - ((v - lo) / Math.max(hi - lo, 0.1)) * 30;
                return (
                  <div className="flex gap-4">
                    <div className="w-48 shrink-0">
                      <p className="text-sm font-black text-slate-800 leading-tight">Weight</p>
                      <p className="text-[10px] font-bold text-slate-400 mt-1">{(last - first).toFixed(1)} kg over {Math.floor((rawMax - rawMin) / DAY)} days</p>
                    </div>
                    <div className="relative flex-1 h-24">
                       <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
                          <polyline 
                            points={sortedWeights.map(w => `${pos(toMs(w.date))},${y(w.value)}`).join(' ')} 
                            fill="none" 
                            stroke="#d97706" 
                            strokeWidth="2" 
                            vectorEffect="non-scaling-stroke"
                          />
                          {sortedWeights.map((w, i) => (
                            <circle key={i} cx={pos(toMs(w.date))} cy={y(w.value)} r="4" fill="#d97706" className="cursor-help shadow-lg" />
                          ))}
                       </svg>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </Card>

      {/* The story, one visit at a time */}
      {visit && (
        <Card className="p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h4 className="text-lg font-bold text-slate-800">{tx('j.story.title')}</h4>
              <p className="text-xs text-slate-500 mt-0.5">{tx('j.story.hint')}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => step(-1)} disabled={sel === 0} className="p-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30" aria-label={tx('j.prev')}><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={togglePlay} className="flex items-center px-4 py-2 rounded-full bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition">
                {playing ? <Pause className="w-3.5 h-3.5 mr-1.5" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}{playing ? tx('j.pause') : tx('j.play')}
              </button>
              <button onClick={() => step(1)} disabled={sel >= visits.length - 1} className="p-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30" aria-label={tx('j.next')}><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>

          {/* Visit chips */}
          <div className="flex gap-2 overflow-x-auto pb-3 -mx-1 px-1">
            {visits.map(v => (
              <button
                key={v.n}
                onClick={() => { setPlaying(false); setSel(v.n - 1); }}
                className={`shrink-0 px-3 py-2 rounded-2xl border text-left transition ${sel === v.n - 1 ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-slate-300'}`}
              >
                <span className="flex items-center text-[10px] font-black uppercase tracking-widest text-slate-400"><i className="w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(v.facility) }} />{tx('j.visitN', { n: v.n })}</span>
                <span className="block text-xs font-bold text-slate-700 mt-0.5">{fmtShort(v.ms)} ’{String(new Date(v.ms).getFullYear()).slice(2)}</span>
              </button>
            ))}
          </div>

          <div key={visit.n} className="mt-3 grid md:grid-cols-5 gap-6 animate-in fade-in duration-300">
            <div className="md:col-span-3 space-y-5">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600">{tx('j.visitOf', { n: visit.n, total: visits.length })}</p>
                <h5 className="text-xl font-black text-slate-800 mt-1">{fmtLong(visit.ms)}</h5>
                <p className="flex items-center text-sm text-slate-600 mt-2">
                  <Building2 className="w-4 h-4 mr-2 text-slate-400 shrink-0" />
                  <span><b>{visit.facility ?? tx('j.facilityMissing')}</b>{visit.uhid ? ` · ${tx('j.hospitalNo', { no: visit.uhid })}` : ''}</span>
                </p>
                {visit.clinician && (
                  <p className="flex items-center text-sm text-slate-500 mt-1"><Stethoscope className="w-4 h-4 mr-2 text-slate-400 shrink-0" />{visit.clinician}</p>
                )}
              </div>

              {(visit.notes || visit.diagnosis) && (
                <div className="bg-slate-50 rounded-2xl p-4">
                  <Label>{tx('j.recordSays')}</Label>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{visit.notes || tx('j.noNotes')}</p>
                  <p className="text-xs text-slate-500 mt-2">{tx('j.dxWritten', { dx: visit.diagnosis })}</p>
                  {visit.therapy && <p className="text-xs text-slate-500 mt-1">{tx('j.advice', { text: visit.therapy })}</p>}
                </div>
              )}

              <div>
                <Label>{tx('j.prescribedHere')}</Label>
                {visit.medicines.length === 0 ? (
                  <p className="text-sm text-slate-400 mt-2">{tx('j.noMedsVisit')}</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2 mt-2">
                    {visit.medicines.map((m, i) => (
                      <div key={i} className="flex items-start p-3 rounded-2xl border border-slate-200 bg-white">
                        <div className="w-7 h-7 bg-indigo-50 rounded-lg flex items-center justify-center mr-3 shrink-0"><Pill className="w-3.5 h-3.5 text-indigo-600" /></div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-800 flex items-center flex-wrap gap-x-2">
                            {m.molecule}
                            {m.isNew && <span className="inline-flex items-center text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded"><Plus className="w-2.5 h-2.5 mr-0.5" />{tx('j.new')}</span>}
                          </p>
                          <p className="text-xs text-slate-500">{m.dose} · {m.frequency}{m.duration ? ` · ${m.duration}` : ''}</p>
                          {m.brand && <p className="text-[10px] text-slate-400">{tx('j.writtenAs', { brand: m.brand })}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {visit.notRepeated.length > 0 && (
                  <p className="text-xs text-slate-500 mt-3 flex items-center flex-wrap gap-1.5">
                    <ArrowRight className="w-3 h-3" /> {tx('j.notRepeated')}
                    {visit.notRepeated.map(n => <b key={n} className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">{n}</b>)}
                  </p>
                )}
                <div className="mt-4">
                  <Label>{tx('j.everything', { n: trials.filter(t => t.startMs <= visit.ms).length })}</Label>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {trials.filter(t => t.startMs <= visit.ms).map(t => {
                      const onThisVisit = visit.medicines.some(m => m.molecule.toLowerCase() === t.name.toLowerCase());
                      return (
                        <span key={t.name} className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${onThisVisit ? "bg-indigo-50 text-indigo-700 border-indigo-100" : "bg-slate-50 text-slate-400 border-slate-100"}`} title={onThisVisit ? tx('j.writtenNow') : tx('j.writtenEarlier')}>
                          {t.name}
                        </span>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5">{tx('j.everythingLegend')}</p>
                </div>
              </div>
            </div>

            <div className="md:col-span-2 space-y-4">
              {(visit.scale || visit.weight) && (
                <div className="grid grid-cols-2 gap-3">
                  {visit.scale && (
                    <div className="bg-slate-50 rounded-2xl p-4">
                      <Label>{visit.scale.name}</Label>
                      <p className="text-2xl font-black text-slate-800 mt-1">{visit.scale.score}</p>
                      <p className="text-[11px] text-slate-500">
                        {visit.scale.previous !== undefined ? tx('j.was', { n: visit.scale.previous }) : tx('j.firstReading')}{visit.scale.severity ? ` · ${visit.scale.severity}` : ''}
                      </p>
                    </div>
                  )}
                  {visit.weight && (
                    <div className="bg-slate-50 rounded-2xl p-4">
                      <Label>{tx('j.weight')}</Label>
                      <p className="text-2xl font-black text-slate-800 mt-1">{visit.weight.value}<span className="text-xs font-bold text-slate-400"> kg</span></p>
                      <p className="text-[11px] text-slate-500">{visit.weight.previous !== undefined ? tx('j.wasKg', { n: visit.weight.previous }) : tx('j.firstReading')}</p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <Label>{tx('j.pagesFromDay')}</Label>
                {visit.documents.length === 0 ? (
                  <p className="text-sm text-slate-400 mt-2">{tx('j.noPagesDay')}</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    {visit.documents.map(d => (
                      <button key={d.id} onClick={() => { setOpenDoc(d); setImgFailed(false); }} className="text-left rounded-2xl border border-slate-200 overflow-hidden hover:border-indigo-300 hover:shadow-md transition">
                        <div className="h-28 bg-slate-100 overflow-hidden">
                          <img src={d.imageUrl} alt={tx('j.scannedPage')} loading="lazy" className="w-full h-full object-cover object-top" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                        </div>
                        <p className="px-3 py-2 text-[10px] font-black uppercase tracking-widest text-indigo-600 truncate">
                          {(d.notes?.match(/Document type:\s*([A-Za-z_ -]+)/i)?.[1] ?? tx('j.docDefault')).trim()}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Criteria: only for psychosis diagnoses, every row always shown */}
      {showCriteria && (
        <Card className="p-6 md:p-8">
          <h4 className="text-lg font-bold text-slate-800">{tx('crit.title')}</h4>
          <p className="text-xl font-black text-slate-800 mt-1">{tx('crit.metCount', { met: metCount })} — <span className="text-slate-500 font-semibold">{tx('crit.notDx')}</span></p>
          <p className="text-xs text-slate-500 mt-1 mb-4">{tx('crit.hint')}</p>
          <div className="space-y-2">
            {criteria.map(c => {
              const s = STATUS_STYLE[c.status];
              return (
                <div key={c.label} className={`p-4 rounded-2xl border ${s.cls}`}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold">{c.label}</p>
                    <span className="flex items-center text-[10px] font-black uppercase tracking-widest shrink-0"><s.icon className="w-3 h-3 mr-1" />{tx(STATUS_KEY[c.status])}</span>
                  </div>
                  <p className="text-xs mt-1 opacity-90">{c.detail}</p>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 mt-4">{tx('crit.source')} Howes et al., Am J Psychiatry 2017 (TRRIP consensus), doi:10.1176/appi.ajp.2016.16050503.</p>
        </Card>
      )}

      {/* Page viewer */}
      {openDoc && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOpenDoc(null)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <p className="font-bold text-slate-800">{openDoc.hospitalName || tx('j.scannedPage')}</p>
                <p className="text-xs text-slate-500">{fmt(toMs(openDoc.date))}{openDoc.doctorName ? ` · ${openDoc.doctorName}` : ''}</p>
              </div>
              <button onClick={() => setOpenDoc(null)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400" aria-label={tx('j.viewer.close')}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid md:grid-cols-2 flex-1 overflow-auto">
              <div className="bg-slate-900 p-4 flex items-start justify-center min-h-[240px] overflow-auto">
                {imgFailed ? (
                  <p className="text-slate-400 text-sm text-center mt-12">{tx('j.viewer.noImage')}</p>
                ) : (
                  <img src={openDoc.imageUrl} alt={tx('j.scannedPage')} className="max-w-full" onError={() => setImgFailed(true)} />
                )}
              </div>
              <div className="p-6 space-y-4 overflow-auto">
                {openDoc.items.length > 0 && (
                  <div>
                    <Label>{tx('j.viewer.meds')}</Label>
                    {openDoc.items.map((it, i) => <p key={i} className="text-sm text-slate-700 mt-1">{it.name} {it.dosage} {it.frequency} {it.duration}</p>)}
                  </div>
                )}
                {openDoc.rawText && (
                  <div>
                    <Label>{tx('j.viewer.text')}</Label>
                    <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans mt-1">{openDoc.rawText}</pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientJourney;
