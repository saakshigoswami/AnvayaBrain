import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight, X, FileText, BookOpen, AlertTriangle, Maximize2 } from 'lucide-react';
import type { Patient, ScannedPrescription } from '../types';
import { buildTrials, type Trial } from '../lib/journey';
import { buildVisits } from '../lib/story';
import { buildBoard, buildTrialEvidence, type StoryBoard, type Tone, type TrialEvidence } from '../lib/storyboard';
import { useI18n } from '../lib/i18n';
import StoryTrialChart from './StoryTrialChart';

/*
 * The Story tab: every visit is a card placed around a board-game track. The patient's token walks the
 * track from card to card, and the centre of the board tells the active visit. Below 720px it becomes a
 * ladder the token climbs. All text comes from lib/storyboard.ts, which only compares recorded values.
 */

const STEP_MS = 3800;
const LADDER_BELOW = 720;
const CARD_H = 140;
const GAP = 14;
const FAC = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];
const TONE: Record<Tone, string> = {
  severe: 'bg-rose-50 text-rose-600',
  moderate: 'bg-amber-50 text-amber-700',
  mild: 'bg-emerald-50 text-emerald-700',
  none: 'bg-slate-100 text-slate-600',
};

type Look = 'F' | 'M' | 'N';
const lookOf = (gender?: string): Look => (/^f/i.test(gender ?? '') ? 'F' : /^m/i.test(gender ?? '') ? 'M' : 'N');

/* ---------- original character art ---------- */

const SKIN = '#b9805c';
const HAIR = '#2b2229';
const GREY = '#9aa0b4';

const Person: React.FC<{ look: Look; bust?: boolean; className?: string }> = ({ look, bust, className }) => {
  const top = look === 'F' ? '#0e7490' : look === 'M' ? '#4338ca' : '#0f766e';
  return (
    <svg viewBox={bust ? '22 22 76 76' : '0 0 120 202'} className={className} aria-hidden>
      {look === 'F' && (
        <>
          <ellipse cx="60" cy="50" rx="31" ry="34" fill={HAIR} />
          <path d="M30 52 Q27 96 40 108 L80 108 Q93 96 90 52Z" fill={HAIR} />
        </>
      )}
      {!bust && (look === 'F' ? (
        <>
          <g className="st-leg-l"><rect x="44" y="164" width="13" height="28" rx="6" fill="#334155" /><ellipse cx="49" cy="194" rx="10" ry="5" fill="#1f2937" /></g>
          <g className="st-leg-r"><rect x="63" y="164" width="13" height="28" rx="6" fill="#334155" /><ellipse cx="71" cy="194" rx="10" ry="5" fill="#1f2937" /></g>
        </>
      ) : (
        <>
          <g className="st-leg-l"><rect x="40" y="146" width="17" height="46" rx="7" fill="#1e293b" /><ellipse cx="48" cy="194" rx="11" ry="5" fill="#0f172a" /></g>
          <g className="st-leg-r"><rect x="63" y="146" width="17" height="46" rx="7" fill="#1e293b" /><ellipse cx="72" cy="194" rx="11" ry="5" fill="#0f172a" /></g>
        </>
      ))}
      {!bust && (
        <>
          <rect x="22" y="100" width="13" height="54" rx="6.5" fill={top} transform="rotate(8 28 100)" />
          <rect x="85" y="100" width="13" height="54" rx="6.5" fill={top} transform="rotate(-8 92 100)" />
          <circle cx="24" cy="156" r="6.5" fill={SKIN} />
          <circle cx="96" cy="156" r="6.5" fill={SKIN} />
        </>
      )}
      {look === 'F' ? (
        <>
          <path d="M34 96 Q60 84 86 96 L96 168 Q60 178 24 168Z" fill={top} />
          <path d="M38 94 Q52 120 92 150 L96 160 Q54 132 34 100Z" fill="#f59e0b" />
        </>
      ) : (
        <>
          <path d="M32 96 Q60 84 88 96 L92 150 Q60 156 28 150Z" fill={top} />
          <path d="M50 88 L60 102 L70 88" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="60" cy="118" r="2" fill="#fff" opacity=".8" />
          <circle cx="60" cy="132" r="2" fill="#fff" opacity=".8" />
        </>
      )}
      <rect x="53" y="74" width="14" height="16" rx="5" fill={SKIN} />
      <circle cx="60" cy="56" r="23" fill={SKIN} />
      {look === 'F' ? (
        <>
          <path d="M35 54 Q36 26 60 25 Q84 26 85 54 Q80 40 66 37 Q58 46 40 47 Q37 50 35 54Z" fill={HAIR} />
          <path d="M62 27 Q70 30 74 38" stroke={GREY} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="36.5" cy="62" r="2.4" fill="#f59e0b" />
          <circle cx="83.5" cy="62" r="2.4" fill="#f59e0b" />
        </>
      ) : (
        <>
          <path d="M36 52 Q34 26 60 25 Q86 26 84 50 Q80 38 70 36 Q58 40 44 38 Q38 42 36 52Z" fill={HAIR} />
          <path d="M38 47 Q38 44 41 43" stroke={GREY} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M80 44 Q82 46 82 49" stroke={GREY} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </>
      )}
      <circle cx="51.5" cy="58" r="2.6" fill="#1f1a1d" />
      <circle cx="68.5" cy="58" r="2.6" fill="#1f1a1d" />
      <path d="M53 67 Q60 72 67 67" stroke="#5b2f1f" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="46" cy="65" r="3.4" fill="#e07a5f" opacity=".35" />
      <circle cx="74" cy="65" r="3.4" fill="#e07a5f" opacity=".35" />
    </svg>
  );
};

