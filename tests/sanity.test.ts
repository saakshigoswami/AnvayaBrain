import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  parseDosage,
  genericOf,
  buildTrials,
  summariseFacilities,
  findCareGaps,
  trripCriteria,
  isPsychosisDiagnosis,
  ADEQUATE_TRIAL_DAYS,
  CARE_GAP_DAYS
} from "../lib/journey.ts";

import {
  parseSchedule,
  parseFood
} from "../lib/patientSchedule.ts";

import {
  buildVisits,
  buildSummary
} from "../lib/story.ts";

import { MOCK_PATIENTS } from "../constants.ts";
import { nextReferralStatus } from "../api/_lib/researchReferral.ts";
import type { MedicationRecord, ClinicalJourneyRecord, Patient } from "../types.ts";

// Dummy localization function for TRRIP testing
const mockT = (key: string, vars?: Record<string, string | number>) => {
  if (vars) return `${key}:${JSON.stringify(vars)}`;
  return key;
};
const mockTn = (key: string, count: number, vars?: Record<string, string | number>) => {
  return `${key}[${count}]:${vars ? JSON.stringify(vars) : ""}`;
};

// -------------------------------------------------------------
// 1. Medical Logic & Dosage Calculation Sanity
// -------------------------------------------------------------
test("1. Dosage parser handles units and edge cases accurately", () => {
  assert.equal(parseDosage("20mg"), 20);
  assert.equal(parseDosage("0.5 mg"), 0.5);
  assert.equal(parseDosage("1.5g"), 1500, "1.5g should convert to 1500mg");
  assert.equal(parseDosage("500mcg"), 0.5, "500mcg should convert to 0.5mg");
  assert.equal(parseDosage("10ml"), 10);
  assert.equal(parseDosage("unknown text"), 0);
  assert.equal(parseDosage(""), 0);
});

test("2. Generic molecule extraction parses written instructions", () => {
  const rec1: MedicationRecord = {
    date: "2024-01-01",
    name: "Prozac 20mg",
    dosage: "20mg",
    frequency: "OD",
    instructions: "take morning · generic Fluoxetine · 30 days"
  };
  assert.equal(genericOf(rec1), "Fluoxetine");

  const rec2: MedicationRecord = {
    date: "2024-01-01",
    name: "Sertima 50mg",
    dosage: "50mg",
    frequency: "OD"
  };
  assert.equal(genericOf(rec2), undefined);
});

// -------------------------------------------------------------
// 2. Drug Trial Aggregation & Merging Sanity
// -------------------------------------------------------------
test("3. buildTrials merges courses, isolates gaps, and groups under generic molecule", () => {
  const history: MedicationRecord[] = [
    {
      date: "2024-01-01",
      name: "Flucept 20mg",
      dosage: "20mg",
      frequency: "OD",
      durationDays: 30,
      instructions: "generic Fluoxetine"
    },
    // Overlapping course of same molecule and dose (extends trial)
    {
      date: "2024-01-20",
      name: "Fludac 20mg",
      dosage: "20mg",
      frequency: "OD",
      durationDays: 30,
      instructions: "generic Fluoxetine"
    },
    // Distinct course after a gap
    {
      date: "2024-04-01",
      name: "Flucept 40mg",
      dosage: "40mg",
      frequency: "OD",
      durationDays: 30,
      instructions: "generic Fluoxetine"
    }
  ];

  const trials = buildTrials(history);
  assert.equal(trials.length, 1, "Should group under single molecule 'Fluoxetine'");
  const fluox = trials[0];
  assert.equal(fluox.name.toLowerCase(), "fluoxetine");
  assert.equal(fluox.courses.length, 2, "Should have 2 separate courses due to the gap");
  assert.equal(fluox.dosages.length, 2, "Should record 20mg and 40mg");
  assert.ok(fluox.brands.some(b => b.includes("Flucept")), "Should record Flucept brand name");
  assert.ok(fluox.brands.some(b => b.includes("Fludac")), "Should record Fludac brand name");
  assert.ok(fluox.days > 50, "Covered days must be greater than single 30-day course");
});

