# Eklavya Bharat: master plan

One place for the idea, the architecture, what is done, what is in progress and what comes next.
State as of **Friday 20 November 2026, 15:30 IST**. 

Status marks used below: **Done** · **In progress** · **Not started** · **Tried, did not work** · **Blocked**.

Ground rules that apply to every phase are in section 9. Where this file and the founder disagree, the founder
decides. Where it conflicts with `CLAUDE.md`, `CLAUDE.md` wins.

---

## 1. The idea

**Problem.** A person with a mental illness in India is often treated at several hospitals over the years. Each
hospital issues its own hospital number (UHID) and its own handwritten paper prescription. Nothing links them, so no
one holds the whole story: which medicines were tried, for how long, what changed, where care broke off. A
psychiatrist meeting the patient for the first time starts almost blind.

**Product.** Turn a pile of handwritten prescriptions into one longitudinal patient story, without the AI ever
seeing who the patient is.

1. **Digitise.** A photo of a handwritten prescription is read into structured medicines, doses and scores.
   A clinician reviews every reading before it becomes part of the record (AI proposes, a human confirms).
2. **De-identify first.** The patient's name and hospital numbers are blacked out on the device that takes the
   photo. The AI only ever sees the blacked-out page, labelled with a random pseudo-ID.
3. **Consent holds the key.** Only our software holds the map from pseudo-ID to patient, and it only answers while
   the patient's consent is active. Consent for care and consent to improve the system are separate choices.
4. **The story.** One timeline per patient across hospitals: medicine trials and their length, scale scores, care
   gaps, every original page. A de-identified AI draft summary on top, always marked for clinician review.
5. **Patient app.** The patient sees today's medicines, their journey, their records and care near them.

**First target site:** NIMHANS. **Who:** Saakshi Goswami (founder), Mukul Israni (co-founder). No company yet.
**All data so far is synthetic.** No real patient has been used.

**Our own model.** We fine-tuned Google's open **Gemma 4 E4B** to read Indian psychiatric handwriting. It is small
enough to run on a clinic's own computer, so pages never have to leave the hospital. Gemini stays as the cloud option
and writes the de-identified story drafts.

---

## 2. Architecture

### 2.1 Target flow (what we are building towards)

```mermaid
flowchart LR
  subgraph Device["Phone or clinic device"]
    A["Patient enters UHID, name, age, gender"] --> B["Consent: care or improve"]
    B --> C["Photo of prescription"]
    C --> D["Identity detector on device: blacks out name, UHID, phone"]
    D --> E["Staff check, draw extra boxes if needed"]
  end
  subgraph Software["Eklavya Bharat software (Supabase and Vercel)"]
    K[("Key: pseudo-ID to patient map (active consent only)")]
    R[("Records: scans, medicines, visits, scores")]
  end
  subgraph Clinic["Clinic computer"]
    G["Gemma 4 E4B: reads blacked-out page"]
  end
  subgraph Cloud["Google Cloud"]
    M["Gemini: de-identified story draft"]
  end
  A --> K
  E -->|"blacked-out page and pseudo-ID"| G
  G -->|"medicines and confidence"| R
  R -->|"de-identified record (no name, age band, relative days)"| M
  M --> R
  K --> V["Doctor opens patient: name from key and story and pages"]
  R --> V
```

**Who knows the patient's name?** Only the person registering them (they type it) and our key table. No AI reads
it. The scan is attached to the patient through the pseudo-ID of the session, not by reading the page.

### 2.2 What runs where today

| Part | Technology | Where | Status |
|---|---|---|---|
| Web app (doctor + patient) | Vite 6, React 19, TypeScript, Tailwind CDN | Vercel (repo `saakshigoswami/EklavayaBharat`, branch `main`) | **Done** |
| Database | Supabase Postgres, project `ybvbecrpxifbpohelwpk` | Supabase cloud | **Done** (open anon policies: see risks) |
| Cloud reader + AI text | Gemini `gemini-3-flash-preview` via `/api/gemini` | Vercel function | **Done** |
| Our reader | Gemma 4 E4B + LoRA add-on, `gemma_server.py` | Clinic computer (MacBook Pro M5 for the demo) | **In progress** |
| Identity detector | YOLOv8n, one class "identity" | Phone browser (planned), was Coral board | **In progress** |
| Key + consent | `patient_pseudonyms`, `consents`, `access_log`, `get_patient_identity()` | Supabase | **Done** (applied to live) |
| Training | Hugging Face transformers 5.23, PEFT LoRA | College server, 2 × A100 40 GB | **Done** for v1, v2 results to collect |

---

## 3. Phases at a glance

