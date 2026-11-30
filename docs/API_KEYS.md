# API keys: where each one goes

The app has a small backend in the `api/` folder (Vercel Functions). Secret keys live there, on the server, and are
never sent to the browser. Only the map key is public, which is why it must be restricted.

| Variable (set in Vercel → Settings → Environment Variables) | Used by | Public? | How to restrict it |
|---|---|---|---|
| `GEMINI_API_KEY` | `api/gemini.ts` (prescription scan, AI insights, test interpretation) | No, server only | Create it in Google AI Studio. Set a spending/quota limit. |
| `GOOGLE_PLACES_API_KEY` | `api/places.ts` (Find Care search) | No, server only | Google Cloud → API restriction: **Places API (New)** only. Daily quota cap. |
| `VITE_GOOGLE_MAPS_API_KEY` | The browser, to draw the Google map | **Yes**, it is in the website code | HTTP referrers: `https://eklavayabharat.vercel.app/*`; API restriction: **Maps JavaScript API** only. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | The browser, to read patient data | Yes (anon key by design) | Row-level security in Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` (optional) | `api/patient.ts` (patient sign-in) | No, server only | Never prefix with `VITE_`. See the patient portal note below. |

Use two separate Google keys. A key restricted by website (the map key) is rejected when the server calls Google, and a
key meant for the server must not be put in the browser.

## After changing a variable
Vercel only applies new values to new deployments: Deployments → ⋯ → Redeploy (tick "Clear cache").
`VITE_*` values are baked in at build time; the others are read when each request runs.

## Local development
Put the same names in `.env.local`. `npm run dev` runs the files in `api/` locally. For local testing
`GOOGLE_PLACES_API_KEY` can be left out: the server falls back to `VITE_GOOGLE_MAPS_API_KEY`.

## If a key is missing
- No `GEMINI_API_KEY`: scanning and AI text show an error; the rest of the app works.
- No `GOOGLE_PLACES_API_KEY` (and no map key): Find Care uses the free OpenStreetMap source.
- No `VITE_GOOGLE_MAPS_API_KEY`: Find Care uses the free OpenStreetMap source and map.

## Limits to know
- Requests to `/api/*` are limited to about 4.5 MB, so prescription photos are shrunk in the browser before upload.
- The functions allow only same-site browser requests and limit each visitor per minute. The real protection against
  runaway cost is the quota and budget alert you set in Google Cloud / AI Studio.

## Patient portal (sign in with Patient ID + date of birth)
- `/api/patient` checks the ID and date of birth on the server and returns only that patient's own rows. Diagnosis and clinical notes are left out.
- It uses the Supabase URL and anon key already set. For stronger isolation, add `SUPABASE_SERVICE_ROLE_KEY` (server only) and then remove the open "anon" policies in Supabase, so the browser can no longer read other patients' rows directly.
- A date of birth is a weak password (it can be guessed or found out). The function limits tries per visitor, but a real launch needs stronger sign-in (for example an OTP to the patient's phone).
- Demo logins on the sign-in page are shown unless `VITE_PATIENT_DEMO_LOGINS=off` is set.
