import type { Patient } from '../types';
import { genericName } from './clinicQuestions';

// What Gemini is allowed to see for the longitudinal report: no name, date of birth, phone, UHID, hospital or
// doctor name, and no calendar dates. Time is "day N" counted from the first record; hospitals are "Hospital A/B";
// age is a ten-year band. Built in the browser, so the identifying fields never leave the clinic's app for this call.

export interface DeidentifiedRecord {
  pseudoId: string;
  ageBand: string;
  sex: string;
  diagnosis: string;
  familyHistory: string[];
  visits: { day: number; hospital: string; medicines: string[]; advice?: string }[];
  scales: { day: number; scale: string; total: number }[];
  measurements: { day: number; type: string; value: number }[];
}

const DAY = 86_400_000;

/** Short one-way tag for the patient, so the report can refer to someone without naming them. */
function pseudoId(id: string): string {
  let h = 2166136261;
  for (const c of id) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return `P-${(h >>> 0).toString(36).toUpperCase().slice(0, 6)}`;
}

function ageBand(dob?: string): string {
  const t = dob ? new Date(dob).getTime() : NaN;
  if (Number.isNaN(t)) return 'not recorded';
  const age = Math.floor((Date.now() - t) / (365.25 * DAY));
  const lo = Math.floor(age / 10) * 10;
  return `${lo}-${lo + 9}`;
}

/** Drops long digit runs (phone numbers, UHIDs) from free text. */
const scrub = (s?: string) => (s ?? '').replace(/\d[\d\s/-]{5,}\d/g, '[number removed]').trim();

export function buildDeidentifiedRecord(p: Patient): DeidentifiedRecord {
  const dates = [
    ...(p.encounters ?? []).map(e => e.date),
    ...(p.medicationHistory ?? []).map(m => m.date),
    ...(p.scaleScores ?? []).map(s => s.date),
  ].filter(Boolean).sort();
  const t0 = dates.length ? new Date(dates[0]).getTime() : Date.now();
  const day = (iso: string) => Math.max(0, Math.round((new Date(iso).getTime() - t0) / DAY));

  const hospitals = new Map<string, string>();
  const hospitalOn = (iso: string) => {
    const t = new Date(iso).getTime();
    const stay = [...(p.clinicalJourney ?? [])].sort((a, b) => a.date.localeCompare(b.date))
      .filter(j => new Date(j.date).getTime() <= t && (!j.endDate || new Date(j.endDate).getTime() + DAY >= t)).pop();
    if (!stay) return 'not recorded';
    if (!hospitals.has(stay.facility)) hospitals.set(stay.facility, `Hospital ${String.fromCharCode(65 + hospitals.size)}`);
    return hospitals.get(stay.facility)!;
  };

  const byDate = new Map<string, string[]>();
  for (const m of p.medicationHistory ?? []) {
    const list = byDate.get(m.date) ?? [];
    list.push(`${genericName(m)} ${m.dosage ?? ''} ${m.frequency ?? ''}`.replace(/\s+/g, ' ').trim());
    byDate.set(m.date, list);
  }
  const advice = new Map((p.encounters ?? []).map(e => [e.date, scrub(e.therapy)]));
  const visitDates = [...new Set([...byDate.keys(), ...(p.encounters ?? []).map(e => e.date)])].sort();

  const bio = p.biomarkers ?? ({} as NonNullable<Patient['biomarkers']>);
  const measurements = (['weight', 'systolicBP', 'diastolicBP'] as const).flatMap(type =>
    ((bio as any)[type] ?? []).map((r: { date: string; value: number }) => ({ day: day(r.date), type, value: r.value })));

  return {
    pseudoId: pseudoId(p.id),
    ageBand: ageBand(p.dob),
    sex: p.gender || 'not recorded',
    diagnosis: p.diagnosis || 'not recorded',
    familyHistory: (p.familyHistory ?? []).map(f => `${f.relation}: ${f.condition}`),
    visits: visitDates.map(d => ({ day: day(d), hospital: hospitalOn(d), medicines: byDate.get(d) ?? [], advice: advice.get(d) || undefined })),
    scales: (p.scaleScores ?? []).map(s => ({ day: day(s.date), scale: s.scale, total: s.score })).sort((a, b) => a.day - b.day),
    measurements: measurements.sort((a, b) => a.day - b.day),
  };
}
