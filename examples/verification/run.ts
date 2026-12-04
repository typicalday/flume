import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeWorkflow, runWorkflow } from '../../src/core/index.ts';
import { checks, portraitUpload, verificationWalkthrough } from './checks.ts';

const { previous, current, rotated, contractChange, implementationChange } = verificationWalkthrough();
const byId = new Map(checks.map((check) => [check.id, check]));

console.log(`Resize contract revision: ${contractChange.mode}`);
for (const { id, reasons } of contractChange.selected) {
  console.log(`Run ${id} — ${reasons.join('; ')}`);
}
for (const id of contractChange.deferred) {
  console.log(`Defer ${id} — its declared claim is outside the changed resize contract`);
}

test('only checks affected by the changed dimension contract are selected', async (t) => {
  assert.deepEqual(contractChange.selected.map(({ id }) => id), ['resize-orientation', 'preview-binding']);
  assert.deepEqual(contractChange.deferred, ['upload-receipt']);
  const oldRun = await runWorkflow(previous, { inputs: portraitUpload });
  assert.deepEqual(oldRun.outputs.resizePlan, { width: 320, height: 640, orientation: 'portrait' });

  for (const { id } of contractChange.selected) {
    const check = byId.get(id);
    assert.ok(check);
    await t.test(id, () => check.run(current));
  }
});

test('the semantic resize check catches a schema-valid rotation', async () => {
  assert.deepEqual(describeWorkflow(rotated), describeWorkflow(current));
  assert.equal(implementationChange.mode, 'selective');
  assert.ok(implementationChange.selected.some(({ id }) => id === 'resize-orientation'));
  const { outputs } = await runWorkflow(rotated, { inputs: portraitUpload });
  assert.deepEqual(outputs.resizePlan, { width: 320, height: 160, orientation: 'landscape' });
  const orientationCheck = byId.get('resize-orientation');
  assert.ok(orientationCheck);
  await assert.rejects(orientationCheck.run(rotated), /preserve portrait orientation and aspect ratio/);
});
