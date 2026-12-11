import { GoogleGenAI, Type } from '@google/genai';

// Server-side Gemini calls. The prompts and response schemas are unchanged from the earlier in-browser version.
const MODEL = 'gemini-3-flash-preview';

const client = () => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function scanPrescription(base64Image: string) {
  const prompt = `
      Act as a high-precision Medical Transcription Engine.
      Analyze the attached handwritten prescription image.

      STEP 1: Perform exact OCR to extract all readable text.
      STEP 2: Structure the metadata and medications found into a clinical schema.

      Required Metadata:
      - Prescription Date: The date written on the slip (YYYY-MM-DD format if possible).
      - Hospital/Clinic Name: Include the City name if it is visible on the prescription (e.g., "A.I.M.S. Hospital, New Delhi").
      - Prescribing Doctor Name.
      - Department (e.g., Cardiology, Psychiatry, General Medicine).
      - Diagnosis or Provisional Diagnosis written on the slip.

      Required Medication Details:
      - For each medication, extract: Name, Dosage (e.g., 20mg), Frequency (e.g., OD, BD, qHS), and Duration.
      - Assign a confidence score (high, medium, low) to each extraction based on legibility.
      - If dosage or frequency is unreadable, leave as empty string but flag as 'low' confidence.

      DO NOT invent data. If a field is not found, return an empty string.
    `;

  const response = await client().models.generateContent({
    model: MODEL,
    contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/jpeg', data: base64Image } }] }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          rawText: { type: Type.STRING, description: 'Full raw OCR output' },
          prescriptionDate: { type: Type.STRING },
          hospitalName: { type: Type.STRING },
          doctorName: { type: Type.STRING },
          department: { type: Type.STRING },
          diagnosis: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                dosage: { type: Type.STRING },
                frequency: { type: Type.STRING },
                duration: { type: Type.STRING },
                instructions: { type: Type.STRING },
                confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              },
              required: ['name', 'dosage', 'frequency', 'duration', 'confidence'],
            },
          },
        },
        required: ['rawText', 'prescriptionDate', 'hospitalName', 'doctorName', 'department', 'diagnosis', 'items'],
      },
    },
  });
  return JSON.parse(response.text || '{}');
}

export async function analyzePatientHistory(record: any, language: string) {
  // The record is de-identified in the browser (lib/deidentify.ts). Trim it defensively before it goes to the model.
  const safe = {
    pseudoId: String(record?.pseudoId ?? 'unknown').slice(0, 20),
    ageBand: String(record?.ageBand ?? 'not recorded').slice(0, 20),
    sex: String(record?.sex ?? 'not recorded').slice(0, 20),
    diagnosis: String(record?.diagnosis ?? 'not recorded').slice(0, 120),
    familyHistory: (Array.isArray(record?.familyHistory) ? record.familyHistory : []).slice(0, 20),
    visits: (Array.isArray(record?.visits) ? record.visits : []).slice(0, 200),
    scales: (Array.isArray(record?.scales) ? record.scales : []).slice(0, 300),
    measurements: (Array.isArray(record?.measurements) ? record.measurements : []).slice(0, 300),
  };
  const prompt = `
      You are helping a psychiatrist review a de-identified longitudinal record. Time is given as "day N" counted
      from the first record; hospitals are labelled "Hospital A", "Hospital B".

      RECORD (JSON):
      ${JSON.stringify(safe)}

      RULES:
      - Use ONLY facts in the record. Do not add symptoms, doses, diagnoses, risks or history that are not in it.
      - When you state a change, say which days it is between (for example "day 0 to day 140").
      - If something cannot be judged from the record, say "not recorded" instead of guessing.
      - Do NOT provide a diagnosis and do not recommend a specific medicine or dose.
      - Refer to the patient only as "the patient".
      - Write every text field in ${language}. Keep drug names, scale names and numbers exactly as given.
    `;
  const response = await client().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          trendAnalysis: { type: Type.STRING },
          clinicalFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
          keyChanges: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['summary', 'trendAnalysis', 'clinicalFlags', 'keyChanges'],
      },
    },
  });
  return JSON.parse(response.text || '{}');
}

export async function interpretTestResult(assessment: any, previous: any, language: string): Promise<string> {
  const prompt = `
      Interpret clinical test results.
      Test: ${assessment?.type}, Score: ${assessment?.score}, Severity: ${assessment?.severity}.
      ${previous ? `Prev Score: ${previous.score}.` : ''}
      Provide statistical comparison and item-level highlights. No diagnosis.
      Write the answer in ${language}. Keep scale names and numbers exactly as given.
    `;
  const response = await client().models.generateContent({ model: MODEL, contents: prompt });
  return response.text?.trim() || 'Interpretation unavailable.';
}
