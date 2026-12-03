import type { Patient, MedicationRecord, EncounterSummary, ResearchReferralStatus } from '../types';

/** What /api/patient returns: the patient's own rows, nothing else. */
export interface RawPatientBundle {
  patient: { id: string; full_name: string; dob: string; gender: string };
  encounters: { id: string; finalized_at: string | null; created_at: string; therapy_recommended: string | null }[];
  medications: { encounter_id: string; medicine_name: string; dosage: string; frequency: string; duration_days: number | null; duration_text: string | null; instructions: string | null }[];
  journey: { facility_name: string; facility_uhid: string | null; clinician_name: string | null; start_date: string; end_date: string | null }[];
  prescriptions: { id: string; image_storage_url: string; hospital_name: string | null; doctor_name: string | null; scanned_at: string; notes: string | null }[];
  test_requests?: { id: string; scale: 'PHQ-9' | 'GAD-7'; requested_by: string | null; due_date: string | null; requested_at: string }[];
  research_referrals?: { id: string; study_id: string; study_title: string; note: string | null; status: ResearchReferralStatus; referred_at: string; seen_at: string | null; responded_at: string | null }[];
}

export type LoginResult =
  | { ok: true; patient: Patient }
  | { ok: false; reason: 'invalid' | 'rate' | 'network' };

const KEY = 'eb-patient-session';

/** Turns the server's rows into the same Patient shape the rest of the app already understands. */
export function bundleToPatient(raw: RawPatientBundle): Patient {
  const visitDate = (e: RawPatientBundle['encounters'][number]) => (e.finalized_at ?? e.created_at).split('T')[0];
  const medsByEncounter = new Map<string, RawPatientBundle['medications']>();
  raw.medications.forEach(m => {
    if (!medsByEncounter.has(m.encounter_id)) medsByEncounter.set(m.encounter_id, []);
    medsByEncounter.get(m.encounter_id)!.push(m);
  });

  const encounters: EncounterSummary[] = [...raw.encounters]
    .sort((a, b) => visitDate(a).localeCompare(visitDate(b)))
    .map(e => ({
      date: visitDate(e),
      diagnosis: '',
      therapy: e.therapy_recommended ?? undefined,
      medications: (medsByEncounter.get(e.id) ?? []).map((m): MedicationRecord => ({
        date: visitDate(e),
        name: m.medicine_name,
        dosage: m.dosage,
        frequency: String(m.frequency),
        durationDays: m.duration_days ?? undefined,
        durationText: m.duration_text ?? undefined,
        instructions: m.instructions ?? undefined,
      })),
    }));

  return {
    id: raw.patient.id,
    name: raw.patient.full_name,
    dob: raw.patient.dob,
    gender: raw.patient.gender,
    contact: '',
    joinedAt: '',
    encounters,
    medicationHistory: encounters.flatMap(e => e.medications),
    clinicalJourney: raw.journey.map(j => ({
      date: j.start_date,
      endDate: j.end_date ?? undefined,
      facility: j.facility_name,
      facilityUhid: j.facility_uhid ?? undefined,
      clinician: j.clinician_name ?? '',
      reasonForVisit: '',
    })),
    testRequests: (raw.test_requests ?? []).map(r => ({
      id: r.id, scale: r.scale, requestedBy: r.requested_by ?? undefined, dueDate: r.due_date ?? undefined, requestedAt: r.requested_at,
    })),
    researchReferrals: (raw.research_referrals ?? []).map(r => ({
      id: r.id,
      studyId: r.study_id,
      studyTitle: r.study_title,
      note: r.note ?? undefined,
      status: r.status,
      referredAt: r.referred_at,
      seenAt: r.seen_at ?? undefined,
      respondedAt: r.responded_at ?? undefined,
    })),
    prescriptions: raw.prescriptions.map(r => ({
      id: r.id,
      date: r.scanned_at.split('T')[0],
      hospitalName: r.hospital_name ?? undefined,
      doctorName: r.doctor_name ?? undefined,
      imageUrl: r.image_storage_url,
      rawText: '',
      items: [],
      verifiedBy: '',
      verifiedAt: '',
      notes: r.notes ?? undefined,
    })),
  };
}

export async function patientLogin(patientId: string, dob: string): Promise<LoginResult> {
  try {
    const res = await fetch('/api/patient', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, dob }),
    });
    if (res.status === 401) return { ok: false, reason: 'invalid' };
    if (res.status === 429) return { ok: false, reason: 'rate' };
    if (!res.ok) return { ok: false, reason: 'network' };
    return { ok: true, patient: bundleToPatient((await res.json()) as RawPatientBundle) };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

// The session lives in this tab only (sessionStorage) and is cleared on sign out or when the tab closes.
export function saveSession(patientId: string, dob: string) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ patientId, dob })); } catch { /* storage blocked: sign in again after a refresh */ }
}
export function loadSession(): { patientId: string; dob: string } | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function clearSession() {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}
