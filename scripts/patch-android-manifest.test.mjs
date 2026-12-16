// node --test scripts/patch-android-manifest.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patchManifest } from './patch-android-manifest.mjs';

const MANIFEST = `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="Vyact">
        <activity android:name=".MainActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
        <receiver android:name=".ExpenseWidgetProvider" />
    </application>
</manifest>`;

const activity = (xml) => xml.slice(xml.indexOf('<activity'), xml.indexOf('</activity>'));

test('MainActivity takes vyact:// links and shared text; nothing else does', () => {
  const out = patchManifest(MANIFEST);
  assert.match(activity(out), /android:scheme="vyact"/);
  assert.match(activity(out), /android\.intent\.action\.SEND[\s\S]*android:mimeType="text\/plain"/);
  assert.equal((out.match(/android\.intent\.action\.SEND/g) ?? []).length, 1);
  assert.doesNotMatch(out.slice(out.indexOf('</activity>')), /intent\.action\.SEND/);
});

test('shares text only: never images, files or every type', () => {
  const out = patchManifest(MANIFEST);
  assert.doesNotMatch(out, /mimeType="(\*\/\*|image\/|application\/)/);
});

test('predictive back is on for the whole app', () => {
  assert.match(patchManifest(MANIFEST), /<application android:enableOnBackInvokedCallback="true" android:label="Vyact">/);
});

test('idempotent', () => {
  const once = patchManifest(MANIFEST);
  assert.equal(patchManifest(once), once);
});

test('an unexpected manifest fails loudly', () => {
  assert.throws(() => patchManifest('<manifest><application/></manifest>'), /no <\/activity>/);
});
