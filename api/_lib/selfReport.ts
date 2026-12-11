// Patient self-report questionnaires, shared by the patient app (questions) and /api/patient-assessment (scoring).
// Only scales designed for self-report are offered: PHQ-9 and GAD-7. Clinician-rated scales (YMRS, BPRS, CIWA-Ar) are not.
// Item labels match the ones already stored for clinician-entered assessments, so trends and Ask-your-clinic read both.

export type SelfReportScale = 'PHQ-9' | 'GAD-7';

export interface SelfReportDef {
  id: SelfReportScale;
  /** Translation keys for the item wording shown to the patient (already translated in every app language). */
  questionKeys: string[];
  /** Short clinical item labels stored with the answers. */
  itemLabels: string[];
  itemMax: number;
  /** Index of the item that needs an immediate safety response when answered above 0 (PHQ-9 item 9). */
  safetyItem?: number;
  /** Published severity bands (Kroenke 2001 for PHQ-9; Spitzer 2006 for GAD-7). Stored for the clinician only. */
  severity: (total: number) => string;
}

export const SELF_REPORT: Record<SelfReportScale, SelfReportDef> = {
  'PHQ-9': {
    id: 'PHQ-9',
    questionKeys: ['test.phq9.q1', 'test.phq9.q2', 'test.phq9.q3', 'test.phq9.q4', 'test.phq9.q5', 'test.phq9.q6', 'test.phq9.q7', 'test.phq9.q8', 'test.phq9.q9'],
    itemLabels: [
      'Anhedonia / loss of interest', 'Depressed mood, hopelessness', 'Sleep disturbance', 'Fatigue, low energy', 'Appetite change',
      'Worthlessness, self-blame', 'Impaired concentration', 'Psychomotor change', 'Self-harm ideation',
    ],
    itemMax: 3,
    safetyItem: 8,
    severity: t => (t <= 4 ? 'Minimal' : t <= 9 ? 'Mild' : t <= 14 ? 'Moderate' : t <= 19 ? 'Moderately severe' : 'Severe'),
  },
  'GAD-7': {
    id: 'GAD-7',
    questionKeys: ['test.gad7.q1', 'test.gad7.q2', 'test.gad7.q3', 'test.gad7.q4', 'test.gad7.q5', 'test.gad7.q6', 'test.gad7.q7'],
    itemLabels: ['Nervous, on edge', 'Unable to stop worrying', 'Excessive worry', 'Difficulty relaxing', 'Restlessness', 'Irritability', 'Apprehension'],
    itemMax: 3,
    severity: t => (t <= 4 ? 'Minimal' : t <= 9 ? 'Mild' : t <= 14 ? 'Moderate' : 'Severe'),
  },
};

export const ANSWER_KEYS = ['test.scale.notAtAll', 'test.scale.severalDays', 'test.scale.moreThanHalf', 'test.scale.nearlyEveryDay'];

/** Checks the answers and builds the stored row. Returns null if the answers are not a complete, valid set. */
export function scoreSelfReport(scale: unknown, answers: unknown) {
  if (scale !== 'PHQ-9' && scale !== 'GAD-7') return null;
  const def = SELF_REPORT[scale];
  if (!Array.isArray(answers) || answers.length !== def.itemLabels.length) return null;
  if (!answers.every(a => Number.isInteger(a) && a >= 0 && a <= def.itemMax)) return null;
  const scores = answers as number[];
  const total = scores.reduce((a, b) => a + b, 0);
  return {
    total,
    severity: def.severity(total),
    max: def.itemLabels.length * def.itemMax,
    items: def.itemLabels.map((item, i) => ({ item, score: scores[i], max: def.itemMax })),
    safetyFlag: def.safetyItem !== undefined && scores[def.safetyItem] > 0,
  };
}