test("4. buildTrials marks durationKnown false when prescription omits course length", () => {
  const history: MedicationRecord[] = [
    {
      date: "2024-01-01",
      name: "Lithium 300mg",
      dosage: "300mg",
      frequency: "BD"
      // durationDays omitted
    }
  ];

  const trials = buildTrials(history);
  assert.equal(trials.length, 1);
  assert.equal(trials[0].durationKnown, false, "Should never infer or fabricate missing duration");
});

// -------------------------------------------------------------
// 3. Multi-Facility & Care Gap Tracking Sanity
// -------------------------------------------------------------
test("5. summariseFacilities groups visits and tracks hospital-specific UHIDs", () => {
  const journey: ClinicalJourneyRecord[] = [
    {
      date: "2023-01-10",
      facility: "NIMHANS Bengaluru",
      facilityUhid: "NIM-88412",
      clinician: "Dr. Rao",
      reasonForVisit: "Initial intake"
    },
    {
      date: "2023-03-15",
      facility: "NIMHANS Bengaluru",
      facilityUhid: "NIM-88412",
      clinician: "Dr. Rao",
      reasonForVisit: "Follow-up"
    },
    {
      date: "2023-08-01",
      facility: "KGMU Lucknow",
      facilityUhid: "KGMU-0941",
      clinician: "Dr. Sharma",
      reasonForVisit: "Emergency consult"
    }
  ];

  const facilities = summariseFacilities(journey);
  assert.equal(facilities.length, 2, "Should identify exactly 2 distinct hospitals");
  assert.equal(facilities[0].facility, "NIMHANS Bengaluru");
  assert.equal(facilities[0].uhid, "NIM-88412");
  assert.equal(facilities[0].visits.length, 2);
  assert.equal(facilities[1].facility, "KGMU Lucknow");
  assert.equal(facilities[1].uhid, "KGMU-0941");
});

test("6. findCareGaps correctly detects gaps > 75 days", () => {
  const journey: ClinicalJourneyRecord[] = [
    { date: "2024-01-01", facility: "Hospital A", clinician: "Dr. A", reasonForVisit: "v1" },
    { date: "2024-01-20", facility: "Hospital A", clinician: "Dr. A", reasonForVisit: "v2" }, // 19 days -> no gap
    { date: "2024-05-10", facility: "Hospital B", clinician: "Dr. B", reasonForVisit: "v3" }  // 111 days -> CARE GAP!
  ];

  const gaps = findCareGaps(journey);
  assert.equal(gaps.length, 1, "Should find exactly 1 gap");
  assert.ok(gaps[0].days > CARE_GAP_DAYS);
  assert.equal(gaps[0].days, 111);
});

// -------------------------------------------------------------
// 4. TRRIP Treatment-Resistance Criteria Sanity
// -------------------------------------------------------------
test("7. trripCriteria enforces 42-day threshold and never diagnoses", () => {
  // Case A: 2 trials >= 42 days -> Met
  const trialsA = [
    { name: "Olanzapine", brands: [], startMs: 0, endMs: 0, days: 45, courses: [], durationKnown: true, dosages: ["10mg"] },
    { name: "Risperidone", brands: [], startMs: 0, endMs: 0, days: 50, courses: [], durationKnown: true, dosages: ["4mg"] }
  ];
  const critA = trripCriteria(trialsA, mockT);
  assert.equal(critA[0].status, "met", ">=2 adequate trials should meet Criterion 1");
  assert.equal(critA[2].status, "not assessed", "Adherence must be marked 'not assessed' unless stated");
  assert.equal(critA[3].status, "cannot assess", "Functional decline must be marked 'cannot assess'");

  // Case B: 1 trial < 42 days -> Not Met
  const trialsB = [
    { name: "Olanzapine", brands: [], startMs: 0, endMs: 0, days: 20, courses: [], durationKnown: true, dosages: ["10mg"] }
  ];
  const critB = trripCriteria(trialsB, mockT);
  assert.equal(critB[0].status, "not met");

  // Case C: Unclear trial duration -> Unclear
  const trialsC = [
    { name: "Olanzapine", brands: [], startMs: 0, endMs: 0, days: 10, courses: [], durationKnown: false, dosages: ["10mg"] }
  ];
  const critC = trripCriteria(trialsC, mockT);
  assert.equal(critC[0].status, "unclear", "Unspecified duration must yield 'unclear', never guessed");
});

