# Eklavya Bharat: read this first

A map of the project for any AI agent (or new engineer) who has to continue the work. It covers the idea, the
architecture, where the code lives, how data flows, the rules that must not be broken, what is unfinished, and how
to verify changes. Facts here were checked against the code and the live database in Nov 2026. Where something is
unverified or undecided, it says so.

Repo: `saakshigoswami/EklavayaBharat` (private, branch `main`; remote name `eklavya`). An older repo `ArogyaManas`
(`origin`) holds the same history. Live site: https://eklavayabharat.vercel.app (Vercel, deploys from `eklavya/main`).
Product name: **Eklavya Bharat** (the code and some docs still say Arogya Manas).

---

## 1. The idea

**Problem.** A person with a mental illness in India is often treated at several hospitals over the years. Each
hospital issues its own hospital number (UHID) and its own handwritten, paper prescription. Nothing links them, so no
single place holds the whole story: which drugs were tried, for how long, what changed, where the gaps in care were.
A psychiatrist meeting the patient for the first time starts almost blind, and the patient cannot easily explain it.

**Product.** Three connected parts:
1. **Digitise.** A photo of a handwritten prescription is read by Gemini Vision into structured medicines. A
   clinician reviews and confirms it (AI proposes, a human confirms).
2. **Longitudinal record for clinicians.** One timeline per patient across hospitals: facilities and the hospital
   number issued at each, medicine trials with their covered days, scale scores, weight, care gaps, every original
   page, and (for psychosis diagnoses) the TRRIP treatment-resistance criteria shown honestly as "not a diagnosis".
3. **A patient app.** A simple, colourful, multilingual app where the patient signs in with Patient ID + date of birth
   and sees today's medicines (by time of day, with food advice), their visit journey, their original records, and
   care near them (doctors, support groups, ambulance), plus a help button with emergency numbers.

The founder's other Claude session (claude.ai) wrote the plan in `planned_eklavyabharat.md`; this repo's session writes `current_eklavyabharat.md`.

**All demo data is synthetic.** 40 generated patients (`B1-P001` to `B1-P040`) plus five older demo patients (45 rows
in `patients`). No real patient exists. Say so plainly in any demo or application text.

---

## 2. Architecture at a glance

```
Browser (Vite + React 19 + TypeScript SPA, Tailwind via CDN)
 ├─ Doctor app (components/*)            ──► Supabase REST (supabase-js, anon key, open RLS)   [patients, visits, meds, scans]
 ├─ Patient app (components/patient/*)   ──► /api/patient   (checks ID + date of birth, returns that patient's rows)
 ├─ Prescription scan / AI text          ──► /api/gemini    (Gemini key stays on the server)
 ├─ Find Care (doctor + patient)         ──► /api/places    (Google Places key stays on the server)
 │                                       ──► Nominatim (geocoding) and Overpass (OpenStreetMap), called from the browser
 └─ Map                                  ──► Google Maps JavaScript API (public, referrer-restricted browser key) or an OSM iframe

Server code: /api/*.ts = Vercel Functions in production; the same files are served by `npm run dev` through a Vite plugin.
No router: the SPA switches views with `activeView` state in App.tsx.
```

- **Frontend:** Vite 6, React 19, TypeScript 5.8, Tailwind (CDN script in `index.html`, utility classes only),
  `lucide-react` icons, `recharts` for the older charts. No UI library is allowed (see rules).
- **Backend:** three Vercel Functions in `api/`. They exist so that secret keys never reach the browser.
- **Database:** Supabase (Postgres). The app reads it with the **anon key from the browser**, and the policies are
  open (`using (true)`). This is a known weakness (section 9).
- **AI:** Google Gemini model `gemini-3-flash-preview` through `@google/genai`, called only on the server.
- **Hosting:** Vercel. Static build from `vite build`, plus the functions in `api/`.

---

## 3. Rules that must not be broken

These come from `CLAUDE.md` (the same text is meant to be in `AGENTS.md`) and from decisions made with the founder.

