import type { Patient, ClinicalEncounter, EncounterSummary, PrescribedMedication, Assessment, BiomarkerSet, ClinicalJourneyRecord, ScannedPrescription } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { MOCK_PATIENTS } from '../constants';

// ----- Relational schema (normalized tables) -----

interface DbPatient {
  id: string;
  abha_id: string | null;
  abha_address: string | null;
  abha_linked_at: string | null;
  full_name: string;
  dob: string;
  gender: string;
  contact_number: string;
  email: string | null;
  clinical_status: string;
  joined_at: string;
  reception_notes: string | null;
  visit_type: string | null;
  chief_complaint: string | null;
  assigned_doctor_name: string | null;
  diagnosis: string | null;
  first_diagnosis_date: string | null;
  medical_history: unknown;
  family_history: unknown;
  psychosocial_factors: unknown;
}

interface DbEncounter {
  id: string;
  patient_id: string;
  doctor_id: string | null;
  primary_diagnosis: string;
  secondary_diagnosis: string | null;
  is_confirmed: boolean;
  doctor_notes: string | null;
  therapy_recommended: string | null;
  lab_tests_ordered: boolean;
  supplements_prescribed: boolean;
  finalized_at: string | null;
  created_at: string;
}

interface DbMedication {
  id: string;
  encounter_id: string;
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration_days: number | null;
  duration_text: string | null;
  route: string;
  instructions: string | null;
}

interface DbAssessment {
  id: string;
  patient_id: string;
  test_type: string;
  raw_score: number;
  responses: Record<number, number>;
  severity: string | null;
  ai_interpretation: string | null;
  assessment_date: string;
}

interface DbBiomarker {
  id: string;
  patient_id: string;
  biomarker_type: string;
  value: number;
  recorded_at: string;
}

interface DbJourney {
  id: string;
  patient_id: string;
  facility_name: string;
  facility_uhid?: string | null;
  clinician_name: string | null;
  start_date: string;
  end_date: string | null;
  reason_for_visit: string | null;
  outcome: string | null;
  prescribed_medications: string[] | null;
  medication_changes: string[] | null;
}

interface DbPrescription {
  id: string;
  patient_id: string;
  image_storage_url: string;
  raw_ocr_text: string;
  doctor_name: string | null;
  hospital_name: string | null;
  department: string | null;
  diagnosis: string | null;
  items: unknown;
  is_verified: boolean;
  verified_by: string | null;
  verified_at: string | null;
  scanned_at: string;
  notes: string | null;
}

/** Detect if the database has the new relational schema (full_name column) vs legacy (payload). */
async function isRelationalSchema(): Promise<boolean> {
  // Ask for the relational column itself: the query errors only when the column does not exist.
  const { error } = await supabase.from('patients').select('full_name').limit(1);
  if (error) lastLoadError = `Schema check failed: ${error.message}`;
  return !error;
}

/** Fetch all patients from normalized tables. Returns [] if not configured or on error. */
let lastLoadError: string | null = null;
/** Why the last load returned no data (null when it simply found no patients). Shown in the patient directory. */
export const getLastLoadError = () => lastLoadError;

