import { asObject, guard, type ApiRequest, type ApiResponse } from './_lib/http.js';
import { nextReferralStatus, type ReferralStatus, type ResearchConsentAction } from './_lib/researchReferral.js';

// Patient action on a doctor-suggested research study referral: mark seen, agree to be contacted, decline, or withdraw.
// Verifies Patient ID + date of birth identically to /api/patient-assessment before writing via the server key.

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const DOB_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ACTIONS = new Set<ResearchConsentAction>(['seen', 'consent', 'decline', 'withdraw']);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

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
  const referralId = typeof b.referralId === 'string' ? b.referralId.trim() : '';
  const action = typeof b.action === 'string' ? (b.action.trim() as ResearchConsentAction) : ('' as ResearchConsentAction);

  if (!ID_PATTERN.test(typedId) || !DOB_PATTERN.test(dob)) {
    await sleep(300);
    res.status(401).json({ error: 'no_match' });
    return;
  }
  if (!UUID_PATTERN.test(referralId) || !VALID_ACTIONS.has(action)) {
    res.status(400).json({ error: 'invalid_request' });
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

    const refRes = await fetch(
      `${url}/rest/v1/research_referrals?id=eq.${encodeURIComponent(referralId)}&patient_id=eq.${encodeURIComponent(patient.id)}&select=id,status`,
      { headers },
    );
    if (!refRes.ok) throw new Error(`supabase ${refRes.status}`);
    const refRows = (await refRes.json()) as { id: string; status: ReferralStatus }[];
    const current = refRows[0];
    if (!current) {
      res.status(404).json({ error: 'not_found' });
      return;
    }

    const nextStatus = nextReferralStatus(current.status, action);
    if (!nextStatus) {
      res.status(409).json({ error: 'invalid_transition' });
      return;
    }

    const now = new Date().toISOString();
    const patch: Record<string, string> = { status: nextStatus };
    if (action === 'seen') patch.seen_at = now;
    if (action === 'consent') {
      patch.responded_at = now;
      patch.consent_text_version = 'v1';
    }
    if (action === 'decline') patch.responded_at = now;
    if (action === 'withdraw') patch.withdrawn_at = now;

    const update = await fetch(
      `${url}/rest/v1/research_referrals?id=eq.${encodeURIComponent(referralId)}&patient_id=eq.${encodeURIComponent(patient.id)}&status=eq.${encodeURIComponent(current.status)}`,
      { method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(patch) },
    );
    if (!update.ok) throw new Error(`patch ${update.status}`);

    res.status(200).json({ ok: true, status: nextStatus });
  } catch (e: any) {
    console.error('[api/research-consent]', e?.message);
    res.status(502).json({ error: 'save_failed' });
  }
}