test("8. Psychosis diagnosis regex correctly identifies psychotic disorders", () => {
  assert.equal(isPsychosisDiagnosis({ id: "p", name: "P", dob: "1990", gender: "F", contact: "", joinedAt: "", diagnosis: "Paranoid Schizophrenia" } as Patient), true);
  assert.equal(isPsychosisDiagnosis({ id: "p", name: "P", dob: "1990", gender: "F", contact: "", joinedAt: "", diagnosis: "Schizoaffective Disorder" } as Patient), true);
  assert.equal(isPsychosisDiagnosis({ id: "p", name: "P", dob: "1990", gender: "F", contact: "", joinedAt: "", diagnosis: "Brief Psychotic Disorder" } as Patient), true);
  assert.equal(isPsychosisDiagnosis({ id: "p", name: "P", dob: "1990", gender: "F", contact: "", joinedAt: "", diagnosis: "Major Depressive Disorder" } as Patient), false);
  assert.equal(isPsychosisDiagnosis({ id: "p", name: "P", dob: "1990", gender: "F", contact: "", joinedAt: "", diagnosis: "Generalized Anxiety Disorder" } as Patient), false);
});

// -------------------------------------------------------------
// 5. Patient Schedule & Food Advice Parser Sanity
// -------------------------------------------------------------
test("9. parseSchedule handles slots without guessing unspecified times", () => {
  // Case A: 1-0-1 dash notation
  const sched1 = parseSchedule({
    date: "2024-01-01", name: "Lithium", dosage: "300mg", frequency: "BD", instructions: "as written: 1-0-1"
  });
  assert.equal(sched1.kind, "slots");
  assert.deepEqual(sched1.slots, { morning: 1, night: 1 });

  // Case B: HS
  const sched2 = parseSchedule({
    date: "2024-01-01", name: "Clonazepam", dosage: "0.5mg", frequency: "HS", instructions: "as written: 0.5mg HS"
  });
  assert.equal(sched2.kind, "slots");
  assert.deepEqual(sched2.slots, { night: 1 });

  // Case C: PRN / SOS
  const sched3 = parseSchedule({
    date: "2024-01-01", name: "Lorazepam", dosage: "1mg", frequency: "PRN", instructions: "take SOS during panic"
  });
  assert.equal(sched3.kind, "asNeeded");

  // Case D: BD without dash slots -> twice (does NOT guess morning/night)
  const sched4 = parseSchedule({
    date: "2024-01-01", name: "Sertraline", dosage: "50mg", frequency: "BD", instructions: "twice a day"
  });
  assert.equal(sched4.kind, "twice");
  assert.deepEqual(sched4.slots, {}, "Must never invent slots when not spelled out");
});

test("10. parseFood extracts only explicit food advice and returns null otherwise", () => {
  assert.equal(parseFood({ date: "2024-01-01", name: "Med", dosage: "10mg", frequency: "OD", instructions: "take before food" }), "before");
  assert.equal(parseFood({ date: "2024-01-01", name: "Med", dosage: "10mg", frequency: "OD", instructions: "take after meals" }), "after");
  assert.equal(parseFood({ date: "2024-01-01", name: "Med", dosage: "10mg", frequency: "OD", instructions: "on empty stomach" }), "empty");
  assert.equal(parseFood({ date: "2024-01-01", name: "Med", dosage: "10mg", frequency: "OD", instructions: "with meals" }), "with");
  assert.equal(parseFood({ date: "2024-01-01", name: "Med", dosage: "10mg", frequency: "OD", instructions: "take daily" }), null, "Must never invent food rules");
});