1. **Never claim a live government integration.** There is no ABDM sandbox ID, no HIP registration, no ABHA
   integration, no UHI connection. Use forward-looking wording ("ABHA-ready", "designed to", "built to ABDM
   standards"). Never show Government of India, Digital India, ABDM or NHA emblems or logos. Naming a standard in
   text is fine. (Open: the landing page still has some flagged present-tense phrases, see section 9.)
2. **Patient data is sensitive.** Never commit patient images (except the synthetic demo scans that are already in
   the repo), `.env*`, keys, or a `data/` folder. Never send prescription images to a new service without asking.
3. **Do not commit or push unless asked. Never force-push.** In practice the founder has authorised commits and
   pushes to the `eklavya` remote for this work; keep asking if unsure.
4. **Scope discipline.** Landing-page work must not touch the authenticated app and vice versa. Do not break or
   remove the existing prescription-digitisation flow; add alongside it.
5. **AI output shown to a clinician must be reviewable and editable.** Unreadable text is marked "unclear", never
   guessed.
6. **Medical logic is never invented.** No made-up dosing, interactions, severity or drug classes. Show only what the
   records contain, and say plainly what they cannot answer. Concrete cases: the treatment-resistance block shows
   all four TRRIP rows including "not assessed" and "cannot assess"; food advice is shown only if the prescription
   states it; time of day is shown only if the prescription spells it out.
7. **New features, schema changes, and anything touching patient data, compliance wording or medical logic need a
   short plan and the founder's approval first.** Small polish can just be done and summarised.
8. **No new UI library.** Match the existing look (rounded cards, slate/indigo palette, `clinical-shadow`). The
   patient app has its own friendlier style (larger type, emerald/indigo, big touch targets).
9. **Every screen needs loading, empty and error states and must work at phone width.** Run `npx tsc --noEmit` and
   `npx vite build` before calling work done.

---

## 4. Repository map

```
App.tsx                     Top-level view switching (landing, doctor views, patient-login, patient-app) and doctor data loading
index.tsx / index.html      Entry, Tailwind CDN, Inter + Noto fonts for Indian scripts, wraps App in LanguageProvider
types.ts                    Shared types: Patient, ClinicalJourneyRecord, ScannedPrescription, EncounterSummary, MedicationRecord, ScaleScore ...
constants.ts                Mock patients/sessions used only when Supabase is unreachable or empty
vite.config.ts              Vite config + `localApi` plugin that serves /api/* in `npm run dev`; exposes NO secrets to the bundle

api/                        Server (Vercel Functions). Files starting with "_" are not routes.
  gemini.ts                 POST {task: scanPrescription | analyzePatientHistory | interpretTestResult, ...}
  places.ts                 POST {category: clinician | ngo | ambulance, lat, lon, radiusKm} -> Google Places (New)
  patient.ts                POST {patientId, dob:'YYYY-MM-DD'} -> that patient's own rows, or 401
  _lib/http.ts              guard(): POST-only, same-site Origin check, per-IP rate limit; ApiRequest/ApiResponse types
  _lib/geminiServer.ts      The actual Gemini prompts and response schemas

services/
  geminiService.ts          Thin browser client for /api/gemini; shrinks photos to <= 1800px JPEG before upload (4.5 MB limit)
  patientService.ts         Supabase -> Patient mapping for the doctor app (relational schema, legacy fallback, insert/update)
  careDirectory.ts          Find Care data layer: curated Supabase table + Google (via /api/places) or OpenStreetMap; distance, dedupe
  abhaService.ts            ABHA number helpers (format only; there is NO live ABHA integration)

lib/
  journey.ts                Medicine trials (courses, covered days), facility summary, care gaps (>75 days), TRRIP criteria
  story.ts                  VisitStory per encounter (facility, medicines, new / not-repeated, scale, weight, pages) + written summary
  i18n.tsx                  LanguageProvider, useI18n (t, tn, locale), LanguageSwitcher, 10 languages
  patientSchedule.ts        Reads "as written: 1-0-1 / OD / HS" and food words from the prescription text
  patientView.ts            Current vs earlier medicines, document type helpers (patient app)
  patientSession.ts         Patient login client, session (sessionStorage), RawPatientBundle -> Patient
  supabase.ts               supabase-js client (placeholders when env is missing so the app still loads)

components/                 Doctor app + landing
  LandingPage.tsx           Landing with the Doctor | Patient switch (RoleToggle)
  Layout.tsx                Sidebar shell (nav, language switcher)
  PatientList.tsx           Patient directory
  PatientDetail.tsx         Tabs: Overview, Journey, Original Prescriptions, Clinical History, Clinical Tests, Timeline, Trends, Intelligence (+ Encounter form)
  PatientJourney.tsx        Doctor "map of care" + visit-by-visit story + TRRIP criteria (translated)
  PatientDocuments.tsx      "Original Prescriptions" tab (not yet translated)
  FindCare.tsx, GoogleMapView.tsx   Find Care screen (doctor side, English only) and the Google map with coloured pins
  PrescriptionScanner.tsx   Modal: upload photo -> /api/gemini -> review/edit -> commit to a patient
  NewPatientForm.tsx, ClinicalInsights.tsx, Collaborations.tsx, TestAdministration.tsx   Older screens (English only)
components/patient/         Patient app (all translated)
  PatientLogin.tsx, RoleToggle.tsx, PatientApp.tsx (shell, tabs, help sheet), PatientHome.tsx, PatientMedicines.tsx,
  PatientJourneyView.tsx, PatientRecords.tsx, PatientCare.tsx, PageViewer.tsx, ui.tsx

locales/                    en.ts (source), hi, fr, ta, kn, bn, te, mr, ml, gu  (doctor app text)
locales/patient/            en.ts (source) + same 9 languages (patient app text)

supabase/migrations/        20260209000000 (legacy payload table), 20260209100000 (relational schema, current),
                            20260209110000 (old seed), 20260301000000 (care_providers)
docs/                       API_KEYS.md (which key goes where: READ IT), SUPABASE_SETUP.md, VERCEL_DEPLOYMENT.md, ABHA_INTEGRATION.md
public/demo-scans/          411 synthetic prescription/report images used by the seed (DB paths are "/demo-scans/<file>.jpg")
public/demo-scans/demo-scans/   An accidental NESTED duplicate of the same 411 images (also tracked in git)
public/demo-scans.zip       A 34 MB zip of them. Together the repo carries ~100 MB of redundant images; deleting the nested
                            folder and the zip is safe (the app uses only the flat files) but needs the founder's approval
CLAUDE.md, AGENTS.md        Standing instructions for Claude Code / Codex-style agents
.claude/agents, .codex/     A "product-polish" review agent definition
.mcp.json                   Supabase MCP server for Claude Code, scoped to project ybvbecrpxifbpohelwpk, read_only=false (WRITE access)
current_eklavyabharat.md    Status written by the VS Code Claude session
planned_eklavyabharat.md    Plan notes written by the claude.ai session
```

---

## 5. Data model

Supabase project ref `ybvbecrpxifbpohelwpk`. Current schema is `supabase/migrations/20260209100000_relational_schema.sql`
plus later additions. The seed (40 synthetic patients) was loaded by pasting `seed_demo_cohort.sql` (not in the repo)
into the SQL editor.

| Table | Notes the code depends on |
|---|---|
| `patients` | `id` text (`B1-P020`), `full_name`, `dob` (date, also the **patient password**), `gender`, `diagnosis`, `family_history` (**object** in the seed: `{present, narrative: "Father - Depression, Sibling - Suicide"}`), `psychosocial_factors` |
| `clinical_encounters` | One per visit. **The visit date is `finalized_at`; `created_at` is only the row insert time.** `therapy_recommended` = doctor's written advice; `doctor_notes` = clinical notes |
| `prescribed_medications` | Per encounter. `medicine_name` (brand as written), `dosage`, `frequency` (enum OD/BD/TDS/HS/PRN), `duration_days` (**NULL when the record does not say; never inferred**), `duration_text`, and `instructions` in the format `as written: 1-0-1 · after food · generic Fluoxetine · min therapeutic 20 mg` |
| `clinical_journey` | One row per facility stay: `facility_name`, **`facility_uhid`** (hospital number there), `clinician_name`, `start_date`, `end_date`. `prescribed_medications` jsonb here holds metadata **objects**, not text; the app keeps only string entries |
| `scanned_prescriptions` | `image_storage_url` (a path like `/demo-scans/B1-P035_v01.jpg`, or a data URL for live scans), `hospital_name`, `doctor_name`, `scanned_at` (= the visit date), `notes` (`Document type: prescription · UHID at this facility: CR/...`; types: prescription, ecg, scale, radiology, lab, discharge), `items` jsonb, `raw_ocr_text` |
| `assessments` | `test_type` (PHQ-9, GAD-7, YMRS, BPRS, CIWA-Ar), `raw_score`, `severity`, `assessment_date`, `ai_interpretation` |
| `biomarkers` | `biomarker_type` weight, systolicBP, diastolicBP (seed has no sleep or vitamins) |
| `ai_insights` | 40 seeded rows; `confidence` is 0.0 on purpose (not from a model) |
| `care_providers` | Curated Find Care listings (`verified` flag). The migration file exists but **the table does NOT exist in the live project yet** (checked Nov 2026: the REST endpoint returns 404). The app tolerates that; run `20260301000000_care_providers.sql` in the Supabase SQL editor when ready, then add only listings your team has checked |
| `doctors` | Four names |

Mapping to app types happens in `services/patientService.ts` (`mapDbToPatient`). It adds derived fields used by the
journey code: `encounters` (visits with their medicines), `medicationHistory`, `scaleScores`. Anything new that reads
these tables must respect the quirks above (visit date, NULL durations, object-valued lists, object `family_history`).

---

## 6. Main flows

**Doctor opens a patient.** `App.tsx` calls `fetchPatients()` (relational schema check -> 5 table reads -> map). If
Supabase is unreachable it falls back to `constants.ts` mock data and the Patient Directory shows the real error
("Reason: ..."). It never writes demo rows after a failed read.

**Journey tab (doctor).** `buildVisits` (lib/story.ts) joins encounters with scans and facility stays;
`buildTrials` (lib/journey.ts) groups medicines by **generic name** (parsed from `instructions`), merges overlapping
prescribed courses, and counts covered days (never first-to-last); `findCareGaps` flags >75 days with no contact at any
facility; `trripCriteria` lists all four TRRIP rows. Criteria 1 and 2 count **every** medicine because the records
carry no drug class (this is stated on screen). It is only shown for diagnoses matching schizophrenia/psychosis.

**Scan a prescription.** `PrescriptionScanner` -> `GeminiService.scanPrescription` (shrinks image, POST `/api/gemini`)
-> server prompt asks for structured JSON with per-item confidence -> clinician edits -> `onComplete` adds a
`ScannedPrescription` and a journey entry. A review queue that routes low-confidence items to a human is **not built**.

**Patient app.** Landing switch -> `PatientLogin` -> `POST /api/patient` with `{patientId, dob}`. The server compares
the date of birth, answers 401 identically for "no such ID" and "wrong date", and returns only that patient's rows
(no diagnosis, no clinical notes). The client turns them into a `Patient` with `bundleToPatient`, keeps only
`{patientId, dob}` in `sessionStorage` to restore the session after a refresh, and renders `PatientApp`.
- Medicines shown = the lines of the **most recent encounter**. Time of day only from a `1-0-1` pattern or HS; food
  advice only from the words after food / before food / with food / empty stomach in `instructions`; otherwise the
  screen says the prescription does not say.
- It deliberately does not show diagnosis labels or doctors' clinical notes (a product decision for mental-health
  patients). The one-line change is in `api/patient.ts` (the `select` lists) and `PatientJourneyView.tsx`.

