// node --test scripts/vitest-fork-gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isExpected, readReports } from './vitest-fork-gate.mjs';

test('a suite that needs the monorepo around the app is expected to fail here', () => {
  assert.ok(isExpected({ file: 'a.test.ts', message: "Error: Cannot find module '/supabase/functions/web-push/index' imported from C:/x/a.test.ts" }));
  assert.ok(isExpected({ file: 'a.test.ts', message: "Error: ENOENT: no such file or directory, open 'C:\\x\\supabase\\migrations\\1.sql'" }));
  assert.ok(isExpected({ file: 'a.test.ts', message: "Error: Cannot find module '../../../../supabase/functions/_shared/agent/router' imported from a" }));
  assert.ok(isExpected({ file: 'x/migrationReplaySql.test.ts', title: 'Q2-RP-001', message: 'Error: the replay did not finish' }));
});

test('a file outside the app folder is the monorepo root; one inside it is a real failure', () => {
  const file = 'C:/t/work/src/lib/__tests__/a.test.ts';
  assert.ok(isExpected({ file, message: "Error: ENOENT: no such file or directory, open 'C:\\t\\DEPLOY.md'" }));
  assert.ok(!isExpected({ file, message: "Error: ENOENT: no such file or directory, open 'C:\\t\\work\\CHANGELOG.md'" }));
  assert.ok(!isExpected({ file, message: "AssertionError: ENOENT in 'C:/t/DEPLOY.md'" }));
});

test('anything else is a real failure', () => {
  assert.ok(!isExpected({ file: 'a.test.ts', message: 'AssertionError: expected 1 to be 2' }));
  assert.ok(!isExpected({ file: 'a.test.ts', message: "Error: Cannot find module '@capacitor/app' imported from C:/x/src/lib/native.ts" }));
  assert.ok(!isExpected({ file: 'a.test.ts', message: "Error: ENOENT: no such file or directory, open 'C:/x/src/lib/gone.ts'" }));
  assert.ok(!isExpected({ file: 'q5AppCorrectness.test.ts', title: 'Q5-002 · amounts', message: 'AssertionError: x' }));
  // A real assertion whose text merely mentions a server folder is still real.
  assert.ok(!isExpected({ file: 'a.test.ts', message: "AssertionError: expected 'supabase/functions/x' to be 'y'" }));
});

test('a file that does not load counts as a failure', () => {
  const r = readReports([{ testResults: [{ name: 'C:\\x\\b.test.ts', status: 'failed', message: 'SyntaxError: bad', assertionResults: [] }] }]);
  assert.equal(r.failures.length, 1);
  assert.ok(!isExpected(r.failures[0]));
});