// -------------------------------------------------------------
// 6. Longitudinal Story & Visit Sequencing Sanity
// -------------------------------------------------------------
test("11. buildVisits orders visits and tracks discontinued medications", () => {
  const patient: Patient = {
    id: "test-p1",
    name: "Priya Menon",
    dob: "1990-01-01",
    gender: "Female",
    contact: "+91 99999 00000",
    joinedAt: "2023-01-01",
    diagnosis: "Bipolar I Disorder",
    encounters: [
      {
        date: "2023-01-15",
        diagnosis: "Bipolar I",
        notes: "First consult",
        medications: [
          { date: "2023-01-15", name: "Sodium Valproate", dosage: "500mg", frequency: "BD" },
          { date: "2023-01-15", name: "Olanzapine", dosage: "5mg", frequency: "HS" }
        ]
      },
      {
        date: "2023-03-20",
        diagnosis: "Bipolar I",
        notes: "Follow-up",
        medications: [
          // Valproate continued, Olanzapine stopped, Lithium added
          { date: "2023-03-20", name: "Sodium Valproate", dosage: "500mg", frequency: "BD" },
          { date: "2023-03-20", name: "Lithium", dosage: "300mg", frequency: "BD" }
        ]
      }
    ]
  };

  const visits = buildVisits(patient);
  assert.equal(visits.length, 2);
  assert.equal(visits[0].medicines.length, 2);
  assert.equal(visits[1].medicines.length, 2);

  // Check new vs discontinued medications
  const v2Lithium = visits[1].medicines.find(m => m.molecule.toLowerCase() === "lithium");
  assert.ok(v2Lithium && v2Lithium.isNew, "Lithium must be flagged as new in Visit 2");

  assert.ok(
    visits[1].notRepeated.some(m => m.toLowerCase().includes("olanzapine")),
    "Olanzapine must be listed in notRepeated for Visit 2"
  );
});

// -------------------------------------------------------------
// 7. Mock Patient Schema & Ground Rule Integrity Audit
// -------------------------------------------------------------
test("12. Mock patients in constants.ts have valid schema and no empty profiles", () => {
  assert.ok(MOCK_PATIENTS.length >= 1, "Must maintain valid fallback patient in constants");
  MOCK_PATIENTS.forEach(p => {
    assert.ok(p.id, "Patient ID required");
    assert.ok(p.name, "Patient name required");
    assert.ok(p.dob, "Patient DOB required");
    assert.ok(p.gender, "Patient gender required");
    assert.ok(p.diagnosis, "Patient diagnosis required");
    assert.ok(p.clinicalJourney === undefined || Array.isArray(p.clinicalJourney), "Clinical journey must be array if defined");
  });
});

test("13. Compliance Check: Zero forbidden government claims in code", () => {
  const filesToCheck = [
    "components/LandingPage.tsx",
    "locales/en.ts",
    "docs/pitch-deck.html"
  ];

  for (const relPath of filesToCheck) {
    const fullPath = path.resolve(relPath);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, "utf-8");

    // Prohibited phrases asserting live government integration
    assert.doesNotMatch(
      content,
      /\bABDM integrated\b/i,
      `File ${relPath} must not claim live "ABDM integrated"`
    );
    assert.doesNotMatch(
      content,
      /\bABHA integrated\b/i,
      `File ${relPath} must not claim live "ABHA integrated"`
    );
    assert.doesNotMatch(
      content,
      /\bLive ABDM Sandbox\b/i,
      `File ${relPath} must not claim a live ABDM sandbox`
    );
  }
});

// -------------------------------------------------------------
// 8. Research Referral Status Transitions
// -------------------------------------------------------------
test("14. nextReferralStatus allows only valid transitions and rejects disallowed ones", () => {
  // Allowed transitions
  assert.equal(nextReferralStatus("referred", "seen"), "seen");
  assert.equal(nextReferralStatus("referred", "consent"), "consented");
  assert.equal(nextReferralStatus("seen", "consent"), "consented");
  assert.equal(nextReferralStatus("referred", "decline"), "declined");
  assert.equal(nextReferralStatus("seen", "decline"), "declined");
  assert.equal(nextReferralStatus("consented", "withdraw"), "withdrawn");

  // Disallowed transitions
  assert.equal(nextReferralStatus("seen", "seen"), null);
  assert.equal(nextReferralStatus("referred", "withdraw"), null);
  assert.equal(nextReferralStatus("seen", "withdraw"), null);
  assert.equal(nextReferralStatus("consented", "consent"), null);
  assert.equal(nextReferralStatus("consented", "decline"), null);
  assert.equal(nextReferralStatus("consented", "seen"), null);
  assert.equal(nextReferralStatus("declined", "consent"), null);
  assert.equal(nextReferralStatus("declined", "withdraw"), null);
  assert.equal(nextReferralStatus("withdrawn", "consent"), null);
  assert.equal(nextReferralStatus("cancelled", "seen"), null);
  assert.equal(nextReferralStatus("cancelled", "consent"), null);
});
