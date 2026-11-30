# Eklavya Bharat: Comprehensive System Architecture & Technical Specification

> **Document Status**: Production Architecture Specification  
> **Target Pilot Site**: National Institute of Mental Health and Neurosciences (NIMHANS), Bengaluru  
> **Authors**: Saakshi Goswami (Founder, Clinical Neuroscience) & Mukul Israni (Co-Founder, AI Product & Architecture)  
> **Compliance Standard**: Built to ABDM (Ayushman Bharat Digital Mission) Standards · DPDP Act 2023 Compliant  
> **Primary References**: [`MASTER_PLAN.md`](../MASTER_PLAN.md), [`CLAUDE.md`](../CLAUDE.md), [`docs/PITCH_DECK.md`](PITCH_DECK.md)

---

## 1. Architectural Thesis & Core Principles

### 1.1 The Clinical Reality
In psychiatry and neurology, there are no definitive blood biomarkers, biopsies, or CT/MRI imaging scans that establish a diagnosis. The **patient's longitudinal story**—how they responded to specific molecules, titration speeds, trial lengths, treatment gaps, switches to hypomania, and adverse drug reactions (e.g., akathisia, metabolic syndrome)—is the **sole diagnostic and therapeutic instrument**.

Across India's mental health ecosystem:
- Over 150 million individuals require care, yet fewer than ~9,000 psychiatrists exist (0.75 per 100,000 people).
- Patients receive care across multiple clinics, district hospitals, and tertiary centres over 5–15 years, receiving a brand new Hospital Number (UHID) at every facility.
- Records exist as faded, torn, handwritten paper slips. Deciphering these takes 20–30 minutes of a brief 5-minute consultation, causing a **69% initial misdiagnosis rate** in bipolar disorder and delaying life-saving Clozapine for treatment-resistant schizophrenia by an average of 5+ years.

### 1.2 Core Architectural Principles
1. **Zero-Trust Identity**: The AI model **never sees who the patient is**. Name, UHID, and phone numbers are redacted on-device before any transmission.
2. **On-Premise / Edge-First Inference**: Scanned prescription pages **never leave the hospital network**. Extraction is powered by a locally hosted, fine-tuned open model (Google **Gemma 4 E4B**) running on clinic hardware.
3. **Cryptographic Consent Key**: Only our database holds the mapping between random pseudo-IDs and real patient identities, locked behind active, verifiable patient consent. Consent for clinical care and consent for system improvement are explicitly separated.
4. **"AI Proposes, Clinician Confirms"**: The system never automates clinical judgment or prescribes medicine. Unreadable handwriting is explicitly marked `"unclear"`, never hallucinated.
5. **ABDM & FHIR Compliance**: Built from the database layer up to integrate with the Ayushman Bharat Digital Mission (ABDM) and FHIR R4 clinical resource specifications without vendor lock-in.

---

## 2. End-to-End System Architecture

