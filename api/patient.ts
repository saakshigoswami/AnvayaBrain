import { asObject, guard, type ApiRequest, type ApiResponse } from './_lib/http.js';

// Patient sign-in. The browser sends Patient ID + date of birth; the server checks them and returns ONLY that
// patient's own records, with clinical notes and diagnosis text left out. The patient app never receives anyone else's data.
//
// Every patient comes from the database. There is no built-in list of fake patients: a login that bypasses the
// database returns empty profiles and puts credentials in the code.
//
// Env: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (already set). For stronger isolation set SUPABASE_SERVICE_ROLE_KEY
// (server only) and turn off the open "anon" policies in Supabase.

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const DOB_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export default async function handler(req: ApiRequest, res: ApiResponse) {
  // Tight limit: this endpoint checks a password-like value.
  if (!guard(req, res, 10)) return;

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    res.status(503).json({ error: 'patient_portal_not_configured' });
    return;
  }

  const b = asObject(req.body);
  const typedId = String(b.patientId ?? '').trim();
  const dob = String(b.dob ?? '').trim();
  if (!ID_PATTERN.test(typedId) || !DOB_PATTERN.test(dob)) {
    await sleep(300);
    res.status(401).json({ error: 'no_match' });
    return;
  }

  const get = async (path: string) => {
    const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    return (await r.json()) as any[];
  };
  const idList = (ids: string[]) => `in.(${ids.map(i => encodeURIComponent(i)).join(',')})`;

  try {
    // IDs are stored as written ("EB-P034" for the demo patients). Patients type them in any case,
    // so try the text as typed, then upper case, then lower case.
    let patient: any;
    for (const candidate of Array.from(new Set([typedId, typedId.toUpperCase(), typedId.toLowerCase()]))) {
      const rows = await get(`patients?id=eq.${encodeURIComponent(candidate)}&select=id,full_name,dob,gender`);
      if (rows[0]) { patient = rows[0]; break; }
    }
    // Same answer and similar timing for "no such patient" and "wrong date": do not reveal which IDs exist.
    if (!patient || String(patient.dob) !== dob) {
      await sleep(300);
      res.status(401).json({ error: 'no_match' });
      return;
    }

    const pid = encodeURIComponent(patient.id);
    const [encounters, journey, prescriptions] = await Promise.all([
      // Visit dates and the doctor's written advice only: no diagnosis, no clinical notes.
      get(`clinical_encounters?patient_id=eq.${pid}&select=id,finalized_at,created_at,therapy_recommended`),
      get(`clinical_journey?patient_id=eq.${pid}&select=facility_name,facility_uhid,clinician_name,start_date,end_date`),
      get(`scanned_prescriptions?patient_id=eq.${pid}&select=id,image_storage_url,hospital_name,doctor_name,scanned_at,notes`),
    ]);
    const medications = encounters.length
      ? await get(`prescribed_medications?encounter_id=${idList(encounters.map(e => e.id))}&select=encounter_id,medicine_name,dosage,frequency,duration_days,duration_text,instructions`)
      : [];

    // Tests the doctor has sent to this patient's app and that are still open. Older databases without the table: none.
    const [test_requests, research_referrals] = await Promise.all([
      get(`test_requests?patient_id=eq.${pid}&completed_at=is.null&select=id,scale,requested_by,due_date,requested_at&order=requested_at.desc`).catch(() => []),
      get(`research_referrals?patient_id=eq.${pid}&status=neq.cancelled&select=id,study_id,study_title,note,status,referred_at,seen_at,responded_at&order=referred_at.desc`).catch(() => []),
    ]);

    res.status(200).json({ patient, encounters, medications, journey, prescriptions, test_requests, research_referrals });
  } catch {
    res.status(502).json({ error: 'patient_data_unavailable' });
  }
}
