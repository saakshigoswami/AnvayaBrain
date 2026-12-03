
/** ABHA (Ayushman Bharat Health Account) – 14-digit health ID and address for ABDM linking */
export interface AbhaInfo {
  abhaNumber?: string;   // 14-digit ABHA number
  abhaAddress?: string;  // e.g. user@abdm
  linkedAt?: string;     // ISO date when linked
}

export interface TestRequest {
  id: string;
  scale: 'PHQ-9' | 'GAD-7';
  requestedBy?: string;
  dueDate?: string;
  requestedAt: string;
}

export type ResearchReferralStatus = 'referred' | 'seen' | 'consented' | 'declined' | 'withdrawn' | 'cancelled';

export interface ResearchReferral {
  id: string;
  studyId: string;
  studyTitle: string;
  note?: string;
  status: ResearchReferralStatus;
  referredAt: string;
  seenAt?: string;
  respondedAt?: string;
}

export interface Patient {
  id: string;
  name: string;
  dob: string;
  gender: string;
  contact: string;
  joinedAt: string;
  abha?: AbhaInfo;
  diagnosis?: string;
  medicalHistory?: MedicalIllness[];
  firstDiagnosisDate?: string;
  clinicalJourney?: ClinicalJourneyRecord[];
  psychosocialFactors?: string[];
  familyHistory?: FamilyNode[];
  prescriptions?: ScannedPrescription[];
  /** Every medication line from every encounter, dated by the encounter. Used by the journey view. */
  medicationHistory?: MedicationRecord[];
  /** One entry per recorded visit, oldest first, with the medicines written at that visit. */
  encounters?: EncounterSummary[];
  /** Psychiatric scale scores over time (PHQ-9, GAD-7, YMRS, BPRS, ...). */
  scaleScores?: ScaleScore[];
  biomarkers?: BiomarkerSet;
  // New clinical workflow fields
  clinicalStatus?: 'New' | 'In Progress' | 'Under Treatment';
  assignedDoctor?: string;
  visitType?: 'New Consultation' | 'Follow-up' | 'Emergency';
  chiefComplaint?: string;
  receptionNotes?: string;
  currentEncounter?: ClinicalEncounter;
  // Patient-facing logs
  medicationLogs?: MedicationLog[];
  moodEntries?: MoodEntry[];
  /** Tests the doctor has sent to the patient app and that are not yet completed. */
  testRequests?: TestRequest[];
  /** Research study referrals sent to the patient app (excluding cancelled). */
  researchReferrals?: ResearchReferral[];
}

export interface MedicationLog {
  date: string; // ISO date (YYYY-MM-DD)
  medicationName: string;
  taken: boolean;
}

export interface MoodEntry {
  id: string;
  date: string; // ISO date-time
  emotion: 'Very Happy' | 'Happy' | 'Neutral' | 'Sad' | 'Very Sad';
  energyLevel: number; // 1-10
  notes?: string;
}

export interface ClinicalEncounter {
  primaryDiagnosis: string;
  secondaryDiagnosis?: string;
  isConfirmed: boolean;
  medications: PrescribedMedication[];
  labTestsOrdered: boolean;
  supplementsPrescribed: boolean;
  therapyRecommended: string;
  doctorNotes: string;
}

export interface PrescribedMedication {
  name: string;
  dosage: string;
  frequency: 'OD' | 'BD' | 'TDS' | 'HS' | 'PRN';
  duration: string;
  route: 'Oral' | 'Injection' | 'Other';
  instructions?: string;
}

export interface BiomarkerRecord {
  date: string;
  value: number;
}

export interface BiomarkerSet {
  weight: BiomarkerRecord[];
  systolicBP: BiomarkerRecord[];
  diastolicBP: BiomarkerRecord[];
  sleepHours: BiomarkerRecord[];
  vitaminD: BiomarkerRecord[];
  vitaminB12: BiomarkerRecord[];
  hbA1c?: BiomarkerRecord[];
}