export async function fetchPatients(): Promise<Patient[]> {
  lastLoadError = null;
  if (!isSupabaseConfigured()) {
    lastLoadError = 'This build has no Supabase settings (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).';
    return [];
  }
  const relational = await isRelationalSchema();
  if (!relational) return fetchPatientsLegacy();

  const { data: patients, error: pe } = await supabase
    .from('patients')
    .select('*')
    .order('updated_at', { ascending: false });
  if (pe || !patients?.length) {
    if (pe) {
      console.warn('[patientService] fetchPatients error:', pe.message);
      lastLoadError = pe.message;
    }
    return [];
  }

  const ids = (patients as DbPatient[]).map((p) => p.id);
  const [encountersRes, assessmentsRes, biomarkersRes, journeyRes, prescriptionsRes] = await Promise.all([
    supabase.from('clinical_encounters').select('*').in('patient_id', ids),
    supabase.from('assessments').select('*').in('patient_id', ids),
    supabase.from('biomarkers').select('*').in('patient_id', ids),
    supabase.from('clinical_journey').select('*').in('patient_id', ids),
    supabase.from('scanned_prescriptions').select('*').in('patient_id', ids),
  ]);

  const encounters = (encountersRes.data ?? []) as DbEncounter[];
  const encounterIds = encounters.map((e) => e.id);
  const { data: medications } = encounterIds.length
    ? await supabase.from('prescribed_medications').select('*').in('encounter_id', encounterIds)
    : { data: [] };
  const meds = (medications ?? []) as DbMedication[];

  const encounterByPatient = new Map<string, DbEncounter[]>();
  for (const e of encounters) {
    if (!encounterByPatient.has(e.patient_id)) encounterByPatient.set(e.patient_id, []);
    encounterByPatient.get(e.patient_id)!.push(e);
  }
  const medsByEncounter = new Map<string, DbMedication[]>();
  for (const m of meds) {
    if (!medsByEncounter.has(m.encounter_id)) medsByEncounter.set(m.encounter_id, []);
    medsByEncounter.get(m.encounter_id)!.push(m);
  }

  const assessments = (assessmentsRes.data ?? []) as DbAssessment[];
  const biomarkers = (biomarkersRes.data ?? []) as DbBiomarker[];
  const journey = (journeyRes.data ?? []) as DbJourney[];
  const prescriptions = (prescriptionsRes.data ?? []) as DbPrescription[];

  const assessmentsByPatient = groupBy(assessments, 'patient_id');
  const biomarkersByPatient = groupBy(biomarkers, 'patient_id');
  const journeyByPatient = groupBy(journey, 'patient_id');
  const prescriptionsByPatient = groupBy(prescriptions, 'patient_id');

  return (patients as DbPatient[]).map((p) =>
    mapDbToPatient(
      p,
      encounterByPatient.get(p.id) ?? [],
      medsByEncounter,
      assessmentsByPatient.get(p.id) ?? [],
      biomarkersByPatient.get(p.id) ?? [],
      journeyByPatient.get(p.id) ?? [],
      prescriptionsByPatient.get(p.id) ?? []
    )
  );
}

/**
 * Family history is stored either as a list of nodes or as a summary object
 * ({ present, narrative: "Father - Depression, Sibling - Suicide" }). Only what the narrative states is used.
 */
function toFamilyNodes(v: unknown): Patient['familyHistory'] {
  if (Array.isArray(v)) return v as Patient['familyHistory'];
  if (!v || typeof v !== 'object') return undefined;
  const fh = v as { present?: boolean; narrative?: string };
  if (!fh.present || !fh.narrative) return [];
  const nodes = fh.narrative
    .split(',')
    .map((part) => part.split(' - ').map((s) => s.trim()))
    .filter((p) => p.length === 2 && p[0] && p[1])
    .map(([rel, cond]) => ({
      relation: rel.charAt(0).toUpperCase() + rel.slice(1),
      status: 'Diagnosed' as const,
      condition: cond,
    }));
  return nodes;
}

/** Keeps text entries only; seeded rows may hold metadata objects in these lists. */
function onlyStrings(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v.filter((x): x is string => typeof x === 'string');
  return out.length ? out : undefined;
}

function groupBy<T>(arr: T[], key: keyof T): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of arr) {
    const k = String((x as Record<string, unknown>)[key as string]);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(x);
  }
  return m;
}