/* ---------- data ---------- */

interface Model { board: StoryBoard; trials: Trial[]; evidence: TrialEvidence[] }

interface Geometry {
  width: number;
  height: number;
  cards: { left: number; top: number; width: number }[];
  pts: { x: number; y: number; cy: number }[];
  d: string;
  stage: { left: number; top: number; width: number };
}

function boardGeometry(width: number, n: number, stageH: number): Geometry {
  const k = Math.ceil(n / 2);
  const m = n - k;
  const topW = (width - (k - 1) * GAP) / k;
  const botW = m > 0 ? (width - (m - 1) * GAP) / m : topW;
  const trackTop = CARD_H + 34;
  const inset = 60;
  const trackBot = trackTop + Math.max(stageH + 92, 300);
  const cards: Geometry['cards'] = [];
  const pts: Geometry['pts'] = [];
  for (let i = 0; i < n; i++) {
    if (i < k) {
      const left = i * (topW + GAP);
      cards.push({ left, top: 0, width: topW });
      pts.push({ x: left + topW / 2, y: trackTop, cy: CARD_H });
    } else {
      const j = i - k;
      const left = width - (j + 1) * botW - j * GAP;
      cards.push({ left, top: trackBot + 34, width: botW });
      pts.push({ x: left + botW / 2, y: trackBot, cy: trackBot + 34 });
    }
  }
  const r = 46;
  const x0 = 6;
  const x1 = width - 6;
  const d = `M ${x0 + r} ${trackTop} H ${x1 - r} A ${r} ${r} 0 0 1 ${x1} ${trackTop + r} V ${trackBot - r} A ${r} ${r} 0 0 1 ${x1 - r} ${trackBot} H ${x0 + r} A ${r} ${r} 0 0 1 ${x0} ${trackBot - r} V ${trackTop + r} A ${r} ${r} 0 0 1 ${x0 + r} ${trackTop} Z`;
  return {
    width,
    height: m > 0 ? trackBot + 34 + CARD_H : trackBot + 20,
    cards,
    pts,
    d,
    stage: { left: inset, top: trackTop + 46, width: width - inset * 2 },
  };
}

const Panel: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-white rounded-3xl border border-slate-100 clinical-shadow p-5 sm:p-6">
    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">{title}</p>
    {children}
  </div>
);

/* ---------- component ---------- */