```mermaid
flowchart TD
    subgraph DeviceTier["1. Intake and Client Tier (Mobile or Tablet Booth)"]
        A["Patient and Reception Intake (Staff enters UHID, Name, Age, Gender)"]
        B["Informed Consent Interface (Care Consent and Research Opt-in)"]
        C["High-Resolution Camera Capture (Paper Prescription Photo)"]
        D["On-Device Redaction Engine (Local YOLOv8 Canvas Masking)"]
        E["Staff Verification and Adjustment (Blacks out Name, UHID, Phone)"]
        A --> B
        B --> C
        C --> D
        D --> E
    end

    subgraph EdgeTier["2. Local Clinic Edge Tier (On-Premises Hardware)"]
        F["Gemma Edge Server on Localhost (gemma_server.py)"]
        G["Fine-Tuned Gemma 4 E4B with PEFT LoRA"]
        H["Token Confidence Gating (High 97%+, Low below 50% flagged Unclear)"]
        F --> G
        G --> H
    end

    subgraph VaultTier["3. Consent Vault and Storage (Supabase Postgres)"]
        K[("Cryptographic Pseudo-ID Map (patient_pseudonyms)")]
        L[("Consent Ledger (consents for care and research)")]
        N[("Access Audit Trail (immutable access_log)")]
        P[("Relational Clinical Core (patients, encounters, medications)")]
    end

    subgraph CloudTier["4. De-Identified Cloud Tier (Google Cloud and Vercel)"]
        M["Vercel Serverless Gateway (/api/gemini stateless proxy)"]
        Q["Gemini 3 Flash LLM (De-identified Relative Days and Trends)"]
        M --> Q
    end

    subgraph ClinicianTier["5. Clinician Review and Decision Support (Doctor EMR)"]
        V["Doctor Dashboard and Review (Side-by-side scan and medicine check)"]
        W["Longitudinal Storyboard (Journey timeline and TRRIP criteria)"]
        V --> W
    end

    %% Data Connections
    A -->|"Real Identity and Consent Token"| K
    B -->|"Consent Status"| L
    E -->|"Redacted Scan and Pseudo-ID (No PII)"| F
    H -->|"Structured Medicines and Confidence"| P
    P -->|"De-Identified Clinical Summary"| M
    Q -->|"Draft Narrative and Trend Analysis"| P
    K -->|"Decrypts Name if Active Consent = TRUE"| V
    P -->|"Longitudinal Records and Scans"| V
    V -->|"Audits Identity Access"| N
```

---

## 3. Tiered Infrastructure & Deployment Topology

### Tier 1: Client & Intake Device (Phone / Tablet Booth)
- **Role**: Frontline intake at outpatient registration desk.
- **Hardware Target**: Standard Android/iOS smartphone, tablet, or kiosk touchscreen.
- **Execution Environment**: Modern mobile browser running web client.
- **Responsibilities**:
  - Captures patient demographic data (UHID, Name, Age, Gender).
  - Collects digital consent (Care vs Research) with biometric/signature sign-off.
  - Controls local camera hardware and downsamples high-res capture to standardized OCR dimensions (max side 1800px, quality 0.85).
  - Executes local identity detection and canvas masking before network transmission.
  - **Security Guarantee**: Raw un-redacted images never touch the network; original photos remain on device storage or are discarded immediately after local blackout.

### Tier 2: Local Clinic Edge Tier (On-Premises Inference)
- **Role**: Air-gapped on-premise handwritten prescription OCR and extraction engine.
- **Hardware Target**: Clinic workstation (e.g., MacBook Pro M-series 16GB+ or dedicated edge GPU workstation with RTX 4060/3060).
- **Execution Environment**: Python 3.11+, PyTorch, Hugging Face `transformers`, PEFT, FastAPI/Uvicorn (`gemma_server.py`).
- **Network Boundaries**: Listens exclusively on `localhost:8000` or local hospital subnet (`192.168.x.x`). Completely isolated from public incoming traffic.
- **Inference Profile**:
  - Base Model: `google/gemma-4-E4B-it` (4 Billion parameter multimodal architecture, Apache 2.0 license).
  - Fine-Tuning Adapter: PEFT LoRA adapter (~140 MB, Rank 16, 34.9M trainable parameters).
  - Latency: ~3.2 seconds per page on Apple Silicon M-series.
  - Output: Structured JSON payload with per-token confidence metrics. Zero image retention on disk.

### Tier 3: Encrypted Consent Vault (Supabase Postgres)
- **Role**: Central clinical repository and cryptographic access control layer.
- **Location**: Supabase Cloud (Project: `ybvbecrpxifbpohelwpk`) / Self-hosted Postgres in enterprise hospital deployments.
- **Tables**:
  - `patient_pseudonyms`: Maps `real_patient_id` to random `pseudo_id` (UUIDv4).
  - `consents`: State machine tracking `consent_care` (boolean), `consent_improve` (boolean), `granted_at`, and `revoked_at`.
  - `access_log`: Immutable security log tracking every instance a clinician unlocks patient identity.
  - `patients`, `clinical_encounters`, `prescribed_medications`, `assessments`, `scanned_prescriptions`.
