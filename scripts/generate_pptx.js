import pptxgen from "pptxgenjs";
import path from "path";
import { fileURLToPath } from "url";

const pptx = new pptxgen();

// Set 16:9 widescreen layout (13.33 x 7.5 inches)
pptx.layout = "LAYOUT_16x9";
pptx.title = "Eklavya Bharat — Longitudinal Clinical Intelligence for Psychiatry";
pptx.author = "Saakshi Goswami & Mukul Israni";
pptx.subject = "Investor Pitch Deck";

// Design Palette
const C = {
  bg: "090C14",        // Deep Obsidian
  cardBg: "0F1523",    // Subtle Dark Card
  cardBorder: "1E293B",// Slate 800 Border
  cardBorderSubtle: "162032",
  textPrimary: "F8FAFC",// White / Slate 50
  textMuted: "94A3B8",  // Slate 400
  textSub: "CBD5E1",    // Slate 300
  emerald: "10B981",    // Clinical Emerald Accent
  emeraldBg: "062C1E",  // Dark Emerald Fill
  emeraldBorder: "059669",
  indigo: "6366F1",     // AI / Intelligence Indigo
  indigoBg: "1E1B4B",   // Dark Indigo Fill
  indigoBorder: "4F46E5",
  rose: "F43F5E",       // Risk / Warning Rose
  roseBg: "38101C",     // Dark Rose Fill
  amber: "F59E0B",      // Warning Amber
};

// Common Slide Header Helper
function addHeader(slide, category, slideNum) {
  slide.background = { color: C.bg };

  // Top Tag / Logo
  slide.addShape(pptx.shapes.RECTANGLE, {
    x: 0.8, y: 0.5, w: 0.45, h: 0.35,
    fill: { color: C.indigo },
    line: { color: C.indigoBorder, width: 1 }
  });
  slide.addText("EB", {
    x: 0.8, y: 0.5, w: 0.45, h: 0.35,
    fontSize: 10, fontFace: "Arial", bold: true, color: "FFFFFF", align: "center", valign: "middle"
  });

  slide.addText("EKLAVYA BHARAT", {
    x: 1.35, y: 0.5, w: 3.5, h: 0.2,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.textPrimary, charSpacing: 2
  });
  slide.addText("Longitudinal Psychiatry Intelligence", {
    x: 1.35, y: 0.7, w: 3.5, h: 0.18,
    fontSize: 8, fontFace: "Arial", color: C.textMuted
  });

  // Category Badge (Center-Right)
  slide.addText(`●  ${category.toUpperCase()}`, {
    x: 7.5, y: 0.5, w: 4.0, h: 0.3,
    fontSize: 8, fontFace: "Arial", bold: true, color: C.emerald, align: "right"
  });

  // Slide Counter
  slide.addText(`${slideNum.toString().padStart(2, "0")} / 13`, {
    x: 11.6, y: 0.5, w: 0.9, h: 0.3,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.textMuted, align: "right"
  });

  // Subtle Header Divider
  slide.addShape(pptx.shapes.LINE, {
    x: 0.8, y: 0.95, w: 11.7, h: 0,
    line: { color: C.cardBorderSubtle, width: 1 }
  });
}

// SLIDE 1: Title & Hook
{
  const s = pptx.addSlide();
  addHeader(s, "Vision & Hook", 1);

  // Compliance Pill
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 1.3, w: 5.6, h: 0.36, r: 0.18,
    fill: { color: C.indigoBg },
    line: { color: C.indigoBorder, width: 1 }
  });
  s.addText("Built to Ayushman Bharat (ABDM) Standards  ·  Privacy-First Edge AI", {
    x: 0.9, y: 1.3, w: 5.4, h: 0.36,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo, align: "center", valign: "middle"
  });

  // Main Title
  s.addText([
    { text: "Longitudinal Clinical\n", options: { color: C.textPrimary } },
    { text: "Intelligence for Psychiatry", options: { color: C.emerald } }
  ], {
    x: 0.8, y: 1.85, w: 11.7, h: 1.9,
    fontSize: 42, fontFace: "Arial", bold: true, lineSpacingMultiple: 1.05
  });

  s.addText("Reconstructing multi-year psychiatric treatment journeys from handwritten prescriptions in under 60 seconds — powered by on-device de-identification and fine-tuned edge AI.", {
    x: 0.8, y: 3.85, w: 10.5, h: 0.8,
    fontSize: 14, fontFace: "Arial", color: C.textMuted, lineSpacingMultiple: 1.2
  });

  // 3 Bottom Feature Cards
  const cards = [
    { title: "Target Pilot", val: "NIMHANS, Bengaluru", sub: "National Institute of Mental Health" },
    { title: "Local Edge Model", val: "Fine-Tuned Gemma 4 E4B", sub: "0 bytes leave the hospital network" },
    { title: "Founding Team", val: "Saakshi Goswami & Mukul Israni", sub: "NIMHANS Neuroscience × AI Product" }
  ];

  cards.forEach((c, idx) => {
    const x = 0.8 + idx * 4.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 5.1, w: 3.7, h: 1.5, r: 0.15,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addText(c.title.toUpperCase(), {
      x: x + 0.3, y: 5.3, w: 3.1, h: 0.25,
      fontSize: 8, fontFace: "Arial", bold: true, color: C.emerald
    });
    s.addText(c.val, {
      x: x + 0.3, y: 5.6, w: 3.1, h: 0.45,
      fontSize: 13, fontFace: "Arial", bold: true, color: C.textPrimary
    });
    s.addText(c.sub, {
      x: x + 0.3, y: 6.05, w: 3.1, h: 0.35,
      fontSize: 9, fontFace: "Arial", color: C.textMuted
    });
  });

  s.notes = "Good afternoon. I am Saakshi Goswami, MSc Scholar in Neuroscience at NIMHANS, and along with Mukul Israni, we are building Eklavya Bharat. In psychiatry, there are no blood tests or CT scans. The patient's longitudinal history is the sole diagnostic instrument. Yet across India, millions of psychiatric patients carry fragmented paper prescriptions across different hospitals, where doctors start blind. We built Eklavya Bharat: on-device de-identification paired with our fine-tuned local Gemma model to turn fragmented paper slips into one continuous longitudinal story, without patient data ever leaving hospital premises.";
}

