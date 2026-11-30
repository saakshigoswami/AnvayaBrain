import type { Patient } from '../types';
import { genericOf } from './journey';
import { parseFood, parseSchedule, type FoodAdvice, type Schedule } from './patientSchedule';

export interface PatientMed {
  molecule: string;
  brand?: string;
  dose: string;
  frequency: string;
  durationText?: string;
  durationDays?: number;
  schedule: Schedule;
  food: FoodAdvice;
  /** Date of the prescription this line came from. */
  date: string;
}

const toMed = (m: NonNullable<Patient['medicationHistory']>[number]): PatientMed => {
  const molecule = genericOf(m) ?? m.name;
  return {
    molecule,
    brand: molecule.toLowerCase() !== m.name.toLowerCase() ? m.name : undefined,
    dose: m.dosage,
    frequency: m.frequency,
    durationText: m.durationText,
    durationDays: m.durationDays,
    schedule: parseSchedule(m),
    food: parseFood(m),
    date: m.date,
  };
};

/** The medicines on the most recent prescription, and the date of that prescription. */
export function currentMedicines(patient: Patient): { date: string | null; meds: PatientMed[] } {
  const encounters = [...(patient.encounters ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const latest = encounters[encounters.length - 1];
  if (!latest) return { date: null, meds: [] };
  return { date: latest.date, meds: latest.medications.map(toMed) };
}

/** Medicines from older visits that are not on the latest prescription (most recent line for each). */
export function earlierMedicines(patient: Patient): PatientMed[] {
  const encounters = [...(patient.encounters ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  if (encounters.length < 2) return [];
  const latest = encounters[encounters.length - 1];
  const current = new Set(latest.medications.map(m => (genericOf(m) ?? m.name).toLowerCase()));
  const seen = new Map<string, PatientMed>();
  for (const e of encounters.slice(0, -1)) {
    for (const m of e.medications) {
      const med = toMed(m);
      if (!current.has(med.molecule.toLowerCase())) seen.set(med.molecule.toLowerCase(), med); // later visits overwrite earlier ones
    }
  }
  return Array.from(seen.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export const DOC_TYPES = ['prescription', 'ecg', 'scale', 'radiology', 'lab', 'discharge'] as const;

export type DocTypeKey = `p.r.type.${(typeof DOC_TYPES)[number] | 'other'}`;
export const docTypeKey = (type: string): DocTypeKey => `p.r.type.${(DOC_TYPES as readonly string[]).includes(type) ? type : 'other'}` as DocTypeKey;

/** The kind of page, from the note stored with it. */
export const documentType = (notes?: string): string => {
  const t = notes?.match(/Document type:\s*([A-Za-z_ -]+)/i)?.[1]?.trim().toLowerCase() ?? 'prescription';
  return (DOC_TYPES as readonly string[]).includes(t) ? t : 'other';
};
