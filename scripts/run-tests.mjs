// Runs tests/*.test.ts with Node's built-in test runner. esbuild (already part
// of Vite) turns the TypeScript into plain JavaScript first, so no extra test
// library is needed.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const outdir = join('node_modules', '.tmp-tests');
rmSync(outdir, { recursive: true, force: true });
mkdirSync(outdir, { recursive: true });

const entryPoints = readdirSync('tests')
  .filter((file) => file.endsWith('.test.ts'))
  .map((file) => join('tests', file));

await build({
  entryPoints,
  outdir,
  bundle: true,
  platform: 'node',
  format: 'esm',
  outExtension: { '.js': '.mjs' },
  logLevel: 'warning',
});

const files = readdirSync(outdir).map((file) => join(outdir, file));
const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(result.status ?? 1);
