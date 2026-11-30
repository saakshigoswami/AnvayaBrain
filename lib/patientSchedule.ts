import type { MedicationRecord } from '../types';

export type Slot = 'morning' | 'afternoon' | 'night';
export type FoodAdvice = 'after' | 'before' | 'with' | 'empty' | null;

export interface Schedule {
  /** 'slots' = the prescription spells out morning / afternoon / night (like 1-0-1 or HS). */
  kind: 'slots' | 'once' | 'twice' | 'thrice' | 'asNeeded' | 'unknown';
  slots: Partial<Record<Slot, number>>;
}

const writtenPart = (m: MedicationRecord) => m.instructions?.match(/as written:\s*([^·]+)/i)?.[1]?.trim() ?? '';

/**
 * Reads when to take a medicine from what the prescription says. It never guesses a time of day:
 * "twice a day" stays "twice a day" unless the prescription spells out the slots.
 */
export function parseSchedule(m: MedicationRecord): Schedule {
  const written = writtenPart(m);
  const dash = written.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (dash) {
    const [morning, afternoon, night] = [Number(dash[1]), Number(dash[2]), Number(dash[3])];
    const slots: Schedule['slots'] = {};
    if (morning > 0) slots.morning = morning;
    if (afternoon > 0) slots.afternoon = afternoon;
    if (night > 0) slots.night = night;
    if (Object.keys(slots).length) return { kind: 'slots', slots };
  }
  const freq = (m.frequency || '').toUpperCase();
  if (/\bHS\b/i.test(written) || freq === 'HS') return { kind: 'slots', slots: { night: 1 } };
  if (/\b(PRN|SOS)\b/i.test(written) || freq === 'PRN') return { kind: 'asNeeded', slots: {} };
  if (freq === 'OD' || /\bOD\b/i.test(written)) return { kind: 'once', slots: {} };
  if (freq === 'BD' || /\bBD\b/i.test(written)) return { kind: 'twice', slots: {} };
  if (freq === 'TDS' || /\bTDS\b/i.test(written)) return { kind: 'thrice', slots: {} };
  return { kind: 'unknown', slots: {} };
}

/** Food advice only when the prescription itself says it. */
export function parseFood(m: MedicationRecord): FoodAdvice {
  const t = m.instructions ?? '';
  if (/empty stomach/i.test(t)) return 'empty';
  if (/before (food|meals?)/i.test(t)) return 'before';
  if (/after (food|meals?)/i.test(t)) return 'after';
  if (/with (food|meals?)/i.test(t)) return 'with';
  return null;
}
