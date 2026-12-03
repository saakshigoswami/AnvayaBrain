import type { Patient } from '../types';
import type { ItemisedAssessment } from './clinicQuestions';
import { series } from './clinicQuestions';
import { antidepressantFailures, antipsychoticsTried, type CriterionStatus } from './treatmentResistance';

// Research Corner: a small, curated library of published studies and the trial registry, and a screen of each
// patient's record against the population each study enrolled. Every entry cites its source; every criterion is the
// study's own (as published), checked only against what the record contains. Anything the record cannot show is
// "not recorded". This is eligibility screening for a clinician to review, never a recommendation or a prescription.

export interface StudyCheck { label: string; status: CriterionStatus; detail: string }

export interface ResearchEntry {
  id: string;
  title: string;
  kind: 'Randomized controlled trial' | 'Trial registry';
  condition: 'depression' | 'schizophrenia' | 'any';
  intervention: string;
  population: string;
  finding: string;
  citation: string;
  url: string;
  /** Plain-language summary shown to patients (12-year-old reading level). */
  patientTitle?: string;
  patientWhat?: string;
  patientWhere?: string;
  /** Checks against the record; absent for the registry entry. */
  screen?: (p: Patient, items?: ItemisedAssessment[]) => StudyCheck[];
}

const cap = (s: string) => s.replace(/\b\w/g, c => c.toUpperCase());
const dx = (p: Patient) => (p.diagnosis ?? '').toLowerCase();
const ageOf = (p: Patient) => {
  const t = new Date(p.dob).getTime();
  return Number.isNaN(t) ? undefined : Math.floor((Date.now() - t) / (365.25 * 86_400_000));
};
const latest = (p: Patient, scale: string) => { const s = series(p, scale); return s[s.length - 1]; };

