import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlaskConical, ExternalLink, Loader2, ChevronRight, BookOpen, Users, Wind, Magnet, Pill, ScanSearch,
  CheckCircle2, XCircle, HelpCircle, AlertTriangle, TrendingDown, CalendarDays, Building2, Target, Microscope,
  Send, Clock, Eye, Ban, X,
  type LucideIcon,
} from 'lucide-react';
import type { Patient, ResearchReferralStatus } from '../types';
import type { ItemsByPatient } from '../lib/clinicQuestions';
import { medClass, medicineSpans, series } from '../lib/clinicQuestions';
import { assessTreatmentResistance, type CriterionStatus } from '../lib/treatmentResistance';
import { RESEARCH_LIBRARY, screenPatient, type ResearchEntry, type StudyMatch } from '../lib/researchLibrary';
import { fetchItemScores } from '../services/clinicItemsService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

// Research Corner: patients whose records suggest treatment resistance or non-response, screened against published
// studies and the trial registry. Screening only: every criterion shows met / not met / not recorded with the record
// behind it. Not a recommendation, and not a prescription.

// Visual identity for each library entry. Every fact shown here is taken from the entry's own published citation or
// population text in lib/researchLibrary.ts; nothing is added.
const LOOK: Record<string, { icon: LucideIcon; tile: string; ring: string; bar: string; setting?: string; sample?: string; compare?: { a: string; av: number; b: string; bv: number } }> = {
  'sky-melancholia': { icon: Wind, tile: 'bg-sky-100 text-sky-700', ring: 'border-sky-100', bar: 'from-sky-400 to-indigo-400', setting: 'NIMHANS, Bengaluru' },
  'rtms-oreardon': { icon: Magnet, tile: 'bg-indigo-100 text-indigo-700', ring: 'border-indigo-100', bar: 'from-indigo-400 to-violet-400', sample: '301 adults' },
  'clozapine-kane': { icon: Pill, tile: 'bg-violet-100 text-violet-700', ring: 'border-violet-100', bar: 'from-violet-400 to-fuchsia-400', compare: { a: 'Clozapine', av: 30, b: 'Chlorpromazine', bv: 4 } },
  ctri: { icon: ScanSearch, tile: 'bg-emerald-100 text-emerald-700', ring: 'border-emerald-100', bar: 'from-emerald-400 to-teal-400', setting: 'India' },
};
const lookOf = (e: ResearchEntry) => LOOK[e.id] ?? { icon: Microscope, tile: 'bg-slate-100 text-slate-600', ring: 'border-slate-100', bar: 'from-slate-300 to-slate-400' };
const yearOf = (citation: string) => citation.match(/\b(19|20)\d{2}\b/)?.[0];

const CHIP: Record<CriterionStatus, { cls: string; icon: LucideIcon; label: string }> = {
  met: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2, label: 'Met' },
  not_met: { cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle, label: 'Not met' },
  not_recorded: { cls: 'bg-slate-50 text-slate-500 border-dashed border-slate-300', icon: HelpCircle, label: 'Not recorded' },
};
const VERDICT: Record<StudyMatch['verdict'], { cls: string; icon: LucideIcon; label: string }> = {
  all_met: { cls: 'text-emerald-700 bg-emerald-50 border-emerald-200', icon: CheckCircle2, label: 'Matches on record' },
  partly: { cls: 'text-amber-800 bg-amber-50 border-amber-200', icon: HelpCircle, label: 'May be eligible' },
  not_met: { cls: 'text-slate-600 bg-slate-50 border-slate-200', icon: XCircle, label: 'Does not match' },
  registry: { cls: 'text-indigo-700 bg-indigo-50 border-indigo-200', icon: ScanSearch, label: 'Search registry' },
};

interface Flag { text: string; kind: 'staging' | 'nonresponse' }
interface Candidate { p: Patient; flags: Flag[]; weight: number }

