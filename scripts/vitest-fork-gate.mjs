// Unit-test gate for the Android fork (scripts/local-ci.sh).
//
// The fork is upstream's react/ folder on its own, so suites that read the monorepo around it (supabase/, admin/, the
// repo's scripts and docs) can't run here. That is the ONLY reason a test may fail: every other failure stops the run.
//
//   node scripts/vitest-fork-gate.mjs <vitest json report> [more reports…]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Needs the monorepo, but fails with a message that doesn't say so. */
export const NEEDS_MONOREPO = [
  { file: 'migrationReplaySql.test.ts', why: 'replays supabase/migrations' },
  { file: 'q5AppCorrectness.test.ts', test: 'Q5-004', why: 'finds its files by stripping /react/src/ from the path' },
];

const MISSING = /Cannot find (?:module|package)|ENOENT|Failed to (?:load|resolve)/;
/** Folders that exist only in the monorepo, seen from a path the fork can't have. */
const MONOREPO_PATH = /[\\/](?:supabase|admin|react|db|docs|experimental|automation-runs|\.github)[\\/]|(?:^|['"\s])\.\.[\\/]\.\.[\\/]\.\.[\\/]\.\.[\\/]/;

/** A file the test looked for outside this app's own folder (the monorepo root's DEPLOY.md, README…). */
function missingOutsideApp(file, message) {
  const root = /^(.*?)\/src\//.exec(file.replace(/\\/g, '/'))?.[1];
  const wanted = /ENOENT: no such file or directory, \w+ '([^']+)'/.exec(message)?.[1]?.replace(/\\/g, '/');
  return Boolean(root && wanted && /^([A-Za-z]:)?\//.test(wanted) && !wanted.toLowerCase().startsWith(root.toLowerCase() + '/'));
}

export function isExpected({ file, title = '', message = '' }) {
  if (missingOutsideApp(file, message.split('\n')[0])) return true;
  if (MISSING.test(message) && MONOREPO_PATH.test(message.split('\n')[0])) return true;
  return NEEDS_MONOREPO.some(k => file.endsWith(k.file) && (!k.test || title.includes(k.test)));
}

export function readReports(reports) {
  const failures = []; let passed = 0;
  for (const r of reports) for (const suite of r.testResults ?? []) {
    const file = suite.name.replace(/\\/g, '/');
    const cases = suite.assertionResults ?? [];
    passed += cases.filter(c => c.status === 'passed').length;
    const failed = cases.filter(c => c.status === 'failed');
    for (const c of failed) failures.push({ file, title: c.fullName ?? c.title, message: (c.failureMessages ?? []).join('\n') });
    if (suite.status === 'failed' && !failed.length) failures.push({ file, title: '(the file did not load)', message: suite.message ?? '' });
  }
  return { passed, failures };
}

function main(paths) {
  const { passed, failures } = readReports(paths.map(p => JSON.parse(readFileSync(p, 'utf8'))));
  const real = failures.filter(f => !isExpected(f));
  console.log(`unit tests: ${passed} passed, ${failures.length - real.length} need the monorepo (expected here), ${real.length} real failures`);
  for (const f of real) console.log(`  FAIL ${f.file.split('/').pop()} > ${f.title}\n       ${f.message.split('\n')[0].slice(0, 200)}`);
  if (!passed) { console.log('  no test passed: the run itself is broken'); process.exit(1); }
  if (real.length) process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
