// Signs the Play build made by scripts/local-ci.sh with the upload key, on this machine, so a release needs no GitHub
// Actions run and the key never leaves it. The OWNER runs it: it asks for the keystore password at a prompt that shows
// nothing, hands it to Java's own signing tools through their environment, and keeps it nowhere.
//
//   node scripts/sign-release.mjs [--in <local-ci out folder>] [--keystore <upload.keystore>] [--previous <signed .aab>]
//
// Defaults: --in ~/.android-toolchain/out · --keystore ../vyact-keystore/upload.keystore (next to the repo folder).
// --previous: an .aab Play already accepted; the new one must carry the same certificate, or Play refuses it.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const die = (m) => { console.error(`\nNOT SIGNED: ${m}`); process.exit(1); };
const T = process.env.ANDROID_TOOLCHAIN ?? join(homedir(), '.android-toolchain');
const IN = resolve(arg('--in', join(T, 'out')));
const KEYSTORE = resolve(arg('--keystore', '../vyact-keystore/upload.keystore'));
const PREVIOUS = arg('--previous', '');
const exe = process.platform === 'win32' ? '.exe' : '';

const jdkDir = readdirSync(T).find((d) => d.startsWith('jdk-21')) ?? die(`no JDK 21 under ${T}`);
const jdk = (tool) => join(T, jdkDir, 'bin', tool + exe);
const bt = join(T, 'sdk', 'build-tools', readdirSync(join(T, 'sdk', 'build-tools')).sort().at(-1));
const aab = join(IN, 'app-release-unsigned.aab'), apk = join(IN, 'app-release-unsigned.apk');
for (const f of [aab, apk, KEYSTORE]) if (!existsSync(f)) die(`${f} is missing`);

function askHidden(question) {
  return new Promise((done) => {
    if (!process.stdin.isTTY) die('run this in a terminal: it asks for the keystore password');
    process.stdout.write(question);
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    let typed = '';
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off('data', onData); process.stdout.write('\n'); return done(typed); }
        if (c === '\u0003') { process.stdout.write('\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') typed = typed.slice(0, -1); else typed += c;
      }
    };
    process.stdin.on('data', onData);
  });
}

const env = { ...process.env }; delete env.JAVA_TOOL_OPTIONS;
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', env });
/** The signing certificate's SHA-256, used only to compare: it is never printed. */
const certOf = (file) => /SHA-?256:\s*([0-9A-F:]{95})/i.exec(run(jdk('keytool'), ['-printcert', '-jarfile', file]).stdout ?? '')?.[1]?.toUpperCase();

// Already in the environment only when a test signs with a throwaway key.
env.VYACT_KS_PASS ??= await askHidden('Upload keystore password (nothing is shown or saved): ');
const list = run(jdk('keytool'), ['-list', '-keystore', KEYSTORE, '-storepass:env', 'VYACT_KS_PASS']);
if (list.status !== 0) die('that password does not open the keystore. Nothing was changed; run it again.');
const alias = [...list.stdout.matchAll(/^([^,\n]+), .*PrivateKeyEntry/gm)].map((m) => m[1]);
if (alias.length !== 1) die(`expected one key in the keystore, found ${alias.length}`);

const outAab = join(IN, 'app-release.aab'), outApk = join(IN, 'app-release.apk'), aligned = join(IN, 'aligned.apk');
const sign = run(jdk('jarsigner'), ['-keystore', KEYSTORE, '-storepass:env', 'VYACT_KS_PASS', '-keypass:env', 'VYACT_KS_PASS',
  '-sigalg', 'SHA256withRSA', '-digestalg', 'SHA-256', '-signedjar', outAab, aab, alias[0]]);
if (sign.status !== 0) die(`the bundle: ${(sign.stdout + sign.stderr).split('\n').find((l) => /error/i.test(l)) ?? 'jarsigner failed'}`);
if (run(jdk('jarsigner'), ['-verify', outAab]).status !== 0) die('the signed bundle does not verify');

execFileSync(join(bt, 'zipalign' + exe), ['-f', '-p', '4', apk, aligned]);
const sa = run(jdk('java'), ['-jar', join(bt, 'lib', 'apksigner.jar'), 'sign', '--ks', KEYSTORE, '--ks-key-alias', alias[0], '--ks-pass', 'env:VYACT_KS_PASS', '--key-pass', 'env:VYACT_KS_PASS', '--out', outApk, aligned]);
rmSync(aligned, { force: true }); rmSync(outApk + '.idsig', { force: true });
if (sa.status !== 0) die('the APK: apksigner failed');
delete env.VYACT_KS_PASS;

if (PREVIOUS) {
  const a = certOf(outAab), b = certOf(resolve(PREVIOUS));
  if (!a || !b) die('could not read a certificate to compare');
  if (a !== b) die('this key is NOT the one that signed the previous Play build. Play would refuse the upload.');
  console.log('Same upload key as the previous Play build: yes');
}
const sha = createHash('sha256').update(readFileSync(outAab)).digest('hex');
console.log(`\nSIGNED\n  Upload to Play:  ${outAab}  (${(readFileSync(outAab).length / 1048576).toFixed(2)} MB)\n  For your phone:  ${outApk}\n  Bundle SHA-256:  ${sha}`);
