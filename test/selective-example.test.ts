import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checks, verificationWalkthrough } from '../examples/verification/checks.ts';

test('the image walkthrough executes only selected Node checks and proves the rotation failure', () => {
  const entry = fileURLToPath(new URL('../examples/verification/run.ts', import.meta.url));
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const output = execFileSync(process.execPath, [
    '--disable-warning=ExperimentalWarning', '--experimental-strip-types', entry,
  ], { encoding: 'utf8', env });

  assert.match(output, /Run resize-orientation .* Contract resize-plan changed an input or output of resize/);
  assert.match(output, /Run preview-binding .* Contract resize-plan changed the input binding of describe-preview/);
  assert.match(output, /Defer upload-receipt .* outside the changed resize contract/);
  assert.match(output, /ok \d+ - resize-orientation/);
  assert.match(output, /ok \d+ - preview-binding/);
  assert.doesNotMatch(output, /# Subtest: upload-receipt/);
  assert.match(output, /ok \d+ - the semantic resize check catches a schema-valid rotation/);
});

test('the full image verification suite still runs in CI', async (t) => {
  const { current } = verificationWalkthrough();
  for (const check of checks) await t.test(check.id, () => check.run(current));
});
