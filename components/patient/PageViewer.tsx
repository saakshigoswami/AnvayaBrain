import React, { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ScannedPrescription } from '../../types';
import { useI18n } from '../../lib/i18n';
import { docTypeKey, documentType } from '../../lib/patientView';
import { fmtDate } from './ui';

const ZOOMS = [100, 150, 220, 320];

/** Full-screen reader for a scanned page, with big zoom buttons and next/previous page. */
const PageViewer: React.FC<{ docs: ScannedPrescription[]; index: number; onClose: () => void; onIndex: (i: number) => void }> = ({ docs, index, onClose, onIndex }) => {
  const { t, locale } = useI18n();
  const [zoom, setZoom] = useState(0);
  const [failed, setFailed] = useState(false);
  const doc = docs[index];

  useEffect(() => { setZoom(0); setFailed(false); }, [index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!doc) return null;
  const type = documentType(doc.notes);
  const btn = 'h-12 px-4 rounded-2xl font-bold flex items-center gap-2 transition disabled:opacity-30';

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-3xl h-[94vh] sm:h-[90vh] rounded-t-[2rem] sm:rounded-[2rem] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-100">
          <div className="min-w-0">
            <p className="text-sm font-black uppercase tracking-widest text-indigo-600">{t(docTypeKey(type))}</p>
            <p className="text-lg font-bold text-slate-800 truncate">{doc.hospitalName || ''}</p>
            <p className="text-slate-500">{fmtDate(doc.date, locale)}</p>
          </div>
          <button onClick={onClose} aria-label={t('p.r.close')} className="w-12 h-12 shrink-0 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><X className="w-6 h-6 text-slate-600" /></button>
        </div>

        <div className="flex-1 overflow-auto bg-slate-900 p-3">
          {failed ? (
            <p className="text-slate-300 text-lg text-center mt-16 px-6">{t('p.r.noImage')}</p>
          ) : (
            <img src={doc.imageUrl} alt={doc.hospitalName || ''} style={{ width: `${ZOOMS[zoom]}%`, maxWidth: 'none' }} className="mx-auto block rounded-lg" onError={() => setFailed(true)} />
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-100 grid grid-cols-4 gap-2">
          <button onClick={() => onIndex(index + 1)} disabled={index >= docs.length - 1} className={`${btn} bg-slate-100 text-slate-700 justify-center`} aria-label={t('p.r.older')}><ChevronLeft className="w-5 h-5" /><span className="hidden sm:inline">{t('p.r.older')}</span></button>
          <button onClick={() => setZoom(Math.max(zoom - 1, 0))} disabled={zoom === 0} className={`${btn} bg-slate-100 text-slate-700 justify-center`} aria-label={t('p.r.zoomOut')}><ZoomOut className="w-5 h-5" /></button>
          <button onClick={() => setZoom(Math.min(zoom + 1, ZOOMS.length - 1))} disabled={zoom === ZOOMS.length - 1} className={`${btn} bg-indigo-600 text-white justify-center`} aria-label={t('p.r.zoomIn')}><ZoomIn className="w-5 h-5" /></button>
          <button onClick={() => onIndex(index - 1)} disabled={index <= 0} className={`${btn} bg-slate-100 text-slate-700 justify-center`} aria-label={t('p.r.newer')}><span className="hidden sm:inline">{t('p.r.newer')}</span><ChevronRight className="w-5 h-5" /></button>
        </div>
      </div>
    </div>
  );
};

export default PageViewer;
