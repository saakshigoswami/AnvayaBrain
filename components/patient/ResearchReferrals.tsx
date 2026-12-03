import React, { useRef, useState } from 'react';
import { FlaskConical, MapPin, MessageSquare, CheckCircle2, XCircle, Loader2, ShieldCheck, ChevronDown, ChevronUp, AlertCircle, RotateCcw } from 'lucide-react';
import type { Patient, ResearchReferral, ResearchReferralStatus } from '../../types';
import type { ResearchConsentAction } from '../../api/_lib/researchReferral';
import { RESEARCH_LIBRARY } from '../../lib/researchLibrary';
import { useI18n } from '../../lib/i18n';
import { Card, PageTitle, fmtDate } from './ui';

interface Props {
  patient: Patient;
  onUpdate: (updated: Patient) => void;
}

const STATUS_BADGE: Record<Exclude<ResearchReferralStatus, 'cancelled'>, { cls: string }> = {
  referred: { cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  seen: { cls: 'bg-sky-100 text-sky-900 border-sky-200' },
  consented: { cls: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  declined: { cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  withdrawn: { cls: 'bg-rose-100 text-rose-800 border-rose-200' },
};

const ResearchReferrals: React.FC<Props> = ({ patient, onUpdate }) => {
  const { t, locale } = useI18n();
  const tt = (k: string, v?: Record<string, string | number>) => t(k as any, v as any);
  const referrals = (patient.researchReferrals ?? []).filter(r => r.status !== 'cancelled');

  const [openIds, setOpenIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const r of referrals) {
      if (r.status !== 'referred') initial[r.id] = true;
    }
    return initial;
  });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{ referralId: string; action: ResearchConsentAction } | null>(null);
  const seenSent = useRef<Set<string>>(new Set());

  const applyStatus = (id: string, nextStatus: ResearchReferralStatus) => {
    const now = new Date().toISOString();
    const updated = (patient.researchReferrals ?? []).map((r): ResearchReferral => {
      if (r.id !== id) return r;
      return {
        ...r,
        status: nextStatus,
        ...(nextStatus === 'seen' ? { seenAt: r.seenAt ?? now } : {}),
        ...(nextStatus === 'consented' || nextStatus === 'declined' ? { respondedAt: now } : {}),
      };
    });
    onUpdate({ ...patient, researchReferrals: updated });
  };

  const sendAction = async (referralId: string, action: ResearchConsentAction) => {
    setBusyId(referralId);
    setErrorState(null);
    try {
      const res = await fetch('/api/research-consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId: patient.id, dob: patient.dob, referralId, action }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) {
        setErrorState({ referralId, action });
        return;
      }
      applyStatus(referralId, body.status as ResearchReferralStatus);
      if (action === 'withdraw') setConfirmWithdrawId(null);
    } catch {
      setErrorState({ referralId, action });
    } finally {
      setBusyId(null);
    }
  };

  const toggleOpen = (r: ResearchReferral) => {
    const next = !openIds[r.id];
    setOpenIds(prev => ({ ...prev, [r.id]: next }));
    if (next && r.status === 'referred' && !seenSent.current.has(r.id)) {
      seenSent.current.add(r.id);
      void sendAction(r.id, 'seen');
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle title={tt('p.rs.title')} sub={tt('p.rs.sub')} />

      {referrals.length === 0 ? (
        <Card className="p-8 text-center">
          <FlaskConical className="w-10 h-10 mx-auto text-slate-300 mb-3" aria-hidden />
          <p className="text-lg text-slate-500">{tt('p.rs.empty')}</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {referrals.map(r => {
            const study = RESEARCH_LIBRARY.find(e => e.id === r.studyId);
            const title = study?.patientTitle ?? r.studyTitle;
            const isOpen = Boolean(openIds[r.id]);
            const isBusy = busyId === r.id;
            const badge = STATUS_BADGE[r.status as Exclude<ResearchReferralStatus, 'cancelled'>] ?? STATUS_BADGE.referred;
            const canDecide = r.status === 'referred' || r.status === 'seen';

            return (
              <Card key={r.id} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleOpen(r)}
                  aria-expanded={isOpen}
                  className="w-full text-left p-5 sm:p-6 flex items-start justify-between gap-4 hover:bg-slate-50/70 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${r.status === 'referred' ? 'bg-amber-500 text-white shadow-md shadow-amber-200' : 'bg-indigo-50 text-indigo-600'}`}>
                      <FlaskConical className="w-6 h-6" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        {r.status === 'referred' && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-xs font-black">{tt('p.rs.new')}</span>
                        )}
                        <span className={`px-3 py-0.5 rounded-full text-xs font-bold border ${badge.cls}`}>
                          {tt(`p.rs.status.${r.status}`)}
                        </span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-800 leading-snug">{title}</h2>
                      <p className="text-sm text-slate-500 mt-1">{tt('p.rs.suggestedOn', { date: fmtDate(r.referredAt, locale) })}</p>
                    </div>
                  </div>
                  <span className="shrink-0 w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 mt-1">
                    {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-slate-100 space-y-4">
                    {study?.patientWhat && (
                      <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                        <p className="text-sm font-black text-slate-500 uppercase tracking-wide">{tt('p.rs.what')}</p>
                        <p className="text-base sm:text-lg text-slate-800 mt-1 leading-relaxed">{study.patientWhat}</p>
                      </div>
                    )}

                    {study?.patientWhere && (
                      <p className="flex items-start gap-2.5 text-base text-slate-700 px-1">
                        <MapPin className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" aria-hidden />
                        <span><strong className="font-bold">{tt('p.rs.where')}: </strong>{study.patientWhere}</span>
                      </p>
                    )}

                    {r.note && (
                      <div className="rounded-2xl bg-amber-50 border border-amber-100 p-4 flex gap-3">
                        <MessageSquare className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden />
                        <div>
                          <p className="text-sm font-black text-amber-800">{tt('p.rs.note')}</p>
                          <p className="text-base text-slate-700 mt-0.5 leading-snug">{r.note}</p>
                        </div>
                      </div>
                    )}

                    {errorState?.referralId === r.id && (
                      <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="flex items-center gap-2 text-base font-bold text-rose-800">
                          <AlertCircle className="w-5 h-5 shrink-0" />{tt('p.rs.error')}
                        </span>
                        <button type="button" onClick={() => sendAction(errorState.referralId, errorState.action)}
                          className="h-10 px-4 rounded-xl bg-rose-600 text-white text-sm font-black inline-flex items-center gap-1.5 hover:bg-rose-700">
                          <RotateCcw className="w-4 h-4" />{tt('p.rs.retry')}
                        </button>
                      </div>
                    )}

                    {canDecide && (
                      <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-4 sm:p-5 space-y-4">
                        <div className="flex items-start gap-3">
                          <ShieldCheck className="w-6 h-6 text-indigo-600 shrink-0 mt-0.5" aria-hidden />
                          <p className="text-base text-slate-700 leading-relaxed">{tt('p.rs.consentText')}</p>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-3">
                          <button type="button" disabled={isBusy} onClick={() => sendAction(r.id, 'consent')}
                            className="h-14 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-base font-black flex items-center justify-center gap-2 shadow-md shadow-emerald-200 transition">
                            {isBusy ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                            {tt('p.rs.agree')}
                          </button>
                          <button type="button" disabled={isBusy} onClick={() => sendAction(r.id, 'decline')}
                            className="h-14 px-5 rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-base font-bold flex items-center justify-center gap-2 transition">
                            <XCircle className="w-5 h-5 text-slate-400" />
                            {tt('p.rs.decline')}
                          </button>
                        </div>
                      </div>
                    )}

                    {r.status === 'consented' && (
                      <div className="pt-2">
                        {confirmWithdrawId === r.id ? (
                          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
                            <p className="text-base font-bold text-rose-900">{tt('p.rs.withdrawConfirm')}</p>
                            <div className="flex flex-wrap gap-2">
                              <button type="button" disabled={isBusy} onClick={() => sendAction(r.id, 'withdraw')}
                                className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-black inline-flex items-center gap-2">
                                {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                                {tt('p.rs.withdrawYes')}
                              </button>
                              <button type="button" disabled={isBusy} onClick={() => setConfirmWithdrawId(null)}
                                className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50">
                                {tt('p.rs.withdrawKeep')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setConfirmWithdrawId(r.id)}
                            className="h-11 px-4 rounded-xl border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 text-sm font-bold transition">
                            {tt('p.rs.withdraw')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ResearchReferrals;
