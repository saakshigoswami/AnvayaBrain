import React, { useState } from 'react';
import { ClipboardCheck, ChevronLeft, CheckCircle2, Phone, HeartHandshake, Loader2, Clock, ArrowRight, AlertCircle } from 'lucide-react';
import type { Patient, TestRequest } from '../../types';
import { useI18n } from '../../lib/i18n';
import { SELF_REPORT, ANSWER_KEYS, type SelfReportScale } from '../../api/_lib/selfReport';
import { Card, PageTitle } from './ui';

// Patient self-report check-in (PHQ-9 or GAD-7). The patient never sees a score or a severity label:
// the server scores the answers and stores them for the doctor. A positive self-harm answer shows helplines at once.

type Step =
  | { kind: 'choose' }
  | { kind: 'question'; scale: SelfReportScale; index: number }
  | { kind: 'review'; scale: SelfReportScale }
  | { kind: 'done'; showHelp: boolean };

const CHOICES: { scale: SelfReportScale; titleKey: string; descKey: string; tint: string }[] = [
  { scale: 'PHQ-9', titleKey: 'p.ci.phq9.title', descKey: 'p.ci.phq9.desc', tint: 'from-indigo-50 to-white border-indigo-100' },
  { scale: 'GAD-7', titleKey: 'p.ci.gad7.title', descKey: 'p.ci.gad7.desc', tint: 'from-emerald-50 to-white border-emerald-100' },
];