function mapDbToPatient(
  p: DbPatient,
  encounters: DbEncounter[],
  medsByEncounter: Map<string, DbMedication[]>,
  assessments: DbAssessment[],
  biomarkers: DbBiomarker[],
  journey: DbJourney[],
  prescriptions: DbPrescription[]
): Patient {
  // The visit date lives in finalized_at (created_at is only the row insert time).
  const visitDate = (e: DbEncounter) => e.finalized_at ?? e.created_at;
  const sortedEncounters = [...encounters].sort(
    (a, b) => new Date(visitDate(b)).getTime() - new Date(visitDate(a)).getTime()
  );
  const latestEncounter = sortedEncounters[0];
  const currentEncounter: ClinicalEncounter | undefined = latestEncounter
    ? {
        primaryDiagnosis: latestEncounter.primary_diagnosis,
        secondaryDiagnosis: latestEncounter.secondary_diagnosis ?? undefined,
        isConfirmed: latestEncounter.is_confirmed,
        medications: (medsByEncounter.get(latestEncounter.id) ?? []).map((m) => ({
          name: m.medicine_name,
          dosage: m.dosage,
          frequency: m.frequency as PrescribedMedication['frequency'],
          duration: m.duration_text ?? (m.duration_days ? `${m.duration_days} days` : ''),
          route: m.route as PrescribedMedication['route'],
          instructions: m.instructions ?? undefined,
        })),
        labTestsOrdered: latestEncounter.lab_tests_ordered,
        supplementsPrescribed: latestEncounter.supplements_prescribed,
        therapyRecommended: latestEncounter.therapy_recommended ?? '',
        doctorNotes: latestEncounter.doctor_notes ?? '',
      }
    : undefined;

  const biomarkerSet = toBiomarkerSet(biomarkers);

  return {
    id: p.id,
    name: p.full_name,
    dob: p.dob,
    gender: p.gender,
    contact: p.contact_number,
    joinedAt: p.joined_at.split('T')[0],
    abha:
      p.abha_id || p.abha_address
        ? {
            abhaNumber: p.abha_id ?? undefined,
            abhaAddress: p.abha_address ?? undefined,
            linkedAt: p.abha_linked_at ?? undefined,
          }
        : undefined,
    diagnosis: p.diagnosis ?? undefined,
    firstDiagnosisDate: p.first_diagnosis_date ?? undefined,
    medicalHistory: Array.isArray(p.medical_history) ? (p.medical_history as Patient['medicalHistory']) : undefined,
    clinicalJourney: journey.map((j) => ({
      date: j.start_date,
      endDate: j.end_date ?? undefined,
      facility: j.facility_name,
      facilityUhid: j.facility_uhid ?? undefined,
      clinician: j.clinician_name ?? '',
      reasonForVisit: j.reason_for_visit ?? '',
      outcome: j.outcome ?? undefined,
      prescribedMedications: onlyStrings(j.prescribed_medications),
      medicationChanges: onlyStrings(j.medication_changes),
    })),
    psychosocialFactors: (p.psychosocial_factors as string[]) ?? undefined,
    // Only a list of nodes is understood; seeded rows may hold a summary object instead.
    familyHistory: toFamilyNodes(p.family_history),
    prescriptions: prescriptions.map((r) => ({
      id: r.id,
      date: r.scanned_at.split('T')[0],
      hospitalName: r.hospital_name ?? undefined,
      doctorName: r.doctor_name ?? undefined,
      department: r.department ?? undefined,
      diagnosis: r.diagnosis ?? undefined,
      imageUrl: r.image_storage_url,
      rawText: r.raw_ocr_text,
      items: (r.items as ScannedPrescription['items']) ?? [],
      verifiedBy: r.verified_by ?? '',
      verifiedAt: r.verified_at ?? '',
      notes: r.notes ?? undefined,
    })),
    medicationHistory: sortedEncounters.flatMap((e) =>
      (medsByEncounter.get(e.id) ?? []).map((m) => ({
        date: visitDate(e).split('T')[0],
        name: m.medicine_name,
        dosage: m.dosage,
        frequency: String(m.frequency),
        durationDays: m.duration_days ?? undefined,
        durationText: m.duration_text ?? undefined,
        instructions: m.instructions ?? undefined,
      }))
    ),
    encounters: [...sortedEncounters].reverse().map((e) => ({
      date: visitDate(e).split("T")[0],
      diagnosis: e.primary_diagnosis,
      notes: e.doctor_notes ?? undefined,
      therapy: e.therapy_recommended ?? undefined,
      medications: (medsByEncounter.get(e.id) ?? []).map((m) => ({
        date: visitDate(e).split("T")[0],
        name: m.medicine_name,
        dosage: m.dosage,
        frequency: String(m.frequency),
        durationDays: m.duration_days ?? undefined,
        durationText: m.duration_text ?? undefined,
        instructions: m.instructions ?? undefined,
      })),
    })),
    scaleScores: assessments.map((a) => ({
      scale: a.test_type,
      score: a.raw_score,
      date: a.assessment_date,
      severity: a.severity ?? undefined,
      interpretation: a.ai_interpretation ?? undefined,
    })),
    biomarkers: biomarkerSet,
    clinicalStatus: (p.clinical_status as Patient['clinicalStatus']) ?? undefined,
    assignedDoctor: p.assigned_doctor_name ?? undefined,
    visitType: (p.visit_type as Patient['visitType']) ?? undefined,
    chiefComplaint: p.chief_complaint ?? undefined,
    receptionNotes: p.reception_notes ?? undefined,
    currentEncounter: currentEncounter,
  };
}

function toBiomarkerSet(rows: DbBiomarker[]): BiomarkerSet | undefined {
  if (!rows.length) return undefined;
  const byType = groupBy(rows, 'biomarker_type');
  const toRecords = (key: keyof BiomarkerSet) =>
    (byType.get(key) ?? []).map((r) => ({ date: r.recorded_at, value: r.value })).sort((a, b) => a.date.localeCompare(b.date));
  return {
    weight: toRecords('weight'),
    systolicBP: toRecords('systolicBP'),
    diastolicBP: toRecords('diastolicBP'),
    sleepHours: toRecords('sleepHours'),
    vitaminD: toRecords('vitaminD'),
    vitaminB12: toRecords('vitaminB12'),
    hbA1c: byType.has('hbA1c') ? toRecords('hbA1c') : undefined,
  };
}

