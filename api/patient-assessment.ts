import { asObject, guard, type ApiRequest, type ApiResponse } from './_lib/http.js';
import { scoreSelfReport } from './_lib/selfReport.js';

// A patient sends a completed PHQ-9 or GAD-7 from the patient app. The server checks Patient ID + date of birth
// (the same check as sign-in), scores the answers itself, and adds one assessment row marked as a patient self-report.
// It returns no score: the patient only learns that the answers reached their doctor. Nothing is ever deleted.

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const DOB_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Today's date in India, for the assessment date. */
const todayIST = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!guard(req, res, 10)) return;

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    res.status(503).json({ error: 'not_configured' });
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
  const scored = scoreSelfReport(b.scale, b.answers);
  if (!scored) {
    res.status(400).json({ error: 'invalid_answers' });
    return;
  }

  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  try {
    let patient: { id: string; dob: string } | undefined;
    for (const candidate of Array.from(new Set([typedId, typedId.toUpperCase(), typedId.toLowerCase()]))) {
      const r = await fetch(`${url}/rest/v1/patients?id=eq.${encodeURIComponent(candidate)}&select=id,dob`, { headers });
      if (!r.ok) throw new Error(`supabase ${r.status}`);
      const rows = (await r.json()) as { id: string; dob: string }[];
      if (rows[0]) { patient = rows[0]; break; }
    }
    if (!patient || String(patient.dob) !== dob) {
      await sleep(300);
      res.status(401).json({ error: 'no_match' });
      return;
    }

    const insert = await fetch(`${url}/rest/v1/assessments`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        patient_id: patient.id,
        test_type: b.scale,
        raw_score: scored.total,
        severity: scored.severity,
        assessment_date: todayIST(),
        responses: {
          max: scored.max,
          items: scored.items,
          source: 'patient_self_report',
          submitted_at: new Date().toISOString(),
          ...(scored.safetyFlag ? { safety_flag: 'self_harm_item_positive' } : {}),
        },
      }),
    });
    if (!insert.ok) throw new Error(`insert ${insert.status}`);
    const saved = ((await insert.json().catch(() => [])) as { id?: string }[])[0];

    // If the doctor sent this test, mark that request done (only this patient's open request for the same scale).
    const requestId = typeof b.requestId === 'string' && UUID_PATTERN.test(b.requestId) ? b.requestId : null;
    if (requestId) {
      const done = await fetch(
        `${url}/rest/v1/test_requests?id=eq.${requestId}&patient_id=eq.${encodeURIComponent(patient.id)}&scale=eq.${encodeURIComponent(String(b.scale))}&completed_at=is.null`,
        { method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify({ completed_at: new Date().toISOString(), assessment_id: saved?.id ?? null }) },
      );
      if (!done.ok) console.error('[api/patient-assessment] could not close request', done.status);
    }

    // The patient sees whether to show the helpline, never the score.
    res.status(200).json({ ok: true, showHelp: scored.safetyFlag });
  } catch (e: any) {
    console.error('[api/patient-assessment]', e?.message);
    res.status(502).json({ error: 'save_failed' });
  }
}
