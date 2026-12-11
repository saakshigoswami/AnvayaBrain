// Bundles each api/*.ts route into dist-server/api/<name>.mjs for the Cloud Run server (server/cloudrun.mjs).
import { build } from 'esbuild';
import fs from 'node:fs';
const entries = fs.readdirSync('api').filter(f => f.endsWith('.ts')).map(f => `api/${f}`);
await build({
  entryPoints: entries,
  outdir: 'dist-server/api',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  packages: 'external',
  logLevel: 'info',
});
