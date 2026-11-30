import { PrescriptionItem } from '../types';
import { ScanResult } from './geminiService';

export interface GemmaHealth {
  ready: boolean;
  error?: string | null;
  device?: string | null;
  model?: string;
  adapter?: string;
  bands?: boolean;
  url?: string;
}

export interface GemmaMedicineConfidence {
  name: string;
  mean_p: number | null;
  min_p: number | null;
  tokens: number;
  band?: 'high' | 'medium' | 'low';
}

export interface GemmaParsedRx {
  header?: string;
  date?: string;
  complaints?: string[];
  examination?: string[];
  scale?: { name?: string; score?: string };
  diagnosis?: string;
  medicines?: Array<{
    name?: string;
    strength?: string;
    dosage?: string;
    dose?: string | string[];
    frequency?: string;
    food?: string;
    duration?: string;
  }>;
  investigations?: string[];
  advice?: string[];
  next_visit?: string;
}

export interface GemmaScanResult extends ScanResult {
  reader: string;
  inferenceSeconds: number;
  bandsCalibrated: boolean;
  scale?: { name: string; score: string };
  examination?: string[];
  complaints?: string[];
  advice?: string[];
  nextVisit?: string;
}

/** Shrinks a photo before sending to Gemma (<= 1600px JPEG, quality 0.85). */
function shrinkJpeg(base64: string, maxSide = 1600, quality = 0.85): Promise<string> {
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
    img.src = `data:image/jpeg;base64,${base64}`;
  });
}

/** Converts Gemma's DD / MM / YYYY or DD-MM-YYYY date strings into YYYY-MM-DD for HTML date inputs. */
export function normalizeGemmaDate(raw?: string): string {
  if (!raw) return new Date().toISOString().split('T')[0];
  const cleaned = raw.trim();
  // Match DD / MM / YYYY or DD-MM-YYYY
  const dmy = cleaned.match(/^(\d{1,2})\s*[\/\-.\s]\s*(\d{1,2})\s*[\/\-.\s]\s*(\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${month}-${day}`;
  }
  // Match YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return new Date().toISOString().split('T')[0];
}

export async function checkGemmaHealth(): Promise<GemmaHealth> {
  try {
    const res = await fetch('/api/gemma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task: 'health' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ready: false, error: data?.detail || data?.error || `HTTP ${res.status}` };
    }
    return {
      ready: Boolean(data.ready),
      error: data.error ?? null,
      device: data.device ?? null,
      model: data.model,
      adapter: data.adapter,
      bands: Boolean(data.bands),
      url: data.url,
    };
  } catch (e: any) {
    return { ready: false, error: e?.message || 'Gemma server unreachable' };
  }
}

export async function scanPrescriptionWithGemma(base64Image: string): Promise<GemmaScanResult> {
  const shrunk = await shrinkJpeg(base64Image);
  const res = await fetch('/api/gemma', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task: 'read', base64Image: shrunk }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || data?.error || `Gemma read failed (${res.status})`);
  }

  const parsed: GemmaParsedRx = data.parsed || {};
  const confList: GemmaMedicineConfidence[] = Array.isArray(data.medicines) ? data.medicines : [];
  const rawMeds = Array.isArray(parsed.medicines) ? parsed.medicines : [];

  const items: PrescriptionItem[] = rawMeds.map((m, idx) => {
    const name = (m.name ?? 'unclear').trim() || 'unclear';
    const conf = confList[idx] ?? confList.find(c => (c.name || '').toLowerCase() === name.toLowerCase());
    const meanProb = typeof conf?.mean_p === 'number' ? conf.mean_p : undefined;
    const minProb = typeof conf?.min_p === 'number' ? conf.min_p : undefined;
    const tokenCount = typeof conf?.tokens === 'number' ? conf.tokens : undefined;

    const doseStr = Array.isArray(m.dose) ? m.dose.join(' · ') : m.dose;
    const freqRaw = (m.frequency || doseStr || 'unclear').trim();
    const dosage = (m.strength || m.dosage || 'unclear').trim();
    const duration = (m.duration || 'unclear').trim();
    const food = m.food ? m.food.trim() : '';

    const instructionParts: string[] = [];
    if (freqRaw && freqRaw !== 'unclear') instructionParts.push(`as written: ${freqRaw}`);
    if (food) instructionParts.push(food);

    // Derive confidence level from token probabilities and calibrated band
    let confidence: 'high' | 'medium' | 'low' = 'medium';
    const isUnclear =
      name.toLowerCase().includes('unclear') ||
      dosage.toLowerCase().includes('unclear') ||
      conf?.band === 'low' ||
      (minProb !== undefined && minProb < 0.55);

    if (isUnclear) {
      confidence = 'low';
    } else if (
      conf?.band === 'high' ||
      (minProb !== undefined && minProb >= 0.85 && (meanProb ?? minProb) >= 0.92)
    ) {
      confidence = 'high';
    } else {
      confidence = 'medium';
    }

    return {
      name,
      dosage,
      frequency: food ? `${freqRaw} (${food})` : freqRaw,
      duration,
      instructions: instructionParts.join(' · ') || undefined,
      confidence,
      meanProb,
      minProb,
      tokenCount,
    };
  });

  return {
    rawText: typeof data.text === 'string' ? data.text : JSON.stringify(parsed, null, 2),
    prescriptionDate: normalizeGemmaDate(parsed.date),
    hospitalName: parsed.header || '',
    doctorName: '',
    department: 'Psychiatry OPD',
    diagnosis: parsed.diagnosis || '',
    items,
    reader: data.reader || 'gemma4-v2',
    inferenceSeconds: typeof data.seconds === 'number' ? data.seconds : 0,
    bandsCalibrated: Boolean(data.bands_calibrated),
    scale:
      parsed.scale && (parsed.scale.name || parsed.scale.score)
        ? { name: String(parsed.scale.name || ''), score: String(parsed.scale.score || '') }
        : undefined,
    examination: Array.isArray(parsed.examination) ? parsed.examination : undefined,
    complaints: Array.isArray(parsed.complaints) ? parsed.complaints : undefined,
    advice: Array.isArray(parsed.advice) ? parsed.advice : undefined,
    nextVisit: parsed.next_visit || undefined,
  };
}
