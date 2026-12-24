// node --test scripts/setup-firebase-ab.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withPrivacyDefaults, plan, DEFAULTS, AD_ID } from './setup-firebase-ab.mjs';

const MANIFEST = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="Vyact">
        <activity android:name=".MainActivity" />
    </application>
    <uses-permission android:name="android.permission.INTERNET" />
</manifest>`;

test('without Firebase config nothing is built in', () => {
  assert.deepEqual(plan({ configExists: false }), { skip: true });
  assert.deepEqual(plan({ configExists: true }), { configure: true });
});

test('every ad default is pinned off, analytics storage on, and AD_ID is stripped', () => {
  const out = withPrivacyDefaults(MANIFEST);
  for (const [name, v] of Object.entries(DEFAULTS)) assert.match(out, new RegExp(`android:name="${name}"\\s+android:value="${v}"`));
  assert.match(out, new RegExp(`<uses-permission android:name="${AD_ID}" tools:node="remove" />`));
  assert.match(out, /<manifest xmlns:tools="http:\/\/schemas.android.com\/tools"/);
  assert.ok(out.indexOf('google_analytics_adid_collection_enabled') < out.indexOf('</application>'));
});

test('idempotent', () => {
  const once = withPrivacyDefaults(MANIFEST);
  assert.equal(withPrivacyDefaults(once), once);
});

test('a manifest that turns an ad default on is refused', () => {
  const bad = MANIFEST.replace('</application>',
    '<meta-data android:name="google_analytics_adid_collection_enabled" android:value="true" />\n</application>');
  assert.throws(() => withPrivacyDefaults(bad), /must be "false"/);
});
