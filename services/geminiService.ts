import { Patient, Session, AIInsight, Assessment, PrescriptionItem } from "../types";

export interface ScanResult {
  rawText: string;
  prescriptionDate: string;
  hospitalName: string;
  doctorName: string;
  department: string;
  diagnosis: string;
  items: PrescriptionItem[];
}

/**
 * Thin client for /api/gemini. The key and the prompts live on the server (api/_lib/geminiServer.ts), so nothing
 * secret is in the browser bundle. The public methods are the same as before, so the screens did not change.
 */
async function post<T>(task: string, body: object): Promise<T> {
  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task, ...body }),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail?.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

/** Shrinks a photo before upload: serverless requests are limited to about 4.5 MB, and phone photos are larger. */
function shrinkJpeg(base64: string, maxSide = 1800, quality = 0.85): Promise<string> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(base64);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality).split(',')[1] ?? base64);
    };
    img.onerror = () => resolve(base64);
    // The caller passes raw base64 without a data-URL prefix; any image type is re-encoded as JPEG.
    img.src = `data:image/jpeg;base64,${base64}`;
  });
}

export class GeminiService {
  async scanPrescription(base64Image: string): Promise<ScanResult> {
    return post<ScanResult>('scanPrescription', { base64Image: await shrinkJpeg(base64Image) });
  }

  async analyzePatientHistory(patient: Patient, sessions: Session[], language = 'English'): Promise<AIInsight> {
    // Send only what the prompt uses; scanned images stay in the browser.
    return post<AIInsight>('analyzePatientHistory', {
      language,
      patient: { name: patient.name, diagnosis: patient.diagnosis, medicalHistory: patient.medicalHistory },
      sessions: sessions.map(s => ({
        date: s.date,
        symptoms: s.symptoms,
        notes: s.notes,
        assessments: s.assessments.map(a => ({ type: a.type, score: a.score })),
      })),
    });
  }

  async interpretTestResult(assessment: Assessment, previousAssessment?: Assessment, language = 'English'): Promise<string> {
    try {
      const { text } = await post<{ text: string }>('interpretTestResult', {
        language,
        assessment: { type: assessment.type, score: assessment.score, severity: assessment.severity },
        previous: previousAssessment ? { score: previousAssessment.score } : undefined,
      });
      return text;
    } catch (error) {
      console.error('Gemini Interpretation Error:', error);
      return 'Error generating interpretation.';
    }
  }
}