const HelpLines: React.FC = () => {
  const { t } = useI18n();
  return (
    <div className="rounded-[1.75rem] border-2 border-rose-200 bg-rose-50 p-6" role="alert">
      <div className="flex items-start gap-3">
        <HeartHandshake className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-xl font-black text-rose-800">{t('p.ci.helpNow' as any)}</p>
          <p className="text-base text-rose-800/90 mt-1 leading-snug">{t('p.ci.helpText' as any)}</p>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 mt-5">
        {[{ n: '14416', label: t('p.ci.teleManas' as any) }, { n: '112', label: t('p.ci.emergency' as any) }].map(x => (
          <a key={x.n} href={`tel:${x.n}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white border-2 border-rose-100 px-5 py-4 hover:bg-rose-100/60 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300">
            <span className="min-w-0">
              <span className="block text-sm font-bold text-rose-700 leading-snug">{x.label}</span>
              <span className="block text-3xl font-black text-rose-600 tracking-wide">{x.n}</span>
            </span>
            <span className="shrink-0 h-11 px-4 rounded-xl bg-rose-600 text-white font-black flex items-center gap-2"><Phone className="w-5 h-5" />{t('p.ci.call' as any)}</span>
          </a>
        ))}
      </div>
    </div>
  );
};

const CheckIn: React.FC<{ patient: Patient; onRequestDone?: (id: string) => void }> = ({ patient, onRequestDone }) => {
  const { t, locale } = useI18n();
  const requests: TestRequest[] = patient.testRequests ?? [];
  const [requestId, setRequestId] = useState<string | null>(null);
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  const tt = (k: string, v?: Record<string, string | number>) => t(k as any, v as any);
  const [step, setStep] = useState<Step>({ kind: 'choose' });
  const [answers, setAnswers] = useState<number[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = (scale: SelfReportScale, fromRequest: string | null = null) => {
    setRequestId(fromRequest);
    setAnswers(new Array(SELF_REPORT[scale].questionKeys.length).fill(-1));
    setError(null);
    setStep({ kind: 'question', scale, index: 0 });
  };

  const choose = (scale: SelfReportScale, index: number, value: number, fromReview: boolean) => {
    const next = [...answers];
    next[index] = value;
    setAnswers(next);
    const total = SELF_REPORT[scale].questionKeys.length;
    // Stay on a positive self-harm answer so the helplines are seen before moving on.
    if (SELF_REPORT[scale].safetyItem === index && value > 0) return;
    if (fromReview || index + 1 >= total) setStep({ kind: 'review', scale });
    else setStep({ kind: 'question', scale, index: index + 1 });
  };

  const send = async (scale: SelfReportScale) => {
    setSending(true);
    setError(null);
    try {
      const res = await fetch('/api/patient-assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId: patient.id, dob: patient.dob, scale, answers, ...(requestId ? { requestId } : {}) }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) { setError(tt('p.ci.errorSignIn')); return; }
      if (!res.ok || !body.ok) { setError(tt('p.ci.error')); return; }
      if (requestId) onRequestDone?.(requestId);
      setRequestId(null);
      setStep({ kind: 'done', showHelp: Boolean(body.showHelp) });
    } catch {
      setError(tt('p.ci.error'));
    } finally {
      setSending(false);
    }
  };

  if (step.kind === 'choose') {
    return (
      <div className="space-y-6">
        <PageTitle title={tt('p.ci.title')} sub={tt('p.ci.sub')} />
        {requests.length > 0 && (
          <div className="rounded-[1.75rem] border-2 border-amber-200 bg-amber-50 p-5 md:p-6">
            <p className="text-xl font-black text-amber-900">{tt('p.ci.req.title')}</p>
            <ul className="mt-3 space-y-3">
              {requests.map(r => (
                <li key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border border-amber-100 px-5 py-4">
                  <span className="min-w-0">
                    <span className="block text-lg font-black text-slate-800">{tt(r.scale === 'PHQ-9' ? 'p.ci.phq9.title' : 'p.ci.gad7.title')}</span>
                    <span className="block text-sm text-slate-500">
                      {tt('p.ci.req.by', { doctor: r.requestedBy || tt('p.ci.req.yourDoctor'), date: day(r.requestedAt) })}
                      {r.dueDate ? ` · ${tt('p.ci.req.due', { date: day(r.dueDate) })}` : ''}
                    </span>
                  </span>
                  <button type="button" onClick={() => start(r.scale, r.id)}
                    className="shrink-0 h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black flex items-center justify-center gap-2">{tt('p.ci.start')}<ArrowRight className="w-4 h-4" /></button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-5">
          {CHOICES.map(c => (
            <button key={c.scale} type="button" onClick={() => start(c.scale)}
              className={`group text-left rounded-[1.75rem] border-2 bg-gradient-to-br ${c.tint} p-6 shadow-lg shadow-slate-200/50 hover:-translate-y-0.5 hover:shadow-xl transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300`}>
              <span className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center"><ClipboardCheck className="w-6 h-6 text-indigo-600" /></span>
              <p className="text-2xl font-black text-slate-800 mt-4">{tt(c.titleKey)}</p>
              <p className="text-base text-slate-500 mt-1 leading-snug">{tt(c.descKey)}</p>
              <div className="flex items-center justify-between mt-6">
                <span className="text-sm font-bold text-slate-400 flex items-center gap-1.5"><Clock className="w-4 h-4" />{tt('p.ci.minutes')}</span>
                <span className="h-11 px-5 rounded-xl bg-indigo-600 text-white font-black flex items-center gap-2 group-hover:bg-indigo-700">{tt('p.ci.start')}<ArrowRight className="w-4 h-4" /></span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (step.kind === 'question') {
    const def = SELF_REPORT[step.scale];
    const total = def.questionKeys.length;
    const value = answers[step.index];
    const safetyShown = def.safetyItem === step.index && value > 0;
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => (step.index === 0 ? setStep({ kind: 'choose' }) : setStep({ ...step, index: step.index - 1 }))}
            className="h-11 px-4 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 flex items-center gap-1 hover:bg-slate-50">
            <ChevronLeft className="w-5 h-5" />{step.index === 0 ? tt('p.ci.cancel') : tt('p.ci.back')}
          </button>
          <span className="text-sm font-bold text-slate-500">{tt('p.ci.progress', { n: step.index + 1, total })}</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
          <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${((step.index + (value >= 0 ? 1 : 0)) / total) * 100}%` }} />
        </div>
        <Card className="p-6 md:p-8">
          <p className="text-base font-bold text-slate-500">{tt('p.ci.lead')}</p>
          <h2 className="text-2xl md:text-3xl font-black text-slate-800 mt-2 leading-snug" id="ci-question">{tt(def.questionKeys[step.index])}</h2>
          <div className="grid md:grid-cols-2 gap-3 mt-6" role="radiogroup" aria-labelledby="ci-question">
            {ANSWER_KEYS.map((k, v) => (
              <button key={k} type="button" role="radio" aria-checked={value === v} onClick={() => choose(step.scale, step.index, v, false)}
                className={`text-left px-5 py-4 rounded-2xl border-2 text-lg font-bold transition flex items-center gap-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${value === v ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50'}`}>
                <span className={`w-6 h-6 rounded-full border-2 shrink-0 flex items-center justify-center ${value === v ? 'border-white' : 'border-slate-300'}`}>
                  {value === v && <span className="w-3 h-3 rounded-full bg-white" />}
                </span>
                {tt(k)}
              </button>
            ))}
          </div>
        </Card>
        {safetyShown && (
          <>
            <HelpLines />
            <div className="flex justify-end">
              <button type="button" onClick={() => setStep(step.index + 1 >= total ? { kind: 'review', scale: step.scale } : { ...step, index: step.index + 1 })}
                className="h-12 px-6 rounded-xl bg-indigo-600 text-white font-black flex items-center gap-2 hover:bg-indigo-700">{tt('p.ci.review')}<ArrowRight className="w-5 h-5" /></button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (step.kind === 'review') {
    const def = SELF_REPORT[step.scale];
    const complete = answers.every(a => a >= 0);
    const safety = def.safetyItem !== undefined && answers[def.safetyItem] > 0;
    return (
      <div className="space-y-5">
        <PageTitle title={tt('p.ci.review')} sub={tt('p.ci.reviewSub')} />
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {def.questionKeys.map((q, i) => (
            <button key={q} type="button" onClick={() => setStep({ kind: 'question', scale: step.scale, index: i })}
              className="w-full text-left px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-2 hover:bg-slate-50 focus:outline-none focus-visible:bg-indigo-50">
              <span className="text-base text-slate-700 leading-snug md:pr-6"><span className="font-black text-slate-400 mr-2">{i + 1}.</span>{tt(q)}</span>
              <span className={`shrink-0 self-start md:self-auto px-3 py-1.5 rounded-lg text-sm font-black ${answers[i] >= 0 ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-700'}`}>
                {answers[i] >= 0 ? tt(ANSWER_KEYS[answers[i]]) : '—'}
              </span>
            </button>
          ))}
        </Card>
        {safety && <HelpLines />}
        <p className="text-sm text-slate-500 leading-snug">{tt('p.ci.privacy')}</p>
        {error && (
          <p className="flex items-start gap-2 text-base font-bold text-rose-700 bg-rose-50 border border-rose-100 rounded-2xl px-4 py-3" role="alert">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />{error}
          </p>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3">
          <button type="button" onClick={() => setStep({ kind: 'question', scale: step.scale, index: def.questionKeys.length - 1 })}
            className="h-12 px-5 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 flex items-center justify-center gap-1 hover:bg-slate-50">
            <ChevronLeft className="w-5 h-5" />{tt('p.ci.back')}
          </button>
          <button type="button" disabled={!complete || sending} onClick={() => send(step.scale)}
            className="h-12 px-7 rounded-xl bg-emerald-600 text-white text-lg font-black flex items-center justify-center gap-2 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-emerald-200">
            {sending ? <><Loader2 className="w-5 h-5 animate-spin" />{tt('p.ci.sending')}</> : error ? tt('p.ci.retry') : tt('p.ci.send')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="p-8 md:p-10 text-center">
        <span className="mx-auto w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center"><CheckCircle2 className="w-9 h-9 text-emerald-600" /></span>
        <h1 className="text-3xl font-black text-slate-800 mt-4">{tt('p.ci.sent')}</h1>
        <p className="text-lg text-slate-500 mt-2 max-w-lg mx-auto leading-snug">{tt('p.ci.sentSub')}</p>
        <button type="button" onClick={() => setStep({ kind: 'choose' })}
          className="mt-6 h-12 px-6 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-50">{tt('p.ci.another')}</button>
      </Card>
      {step.showHelp && <HelpLines />}
    </div>
  );
};

export default CheckIn;