function nonResponse(p: Patient): string | null {
  const counts = new Map<string, number>();
  for (const s of p.scaleScores ?? []) counts.set(s.scale, (counts.get(s.scale) ?? 0) + 1);
  const scale = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!scale) return null;
  const s = series(p, scale);
  if (s.length < 2 || s[0].score <= 0) return null;
  const drop = (s[0].score - s[s.length - 1].score) / s[0].score;
  const main = [...medicineSpans(p).keys()].filter(g => medClass(g));
  if (drop >= 0.5 || main.length < 2) return null;
  return `${scale} ${s[0].score} → ${s[s.length - 1].score} after ${main.length} medicines`;
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');

const FlagPill: React.FC<{ f: Flag }> = ({ f }) => {
  const Icon = f.kind === 'staging' ? AlertTriangle : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2 py-0.5 border ${f.kind === 'staging' ? 'text-amber-800 bg-amber-50 border-amber-200' : 'text-rose-700 bg-rose-50 border-rose-200'}`}>
      <Icon className="w-3 h-3 shrink-0" aria-hidden />{f.text}
    </span>
  );
};

const CompareBars: React.FC<{ c: NonNullable<(typeof LOOK)[string]['compare']> }> = ({ c }) => (
  <div className="mt-3 space-y-1.5" aria-label={`${c.a} ${c.av}% versus ${c.b} ${c.bv}% improved`}>
    {[[c.a, c.av, 'bg-violet-500'], [c.b, c.bv, 'bg-slate-300']].map(([label, v, color]) => (
      <div key={label as string} className="flex items-center gap-2 text-[11px]">
        <span className="w-28 shrink-0 font-semibold text-slate-600">{label}</span>
        <span className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden"><span className={`block h-full rounded-full ${color}`} style={{ width: `${v}%` }} /></span>
        <span className="w-9 text-right font-black text-slate-700 tabular-nums">{v}%</span>
      </div>
    ))}
    <p className="text-[10px] text-slate-400">Share of patients who improved, as published.</p>
  </div>
);

const EntryMeta: React.FC<{ e: ResearchEntry }> = ({ e }) => {
  const l = lookOf(e);
  const year = yearOf(e.citation);
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {year && e.kind !== 'Trial registry' && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 rounded-full px-2 py-0.5"><CalendarDays className="w-3 h-3" aria-hidden />{year}</span>}
      {l.setting && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 rounded-full px-2 py-0.5"><Building2 className="w-3 h-3" aria-hidden />{l.setting}</span>}
      {l.sample && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 rounded-full px-2 py-0.5"><Users className="w-3 h-3" aria-hidden />{l.sample}</span>}
    </div>
  );
};

interface ReferralRow {
  id: string;
  patient_id: string;
  study_id: string;
  study_title: string;
  referred_by: string | null;
  note: string | null;
  status: ResearchReferralStatus;
  referred_at: string;
  seen_at: string | null;
  responded_at: string | null;
  withdrawn_at: string | null;
  cancelled_at: string | null;
}

const REF_STATUS: Record<ResearchReferralStatus, { label: string; cls: string; icon: LucideIcon }> = {
  referred: { label: 'Referred · waiting for patient', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock },
  seen: { label: 'Seen by patient', cls: 'bg-sky-50 text-sky-800 border-sky-200', icon: Eye },
  consented: { label: 'Patient agreed to be contacted', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
  declined: { label: 'Patient declined', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: XCircle },
  withdrawn: { label: 'Patient withdrew', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: Ban },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-50 text-slate-500 border-slate-200', icon: Ban },
};

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const refDate = (r: ReferralRow) => r.withdrawn_at ?? r.responded_at ?? r.seen_at ?? r.cancelled_at ?? r.referred_at;

const ResearchCorner: React.FC<{ patients: Patient[] }> = ({ patients }) => {
  const [items, setItems] = useState<ItemsByPatient>({});
  const [state, setState] = useState<'loading' | 'ready'>('loading');
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<'patients' | 'library' | 'referrals'>('patients');
  const [referrals, setReferrals] = useState<ReferralRow[]>([]);
  const [refState, setRefState] = useState<'loading' | 'ready' | 'error' | 'offline'>('loading');
  const [dialog, setDialog] = useState<{ patient: Patient; entry: ResearchEntry } | null>(null);
  const [note, setNote] = useState('');
  const [discussed, setDiscussed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const ids = useMemo(() => patients.map(p => p.id).join(','), [patients]);

  const loadReferrals = useCallback(async () => {
    if (!isSupabaseConfigured()) { setRefState('offline'); return; }
    const idList = ids ? ids.split(',') : [];
    if (idList.length === 0) { setReferrals([]); setRefState('ready'); return; }
    setRefState('loading');
    const { data, error } = await supabase
      .from('research_referrals')
      .select('id, patient_id, study_id, study_title, referred_by, note, status, referred_at, seen_at, responded_at, withdrawn_at, cancelled_at')
      .in('patient_id', idList)
      .order('referred_at', { ascending: false });
    if (error) { setRefState('error'); return; }
    setReferrals((data ?? []) as ReferralRow[]);
    setRefState('ready');
  }, [ids]);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    fetchItemScores(ids ? ids.split(',') : [])
      .then(r => { if (!cancelled) setItems(r.items); })
      .finally(() => { if (!cancelled) setState('ready'); });
    return () => { cancelled = true; };
  }, [ids]);

  useEffect(() => { loadReferrals(); }, [loadReferrals]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDialog(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog]);

  const openDialog = (patient: Patient, entry: ResearchEntry) => {
    setNote('');
    setDiscussed(false);
    setSendError(null);
    setDialog({ patient, entry });
  };

  const sendReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog || !discussed) return;
    if (!isSupabaseConfigured()) { setSendError('Database connection is not configured.'); return; }
    setSending(true);
    setSendError(null);
    const { error } = await supabase.from('research_referrals').insert({
      patient_id: dialog.patient.id,
      study_id: dialog.entry.id,
      study_title: dialog.entry.title,
      referred_by: 'Dr. Aditi Rao',
      note: note.trim() || null,
      status: 'referred',
    });
    setSending(false);
    if (error) {
      if (error.code === '23505' || /duplicate|unique/i.test(error.message)) {
        setSendError('Already referred');
      } else {
        setSendError('Could not send referral. Please try again.');
      }
      return;
    }
    setDialog(null);
    await loadReferrals();
  };

  const cancelReferral = async (id: string) => {
    if (!isSupabaseConfigured()) return;
    setCancellingId(id);
    const { error } = await supabase
      .from('research_referrals')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
      .eq('id', id)
      .in('status', ['referred', 'seen']);
    setCancellingId(null);
    if (!error) await loadReferrals();
  };

  const patientMap = useMemo(() => new Map(patients.map(p => [p.id, p])), [patients]);
  const referralFor = (patientId: string, studyId: string): ReferralRow | undefined => {
    const matching = referrals.filter(r => r.patient_id === patientId && r.study_id === studyId && r.status !== 'cancelled');
    return matching.find(r => r.status === 'referred' || r.status === 'seen' || r.status === 'consented') ?? matching[0];
  };
  const referralsSentCount = referrals.filter(r => r.status !== 'cancelled').length;

  const candidates = useMemo<Candidate[]>(() => patients.map(p => {
    const tr = assessTreatmentResistance(p, items[p.id]);
    const flags: Flag[] = [];
    let weight = 0;
    if (tr.kind === 'msm' && tr.msm) {
      flags.push({ kind: 'staging', text: `Maudsley ${tr.msm.min === tr.msm.max ? tr.msm.min : `${tr.msm.min}-${tr.msm.max}`} of 15 (${tr.msm.bandMin === tr.msm.bandMax ? tr.msm.bandMax : `${tr.msm.bandMin} to ${tr.msm.bandMax}`})` });
      weight += 2 + tr.msm.max / 15;
    }
    if (tr.kind === 'trrip') {
      const met = tr.criteria.filter(c => c.status === 'met').length;
      flags.push({ kind: 'staging', text: `TRRIP: ${met} of ${tr.criteria.length} criteria met` });
      weight += 1 + met / 10;
    }
    const nr = nonResponse(p);
    if (nr) { flags.push({ kind: 'nonresponse', text: `Not responding: ${nr}` }); weight += 2; }
    return { p, flags, weight };
  }).sort((a, b) => b.weight - a.weight), [patients, items]);

  const flagged = candidates.filter(c => c.flags.length);
  const current = candidates.find(c => c.p.id === selected) ?? flagged[0];
  const matches = useMemo(() => (current ? screenPatient(current.p, items[current.p.id]) : []), [current, items]);
  const studies = RESEARCH_LIBRARY.filter(e => e.kind !== 'Trial registry').length;

  return (
    <div className="p-6 lg:p-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 text-white p-6 md:p-7 mb-6 clinical-shadow">
        <div aria-hidden className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="max-w-2xl flex items-start gap-4">
            <span aria-hidden className="hidden sm:grid place-items-center w-14 h-14 shrink-0 rounded-2xl bg-white/15 border border-white/20 mt-1"><FlaskConical className="w-7 h-7" /></span>
            <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-indigo-100 bg-white/10 rounded-full px-2.5 py-1">
              <Microscope className="w-3.5 h-3.5" aria-hidden />Research Corner
            </p>
            <h1 className="text-2xl md:text-3xl font-black mt-3 leading-tight">Research recommendations for treatment-resistant care</h1>
            <p className="text-indigo-100 text-sm mt-2">Patients with treatment resistance or non-response, screened against published studies and open trials, with every criterion shown against the record.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
            {[
              { icon: Target, n: state === 'loading' ? '…' : String(flagged.length), label: 'patients to review' },
              { icon: BookOpen, n: String(studies), label: 'published trials' },
              { icon: ScanSearch, n: '1', label: 'trial registry' },
              { icon: Send, n: refState === 'loading' ? '…' : String(referralsSentCount), label: 'referrals sent' },
            ].map(s => (
              <div key={s.label} className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-3 min-w-[96px]">
                <s.icon className="w-4 h-4 text-indigo-100" aria-hidden />
                <p className="text-2xl font-black mt-1 tabular-nums">{s.n}</p>
                <p className="text-[11px] text-indigo-100 leading-tight">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative mt-5 sm:ml-[4.5rem] inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-100 bg-amber-500/20 border border-amber-200/30 rounded-full px-3 py-1">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden />Research recommendation · treatment decisions stay with the treating psychiatrist
        </p>
      </section>

      <div className="flex flex-wrap gap-2 mb-5" role="tablist">
        {([['patients', 'Patients to review', Users], ['library', 'Research library', BookOpen], ['referrals', 'Referrals', Send]] as const).map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${tab === id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            <Icon className="w-4 h-4" aria-hidden />{label}
            {id === 'referrals' && referralsSentCount > 0 && (
              <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-black ${tab === id ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'}`}>{referralsSentCount}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'referrals' ? (
        <div className="bg-white rounded-2xl border border-slate-100 clinical-shadow p-5">
          {refState === 'offline' ? (
            <p className="text-sm text-slate-500">Referrals require a Supabase database connection, which is not configured in this copy.</p>
          ) : refState === 'loading' ? (
            <p className="text-sm text-slate-500 flex items-center gap-2 py-6 justify-center"><Loader2 className="w-4 h-4 animate-spin" />Loading referrals…</p>
          ) : refState === 'error' ? (
            <div className="text-center py-6">
              <p className="text-sm text-rose-700 font-semibold">Could not load referrals.</p>
              <button type="button" onClick={loadReferrals} className="mt-2 text-sm font-bold text-indigo-600 underline">Try again</button>
            </div>
          ) : referrals.length === 0 ? (
            <div className="text-center py-10">
              <Send className="w-8 h-8 text-slate-300 mx-auto" aria-hidden />
              <p className="text-slate-500 mt-2 text-sm">No research referrals have been sent yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {referrals.map(r => {
                const st = REF_STATUS[r.status];
                const StIcon = st.icon;
                const pt = patientMap.get(r.patient_id);
                return (
                  <li key={r.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {pt?.name ?? r.patient_id} <span className="text-xs font-semibold text-slate-400">({r.patient_id})</span>
                      </p>
                      <p className="text-sm text-slate-700 font-medium mt-0.5">{r.study_title}</p>
                      {r.note && <p className="text-xs text-slate-500 mt-1">Note: {r.note}</p>}
                      <p className="text-xs text-slate-400 mt-1">
                        Referred {fmtDate(r.referred_at)}
                        {r.seen_at ? ` · Seen ${fmtDate(r.seen_at)}` : ''}
                        {r.responded_at ? ` · Responded ${fmtDate(r.responded_at)}` : ''}
                        {r.withdrawn_at ? ` · Withdrew ${fmtDate(r.withdrawn_at)}` : ''}
                        {r.cancelled_at ? ` · Cancelled ${fmtDate(r.cancelled_at)}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-bold rounded-full border px-3 py-1 ${st.cls}`}>
                        <StIcon className="w-3.5 h-3.5" aria-hidden />{st.label}
                      </span>
                      {(r.status === 'referred' || r.status === 'seen') && (
                        <button type="button" onClick={() => cancelReferral(r.id)} disabled={cancellingId === r.id}
                          className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 disabled:opacity-50">
                          {cancellingId === r.id ? 'Cancelling…' : 'Cancel referral'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : tab === 'library' ? (
        <div className="grid md:grid-cols-2 gap-4">
          {RESEARCH_LIBRARY.map(e => {
            const l = lookOf(e);
            const Icon = l.icon;
            return (
              <article key={e.id} className={`relative bg-white rounded-2xl border ${l.ring} clinical-shadow overflow-hidden flex flex-col`}>
                <span aria-hidden className={`h-1.5 w-full bg-gradient-to-r ${l.bar}`} />
                <div className="p-5 flex flex-col flex-1">
                  <div className="flex items-start gap-3">
                    <span className={`w-11 h-11 shrink-0 rounded-2xl grid place-items-center ${l.tile}`}><Icon className="w-5 h-5" aria-hidden /></span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">{e.kind} · {e.condition === 'any' ? 'all conditions' : e.condition}</p>
                      <h3 className="text-base font-bold text-slate-800 leading-snug mt-0.5">{e.title}</h3>
                      <EntryMeta e={e} />
                    </div>
                  </div>
                  <dl className="mt-4 space-y-2.5 text-sm">
                    <div className="flex gap-2.5">
                      <dt className="shrink-0"><Users className="w-4 h-4 text-slate-400 mt-0.5" aria-label="Who was studied" /></dt>
                      <dd className="text-slate-600">{e.population}</dd>
                    </div>
                    <div className="flex gap-2.5">
                      <dt className="shrink-0"><Target className="w-4 h-4 text-slate-400 mt-0.5" aria-label="What it found" /></dt>
                      <dd className="text-slate-700 font-medium">{e.finding}</dd>
                    </div>
                  </dl>
                  {l.compare && <CompareBars c={l.compare} />}
                  <a href={e.url} target="_blank" rel="noopener noreferrer"
                    className="mt-auto pt-4 inline-flex items-start gap-1.5 text-xs font-semibold text-indigo-600 hover:underline">
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden /><span>{e.citation}</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      ) : patients.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-10 text-center">
          <Users className="w-8 h-8 text-slate-300 mx-auto" aria-hidden />
          <p className="text-slate-500 mt-2">No patient records are loaded.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[340px_minmax(0,1fr)] gap-6 items-start">
          <div className="bg-white rounded-2xl border border-slate-100 clinical-shadow p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 py-1.5">
              {state === 'loading' ? 'Checking records…' : `${flagged.length} of ${patients.length} patients flagged`}
            </p>
            {state === 'loading' && <p className="px-2 py-3 text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Loading item answers…</p>}
            {state === 'ready' && flagged.length === 0 && <p className="px-2 py-3 text-sm text-slate-500">No patient is flagged by the treatment-resistance check or as not responding.</p>}
            <ul className="space-y-1">
              {flagged.map(c => {
                const on = current?.p.id === c.p.id;
                return (
                  <li key={c.p.id}>
                    <button type="button" onClick={() => setSelected(c.p.id)} aria-current={on}
                      className={`w-full text-left rounded-xl px-2.5 py-2.5 flex items-start gap-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${on ? 'bg-indigo-50 border border-indigo-200' : 'hover:bg-slate-50 border border-transparent'}`}>
                      <span className={`w-9 h-9 shrink-0 rounded-full grid place-items-center text-xs font-black ${on ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-700'}`}>{initials(c.p.name)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-800 truncate">{c.p.name}</p>
                        <p className="text-xs text-slate-500 truncate">{c.p.diagnosis}</p>
                        <div className="flex flex-wrap gap-1 mt-1.5">{c.flags.map((f, i) => <FlagPill key={i} f={f} />)}</div>
                      </div>
                      <ChevronRight className={`w-4 h-4 mt-2.5 shrink-0 ${on ? 'text-indigo-500' : 'text-slate-300'}`} aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {current ? (
            <div className="space-y-4 min-w-0">
              <div className="bg-white rounded-2xl border border-slate-100 clinical-shadow p-5 flex items-start gap-4">
                <span className="w-12 h-12 shrink-0 rounded-2xl grid place-items-center bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-base font-black">{initials(current.p.name)}</span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Selected patient</p>
                  <h2 className="text-xl font-black text-slate-900 leading-tight">{current.p.name}</h2>
                  <p className="text-sm text-slate-500">{current.p.diagnosis} · {current.p.id}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">{current.flags.map((f, i) => <FlagPill key={i} f={f} />)}</div>
                </div>
              </div>

              <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400 pt-1">
                <BookOpen className="w-4 h-4" aria-hidden />Studies and trials to consider ({matches.length})
              </h3>
              {matches.length === 0 && <p className="text-sm text-slate-500">No study in the library covers this diagnosis yet.</p>}
              {matches.map(m => {
                const l = lookOf(m.entry);
                const Icon = l.icon;
                const v = VERDICT[m.verdict];
                const met = m.checks.filter(c => c.status === 'met').length;
                return (
                  <article key={m.entry.id} className="bg-white rounded-2xl border border-slate-100 clinical-shadow overflow-hidden">
                    <span aria-hidden className={`block h-1 w-full bg-gradient-to-r ${l.bar}`} />
                    <div className="p-5">
                      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span className={`w-10 h-10 shrink-0 rounded-xl grid place-items-center ${l.tile}`}><Icon className="w-5 h-5" aria-hidden /></span>
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">{m.entry.kind}</p>
                            <h4 className="text-base font-bold text-slate-800 leading-snug">{m.entry.title}</h4>
                          </div>
                        </div>
                        <span className={`shrink-0 self-start inline-flex items-center gap-1.5 text-xs font-bold rounded-full border px-3 py-1 ${v.cls}`}>
                          <v.icon className="w-3.5 h-3.5" aria-hidden />{v.label}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mt-3">{m.summary}</p>
                      {m.checks.length > 0 && (
                        <>
                          <div className="mt-3 flex items-center gap-2" aria-label={`${met} of ${m.checks.length} criteria met on record`}>
                            <div className="flex flex-1 gap-1">
                              {m.checks.map((c, i) => (
                                <span key={i} className={`h-1.5 flex-1 rounded-full ${c.status === 'met' ? 'bg-emerald-500' : c.status === 'not_met' ? 'bg-rose-400' : 'bg-slate-200'}`} />
                              ))}
                            </div>
                            <span className="text-[11px] font-bold text-slate-500 tabular-nums whitespace-nowrap">{met}/{m.checks.length} met</span>
                          </div>
                          <ul className="mt-3 grid gap-2">
                            {m.checks.map((c, i) => {
                              const chip = CHIP[c.status];
                              return (
                                <li key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/70 border border-slate-100">
                                  <span className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider rounded-full border px-2 py-0.5 ${chip.cls}`}>
                                    <chip.icon className="w-3 h-3" aria-hidden />{chip.label}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-sm font-bold text-slate-800">{c.label}</p>
                                    <p className="text-xs text-slate-600">{c.detail}</p>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                        <p className="text-xs text-slate-500 inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5" aria-hidden />{m.entry.population}</p>
                      </div>
                      <a href={m.entry.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 text-xs font-semibold text-indigo-600 hover:underline mt-2">
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden /><span>{m.entry.citation}</span>
                      </a>

                      {m.verdict !== 'registry' && (() => {
                        const existing = referralFor(current.p.id, m.entry.id);
                        if (existing) {
                          const st = REF_STATUS[existing.status];
                          const StIcon = st.icon;
                          return (
                            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1.5 text-xs font-bold rounded-full border px-3 py-1 ${st.cls}`}>
                                <StIcon className="w-3.5 h-3.5" aria-hidden />{st.label} · {fmtDate(refDate(existing))}
                              </span>
                              {(existing.status === 'referred' || existing.status === 'seen') && (
                                <button type="button" onClick={() => cancelReferral(existing.id)} disabled={cancellingId === existing.id}
                                  className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 disabled:opacity-50">
                                  {cancellingId === existing.id ? 'Cancelling…' : 'Cancel referral'}
                                </button>
                              )}
                            </div>
                          );
                        }
                        const eligible = m.verdict === 'all_met' || m.verdict === 'partly';
                        return (
                          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                            <button type="button" disabled={!eligible} onClick={() => openDialog(current.p, m.entry)}
                              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                              <Send className="w-3.5 h-3.5" aria-hidden />Refer to this study
                            </button>
                            {!eligible && <span className="text-xs text-slate-500 font-medium">Does not match on record</span>}
                          </div>
                        );
                      })()}
                    </div>
                  </article>
                );
              })}
              <p className="text-xs text-slate-500">Screening uses each study's published population and only what this record contains. Check the full protocol, consent and the clinician's judgement before any referral.</p>
            </div>
          ) : (
            <p className="text-slate-500">Select a patient to see the studies they may be eligible for.</p>
          )}
        </div>
      )}

      {dialog && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDialog(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="refer-dialog-title" onClick={e => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-100 clinical-shadow max-w-md w-full p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Research recommendation</p>
                <h2 id="refer-dialog-title" className="text-lg font-black text-slate-900 mt-1">Refer {dialog.patient.name}</h2>
              </div>
              <button type="button" onClick={() => setDialog(null)} aria-label="Close" className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={sendReferral} className="mt-4 space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Study</p>
                <p className="text-sm font-bold text-slate-800 mt-0.5">{dialog.entry.title}</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="refer-note" className="text-xs font-bold text-slate-700">Note for the patient (optional)</label>
                  <span className="text-[11px] text-slate-400 tabular-nums">{note.length}/300</span>
                </div>
                <textarea id="refer-note" maxLength={300} rows={3} value={note} onChange={e => setNote(e.target.value)}
                  placeholder="Optional plain-language context for the patient…"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>

              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={discussed} onChange={e => setDiscussed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                <span>I have discussed this study with the patient.</span>
              </label>

              {sendError && <p role="alert" className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{sendError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setDialog(null)} className="h-10 px-4 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={!discussed || sending}
                  className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2">
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}Send referral
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResearchCorner;
