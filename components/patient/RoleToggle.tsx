import React from 'react';
import { Stethoscope, UserRound } from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export type Role = 'doctor' | 'patient';

/** Two-way switch: Doctor | Patient. The coloured pill slides to the chosen side. */
const RoleToggle: React.FC<{
  value: Role;
  onChange: (r: Role) => void;
  /** Also call onChange when the already-selected side is clicked (used on the landing page, where both sides lead somewhere). */
  notifyOnActive?: boolean;
  className?: string;
}> = ({ value, onChange, notifyOnActive = false, className = '' }) => {
  const pill = { patient: 'bg-emerald-500', doctor: 'bg-indigo-600' };
  const { t } = useI18n();
  const options: { id: Role; label: string; icon: React.ElementType }[] = [
    { id: 'doctor', label: t('role.doctor'), icon: Stethoscope },
    { id: 'patient', label: t('role.patient'), icon: UserRound },
  ];
  return (
    <div role="radiogroup" aria-label={t('role.aria')} className={`relative inline-grid grid-cols-2 p-1 rounded-full bg-slate-100 border border-slate-200 shadow-inner ${className}`}>
      <span
        aria-hidden
        className={`absolute top-1 bottom-1 w-[calc(50%-0.25rem)] rounded-full shadow-md transition-all duration-300 ${
          value === 'patient' ? `left-[calc(50%)] ${pill.patient}` : `left-1 ${pill.doctor}`
        }`}
      />
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => (notifyOnActive || value !== o.id) && onChange(o.id)}
          className={`relative z-10 flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-colors ${
            value === o.id ? 'text-white' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <o.icon className="w-4 h-4" />
          {o.label}
        </button>
      ))}
    </div>
  );
};

export default RoleToggle;