**Find Care.** `searchCare` merges the curated table with either Google Places (when `VITE_GOOGLE_MAPS_API_KEY` is set;
3 requests per search through `/api/places`, cached per session) or OpenStreetMap (free fallback). If Google fails it
falls back to OSM. Emergency numbers (112, 108 labelled as a state service, Tele-MANAS 14416) live in
`NATIONAL_NUMBERS`; 102 was removed because it is not in the official 112 documentation. Rule: a number is shown only
if verified against an official source.

---

## 7. Internationalisation

- Languages: English, Hindi, French, Tamil, Kannada, Bengali, Telugu, Marathi, Malayalam, Gujarati.
- `lib/i18n.tsx` merges `locales/<lang>.ts` and `locales/patient/<lang>.ts` into one dictionary per language;
  missing keys fall back to English. `t(key, vars)` fills `{name}`; `tn(key, n)` picks `key_one` / `key_other` (French
  treats 0 and 1 as singular; the Indic files only define `_other`).
- Dates and months follow the language, but **numbers stay in Latin digits** (`-u-nu-latn`) so clinical values read
  the same everywhere. Fonts: Noto Sans per script is loaded in `index.html`.
- **Never translated:** patient data (names, doctors' notes, drug names, hospital names, scale severities, "OD",
  "10 days"). A wrong medical translation is a safety problem.
