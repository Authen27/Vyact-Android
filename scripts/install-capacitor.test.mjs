// node --test scripts/install-capacitor.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plan } from './install-capacitor.mjs';

const { capacitor } = JSON.parse(readFileSync(new URL('../android-toolchain.json', import.meta.url), 'utf8'));

test('every Capacitor package is pinned to an exact 8.x version, core, android and cli alike', () => {
  const all = { ...capacitor.always, ...capacitor.withFirebase, ...capacitor.dev };
  for (const [name, v] of Object.entries(all)) assert.match(v, /^8\.\d+\.\d+$/, `${name} ${v}`);
  assert.equal(capacitor.always['@capacitor/core'], capacitor.always['@capacitor/android']);
  assert.equal(capacitor.always['@capacitor/core'], capacitor.dev['@capacitor/cli']);
});

test('the plugins the web app reaches for are always built in (Haptics, InAppReview)', () => {
  const p = plan(capacitor, { withFirebase: false });
  assert.ok(p.runtime.some((a) => a.startsWith('@capacitor/haptics@')));
  assert.ok(p.runtime.some((a) => a.startsWith('@capacitor-community/in-app-review@')));
});

test('Firebase plugins install only with Firebase config', () => {
  const without = plan(capacitor, { withFirebase: false }).runtime.join(' ');
  const withIt = plan(capacitor, { withFirebase: true }).runtime.join(' ');
  for (const name of ['@capacitor/push-notifications', '@capacitor-firebase/analytics', '@capacitor-firebase/remote-config']) {
    assert.ok(!without.includes(name), `${name} without config`);
    assert.ok(withIt.includes(name), `${name} with config`);
  }
});

test('an unpinned entry is refused', () => {
  assert.throws(() => plan({ always: { '@capacitor/core': 'latest' }, dev: {} }, { withFirebase: false }), /not pinned/);
  assert.throws(() => plan({ always: { '@capacitor/core': '^8.7.1' }, dev: {} }, { withFirebase: false }), /not pinned/);
});

test('the icon and splash tools are pinned too, and stay out of the app install', () => {
  const p = plan(capacitor, { withFirebase: true });
  for (const name of ['@capacitor/assets', 'sharp']) {
    assert.ok(p.artwork.some((a) => new RegExp('^' + name + '@\\d+\\.\\d+\\.\\d+$').test(a)), name);
    assert.ok(![...p.runtime, ...p.dev].some((a) => a.startsWith(name + '@')), name);
  }
});
