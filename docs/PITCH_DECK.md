# Eklavya Bharat: Investor Pitch Deck & Diligence Guide

> **Document Status**: Buildathon & Pre-Seed Investor Ready (November 2026)  
> **Interactive Deck View**: Open `docs/pitch-deck.html` in a browser (kept out of `public/` so the confidential deck is not served by the live site)  
> **Key Founders**: Saakshi Goswami (NIMHANS Neuroscience Scholar) & Mukul Israni (AI Product Manager)

---

## 1. Executive Summary & Investment Thesis

- **The Problem**: In psychiatry, there are no blood tests or imaging scans; the patient's **longitudinal history is the sole diagnostic instrument**. Across India, 150M+ patients carry fragmented, handwritten paper slips across multiple hospitals with different UHIDs. Doctors spend 20–30 minutes of a 5-minute consultation deciphering past slips, resulting in a **69% initial misdiagnosis rate** in conditions like bipolar disorder.
- **The Solution**: **Medicogram by Eklavya Bharat** turns handwritten prescription slips into a single, unified longitudinal timeline in under 60 seconds.
- **The Moat (Privacy by Design & Edge AI)**: 
  1. On-device YOLO identity detector blacks out patient PII (Name, UHID, Phone) directly on the intake device before upload.
  2. Google's open **Gemma 4 E4B** fine-tuned on 1,777 Indian psychiatric prescriptions runs **locally on clinic hardware**; zero patient data leaves the premises.
  3. Cryptographic consent-locked pseudo-ID vault in Supabase ensures the AI never learns the patient's identity.
- **Business Model**: Institutional B2B SaaS for tertiary public psychiatric centres (NIMHANS, State Mental Health Institutes) and private healthcare networks (Apollo, Fortis, Manipal).

---

## 2. Slide-by-Slide Narrative & Speaker Notes

### Slide 01: Title & Hook
- **Visual**: Sleek dark interface (`#07090E`), subtle emerald/indigo ambient gradients. Tagline: *"Longitudinal Clinical Intelligence for Psychiatry"*.
- **Sub-tag**: *"Built to Ayushman Bharat (ABDM) Standards · Privacy-First Edge AI"*.
- **Speaker Script**:
  > "Good afternoon. I am Saakshi Goswami, MSc Scholar in Neuroscience at NIMHANS, and with Mukul Israni, we are building Eklavya Bharat. In psychiatry, there is no blood test, no biopsy, and no scan. The patient's longitudinal history is the sole diagnostic instrument. Yet across India, millions of patients carry fragmented paper prescriptions across different hospitals, where psychiatrists start blind. We built on-device de-identification paired with our fine-tuned local Gemma model to turn paper fragments into one longitudinal care timeline in under 60 seconds — without patient data ever leaving the hospital."

---

### Slide 02: The Clinical Axiom
- **Headline**: *"In mental healthcare, the patient's longitudinal story is the only diagnostic tool."*
- **Comparison**:
  - *Standard Medicine*: Cardiology has ECGs and troponin; oncology has biopsies. Diagnostic burden is borne by lab machines.
  - *Psychiatry & Neurology*: Diagnosis and treatment depend entirely on prior drug trials: dosage titration, covered days, switches to hypomania, and adverse events (e.g., akathisia, metabolic syndrome).
- **Speaker Script**:
  > "If a patient walks into an emergency room with chest pain, an ECG or troponin test gives an objective snapshot. In psychiatry, if a patient presents in a depressive episode, there is no lab test. You must know: did they take an SSRI two years ago? Did it trigger mania? Did they fail two antipsychotics, qualifying for Clozapine under TRRIP guidelines? If that history is lost, the psychiatrist is flying completely blind."

---

### Slide 03: The Indian Reality (Extreme Scarcity Meets Impossible Volume)
- **Key Metrics**:
  - **~9,000 Psychiatrists** for 1.46 Billion people (0.75 per 100k vs WHO benchmark of 3.0+).
  - **83% Treatment Gap**: Over 150 million Indians requiring active psychiatric care receive none.
  - **100+ OPD Patients / Day**: Daily caseload per psychiatrist in government tertiary centres like NIMHANS.
  - **< 5 min Doctor Time**: Left for actual therapeutic consultation when 20 minutes are wasted deciphering past paper slips.
