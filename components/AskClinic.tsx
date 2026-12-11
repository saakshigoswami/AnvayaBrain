import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquareText, Send, Info, ChevronDown, ChevronUp, AlertTriangle, Loader2, Calculator, X } from 'lucide-react';
import type { Patient } from '../types';
import {
  answerQuestion, routeQuestion, SUGGESTED_QUESTIONS, CAVEAT,
  type ClinicAnswer, type ItemsByPatient,
} from '../lib/clinicQuestions';
import { fetchItemScores } from '../services/clinicItemsService';

type Turn = { id: number; question: string; answer: ClinicAnswer | null };

const AnswerCard: React.FC<{ answer: ClinicAnswer }> = ({ answer }) => {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <div className="bg-white rounded-2xl border border-slate-100 clinical-shadow p-5 space-y-4">
      <div>
        <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">{answer.title}</p>
        <p className="text-base sm:text-lg font-bold text-slate-800 mt-1 leading-snug">{answer.headline}</p>
        <p className="text-xs text-slate-500 mt-1">Based on {answer.basis}</p>
      </div>

      {answer.rows.length > 0 && (
        <ul className="space-y-2">
          {answer.rows.map((r, i) => {
            const key = `${r.patientId}-${i}`;
            const isOpen = !!open[key];
            return (
              <li key={key} className="border border-slate-100 rounded-xl bg-slate-50/60">
                <button
                  type="button"
                  onClick={() => setOpen(o => ({ ...o, [key]: !o[key] }))}
                  aria-expanded={isOpen}
                  className="w-full text-left p-3 flex items-start gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-800">
                      {r.patientName}
                      {r.diagnosis && <span className="ml-2 text-xs font-medium text-slate-500">{r.diagnosis}</span>}
                      {r.patientId !== r.patientName && <span className="ml-2 text-[10px] font-mono text-slate-400">{r.patientId}</span>}
                    </p>
                    <p className="text-sm text-slate-600 mt-0.5">{r.detail}</p>
                  </div>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 mt-1" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" />}
                </button>
                {isOpen && (
                  <div className="px-3 pb-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">From the records</p>
                    <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                      {r.evidence.map((e, j) => <li key={j}>{e}</li>)}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {answer.notes.length > 0 && (
        <div className="space-y-1">
          {answer.notes.map((n, i) => <p key={i} className="text-xs text-slate-600">{n}</p>)}
        </div>
      )}

      <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1.5">
        <p><span className="font-bold text-slate-700">How this was counted: </span>{answer.definition}</p>
        <p className="flex items-start gap-1.5 text-slate-500"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />{CAVEAT}</p>
      </div>
    </div>
  );
};

const NotSupported: React.FC<{ onPick: (q: string) => void }> = ({ onPick }) => (
  <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5">
    <p className="text-sm font-bold text-amber-900 flex items-center gap-2">
      <AlertTriangle className="w-4 h-4" /> I can't answer that question yet.
    </p>
    <p className="text-sm text-amber-800 mt-1">
      I only answer questions I can count exactly from your records, so I don't guess. These are the questions I can answer:
    </p>
    <div className="flex flex-wrap gap-2 mt-3">
      {SUGGESTED_QUESTIONS.map(s => (
        <button key={s.id} type="button" onClick={() => onPick(s.text)}
          className="text-xs font-semibold text-amber-900 bg-white border border-amber-200 rounded-full px-3 py-1.5 hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
          {s.text}
        </button>
      ))}
    </div>
  </div>
);

interface AskClinicProps {
  patients: Patient[];
  /** 'page' = card on the Insights page; 'panel' = inside the side panel opened from the chat button. */
  variant?: 'page' | 'panel';
  onClose?: () => void;
  /** Panel only: focus the question box when this becomes true. */
  active?: boolean;
}

const AskClinic: React.FC<AskClinicProps> = ({ patients, variant = 'page', onClose, active }) => {
  const [items, setItems] = useState<ItemsByPatient>({});
  const [itemsState, setItemsState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ids = useMemo(() => patients.map(p => p.id).join(','), [patients]);
  const panel = variant === 'panel';
  const inputId = panel ? 'ask-clinic-panel-input' : 'ask-clinic-input';
  const titleId = panel ? 'ask-clinic-panel-title' : 'ask-clinic-title';

  useEffect(() => {
    let cancelled = false;
    setItemsState('loading');
    fetchItemScores(ids ? ids.split(',') : [])
      .then(r => { if (!cancelled) { setItems(r.items); setItemsState(r.loaded ? 'ready' : 'unavailable'); } })
      .catch(() => { if (!cancelled) setItemsState('unavailable'); });
    return () => { cancelled = true; };
  }, [ids]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [turns.length]);
  useEffect(() => { if (panel && active) inputRef.current?.focus(); }, [panel, active]);

  const ask = (text: string) => {
    const q = text.trim();
    if (!q) return;
    const routed = routeQuestion(q, patients);
    const answer = routed ? answerQuestion(routed, patients, items, itemsState === 'ready') : null;
    setTurns(t => [...t, { id: nextId.current++, question: q, answer }]);
    setInput('');
  };

  const header = (
    <div className={`flex items-start justify-between gap-3 ${panel ? 'px-4 py-3 border-b border-slate-100' : 'flex-col sm:flex-row mb-4'}`}>
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0">
          <MessageSquareText className="w-5 h-5 text-indigo-600" />
        </div>
        <div className="min-w-0">
          <h2 id={titleId} className={`${panel ? 'text-lg' : 'text-xl'} font-bold text-slate-800`}>Ask your clinic</h2>
          <p className="text-sm text-slate-500">
            {panel ? 'Hi Dr. Rao. Ask about your patients; every number is counted from the records.' : 'Questions answered from your own records, with every patient behind each number.'}
          </p>
        </div>
      </div>
      {panel ? (
        <button type="button" onClick={onClose} aria-label="Close Ask your clinic"
          className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
          <X className="w-5 h-5" />
        </button>
      ) : (
        <span className="self-start inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-3 py-1">
          <Calculator className="w-3.5 h-3.5" /> Counted from records, not generated
        </span>
      )}
    </div>
  );

  const conversation = (
    <>
      {itemsState === 'loading' && (
        <p className="text-xs text-slate-500 flex items-center gap-2 mb-3"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading item-level scale answers…</p>
      )}
      {itemsState === 'unavailable' && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-3">
          Item-level scale answers could not be loaded. Questions about individual symptoms will say so; the others still work.
        </p>
      )}

      {turns.length === 0 && (
        <div className="mb-4">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Try asking</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map(s => (
              <button key={s.id} type="button" onClick={() => ask(s.text)}
                className="text-left text-xs sm:text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-full px-3 py-1.5 hover:bg-indigo-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
                {s.text}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4 mb-4" aria-live="polite">
        {turns.map(t => (
          <div key={t.id} className="space-y-2">
            <div className="flex justify-end">
              <p className="max-w-[90%] sm:max-w-[75%] bg-indigo-600 text-white text-sm font-medium rounded-2xl rounded-br-md px-4 py-2">{t.question}</p>
            </div>
            {t.answer ? <AnswerCard answer={t.answer} /> : <NotSupported onPick={ask} />}
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </>
  );

  const form = (
    <>
      <form onSubmit={e => { e.preventDefault(); ask(input); }} className="flex gap-2">
        <label htmlFor={inputId} className="sr-only">Ask a question about your clinic's patients</label>
        <input
          id={inputId}
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="e.g. Who gained more than 5% weight on an antipsychotic?"
          autoComplete="off"
          className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
        />
        <button type="submit" disabled={!input.trim()}
          className="shrink-0 inline-flex items-center gap-2 px-4 py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2">
          <Send className="w-4 h-4" /><span className={panel ? 'sr-only' : 'hidden sm:inline'}>Ask</span>
        </button>
      </form>
      {turns.length > 0 && (
        <button type="button" onClick={() => setTurns([])} className="mt-2 text-xs font-semibold text-slate-500 hover:text-slate-700 underline-offset-2 hover:underline">
          Clear and show suggested questions
        </button>
      )}
    </>
  );

  const empty = <p className="text-sm text-slate-500 italic py-6 text-center">No patient records are loaded yet, so there is nothing to ask about.</p>;

  if (panel) {
    return (
      <div className="flex flex-col h-full bg-white" aria-labelledby={titleId}>
        {header}
        <div className="flex-1 overflow-y-auto px-4 pt-4 bg-slate-50/50">{patients.length === 0 ? empty : conversation}</div>
        {patients.length > 0 && <div className="px-4 py-3 border-t border-slate-100 bg-white">{form}</div>}
      </div>
    );
  }

  return (
    <section aria-labelledby={titleId} className="bg-white rounded-2xl border border-slate-100 clinical-shadow p-4 sm:p-6 mb-10">
      {header}
      {patients.length === 0 ? empty : <>{conversation}{form}</>}
    </section>
  );
};

/** Round chat button in the bottom corner of the doctor app; opens Ask your clinic as a side panel. */
export const AskClinicLauncher: React.FC<{ patients: Patient[]; hidden?: boolean }> = ({ patients, hidden }) => {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false); // keep the conversation when the panel is closed and reopened
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const show = () => { setMounted(true); setOpen(true); };
  const close = () => { setOpen(false); setTimeout(() => buttonRef.current?.focus(), 0); };

  if (hidden) return null;
  return (
    <>
      {/* The chat button stays in the corner; it turns into a close button while the chat is open. */}
      <button
        ref={buttonRef}
        type="button"
        onClick={open ? close : show}
        aria-label={open ? 'Close Ask your clinic' : 'Ask your clinic'}
        aria-expanded={open}
        className={`${open ? 'hidden sm:flex' : 'flex'} fixed bottom-5 right-5 z-50 h-14 rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 items-center justify-center gap-2 hover:bg-indigo-700 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${open ? 'w-14' : 'pl-4 pr-5'}`}
      >
        {open ? <X className="w-6 h-6" /> : <><MessageSquareText className="w-6 h-6" /><span className="text-sm font-bold hidden sm:inline">Ask your clinic</span></>}
      </button>
      {mounted && (
        <div
          role="dialog"
          aria-label="Ask your clinic"
          className={`${open ? '' : 'hidden'} fixed z-50 inset-0 sm:inset-auto sm:bottom-24 sm:right-5 sm:w-[420px] sm:h-[min(640px,calc(100vh-8rem))] bg-white sm:rounded-2xl overflow-hidden shadow-2xl sm:border border-slate-200`}
        >
          <AskClinic patients={patients} variant="panel" onClose={close} active={open} />
        </div>
      )}
    </>
  );
};

export default AskClinic;
