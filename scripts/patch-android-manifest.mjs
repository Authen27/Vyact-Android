// Patches the CI-generated AndroidManifest.xml (Capacitor regenerates android/ on every build, so this runs after
// `cap sync`). Runs in EVERY build, the Play bundle included. Idempotent, and fails loudly on an unexpected manifest
// (a malformed one would otherwise fail the Gradle build with a vague error).
//
//   1. vyact:// deep links on MainActivity: the OAuth return (vyact://auth-callback), widgets, notifications.
//   2. Share to Vyact (16 Dec 2026): MainActivity takes ACTION_SEND text/plain, so "Share → Vyact" from a bank's SMS
//      app, a browser or a receipt app opens Pip with the text in the box (MainActivity.java turns the share into
//      vyact://open/chat?text=…, the web app's own share target: Chat.tsx reads title/text/url). Nothing is sent or
//      saved until the person does it.
//   3. Predictive back (Android 13+): android:enableOnBackInvokedCallback="true", so the system animates the back
//      gesture (back to the home screen from the first page). Capacitor handles back through the
//      OnBackPressedDispatcher, which this keeps working.
//
// Usage (repo root):  node scripts/patch-android-manifest.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MANIFEST = 'android/app/src/main/AndroidManifest.xml';
export const SCHEME = 'vyact';

const VIEW_FILTER = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${SCHEME}" />
            </intent-filter>
`;

const SHARE_FILTER = `
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
            </intent-filter>
`;

/** Inserts a block just before MainActivity's closing tag (the first </activity> in a Capacitor manifest). */
function beforeFirstActivityEnd(xml, block) {
  const idx = xml.indexOf('</activity>');
  if (idx === -1) throw new Error('no </activity> in AndroidManifest.xml');
  return xml.slice(0, idx) + block + '        ' + xml.slice(idx);
}

/** The manifest with all three registrations. Idempotent. */
export function patchManifest(xml) {
  let out = xml;
  if (!out.includes(`android:scheme="${SCHEME}"`)) out = beforeFirstActivityEnd(out, VIEW_FILTER);
  if (!out.includes('android.intent.action.SEND')) out = beforeFirstActivityEnd(out, SHARE_FILTER);
  if (!/android:enableOnBackInvokedCallback=/.test(out)) {
    if (!/<application\b/.test(out)) throw new Error('no <application> in AndroidManifest.xml');
    out = out.replace(/<application\b/, '<application android:enableOnBackInvokedCallback="true"');
  }
  return out;
}

function main() {
  try {
    writeFileSync(MANIFEST, patchManifest(readFileSync(MANIFEST, 'utf8')));
  } catch (e) {
    console.error(`::error title=AndroidManifest::${e.message} (${MANIFEST})`);
    process.exit(1);
  }
  console.log(`AndroidManifest: ${SCHEME}:// deep links, Share to Vyact (text) and predictive back registered.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
