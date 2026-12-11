import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { ItemisedAssessment, ItemsByPatient } from '../lib/clinicQuestions';

// Item-level scale answers for "Ask your clinic". Read-only. The main patient loader keeps only totals,
// so this reads the same assessments table again, for the item answers only.

export async function fetchItemScores(patientIds: string[]): Promise<{ items: ItemsByPatient; loaded: boolean }> {
  if (!isSupabaseConfigured() || patientIds.length === 0) return { items: {}, loaded: false };
  const { data, error } = await supabase
    .from('assessments')
    .select('patient_id, test_type, assessment_date, responses')
    .in('patient_id', patientIds);
  if (error) {
    console.warn('[clinicItems] could not load item answers:', error.message);
    return { items: {}, loaded: false };
  }
  const items: ItemsByPatient = {};
  for (const r of data ?? []) {
    const list = (r as any).responses?.items;
    if (!Array.isArray(list) || list.length === 0) continue;
    const a: ItemisedAssessment = {
      scale: String(r.test_type),
      date: String(r.assessment_date),
      items: list
        .filter((i: any) => i && typeof i.item === 'string' && Number.isFinite(Number(i.score)))
        .map((i: any) => ({ item: i.item, score: Number(i.score), max: Number(i.max) || 0 })),
    };
    (items[r.patient_id as string] ??= []).push(a);
  }
  return { items, loaded: true };
}
