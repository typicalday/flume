import { execFileSync } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { join } from 'node:path';

const [base, step, ...extra] = process.argv.slice(2);
const stepPath = /^examples\/normalize-message\/steps\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.ts$/u;

function git(args, cwd = process.cwd()) {
  return execFileSync('git', ['--no-replace-objects', ...args], { cwd, encoding: 'utf8' });
}

function checkScope() {
  if (extra.length > 0 || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u.test(base ?? '') || !stepPath.test(step ?? '')) {
    throw new Error('Usage: node check-step-scope.mjs <approved-base-commit-sha> <exact-existing-pilot-step-path>');
  }
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const commit = git(['rev-parse', '--verify', `${base}^{commit}`], root).trim();
  if (commit !== base) throw new Error('Provide the full approved base commit SHA.');
  const baselineFile = git(['ls-tree', '-z', base, '--', step], root);
  if (!/^100644 blob [a-f0-9]+\t/u.test(baselineFile)) {
    throw new Error(`The approved base must contain a regular, non-executable step at ${step}.`);
  }

  const stepParts = step.split('/');
  for (let length = 1; length < stepParts.length; length += 1) {
    const directory = join(root, ...stepParts.slice(0, length));
    if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error(`Retain the real directories leading to ${step}.`);
    }
  }
  const candidateFile = lstatSync(join(root, step), { throwIfNoEntry: false });
  if (!candidateFile?.isFile() || (candidateFile.mode & 0o111) !== 0) {
    throw new Error(`Retain ${step} as a regular, non-executable file.`);
  }

  const diff = ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--name-only', '-z'];
  const changed = new Set([
    ...git([...diff, base, 'HEAD', '--'], root).split('\0'),
    ...git([...diff, base, '--'], root).split('\0'),
    ...git([...diff, '--cached', base, '--'], root).split('\0'),
    ...git([
      'ls-files', '-z', '--others', '--exclude=/node_modules/', '--exclude=/dist/',
      '--exclude=/.dev/workerd/node_modules/',
    ], root).split('\0'),
  ]);
  changed.delete('');
  changed.delete(step);
  if (changed.size > 0) {
    const paths = [...changed].sort().map((path) => `- ${JSON.stringify(path)}`).join('\n');
    throw new Error(`Only ${step} may change. Out-of-scope paths:\n${paths}`);
  }
  const hiddenTrackedPaths = git(['ls-files', '-v', '-z'], root).split('\0')
    .filter((entry) => /^[a-zS] /u.test(entry)).map((entry) => JSON.stringify(entry.slice(2)));
  if (hiddenTrackedPaths.length > 0) {
    throw new Error(`Use a full checkout with visible tracked paths. Hidden paths: ${hiddenTrackedPaths.join(', ')}`);
  }
  console.log(`Step change scope passed for ${step}.`);
}

try {
  checkScope();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
