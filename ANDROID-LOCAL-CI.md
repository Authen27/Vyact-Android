# Building, testing and signing Vyact Android on this machine

Owner rules: every CI check runs here **before** any push (22 Dec 2026), and Android work uses **no GitHub Actions
minutes** (24 Dec 2026). The three commands below replace `android-apk.yml` and `android-release.yml`.

## A release, start to finish

```bash
# 1. Build and check. Firebase's config is the owner's private copy, outside the repo.
GOOGLE_SERVICES_JSON=/path/outside/the/repo/google-services.json bash scripts/local-ci.sh --version-code <N>
# 2. Test what was built, on an emulator.
bash scripts/local-emulator.sh
# 3. The owner signs it (asks for the upload-keystore password; it is not shown, saved or passed to anyone).
node scripts/sign-release.mjs --previous <an .aab Play already accepted>
```

`<N>` is the versionCode: the owner chooses it, and it must exceed the last Play upload. The signed bundle lands in
`~/.android-toolchain/out/app-release.aab`, with `mapping.txt` beside it (keep that: it makes release crashes readable).

## What each part covers

| | CI job it replaces | Checks |
|---|---|---|
| `local-ci.sh` | build · release | overlay guard, script tests, workflow YAML, SMS parser parity, `tsc`, unit tests, web build, Android project, icon and splash, R1–R6 patches, debug APK, R8 bundle and APK, `verify-android-r8.mjs`, and **no SMS or advertising ID in the Play bundle** |
| `local-emulator.sh` | smoke-test · r8-smoke-test · ui-validation | launch, crash and JS-error gates for the debug **and** the R8 build, Pip's gateway, Google sign-in and its return, bank messages, 14 screens at five widths, motion, Back |
| `sign-release.mjs` | the signing step | signs bundle and APK, verifies both, and refuses a key that isn't the one Play knows |

Run one part of the emulator list with its name, e.g. `bash scripts/local-emulator.sh boot sso stop`. Screenshots, logs
and contact sheets land in `out/evidence`: **look at them**, not only at the PASS lines. A green check has hidden a
broken launch before (0.7's "Alarms & reminders" screen).

Not covered by any script, here or in CI: a real Google account, a real bank's messages, and a real lock screen.

## Unit tests in this repo

The fork is upstream's `react/` folder on its own, so suites that read the monorepo around it (`supabase/`, `admin/`)
can't run here. `vitest-fork-gate.mjs` accepts exactly that reason; any other failure stops the run.

## Toolchain (one-time, no admin rights)

Under `%USERPROFILE%\.android-toolchain`: Temurin JDK 21 (the same as CI) and the Android SDK (`cmdline-tools`,
`platform-tools`, `emulator`, `platforms;android-36`, `build-tools;36.0.0`, `system-images;android-35;google_apis;x86_64`).
The emulator needs Windows Hypervisor Platform: `sdk/emulator/emulator.exe -accel-check` must say "usable".

## Gotchas on this machine

- **"Unable to establish loopback connection"** from Gradle: the JDK can't create its wake-up socket in the default temp
  folder. The scripts point `-Djdk.net.unixdomain.tmpdir` at `~/.android-toolchain/tmp`.
- **Memory:** 16 GB, shared. Don't run Gradle, the emulator and another project's test suite together; tests with tight
  timeouts then fail for no reason.
- **Git Bash rewrites `/sdcard/…`** into a Windows path. `local-emulator.sh` turns that off; do the same in a new script.
- **Animations:** they are off for the checks and on for the motion clips, because a WebView reads "off" as reduce motion.