- All translations are **machine-drafted and unreviewed** (the UI says "Draft translation"). The PHQ-9/GAD-7
  questionnaires must use officially validated translations, not these.
- **Not yet translated (phase 2):** doctor app Overview, Clinical History, Clinical Tests, Timeline, Trends,
  Intelligence, Original Prescriptions, Find Care, scanner, new-patient form, Clinical Insights, Team Distribution.
- To add a language: create `locales/<xx>.ts` and `locales/patient/<xx>.ts`, register them in `lib/i18n.tsx`
  (`LANGUAGES`, `DICTIONARIES`), add its Noto font in `index.html`. To add a string: add it to `locales/en.ts` (or
  `locales/patient/en.ts`), use `t('key')`, then translate it. The keys are typed, so TypeScript catches typos.

---

## 8. Running, building, deploying, verifying

```bash
npm install
npm run dev          # http://localhost:3000 ; also serves /api/* from the api/ folder
npx tsc --noEmit     # type check (must be clean)
npx vite build       # production build
```

**Environment variables** (full table and restrictions in `docs/API_KEYS.md`). Put them in `.env.local` locally and in
Vercel > Settings > Environment Variables for the live site, then redeploy with "Clear cache":

| Name | Where used | Public? |
|---|---|---|
| `GEMINI_API_KEY` | `api/gemini.ts` | No (no `VITE_` prefix) |
| `GOOGLE_PLACES_API_KEY` | `api/places.ts` (falls back to the map key in local dev) | No |
| `VITE_GOOGLE_MAPS_API_KEY` | browser: Google map + switches Find Care to Google | **Yes**, restrict by referrer to Maps JavaScript API |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | browser and `api/patient.ts` | Yes (anon key) |
| `SUPABASE_SERVICE_ROLE_KEY` | `api/patient.ts` (optional, server only) | No |
| `VITE_PATIENT_DEMO_LOGINS=off` | hides the demo logins on the patient sign-in page | n/a |