| Phase | What | Status |
|---|---|---|
| **0** | Foundation: app, database, Gemini scanning, live link | **Done** |
| **1** | The longitudinal story and the patient app | **Done** |
| **2** | Synthetic data and our own model (Gemma 4 E4B) | **Mostly done** (v2 results to collect) |
| **3** | Privacy by design: de-identification, pseudo-IDs, consent | **In progress** |
| **4** | Demo integration: everything working together for the demo | **In progress** |
| **5** | Hardening: security, model quality, detector | **Not started** |
| **6** | Clinical validation and pilot with NIMHANS | **Not started** |
| **7** | Scale: federated learning, more hospitals, standards | **Not started** |

---

## 4. Phase 0: Foundation (Done)

| Item | Status | Notes |
|---|---|---|
| Single-page React app, doctor dashboard, patient management | Done | No router; views switch by `activeView` in `App.tsx` |
| Supabase schema: patients, encounters, medicines, assessments, biomarkers, journey, scans | Done | Migrations in `supabase/migrations/` |
| Gemini prescription scan with doctor review screen | Done | `PrescriptionScanner.tsx`; nothing saved without the doctor's tick |
| Keys kept server-side (`/api/gemini`, `/api/places`, `/api/patient`) | Done | |
| Landing page compliance wording | Done (partly) | Some ABDM/Digital India wording and the ABHA icon were still flagged in `read.md` §9; check before any submission |
| Deployed on Vercel | Done | Both Vercel projects build `main` |

## 5. Phase 1: Story and patient app (Done)

| Item | Status | Notes |
|---|---|---|
| Patient journey / Story tab (board-game timeline, trials, gaps, per-hospital UHIDs) | Done | `lib/journey.ts`, `lib/story.ts` |
| Treatment-resistance criteria shown as "not a diagnosis" | Done | Drug-class list still needs a clinician (see §10) |
| Patient app: sign in with ID + date of birth, medicines by time of day, journey, records | Done | DOB is a weak password; OTP needed before real use |
| Find Care (Google Places + OpenStreetMap), help button | Done | Listings unverified; helplines to verify |
| Ten languages | Done (phase 1) | Clinician review of translations pending |

## 6. Phase 2: Synthetic data and our own model (Mostly done)

### 6.1 Data

| Item | Status | Notes |
|---|---|---|
| Rx Synth generator: 6 form layouts, prescriptions, labs, rating sheets, ECG, X-ray/MRI, discharge summaries | Done | Patients move between hospitals with a different UHID at each |
| Training set: 1,777 pages, split by patient (train 1,416 / val 206 / test 155; 307 test medicines) | Done | 8 handwriting styles |
| Photo-damage augmentation (tilt, shadow, blur, JPEG) | Done | |
| Dose screen for demo patients | Done | The generator sometimes writes impossible doses (e.g. clozapine 300 mg TDS from day 1). Training data still contains these; demo data was screened |

### 6.2 Models

