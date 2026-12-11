import type { Patient } from '../types';
import { fmt, genericName, medClass, medicineSpans, series, type ItemisedAssessment } from './clinicQuestions';

// Treatment-resistance check against PUBLISHED definitions only, from what the records contain.
// - Schizophrenia: TRRIP consensus criteria (Howes et al., Am J Psychiatry 2017).
// - Depression: Maudsley Staging Method (Fekadu et al., J Clin Psychiatry 2009; bands 3-6 / 7-10 / 11-15).
// Anything the records cannot show is marked "not recorded" and widens the result; nothing is guessed.
// No dose conversion is done (chlorpromazine-equivalent tables disagree): dose adequacy is left to the clinician.
// For diagnoses with no published operational definition, we say so instead of inventing one.

export type CriterionStatus = 'met' | 'not_met' | 'not_recorded';

export interface Criterion {
  label: string;
  status: CriterionStatus;
  detail: string;
}

export interface MsmPart {
  label: string;
  min: number;
  max: number;
  /** Highest points this part can give, for display. */
  outOf: number;
  detail: string;
}

export interface TreatmentResistance {
  kind: 'trrip' | 'msm' | 'none';
  definition: string;
  source?: { title: string; url: string };
  /** One-line result, worded so it never claims more than the records show. */
  verdict: string;
  tone: 'neutral' | 'amber' | 'red' | 'slate';
  criteria: Criterion[];
  msm?: { min: number; max: number; parts: MsmPart[]; bandMin: string; bandMax: string };
  notes: string[];
}

const TRRIP_SOURCE = {
  title: 'Howes et al. 2017, TRRIP consensus, Am J Psychiatry',
  url: 'https://pubmed.ncbi.nlm.nih.gov/27919182/',
};
const MSM_SOURCE = {
  title: 'Fekadu et al. 2009, Maudsley Staging Method, J Clin Psychiatry',
  url: 'https://www.psychiatrist.com/wp-content/uploads/2021/02/14958_maudsley-staging-method-treatment-resistant-depression.pdf',
};

const cap = (s: string) => s.replace(/\b\w/g, c => c.toUpperCase());
const days = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86_400_000);

export function msmBand(score: number): string {
  if (score <= 6) return 'mild';
  if (score <= 10) return 'moderate';
  return 'severe';
}