// SLIDE 2: The Clinical Axiom
{
  const s = pptx.addSlide();
  addHeader(s, "The Clinical Axiom", 2);

  s.addText("01 · THE CLINICAL AXIOM", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.emerald, charSpacing: 2
  });

  s.addText([
    { text: "\"In psychiatry, the patient's ", options: { color: C.textPrimary } },
    { text: "longitudinal story", options: { color: C.emerald, underline: true } },
    { text: "\nis the sole diagnostic instrument.\"", options: { color: C.textPrimary } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 1.4,
    fontSize: 30, fontFace: "Arial", bold: true, lineSpacingMultiple: 1.1
  });

  // 2 Side by Side Comparison Cards
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 3.2, w: 5.7, h: 2.7, r: 0.15,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("STANDARD MEDICINE", {
    x: 1.1, y: 3.4, w: 5.1, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.textMuted
  });
  s.addText("Biomarkers & Objective Lab Testing", {
    x: 1.1, y: 3.75, w: 5.1, h: 0.35,
    fontSize: 14, fontFace: "Arial", bold: true, color: C.textPrimary
  });
  s.addText("Cardiology relies on ECGs and troponin blood panels. Oncology relies on biopsies and PET scans. The diagnostic burden is carried by machines and single-point laboratory measurements.", {
    x: 1.1, y: 4.2, w: 5.1, h: 1.4,
    fontSize: 11, fontFace: "Arial", color: C.textMuted, lineSpacingMultiple: 1.2
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 6.8, y: 3.2, w: 5.7, h: 2.7, r: 0.15,
    fill: { color: C.emeraldBg },
    line: { color: C.emeraldBorder, width: 1 }
  });
  s.addText("PSYCHIATRY & NEUROLOGY", {
    x: 7.1, y: 3.4, w: 5.1, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.emerald
  });
  s.addText("The Temporal Narrative Dictates Care", {
    x: 7.1, y: 3.75, w: 5.1, h: 0.35,
    fontSize: 14, fontFace: "Arial", bold: true, color: C.emerald
  });
  s.addText("Every clinical decision depends on prior medication trials: dose titrations, covered days, switches to hypomania, and adverse drug reactions (akathisia, metabolic syndrome). Destroy the timeline, destroy clinical judgment.", {
    x: 7.1, y: 4.2, w: 5.1, h: 1.4,
    fontSize: 11, fontFace: "Arial", color: C.textSub, lineSpacingMultiple: 1.2
  });

  // Bottom Callout
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.1, w: 11.7, h: 0.6, r: 0.1,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("The Current Friction: Reconstructing this story by hand takes 20–30 minutes of specialist time at every visit.", {
    x: 1.1, y: 6.1, w: 11.1, h: 0.6,
    fontSize: 10, fontFace: "Arial", color: C.textSub, bold: true, valign: "middle"
  });

  s.notes = "Psychiatry does not work like cardiology or oncology. If a patient arrives with chest pain, an ECG gives an objective answer. In psychiatry, there is no blood test. The only diagnostic instrument is the patient's longitudinal story. If that history is lost, the psychiatrist is flying completely blind.";
}

