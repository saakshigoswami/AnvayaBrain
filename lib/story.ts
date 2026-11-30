import type { Patient, ScannedPrescription } from '../types';
import { buildTrials, daysBetween, findCareGaps, genericOf, summariseFacilities, toMs, type Trial, type Translate, type TranslatePlural } from './journey';

/** One visit, told with only what the records say. Nothing here is inferred beyond comparing neighbouring visits. */
export interface VisitStory {
  n: number;
  date: string;
  ms: number;
  facility?: string;
  uhid?: string;
  clinician?: string;
  diagnosis: string;
  notes?: string;
  therapy?: string;
  /** Medicines written at this visit. `isNew` = the molecule was not on the previous visit's prescription. */
  medicines: { molecule: string; brand?: string; dose: string; frequency: string; duration?: string; isNew: boolean }[];
  /** Molecules on the previous visit's prescription that are absent from this one. */
  notRepeated: string[];
  scale?: { name: string; score: number; previous?: number; severity?: string };
  weight?: { value: number; previous?: number };
  documents: ScannedPrescription[];
}

const sameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10);

export function buildVisits(patient: Patient): VisitStory[] {
  const encounters = [...(patient.encounters ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const docs = patient.prescriptions ?? [];
  const journey = patient.clinicalJourney ?? [];
  const scores = [...(patient.scaleScores ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const weights = [...(patient.biomarkers?.weight ?? [])].sort((a, b) => a.date.localeCompare(b.date));

  const visits: VisitStory[] = [];
  let prevMolecules = new Set<string>();

  encounters.forEach((e, i) => {
    const ms = toMs(e.date);
    const todaysDocs = docs.filter(d => sameDay(d.date, e.date));
    const rx = todaysDocs.find(d => (d.notes ?? '').toLowerCase().includes('prescription')) ?? todaysDocs[0];
    const stay = journey.find(j => ms >= toMs(j.date) && (!j.endDate || ms <= toMs(j.endDate)));
    const facility = rx?.hospitalName ?? stay?.facility;
    const uhid = journey.find(j => j.facility === facility)?.facilityUhid;

    const molecules = new Set<string>();
    const medicines = e.medications.map(m => {
      const molecule = genericOf(m) ?? m.name;
      molecules.add(molecule.toLowerCase());
      return {
        molecule,
        brand: molecule.toLowerCase() !== m.name.toLowerCase() ? m.name : undefined,
        dose: m.dosage,
        frequency: m.frequency,
        duration: m.durationText,
        isNew: i > 0 && !prevMolecules.has(molecule.toLowerCase()),
      };
    });
    const notRepeated = i === 0 ? [] : Array.from(prevMolecules).filter(m => !molecules.has(m)).map(m => m.charAt(0).toUpperCase() + m.slice(1));

    const todaysScore = scores.find(s => sameDay(s.date, e.date));
    const earlier = todaysScore ? scores.filter(s => s.scale === todaysScore.scale && s.date < todaysScore.date) : [];
    const todaysWeight = weights.find(w => sameDay(w.date, e.date));
    const earlierW = todaysWeight ? weights.filter(w => w.date < todaysWeight.date) : [];

    visits.push({
      n: i + 1,
      date: e.date,
      ms,
      facility,
      uhid,
      clinician: rx?.doctorName ?? stay?.clinician,
      diagnosis: e.diagnosis,
      notes: e.notes,
      therapy: e.therapy,
      medicines,
      notRepeated,
      scale: todaysScore ? { name: todaysScore.scale, score: todaysScore.score, previous: earlier.at(-1)?.score, severity: todaysScore.severity } : undefined,
      weight: todaysWeight ? { value: todaysWeight.value, previous: earlierW.at(-1)?.value } : undefined,
      documents: todaysDocs,
    });
    prevMolecules = molecules;
  });
  return visits;
}

const monthsBetween = (a: number, b: number) => Math.max(Math.round(daysBetween(a, b) / 30.4), 0);

/** A plain-language summary that states only counts and values found in the records. */
export function buildSummary(patient: Patient, visits: VisitStory[], trials: Trial[], t: Translate, tn: TranslatePlural): string[] {
  if (!visits.length) return [];
  const name = patient.name.split(' ')[0];
  const facilities = summariseFacilities(patient.clinicalJourney);
  const months = monthsBetween(visits[0].ms, visits[visits.length - 1].ms);
  const lines: string[] = [];

  const vars = { name, visits: tn('n.visit', visits.length), months: tn('n.month', months), facilities: tn('n.facility', facilities.length) };
  const line1 = months > 0 ? (facilities.length ? 's.l1_a' : 's.l1_c') : facilities.length ? 's.l1_b' : 's.l1_d';
  lines.push(t(line1, vars));
  if (facilities.length > 1) lines.push(t('s.sep'));
  if (trials.length) lines.push(tn('s.meds', trials.length, { list: trials.map(tr => tr.name).join(', ') }));

  const scaled = visits.filter(v => v.scale);
  if (scaled.length >= 2) {
    const a = scaled[0].scale!;
    const b = scaled[scaled.length - 1].scale!;
    lines.push(t('s.scale', { scale: b.name, a: a.score, b: b.score, severity: b.severity ? ` (${b.severity})` : '' }));
  }
  const weighed = visits.filter(v => v.weight);
  if (weighed.length >= 2) {
    lines.push(t('s.weight', { a: weighed[0].weight!.value, b: weighed[weighed.length - 1].weight!.value }));
  }
  const gaps = findCareGaps(patient.clinicalJourney);
  if (gaps.length) lines.push(t('s.gap', { n: Math.max(...gaps.map(g => g.days)) }));
  return lines;
}

export { buildTrials };