const PatientStory: React.FC<{ patient: Patient; extras?: React.ReactNode }> = ({ patient, extras }) => {
  const { t, tn, locale } = useI18n();
  const fmt = useCallback((iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }), [locale]);
  const look = lookOf(patient.gender);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [model, setModel] = useState<Model | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [openDoc, setOpenDoc] = useState<ScannedPrescription | null>(null);
  const [docFailed, setDocFailed] = useState(false);
  // Full story: the board fills the whole window; sidebar and navigation are covered until Exit.
  const [full, setFull] = useState(false);
  const exitRef = useRef<HTMLButtonElement>(null);
  const fullBtnRef = useRef<HTMLButtonElement>(null);

  // Build after paint so a large record shows the skeleton instead of freezing the tab switch.
  useEffect(() => {
    setModel(null);
    setFailed(false);
    setPlaying(false);
    setActive(0);
    const id = requestAnimationFrame(() => {
      try {
        const visits = buildVisits(patient);
        const board = buildBoard(patient, visits, t, fmt);
        const trials = buildTrials(patient.medicationHistory);
        setModel({ board, trials, evidence: buildTrialEvidence(patient, trials, board.scale) });
      } catch (e) {
        console.error('Story could not be built', e);
        setFailed(true);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [patient, t, fmt, attempt]);

  const n = model?.board.stops.length ?? 0;

  /* ----- measuring ----- */
  const boardRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const doneRef = useRef<SVGPathElement>(null);
  const tokenRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [stageH, setStageH] = useState(260);
  const [rungs, setRungs] = useState<number[]>([]);
  const ladder = width > 0 && width < LADDER_BELOW;

  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(entries => setWidth(Math.round(entries[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [model, full]);

  const geo = useMemo(() => (model && width && !ladder && n > 1 ? boardGeometry(width, n, stageH) : null), [model, width, ladder, n, stageH]);

  useLayoutEffect(() => {
    if (ladder || !stageRef.current) return;
    const h = stageRef.current.offsetHeight;
    if (Math.abs(h - stageH) > 1) setStageH(h);
  });

  useLayoutEffect(() => {
    if (!ladder || !cardsRef.current) return;
    const ys = Array.from(cardsRef.current.querySelectorAll<HTMLElement>('[data-stop]')).map((c: HTMLElement) => c.offsetTop + c.offsetHeight / 2);
    if (ys.length !== rungs.length || ys.some((y, i) => Math.abs(y - rungs[i]) > 1)) setRungs(ys);
  });

  /* ----- the token walking the track ----- */
  const track = useRef<{ L: number; base: number; lens: number[] } | null>(null);
  const anim = useRef<{ from: number; to: number; t0: number; dur: number } | null>(null);
  const pos = useRef(0);
  const raf = useRef(0);
  const prevActive = useRef(0);

  const paint = useCallback((s: number) => {
    const tr = track.current;
    const path = pathRef.current;
    if (!tr || !path) return;
    const p = path.getPointAtLength((tr.base + s) % tr.L);
    if (tokenRef.current) { tokenRef.current.style.left = `${p.x}px`; tokenRef.current.style.top = `${p.y}px`; }
    if (doneRef.current) { doneRef.current.style.strokeDasharray = `${s} ${tr.L}`; doneRef.current.style.strokeDashoffset = `${-tr.base}`; }
  }, []);

  const frame = useCallback((now: number) => {
    const a = anim.current;
    const tr = track.current;
    if (!a || !tr) return;
    const k = a.dur ? Math.min((now - a.t0) / a.dur, 1) : 1;
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    pos.current = tr.lens[a.from] + (tr.lens[a.to] - tr.lens[a.from]) * e;
    paint(pos.current);
    if (k < 1) raf.current = requestAnimationFrame(frame);
    else { anim.current = null; tokenRef.current?.classList.remove('st-hop'); }
  }, [paint]);

  // Measure the track whenever its shape changes, then keep the token on its stop (or mid-walk).
  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!geo || !path) { track.current = null; return; }
    const L = path.getTotalLength();
    const nearest = (x: number, y: number) => {
      let best = 0;
      let bd = Infinity;
      for (let s = 0; s <= L; s += 2) {
        const q = path.getPointAtLength(s);
        const dd = (q.x - x) ** 2 + (q.y - y) ** 2;
        if (dd < bd) { bd = dd; best = s; }
      }
      return best;
    };
    const base = nearest(geo.pts[0].x, geo.pts[0].y);
    const lens = geo.pts.map(p => { let s = nearest(p.x, p.y) - base; if (s < 0) s += L; return s; });
    track.current = { L, base, lens };
    if (!anim.current) { pos.current = lens[active] ?? 0; paint(pos.current); }
  }, [geo, paint, full]); // eslint-disable-line react-hooks/exhaustive-deps

  // Walk from the previous stop to the new one.
  useEffect(() => {
    const from = prevActive.current;
    prevActive.current = active;
    if (ladder || !track.current || from === active) return;
    cancelAnimationFrame(raf.current);
    const dist = Math.abs(track.current.lens[active] - track.current.lens[from]);
    anim.current = { from, to: active, t0: performance.now(), dur: reduced ? 0 : Math.min(1500, 450 + dist * 1.4) };
    if (!reduced) tokenRef.current?.classList.add('st-hop');
    raf.current = requestAnimationFrame(frame);
  }, [active, ladder, frame, reduced]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /* ----- playback ----- */
  useEffect(() => {
    if (!playing) return;
    if (active >= n - 1) { setPlaying(false); return; }
    const id = setTimeout(() => setActive(a => Math.min(a + 1, n - 1)), STEP_MS);
    return () => clearTimeout(id);
  }, [playing, active, n]);

  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    exitRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !openDoc) setFull(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [full, openDoc]);

  const exitFull = () => { setFull(false); setTimeout(() => fullBtnRef.current?.focus(), 0); };

  useEffect(() => {
    if (!openDoc) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenDoc(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openDoc]);

  /* ---------- states ---------- */

  if (failed) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 clinical-shadow p-10 text-center">
        <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto mb-4" aria-hidden />
        <h3 className="text-lg font-bold text-slate-800">{t('st.error.title')}</h3>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">{t('st.error.body')}</p>
        <button onClick={() => setAttempt(a => a + 1)} className="mt-6 px-5 py-2.5 rounded-full bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition">{t('st.retry')}</button>
      </div>
    );
  }

  if (!model) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6 animate-pulse" role="status" aria-live="polite">
        <span className="sr-only">{t('st.loading')}</span>
        <div className="h-[640px] bg-white rounded-3xl border border-slate-100" />
        <div className="h-96 bg-white rounded-3xl border border-slate-100" />
      </div>
    );
  }

  if (n < 2) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 clinical-shadow p-10 text-center">
        <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-4" aria-hidden />
        <h3 className="text-lg font-bold text-slate-800">{t('st.empty.title')}</h3>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">{t('st.empty.body')}</p>
      </div>
    );
  }

  /* ---------- ready ---------- */

  const { stops, facilities, scale, takeaways } = model.board;
  const stop = stops[Math.min(active, n - 1)];
  const v = stop.visit;
  const atEnd = active >= n - 1;
  const facColour = (i: number) => (i >= 0 ? FAC[i % FAC.length] : '#cbd5e1');
  const go = (i: number) => { setPlaying(false); setActive(Math.min(Math.max(i, 0), n - 1)); };
  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (atEnd) setActive(0);
    setPlaying(true);
  };
  const firstMs = stops[0].visit.ms;
  const span = Math.max(stops[n - 1].visit.ms - firstMs, 1);

  const series = stops.map((s, i) => ({ i, score: s.visit.scale && s.visit.scale.name === scale ? s.visit.scale.score : undefined })).filter(x => x.score !== undefined) as { i: number; score: number }[];
  const lo = Math.min(...series.map(s => s.score));
  const hi = Math.max(...series.map(s => s.score));
  const sx = (i: number) => (i / (n - 1)) * 160;
  const sy = (s: number) => (hi === lo ? 19 : 4 + (1 - (s - lo) / (hi - lo)) * 30);

  const stage = (
    <div
      ref={stageRef}
      className={ladder ? 'grid grid-cols-1 gap-2 mb-5 p-4 rounded-3xl bg-indigo-50/60' : 'absolute grid grid-cols-[150px_minmax(0,1fr)] gap-6 items-center'}
      style={!ladder && geo ? { left: geo.stage.left, top: geo.stage.top, width: geo.stage.width } : undefined}
    >
      <div className={`relative flex items-end ${ladder ? 'h-32 justify-start pl-2' : 'h-56 justify-center'}`}>
        <span className={`absolute bottom-1 h-3.5 rounded-full bg-indigo-100 ${ladder ? 'w-20 left-0' : 'w-28'}`} aria-hidden />
        <div key={active} className={`relative ${reduced ? '' : 'st-walk'}`}>
          <Person look={look} className={ladder ? 'h-[120px] w-auto' : 'h-[214px] w-auto'} />
        </div>
      </div>
      <div key={`s${active}`} className={`min-w-0 ${reduced ? '' : 'st-fade'}`} aria-live="polite">
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('st.visitOf', { n: active + 1, total: n })} · {fmt(v.date)}</p>
        <h4 className={`${ladder ? 'text-lg' : 'text-[22px]'} font-black text-slate-900 mt-1 mb-2 leading-tight`}>{stop.title}</h4>
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {stop.chips.map(c => <span key={c} className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600 text-[11px] font-bold">{c}</span>)}
          {v.scale && <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums ${TONE[stop.tone]}`}>{v.scale.name} {v.scale.score}{v.scale.severity ? ` · ${v.scale.severity}` : ''}</span>}
        </div>
        {v.facility && (
          <p className="flex items-center text-xs text-slate-500 mb-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full mr-2 shrink-0" style={{ backgroundColor: facColour(stop.facilityIndex) }} />
            <span className="truncate">{v.facility}{v.uhid ? ` · ${v.uhid}` : ''}</span>
          </p>
        )}
        <ul className="space-y-1.5 mb-3">
          {stop.lines.map((l, i) => (
            <li key={i} className="flex text-sm text-slate-700 leading-relaxed"><span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 mr-2.5 shrink-0" aria-hidden />{l}</li>
          ))}
        </ul>
        {v.medicines.length > 0 && (
          <>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">{t('st.rx')}</p>
            <div className="flex flex-wrap gap-1.5">
              {v.medicines.map((m, i) => (
                <span key={i} title={m.duration} className={`text-[11.5px] px-2 py-1 rounded-lg border ${m.isNew ? 'border-indigo-400 text-indigo-600 font-bold' : 'border-slate-200 text-slate-600'}`}>
                  {m.molecule} {m.dose}{m.brand ? ` · ${m.brand}` : ''}
                </span>
              ))}
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center gap-3 mt-3">
          {series.length >= 2 && scale && (
            <span className="flex items-center gap-2 text-[11px] text-slate-500">
              <svg viewBox="0 0 160 38" className="w-40 h-[38px] overflow-visible shrink-0" aria-hidden>
                <path d={series.map((s, k) => `${k ? 'L' : 'M'}${sx(s.i)} ${sy(s.score)}`).join(' ')} fill="none" stroke="#e0e3f5" strokeWidth="2.5" strokeLinejoin="round" />
                <path d={series.filter(s => s.i <= active).map((s, k) => `${k ? 'L' : 'M'}${sx(s.i)} ${sy(s.score)}`).join(' ')} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinejoin="round" />
                {v.scale && v.scale.name === scale && <circle cx={sx(active)} cy={sy(v.scale.score)} r="4.5" fill="#6366f1" stroke="#fff" strokeWidth="2" />}
              </svg>
              {t('st.spark', { scale, n })}
            </span>
          )}
          {v.documents.length > 0 && (
            <span className="flex items-center gap-1.5">
              {v.documents.slice(0, 4).map(d => (
                <button key={d.id} onClick={() => { setDocFailed(false); setOpenDoc(d); }} aria-label={t('st.openDoc')} className="relative w-9 h-12 rounded-md border border-slate-200 bg-slate-50 overflow-hidden hover:ring-2 hover:ring-indigo-300 transition flex items-center justify-center">
                  <FileText className="w-3.5 h-3.5 text-slate-300" aria-hidden />
                  <img src={d.imageUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover object-top" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                </button>
              ))}
              <span className="text-[11px] text-slate-500 ml-1">{t('st.docs')}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );

  const card = (s: typeof stop, i: number, style?: React.CSSProperties) => (
    <button
      key={i}
      data-stop={i}
      onClick={() => go(i)}
      aria-label={`${t('st.visitOf', { n: i + 1, total: n })}, ${fmt(s.visit.date)}: ${s.title}`}
      aria-current={i === active ? 'step' : undefined}
      style={style}
      className={`flex flex-col items-start justify-start text-left bg-white border-[1.5px] rounded-2xl px-3 py-2.5 overflow-hidden transition-all duration-300 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 ${
        ladder ? 'relative w-full mb-3' : 'absolute'} ${
        i === active ? 'border-indigo-500 ring-4 ring-indigo-50 shadow-lg -translate-y-0.5' : i > active ? 'border-slate-100 opacity-60' : 'border-slate-100'}`}
    >
      <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
        <span className={`w-5 h-5 rounded-full grid place-items-center text-[10px] font-black shrink-0 ${i === active ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-600'}`}>{i + 1}</span>
        {fmt(s.visit.date)}
      </span>
      <span className="w-full font-bold text-sm text-slate-900 mt-1.5 mb-1 leading-tight line-clamp-2">{s.title}</span>
      {s.visit.facility && (
        <span className="flex w-full items-center gap-1.5 text-[11px] text-slate-500 min-w-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: facColour(s.facilityIndex) }} />
          <span className="truncate">{s.visit.facility}</span>
        </span>
      )}
      {s.visit.scale && (
        <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${TONE[s.tone]}`}>
          {s.visit.scale.name} {s.visit.scale.score}{s.visit.scale.severity ? ` · ${s.visit.scale.severity}` : ''}
        </span>
      )}
    </button>
  );

  const content = (
    <>
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
      <style>{`
        @keyframes st-hop { to { translate: 0 -7px; } }
        @keyframes st-walk { from { transform: translateX(-36px); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes st-leg-l { from { transform: rotate(10deg); } to { transform: rotate(-10deg); } }
        @keyframes st-leg-r { from { transform: rotate(-10deg); } to { transform: rotate(10deg); } }
        @keyframes st-fade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        .st-hop { animation: st-hop .32s ease-in-out infinite alternate; }
        .st-walk { animation: st-walk .7s cubic-bezier(.2,.8,.2,1) both; }
        .st-walk .st-leg-l { animation: st-leg-l .18s ease-in-out 4 alternate; }
        .st-walk .st-leg-r { animation: st-leg-r .18s ease-in-out 4 alternate; }
        .st-leg-l, .st-leg-r { transform-box: fill-box; transform-origin: 50% 0; }
        .st-fade { animation: st-fade .45s ease both; }
        .st-rung { transition: top .7s cubic-bezier(.4,0,.2,1); }
        @media (prefers-reduced-motion: reduce) { .st-hop, .st-walk, .st-walk .st-leg-l, .st-walk .st-leg-r, .st-fade { animation: none; } .st-rung { transition: none; } }
      `}</style>

      {/* ---------- the board, with the medicines-and-scores chart under it ---------- */}
      <div className="min-w-0 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-100 clinical-shadow min-w-0" onKeyDown={e => { if (e.key === 'ArrowRight') go(active + 1); if (e.key === 'ArrowLeft') go(active - 1); }}>
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 sm:px-7 pt-6">
          <div className="min-w-0">
            <p className="flex items-center text-[10px] font-black uppercase tracking-widest text-slate-400"><BookOpen className="w-3.5 h-3.5 mr-1.5" aria-hidden />{t('tab.story')}</p>
            <h3 className="text-2xl sm:text-[28px] font-black text-slate-900 mt-1">{t('st.title', { name: patient.name.split(' ')[0] })}</h3>
            <p className="text-xs text-slate-500 mt-1">{t('st.sub', { visits: tn('n.visit', n), from: fmt(stops[0].visit.date), to: fmt(stops[n - 1].visit.date) })}</p>
          </div>
          <div className="flex items-center gap-2">
            {!full && (
              <button ref={fullBtnRef} onClick={() => setFull(true)} className="flex items-center px-4 py-2.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 transition mr-1">
                <Maximize2 className="w-3.5 h-3.5 mr-1.5" />{t('st.full' as any)}
              </button>
            )}
            <button onClick={() => go(active - 1)} disabled={active === 0} aria-label={t('st.prev')} className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-35 transition"><ChevronLeft className="w-4 h-4" /></button>
            <button onClick={togglePlay} className="flex items-center px-4 py-2.5 rounded-full bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition">
              {playing ? <Pause className="w-3.5 h-3.5 mr-1.5" /> : atEnd ? <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
              {playing ? t('st.pause') : atEnd ? t('st.replay') : t('st.play')}
            </button>
            <button onClick={() => go(active + 1)} disabled={atEnd} aria-label={t('st.next')} className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-35 transition"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>

        <div ref={boardRef} className="relative m-4 sm:m-6" style={geo ? { height: geo.height } : undefined}>
          {ladder ? (
            <>
              {stage}
              <div ref={cardsRef} className="relative pl-[78px]">
                <svg className="absolute left-0 top-0 w-[80px] h-full overflow-visible pointer-events-none" aria-hidden>
                  {rungs.length > 0 && (
                    <>
                      <line x1="20" y1={rungs[0] - 30} x2="20" y2={rungs[rungs.length - 1] + 30} stroke="#e0e3f5" strokeWidth="6" strokeLinecap="round" />
                      <line x1="60" y1={rungs[0] - 30} x2="60" y2={rungs[rungs.length - 1] + 30} stroke="#e0e3f5" strokeWidth="6" strokeLinecap="round" />
                      {rungs.map((y, i) => (
                        <g key={i}>
                          <line x1="20" y1={y} x2="60" y2={y} stroke={i <= active ? '#6366f1' : '#e0e3f5'} strokeWidth="5" strokeLinecap="round" />
                          <line x1="60" y1={y} x2="78" y2={y} stroke="#e2e8f0" strokeWidth="2" strokeDasharray="3 3" />
                        </g>
                      ))}
                    </>
                  )}
                </svg>
                {stops.map((s, i) => card(s, i))}
                {rungs.length > 0 && (
                  <div className={`st-rung absolute w-14 h-14 -ml-7 -mt-7 rounded-full bg-white border-[3px] border-indigo-500 shadow-lg shadow-indigo-200 overflow-hidden z-10 pointer-events-none`} style={{ left: 40, top: rungs[active] }} aria-hidden>
                    <Person look={look} bust className="w-full h-full" />
                  </div>
                )}
              </div>
            </>
          ) : geo ? (
            <>
              <svg className="absolute inset-0 w-full h-full overflow-visible pointer-events-none" aria-hidden>
                <path ref={pathRef} d={geo.d} fill="none" stroke="#e0e3f5" strokeWidth="14" strokeLinejoin="round" />
                <path ref={doneRef} d={geo.d} fill="none" stroke="#6366f1" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: `0 1e6` }} />
                <path d={geo.d} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="2 12" opacity=".7" />
                {geo.pts.map((p, i) => (
                  <g key={i}>
                    <line x1={p.x} y1={p.cy} x2={p.x} y2={p.y} stroke="#e2e8f0" strokeWidth="2" strokeDasharray="3 4" />
                    <circle cx={p.x} cy={p.y} r="9" fill="#fff" stroke={i <= active ? '#6366f1' : '#e0e3f5'} strokeWidth="4" style={{ transition: 'stroke .4s' }} />
                  </g>
                ))}
              </svg>
              {stage}
              {stops.map((s, i) => card(s, i, { left: geo.cards[i].left, top: geo.cards[i].top, width: geo.cards[i].width, height: CARD_H }))}
              <div ref={tokenRef} className="absolute w-14 h-14 -ml-7 -mt-7 rounded-full bg-white border-[3px] border-indigo-500 shadow-lg shadow-indigo-200 overflow-hidden z-10 pointer-events-none" aria-hidden>
                <Person look={look} bust className="w-full h-full" />
              </div>
            </>
          ) : null}
        </div>
      </div>

      <StoryTrialChart patient={patient} />
      </div>

      {/* ---------- what the whole story adds up to ---------- */}
      <div className="grid gap-5 min-w-0 xl:sticky xl:top-0">
        <Panel title={t('st.take.title')}>
          <ol className="space-y-3">
            {takeaways.map((l, i) => (
              <li key={i} className="flex text-[13.5px] text-slate-700 leading-relaxed">
                <span className="w-[22px] h-[22px] rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-black grid place-items-center mr-3 mt-0.5 shrink-0">{i + 1}</span>{l}
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title={t('st.meds.title')}>
          {model.trials.length === 0 ? <p className="text-sm text-slate-500">{t('st.meds.none')}</p> : (
            <div className="space-y-3">
              {model.trials.map(tr => {
                const l = Math.max(((tr.startMs - firstMs) / span) * 100, 0);
                const w = Math.max(Math.min(((tr.endMs - tr.startMs) / span) * 100, 100 - l), 2);
                const on = v.ms >= tr.startMs - 86400000 && v.ms <= tr.endMs;
                return (
                  <div key={tr.name}>
                    <div className="flex flex-wrap justify-between gap-x-2 text-[13px]">
                      <b className="font-bold text-slate-800">{tr.name}</b>
                      <span className="text-[11.5px] text-slate-500 tabular-nums">
                        {tr.dosages.join(' → ')}{tr.brands.length ? ` · ${tr.brands.join(', ')}` : ''} · {tr.durationKnown ? t('st.meds.days', { n: tr.days }) : t('st.meds.unclear')}
                      </span>
                    </div>
                    <div className="relative h-2 rounded-full bg-slate-100 mt-1.5">
                      <i className="absolute inset-y-0 rounded-full bg-indigo-500 transition-opacity" style={{ left: `${l}%`, width: `${w}%`, opacity: on ? 1 : 0.35 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title={t('st.ev.title')}>
          <div className="divide-y divide-dashed divide-slate-200">
            {model.evidence.map(ev => (
              <div key={ev.trial.name} className="flex justify-between gap-3 py-2 text-[13px]">
                <span className="text-slate-700 min-w-0 truncate">{ev.trial.name}</span>
                <b className="tabular-nums whitespace-nowrap text-slate-900">{ev.first !== undefined && ev.last !== undefined ? t('st.ev.row', { scale: ev.scale ?? '', a: ev.first, b: ev.last }) : <span className="font-normal text-slate-400">{t('st.ev.one')}</span>}</b>
              </div>
            ))}
          </div>
          <p className="text-[11.5px] text-slate-500 leading-relaxed mt-3 p-3 rounded-xl bg-slate-50">{t('st.ev.caveat')}</p>
        </Panel>

        {facilities.length > 0 && (
          <Panel title={t('st.care.title')}>
            <div className="space-y-3">
              {facilities.map((f, i) => (
                <div key={f.name} className="flex items-start">
                  <span className="w-2.5 h-2.5 rounded-full mt-1.5 mr-3 shrink-0" style={{ backgroundColor: facColour(i) }} />
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-slate-800">{f.name}</p>
                    <p className="text-[11.5px] text-slate-500">{f.uhid ?? t('st.care.noUhid')} · {t('st.care.visits', { n: f.visits })}</p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {extras}
      </div>

      {openDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('st.openDoc')} onClick={() => setOpenDoc(null)}>
          <div className="relative bg-white rounded-3xl max-w-2xl w-full max-h-[calc(90vh/var(--app-zoom,1))] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 flex items-center justify-between px-5 py-3 bg-white/95 border-b border-slate-100">
              <p className="text-xs font-bold text-slate-600 truncate">{[openDoc.hospitalName, fmt(openDoc.date)].filter(Boolean).join(' · ')}</p>
              <button onClick={() => setOpenDoc(null)} aria-label={t('st.close')} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500"><X className="w-4 h-4" /></button>
            </div>
            {docFailed ? <p className="p-10 text-center text-sm text-slate-500">{t('st.docMissing')}</p> : <img src={openDoc.imageUrl} alt={t('st.openDoc')} className="w-full" onError={() => setDocFailed(true)} />}
          </div>
        </div>
      )}
    </div>
    </>
  );

  if (!full) return content;
  return (
    <>
      <div className="bg-white rounded-3xl border border-slate-100 clinical-shadow p-10 text-center text-sm text-slate-500">{t('st.fullOpen' as any)}</div>
      {createPortal(
        <div className="fixed inset-0 z-[200] bg-slate-50 overflow-auto" role="dialog" aria-modal="true" aria-label={t('st.title', { name: patient.name.split(' ')[0] })}>
          <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-6 py-3 bg-white/90 backdrop-blur border-b border-slate-100">
            <p className="flex items-center text-[10px] font-black uppercase tracking-widest text-slate-400"><BookOpen className="w-3.5 h-3.5 mr-1.5" aria-hidden />{t('st.full' as any)}</p>
            <button ref={exitRef} onClick={exitFull} className="flex items-center px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold hover:bg-slate-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 transition">
              <X className="w-4 h-4 mr-1.5" />{t('st.exitFull' as any)}
            </button>
          </div>
          <div className="max-w-[1600px] mx-auto p-6">{content}</div>
        </div>,
        document.body,
      )}
    </>
  );
};

export default PatientStory;