/** Medicines written at each visit, keyed by visit date. */
function visits(p: Patient): Map<string, string[]> {
  const v = new Map<string, string[]>();
  for (const m of p.medicationHistory ?? []) {
    const list = v.get(m.date) ?? [];
    list.push(genericName(m));
    v.set(m.date, list);
  }
  return new Map([...v.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

function latestItemised(items: ItemisedAssessment[] | undefined, scale: string) {
  const list = (items ?? []).filter(a => a.scale === scale && a.items?.length).sort((a, b) => a.date.localeCompare(b.date));
  return list[list.length - 1];
}

// ---------- schizophrenia: TRRIP ----------

function trrip(p: Patient, items: ItemisedAssessment[] | undefined): TreatmentResistance {
  const spans = [...medicineSpans(p).entries()].filter(([g]) => medClass(g) === 'antipsychotic')
    .sort((a, b) => a[1].first.localeCompare(b[1].first));
  const criteria: Criterion[] = [];

  criteria.push({ label: 'Diagnosis of schizophrenia', status: 'met', detail: `Recorded diagnosis: ${p.diagnosis}.` });

  criteria.push({
    label: 'At least two different antipsychotics tried',
    status: spans.length >= 2 ? 'met' : 'not_met',
    detail: spans.length
      ? `${spans.length} on record: ${spans.map(([g, s]) => `${cap(g)} (${fmt(s.first)}${s.first === s.last ? '' : ` to ${fmt(s.last)}`})`).join('; ')}.`
      : 'No antipsychotic on record.',
  });

  const long = spans.filter(([, s]) => days(s.first, s.last) >= 42);
  criteria.push({
    label: 'Each trial at least 6 weeks',
    status: spans.length > 0 && long.length === spans.length ? 'met' : 'not_met',
    detail: spans.length
      ? spans.map(([g, s]) => `${cap(g)}: ${Math.max(0, Math.round(days(s.first, s.last) / 7))} weeks between the first and last prescription on record`).join('; ') + '.'
      : 'No antipsychotic on record.',
  });

  const doses = (p.medicationHistory ?? []).filter(m => medClass(genericName(m)) === 'antipsychotic');
  const doseText = [...new Set(doses.map(m => `${cap(genericName(m))} ${m.dosage}`.trim()))].join(', ');
  criteria.push({
    label: 'Dose at least 600 mg/day chlorpromazine equivalent',
    status: 'not_recorded',
    detail: `Doses as written: ${doseText || 'none'}. Not converted here, because published conversion tables differ; the clinician confirms adequacy.`,
  });

  criteria.push({
    label: 'Adherence at least 80% (two sources) and a plasma level checked',
    status: 'not_recorded',
    detail: 'Adherence and antipsychotic plasma levels are not in the records.',
  });

  const bprs = latestItemised(items, 'BPRS');
  const bprsTotals = series(p, 'BPRS');
  const moderate = bprs?.items.filter(i => i.score >= 4) ?? [];
  criteria.push({
    label: 'Current symptoms at least moderate on a standard scale',
    status: !bprs ? 'not_recorded' : moderate.length ? 'met' : 'not_met',
    detail: !bprs
      ? `No BPRS item answers on record${bprsTotals.length ? ` (latest total ${bprsTotals[bprsTotals.length - 1].score} on ${fmt(bprsTotals[bprsTotals.length - 1].date)})` : ''}.`
      : moderate.length
        ? `BPRS on ${fmt(bprs.date)}: ${moderate.map(i => `${i.item} ${i.score}/7`).join(', ')} (4 = moderate on the BPRS item anchors).`
        : `BPRS on ${fmt(bprs.date)}: no item at 4 (moderate) or above.`,
  });

  criteria.push({
    label: 'Functional impairment at least moderate on a validated scale',
    status: 'not_recorded',
    detail: 'No functioning scale (such as SOFAS) is recorded.',
  });

  const notMet = criteria.filter(c => c.status === 'not_met');
  const unknown = criteria.filter(c => c.status === 'not_recorded');
  let verdict: string;
  let tone: TreatmentResistance['tone'];
  if (notMet.length) {
    verdict = `Does not meet the TRRIP criteria. Not shown in the records: ${notMet.map(c => c.label.charAt(0).toLowerCase() + c.label.slice(1)).join('; ')}.`;
    tone = 'neutral';
  } else if (unknown.length) {
    verdict = `Every criterion that can be checked is met, but ${unknown.length} cannot be confirmed from the records. Possible treatment resistance, for the clinician to confirm.`;
    tone = 'amber';
  } else {
    verdict = 'Meets every TRRIP criterion on record. For the clinician to confirm.';
    tone = 'red';
  }

  const notes: string[] = [];
  if (bprsTotals.length >= 2) notes.push(`BPRS totals for context: ${bprsTotals.map(s => s.score).join(' → ')}.`);
  return { kind: 'trrip', definition: 'TRRIP consensus criteria for treatment-resistant schizophrenia', source: TRRIP_SOURCE, verdict, tone, criteria, notes };
}

// ---------- depression: Maudsley Staging Method ----------

function failureScore(n: number) {
  if (n <= 2) return 1;
  if (n <= 4) return 2;
  if (n <= 6) return 3;
  if (n <= 10) return 4;
  return 5;
}

/** PHQ-9 is not in the published MSM mapping table, so its bands (Kroenke 2001) give a range, not a single score. */
function severityFromPhq9(score: number): { min: number; max: number; text: string } {
  if (score >= 20) return { min: 4, max: 5, text: 'PHQ-9 severe band (20–27); 4 without psychosis, 5 with psychosis, which is not recorded' };
  if (score >= 15) return { min: 3, max: 4, text: 'PHQ-9 moderately severe band (15–19); between moderate (3) and severe (4)' };
  if (score >= 10) return { min: 2, max: 3, text: 'PHQ-9 moderate band (10–14); between mild (2) and moderate (3)' };
  if (score >= 5) return { min: 1, max: 2, text: 'PHQ-9 mild band (5–9); between subsyndromal (1) and mild (2)' };
  return { min: 1, max: 1, text: 'PHQ-9 below 5; subsyndromal (1)' };
}

/** Antidepressant trials from the record, using the same rule as the Maudsley staging: one stopped before a 50%
 *  PHQ-9 improvement counts as failed; the current one may count if no improvement has followed it. */
export function antidepressantFailures(p: Patient): { tried: string[]; failedMin: number; failedMax: number } {
  const visitList = [...visits(p).entries()];
  const tried = [...medicineSpans(p).entries()].filter(([g]) => medClass(g) === 'antidepressant')
    .sort((a, b) => a[1].first.localeCompare(b[1].first));
  const latestVisit = visitList[visitList.length - 1]?.[1] ?? [];
  const phq = series(p, 'PHQ-9');
  const baseline = phq[0]?.score ?? 0;
  const respondedBy = (date: string) => {
    const upTo = phq.filter(s => s.date <= date);
    const last = upTo[upTo.length - 1];
    return baseline > 0 && !!last && upTo.length >= 2 && last.score <= baseline / 2;
  };
  const current = tried.filter(([g]) => latestVisit.includes(g));
  const stoppedFailed = tried.filter(([g]) => !latestVisit.includes(g)).filter(([, s]) => !respondedBy(s.last));
  const responding = phq.length >= 2 && respondedBy(phq[phq.length - 1].date);
  return { tried: tried.map(([g]) => g), failedMin: stoppedFailed.length, failedMax: stoppedFailed.length + (responding ? 0 : current.length) };
}

/** Distinct antipsychotics on record, in the order first prescribed. */
export function antipsychoticsTried(p: Patient): string[] {
  return [...medicineSpans(p).entries()].filter(([g]) => medClass(g) === 'antipsychotic')
    .sort((a, b) => a[1].first.localeCompare(b[1].first)).map(([g]) => g);
}

function maudsley(p: Patient): TreatmentResistance {
  const v = visits(p);
  const visitList = [...v.entries()];
  const adVisits = visitList.filter(([, meds]) => meds.some(g => medClass(g) === 'antidepressant'));
  const tried = [...medicineSpans(p).entries()].filter(([g]) => medClass(g) === 'antidepressant')
    .sort((a, b) => a[1].first.localeCompare(b[1].first));
  const latestVisit = visitList[visitList.length - 1]?.[1] ?? [];
  const phq = series(p, 'PHQ-9');
  const baseline = phq[0]?.score ?? 0;
  /** A 50% PHQ-9 improvement had been recorded by this date. */
  const respondedBy = (date: string) => {
    const upTo = phq.filter(s => s.date <= date);
    const last = upTo[upTo.length - 1];
    return baseline > 0 && !!last && upTo.length >= 2 && last.score <= baseline / 2;
  };
  const current = tried.filter(([g]) => latestVisit.includes(g));
  const stopped = tried.filter(([g]) => !latestVisit.includes(g));
  const stoppedFailed = stopped.filter(([, s]) => !respondedBy(s.last));
  const responding = phq.length >= 2 && respondedBy(phq[phq.length - 1].date);
  const failedMin = stoppedFailed.length;
  const failedMax = stoppedFailed.length + (responding ? 0 : current.length);

  const base = {
    kind: 'msm' as const,
    definition: 'Maudsley Staging Method for treatment-resistant depression (3–15)',
    source: MSM_SOURCE,
  };

  if (failedMax === 0) {
    return {
      ...base,
      verdict: tried.length
        ? 'Not staged: no antidepressant on record was stopped before a 50% PHQ-9 improvement, and none is currently failing. The Maudsley method applies after at least one failed trial.'
        : 'Not staged: no antidepressant on record.',
      tone: 'neutral',
      criteria: [],
      notes: [],
    };
  }

  const parts: MsmPart[] = [];

  // Duration
  const start = p.firstDiagnosisDate || [...(p.medicationHistory ?? []).map(m => m.date), ...phq.map(s => s.date)].sort()[0];
  const end = [...(p.medicationHistory ?? []).map(m => m.date), ...(p.scaleScores ?? []).map(s => s.date)].sort().pop();
  if (start && end) {
    const months = days(start, end) / 30.44;
    const d = months <= 12 ? 1 : months <= 24 ? 2 : 3;
    parts.push({
      label: 'Duration', min: d, max: d, outOf: 3,
      detail: `${Math.round(months)} months from ${p.firstDiagnosisDate ? 'the first recorded diagnosis' : 'the first record'} (${fmt(start)}) to the latest record (${fmt(end)}). The current episode's own length is not recorded.`,
    });
  } else {
    parts.push({ label: 'Duration', min: 1, max: 3, outOf: 3, detail: 'Not recorded.' });
  }

  // Severity at baseline
  if (phq.length) {
    const s = severityFromPhq9(phq[0].score);
    parts.push({ label: 'Severity at start', min: s.min, max: s.max, outOf: 5, detail: `First PHQ-9 ${phq[0].score} on ${fmt(phq[0].date)}: ${s.text}.` });
  } else {
    parts.push({ label: 'Severity at start', min: 1, max: 5, outOf: 5, detail: 'No PHQ-9 on record.' });
  }

  // Failed antidepressants
  const fMin = failureScore(Math.max(1, failedMin));
  const fMax = failureScore(Math.max(1, failedMax));
  parts.push({
    label: 'Failed antidepressants', min: fMin, max: fMax, outOf: 5,
    detail: `${tried.length} tried: ${tried.map(([g, s]) => `${cap(g)} (${fmt(s.first)}${s.first === s.last ? '' : ` to ${fmt(s.last)}`})`).join('; ')}. `
      + `${failedMin} stopped before a 50% PHQ-9 improvement was recorded${stopped.length > stoppedFailed.length ? `; ${stopped.length - stoppedFailed.length} stopped after improvement (not counted)` : ''}. `
      + (current.length ? (responding ? 'The current one is followed by a 50% PHQ-9 improvement, so it is not counted. ' : 'The current one has not been followed by a 50% PHQ-9 improvement, so it may count. ') : 'No antidepressant at the latest visit. ')
      + 'Whether each trial was long enough at an adequate dose is for the clinician to confirm.',
  });

  // Augmentation: an antipsychotic or lithium written at the same visit as an antidepressant
  const aug = adVisits.filter(([, meds]) => meds.some(g => medClass(g) === 'antipsychotic' || g.startsWith('lithium')));
  parts.push({
    label: 'Augmentation', min: aug.length ? 1 : 0, max: aug.length ? 1 : 0, outOf: 1,
    detail: aug.length
      ? `An antipsychotic or lithium written together with an antidepressant on ${aug.map(([d]) => fmt(d)).join(', ')}.`
      : 'No antipsychotic or lithium written at the same visit as an antidepressant.',
  });

  parts.push({ label: 'ECT', min: 0, max: 1, outOf: 1, detail: 'ECT is not recorded either way.' });

  const min = parts.reduce((a, x) => a + x.min, 0);
  const max = parts.reduce((a, x) => a + x.max, 0);
  const bandMin = msmBand(min), bandMax = msmBand(max);
  const scoreText = min === max ? `${min}` : `${min}–${max}`;
  const bandText = bandMin === bandMax ? bandMin : `${bandMin} to ${bandMax}`;

  const notes: string[] = [];
  const otherAp = visitList.filter(([, meds]) => meds.some(g => medClass(g) === 'antipsychotic') && !meds.some(g => medClass(g) === 'antidepressant'));
  if (otherAp.length) notes.push(`An antipsychotic was also written without an antidepressant at ${otherAp.length === 1 ? 'one visit' : `${otherAp.length} visits`}; that is not counted as augmentation.`);

  return {
    ...base,
    verdict: `Maudsley score ${scoreText} of 15: ${bandText} treatment resistance${min === max ? '' : ', the range reflecting what the records cannot show'}.`,
    tone: bandMax === 'severe' ? 'red' : bandMax === 'moderate' ? 'amber' : 'neutral',
    criteria: [],
    msm: { min, max, parts, bandMin, bandMax },
    notes,
  };
}

// ---------- entry point ----------

export function assessTreatmentResistance(p: Patient, items: ItemisedAssessment[] | undefined): TreatmentResistance {
  const dx = (p.diagnosis ?? '').toLowerCase();
  const none = (verdict: string): TreatmentResistance => ({ kind: 'none', definition: 'No applicable published definition', verdict, tone: 'slate', criteria: [], notes: [] });

  if (/schizo/.test(dx)) return trrip(p, items);
  if (/bipolar|mania|manic/.test(dx)) {
    return none('There is no agreed definition of treatment-resistant mania. The ISBD definition covers bipolar depression only, which is not what these records show (YMRS, a mania scale, is used).');
  }
  if (/depress/.test(dx)) return maudsley(p);
  if (/ocd|obsess/.test(dx)) {
    return none('Published OCD definitions need Y-BOCS scores (for example, under 25% improvement after two serotonin reuptake inhibitor trials). Y-BOCS is not recorded for this patient, so it cannot be checked.');
  }
  if (/anxiety/.test(dx)) return none('There is no agreed definition of treatment-resistant anxiety disorder.');
  if (/alcohol|substance|dependence/.test(dx)) return none('There is no agreed operational definition of treatment resistance in alcohol or substance dependence.');
  return none(p.diagnosis ? `No published treatment-resistance definition is set up for "${p.diagnosis}".` : 'No diagnosis is recorded.');
}