- **Row-Level Security (RLS)**: Enforces that querying patient identity requires active consent (`has_active_consent(pseudo_id) = true`).

### Tier 4: De-Identified Cloud Synthesis Tier (Google Cloud)
- **Role**: Macro-level narrative generation, cross-hospital story synthesis, and 10-language Indic translation.
- **Execution Environment**: Vercel Serverless Functions (`/api/gemini.ts`, `/api/_lib/geminiServer.ts`) & Google Cloud.
- **Model**: Google Gemini `gemini-3-flash-preview` via `@google/genai`.
- **Privacy Boundary**:
  - Receives strictly de-identified metadata: relative days ($T+0$, $T+45$, $T+120$), age bands (e.g., "30–35 years", never date of birth), and drug trial timelines.
  - Never receives patient name, phone number, address, hospital UHID, or raw image bytes.

### Tier 5: Future Federated Learning Coordinator (Google Cloud)
- **Role**: Coordinates model parameter updates across participating hospital nodes without centralizing clinical data.
- **Components**:
  - Google Cloud Storage (GCS) for encrypted LoRA gradient aggregation.
  - Google Cloud Run stateless coordinator running Federated Averaging (FedAvg).
  - On-premise local node trainer running on college/hospital GPU servers during off-peak hours.

---

## 4. Privacy by Design: The De-Identification Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    actor Staff as Registration Staff
    participant Phone as Intake Device (Phone Booth)
    participant Vault as Supabase Consent Vault
    participant Edge as Local Clinic Server (Gemma)
    actor Doctor as Psychiatrist (Doctor EMR)

    Patient->>Staff: Arrives at OPD with paper slips
    Staff->>Phone: Enters UHID, Name, Age, Gender
    Phone->>Patient: Displays Consent (Care vs Research)
    Patient->>Phone: Grants Active Consent
    Phone->>Vault: issue_pseudonym() and record_consent()
    Vault-->>Phone: Returns Pseudo-ID (e.g. ps-9f82a1)

    Staff->>Phone: Takes photo of handwritten slip
    Phone->>Phone: Local YOLO runs and draws blackout boxes on PII
    Staff->>Phone: Verifies redaction (draws extra boxes if needed)
    Note over Phone: PII is permanently blacked out on device canvas

    Phone->>Edge: POST /read (Blacked-out image + Pseudo-ID)
    Note over Edge: Gemma 4 reads medicines. Never sees patient identity.
    Edge-->>Vault: Writes structured meds + confidence under Pseudo-ID

    Doctor->>Vault: Opens patient record in Doctor EMR
    Vault->>Vault: Checks has_active_consent(pseudo_id)
    Vault->>Vault: Logs access in access_log
    Vault-->>Doctor: Unlocks Real Name, Timeline, and Verified Scans
```

### 4.1 Bounding Box Redaction Specification
- **Identity Fields Redacted**:
  1. Patient Name (First, Middle, Last).
  2. Hospital Identification Numbers (UHID, OPD No, IPD No, CR No).
  3. Contact Information (Phone numbers, physical addresses, emergency contacts).
  4. Barcodes and QR codes containing embedded identifiers.
  5. Doctor personal signature stamps with registration numbers.
- **Redaction Safety Floor**:
  - If fewer than 3 identity fields are detected on a standard hospital layout, the system automatically prompts: *"Low identity detection confidence — manual verification mandatory before upload."*
  - The rendered canvas permanently replaces underlying image pixels with opaque black fill (`#000000`) before conversion to Base64/JPEG. Metadata EXIF tags are stripped completely.

---

## 5. Machine Learning & Model Architecture

### 5.1 Model Selection & Comparative Benchmark
During Phase 2, three candidate models were trained on identical datasets and scored with paired bootstrap validation:

| Model | Parameters | License | Edge Inference Latency | Photo-Damage Resilience | Decision |
|---|---|---|---|---|---|
| **PaliGemma 2 3B** | 3.0B | Gemma Terms | ~4.1s | Failed (mode collapse on cursive) | *Tried, did not work* |
| **Gemma 3 4B** | 4.0B | Gemma Terms | ~3.5s | Moderate | Runner-up |
| **MedGemma 1.5 4B** | 4.0B | Custom Research | ~3.8s | High | Disqualified (license limits) |
| **Gemma 4 E4B** | **4.0B** | **Apache 2.0** | **~3.2s** | **Superior (Lead across folds)** | **CHOSEN MODEL** |

### 5.2 Training Dataset & Synthetic Generation
- **Generator**: Custom `Rx Synth` procedural layout engine simulating 6 real Indian hospital form templates (prescriptions, lab sheets, rating scales, discharge summaries).
- **Scale**: 1,777 pages split by patient (Train: 1,416 / Val: 206 / Test: 155; 307 test medicines).
- **Handwriting Diversity**: 8 diverse cursive handwriting fonts with randomized pen pressure, ink bleeding, and line slant.
- **Physical Augmentation**: Photo degradation simulation (perspective tilt $\pm 15^\circ$, localized shadows, camera lens blur, JPEG compression artifacts).

### 5.3 Token-Level Confidence Calibration
Because clinical safety is paramount, Gemma outputs token-level probabilities for each extracted medicine:

$$\text{Confidence Score} = \min_{t \in \text{drug\_name}} P(t)$$

- **High Confidence ($\ge 97\%$)**: Displayed with emerald checkmark; clinical concordance $\ge 98.4\%$.
- **Medium Confidence ($50\%\text{--}96\%$)**: Displayed with amber alert; prompt clinician to check spelling.
- **Low Confidence ($< 50\%$)**: Automatically flagged as **`"Unclear: check the page"`**. The UI renders a zoomed-in crop of the original handwriting beside the entry box.
- **The 1-in-5 Honesty Rule**: All visual language models misread approximately 1 in 5 cursive drug names on extreme handwriting. Our mandatory human review loop and confidence gating ensure zero unverified entries become permanent medical history.

---

## 6. Longitudinal Clinical Data Model

### 6.1 Relational Schema Architecture (Supabase Postgres)

```mermaid
erDiagram
    PATIENTS ||--o{ CLINICAL_ENCOUNTERS : "has"
    PATIENTS ||--o{ PRESCRIBED_MEDICATIONS : "receives"
    PATIENTS ||--o{ SCANNED_PRESCRIPTIONS : "owns"
    PATIENTS ||--o{ ASSESSMENTS : "takes"
    PATIENTS ||--o{ PATIENT_PSEUDONYMS : "mapped to"
    PATIENT_PSEUDONYMS ||--o{ CONSENTS : "authorizes"
    PATIENT_PSEUDONYMS ||--o{ ACCESS_LOG : "audited in"

    PATIENTS {
        uuid id PK
        string name
        date dob
        string gender
        string contact
        jsonb abha
        string diagnosis
        date firstDiagnosisDate
    }

    PATIENT_PSEUDONYMS {
        uuid pseudo_id PK
        uuid real_patient_id FK
        timestamp created_at
    }

    CONSENTS {
        uuid id PK
        uuid pseudo_id FK
        boolean consent_care
        boolean consent_improve
        timestamp granted_at
        timestamp revoked_at
    }

    CLINICAL_ENCOUNTERS {
        uuid id PK
        uuid patient_id FK
        date encounter_date
        string facility
        string facility_uhid
        string clinician
        string diagnosis
        text notes
    }

    PRESCRIBED_MEDICATIONS {
        uuid id PK
        uuid encounter_id FK
        uuid patient_id FK
        string name
        string generic_molecule
        string dosage
        string frequency
        int duration_days
        string confidence
        boolean is_verified
    }

    SCANNED_PRESCRIPTIONS {
        uuid id PK
        uuid patient_id FK
        uuid pseudo_id FK
        date rx_date
        string hospital_name
        string image_url
        jsonb extracted_items
        string verified_by
        timestamp verified_at
    }

    ASSESSMENTS {
        uuid id PK
        uuid patient_id FK
        string scale_name
        int score
        date assessment_date
    }

    ACCESS_LOG {
        uuid id PK
        uuid pseudo_id FK
        string actor
        string action
        timestamp accessed_at
    }
```