// SLIDE 3: The Indian Reality
{
  const s = pptx.addSlide();
  addHeader(s, "Market Macro", 3);

  s.addText("02 · THE INDIAN REALITY", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo, charSpacing: 2
  });

  s.addText([
    { text: "Extreme Scarcity Meets ", options: { color: C.textPrimary } },
    { text: "Crushing Volume", options: { color: C.indigo } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const stats = [
    { num: "~9,000", label: "PSYCHIATRISTS IN INDIA", sub: "0.75 per 100k (WHO benchmark: 3.0+ for 1.46B population)" },
    { num: "83%", label: "TREATMENT GAP", sub: "Over 150 million Indians requiring psychiatric care receive none" },
    { num: "100+", label: "OPD PATIENTS / DAY", sub: "Caseload per doctor at major government psychiatric centres" },
    { num: "< 5 min", label: "ACTUAL TALK TIME", sub: "Doctor time left after 20 minutes spent reading paper slips" }
  ];

  stats.forEach((st, idx) => {
    const x = 0.8 + idx * 3.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.7, w: 2.75, h: 2.9, r: 0.15,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addText(st.num, {
      x: x + 0.25, y: 3.0, w: 2.25, h: 0.7,
      fontSize: 28, fontFace: "Arial", bold: true, color: idx === 1 ? C.rose : (idx === 2 ? C.amber : C.textPrimary)
    });
    s.addText(st.label, {
      x: x + 0.25, y: 3.8, w: 2.25, h: 0.35,
      fontSize: 8, fontFace: "Arial", bold: true, color: C.textMuted
    });
    s.addText(st.sub, {
      x: x + 0.25, y: 4.25, w: 2.25, h: 1.1,
      fontSize: 10, fontFace: "Arial", color: C.textSub, lineSpacingMultiple: 1.15
    });
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 5.9, w: 11.7, h: 0.8, r: 0.1,
    fill: { color: C.indigoBg },
    line: { color: C.indigoBorder, width: 1 }
  });
  s.addText("\"Government healthcare in India is free. The wait, the brief consultation, and lost medical history are the price.\"", {
    x: 1.1, y: 5.9, w: 11.1, h: 0.8,
    fontSize: 11, fontFace: "Arial", italic: true, color: C.indigo, valign: "middle"
  });

  s.notes = "Now look at India's scale. 1.46 billion people, and fewer than 9,000 psychiatrists. That is 0.75 psychiatrists per 100,000 people. At premier public centres like NIMHANS, a single psychiatrist sees over 100 OPD patients in a single morning. If each patient's past history takes 20 minutes to read from battered paper slips, it is mathematically impossible to provide adequate care.";
}

// SLIDE 4: The Fragmentation Catastrophe
{
  const s = pptx.addSlide();
  addHeader(s, "Clinical Risk", 4);

  s.addText("03 · THE HUMAN COST", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.rose, charSpacing: 2
  });

  s.addText([
    { text: "Paper Fragmentation Drives ", options: { color: C.textPrimary } },
    { text: "Severe Misdiagnosis", options: { color: C.rose } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const cards = [
    { title: "UHID Silos Across Hospitals", desc: "A patient treated in Kanpur moves to Lucknow and then NIMHANS. Each hospital issues a brand new UHID. Zero digital interoperability exists between them." },
    { title: "The 69% Bipolar Trap", desc: "Without prior history, Bipolar depression looks identical to Unipolar depression. Prescribing un-opposed SSRIs triggers acute manic switching and rapid cycling." },
    { title: "Lost Medication Trials", desc: "Clinicians repeatedly re-prescribe previously failed medications or miss criteria for Treatment-Resistant Schizophrenia (TRS), delaying life-saving Clozapine by 5+ years." }
  ];

  cards.forEach((c, idx) => {
    const x = 0.8 + idx * 4.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.6, w: 3.7, h: 3.1, r: 0.15,
      fill: { color: idx === 1 ? C.roseBg : C.cardBg },
      line: { color: idx === 1 ? C.rose : C.cardBorder, width: 1 }
    });
    s.addText(`FAILURE POINT ${idx + 1}`, {
      x: x + 0.3, y: 2.85, w: 3.1, h: 0.25,
      fontSize: 8, fontFace: "Arial", bold: true, color: idx === 1 ? C.rose : C.textMuted
    });
    s.addText(c.title, {
      x: x + 0.3, y: 3.2, w: 3.1, h: 0.5,
      fontSize: 13, fontFace: "Arial", bold: true, color: idx === 1 ? C.rose : C.textPrimary
    });
    s.addText(c.desc, {
      x: x + 0.3, y: 3.8, w: 3.1, h: 1.6,
      fontSize: 10, fontFace: "Arial", color: C.textSub, lineSpacingMultiple: 1.2
    });
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.roseBg },
    line: { color: C.rose, width: 1 }
  });
  s.addText("69% of patients with bipolar disorder in India report an initial misdiagnosis due to fragmented records. (Lancet Psychiatry / Indian J Psychiatry)", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 10, fontFace: "Arial", bold: true, color: C.rose, valign: "middle"
  });

  s.notes = "Because patients seek care over 5 to 10 years across multiple clinics, district hospitals, and tertiary centres, they receive a different hospital number, or UHID, at every door. They carry plastic bags filled with faded, handwritten prescriptions. The result is catastrophic: 69% of patients with bipolar disorder report an initial misdiagnosis.";
}

// SLIDE 5: The Solution — Medicogram
{
  const s = pptx.addSlide();
  addHeader(s, "The Solution", 5);

  s.addText("04 · THE SOLUTION", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.emerald, charSpacing: 2
  });

  s.addText([
    { text: "Medicogram: ", options: { color: C.textPrimary } },
    { text: "The 60-Second Longitudinal Engine", options: { color: C.emerald } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const steps = [
    { num: "01", title: "Intake Photo", desc: "Staff photograph old prescriptions at OPD registration desk using mobile camera." },
    { num: "02", title: "Device Blackout", desc: "On-device YOLO detector redacts Name, UHID, and Phone before any network transfer." },
    { num: "03", title: "Local Gemma OCR", desc: "Fine-tuned Gemma 4 E4B model extracts medications and dosages on local clinic PC." },
    { num: "04", title: "Unified Story", desc: "Longitudinal timeline mapped across facilities by drug class, trial lengths, and scores." }
  ];

  steps.forEach((st, idx) => {
    const x = 0.8 + idx * 3.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.6, w: 2.75, h: 3.1, r: 0.15,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addShape(pptx.shapes.RECTANGLE, {
      x: x + 0.3, y: 2.9, w: 0.45, h: 0.35,
      fill: { color: idx % 2 === 0 ? C.indigoBg : C.emeraldBg },
      line: { color: idx % 2 === 0 ? C.indigoBorder : C.emeraldBorder, width: 1 }
    });
    s.addText(st.num, {
      x: x + 0.3, y: 2.9, w: 0.45, h: 0.35,
      fontSize: 9, fontFace: "Arial", bold: true, color: idx % 2 === 0 ? C.indigo : C.emerald, align: "center", valign: "middle"
    });
    s.addText(st.title, {
      x: x + 0.3, y: 3.4, w: 2.2, h: 0.35,
      fontSize: 12, fontFace: "Arial", bold: true, color: C.textPrimary
    });
    s.addText(st.desc, {
      x: x + 0.3, y: 3.85, w: 2.2, h: 1.6,
      fontSize: 10, fontFace: "Arial", color: C.textMuted, lineSpacingMultiple: 1.2
    });
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.emeraldBg },
    line: { color: C.emeraldBorder, width: 1 }
  });
  s.addText("\"AI Proposes, Clinician Confirms\" — Zero invented medical logic. Unreadable text is marked \"Unclear\". 20 Mins &rarr; 60 Secs.", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 10, fontFace: "Arial", bold: true, color: C.emerald, valign: "middle"
  });

  s.notes = "Medicogram bridges physical paper and digital intelligence. At OPD intake, staff photograph past prescriptions. Before anything leaves the phone, our on-device detector blacks out names and hospital numbers. Our fine-tuned local Gemma model reads the blacked-out page on clinic hardware. The system plots a complete longitudinal timeline: which medications were taken, for how many days, dosage changes, and rating scores — understandable by a psychiatrist in under 60 seconds.";
}

