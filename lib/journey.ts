import type { Patient, MedicationRecord, ClinicalJourneyRecord } from '../types';
import type { MessageKey } from '../locales/en';

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;
export type TranslatePlural = (key: string, count: number, vars?: Record<string, string | number>) => string;

const DAY = 86400000;
export const ADEQUATE_TRIAL_DAYS = 42;
export const CARE_GAP_DAYS = 75;

export const toMs = (d: string) => new Date(d).getTime();
export const daysBetween = (a: number, b: number) => Math.round((b - a) / DAY);

/** The molecule behind a brand, when the record states it ("... · generic Fluoxetine · ..."). */
export const genericOf = (r: MedicationRecord): string | undefined =>
  r.instructions?.match(/generic\s+([^·]+?)\s*(?:·|$)/i)?.[1]?.trim() || undefined;

export function parseDosage(text: string): number {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(mg|g|mcg|ml)/i);
  if (!m) return 0;
  let val = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === 'g') val *= 1000;
  if (unit === 'mcg') val /= 1000;
  return val;
}

export interface Trial {
  name: string;
  /** Brand names this molecule was written under, when they differ from `name`. */
  brands: string[];
  startMs: number;
  endMs: number;
  /** Days actually covered by prescribed courses (not first-to-last). */
  days: number;
  /** The separate prescribed courses, so gaps between them stay visible. */
  courses: { startMs: number; endMs: number; dosage: string; dosageValue: number }[];
  /** false when the last prescription does not say how long it ran, so the end is unknown. */
  durationKnown: boolean;
  dosages: string[];
}

/** One trial per drug: first prescription to the end of the last one. Never infers a missing duration. */
export function buildTrials(history: MedicationRecord[] = []): Trial[] {
  const byDrug = new Map<string, MedicationRecord[]>();
  for (const r of history) {
    // Group by molecule so one drug written under two brand names is one trial.
    const key = (genericOf(r) ?? r.name).trim().toLowerCase();
    if (!key) continue;
    if (!byDrug.has(key)) byDrug.set(key, []);
    byDrug.get(key)!.push(r);
  }
  const trials: Trial[] = [];
  byDrug.forEach((records) => {
    const sorted = [...records].sort((a, b) => toMs(a.date) - toMs(b.date));
    const molecule = genericOf(sorted[0]) ?? sorted[0].name;
    // Each prescription covers [date, date + stated days]. Overlapping or touching courses merge; gaps stay gaps.
    const courses: { startMs: number; endMs: number; dosage: string; dosageValue: number }[] = [];
    for (const r of sorted) {
      const s0 = toMs(r.date);
      const e0 = s0 + (r.durationDays ?? 0) * DAY;
      const dv = parseDosage(r.dosage);
      const prev = courses[courses.length - 1];
      // Merge only if dosage is the same and they overlap/touch.
      if (prev && s0 <= prev.endMs && prev.dosage === r.dosage) {
        prev.endMs = Math.max(prev.endMs, e0);
      } else {
        courses.push({ startMs: s0, endMs: e0, dosage: r.dosage, dosageValue: dv });
      }
    }
    const covered = courses.reduce((n, c) => n + daysBetween(c.startMs, c.endMs), 0);
    trials.push({
      name: molecule,
      brands: Array.from(new Set(sorted.map(r => r.name).filter(n => n.toLowerCase() !== molecule.toLowerCase()))),
      startMs: courses[0].startMs,
      endMs: courses[courses.length - 1].endMs,
      days: covered,
      courses,
      durationKnown: sorted.every(r => r.durationDays !== undefined),
      dosages: Array.from(new Set(sorted.map(r => r.dosage).filter(Boolean))),
    });
  });
  return trials.sort((a, b) => a.startMs - b.startMs);
}

export interface FacilitySummary {
  facility: string;
  uhid?: string;
  visits: ClinicalJourneyRecord[];
  firstMs: number;
  lastMs: number;
}

export function summariseFacilities(journey: ClinicalJourneyRecord[] = []): FacilitySummary[] {
  const map = new Map<string, FacilitySummary>();
  for (const j of journey) {
    const ms = toMs(j.date);
    const cur = map.get(j.facility);
    if (!cur) {
      map.set(j.facility, { facility: j.facility, uhid: j.facilityUhid, visits: [j], firstMs: ms, lastMs: ms });
    } else {
      cur.visits.push(j);
      cur.firstMs = Math.min(cur.firstMs, ms);
      cur.lastMs = Math.max(cur.lastMs, ms);
      if (!cur.uhid && j.facilityUhid) cur.uhid = j.facilityUhid;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.firstMs - b.firstMs);
}

export interface CareGap {
  fromMs: number;
  toMs: number;
  days: number;
}

/** Stretches with no recorded contact at any facility, longer than CARE_GAP_DAYS. */
export function findCareGaps(journey: ClinicalJourneyRecord[] = []): CareGap[] {
  const dates = journey.map(j => toMs(j.date)).sort((a, b) => a - b);
  const gaps: CareGap[] = [];
  for (let i = 1; i < dates.length; i++) {
    const days = daysBetween(dates[i - 1], dates[i]);
    if (days > CARE_GAP_DAYS) gaps.push({ fromMs: dates[i - 1], toMs: dates[i], days });
  }
  return gaps;
}

export type CriterionStatus = 'met' | 'not met' | 'not assessed' | 'cannot assess' | 'unclear';

export interface Criterion {
  label: string;
  status: CriterionStatus;
  detail: string;
}

/** TRRIP minimum criteria (Howes et al., Am J Psychiatry 2017, doi:10.1176/appi.ajp.2016.16050503). Never a diagnosis. */
export function trripCriteria(trials: Trial[], t: Translate): Criterion[] {
  const longEnough = trials.filter(tr => tr.durationKnown && tr.days >= ADEQUATE_TRIAL_DAYS);
  const anyUnclear = trials.some(tr => !tr.durationKnown);
  const trialStatus: CriterionStatus = longEnough.length >= 2 ? 'met' : anyUnclear ? 'unclear' : 'not met';
  const weeksStatus: CriterionStatus = longEnough.length >= 1 ? 'met' : anyUnclear ? 'unclear' : 'not met';
  const list = trials
    .map(tr =>
      t('crit.r1.item', {
        name: tr.name,
        value: (tr.durationKnown ? t('crit.r1.days', { n: tr.days }) : t('j.unclear')) + (tr.durationKnown && tr.days >= ADEQUATE_TRIAL_DAYS ? ' ✓' : ''),
      })
    )
    .join(', ');
  return [
    { label: t('crit.r1.label'), status: trialStatus, detail: t('crit.r1.detail', { n: trials.length, list, days: ADEQUATE_TRIAL_DAYS }) },
    { label: t('crit.r2.label'), status: weeksStatus, detail: t('crit.r2.detail') },
    { label: t('crit.r3.label'), status: 'not assessed', detail: t('crit.r3.detail') },
    { label: t('crit.r4.label'), status: 'cannot assess', detail: t('crit.r4.detail') },
  ];
}

export const isPsychosisDiagnosis = (p: Patient) => /schizo|psychos|psychotic/i.test(p.diagnosis || '');
