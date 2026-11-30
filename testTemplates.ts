import { MessageKey } from './locales/en';

export interface TestTemplate {
  id: 'PHQ-9' | 'GAD-7' | 'NEO-PI' | 'MDQ';
  nameKey: MessageKey;
  descriptionKey: MessageKey;
  questionKeys: MessageKey[];
  scaleKeys: MessageKey[];
  getSeverity: (score: number) => string; // We can translate this too if needed, but for now we keep it dynamic
}

export const TEST_TEMPLATES: Record<string, TestTemplate> = {
  'PHQ-9': {
    id: 'PHQ-9',
    nameKey: 'test.phq9.name',
    descriptionKey: 'test.phq9.desc',
    questionKeys: [
      'test.phq9.q1', 'test.phq9.q2', 'test.phq9.q3', 'test.phq9.q4', 
      'test.phq9.q5', 'test.phq9.q6', 'test.phq9.q7', 'test.phq9.q8', 'test.phq9.q9'
    ],
    scaleKeys: ['test.scale.notAtAll', 'test.scale.severalDays', 'test.scale.moreThanHalf', 'test.scale.nearlyEveryDay'],
    getSeverity: (score: number) => {
      if (score <= 4) return 'Minimal Depression';
      if (score <= 9) return 'Mild Depression';
      if (score <= 14) return 'Moderate Depression';
      if (score <= 19) return 'Moderately Severe Depression';
      return 'Severe Depression';
    }
  },
  'GAD-7': {
    id: 'GAD-7',
    nameKey: 'test.gad7.name',
    descriptionKey: 'test.gad7.desc',
    questionKeys: [
      'test.gad7.q1', 'test.gad7.q2', 'test.gad7.q3', 'test.gad7.q4', 
      'test.gad7.q5', 'test.gad7.q6', 'test.gad7.q7'
    ],
    scaleKeys: ['test.scale.notAtAll', 'test.scale.severalDays', 'test.scale.moreThanHalf', 'test.scale.nearlyEveryDay'],
    getSeverity: (score: number) => {
      if (score <= 4) return 'Minimal Anxiety';
      if (score <= 9) return 'Mild Anxiety';
      if (score <= 14) return 'Moderate Anxiety';
      return 'Severe Anxiety';
    }
  },
  'NEO-PI': {
    id: 'NEO-PI',
    nameKey: 'test.neo.name',
    descriptionKey: 'test.neo.desc',
    questionKeys: [
      'test.neo.q1', 'test.neo.q2', 'test.neo.q3', 'test.neo.q4', 'test.neo.q5'
    ],
    scaleKeys: ['test.scale.disagree', 'test.scale.neutral', 'test.scale.agree'],
    getSeverity: (score: number) => {
      if (score <= 5) return 'Low Intensity';
      if (score <= 10) return 'Average';
      return 'High Intensity';
    }
  },
  'MDQ': {
    id: 'MDQ',
    nameKey: 'test.mdq.name',
    descriptionKey: 'test.mdq.desc',
    questionKeys: [
      'test.mdq.q1', 'test.mdq.q2', 'test.mdq.q3', 'test.mdq.q4', 'test.mdq.q5'
    ],
    scaleKeys: ['test.scale.no', 'test.scale.yes'],
    getSeverity: (score: number) => {
      if (score >= 3) return 'Positive Screen';
      return 'Negative Screen';
    }
  }
};