/** Save patient to normalized tables (upsert patient + related rows). */
export async function insertPatient(patient: Patient): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const relational = await isRelationalSchema();
  if (!relational) return insertPatientLegacy(patient);

  const { error: patientError } = await supabase.from('patients').upsert(
    {
      id: patient.id,
      abha_id: patient.abha?.abhaNumber ?? null,
      abha_address: patient.abha?.abhaAddress ?? null,
      abha_linked_at: patient.abha?.linkedAt ?? null,
      full_name: patient.name,
      dob: patient.dob,
      gender: patient.gender,
      contact_number: patient.contact,
      email: patient.contact.includes('@') ? patient.contact : null,
      clinical_status: patient.clinicalStatus ?? 'New',
      joined_at: patient.joinedAt,
      reception_notes: patient.receptionNotes ?? null,
      visit_type: patient.visitType ?? null,
      chief_complaint: patient.chiefComplaint ?? null,
      assigned_doctor_name: patient.assignedDoctor ?? null,
      diagnosis: patient.diagnosis ?? null,
      first_diagnosis_date: patient.firstDiagnosisDate ?? null,
      medical_history: patient.medicalHistory ?? null,
      family_history: patient.familyHistory ?? null,
      psychosocial_factors: patient.psychosocialFactors ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (patientError) {
    console.warn('[patientService] insertPatient patients error:', patientError.message);
    return false;
  }

  // insertPatient is for NEW patients only (adding a patient, seeding an empty database). It never deletes:
  // if the ID already has rows, they are left alone and nothing below is duplicated.
  const { count: existingRows } = await supabase
    .from('clinical_encounters')
    .select('id', { count: 'exact', head: true })
    .eq('patient_id', patient.id);
  if ((existingRows ?? 0) > 0) {
    console.warn('[patientService] insertPatient: patient already has records; not adding them again:', patient.id);
    return true;
  }

  await insertEncounter(patient.id, patient.currentEncounter);
  // A patient created from a scanned page has visits but no doctor-finalised encounter yet.
  if (!patient.currentEncounter) for (const e of patient.encounters ?? []) await insertEncounterSummary(patient.id, e);
  await insertScores(patient.id, patient.scaleScores ?? []);


  // Biomarkers
  if (patient.biomarkers) {
    const rows: { patient_id: string; biomarker_type: string; value: number; recorded_at: string }[] = [];
    const push = (type: string, records: { date: string; value: number }[]) => {
      records.forEach((r) => rows.push({ patient_id: patient.id, biomarker_type: type, value: r.value, recorded_at: r.date }));
    };
    push('weight', patient.biomarkers.weight ?? []);
    push('systolicBP', patient.biomarkers.systolicBP ?? []);
    push('diastolicBP', patient.biomarkers.diastolicBP ?? []);
    push('sleepHours', patient.biomarkers.sleepHours ?? []);
    push('vitaminD', patient.biomarkers.vitaminD ?? []);
    push('vitaminB12', patient.biomarkers.vitaminB12 ?? []);
    if (patient.biomarkers.hbA1c) push('hbA1c', patient.biomarkers.hbA1c);
    if (rows.length) await supabase.from('biomarkers').insert(rows);
  }

  // Clinical journey
  if (patient.clinicalJourney?.length) {
    await supabase.from('clinical_journey').insert(
      patient.clinicalJourney.map((j) => ({
        patient_id: patient.id,
        facility_name: j.facility,
        facility_uhid: j.facilityUhid ?? null,
        clinician_name: j.clinician || null,
        start_date: j.date,
        end_date: j.endDate ?? null,
        reason_for_visit: j.reasonForVisit ?? null,
        outcome: j.outcome ?? null,
        prescribed_medications: j.prescribedMedications ?? null,
        medication_changes: j.medicationChanges ?? null,
      }))
    );
  }

  // Scanned prescriptions: we don't delete/re-insert on every save; only add new ones via scanner. So skip here.
  return true;
}

export async function updatePatientInSupabase(patient: Patient, previous?: Patient): Promise<boolean> {
  // Saving an existing patient only ADDS what is new. It never deletes rows: the old version deleted and rewrote
  // encounters, assessments, biomarkers and journey from the in-memory copy, which wiped history (assessments were
  // never written back, and only the latest encounter was). Without the previous copy, only the patient row is updated.
  if (!isSupabaseConfigured()) return false;
  const relational = await isRelationalSchema();
  if (!relational) return insertPatientLegacy(patient);

  const fields: Record<string, unknown> = {
    full_name: patient.name,
    dob: patient.dob,
    gender: patient.gender,
    contact_number: patient.contact,
    clinical_status: patient.clinicalStatus,
    reception_notes: patient.receptionNotes,
    visit_type: patient.visitType,
    chief_complaint: patient.chiefComplaint,
    assigned_doctor_name: patient.assignedDoctor,
    diagnosis: patient.diagnosis,
    first_diagnosis_date: patient.firstDiagnosisDate,
  };
  const before: Record<string, unknown> = previous
    ? {
        full_name: previous.name, dob: previous.dob, gender: previous.gender, contact_number: previous.contact,
        clinical_status: previous.clinicalStatus, reception_notes: previous.receptionNotes, visit_type: previous.visitType,
        chief_complaint: previous.chiefComplaint, assigned_doctor_name: previous.assignedDoctor, diagnosis: previous.diagnosis,
        first_diagnosis_date: previous.firstDiagnosisDate,
      }
    : {};
  // Only fields that have a value and changed: an empty or missing value never overwrites what is stored.
  const changed = Object.fromEntries(
    Object.entries(fields).filter(([k, v]) => v !== undefined && v !== null && v !== '' && v !== before[k])
  );
  if (Object.keys(changed).length) {
    const { error } = await supabase.from('patients').update({ ...changed, updated_at: new Date().toISOString() }).eq('id', patient.id);
    if (error) console.warn('[patientService] update patient error:', error.message);
  }
  if (!previous) return true;

  // A newly finalised encounter.
  if (patient.currentEncounter && patient.currentEncounter !== previous.currentEncounter) {
    await insertEncounter(patient.id, patient.currentEncounter);
  }

  // New journey entries (for example from a scanned prescription).
  const oldJourney = new Set(previous.clinicalJourney ?? []);
  const newJourney = (patient.clinicalJourney ?? []).filter(j => !oldJourney.has(j));
  if (newJourney.length) {
    const { error } = await supabase.from('clinical_journey').insert(
      newJourney.map((j) => ({
        patient_id: patient.id,
        facility_name: j.facility,
        facility_uhid: j.facilityUhid ?? null,
        clinician_name: j.clinician || null,
        start_date: j.date,
        end_date: j.endDate ?? null,
        reason_for_visit: j.reasonForVisit ?? null,
        outcome: j.outcome ?? null,
        prescribed_medications: j.prescribedMedications ?? null,
        medication_changes: j.medicationChanges ?? null,
      }))
    );
    if (error) console.warn('[patientService] insert journey error:', error.message);
  }

  // New visits read from scanned pages.
  const oldVisits = new Set(previous.encounters ?? []);
  for (const e of (patient.encounters ?? []).filter(x => !oldVisits.has(x))) await insertEncounterSummary(patient.id, e);

  // New scale scores (for example one read from a scanned page).
  const scoreKey = (x: { scale: string; score: number; date: string }) => `${x.scale}|${x.date}|${x.score}`;
  const hadScores = new Set((previous.scaleScores ?? []).map(scoreKey));
  await insertScores(patient.id, (patient.scaleScores ?? []).filter(x => !hadScores.has(scoreKey(x))));

  // New biomarker readings.
  const key = (t: string, r: { date: string; value: number }) => `${t}|${r.date}|${r.value}`;
  const readings = (p: Patient | undefined) =>
    Object.entries(p?.biomarkers ?? {}).flatMap(([t, list]) =>
      Array.isArray(list) ? (list as { date: string; value: number }[]).map(r => ({ t, r })) : []
    );
  const had = new Set(readings(previous).map(({ t, r }) => key(t, r)));
  const fresh = readings(patient).filter(({ t, r }) => !had.has(key(t, r)));
  if (fresh.length) {
    const { error } = await supabase.from('biomarkers').insert(
      fresh.map(({ t, r }) => ({ patient_id: patient.id, biomarker_type: t, value: r.value, recorded_at: r.date }))
    );
    if (error) console.warn('[patientService] insert biomarkers error:', error.message);
  }
  return true;
}

/** Adds scale totals as assessment rows. Only scale types the database accepts are written. */
async function insertScores(patientId: string, scores: { scale: string; score: number; date: string }[]): Promise<void> {
  const allowed = new Set(['PHQ-9', 'GAD-7', 'HAM-D', 'YMRS', 'BPRS', 'CIWA-Ar']);
  const rows = scores
    .filter(x => allowed.has(x.scale) && Number.isFinite(x.score) && x.date)
    .map(x => ({ patient_id: patientId, test_type: x.scale, raw_score: Math.round(x.score), assessment_date: x.date, responses: { source: 'scanned_page' } }));
  if (!rows.length) return;
  const { error } = await supabase.from('assessments').insert(rows);
  if (error) console.warn('[patientService] insert assessments error:', error.message);
}

/** Frequency code from a written schedule, using the same convention as the stored records
 *  (1-0-0 OD, 0-0-1 HS, 1-0-1 BD, 1-1-1 TDS). Returns undefined when the schedule is not clear. */
function frequencyCode(written: string): PrescribedMedication['frequency'] | undefined {
  const w = (written || '').toUpperCase();
  const code = w.match(/\b(OD|BD|TDS|HS|PRN)\b/);
  if (code) return code[1] as PrescribedMedication['frequency'];
  if (/\bSOS\b/.test(w)) return 'PRN';
  const m = w.match(/([\d½¼¾.]+|X|_)\s*-\s*([\d½¼¾.]+|X|_)\s*-\s*([\d½¼¾.]+|X|_)/);
  if (!m) return undefined;
  const on = [m[1], m[2], m[3]].map(x => !['0', 'X', '_'].includes(x));
  const n = on.filter(Boolean).length;
  if (n === 1 && on[2]) return 'HS';
  return n === 1 ? 'OD' : n === 2 ? 'BD' : n === 3 ? 'TDS' : undefined;
}

/** Adds one visit read from a scanned page (encounter + medicines). A medicine whose schedule is unclear is kept
 *  in the visit notes as written rather than given a guessed frequency. Never touches existing encounters. */
async function insertEncounterSummary(patientId: string, e: EncounterSummary): Promise<void> {
  const clear = e.medications.filter(m => frequencyCode(m.frequency));
  const unclear = e.medications.filter(m => !frequencyCode(m.frequency));
  const notes = [e.notes, unclear.length ? `Schedule unclear, as written: ${unclear.map(m => `${m.name} ${m.dosage} ${m.frequency}`.trim()).join('; ')}` : '']
    .filter(Boolean).join(' · ');
  const { data: enc, error } = await supabase
    .from('clinical_encounters')
    .insert({
      patient_id: patientId,
      primary_diagnosis: e.diagnosis || 'Not recorded',
      is_confirmed: false,
      doctor_notes: notes || null,
      therapy_recommended: e.therapy ?? null,
      finalized_at: e.date ? `${e.date}T12:00:00+05:30` : null,
    })
    .select('id')
    .single();
  if (error || !enc?.id) {
    console.warn('[patientService] insert scanned visit error:', error?.message);
    return;
  }
  if (clear.length) {
    const { error: medError } = await supabase.from('prescribed_medications').insert(
      clear.map(m => ({
        encounter_id: enc.id,
        medicine_name: m.name,
        dosage: m.dosage || 'unclear',
        frequency: frequencyCode(m.frequency),
        duration_days: m.durationDays ?? null,
        duration_text: m.durationText ?? null,
        instructions: [`as written: ${m.frequency}`, m.instructions].filter(Boolean).join(' · '),
      }))
    );
    if (medError) console.warn('[patientService] insert scanned medicines error:', medError.message);
  }
}

/** Adds one encounter (and its medicines). Never touches existing encounters. */
async function insertEncounter(patientId: string, encounter: ClinicalEncounter | undefined): Promise<void> {
  if (!encounter) return;
  const patient = { id: patientId, currentEncounter: encounter };
  if (patient.currentEncounter) {
    const { data: enc } = await supabase
      .from('clinical_encounters')
      .insert({
        patient_id: patient.id,
        primary_diagnosis: patient.currentEncounter.primaryDiagnosis,
        secondary_diagnosis: patient.currentEncounter.secondaryDiagnosis ?? null,
        is_confirmed: patient.currentEncounter.isConfirmed,
        doctor_notes: patient.currentEncounter.doctorNotes ?? null,
        therapy_recommended: patient.currentEncounter.therapyRecommended ?? null,
        lab_tests_ordered: patient.currentEncounter.labTestsOrdered ?? false,
        supplements_prescribed: patient.currentEncounter.supplementsPrescribed ?? false,
      })
      .select('id')
      .single();
    if (enc?.id && patient.currentEncounter.medications?.length) {
      await supabase.from('prescribed_medications').insert(
        patient.currentEncounter.medications.map((m) => ({
          encounter_id: enc.id,
          medicine_name: m.name,
          dosage: m.dosage,
          frequency: m.frequency,
          duration_text: m.duration,
          route: m.route,
          instructions: m.instructions ?? null,
        }))
      );
    }
  }
}

/** Parse stated duration text ("15 days", "2 months", "4 weeks") into days; undefined if unclear/not stated. */
export function parseDurationDays(text?: string): number | undefined {
  if (!text) return undefined;
  const m = text.trim().match(/^(\d+)\s*(day|days|d|week|weeks|wk|wks|month|months|mo|mos)\b/i);
  if (!m) return undefined;
  const n = parseInt(m[1], 10);
  if (Number.isNaN(n) || n <= 0) return undefined;
  const unit = m[2].toLowerCase();
  if (unit.startsWith('w')) return n * 7;
  if (unit.startsWith('m')) return n * 30;
  return n;
}

/** Merge a verified ScannedPrescription (with UHID & Gemma fields) into an existing or newly created Patient. */
export function mergeScanIntoPatient(existing: Patient | null, rx: ScannedPrescription): Patient {
  const age = rx.patientAge && rx.patientAge > 0 ? rx.patientAge : 35;
  const approxDob = `${new Date().getFullYear() - age}-01-01`;
  const facility = rx.hospitalName || 'Central Hospital Psychiatry OPD';

  const base: Patient = existing ?? {
    id: `BOOTH-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
    name: rx.patientName || 'Patient',
    dob: approxDob,
    gender: rx.patientGender || 'Female',
    contact: 'Not recorded',
    joinedAt: rx.date || new Date().toISOString().split('T')[0],
    diagnosis: rx.diagnosis || undefined,
    firstDiagnosisDate: rx.date,
    clinicalStatus: 'Under Treatment',
    visitType: 'New Consultation',
    chiefComplaint: rx.complaints?.join('; ') || rx.diagnosis || 'From scanned prescription',
    receptionNotes: rx.uhid
      ? `Registered via prescription scan · UHID ${rx.uhid} (${facility})`
      : 'Registered via prescription scan',
    prescriptions: [],
    clinicalJourney: [],
    medicationHistory: [],
    encounters: [],
    scaleScores: [],
    biomarkers: {
      weight: [],
      systolicBP: [],
      diastolicBP: [],
      sleepHours: [],
      vitaminD: [],
      vitaminB12: [],
    },
  };

  const newMeds = rx.items.map(item => ({
    date: rx.date,
    name: item.name,
    dosage: item.dosage,
    frequency: item.frequency,
    durationDays: parseDurationDays(item.duration),
    durationText: item.duration,
    instructions: item.instructions,
  }));

  const newEncounter = {
    date: rx.date,
    diagnosis: rx.diagnosis || base.diagnosis || 'Psychiatric consultation',
    notes: [
      ...(rx.complaints?.length ? [`Complaints: ${rx.complaints.join(', ')}`] : []),
      ...(rx.examination?.length ? [`Exam: ${rx.examination.join(', ')}`] : []),
    ].join(' · ') || undefined,
    therapy: rx.advice?.join(' · ') || undefined,
    medications: newMeds,
  };

  const newJourney: ClinicalJourneyRecord = {
    date: rx.date,
    facility,
    facilityUhid: rx.uhid || base.clinicalJourney?.find(j => j.facility === facility)?.facilityUhid,
    clinician: rx.doctorName || '',
    reasonForVisit: rx.complaints?.join(', ') || rx.diagnosis || 'From scanned prescription',
    outcome: rx.nextVisit || undefined,
    prescribedMedications: rx.items.map(i => `${i.name} ${i.dosage}${i.frequency ? ` ${i.frequency}` : ''}`),
  };

  // Parse scale score if Gemma extracted one (e.g. PHQ-9 "19/27" -> 19)
  const updatedScales = [...(base.scaleScores || [])];
  if (rx.scale?.name && rx.scale?.score) {
    const numMatch = rx.scale.score.match(/(\d+(?:\.\d+)?)/);
    if (numMatch) {
      const scoreVal = parseFloat(numMatch[1]);
      if (!Number.isNaN(scoreVal)) {
        updatedScales.push({
          scale: rx.scale.name,
          score: scoreVal,
          date: rx.date,
        });
      }
    }
  }

  // Parse weight and BP from examination lines if present (e.g. "Wt - 51.0 kg", "BP - 118/71 mmHg")
  const bio = base.biomarkers ?? {
    weight: [],
    systolicBP: [],
    diastolicBP: [],
    sleepHours: [],
    vitaminD: [],
    vitaminB12: [],
  };
  const weightList = [...(bio.weight || [])];
  const sysList = [...(bio.systolicBP || [])];
  const diaList = [...(bio.diastolicBP || [])];

  for (const line of rx.examination || []) {
    const wtMatch = line.match(/(?:wt|weight)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*kg/i);
    if (wtMatch) {
      weightList.push({ date: rx.date, value: parseFloat(wtMatch[1]) });
    }
    const bpMatch = line.match(/bp\s*[:\-]?\s*(\d{2,3})\s*\/\s*(\d{2,3})/i);
    if (bpMatch) {
      sysList.push({ date: rx.date, value: parseInt(bpMatch[1], 10) });
      diaList.push({ date: rx.date, value: parseInt(bpMatch[2], 10) });
    }
  }

  return {
    ...base,
    diagnosis: rx.diagnosis || base.diagnosis,
    prescriptions: [rx, ...(base.prescriptions || [])],
    clinicalJourney: [newJourney, ...(base.clinicalJourney || [])],
    medicationHistory: [...(base.medicationHistory || []), ...newMeds],
    encounters: [...(base.encounters || []), newEncounter].sort((a, b) => a.date.localeCompare(b.date)),
    scaleScores: updatedScales.sort((a, b) => a.date.localeCompare(b.date)),
    biomarkers: {
      ...bio,
      weight: weightList.sort((a, b) => a.date.localeCompare(b.date)),
      systolicBP: sysList.sort((a, b) => a.date.localeCompare(b.date)),
      diastolicBP: diaList.sort((a, b) => a.date.localeCompare(b.date)),
    },
  };
}

/** Persist a newly scanned prescription row (and optional pseudonym/consent RPCs) to Supabase. */
export async function saveScannedPrescriptionToSupabase(patientId: string, rx: ScannedPrescription): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    let pseudoId: string | null = null;
    if (rx.consentCare) {
      const { data: pid } = await supabase.rpc('issue_pseudonym', { p_patient_id: patientId });
      if (typeof pid === 'string') {
        pseudoId = pid;
        await supabase.rpc('record_consent', {
          p_pseudo_id: pseudoId,
          p_care: true,
          p_improve: Boolean(rx.consentImprove),
          p_days: 365,
          p_device_id: 'clinic-scanner-01',
          p_notice_version: 'scanner-v1',
        });
      }
    }
    await supabase.from('scanned_prescriptions').insert({
      patient_id: patientId,
      image_storage_url: rx.imageUrl,
      raw_ocr_text: rx.rawText || '',
      doctor_name: rx.doctorName || null,
      hospital_name: rx.hospitalName || null,
      department: rx.department || null,
      diagnosis: rx.diagnosis || null,
      items: rx.items,
      is_verified: true,
      verified_by: rx.verifiedBy || 'Dr. Aditi Rao',
      verified_at: rx.verifiedAt || new Date().toISOString(),
      scanned_at: rx.date || new Date().toISOString().split('T')[0],
      notes: rx.notes || null,
    });
  } catch (e) {
    console.warn('[patientService] saveScannedPrescriptionToSupabase warning:', e);
  }
}

/** Legacy: single-table payload (old migration). */
interface LegacyRow {
  id: string;
  payload: Patient;
}
async function fetchPatientsLegacy(): Promise<Patient[]> {
  const { data, error } = await supabase.from('patients').select('id, payload').order('updated_at', { ascending: false });
  if (error) {
    console.warn('[patientService] fetchPatientsLegacy error:', error.message);
    return [];
  }
  return (data ?? []).map((row: LegacyRow) => row.payload);
}
async function insertPatientLegacy(patient: Patient): Promise<boolean> {
  const { error } = await supabase.from('patients').upsert(
    { id: patient.id, payload: patient, updated_at: new Date().toISOString() },
    { onConflict: 'id' }
  );
  if (error) {
    console.warn('[patientService] insertPatientLegacy error:', error.message);
    return false;
  }
  return true;
}

/** Seed demo patients if no patients exist. Uses MOCK_PATIENTS and relational save. */
export async function seedDemoDataIfEmpty(): Promise<Patient[]> {
  if (!isSupabaseConfigured()) return [];
  const existing = await fetchPatients();
  if (existing.length > 0) return existing;
  // Never write demo rows because of a failed read: only seed when the read worked and found nothing.
  if (lastLoadError) return [];
  for (const patient of MOCK_PATIENTS) {
    await insertPatient(patient);
  }
  return fetchPatients();
}
