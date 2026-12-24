// Installs Capacitor and its plugins at the exact versions in android-toolchain.json ("capacitor").
//
// Every CI job that builds the app runs this (android-apk.yml twice, android-release.yml once), so one file decides
// what goes into a build. The Firebase plugins (push, Analytics, Remote Config) install only when the build has
// Firebase's config: without google-services.json their native code would crash the app at start.
//
// Usage (repo root):  node scripts/install-capacitor.mjs            (reads GOOGLE_SERVICES_JSON_BASE64 from the env)
//                     node scripts/install-capacitor.mjs --artwork  (the icon and splash tools only)
//                     node scripts/install-capacitor.mjs --dry-run  (prints the npm commands)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The npm arguments for one build. Throws on a missing or unpinned entry. */
export function plan(capacitor, { withFirebase }) {
  if (!capacitor || !capacitor.always || !capacitor.dev) throw new Error('android-toolchain.json has no "capacitor" block with "always" and "dev"');
  const spec = (map) => Object.entries(map ?? {}).map(([name, version]) => {
    if (!/^\d+\.\d+\.\d+$/.test(String(version))) throw new Error(`${name} is not pinned to an exact version ("${version}")`);
    return `${name}@${version}`;
  });
  const runtime = [...spec(capacitor.always), ...(withFirebase ? spec(capacitor.withFirebase) : [])];
  return {
    runtime: ['install', '--no-audit', '--no-fund', ...runtime],
    dev: ['install', '--no-audit', '--no-fund', '-D', ...spec(capacitor.dev)],
    artwork: ['install', '--no-audit', '--no-fund', '-D', ...spec(capacitor.artwork)],
  };
}

function main() {
  const { capacitor } = JSON.parse(readFileSync('android-toolchain.json', 'utf8'));
  const withFirebase = Boolean(process.env.GOOGLE_SERVICES_JSON_BASE64);
  const p = plan(capacitor, { withFirebase });
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const artwork = process.argv.includes('--artwork');
  for (const args of artwork ? [p.artwork] : [p.runtime, p.dev]) {
    console.log(`npm ${args.join(' ')}`);
    if (!process.argv.includes('--dry-run')) execFileSync(npm, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  }
  if (artwork) return;
  console.log(withFirebase ? 'Firebase plugins included (push, Analytics, Remote Config).' : 'No Firebase config: push, Analytics and Remote Config are not built in.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
