import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run this check through npm run check:package');
const scratch = mkdtempSync(join(tmpdir(), 'owenflow-package-'));

function run(script, args, cwd, stdio = ['ignore', 'pipe', 'inherit']) {
  return execFileSync(process.execPath, [script, ...args], { cwd, stdio, encoding: 'utf8' });
}

try {
  const [packed] = JSON.parse(run(npm, ['pack', '--json', '--pack-destination', scratch], root));
  const tarball = join(scratch, packed.filename);
  const files = new Set(packed.files.map(({ path }) => path));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(packed.name, '@typicalday/owenflow');
  assert.equal(packed.filename, `typicalday-owenflow-${pkg.version}.tgz`);
  assert.equal(pkg.private, true);
  assert.equal(pkg.license, 'Apache-2.0');
  assert.ok(files.has('README.md'), 'Missing README.md');
  assert.ok(files.has('LICENSE'), 'Missing LICENSE');
  for (const file of files) {
    assert.match(file, /^(?:README\.md|LICENSE|package\.json|dist\/src\/(?:core|verification)\/.+\.(?:js|d\.ts))$/);
  }
  for (const target of Object.values(pkg.exports)) {
    assert.ok(files.has(target.types.slice(2)), `Missing declaration ${target.types}`);
    assert.ok(files.has(target.default.slice(2)), `Missing module ${target.default}`);
  }

  writeFileSync(join(scratch, 'package.json'), JSON.stringify({ name: 'owenflow-package-check', private: true }));
  run(npm, [
    'install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock',
    tarball,
  ], scratch);
  const installed = JSON.parse(run(npm, ['ls', '--omit=dev', '--all', '--json'], scratch));
  assert.deepEqual(Object.keys(installed.dependencies), [pkg.name]);
  assert.deepEqual(Object.keys(installed.dependencies[pkg.name].dependencies), ['@cfworker/json-schema']);
  assert.ok(!existsSync(join(scratch, 'node_modules/hono')));

  writeFileSync(join(scratch, 'consumer.mts'), `
import { compileWorkflow, describeWorkflow, runWorkflow } from "@typicalday/owenflow";
import { ArtifactDefinition } from "@typicalday/owenflow/artifact";
import { StepDefinition } from "@typicalday/owenflow/step-api";
import { planVerification } from "@typicalday/owenflow/verification";
import type { VerificationSuite } from "@typicalday/owenflow/verification";

const quoteSchema = {
  type: "object", properties: { text: { type: "string" } }, required: ["text"],
} as const;
class OriginalQuote extends ArtifactDefinition<{ text: string }> {
  constructor() { super("quote.original", quoteSchema); }
}
class RevisedQuote extends ArtifactDefinition<{ text: string }> {
  constructor() { super("quote.revised", quoteSchema); }
}
const original = new OriginalQuote();
const revised = new RevisedQuote();
const step = new StepDefinition({
  id: "revise",
  inputs: { original },
  outputs: { revised },
  run: ({ inputs }) => ({ revised: { text: inputs.original.text.trim() } }),
});
const workflow = compileWorkflow({ inputs: { original }, outputs: { revised }, steps: [step] });
const result = await runWorkflow(workflow, { inputs: { original: { text: "  Owenflow  " } } });
const text: string = result.outputs.revised.text;
const suites: readonly VerificationSuite[] = [{ id: "revise-step", subjects: [{ kind: "step", step: "revise" }] }];
const plan = planVerification(workflow, suites, {
  baseline: { workflow, suites }, complete: true, changes: [{ kind: "implementation", step: "revise" }],
});
if (text !== "Owenflow" || describeWorkflow(workflow).steps.length !== 1 ||
    result.trace[0]?.inputs[0]?.artifactName !== "quote.original" ||
    result.trace[1]?.outputs[0]?.artifactName !== "quote.revised" ||
    result.trace[1]?.outputs[0]?.source.kind !== "step" || plan.mode !== "selective" ||
    plan.selected[0]?.id !== "revise-step") {
  throw new Error("Unexpected output from isolated Owenflow consumer");
}
console.log(JSON.stringify({ text, status: result.trace[1]?.status, selected: plan.selected[0]?.id }));
`);
  const tsc = join(root, 'node_modules/typescript/bin/tsc');
  run(tsc, ['--module', 'NodeNext', '--target', 'ES2023', '--strict', '--outDir', 'dist', 'consumer.mts'], scratch, 'inherit');
  run(join(scratch, 'dist/consumer.mjs'), [], scratch, 'inherit');
  console.log(`Verified ${packed.name}@${packed.version} in an isolated project (${packed.entryCount} files, ${packed.size} packed bytes).`);
  console.log(`SHA-256 ${createHash('sha256').update(readFileSync(tarball)).digest('hex')}  ${packed.filename}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