export const RESEARCH_LIBRARY: ResearchEntry[] = [
  {
    id: 'sky-melancholia',
    title: 'Sudarshan Kriya Yoga (a pranayama breathing practice) in melancholic depression',
    kind: 'Randomized controlled trial',
    condition: 'depression',
    intervention: 'Sudarshan Kriya Yoga, compared with ECT and with imipramine',
    population: 'Hospitalised patients with melancholic depression, randomised to three groups (NIMHANS, Bengaluru).',
    finding: 'All three groups improved; ECT was most effective, and SKY was proposed as a potential alternative to drugs in melancholia.',
    citation: 'Janakiramaiah N, Gangadhar BN, et al. J Affect Disord. 2000;57(1-3):255-259.',
    url: 'https://doi.org/10.1016/S0165-0327(99)00079-8',
    patientTitle: 'Guided breathing practice (Sudarshan Kriya Yoga) for deep sadness',
    patientWhat: 'People in this study learned a calm, guided breathing routine called Sudarshan Kriya Yoga and practiced it with trained teachers, while doctors checked how their mood changed.',
    patientWhere: 'Studied at NIMHANS in Bengaluru, India.',
    screen: p => {
      const phq = latest(p, 'PHQ-9');
      return [
        { label: 'Depressive disorder', status: /depress/.test(dx(p)) && !/bipolar/.test(dx(p)) ? 'met' : 'not_met', detail: `Recorded diagnosis: ${p.diagnosis || 'none'}.` },
        { label: 'Melancholic features', status: 'not_recorded', detail: 'Melancholic features are not recorded in this record.' },
        { label: 'In a current depressive episode (clinician-rated)', status: 'not_recorded', detail: phq ? `Not rated the same way here. For context, latest PHQ-9 ${phq.score} on ${phq.date}.` : 'No PHQ-9 on record.' },
      ];
    },
  },
  {
    id: 'rtms-oreardon',
    title: 'Repetitive transcranial magnetic stimulation (rTMS) for major depression after failed antidepressants',
    kind: 'Randomized controlled trial',
    condition: 'depression',
    intervention: 'Active vs sham left prefrontal rTMS, 4 to 6 weeks',
    population: '301 medication-free adults (18-70) with major depression who had failed 1 to 4 adequate antidepressant trials in the current episode; lifetime psychosis, bipolar disorder or OCD excluded.',
    finding: 'Active rTMS was superior to sham on the MADRS at week 4 and on the HAMD at weeks 4 and 6.',
    citation: "O'Reardon JP, et al. Biol Psychiatry. 2007;62(11):1208-1216.",
    url: 'https://pubmed.ncbi.nlm.nih.gov/17573044/',
    patientTitle: 'Gentle magnetic pulses (rTMS) for long-lasting low mood',
    patientWhat: 'A small coil rests gently against the side of your head and sends light magnetic pulses to wake up mood areas in the brain. You stay awake, there is no surgery, and sessions run over 4 to 6 weeks.',
    patientWhere: 'Studied in clinics with 301 adult volunteers.',
    screen: p => {
      const f = antidepressantFailures(p);
      const age = ageOf(p);
      const failed = f.failedMax === 0
        ? { status: 'not_met' as CriterionStatus, detail: `No failed antidepressant trial on record${f.tried.length ? ` (tried: ${f.tried.map(cap).join(', ')})` : ''}.` }
        : f.failedMin > 4
          ? { status: 'not_met' as CriterionStatus, detail: `${f.failedMin} failed trials on record; the study allowed at most 4.` }
          : { status: 'met' as CriterionStatus, detail: `${f.failedMin === f.failedMax ? f.failedMin : `${f.failedMin}-${f.failedMax}`} failed on record (tried: ${f.tried.map(cap).join(', ')}). Adequacy of dose and duration is for the clinician to confirm.` };
      const phq = latest(p, 'PHQ-9');
      return [
        { label: 'Major depression', status: /depress/.test(dx(p)) && !/bipolar/.test(dx(p)) ? 'met' : 'not_met', detail: `Recorded diagnosis: ${p.diagnosis || 'none'}.` },
        { label: 'Age 18 to 70', status: age === undefined ? 'not_recorded' : age >= 18 && age <= 70 ? 'met' : 'not_met', detail: age === undefined ? 'Date of birth not recorded.' : `Age ${age}.` },
        { label: '1 to 4 failed antidepressant trials', ...failed },
        { label: 'Current episode with HAMD-17 of 20 or more', status: 'not_recorded', detail: phq ? `HAMD is not recorded. For context, latest PHQ-9 ${phq.score} on ${phq.date}.` : 'HAMD is not recorded.' },
        { label: 'No psychosis, bipolar disorder or OCD (lifetime)', status: /bipolar|ocd|obsess|schizo|psychos/.test(dx(p)) ? 'not_met' : 'not_recorded', detail: 'The record shows the current diagnosis only; lifetime history must be checked by the clinician.' },
      ];
    },
  },
  {
    id: 'clozapine-kane',
    title: 'Clozapine for treatment-resistant schizophrenia',
    kind: 'Randomized controlled trial',
    condition: 'schizophrenia',
    intervention: 'Clozapine vs chlorpromazine (with benztropine), 6 weeks, double-blind',
    population: 'Inpatients with schizophrenia who had failed at least 3 antipsychotic trials from 2 or more classes in the previous 5 years, with BPRS of 45 or more, and who then did not respond to 6 weeks of haloperidol.',
    finding: '30% improved on clozapine versus 4% on chlorpromazine.',
    citation: 'Kane J, Honigfeld G, Singer J, Meltzer H. Arch Gen Psychiatry. 1988;45:789-796.',
    url: 'https://jamanetwork.com/journals/jamapsychiatry/fullarticle/494368',
    patientTitle: 'Clozapine study when earlier medicines did not help enough',
    patientWhat: 'Researchers compared two medicines (clozapine and chlorpromazine) over 6 weeks with close doctor check-ups and regular blood tests to see which helped people feel better.',
    patientWhere: 'Studied in hospital clinics with close medical follow-up.',
    screen: p => {
      const aps = antipsychoticsTried(p);
      const bprs = latest(p, 'BPRS');
      return [
        { label: 'Schizophrenia', status: /schizo/.test(dx(p)) ? 'met' : 'not_met', detail: `Recorded diagnosis: ${p.diagnosis || 'none'}.` },
        { label: 'At least 3 antipsychotic trials, 2 or more classes', status: aps.length >= 3 ? 'met' : 'not_met', detail: aps.length ? `${aps.length} on record: ${aps.map(cap).join(', ')}. Class and dose adequacy are for the clinician to confirm.` : 'No antipsychotic on record.' },
        { label: 'BPRS of 45 or more', status: !bprs ? 'not_recorded' : bprs.score >= 45 ? 'met' : 'not_met', detail: bprs ? `Latest BPRS ${bprs.score} (${bprs.date}).` : 'No BPRS on record.' },
        { label: 'No response to a prospective haloperidol trial', status: 'not_recorded', detail: 'A prospective haloperidol trial is not recorded.' },
      ];
    },
  },
  {
    id: 'ctri',
    title: 'Clinical Trials Registry - India (CTRI): open trials',
    kind: 'Trial registry',
    condition: 'any',
    intervention: 'Search open, recruiting trials by condition',
    population: 'Trials registered in India; each has its own eligibility criteria.',
    finding: 'Use for referral to trials that are currently recruiting.',
    citation: 'Clinical Trials Registry - India, ICMR-NIMS.',
    url: 'https://ctri.nic.in/',
  },
];

export interface StudyMatch { entry: ResearchEntry; checks: StudyCheck[]; verdict: 'all_met' | 'partly' | 'not_met' | 'registry'; summary: string }

/** Screens one patient against every study for their condition. */
export function screenPatient(p: Patient, items?: ItemisedAssessment[]): StudyMatch[] {
  const d = dx(p);
  const relevant = RESEARCH_LIBRARY.filter(e =>
    e.condition === 'any' ||
    (e.condition === 'depression' && /depress/.test(d) && !/bipolar/.test(d)) ||
    (e.condition === 'schizophrenia' && /schizo/.test(d)));
  return relevant.map(entry => {
    if (!entry.screen) return { entry, checks: [], verdict: 'registry', summary: `Search the registry for open, recruiting trials in ${p.diagnosis || 'this condition'}.` };
    const checks = entry.screen(p, items);
    const notMet = checks.filter(c => c.status === 'not_met');
    const unknown = checks.filter(c => c.status === 'not_recorded');
    if (notMet.length) return { entry, checks, verdict: 'not_met', summary: `Does not match: ${notMet.map(c => c.label.toLowerCase()).join('; ')}.` };
    if (unknown.length) return { entry, checks, verdict: 'partly', summary: `May be eligible: ${checks.length - unknown.length} of ${checks.length} criteria met on record; ${unknown.length} to check.` };
    return { entry, checks, verdict: 'all_met', summary: 'Every criterion that the record can show is met. For the clinician to confirm.' };
  });
}
