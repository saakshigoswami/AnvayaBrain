import { asObject, guard, type ApiRequest, type ApiResponse } from './_lib/http.js';
import { analyzePatientHistory, interpretTestResult, scanPrescription } from './_lib/geminiServer.js';

// Runs the Gemini calls on the server so GEMINI_API_KEY never reaches the browser.
// Env: GEMINI_API_KEY (set it in Vercel under Settings > Environment Variables; no VITE_ prefix).

const LANGUAGES = new Set(['English', 'Hindi', 'French', 'Tamil', 'Kannada', 'Bengali', 'Telugu', 'Marathi', 'Malayalam', 'Gujarati']);

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!guard(req, res, 12)) return;
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'gemini_not_configured' });
    return;
  }

  const b = asObject(req.body);
  const language = LANGUAGES.has(String(b.language)) ? String(b.language) : 'English';

  try {
    switch (b.task) {
      case 'scanPrescription': {
        if (typeof b.base64Image !== 'string' || b.base64Image.length < 100) {
          res.status(400).json({ error: 'Missing image.' });
          return;
        }
        res.status(200).json(await scanPrescription(b.base64Image));
        return;
      }
      case 'analyzePatientHistory': {
        const sessions = Array.isArray(b.sessions) ? b.sessions.slice(0, 200) : [];
        res.status(200).json(await analyzePatientHistory(asObject(b.patient), sessions, language));
        return;
      }
      case 'interpretTestResult': {
        const text = await interpretTestResult(asObject(b.assessment), b.previous ? asObject(b.previous) : undefined, language);
        res.status(200).json({ text });
        return;
      }
      default:
        res.status(400).json({ error: 'Unknown task.' });
    }
  } catch (e: any) {
    // Never echo the upstream message verbatim: it can contain request details.
    console.error('[api/gemini]', e?.message);
    res.status(502).json({ error: 'gemini_upstream_error' });
  }
}
