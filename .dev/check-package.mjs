import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run this check through npm run check:package');
const scratch = mkdtempSync(join(tmpdir(), 'flume-package-'));

function run(script, args, cwd, stdio = ['ignore', 'pipe', 'inherit']) {
  return execFileSync(process.execPath, [script, ...args], { cwd, stdio, encoding: 'utf8' });
}

try {
  const [packed] = JSON.parse(run(npm, ['pack', '--json', '--pack-destination', scratch], root));
  const files = new Set(packed.files.map(({ path }) => path));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.private, true);
  for (const file of files) {
    assert.match(file, /^(?:README\.md|package\.json|dist\/src\/(?:core|verification)\/.+\.(?:js|d\.ts))$/);
  }
  for (const target of Object.values(pkg.exports)) {
    assert.ok(files.has(target.types.slice(2)), `Missing declaration ${target.types}`);
    assert.ok(files.has(target.default.slice(2)), `Missing module ${target.default}`);
  }

  writeFileSync(join(scratch, 'package.json'), JSON.stringify({ name: 'flume-package-check', private: true }));
  run(npm, [
    'install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock',
    join(scratch, packed.filename),
  ], scratch);
  const installed = JSON.parse(run(npm, ['ls', '--omit=dev', '--all', '--json'], scratch));
  assert.deepEqual(Object.keys(installed.dependencies), ['flume']);
  assert.deepEqual(Object.keys(installed.dependencies.flume.dependencies), ['@cfworker/json-schema']);
  assert.ok(!existsSync(join(scratch, 'node_modules/hono')));

  writeFileSync(join(scratch, 'consumer.mts'), `
import { compileWorkflow, describeWorkflow, runWorkflow } from "flume";
import { defineArtifact } from "flume/artifact";
import { defineStep } from "flume/step-api";
import { planVerification } from "flume/verification";
import type { VerificationSuite } from "flume/verification";

const input = defineArtifact<string>("input", { type: "string" });
const length = defineArtifact<number>("length", { type: "integer", minimum: 0 });
const step = defineStep({
  id: "count",
  inputs: { input },
  outputs: { length },
  run: ({ inputs }) => ({ length: inputs.input.length }),
});
const workflow = compileWorkflow({ inputs: { input }, outputs: { length }, steps: [step] });
const result = await runWorkflow(workflow, { inputs: { input: "Flume" } });
const count: number = result.outputs.length;
const suites: readonly VerificationSuite[] = [{ id: "count-contract", subjects: [{ kind: "step", step: "count" }] }];
const plan = planVerification(workflow, suites, {
  baseline: { workflow, suites }, complete: true, changes: [{ kind: "implementation", step: "count" }],
});
if (count !== 5 || describeWorkflow(workflow).steps.length !== 1 ||
    result.trace[1]?.outputs[0]?.source.kind !== "step" || plan.mode !== "selective" ||
    plan.selected[0]?.id !== "count-contract") {
  throw new Error("Unexpected output from isolated Flume consumer");
}
console.log(JSON.stringify({ count, status: result.trace[1]?.status, selected: plan.selected[0]?.id }));
`);
  const tsc = join(root, 'node_modules/typescript/bin/tsc');
  run(tsc, ['--module', 'NodeNext', '--target', 'ES2023', '--strict', '--outDir', 'dist', 'consumer.mts'], scratch, 'inherit');
  run(join(scratch, 'dist/consumer.mjs'), [], scratch, 'inherit');
  console.log(`Verified ${packed.name}@${packed.version} in an isolated project (${packed.entryCount} files, ${packed.size} packed bytes).`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
