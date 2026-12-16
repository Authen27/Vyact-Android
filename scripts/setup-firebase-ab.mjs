// A/B testing for the Android app: Firebase Remote Config (the values an experiment changes) + Firebase Analytics (what
// it is measured by), owner decision 16 Dec 2026. Firebase A/B Testing runs the experiments in the console.
//
// Analytics here is product analytics only, never advertising, so the manifest pins Google's defaults OFF for anything
// about ads, and strips the advertising-ID permission the SDK would otherwise merge in:
//   • google_analytics_adid_collection_enabled=false: no advertising ID;
//   • google_analytics_default_allow_ad_storage / ad_user_data / ad_personalization_signals=false (Consent Mode v2);
//   • google_analytics_default_allow_analytics_storage=true: the app's own usage analytics (the Android app has
//     usage analytics on through its app permissions, as the web app's GA4 does there);
//   • <uses-permission com.google.android.gms.permission.AD_ID tools:node="remove">.
// The guard refuses a manifest that turns any ad default on.
//
// The plugins (@capacitor-firebase/analytics, @capacitor-firebase/remote-config) are installed by install-capacitor.mjs
// only when the build has Firebase's config, so this runs only then too (same check as setup-crashlytics.mjs).
//
// Run after setup-native-push.mjs (repo root):  node scripts/setup-firebase-ab.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CONFIG = 'android/app/google-services.json';
const MANIFEST = 'android/app/src/main/AndroidManifest.xml';
const TOOLS_NS = 'xmlns:tools="http://schemas.android.com/tools"';
export const AD_ID = 'com.google.android.gms.permission.AD_ID';

/** Meta-data the manifest must carry, and the only value each may have. */
export const DEFAULTS = {
  google_analytics_adid_collection_enabled: 'false',
  google_analytics_default_allow_ad_storage: 'false',
  google_analytics_default_allow_ad_user_data: 'false',
  google_analytics_default_allow_ad_personalization_signals: 'false',
  google_analytics_default_allow_analytics_storage: 'true',
};

export function plan({ configExists }) {
  return configExists ? { configure: true } : { skip: true };
}

/** The manifest with the ad defaults pinned and AD_ID stripped. Idempotent; refuses a manifest that turns an ad default on. */
export function withPrivacyDefaults(xml) {
  let out = xml;
  if (!out.includes(TOOLS_NS)) {
    if (!/<manifest\b/.test(out)) throw new Error('AndroidManifest.xml has no <manifest> element');
    out = out.replace(/<manifest\b/, `<manifest ${TOOLS_NS}`);
  }
  const missing = [];
  for (const [name, want] of Object.entries(DEFAULTS)) {
    const m = out.match(new RegExp(`android:name="${name}"\\s+android:value="([^"]*)"`));
    if (m) {
      if (m[1] !== want) throw new Error(`the manifest sets ${name}="${m[1]}"; it must be "${want}" (no advertising use of Analytics)`);
    } else missing.push(`        <meta-data android:name="${name}" android:value="${want}" />`);
  }
  if (missing.length) {
    const at = out.lastIndexOf('</application>');
    if (at < 0) throw new Error('AndroidManifest.xml has no </application>');
    out = `${out.slice(0, at)}${missing.join('\n')}\n    ${out.slice(at)}`;
  }
  if (!out.includes(`android:name="${AD_ID}" tools:node="remove"`)) {
    const at = out.indexOf('<application');
    if (at < 0) throw new Error('AndroidManifest.xml has no <application>');
    out = `${out.slice(0, at)}<uses-permission android:name="${AD_ID}" tools:node="remove" />\n    ${out.slice(at)}`;
  }
  return out;
}

function main() {
  if (plan({ configExists: existsSync(CONFIG) }).skip) {
    console.log('::notice title=A/B testing not built in::No android/app/google-services.json (no GOOGLE_SERVICES_JSON_BASE64 secret), so no Analytics or Remote Config. The app uses each experiment\'s default.');
    return;
  }
  try {
    writeFileSync(MANIFEST, withPrivacyDefaults(readFileSync(MANIFEST, 'utf8')));
  } catch (e) {
    console.error(`::error title=A/B testing::${e.message}`);
    process.exit(1);
  }
  console.log('A/B testing built in: Remote Config + Analytics, with no advertising ID and every ad default off.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