- **Speaker Script**:
  > "Now look at India's scale. 1.46 billion people, and fewer than 9,000 psychiatrists. That is 0.75 psychiatrists per 100,000 people. At premier public centres like NIMHANS, a single psychiatrist sees over 100 OPD patients in a single morning. If each patient's past history takes 20 minutes to decipher from battered paper slips, it is mathematically impossible to provide adequate care. Government healthcare in India is free — but the wait, the brief consultation, and lost medical history are the hidden human price."

---

### Slide 04: The Human Cost of Paper Fragmentation
- **Headline**: *Paper Fragmentation Drives Severe Clinical Misdiagnosis*
- **Failure Modes**:
  1. *UHID Silos*: Patients visit Kanpur, then Lucknow, then NIMHANS. Each assigns a new hospital ID. Zero interoperability exists.
  2. *The 69% Bipolar Trap*: Without prior history, bipolar depression is indistinguishable from unipolar depression. Prescribing un-opposed SSRIs triggers manic switching and psychiatric emergencies.
  3. *Lost Drug Trials*: Clinicians re-prescribe failed medications or delay life-saving Clozapine for Treatment-Resistant Schizophrenia by an average of 5 years.
- **Speaker Script**:
  > "Because patients seek care over 5 to 10 years across multiple clinics, they carry plastic bags filled with faded, handwritten prescriptions. The result is catastrophic: 69% of patients with bipolar disorder report an initial misdiagnosis. They are given antidepressants that induce acute mania because their past hypomanic episodes were never captured. Every new doctor restarts from zero."

---

### Slide 05: The Solution — Medicogram
- **Headline**: *Medicogram: The 60-Second Longitudinal Intelligence Engine*
- **4-Step Pipeline**:
  1. *Intake Photo*: Nursing staff snap photos of past prescriptions at registration.
  2. *On-Device Redact*: Local YOLO detector blacks out Name, UHID, and Phone on-device.
  3. *Edge Gemma OCR*: Fine-tuned Gemma 4 E4B model parses medications on local clinic hardware.
  4. *Synthesised Story*: Timeline mapped by drug class, trial durations, and scale trends for clinician review.
- **Core Principle**: *"AI Proposes, Clinician Confirms"* — Zero invented medical logic. Unreadable text is marked "Unclear".
- **Speaker Script**:
  > "Medicogram bridges physical paper and digital intelligence. At OPD intake, staff photograph past prescriptions. Before anything leaves the phone, our on-device detector blacks out names and hospital numbers. Our fine-tuned local Gemma model reads the blacked-out page on clinic hardware. The system plots a complete longitudinal timeline: which medications were taken, for how many days, dosage changes, and rating scores — understandable by a psychiatrist in under 60 seconds."

---

### Slide 06: Privacy by Design & Zero-Trust Architecture
- **Headline**: *Zero-Trust Architecture: The AI Never Sees The Patient Identity*
- **Architecture Tiers**:
  - *Device Tier*: Phone / Tablet running local client. PII redacted on-device.
  - *Edge Compute*: Local MacBook Pro / clinic PC hosting `gemma_server.py`. 0 internet needed for extraction.
  - *Consent Vault*: Supabase table `patient_pseudonyms` maps Pseudo-ID $\leftrightarrow$ Real Name only under active consent.
  - *Cloud Synthesis*: De-identified prompts (age bands, relative days) sent to Gemini for multilingual narrative drafts.
- **Regulatory Alignment**: Fully aligned with India's **Digital Personal Data Protection (DPDP) Act 2023** and ABDM data fiduciary standards.
- **Speaker Script**:
  > "Investors always ask: how do you navigate hospital data privacy and India's DPDP Act? The AI never sees who the patient is. At intake, the phone blacks out all PII. The blacked-out scan is handed to our Gemma model running locally on the hospital computer. Only our software holds a cryptographic pseudo-ID mapping, locked behind active patient consent. Even when Gemini generates a cross-hospital synthesis in the cloud, it only receives de-identified relative days and age bands. No patient PII ever leaves the hospital."

---

### Slide 07: Proprietary Model — Fine-Tuned Gemma 4 E4B
- **Headline**: *Fine-Tuned Gemma 4 E4B: Trained for Indian Psychiatric Handwriting*
- **Highlights**:
  - *Dataset*: 1,777 multi-hospital synthetic prescriptions across 8 handwriting styles, augmented with blur, tilt, and JPEG compression.
  - *Deployment*: ~140 MB LoRA adapter (PEFT, 34.9M parameters) on Gemma 4 E4B base. 3.2s inference on commodity edge hardware.
  - *Calibrated Confidence*: Token-probability bands. High $\ge$ 97%, Medium, and Low (<50% flagged as "Unclear: check the page").
  - *Open License*: Apache 2.0 open-weights license, eliminating per-token cloud API billing.
