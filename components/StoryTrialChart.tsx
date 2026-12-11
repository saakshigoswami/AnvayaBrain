import React, { useMemo } from 'react';
import { LineChart } from 'lucide-react';
import type { Patient } from '../types';
import { buildTrials } from '../lib/journey';
import { genericName } from '../lib/clinicQuestions';

// Medicines and scale scores on one time axis, with a label on each big change in the score that lists what the
// record shows changed just before it (medicines, dose, hospital, a long gap). These are recorded events near the
// change, not causes: nothing here infers why a score moved.

const DAY = 86_400_000;
const GAP_DAYS = 75;
const fmt = (ms: number) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const cap = (s: string) => s.replace(/\b\w/g, c => c.toUpperCase());

interface Note { n: number; ms: number; from: number; to: number; fromMs: number; fall: boolean; lines: string[] }

function mainScale(p: Patient) {
  const counts = new Map<string, number>();
  for (const s of p.scaleScores ?? []) counts.set(s.scale, (counts.get(s.scale) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** Medicines (generic + dose) written at the last visit strictly before a date (a visit's prescription follows its scoring). */
function medsBefore(p: Patient, ms: number): Map<string, string> {
  const byDate = new Map<string, Map<string, string>>();
  for (const m of p.medicationHistory ?? []) {
    const d = byDate.get(m.date) ?? new Map<string, string>();
    d.set(genericName(m), (m.dosage ?? '').trim());
    byDate.set(m.date, d);
  }
  const dates = [...byDate.keys()].filter(d => new Date(d).getTime() < ms - DAY / 2).sort();
  return dates.length ? byDate.get(dates[dates.length - 1])! : new Map();
}

function hospitalAt(p: Patient, ms: number): string | undefined {
  const stays = [...(p.clinicalJourney ?? [])].sort((a, b) => a.date.localeCompare(b.date))
    .filter(j => new Date(j.date).getTime() <= ms + DAY / 2);
  return stays[stays.length - 1]?.facility;
}

function changesBetween(p: Patient, aMs: number, bMs: number): string[] {
  const lines: string[] = [];
  // Treatment in force while the first score was taken vs. what was written from that visit up to the second score.
  const before = medsBefore(p, aMs), after = medsBefore(p, bMs);
  for (const [g, dose] of after) {
    if (!before.has(g)) lines.push(`${cap(g)} started${dose ? ` (${dose})` : ''}`);
    else if (before.get(g) && dose && before.get(g) !== dose) lines.push(`${cap(g)} dose ${before.get(g)} → ${dose}`);
  }
  for (const g of before.keys()) if (!after.has(g)) lines.push(`${cap(g)} no longer written`);
  const h1 = hospitalAt(p, aMs), h2 = hospitalAt(p, bMs);
  if (h1 && h2 && h1 !== h2) lines.push(`Moved to another hospital (${h2})`);
  const visits = [...new Set((p.medicationHistory ?? []).map(m => new Date(m.date).getTime()))]
    .filter(t => t >= aMs - DAY / 2 && t <= bMs + DAY / 2).sort((x, y) => x - y);
  const pts = [aMs, ...visits, bMs].sort((x, y) => x - y);
  let gap = 0;
  for (let i = 1; i < pts.length; i++) gap = Math.max(gap, (pts[i] - pts[i - 1]) / DAY);
  if (gap > GAP_DAYS) lines.push(`Gap of ${Math.round(gap)} days without a recorded visit`);
  return lines.length ? lines : ['No change in medicines, dose or hospital is recorded between these readings'];
}

const StoryTrialChart: React.FC<{ patient: Patient }> = ({ patient }) => {
  const model = useMemo(() => {
    const scale = mainScale(patient);
    const scores = scale ? (patient.scaleScores ?? []).filter(s => s.scale === scale)
      .map(s => ({ ms: new Date(s.date).getTime(), v: s.score })).filter(s => !Number.isNaN(s.ms)).sort((a, b) => a.ms - b.ms) : [];
    const trials = buildTrials(patient.medicationHistory).filter(t => Number.isFinite(t.startMs));
    const all = [...scores.map(s => s.ms), ...trials.flatMap(t => [t.startMs, t.endMs])].filter(Number.isFinite);
    if (all.length < 2) return null;
    const t0 = Math.min(...all), t1 = Math.max(...all) + DAY;
    const notes: Note[] = [];
    for (let i = 1; i < scores.length; i++) {
      const a = scores[i - 1], b = scores[i];
      const d = b.v - a.v;
      if (Math.abs(d) >= Math.max(3, a.v * 0.2)) {
        notes.push({ n: notes.length + 1, ms: b.ms, from: a.v, to: b.v, fromMs: a.ms, fall: d < 0, lines: changesBetween(patient, a.ms, b.ms) });
      }
    }
    return { scale, scores, trials, t0, t1, notes };
  }, [patient]);

  if (!model) return null;
  const { scale, scores, trials, t0, t1, notes } = model;

  // Geometry (SVG units; it scales to the card width)
  const W = 1000, L = 150, R = 20, top = 16, plotH = 110, rowH = 20;
  const barsTop = top + plotH + 34;
  const H = barsTop + Math.max(trials.length, 1) * rowH + 22;
  const x = (ms: number) => L + ((ms - t0) / (t1 - t0)) * (W - L - R);
  const vMax = Math.max(...scores.map(s => s.v), 1);
  const y = (v: number) => top + plotH - (v / vMax) * plotH;
  const years = (() => {
    const out: number[] = [];
    const d = new Date(t0); d.setMonth(d.getMonth() + 1, 1); d.setHours(0, 0, 0, 0);
    while (d.getTime() < t1) { if (d.getMonth() % 3 === 0) out.push(d.getTime()); d.setMonth(d.getMonth() + 1); }
    return out;
  })();

  return (
    <section className="bg-white rounded-3xl border border-slate-100 clinical-shadow p-5 sm:p-6" aria-labelledby="trial-chart-title">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
        <div>
          <p className="flex items-center text-[10px] font-black uppercase tracking-widest text-slate-400"><LineChart className="w-3.5 h-3.5 mr-1.5" aria-hidden />Medicines and scores</p>
          <h3 id="trial-chart-title" className="text-lg font-black text-slate-900 mt-0.5">{scale ? `${scale} against every medicine trial` : 'Medicine trials'}</h3>
        </div>
        {notes.length > 0 && (
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />score fell</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" />score rose</span>
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`${scale ?? 'Scale'} scores and medicine trials over time`}>
        {years.map(ms => (
          <g key={ms}>
            <line x1={x(ms)} x2={x(ms)} y1={top} y2={H - 18} stroke="#eef0f6" strokeWidth="1" />
            <text x={x(ms)} y={H - 4} fontSize="11" textAnchor="middle" fill="#94a3b8">{new Date(ms).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}</text>
          </g>
        ))}
        {scale && <text x={L - 10} y={top + 10} fontSize="12" fontWeight="700" textAnchor="end" fill="#475569">{scale}</text>}
        {scores.length > 1 && (
          <polyline points={scores.map(s => `${x(s.ms)},${y(s.v)}`).join(' ')} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinejoin="round" />
        )}
        {notes.map(nt => (
          <line key={`seg${nt.n}`} x1={x(nt.fromMs)} y1={y(nt.from)} x2={x(nt.ms)} y2={y(nt.to)} stroke={nt.fall ? '#10b981' : '#f43f5e'} strokeWidth="5" strokeLinecap="round" opacity="0.85" />
        ))}
        {scores.map((s, i) => (
          <g key={i}>
            <circle cx={x(s.ms)} cy={y(s.v)} r="4" fill="#fff" stroke="#6366f1" strokeWidth="2" />
            <text x={x(s.ms)} y={y(s.v) - 9} fontSize="11" fontWeight="700" textAnchor="middle" fill="#334155">{s.v}</text>
          </g>
        ))}
        {notes.map(nt => (
          <g key={`n${nt.n}`}>
            <circle cx={x(nt.ms)} cy={y(nt.to) + 18} r="9" fill={nt.fall ? '#10b981' : '#f43f5e'} />
            <text x={x(nt.ms)} y={y(nt.to) + 22} fontSize="11" fontWeight="800" textAnchor="middle" fill="#fff">{nt.n}</text>
          </g>
        ))}
        {trials.map((t, i) => {
          const yy = barsTop + i * rowH;
          return (
            <g key={t.name}>
              <text x={L - 10} y={yy + 12} fontSize="11.5" fontWeight="700" textAnchor="end" fill="#334155">{cap(t.name)}</text>
              {t.courses.map((c, j) => (
                <rect key={j} x={x(c.startMs)} y={yy + 3} width={Math.max(x(c.endMs) - x(c.startMs), 3)} height={11} rx="5" fill="#a5b4fc" />
              ))}
              <text x={Math.min(x(t.endMs) + 6, W - R - 2)} y={yy + 12} fontSize="10" fill="#64748b" textAnchor={x(t.endMs) + 120 > W ? 'end' : 'start'}>{t.dosages.join(' → ')}</text>
            </g>
          );
        })}
      </svg>

      {notes.length > 0 ? (
        <ol className="grid md:grid-cols-2 gap-2 mt-3">
          {notes.map(nt => (
            <li key={nt.n} className={`rounded-xl px-3 py-2.5 text-[12.5px] border ${nt.fall ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
              <p className={`font-bold ${nt.fall ? 'text-emerald-800' : 'text-rose-800'}`}>
                <span className={`inline-grid place-items-center w-5 h-5 rounded-full text-white text-[10px] mr-1.5 ${nt.fall ? 'bg-emerald-500' : 'bg-rose-500'}`}>{nt.n}</span>
                {scale} {nt.fall ? 'fell' : 'rose'} {nt.from} → {nt.to} ({fmt(nt.fromMs)} to {fmt(nt.ms)})
              </p>
              <p className="text-slate-500 text-[11px] mt-1">Recorded changes before this reading:</p>
              <ul className="list-disc pl-5 text-slate-700">{nt.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </li>
          ))}
        </ol>
      ) : (
        scores.length > 1 && <p className="text-xs text-slate-500 mt-2">No change of 3 points or 20% between two readings.</p>
      )}
      <p className="text-[11px] text-slate-500 mt-3 leading-relaxed">
        Labels list what the record shows changed around each big rise or fall (change of at least 3 points and 20%). They are associations in time, not proof of cause; other factors may not be recorded.
      </p>
    </section>
  );
};

export default StoryTrialChart;
