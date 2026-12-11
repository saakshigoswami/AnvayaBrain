import type { Patient } from '../types';

/**
 * How much history a record holds: the number of distinct dates with a prescription or a scale score.
 * Used only to order lists, so records with a full history come first and thin ones (for example a single
 * test scan) come last. It says nothing about the patient's condition.
 */
export function recordRichness(p: Patient): number {
  const dates = new Set<string>();
  for (const m of p.medicationHistory ?? []) if (m.date) dates.add(m.date);
  for (const s of p.scaleScores ?? []) if (s.date) dates.add(s.date);
  return dates.size;
}

/** Records with fewer distinct visit dates than this are listed after the others. */
export const THIN_RECORD_VISITS = 3;

/**
 * Fullest records first. Thin records (new patients, single test scans) always come last, oldest first, so the
 * newest patient is at the very end of the list.
 */
export function byRichness(a: Patient, b: Patient): number {
  const ra = recordRichness(a), rb = recordRichness(b);
  const thinA = ra < THIN_RECORD_VISITS, thinB = rb < THIN_RECORD_VISITS;
  if (thinA !== thinB) return thinA ? 1 : -1;
  if (thinA && thinB) return (a.joinedAt ?? '').localeCompare(b.joinedAt ?? '');
  return rb - ra;
}