- **Speaker Script**:
  > "Why not just call a cloud vision API? Cloud OCR struggles with Indian psychiatric handwriting, local brand names, and abbreviations like TDS or SOS. More importantly, public hospitals cannot pay per-page cloud bills or leak patient images. We fine-tuned Google's open Gemma 4 E4B model. Benchmarked against MedGemma and Gemma 3, Gemma 4 demonstrated superior photo-damage resilience, runs locally on a MacBook or clinic PC, and operates under an Apache 2.0 license."

---

### Slide 08: Dual Product Experience
- **Doctor Portal (EMR)**:
  - Visual board-game journey mapping facilities and local UHIDs.
  - TRRIP Treatment Resistance assessment criteria ("Not a diagnosis — clinical criteria summary").
  - Dual-view verification screen comparing original handwritten crop side-by-side with extracted data.
- **Patient App (PHR)**:
  - Multilingual interface in 10 Indic languages (Hindi, Tamil, Kannada, Bengali, etc.).
  - Daily medicine schedule (Morning/Afternoon/Night) with explicit food instructions.
  - Emergency helpline integration (Tele-MANAS 14416, 112, 108) and verified local care directory.
- **Speaker Script**:
  > "We built for both sides of the desk. For the psychiatrist: a visual board-game timeline showing all facilities visited, exact trial lengths for each drug, psychiatric scale scores like PHQ-9 and BPRS over time, and automatic checking of TRRIP treatment-resistance criteria. For the patient: a clean mobile companion in 10 Indic languages with simple morning, afternoon, and night pill cards, explicit food advice, and direct routing to emergency hotlines like Tele-MANAS 14416."

---

### Slide 09: The Defensible Moat
- **Headline**: *Why General Models & Generic EHRs Cannot Win Here*
- **4 Moats**:
  1. *Zero-Cloud Residency*: The DPDP Act blocks cloud OCR for hospital records. Edge Gemma unlocks deals cloud competitors cannot touch.
  2. *Domain Pharmacopeia*: Tuned on psychiatric formulations, combination pills, and tapering regimens.
  3. *Passive Intake*: Psychiatrists refuse to type into EHRs during high-volume OPDs. We digitise passively at registration without altering doctor habits.
  4. *Federated Learning*: Architecture designed for federated model updates across hospitals, compounding accuracy without moving patient scans.
- **Speaker Script**:
  > "The moat is not an OCR model; it is the clinical trust layer. First, on-prem edge deployment solves the legal barrier of the DPDP Act that blocks cloud giants. Second, our model is tuned specifically on psychiatric pharmacopeia, not general handwriting. Third, passive intake at OPD registration requires zero typing from doctors. We fit the existing chaos instead of trying to change it."

---

### Slide 10: Institutional B2B SaaS Business Model
- **Go-To-Market Stages**:
  - *Stage 1 (Validation)*: Clinical pilot at NIMHANS proving 20-min consultation time savings and zero PII leakage.
  - *Stage 2 (Expansion)*: Annual institutional license across 47 government state mental health institutes and medical colleges.
  - *Stage 3 (Scale)*: Private hospital chains (Apollo, Fortis, Manipal) at ₹2,500 – ₹4,000 / doctor / month.
- **Speaker Script**:
  > "Our go-to-market follows a proven institutional SaaS playbook. We start with clinical validation pilots in premier public psychiatric institutes like NIMHANS. We then expand departmental adoption to state mental health institutes and private hospital chains. Our pricing is an annual departmental license for public tertiary centres, or an institutional per-clinician SaaS subscription at ₹2,500 to ₹4,000 per month."

---

### Slide 11: Execution Velocity & Milestones
- **Timeline**:
  - *Phase 0 & 1 (Done)*: React 19 app, Supabase relational schema, board-game timeline, 10-language patient companion.
  - *Phase 2 & 3 (Done)*: Fine-tuned Gemma 4 on 1,777 pages on dual A100 GPUs, token confidence bands, on-device consent lock.
  - *Buildathon Milestone (Today)*: Integrated end-to-end prototype with 10 screened multi-visit patient test cohorts.
  - *Q1 2027*: Formal clinical validation pilot at NIMHANS.
  - *Q2-Q3 2027*: ABDM Sandbox HIP integration and federated learning coordinator.
