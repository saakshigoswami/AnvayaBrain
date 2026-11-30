// Shared helpers for the serverless functions in /api. Files starting with "_" are not exposed as routes.
// These are the only parts of Vercel's request/response objects the functions rely on.
export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// Per-instance sliding window. Serverless instances do not share memory, so this only slows down a single
// client hammering one instance; the real spending limit is the daily quota set in Google Cloud / Google AI Studio.
const hits = new Map<string, number[]>();

/**
 * Returns true when the request may continue. Otherwise it has already sent the error response.
 * Checks: POST only, same-site browser origin, and a per-IP rate limit.
 */
export function guard(req: ApiRequest, res: ApiResponse, maxPerMinute: number): boolean {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Use POST.' });
    return false;
  }

  // Browsers send Origin on POST. Refuse calls made from a page on some other website.
  const origin = first(req.headers.origin);
  const host = first(req.headers.host);
  if (origin && host) {
    let originHost = '';
    try { originHost = new URL(origin).host; } catch { /* malformed Origin is refused below */ }
    if (originHost !== host) {
      res.status(403).json({ error: 'Cross-site requests are not allowed.' });
      return false;
    }
  }

  const ip = first(req.headers['x-forwarded-for'])?.split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter(t => now - t < 60_000);
  if (recent.length >= maxPerMinute) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear(); // keep memory bounded
  return true;
}

export const asObject = (body: unknown): Record<string, any> =>
  body && typeof body === 'object' ? (body as Record<string, any>) : {};