// SLIDE 6: Privacy Architecture
{
  const s = pptx.addSlide();
  addHeader(s, "Privacy Architecture", 6);

  s.addText("05 · PRIVACY BY DESIGN", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo, charSpacing: 2
  });

  s.addText([
    { text: "Zero-Trust Architecture: ", options: { color: C.textPrimary } },
    { text: "AI Never Sees Identity", options: { color: C.indigo } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const tiers = [
    { tag: "DEVICE TIER", name: "On-Device Blackout", text: "Patient details typed by staff. Phone camera captures slip. YOLO redacts PII directly on phone." },
    { tag: "CLINIC PC", name: "Local Gemma Engine", text: "Gemma 4 E4B runs on-premise. Reads blacked-out page only. 0 bytes leave the hospital." },
    { tag: "CONSENT VAULT", name: "Cryptographic Key", text: "Map from Pseudo-ID to Patient exists solely in database, locked behind active consent." },
    { tag: "CLOUD TIER", name: "De-Identified Gemini", text: "Synthesises longitudinal summary using age bands and relative days. No PII transmitted." }
  ];

  tiers.forEach((t, idx) => {
    const x = 0.8 + idx * 3.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.6, w: 2.75, h: 3.1, r: 0.15,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addText(t.tag, {
      x: x + 0.3, y: 2.9, w: 2.2, h: 0.25,
      fontSize: 8, fontFace: "Arial", bold: true, color: C.emerald
    });
    s.addText(t.name, {
      x: x + 0.3, y: 3.25, w: 2.2, h: 0.45,
      fontSize: 12, fontFace: "Arial", bold: true, color: C.textPrimary
    });
    s.addText(t.text, {
      x: x + 0.3, y: 3.75, w: 2.2, h: 1.7,
      fontSize: 10, fontFace: "Arial", color: C.textMuted, lineSpacingMultiple: 1.2
    });
  });

  const badges = ["✔ DPDP Act (India) Compliant", "✔ Dual Care / Research Consent", "✔ Revocation Instantly Locks Key"];
  badges.forEach((b, idx) => {
    const x = 0.8 + idx * 4.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 6.0, w: 3.7, h: 0.65, r: 0.1,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addText(b, {
      x: x + 0.2, y: 6.0, w: 3.3, h: 0.65,
      fontSize: 9, fontFace: "Arial", bold: true, color: C.textSub, align: "center", valign: "middle"
    });
  });

  s.notes = "Investors always ask: how do you navigate hospital data privacy and India's DPDP Act? The AI never sees who the patient is. At intake, the phone blacks out all PII. The blacked-out scan is handed to our Gemma model running locally on the hospital computer. Only our software holds a cryptographic pseudo-ID mapping, locked behind active patient consent.";
}

// SLIDE 7: Proprietary Model — Gemma 4 E4B
{
  const s = pptx.addSlide();
  addHeader(s, "Technology Moat", 7);

  s.addText("06 · PROPRIETARY MODEL", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo, charSpacing: 2
  });

  s.addText([
    { text: "Fine-Tuned Gemma 4 E4B: ", options: { color: C.textPrimary } },
    { text: "Psychiatric OCR", options: { color: C.indigo } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const specs = [
    { title: "TRAINING DATASET", stat: "1,777 Pages", desc: "Multi-hospital synthetic prescriptions across 8 handwriting styles, augmented with blur, tilt, and JPEG compression." },
    { title: "DEPLOYMENT FOOTPRINT", stat: "~140 MB LoRA", desc: "Gemma 4 E4B base + PEFT LoRA adapter (34.9M params). Runs inference on commodity clinic hardware in 3.2s." },
    { title: "SAFETY SCORING", stat: "High ≥ 97%", desc: "Token-level probability confidence. Tokens under 50% probability automatically flag \"Unclear: verify page\"." }
  ];

  specs.forEach((sp, idx) => {
    const x = 0.8 + idx * 4.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.6, w: 3.7, h: 3.1, r: 0.15,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addText(sp.title, {
      x: x + 0.3, y: 2.85, w: 3.1, h: 0.25,
      fontSize: 8, fontFace: "Arial", bold: true, color: C.textMuted
    });
    s.addText(sp.stat, {
      x: x + 0.3, y: 3.2, w: 3.1, h: 0.55,
      fontSize: 24, fontFace: "Arial", bold: true, color: idx === 1 ? C.indigo : (idx === 2 ? C.emerald : C.textPrimary)
    });
    s.addText(sp.desc, {
      x: x + 0.3, y: 3.85, w: 3.1, h: 1.6,
      fontSize: 10, fontFace: "Arial", color: C.textSub, lineSpacingMultiple: 1.2
    });
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("Honest AI Principle: Every model misreads roughly 1 in 5 handwritten drug names on extreme cursive. Our confidence gating and compulsory human review guarantee clinical safety. (Apache 2.0 Open Weights)", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 9.5, fontFace: "Arial", color: C.textSub, valign: "middle"
  });

  s.notes = "Why not just call a cloud vision API? Cloud OCR struggles with Indian psychiatric handwriting, local brand names, and abbreviations like TDS or SOS. More importantly, public hospitals cannot pay per-page cloud bills or leak patient images. We fine-tuned Google's open Gemma 4 E4B model. Benchmarked against MedGemma and Gemma 3, Gemma 4 demonstrated superior photo-damage resilience, runs locally on a MacBook or clinic PC, and operates under an Apache 2.0 license.";
}

// SLIDE 8: Dual Product Experience
{
  const s = pptx.addSlide();
  addHeader(s, "Product Experience", 8);

  s.addText("07 · PRODUCT EXPERIENCE", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.emerald, charSpacing: 2
  });

  s.addText([
    { text: "Two Interfaces, ", options: { color: C.textPrimary } },
    { text: "Unified Medical Record", options: { color: C.emerald } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  // Doctor EMR Card
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 2.6, w: 5.7, h: 3.1, r: 0.15,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("DOCTOR EMR PORTAL", {
    x: 1.1, y: 2.85, w: 5.1, h: 0.25,
    fontSize: 8, fontFace: "Arial", bold: true, color: C.indigo
  });
  s.addText("Longitudinal Storyboard", {
    x: 1.1, y: 3.15, w: 5.1, h: 0.35,
    fontSize: 14, fontFace: "Arial", bold: true, color: C.textPrimary
  });
  s.addText([
    { text: "• Board-Game Timeline: ", options: { bold: true, color: C.textPrimary } },
    { text: "Visual progression across facilities with distinct hospital UHIDs.\n\n", options: { color: C.textMuted } },
    { text: "• Treatment Resistance Tracker: ", options: { bold: true, color: C.textPrimary } },
    { text: "Objective evaluation against consensus TRRIP criteria.\n\n", options: { color: C.textMuted } },
    { text: "• Side-by-Side Review: ", options: { bold: true, color: C.textPrimary } },
    { text: "Original handwritten crop displayed next to extracted text for instant verification.", options: { color: C.textMuted } }
  ], {
    x: 1.1, y: 3.6, w: 5.1, h: 1.9,
    fontSize: 9.5, fontFace: "Arial", lineSpacingMultiple: 1.15
  });

  // Patient App Card
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 6.8, y: 2.6, w: 5.7, h: 3.1, r: 0.15,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("PATIENT APP (PHR)", {
    x: 7.1, y: 2.85, w: 5.1, h: 0.25,
    fontSize: 8, fontFace: "Arial", bold: true, color: C.emerald
  });
  s.addText("Multilingual Care Companion", {
    x: 7.1, y: 3.15, w: 5.1, h: 0.35,
    fontSize: 14, fontFace: "Arial", bold: true, color: C.emerald
  });
  s.addText([
    { text: "• Time-of-Day Medicine Cards: ", options: { bold: true, color: C.textPrimary } },
    { text: "Clear morning / afternoon / night pill schedule with explicit food advice.\n\n", options: { color: C.textMuted } },
    { text: "• 10 Indic Languages: ", options: { bold: true, color: C.textPrimary } },
    { text: "Supports Hindi, Tamil, Kannada, Bengali, Telugu, and 5 others.\n\n", options: { color: C.textMuted } },
    { text: "• Emergency Directory: ", options: { bold: true, color: C.textPrimary } },
    { text: "One-tap integration with Tele-MANAS (14416), ambulance, and local clinics.", options: { color: C.textMuted } }
  ], {
    x: 7.1, y: 3.6, w: 5.1, h: 1.9,
    fontSize: 9.5, fontFace: "Arial", lineSpacingMultiple: 1.15
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("Already built and deployed live on Vercel with 10 screened multi-visit patient test cohorts.", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 10, fontFace: "Arial", color: C.textSub, bold: true, valign: "middle"
  });

  s.notes = "We built for both sides of the desk. For the psychiatrist: a visual board-game timeline showing all facilities visited, exact trial lengths for each drug, psychiatric scale scores like PHQ-9 and BPRS over time, and automatic checking of TRRIP treatment-resistance criteria. For the patient: a clean mobile companion in 10 Indic languages with simple morning, afternoon, and night pill cards, explicit food advice, and direct routing to emergency hotlines like Tele-MANAS 14416.";
}

// SLIDE 9: The Defensible Moat
{
  const s = pptx.addSlide();
  addHeader(s, "Defensibility", 9);

  s.addText("08 · THE DEFENSIBLE MOAT", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo, charSpacing: 2
  });

  s.addText([
    { text: "Why General Models & EHRs ", options: { color: C.textPrimary } },
    { text: "Cannot Win", options: { color: C.indigo } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const moats = [
    { title: "Zero-Cloud Residency", desc: "Hospitals legally cannot send un-redacted scans to US cloud APIs under DPDP Act. Edge Gemma unlocks deals competitors cannot touch." },
    { title: "Domain Pharmacopeia", desc: "Generic OCR hallucinates brand names and frequencies (TDS, HS, SOS). Our model is fine-tuned on psychiatric formulations and tapering." },
    { title: "OPD Queue Integration", desc: "Psychiatrists refuse to type into EHRs during high-volume OPDs. We digitise passively at intake without altering doctor habits." },
    { title: "Federated Learning", desc: "Architecture built for federated weight updates across hospitals, compounding model accuracy without centralizing patient scans." }
  ];

  moats.forEach((m, idx) => {
    const x = 0.8 + idx * 3.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.6, w: 2.75, h: 3.1, r: 0.15,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addText(`MOAT 0${idx + 1}`, {
      x: x + 0.3, y: 2.85, w: 2.2, h: 0.25,
      fontSize: 8, fontFace: "Arial", bold: true, color: C.indigo
    });
    s.addText(m.title, {
      x: x + 0.3, y: 3.15, w: 2.2, h: 0.45,
      fontSize: 12, fontFace: "Arial", bold: true, color: C.textPrimary
    });
    s.addText(m.desc, {
      x: x + 0.3, y: 3.7, w: 2.2, h: 1.8,
      fontSize: 10, fontFace: "Arial", color: C.textMuted, lineSpacingMultiple: 1.2
    });
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.emeraldBg },
    line: { color: C.emeraldBorder, width: 1 }
  });
  s.addText("\"Our moat is the clinical trust layer: making messy paper reliable enough for real psychiatrists to prescribe by.\"", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 10, fontFace: "Arial", bold: true, color: C.emerald, valign: "middle"
  });

  s.notes = "The moat is not an OCR model; it is the clinical trust layer. First, on-prem edge deployment solves the legal barrier of the DPDP Act that blocks cloud giants. Second, our model is tuned specifically on psychiatric pharmacopeia, not general handwriting. Third, passive intake at OPD registration requires zero typing from doctors. We fit the existing chaos instead of trying to change it.";
}

// SLIDE 10: Business Model & GTM
{
  const s = pptx.addSlide();
  addHeader(s, "Business Model", 10);

  s.addText("09 · GO-TO-MARKET", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.emerald, charSpacing: 2
  });

  s.addText([
    { text: "Institutional B2B SaaS: ", options: { color: C.textPrimary } },
    { text: "Public & Private Networks", options: { color: C.emerald } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const stages = [
    { stage: "STAGE 1 · VALIDATION", title: "Premier Research Hubs", desc: "Clinical validation pilot at NIMHANS. Proving 20-min consultation time reduction and zero PII leakage.", model: "Model: Clinical Pilot Trial" },
    { stage: "STAGE 2 · EXPANSION", title: "State Mental Hospitals", desc: "Departmental workflow adoption across 47 state mental health institutes and government medical colleges.", model: "Model: Annual Institutional License" },
    { stage: "STAGE 3 · SCALE", title: "Private Chains & Clinics", desc: "Private hospital psychiatric wings (Apollo, Fortis, Manipal) and high-volume private psychiatric clinics.", model: "Model: ₹2,500 – ₹4,000 / doctor / mo" }
  ];

  stages.forEach((st, idx) => {
    const x = 0.8 + idx * 4.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.6, w: 3.7, h: 3.1, r: 0.15,
      fill: { color: C.cardBg },
      line: { color: C.cardBorder, width: 1 }
    });
    s.addText(st.stage, {
      x: x + 0.3, y: 2.85, w: 3.1, h: 0.25,
      fontSize: 8, fontFace: "Arial", bold: true, color: C.emerald
    });
    s.addText(st.title, {
      x: x + 0.3, y: 3.15, w: 3.1, h: 0.45,
      fontSize: 13, fontFace: "Arial", bold: true, color: C.textPrimary
    });
    s.addText(st.desc, {
      x: x + 0.3, y: 3.7, w: 3.1, h: 1.2,
      fontSize: 10, fontFace: "Arial", color: C.textMuted, lineSpacingMultiple: 1.2
    });
    s.addText(st.model, {
      x: x + 0.3, y: 5.15, w: 3.1, h: 0.35,
      fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo
    });
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("Market Tailwinds: India's DPDP Act mandates strict local data residency. Institutional procurement is rapidly digitising under Ayushman Bharat initiatives.", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 9.5, fontFace: "Arial", color: C.textSub, valign: "middle"
  });

  s.notes = "Our go-to-market follows a proven institutional SaaS playbook. We start with clinical validation pilots in premier public psychiatric institutes like NIMHANS. We then expand departmental adoption to state mental health institutes and private hospital chains. Our pricing is an annual departmental license for public tertiary centres, or an institutional per-clinician SaaS subscription at ₹2,500 to ₹4,000 per month.";
}

// SLIDE 11: Traction & Milestones
{
  const s = pptx.addSlide();
  addHeader(s, "Milestones", 11);

  s.addText("10 · EXECUTION VELOCITY", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo, charSpacing: 2
  });

  s.addText([
    { text: "30-Day Progress: ", options: { color: C.textPrimary } },
    { text: "From Code to Clinic Prototype", options: { color: C.indigo } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  const miles = [
    { tag: "DONE · OCT-NOV", title: "Core Platform", text: "Vite 6 + React 19 app, Supabase relational schema, board-game timeline, 10-language companion." },
    { tag: "DONE · NOV 20", title: "Gemma 4 Fine-Tune", text: "Trained on 1,777 prescriptions across 8 handwriting styles on dual A100 GPUs with confidence bands." },
    { tag: "Q1 2027", title: "NIMHANS Pilot", text: "On-device booth deployment for OPD intake. Measuring transcription accuracy vs clinician manual review." },
    { tag: "Q2-Q3 2027", title: "ABDM & Federated", text: "ABDM Sandbox HIP integration, multi-hospital federated weight coordination on Google Cloud." }
  ];

  miles.forEach((m, idx) => {
    const x = 0.8 + idx * 3.0;
    s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y: 2.6, w: 2.75, h: 3.1, r: 0.15,
      fill: { color: idx < 2 ? C.emeraldBg : C.cardBg },
      line: { color: idx < 2 ? C.emeraldBorder : C.cardBorder, width: 1 }
    });
    s.addText(m.tag, {
      x: x + 0.3, y: 2.85, w: 2.2, h: 0.25,
      fontSize: 8, fontFace: "Arial", bold: true, color: idx < 2 ? C.emerald : C.textMuted
    });
    s.addText(m.title, {
      x: x + 0.3, y: 3.15, w: 2.2, h: 0.45,
      fontSize: 12, fontFace: "Arial", bold: true, color: idx < 2 ? C.emerald : C.textPrimary
    });
    s.addText(m.text, {
      x: x + 0.3, y: 3.7, w: 2.2, h: 1.8,
      fontSize: 10, fontFace: "Arial", color: C.textSub, lineSpacingMultiple: 1.2
    });
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("✔ 100% Synthetic Demo Cohort: Zero real patient data touched before formal institutional ethics committee clearance.", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 9.5, fontFace: "Arial", bold: true, color: C.emerald, valign: "middle"
  });

  s.notes = "In just 30 days, we progressed from code to a working prototype: our platform is deployed on Vercel, our Gemma 4 model is trained on dual A100s, and our consent-lock schema is applied. All 10 demo patient cohorts were screened for medical accuracy. Following the Buildathon, we are formalising our ethics clearance and clinical pilot at NIMHANS.";
}

// SLIDE 12: Founding Team
{
  const s = pptx.addSlide();
  addHeader(s, "Founding Team", 12);

  s.addText("11 · FOUNDING TEAM", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo, charSpacing: 2
  });

  s.addText([
    { text: "Clinical Authority Meets ", options: { color: C.textPrimary } },
    { text: "0-to-1 Product Velocity", options: { color: C.indigo } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 0.8,
    fontSize: 32, fontFace: "Arial", bold: true
  });

  // Saakshi
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 2.6, w: 5.7, h: 3.1, r: 0.15,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addShape(pptx.shapes.OVAL, {
    x: 1.1, y: 2.9, w: 0.65, h: 0.65,
    fill: { color: C.indigoBg },
    line: { color: C.indigoBorder, width: 1 }
  });
  s.addText("SG", {
    x: 1.1, y: 2.9, w: 0.65, h: 0.65,
    fontSize: 12, fontFace: "Arial", bold: true, color: C.indigo, align: "center", valign: "middle"
  });
  s.addText("Saakshi Goswami", {
    x: 1.9, y: 2.9, w: 4.3, h: 0.35,
    fontSize: 14, fontFace: "Arial", bold: true, color: C.textPrimary
  });
  s.addText("Founder · Clinical Architecture & Research", {
    x: 1.9, y: 3.25, w: 4.3, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.indigo
  });
  s.addText("MSc Scholar in Neuroscience at NIMHANS. M.A. in Clinical Psychology, B.Tech in Electronics & Communication.\n\nGrounds the platform in actual psychiatric diagnostic rigor and clinician trust. Direct access to NIMHANS clinical research workflows & psychiatric protocols.", {
    x: 1.1, y: 3.8, w: 5.1, h: 1.7,
    fontSize: 10, fontFace: "Arial", color: C.textSub, lineSpacingMultiple: 1.2
  });

  // Mukul
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 6.8, y: 2.6, w: 5.7, h: 3.1, r: 0.15,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addShape(pptx.shapes.OVAL, {
    x: 7.1, y: 2.9, w: 0.65, h: 0.65,
    fill: { color: C.emeraldBg },
    line: { color: C.emeraldBorder, width: 1 }
  });
  s.addText("MI", {
    x: 7.1, y: 2.9, w: 0.65, h: 0.65,
    fontSize: 12, fontFace: "Arial", bold: true, color: C.emerald, align: "center", valign: "middle"
  });
  s.addText("Mukul Israni", {
    x: 7.9, y: 2.9, w: 4.3, h: 0.35,
    fontSize: 14, fontFace: "Arial", bold: true, color: C.textPrimary
  });
  s.addText("Co-Founder · AI Product & Architecture", {
    x: 7.9, y: 3.25, w: 4.3, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.emerald
  });
  s.addText("AI Product Manager at Kentiv. 5+ years shipping consumer & AI products 0-to-1.\n\nPreviously scaled digital wallet onboarding to 2M users in 27 days. Leads edge AI and local inference deployment with high execution velocity in privacy-sensitive systems.", {
    x: 7.1, y: 3.8, w: 5.1, h: 1.7,
    fontSize: 10, fontFace: "Arial", color: C.textSub, lineSpacingMultiple: 1.2
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.0, w: 11.7, h: 0.7, r: 0.1,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("Advisory connections across NIMHANS Department of Psychiatry and top Indian health-tech networks. Based in Bengaluru.", {
    x: 1.1, y: 6.0, w: 11.1, h: 0.7,
    fontSize: 9.5, fontFace: "Arial", color: C.textSub, valign: "middle"
  });

  s.notes = "We are the right team to execute this. I am Saakshi Goswami. I hold an MSc in Neuroscience from NIMHANS, an M.A. in Clinical Psychology, and a B.Tech in Electronics and Communication. I know clinical psychiatry from the inside — the diagnostic interviews, the patient loads, and the exact friction points doctors face. Mukul Israni is an AI product manager who has built and shipped consumer and AI products 0 to 1, scaling user onboarding to 2 million users in 27 days. Clinical depth meets product velocity.";
}

// SLIDE 13: The Vision & The Ask
{
  const s = pptx.addSlide();
  addHeader(s, "The Vision & The Ask", 13);

  s.addText("12 · THE VISION & THE ASK", {
    x: 0.8, y: 1.25, w: 10, h: 0.25,
    fontSize: 9, fontFace: "Arial", bold: true, color: C.emerald, charSpacing: 2
  });

  s.addText([
    { text: "Make Every Patient's 10-Year History\n", options: { color: C.textPrimary } },
    { text: "Understandable in 60 Seconds", options: { color: C.emerald } }
  ], {
    x: 0.8, y: 1.6, w: 11.7, h: 1.5,
    fontSize: 34, fontFace: "Arial", bold: true, lineSpacingMultiple: 1.1
  });

  // 2 Side Cards
  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 3.3, w: 5.7, h: 2.6, r: 0.15,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("THE BUILDATHON MILESTONE", {
    x: 1.1, y: 3.5, w: 5.1, h: 0.25,
    fontSize: 8, fontFace: "Arial", bold: true, color: C.textMuted
  });
  s.addText("Working End-to-End System", {
    x: 1.1, y: 3.8, w: 5.1, h: 0.35,
    fontSize: 13, fontFace: "Arial", bold: true, color: C.textPrimary
  });
  s.addText([
    { text: "✔ Local Gemma 4 E4B server inference on clinic PC\n", options: { color: C.textPrimary } },
    { text: "✔ Consent-locked cryptographic pseudo-ID vault in Supabase\n", options: { color: C.textPrimary } },
    { text: "✔ Live multi-hospital longitudinal timeline deployed on Vercel", options: { color: C.textPrimary } }
  ], {
    x: 1.1, y: 4.25, w: 5.1, h: 1.4,
    fontSize: 9.5, fontFace: "Arial", lineSpacingMultiple: 1.2
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 6.8, y: 3.3, w: 5.7, h: 2.6, r: 0.15,
    fill: { color: C.indigoBg },
    line: { color: C.indigoBorder, width: 1 }
  });
  s.addText("WHAT WE NEED TODAY", {
    x: 7.1, y: 3.5, w: 5.1, h: 0.25,
    fontSize: 8, fontFace: "Arial", bold: true, color: C.indigo
  });
  s.addText("Partnership & Seed Support", {
    x: 7.1, y: 3.8, w: 5.1, h: 0.35,
    fontSize: 13, fontFace: "Arial", bold: true, color: C.textPrimary
  });
  s.addText([
    { text: "• Pilot Hardware Grants: ", options: { bold: true, color: C.textPrimary } },
    { text: "Deploying edge inference compute to 3 pilot departments.\n", options: { color: C.textMuted } },
    { text: "• Institutional Mentorship: ", options: { bold: true, color: C.textPrimary } },
    { text: "Connections to state health missions & ABDM sandbox advisors.\n", options: { color: C.textMuted } },
    { text: "• Seed Capital: ", options: { bold: true, color: C.textPrimary } },
    { text: "Accelerating clinical validation studies and full ABDM HIP certification.", options: { color: C.textMuted } }
  ], {
    x: 7.1, y: 4.25, w: 5.1, h: 1.4,
    fontSize: 9.5, fontFace: "Arial", lineSpacingMultiple: 1.15
  });

  s.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
    x: 0.8, y: 6.1, w: 11.7, h: 0.65, r: 0.1,
    fill: { color: C.cardBg },
    line: { color: C.cardBorder, width: 1 }
  });
  s.addText("Eklavya Bharat · Bengaluru, India · Contact: saakshi@eklavyabharat.in · Live Demo Ready", {
    x: 1.1, y: 6.1, w: 11.1, h: 0.65,
    fontSize: 10, fontFace: "Arial", bold: true, color: C.emerald, valign: "middle"
  });

  s.notes = "We leave you with our North Star: to make every patient's 10-year psychiatric history understandable in under 60 seconds. Our fine-tuned Gemma model runs today. Our longitudinal engine is live. What we are seeking is clinical pilot backing to deploy our on-device edge hardware in our first three psychiatric departments, and seed capital to bring privacy-first psychiatric intelligence to millions who desperately need it. Thank you.";
}

// Generate Presentation
const outputPath = path.resolve("./public/Eklavya_Bharat_Pitch_Deck.pptx");
pptx.writeFile({ fileName: outputPath }).then(fileName => {
  console.log(`Successfully generated pitch deck at: ${fileName}`);
}).catch(err => {
  console.error("Error generating presentation:", err);
  process.exit(1);
});