- **Speaker Script**:
  > "In just 30 days, we progressed from code to a working prototype: our platform is deployed on Vercel, our Gemma 4 model is trained on dual A100s, and our consent-lock schema is applied. All 10 demo patient cohorts were screened for medical accuracy. Following the Buildathon, we are formalising our ethics clearance and clinical pilot at NIMHANS."

---

### Slide 12: Founding Team
- **Saakshi Goswami (Founder & Clinical Lead)**:
  - MSc Neuroscience Scholar at NIMHANS. M.A. in Clinical Psychology, B.Tech in Electronics & Communication.
  - Direct access to NIMHANS clinical research workflows, diagnostic rigor, and clinician trust.
- **Mukul Israni (Co-Founder, Tech & Product)**:
  - AI Product Manager at Kentiv. 5+ years shipping consumer & AI products 0-to-1.
  - Scaled digital wallet onboarding to 2M users in 27 days. Leads edge AI and local inference deployment.
- **Speaker Script**:
  > "We are the right team to execute this. I am Saakshi Goswami. I hold an MSc in Neuroscience from NIMHANS, an M.A. in Clinical Psychology, and a B.Tech in Electronics and Communication. I know clinical psychiatry from the inside — the diagnostic interviews, the patient loads, and the exact friction points doctors face. Mukul Israni is an AI product manager who has built and shipped consumer and AI products 0 to 1, scaling user onboarding to 2 million users in 27 days. Clinical depth meets product velocity."

---

### Slide 13: The Vision & The Ask
- **North Star**: *"Make every patient's 10-year clinical history understandable in under 60 seconds."*
- **The Ask**:
  1. *Pilot Hardware Grants*: Deploy edge inference compute (Mac Studio / GPU mini-PCs) to 3 pilot OPD departments.
  2. *Institutional Introductions*: Mentorship from ABDM sandbox advisors and state health mission directors.
  3. *Seed Capital*: Accelerate clinical validation trials and full ABDM HIP certification.
- **Speaker Script**:
  > "We leave you with our North Star: to make every patient's 10-year psychiatric history understandable in under 60 seconds. Our fine-tuned Gemma model runs today. Our longitudinal engine is live. What we are seeking is clinical pilot backing to deploy our on-device edge hardware in our first three psychiatric departments, and seed capital to bring privacy-first psychiatric intelligence to millions who desperately need it. Thank you."

---

## 3. Investor Q&A & Diligence FAQ

### Q1: "What if the model misreads a critical psychiatric medication dosage?"
**Answer**:  
> "We operate on a strict clinical safety floor: **'AI proposes, clinician confirms'**. First, unreadable handwriting is never hallucinated; our token-probability calibration flags words with <50% confidence as *'Unclear: check page'*. Second, no medication enters the permanent record without explicit doctor sign-off. Third, the doctor review UI displays the original handwritten crop right next to the parsed text, making verification take two seconds rather than typing from scratch."

### Q2: "What is your regulatory status with the Government of India / ABDM?"
**Answer**:  
> "Our architecture is **built to ABDM standards** (FHIR-compliant health data bundles, ABHA-ready identity schema, and explicit consent artifact separation). We are transparent that we are currently prototype-stage: we have not yet completed formal ABDM Sandbox certification or HIP registration. That is slated for Q2 2027 following our clinical pilot with NIMHANS."

### Q3: "Why not just use OpenAI GPT-4o or Google Gemini Vision for everything?"
**Answer**:  
> "Three reasons:
> 1. **Data Sovereignty & Legal Compliance**: Under India's Digital Personal Data Protection (DPDP) Act, public hospitals cannot transfer un-redacted identifiable patient scans to third-party cloud servers.
> 2. **Domain Accuracy**: Generic models lack tuning on Indian psychiatric brand names, regional abbreviations (TDS, BD, SOS), and handwritten cursive.
> 3. **Unit Economics**: In public tertiary centres processing thousands of pages daily, per-page cloud API costs make SaaS margins unsustainable. A locally hosted open model (Gemma 4 E4B) has zero incremental inference cost."

### Q4: "How does the patient consent model work?"
**Answer**:  
> "We decouple **Consent for Care** from **Consent for Research/System Improvement**. The mapping between the patient's real identity (UHID/Name) and their pseudonymized scan ID is stored in a separate cryptographic key table in Supabase (`patient_pseudonyms`). If a patient declines or revokes consent, their real identity is severed from the records immediately."