### 6.2 Drug Trial Aggregation & Merging Algorithm
Located in [`lib/journey.ts`](../lib/journey.ts):
1. **Molecule Grouping**: Multiple brand names (e.g., *Prozac*, *Fludac*, *Flucept*) are automatically normalized under their generic molecule (`Fluoxetine`) via regex instruction matching.
2. **Overlapping Course Consolidation**: If a patient is prescribed 20mg for 30 days, and returns on day 20 receiving another 30-day course of 20mg, the courses merge into a single contiguous 50-day trial.
3. **Discrete Gap Preservation**: If a prescription expires and the next prescription is issued after a delay, the gap remains explicitly visible on the timeline.
4. **Care Gap Detection**: Inactive stretches exceeding **75 days** without recorded clinical contact are flagged as `Care Gaps`.
5. **TRRIP Treatment Resistance Criteria Evaluation**:
   - Assesses consensus Treatment Response and Resistance in Psychosis criteria (Howes et al., *Am J Psychiatry* 2017).
   - Enforces minimum adequate trial threshold ($\ge 42\text{ days}$ / 6 weeks at therapeutic dose).
   - Strictly renders criteria status as `met`, `not met`, `unclear`, `not assessed`, or `cannot assess` — **never outputs an automated diagnosis**.

---

## 7. Security Architecture & Threat Model

| Threat Scenario | Risk Level | Architectural Mitigation |
|---|---|---|
| **Cloud Provider Data Breach** | Critical | **Mitigated**: Scanned images and patient names never reach cloud APIs. Gemma runs on local edge PC; Gemini only receives de-identified relative days ($T+N$). |
| **Malicious Network Interception** | High | **Mitigated**: Local edge server communicates over loopback (`localhost:8000`) or TLS-encrypted local subnet. Supabase REST calls use TLS 1.3. |
| **Patient Consent Revocation** | High | **Mitigated**: Calling `revoke_consent(pseudo_id)` immediately sets `revoked_at`. Subsequent attempts by clinicians to fetch the patient identity fail at the database level. |
| **OCR Hallucination of Lethal Doses** | Critical | **Mitigated**: "AI Proposes, Clinician Confirms". High-risk doses are flagged; low-confidence tokens force manual verification; unverified scans cannot be saved to the longitudinal record. |
| **DPDP Act Regulatory Audit** | Medium | **Mitigated**: Complete immutable audit trail in `access_log` recording every user, timestamp, and purpose of access. |

---

## 8. Standards & Regulatory Alignment

### 8.1 Ayushman Bharat Digital Mission (ABDM) Compatibility
- **Status**: Built to ABDM standards; formal sandbox application in Phase 7.
- **FHIR R4 Resource Mapping**:
  - Patients &rarr; `FHIR Patient`
  - Encounters &rarr; `FHIR Encounter`
  - Prescriptions &rarr; `FHIR MedicationRequest`
  - Assessments &rarr; `FHIR Observation`
  - Documents &rarr; `FHIR DocumentReference`
- **Identity Protocol**: Ready for ABHA (Ayushman Bharat Health Account) 14-digit linking without storing raw Aadhaar numbers.

### 8.2 Digital Personal Data Protection (DPDP) Act 2023 (India)
- **Data Fiduciary Standards**: Clear notice, purpose specification, and separate verifiable consent artifacts.
- **Right to Erasure / Revocation**: Consent revocation triggers instant severing of pseudo-IDs from the patient identity index.
- **Data Minimization**: Edge models process only blacked-out images; cloud synthesis receives only relative day offsets and age bands.