| Item | Status | Notes |
|---|---|---|
| PaliGemma 2 3B on Kaggle | Tried, did not work | Undertrained (249 steps), generation collapsed. Honest learning, diagnosed |
| Comparison: Gemma 3 4B vs MedGemma 1.5 4B vs Gemma 4 E4B, same data and scoring | Done | Differences mostly within chance (paired bootstrap). **Chosen: Gemma 4 E4B** for its consistent lead, photo robustness and Apache 2.0 licence. Gemini not in this table |
| Honest weakness | Known | Every model writes a medicine name that is not on the page for about **1 in 5** medicines. Hence confidence levels and mandatory review |
| Version 1 add-on `gemma4-rx/final` (LoRA r=16, 34.9M parameters, ~140 MB) | Done | Copied off the server (`adapters.zip`) |
| **Version 2** (trained on blacked-out pages, Homemade Apple style dropped) `gemma4-v2/final` | Done (trained) | Training finished cleanly 20 Nov night; copied in `adapters.zip` |
| **Unseen-handwriting test** (model trained without Zeyada, tested on 45 Zeyada pages of new patients) | Done (run) | **Results not collected yet** |
| **Confidence per medicine** (token probabilities; High ≥ 97% right, Low < 50% right = "unclear") | Built | Cut-off file `confidence_bands.json` **not collected yet** |
| JSON reader fix (stray ``` fences unfairly fail MedGemma) | Not started | Proposed, awaiting approval; then re-score all models |

**To collect from the college server** (`~/eklavya-train`): `cat v2_status.txt` (both GPUs "ALL DONE"),
`bash finish_v2.sh`, then bring back `v2_summary.txt` and `confidence_bands.json`.

### 6.3 Gemini report test (de-identified)

| Item | Status | Notes |
|---|---|---|
| 20 de-identified test cases (no name/UHID/phone/hospital; age bands; relative days) with identifier-leak check | Done | `gemini-test-fixed2.zip` |
| Run against Gemini | Blocked | First run: API version error (fixed). Second: free-tier quota exhausted after 5 patients. Needs a key on a billed project. **Two keys were pasted in chat: both must be deleted in AI Studio** |

## 7. Phase 3: Privacy by design (In progress)

| Item | Status | Notes |
|---|---|---|
| Identity-field detector (YOLOv8n), boxes from the generator | Done | **0 leaks on 187 pages / 681 fields** of the 5 trained layouts |
| Unseen layout test (digital-pen form) | Done | **76 of 103 pages leaked** (49.5% of fields covered). Works on forms it was trained on, not on new forms |
| Retrain detector with all layouts | Not started | Was believed running; it never ran. Needs a server GPU |
| "Fewer than 3 fields found → manual check" rule | Proposed | Every trained form has 3 to 5 identity fields |
| Pseudo-ID + consent lock in the database (`issue_pseudonym`, `record_consent`, `has_active_consent`, `get_patient_identity`, `revoke_consent`, `access_log`) | Done | Applied to live Supabase 19 Nov. **The migration file is not in the repo** (it was never committed and the working copy was lost); recreate it from the live database |
| Coral Dev Board + ESP32 touchscreen booth (`coral_redact.py`, `booth.py`, `consent_ui.h`) | Tried, did not work | Coral board not working; code kept for later |
| **Phone booth** (UHID + name + age + gender → consent → photo → on-device blackout → manual boxes → send) | In progress | Prompt for Antigravity written (`antigravity_phone_booth_prompt.md`). Needs `ident640.onnx` (convert `best.pt`) |
| Originals stay on the phone; only the blacked-out page is uploaded | Decided (default) | Founder can change this |

## 8. Phase 4: Demo integration (In progress)

| # | Item | Status | Owner | Notes |
|---|---|---|---|---|
| 4.1 | 10 demo patients with real-looking handwriting, 112 pages, stories across hospitals | Done | Claude | Live in Supabase and on Vercel (`public/demo-scans-v2/`). Old 45 patients in private backup schema `backup_20261120` |
| 4.2 | Test patient for the scan flow: Priya Menon, UHID CR/65698030, 3 prescriptions (original + blacked-out) | Done | Claude | `scan_test_pages.zip` |
| 4.3 | Gemma server (`gemma_server.py`: base + add-on, `/health`, `/read`, confidence, localhost only, no images stored) | Done (code), untested on the real model | Claude → founder runs | `gemma_server.zip`. Run on the **MacBook Pro M5** (the Yoga's Intel graphics are too slow) |
| 4.4 | App: "Gemma (clinic computer)" reader option beside Gemini, same review screen, "Unclear: check the page" | Built and tested with a stand-in model; **must be rebuilt** | Claude | The uncommitted changes were lost when the work container was replaced. Recreate, then push to branch `feat/gemma-reader` (needs founder's yes) |
| 4.5 | Phone booth screen in the app | Not started | Antigravity | Builds on 4.4 |
| 4.6 | De-identified Gemini story (no name, age band, relative days; "AI draft: review before use"; name shown from the key) | Not started | Claude | Needs founder's approval: changes what is sent to Gemini |
| 4.7 | Gemma base model download (`google/gemma-4-E4B-it`, ~16 GB, gated licence) | In progress | Founder | On the Mac: `hf download google/gemma-4-E4B-it --local-dir ~/models/gemma-4-E4B-it` |
| 4.8 | Collect v2 results and confidence cut-offs from the server | Not started | Founder | See §6.2 |
| 4.9 | Pitch material: model comparison, paired check, "1 in 5" honesty, detector limits, privacy flow, federated-learning slide | Not started | Founder (Claude can check facts) | Architecture slide only for federated learning |
| 4.10 | Psychiatrist review of the 10 demo patients' prescriptions | Not started | Founder | The dose screen only checks maximum doses |

**Demo story for the jury (all true today or after 4.3–4.6):**
1. A patient enters their UHID and details on the phone and consents.
2. The phone blacks out their name and numbers before anything leaves it.
3. Our fine-tuned Gemma, running on the clinic's own computer, reads the blacked-out page; doubtful names show as
   "unclear".
4. The doctor confirms the reading; the patient's name comes back only from our consent-locked key.
5. The story builds by date across hospitals; Gemini writes a de-identified draft the doctor reviews.

**Do not claim:** any ABDM/ABHA/UHI integration; that the detector catches every name; clinical validation; that it
ran on the Coral board; that federated learning is running.

## 9. Ground rules (every phase)

- Never claim a live government integration. Forward-looking wording only ("designed to", "built to ABDM
  standards"). No government emblems or logos.
- Patient data is sensitive: never commit patient images, `.env*`, keys or `data/`. Only synthetic pages may go to
  any external AI. Never paste keys or tokens into chats.
- Every AI output shown to a clinician is reviewable and editable; unreadable text is "unclear", never guessed.
- Medical logic (dosing, interactions, severity) is never invented; show only what the records contain.
- Do not commit or push without the founder's go-ahead; never force-push.
- New features, schema changes, patient data, compliance wording and medical logic: plan first, founder approves.

## 10. Phase 5: Hardening (Not started)

**Security**
- Doctor sign-in; move doctor reads behind the server; drop the open `anon` policies; restrict the five consent
  functions (currently granted to `anon` for the demo).
- Phone OTP for the patient app (date of birth is a weak password).
- Decide whether to keep the private backup of the old demo data, which includes one record that looks like a real
  person's ("Swati rao", entered Nov). It was removed from the live tables.

**Model quality**
- Train with "unclear" labels so the model says "unclear" instead of guessing.
- Crops of low-confidence medicines shown next to the reading.
- Hold-one-style-out cross-validation (7–8 rounds); more handwriting styles; real-photo tests of printed pages.
- Fix the generator's dose logic, regenerate training data, retrain.
- `parse_json` fix and a full re-score.

**Detector**
- Retrain with all layouts; test on real phone photos; replace YOLOv8 (AGPL-3.0) with an Apache-licensed detector
  before any product use.

**Product**
- Review queue and batch intake; clinician-approved drug classes and dose tables; verified care directory; tests
  (Vitest) around `lib/*` and `/api`.

## 11. Phase 6: Clinical validation and pilot (Not started)

- Partnership and ethics approval with NIMHANS before any real record is touched.
- Real prescriptions only under informed consent, de-identified on device, processed on hospital hardware.
- Measure against clinician transcription; report errors openly; clinician review of every language.
- Deploy Gemma on hospital hardware; decide where the key table lives (inside the hospital).

## 12. Phase 7: Scale (Not started)

- **Federated learning:** a Google Cloud coordinator (Cloud Storage + Cloud Run averaging + status page); each
  hospital trains on its own data; only model updates move. Limits to state: updates can leak information; it does
  not solve unlearning. First a 3-hospital simulation on the college GPUs.
- ABDM: apply for sandbox access and HIP registration first; until then, only "designed to" wording.
- More hospitals, more languages, more document types.

---

## 13. Decision log

| Date | Decision |
|---|---|
| Nov | Gemini is the extraction engine; local model is roadmap |
| 19 Nov | Chose Gemma 4 E4B over Gemma 3 4B and MedGemma 1.5 4B |
| 19 Nov | Drop Homemade Apple handwriting style; add unseen-handwriting test; per-medicine confidence; train on blacked-out pages |
| 19 Nov | De-identify on the device; pseudo-ID key; separate "care" and "improve" consents; decline deletes the scan |
| 19 Nov | Consent lock applied directly to live Supabase (branching needs a paid plan) |
| 20 Nov | Coral board not working → phone becomes the booth |
| 20 Nov | Replace demo data with 10 dose-screened synthetic patients; fictional hospital names only |
| 20 Nov | Gemma runs on the MacBook Pro M5 for the demo; the Yoga's Intel graphics are too slow; no cloud GPU (free-trial quota) |
| 20 Nov | Patient identity comes from what is typed at registration (UHID, name, age, gender), never from AI reading the page |

## 14. Open decisions for the founder

1. Push the Gemma reader to `feat/gemma-reader` once it is rebuilt.
2. Approve the de-identified Gemini story change.
3. Approve the "fewer than 3 fields → manual check" rule and the detector retrain.
4. Keep originals on the phone only (current default), or also in a private store?
5. Commit the recreated consent migration file to the repo?
6. Approve the `parse_json` fix and re-score.

## 15. Where things are

| Thing | Where |
|---|---|
| App code | GitHub `saakshigoswami/EklavayaBharat`, branch `main` (also `feat/story-tab`) |
| Live database | Supabase project `ybvbecrpxifbpohelwpk`; old data in schema `backup_20261120` |
| Trained add-ons | `adapters.zip` (v1 `gemma4-rx`, v2 `gemma4-v2`, `gemma4-v2-unseen`), and on the server `~/eklavya-train/runs/` |
| Detector weights | `detector.zip` (`ident640`, `ident960`), and `~/eklavya-ident/runs_det/` |
| Training scripts (v2) | `eklavya-v2.zip` |
| Gemma server | `gemma_server.zip` |
| Test pages | `scan_test_pages.zip` (Priya Menon, 3 visits) |
| Phone booth task | `antigravity_phone_booth_prompt.md` |
| Earlier handoff | `ANTIGRAVITY_HANDOFF.md` |
| Repo guides | `read.md`, `CLAUDE.md`, `docs/API_KEYS.md` |
