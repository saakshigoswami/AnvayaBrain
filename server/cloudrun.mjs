// Production server for Google Cloud Run: serves the built app (dist/) and the /api routes.
// The same api/*.ts handlers as on Vercel and in `npm run dev`, bundled to dist-server/ at build time.
// Browser settings (VITE_*) are not baked into the image: the build leaves placeholders that are filled here,
// at start-up, from the service's environment variables. No key is ever stored in the image or the repository.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(root, 'dist');
const API_DIR = path.join(root, 'dist-server', 'api');
const PORT = Number(process.env.PORT || 8080);
const API_NAMES = new Set(['gemini', 'gemma', 'places', 'patient', 'patient-assessment', 'research-consent']);
const MAX_BODY = 15 * 1024 * 1024; // a phone photo as base64 fits comfortably

// 1. Fill the browser settings into the built JavaScript once, at start-up.
const BROWSER_VARS = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_GOOGLE_MAPS_API_KEY'];
const assetsDir = path.join(DIST, 'assets');
for (const file of fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : []) {
  if (!file.endsWith('.js')) continue;
  const p = path.join(assetsDir, file);
  let src = fs.readFileSync(p, 'utf8');
  let changed = false;
  for (const name of BROWSER_VARS) {
    const token = `__RUNTIME_${name}__`;
    if (src.includes(token)) {
      src = src.split(token).join(JSON.stringify(process.env[name] ?? '').slice(1, -1));
      changed = true;
    }
  }
  if (changed) fs.writeFileSync(p, src);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8',
};

const handlers = new Map();
async function handlerFor(name) {
  if (!handlers.has(name)) handlers.set(name, (await import(pathToFileURL(path.join(API_DIR, `${name}.mjs`)).href)).default);
  return handlers.get(name);
}

async function api(name, req, res) {
  res.status = code => { res.statusCode = code; return res; };
  res.json = body => { if (!res.headersSent) res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); };
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) { res.status(413).json({ error: 'too_large' }); return; }
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { res.status(400).json({ error: 'bad_json' }); return; }
    await (await handlerFor(name))(req, res);
  } catch (e) {
    console.error(`[api/${name}]`, e?.message ?? e);
    if (!res.headersSent) res.status(500).json({ error: 'server_error' });
  }
}

function serveStatic(urlPath, res) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { rel = '/'; }
  let file = path.join(DIST, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!file.startsWith(DIST)) { res.statusCode = 403; res.end(); return; }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // Single-page app: unknown paths without a file extension get the app itself.
    if (path.extname(rel)) { res.statusCode = 404; res.end('Not found'); return; }
    file = path.join(DIST, 'index.html');
  }
  const ext = path.extname(file).toLowerCase();
  res.setHeader('Content-Type', TYPES[ext] ?? 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', rel.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
  const stream = fs.createReadStream(file);
  stream.on('error', () => { if (!res.headersSent) res.statusCode = 500; res.end(); });
  stream.pipe(res);
}

http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const m = urlPath.match(/^\/api\/([a-z-]+)\/?$/);
  if (m && API_NAMES.has(m[1])) { api(m[1], req, res); return; }
  if (urlPath === '/healthz') { res.end('ok'); return; }
  serveStatic(urlPath, res);
}).listen(PORT, () => console.log(`Eklavya Bharat listening on ${PORT}`));