Rules of thumb: a `VITE_` variable is baked into the public bundle at build time. A Google map key restricted by
website is refused when the server calls Google, so use **two separate Google keys**. If a key is missing, features
degrade (no Gemini key: scan/AI errors; no map key: free OpenStreetMap), and nothing else breaks.

**Verifying changes.** There is no test framework yet. The method that has been used:
- `npx tsc --noEmit` and `npx vite build` after every change.
- **Render real screens with real data without a browser session:** bundle a small entry with `esbuild` (CommonJS,
  `--jsx=automatic`, `define` the `import.meta.env.*` values), stub `localStorage`/`document`, load patients from
  the live Supabase (read-only anon key), `renderToString(<LanguageProvider><Component/></LanguageProvider>)` for
  all 40+ patients and count crashes. An esbuild `onLoad` plugin can force a component's initial tab state.
- **Look at it:** write the HTML (Tailwind CDN + base href to `public/`) and screenshot with headless Chrome. Chrome
  headless will not go narrower than 500 px, so for a phone view put the page in an `<iframe style="width:390px">`.
- Call the functions directly (import the default export and pass a fake req/res) or through the dev server with `curl`.
- Check the built site contains no secret: `grep -rlF "$KEY" dist`.

Deploy: pushing to `eklavya/main` triggers a Vercel build. `/api/*` functions are limited to about 4.5 MB per request.

---

## 9. Known issues, risks and open decisions

**Security (important before any real use)**
- Supabase tables have open `anon` policies. A visitor with the public anon key can read and write every table from
  the browser, including other patients. The patient app only gets its own rows through `/api/patient`, but the
  doctor app depends on those open policies, so closing them is a separate piece of work (add `SUPABASE_SERVICE_ROLE_KEY`,
  move doctor reads behind the server or real auth, then drop the policies). Never put the service-role key in the browser.
