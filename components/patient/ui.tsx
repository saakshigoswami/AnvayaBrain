import React from 'react';
import { Sun, CloudSun, Moon } from 'lucide-react';
import type { Slot } from '../../lib/patientSchedule';

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`bg-white rounded-[1.75rem] border border-slate-100 shadow-lg shadow-slate-200/50 ${className}`}>{children}</div>
);

export const PageTitle: React.FC<{ title: string; sub?: string }> = ({ title, sub }) => (
  <div className="mb-5">
    <h1 className="text-3xl font-black text-slate-800 leading-tight">{title}</h1>
    {sub && <p className="text-lg text-slate-500 mt-1.5 leading-snug">{sub}</p>}
  </div>
);

/** Look of each time of day: the same colours and icons everywhere a slot appears. */
export const SLOT_STYLE: Record<Slot, { icon: React.ElementType; bg: string; ring: string; text: string; bubble: string }> = {
  morning: { icon: Sun, bg: 'bg-amber-50', ring: 'border-amber-200', text: 'text-amber-800', bubble: 'bg-amber-400' },
  afternoon: { icon: CloudSun, bg: 'bg-sky-50', ring: 'border-sky-200', text: 'text-sky-800', bubble: 'bg-sky-400' },
  night: { icon: Moon, bg: 'bg-indigo-50', ring: 'border-indigo-200', text: 'text-indigo-800', bubble: 'bg-indigo-500' },
};

export const fmtDate = (isoOrMs: string | number, locale: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(isoOrMs).toLocaleDateString(locale, opts);
