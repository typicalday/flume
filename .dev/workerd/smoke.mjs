import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { default: workerd, version } = require('workerd');
const directory = mkdtempSync(join(tmpdir(), 'owenflow-workerd-smoke-'));

try {
  await build({
    entryPoints: [fileURLToPath(new URL('../../examples/normalize-message/http.ts', import.meta.url))],
    outfile: join(directory, 'worker.mjs'),
    bundle: true,
    conditions: ['workerd', 'worker', 'browser'],
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
  });
  for (const fixture of ['probe.mjs', 'smoke.wd-test']) {
    copyFileSync(new URL(fixture, import.meta.url), join(directory, fixture));
  }
  console.log(`Verifying the HTTP example with workerd ${version}.`);
  execFileSync(workerd, ['test', 'smoke.wd-test', 'integration'], {
    cwd: directory,
    env: {},
    stdio: 'inherit',
    timeout: 30_000,
  });
} finally {
  rmSync(directory, { recursive: true, force: true });
}
