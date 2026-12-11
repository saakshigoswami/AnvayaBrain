import React, { useCallback, useEffect, useState } from 'react';
import { Send, CheckCircle2, Clock, Loader2, Smartphone } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

// Doctor sends a PHQ-9 or GAD-7 to the patient app. The patient sees it under Check-in; when they submit,
// the request is marked done and the answers join the record (see /api/patient-assessment).

type Req = { id: string; scale: string; due_date: string | null; requested_at: string; completed_at: string | null; requested_by: string | null };
const SCALES = [
  { id: 'PHQ-9', label: 'PHQ-9 · mood' },
  { id: 'GAD-7', label: 'GAD-7 · anxiety' },
] as const;
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const SendTestCard: React.FC<{ patientId: string; doctorName?: string }> = ({ patientId, doctorName = 'Dr. Aditi Rao' }) => {
  const [list, setList] = useState<Req[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'offline'>('loading');
  const [scale, setScale] = useState<'PHQ-9' | 'GAD-7'>('PHQ-9');
  const [due, setDue] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) { setState('offline'); return; }
    const { data, error } = await supabase
      .from('test_requests')
      .select('id, scale, due_date, requested_at, completed_at, requested_by')
      .eq('patient_id', patientId)
      .order('requested_at', { ascending: false })
      .limit(10);
    if (error) { setState('error'); return; }
    setList((data ?? []) as Req[]);
    setState('ready');
  }, [patientId]);

  useEffect(() => { setState('loading'); load(); }, [load]);

  const send = async () => {
    setSending(true);
    setMessage(null);
    const { error } = await supabase.from('test_requests').insert({
      patient_id: patientId, scale, requested_by: doctorName, due_date: due || null,
    });
    setSending(false);
    if (error) { setMessage({ ok: false, text: 'Could not send. Check the connection and try again.' }); return; }
    setMessage({ ok: true, text: `${scale} sent. The patient will see it in their app under Check-in.` });
    setDue('');
    load();
  };

  const today = new Date().toISOString().slice(0, 10);
  return (
    <section className="bg-white rounded-2xl border border-slate-100 clinical-shadow p-5 sm:p-6" aria-labelledby="send-test-title">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0"><Smartphone className="w-5 h-5 text-emerald-600" /></div>
        <div>
          <h4 id="send-test-title" className="text-base font-bold text-slate-800">Send a test to the patient's app</h4>
          <p className="text-sm text-slate-500">The patient answers at home; the scores and item answers join this record.</p>
        </div>
      </div>

      {state === 'offline' ? (
        <p className="text-sm text-slate-500">Sending tests needs the database connection, which is not set up in this copy.</p>
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-end gap-3">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Test</p>
              <div className="flex gap-2" role="radiogroup" aria-label="Test to send">
                {SCALES.map(s => (
                  <button key={s.id} type="button" role="radio" aria-checked={scale === s.id} onClick={() => setScale(s.id)}
                    className={`px-3 py-2 rounded-lg border text-sm font-bold transition ${scale === s.id ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Complete by (optional)</span>
              <input type="date" min={today} value={due} onChange={e => setDue(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            </label>
            <button type="button" onClick={send} disabled={sending || state === 'loading'}
              className="md:ml-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-50">
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send to patient app
            </button>
          </div>
          {message && <p className={`mt-3 text-sm font-semibold ${message.ok ? 'text-emerald-700' : 'text-rose-700'}`} role="status">{message.text}</p>}

          <div className="mt-5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Sent to this patient</p>
            {state === 'loading' && <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>}
            {state === 'error' && <p className="text-sm text-rose-700">Could not load the tests sent. <button className="underline font-semibold" onClick={load}>Try again</button></p>}
            {state === 'ready' && list.length === 0 && <p className="text-sm text-slate-500">No tests sent yet.</p>}
            {state === 'ready' && list.length > 0 && (
              <ul className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {list.map(r => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                    <span className="font-bold text-slate-800">{r.scale}<span className="ml-2 font-medium text-slate-500">sent {fmt(r.requested_at)}{r.due_date ? ` · due ${fmt(r.due_date)}` : ''}</span></span>
                    {r.completed_at
                      ? <span className="inline-flex items-center gap-1 text-emerald-700 font-bold"><CheckCircle2 className="w-4 h-4" /> Completed {fmt(r.completed_at)}</span>
                      : <span className="inline-flex items-center gap-1 text-amber-700 font-bold"><Clock className="w-4 h-4" /> Waiting for patient</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default SendTestCard;
