import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

// Runs the files in /api during `npm run dev`, the same way Vercel runs them when deployed.
function localApi(env: Record<string, string>): Plugin {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      // Server-only secrets: copied into the dev server's environment, never into the browser bundle.
      for (const k of ['GEMINI_API_KEY', 'GEMMA_URL', 'GEMMA_KEY', 'GOOGLE_PLACES_API_KEY', 'VITE_GOOGLE_MAPS_API_KEY', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
        if (env[k]) process.env[k] = env[k];
      }
      server.middlewares.use('/api', async (req: any, res: any, next: any) => {
        const name = String(req.url || '').split('?')[0].replace(/^\//, '').replace(/\/$/, '');
        if (!['gemini', 'gemma', 'places', 'patient', 'patient-assessment', 'research-consent'].includes(name)) return next();
        req.socket?.setTimeout?.(0);
        res.setTimeout?.(0);
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk);
          const raw = Buffer.concat(chunks).toString('utf8');
          req.body = raw ? JSON.parse(raw) : {};
          res.status = (code: number) => { res.statusCode = code; return res; };
          res.json = (body: unknown) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); };
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          await mod.default(req, res);
        } catch (e: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'local_api_error', detail: String(e?.message ?? e) }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        allowedHosts: true,
      },
      plugins: [react(), localApi(env)],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