- **Date of birth is a weak password.** The function rate-limits per visitor, but a real launch needs a phone OTP.
- No doctor login exists at all ("Dr. Aditi Rao" is hard-coded). Anyone opening the site can use the doctor app.
- `/api/*` guards are best-effort (same-site check, per-instance rate limit). The real cost protection is the quota and
  budget alert in Google Cloud and AI Studio.
- `.mcp.json` gives the Supabase MCP write access to the live project (`read_only=false`).

**Compliance wording still on the landing page** (flagged to the founder, not decided): the card title "Digital India
Compliant", the section heading "...(ABDM) Integration", the card title "ABHA Account Sync", and "Aligned with Ayushman
Bharat". They are now translated into 10 languages too. `abha_icon.png` (an official mark) is still displayed.

**Product / data gaps**
- Treatment-resistance criteria rows 1-2 count all medicines because no drug class is stored (e.g. Lactulose
  counts). A clinician-approved antipsychotic list (and a sourced chlorpromazine-equivalence table for row 3) would
  fix it. Do not invent either.
- The seeded `min therapeutic` doses inside `instructions` come from the generator and have not been clinically
  sourced; the UI does not use them for judgement.
- Review queue for low-confidence AI scans (P2) and batch intake (P3) are not built.
- The local prescription-labelling tool for building a fine-tuning dataset (fields `current_medicines` vs
  `new_medicines`, one line per prescription in `data/train.jsonl`, local only, `data/` git-ignored) was specified
  but not built. Fine-tuning a local model (PaliGemma 2 attempt) failed to converge; Gemini is the engine.
- `care_providers` table not created yet (see section 5); Find Care shows "unverified listing" for Google/OSM results.
- Doctor-app Find Care is English only; the patient Find Care is translated.
- The repo holds the demo images three times (flat, nested copy, zip), ~100 MB. The Google demo key (shared, daily limit, "prototyping
  only") may be in a local `.env.local`; do not put it on the live site.
- `AGENTS.md` is a copy of `CLAUDE.md` for other agent tools and should be kept identical.

---

## 10. Roadmap (suggested order)

1. **Keep the live link working.** Confirm Vercel has the real keys (table in section 8), redeploy, then scan one
   prescription and open the patient and doctor apps on the live URL. Nothing else matters if the link is dead.
2. Run through the patient app on a real phone and fix what feels wrong; add phone OTP before anything real.
3. Close the open-database problem (section 9) or clearly label the demo as synthetic-data only.
4. Review queue for AI scans (confidence-gated confirm step before data is committed), then batch intake.
5. Phase-2 translations and clinician review of every language; validated PHQ-9/GAD-7 translations.
6. Clinician-approved drug classes and dose tables to complete the criteria block.
7. Curated care directory (verified NGOs and therapists), public Find Care page without the clinician dashboard.
8. Add a test runner (Vitest) around `lib/*` (the pure logic) and the `/api` handlers.

---

## 11. Working notes for agents

- Read `CLAUDE.md`/`AGENTS.md`, this file, `docs/API_KEYS.md`, and the two coordination notes before changing anything.
- Skills live in `.claude/skills/` (design, Supabase, testing). `.claude/skills/SOURCES.md` records where each came from, what was reviewed, and the one that was changed to remove a remote download.
- Shell is Git Bash on Windows (PowerShell also available). Files have mixed line endings (git warns "LF will be
  replaced by CRLF"); edit with tools that preserve them, and match `\r\n` when scripting replacements.
- Large multi-line inline scripts in the shell tool can fail to parse; write the script to a temp file and run it.
- Never run broad process-kill commands (e.g. all `node.exe`): the founder's own dev server may be running. Stop only
  the port you started.
- Do not read secrets out of `.env.local` into chat or logs. Check that a variable exists and its length, never its value.
- Prefer the founder's explicit decisions over any plan file: if `planned_eklavyabharat.md` and the founder differ,
  the founder wins; if it conflicts with `CLAUDE.md`, follow `CLAUDE.md`.
- When the founder says a screen "looks wrong", reproduce it with real data before changing code: most past bugs came
  from the seed's shape (see section 5), not from the UI.
