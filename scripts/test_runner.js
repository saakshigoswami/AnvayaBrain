import esbuild from 'esbuild';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

const outfile = path.resolve('scratch_test_bundle.mjs');

try {
  // Bundle tests and dependencies using local esbuild
  await esbuild.build({
    entryPoints: ['tests/sanity.test.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    external: ['node:*', 'canvas', '@google/genai'],
    logLevel: 'error'
  });

  // Run with Node's native test runner
  const child = spawn(process.execPath, ['--test', outfile], { stdio: 'inherit' });
  child.on('close', (code) => {
    try {
      if (fs.existsSync(outfile)) fs.unlinkSync(outfile);
    } catch {}
    process.exit(code ?? 0);
  });
} catch (err) {
  console.error('Build error:', err);
  try {
    if (fs.existsSync(outfile)) fs.unlinkSync(outfile);
  } catch {}
  process.exit(1);
}
