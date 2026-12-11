import React, { useMemo, useState } from 'react';
import { FileText, X, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Patient, ScannedPrescription } from '../types';

const DOC_LABELS: Record<string, string> = {
  prescription: 'Prescription',
  ecg: 'ECG',
  scale: 'Rating scale',
  radiology: 'Radiology report',
  lab: 'Lab report',
  discharge: 'Discharge summary',
};

const docType = (rx: ScannedPrescription): string => {
  const m = rx.notes?.match(/Document type:\s*([A-Za-z_ -]+)/i);
  return (m?.[1] ?? 'prescription').trim().toLowerCase();
};
const docLabel = (t: string) => DOC_LABELS[t] ?? t.charAt(0).toUpperCase() + t.slice(1);
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

const ZOOMS = [100, 150, 200, 300];

export const PaperTrail: React.FC<{ documents: ScannedPrescription[], onOpen: (d: ScannedPrescription) => void }> = ({ documents, onOpen }) => {
  const docs = useMemo(() => [...documents].sort((a, b) => a.date.localeCompare(b.date)), [documents]);
  
  const allMs = useMemo(() => {
    const pts = docs.map(d => new Date(d.date).getTime()).filter(n => !Number.isNaN(n));
    if (pts.length === 0) return [Date.now() - 365 * 24 * 60 * 60 * 1000, Date.now()];
    return pts;
  }, [docs]);

  const rawMin = Math.min(...allMs);
  const rawMax = Math.max(...allMs);
  const pad = Math.max((rawMax - rawMin) * 0.1, 30 * 24 * 60 * 60 * 1000);
  const minMs = rawMin - pad;
  const maxMs = rawMax + pad;
  const span = maxMs - minMs;
  const pos = (ms: number) => ((ms - minMs) / span) * 100;

  const ticks = useMemo(() => {
    const out: { ms: number; label: string; isYear: boolean }[] = [];
    const d = new Date(minMs);
    d.setDate(1); d.setHours(0,0,0,0);
    if (d.getTime() < minMs) d.setMonth(d.getMonth() + 1);

    let lastYear = -1;
    while (d.getTime() <= maxMs) {
      const year = d.getFullYear();
      const month = d.toLocaleDateString('en-IN', { month: 'short' });
      const showYear = year !== lastYear;
      out.push({ 
        ms: d.getTime(), 
        label: showYear ? `${month} ’${String(year).slice(2)}` : month,
        isYear: showYear 
      });
      lastYear = year;
      d.setMonth(d.getMonth() + 1);
    }
    return out;
  }, [minMs, maxMs]);

  // Group by date to handle stacking
  const stackedDocs = useMemo(() => {
    const groups: Record<string, ScannedPrescription[]> = {};
    docs.forEach(d => {
      if (!groups[d.date]) groups[d.date] = [];
      groups[d.date].push(d);
    });
    return Object.entries(groups).map(([date, list]) => ({
      date,
      ms: new Date(date).getTime(),
      items: list
    }));
  }, [docs]);

  const getAbbr = (type: string) => {
    switch (type) {
      case 'prescription': return 'RX';
      case 'ecg': return 'ECG';
      case 'lab': return 'LAB';
      case 'scale': return 'PSY';
      case 'radiology': return 'RAD';
      case 'discharge': return 'DS';
      default: return type.substring(0, 3).toUpperCase();
    }
  };

  const getColor = (abbr: string) => {
    switch (abbr) {
      case 'LAB': return 'border-rose-600/30 bg-rose-50 text-rose-700';
      case 'ECG': return 'border-indigo-600/20 bg-indigo-50 text-indigo-700';
      case 'PSY': return 'border-slate-300 bg-slate-50 text-slate-600';
      default: return 'border-blue-600/20 bg-blue-50 text-blue-700';
    }
  };

  const rxCount = docs.filter(d => docType(d) === 'prescription').length;
  const otherCount = docs.length - rxCount;

  return (
    <div className="bg-white rounded-[2rem] border border-slate-100 clinical-shadow overflow-hidden mb-8">
      <div className="p-8 flex items-start gap-12">
        <div className="w-48 shrink-0">
          <p className="text-2xl font-black text-slate-800">{docs.length} pages</p>
          <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">
            {rxCount} prescriptions · {otherCount} other
          </p>
        </div>

        <div className="flex-1 relative pb-4">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">The paper trail</h3>
            <span className="text-[10px] font-bold text-slate-400">Every page in the record. Click one to open it.</span>
          </div>

          <div className="relative min-h-[140px]">
            {/* Ticks */}
            <div className="absolute top-0 inset-x-0 h-6 border-b border-slate-100">
              {ticks.map(t => (
                <div key={t.ms} className="absolute top-0 -translate-x-1/2 flex flex-col items-center" style={{ left: `${pos(t.ms)}%` }}>
                  <span className={`text-[9px] font-bold whitespace-nowrap ${t.isYear ? 'text-slate-800' : 'text-slate-400'}`}>{t.label}</span>
                  <div className={`w-px h-1 mt-1 ${t.isYear ? 'bg-slate-400' : 'bg-slate-200'}`}></div>
                </div>
              ))}
            </div>

            {/* Grid vertical lines */}
            <div className="absolute inset-0 pointer-events-none mt-6">
              {ticks.map(t => (
                <div key={t.ms} className="absolute inset-y-0 w-px bg-slate-50" style={{ left: `${pos(t.ms)}%` }} />
              ))}
            </div>

            {/* Documents */}
            <div className="pt-8 relative z-10">
              {stackedDocs.map((group, groupIdx) => (
                <div key={groupIdx} className="absolute flex flex-col gap-1 items-center" style={{ left: `${pos(group.ms)}%`, transform: 'translateX(-50%)' }}>
                  {group.items.map((d, i) => {
                    const abbr = getAbbr(docType(d));
                    return (
                      <button
                        key={d.id}
                        onClick={() => onOpen(d)}
                        className={`w-10 h-7 flex items-center justify-center text-[10px] font-black rounded-md border-2 transition-all hover:scale-110 hover:shadow-md ${getColor(abbr)}`}
                        title={`${docLabel(docType(d))} - ${fmtDate(d.date)}`}
                      >
                        {abbr}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const PatientDocuments: React.FC<{ patient: Patient }> = ({ patient }) => {
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [zoomIdx, setZoomIdx] = useState(0);
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  // Most recent first.
  const docs = useMemo(
    () => [...(patient.prescriptions ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [patient.prescriptions]
  );
  const types = useMemo(() => Array.from(new Set(docs.map(docType))), [docs]);
  const visible = docs.filter(d => typeFilter === 'all' || docType(d) === typeFilter);

  const groups = useMemo(() => {
    const map = new Map<string, ScannedPrescription[]>();
    visible.forEach(d => {
      if (!map.has(d.date)) map.set(d.date, []);
      map.get(d.date)!.push(d);
    });
    return Array.from(map.entries());
  }, [visible]);

  if (docs.length === 0) {
    return (
      <div className="bg-white p-12 rounded-3xl border border-dashed border-slate-200 text-center text-slate-400">
        <FileText className="w-10 h-10 mx-auto mb-4" />
        <p className="font-bold text-slate-600">No original prescriptions or reports for this patient yet.</p>
        <p className="text-sm mt-1">Scanned pages will appear here, newest first.</p>
      </div>
    );
  }

  const open = openIndex !== null ? visible[openIndex] : null;
  const openAt = (d: ScannedPrescription) => { setOpenIndex(visible.indexOf(d)); setZoomIdx(0); };
  const step = (delta: number) => {
    if (openIndex === null) return;
    setOpenIndex((openIndex + delta + visible.length) % visible.length);
    setZoomIdx(0);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PaperTrail documents={docs} onOpen={openAt} />

      <div className="bg-white p-6 rounded-3xl border border-slate-100 clinical-shadow">
        <h3 className="text-lg font-bold text-slate-800">Original prescriptions and reports</h3>
        <p className="text-sm text-slate-500 mt-1">{docs.length} page{docs.length === 1 ? '' : 's'} on file for {patient.name}, newest first. Click a page to read it at full size.</p>
        <div className="flex flex-wrap gap-2 mt-4">
          {['all', ...types].map(t => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold border transition ${typeFilter === t ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}
            >
              {t === 'all' ? `All (${docs.length})` : `${docLabel(t)} (${docs.filter(d => docType(d) === t).length})`}
            </button>
          ))}
        </div>
      </div>

      {groups.map(([date, list]) => (
        <section key={date}>
          <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{fmtDate(date)}</h4>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {list.map(d => (
              <button
                key={d.id}
                onClick={() => openAt(d)}
                className="bg-white rounded-2xl border border-slate-100 clinical-shadow overflow-hidden text-left hover:border-indigo-300 hover:shadow-lg transition"
              >
                <div className="h-40 bg-slate-100 flex items-center justify-center overflow-hidden">
                  {failed[d.id] ? (
                    <span className="text-xs text-slate-400 px-3 text-center">Image not available</span>
                  ) : (
                    <img src={d.imageUrl} alt={`${docLabel(docType(d))} dated ${fmtDate(d.date)}`} loading="lazy" className="w-full h-full object-cover object-top" onError={() => setFailed(f => ({ ...f, [d.id]: true }))} />
                  )}
                </div>
                <div className="p-3">
                  <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">{docLabel(docType(d))}</span>
                  <p className="text-sm font-bold text-slate-700 truncate mt-1">{d.hospitalName || 'Facility not recorded'}</p>
                  {d.doctorName && <p className="text-xs text-slate-400 truncate">{d.doctorName}</p>}
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}

      {open && (
        <div className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOpenIndex(null)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[calc(92vh/var(--app-zoom,1))] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-bold text-slate-800 truncate">{docLabel(docType(open))} · {open.hospitalName || 'Facility not recorded'}</p>
                <p className="text-xs text-slate-500">{fmtDate(open.date)}{open.doctorName ? ` · ${open.doctorName}` : ''} · page {openIndex! + 1} of {visible.length}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => step(-1)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500" aria-label="Newer page"><ChevronLeft className="w-5 h-5" /></button>
                <button onClick={() => step(1)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500" aria-label="Older page"><ChevronRight className="w-5 h-5" /></button>
                <button onClick={() => setZoomIdx(Math.max(zoomIdx - 1, 0))} className="p-2 hover:bg-slate-100 rounded-full text-slate-500" aria-label="Zoom out"><ZoomOut className="w-5 h-5" /></button>
                <span className="text-xs font-bold text-slate-500 w-10 text-center">{ZOOMS[zoomIdx]}%</span>
                <button onClick={() => setZoomIdx(Math.min(zoomIdx + 1, ZOOMS.length - 1))} className="p-2 hover:bg-slate-100 rounded-full text-slate-500" aria-label="Zoom in"><ZoomIn className="w-5 h-5" /></button>
                <button onClick={() => setOpenIndex(null)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400" aria-label="Close"><X className="w-5 h-5" /></button>
              </div>
            </div>
            <div className="grid md:grid-cols-5 flex-1 overflow-hidden">
              <div className="md:col-span-3 bg-slate-900 overflow-auto p-4">
                {failed[open.id] ? (
                  <p className="text-slate-400 text-sm text-center mt-12">The page image is not available in this deployment.</p>
                ) : (
                  <img src={open.imageUrl} alt="Original page" style={{ width: `${ZOOMS[zoomIdx]}%`, maxWidth: 'none' }} className="mx-auto block" onError={() => setFailed(f => ({ ...f, [open.id]: true }))} />
                )}
              </div>
              <div className="md:col-span-2 p-6 space-y-4 overflow-auto">
                {open.items.length > 0 && (
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Extracted medicines</p>
                    {open.items.map((it, i) => (
                      <p key={i} className="text-sm text-slate-700">{it.name} {it.dosage} {it.frequency} {it.duration}</p>
                    ))}
                  </div>
                )}
                {open.rawText && (
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Transcription</p>
                    <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans">{open.rawText}</pre>
                  </div>
                )}
                {open.notes && <p className="text-xs text-slate-400">{open.notes}</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientDocuments;
