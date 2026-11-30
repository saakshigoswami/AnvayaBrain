import http from 'http';
import https from 'https';
import { URL } from 'url';
import { asObject, guard, type ApiRequest, type ApiResponse } from './_lib/http.js';

// Proxies requests from the browser to the local/clinic Gemma server (gemma_server.py).
// Uses Node's native http/https request with timeout disabled so CPU inference (>5 min)
// never hits Node fetch/undici's default 300-second headersTimeout.

function getGemmaUrl(): string {
  return (process.env.GEMMA_URL || 'http://127.0.0.1:8765').replace(/\/+$/, '');
}

function requestGemma(
  fullUrl: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  bodyStr?: string
): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(fullUrl);
    const lib = parsed.protocol === 'https:' ? https : http;
    const reqHeaders: Record<string, string> = { ...headers };
    if (bodyStr !== undefined) {
      reqHeaders['Content-Length'] = String(Buffer.byteLength(bodyStr, 'utf8'));
    }

    const req = lib.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method,
        headers: reqHeaders,
        timeout: 0, // disable socket timeout for long CPU inference
      },
      res => {
        const chunks: Buffer[] = [];
        res.on('data', c => chunks.push(Buffer.from(c)));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let data: any = {};
          try {
            data = raw ? JSON.parse(raw) : {};
          } catch {
            data = { raw };
          }
          resolve({ status: res.statusCode || 500, data });
        });
      }
    );

    req.setTimeout(0);
    req.on('socket', sock => {
      sock.setTimeout(0);
      sock.setKeepAlive(true, 30000);
    });
    req.on('error', err => reject(err));

    if (bodyStr !== undefined) {
      req.write(bodyStr);
    }
    req.end();
  });
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!guard(req, res, 60)) return;

  const baseUrl = getGemmaUrl();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.GEMMA_KEY) {
    headers['x-gemma-key'] = process.env.GEMMA_KEY;
  }

  const b = asObject(req.body);
  const task = String(b.task || 'read');

  try {
    if (task === 'health') {
      const { status, data } = await requestGemma(`${baseUrl}/health`, 'GET', headers);
      res.status(status >= 200 && status < 300 ? 200 : status).json({ ...data, url: baseUrl });
      return;
    }

    if (task === 'read') {
      const imageBase64 =
        typeof b.base64Image === 'string'
          ? b.base64Image
          : typeof b.image_base64 === 'string'
          ? b.image_base64
          : '';
      if (!imageBase64 || imageBase64.length < 100) {
        res.status(400).json({ error: 'Missing de-identified prescription image.' });
        return;
      }
      const payload = JSON.stringify({ image_base64: imageBase64 });
      const { status, data } = await requestGemma(`${baseUrl}/read`, 'POST', headers, payload);
      if (status < 200 || status >= 300) {
        res.status(status).json({
          error: data?.error || `Gemma server returned ${status}`,
          detail: data?.detail || null,
        });
        return;
      }
      res.status(200).json(data);
      return;
    }

    res.status(400).json({ error: 'Unknown task.' });
  } catch (e: any) {
    console.error('[api/gemma]', e?.message || e);
    res.status(503).json({
      error: 'gemma_unreachable',
      detail: `Could not reach Gemma server at ${baseUrl} (${e?.message || 'connection error'}). Make sure gemma_server.py is running.`,
    });
  }
}