export interface PrescriptionItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
  confidence: 'high' | 'medium' | 'low';
  /** Token-level confidence metrics from fine-tuned Gemma 4 E4B (0..1) */
  meanProb?: number;
  minProb?: number;
  tokenCount?: number;
  drugClass?: 'SSRI' | 'SNRI' | 'Antipsychotic' | 'Anxiolytic' | 'Hypnotic' | 'Mood Stabilizer' | 'Other';
}

export interface ScannedPrescription {
  id: string;
  date: string;
  hospitalName?: string;
  doctorName?: string;
  department?: string;
  diagnosis?: string;
  imageUrl: string;
  rawText: string;
  items: PrescriptionItem[];
  verifiedBy: string;
  verifiedAt: string;
  notes?: string;
  /** Patient identity entered at scan intake (stored in hospital record, never sent to AI) */
  uhid?: string;
  patientName?: string;
  patientGender?: string;
  patientAge?: number;
  consentCare?: boolean;
  consentImprove?: boolean;
  /** Additional clinical context extracted by Gemma */
  reader?: string;
  inferenceSeconds?: number;
  scale?: { name: string; score: string };
  examination?: string[];
  complaints?: string[];
  advice?: string[];
  nextVisit?: string;
}

export interface MedicationRecord {
  date: string; // encounter date
  name: string;
  dosage: string;
  frequency: string;
  durationDays?: number; // undefined = the record does not say (never inferred)
  durationText?: string;
  instructions?: string;
}

export interface EncounterSummary {
  date: string;
  diagnosis: string;
  notes?: string;
  therapy?: string;
  medications: MedicationRecord[];
}

export interface ScaleScore {
  scale: string;
  score: number;
  date: string;
  severity?: string;
  interpretation?: string;
}

export interface ClinicalJourneyRecord {
  date: string;
  endDate?: string; // For medication bars
  facility: string;
  /** Hospital number (UHID) this facility issued to the patient. */
  facilityUhid?: string;
  clinician: string;
  reasonForVisit: string;
  outcome?: string;
  prescribedMedications?: string[];
  medicationChanges?: string[]; // "Dosage increased", "Switched from X to Y"
}

export interface FamilyNode {
  relation: string;
  status: 'Healthy' | 'Diagnosed' | 'Deceased' | 'Unknown';
  condition?: string;
  onsetAge?: number;
  severity?: 'Mild' | 'Moderate' | 'Severe' | 'Chronic';
  notes?: string;
  children?: FamilyNode[];
}

export interface Medication {
  name: string;
  dosage: string;
  isCurrent: boolean;
  frequency?: string;
  startDate?: string;
  endDate?: string;
  drugClass?: string;
}

export interface MedicalIllness {
  id: string;
  name: string;
  startDate: string;
  endDate?: string;
  isMedicated: boolean;
  medications: Medication[];
}

export interface VitalRecord {
  name: 'Vitamin B12' | 'Vitamin D' | 'Vitamin A';
  value: number;
  unit: string;
  status: 'low' | 'optimal' | 'high';
}

export interface Assessment {
  type: 'PHQ-9' | 'GAD-7' | 'YMRS' | 'BPRS' | 'CIWA-Ar';
  score: number;
  responses: Record<number, number>;
  date: string;
  severity?: string;
  aiInterpretation?: string;
}

export interface Session {
  id: string;
  patientId: string;
  date: string;
  clinicianName: string;
  notes: string;
  symptoms: string[];
  status: 'improving' | 'stable' | 'worsening' | 'unknown';
  assessments: Assessment[];
  vitals?: VitalRecord[];
}

export interface AIInsight {
  summary: string;
  trendAnalysis: string;
  clinicalFlags: string[];
  keyChanges: string[];
  /** No longer produced: the model's own confidence was not a measured value. */
  confidence?: number;
}

export interface CollaboratorCase {
  patientName: string;
  diagnosis: string;
  status: 'Critical' | 'Stable' | 'Improving' | 'New Intake';
}

export interface Collaborator {
  id: string;
  name: string;
  role: 'Psychiatrist' | 'Clinical Psychologist' | 'Therapist';
  specialization: string;
  hospital: string;
  cases: CollaboratorCase[];
  contact: string;
}
