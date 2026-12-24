#!/usr/bin/env bash
# Local CI, part 1: everything android-release.yml and android-apk.yml check that needs no device (owner rule,
# 22 Dec 2026: validate here BEFORE any push; GitHub Actions only confirms). Part 2 is scripts/local-emulator.sh.
#
#   bash scripts/local-ci.sh [--version-code N] [--out DIR] [--no-tests] [--no-play] [--no-ui]
#
# Set GOOGLE_SERVICES_JSON=<path outside the repo> to build Firebase in (push, crash reports, A/B testing), as the
# release workflow does with its secret. Without it those features are left out, on purpose.
#
# What lands in --out (default: ~/.android-toolchain/out):
#   app-release-unsigned.aab / .apk   the Play build (R8). Sign it with scripts/sign-release.mjs.
#   app-debug.apk                     the same web bundle, debuggable (smoke test, Pip probe, Google sign-in)
#   app-ui-sms.apk                    local-only bundle + bank messages: TESTS ONLY, never Play
#   mapping.txt                       R8 mapping, to read release crash reports
#
# Toolchain: JDK 21 + Android SDK under ~/.android-toolchain (ANDROID-LOCAL-CI.md). Works in a clean copy of the
# tracked files plus uncommitted edits, so the result matches a fresh CI checkout. Run it outside any agent sandbox:
# Gradle needs real loopback networking.
set -euo pipefail

VERSION_CODE=1; OUT=""; TESTS=1; PLAY=1; UI=1
while [ $# -gt 0 ]; do case "$1" in
  --version-code) VERSION_CODE="$2"; shift 2 ;;
  --out) OUT="$2"; shift 2 ;;
  --no-tests) TESTS=0; shift ;;
  --no-play) PLAY=0; shift ;;
  --no-ui) UI=0; shift ;;
  *) echo "unknown option $1"; exit 2 ;;
esac; done

unix() { cygpath -u "$1" 2>/dev/null || echo "$1"; }
native() { cygpath -m "$1" 2>/dev/null || echo "$1"; }
T="$(unix "${ANDROID_TOOLCHAIN:-$HOME/.android-toolchain}")"
JDK="$(ls -d "$T"/jdk-21* 2>/dev/null | head -1 || true)"
[ -n "$JDK" ] && [ -d "$T/sdk/platforms" ] || { echo "No JDK 21 / Android SDK under $T (see ANDROID-LOCAL-CI.md)"; exit 1; }
export JAVA_HOME="$(native "$JDK")" ANDROID_HOME="$(native "$T/sdk")" ANDROID_SDK_ROOT="$(native "$T/sdk")"
export PATH="$JDK/bin:$T/sdk/platform-tools:$PATH"
# On this managed Windows host the JDK can't create its wake-up socket in the default temp folder, and Gradle dies with
# "Unable to establish loopback connection". A socket folder under the toolchain fixes it.
mkdir -p "$T/tmp"
export JAVA_TOOL_OPTIONS="-Djdk.net.unixdomain.tmpdir=$(native "$T/tmp")"

SRC="$(git rev-parse --show-toplevel)"; SRC="$(unix "$SRC")"
WORK="$(unix "${LOCAL_CI_DIR:-$T/work}")"
OUT="$(unix "${OUT:-$T/out}")"
mkdir -p "$WORK" "$OUT"
step() { printf '\n== [%s] %s\n' "$(date +%H:%M:%S)" "$*"; }
yaml() { node -e "const y=(()=>{for(const p of ['js-yaml','../_vyact-android/node_modules/js-yaml']){try{return require(p)}catch{}}throw new Error('js-yaml not found')})(); y.load(require('fs').readFileSync(process.argv[1],'utf8'))" "$1"; }

step "Repo checks"
cd "$SRC"
node scripts/check-overlay-registered.mjs
node --test scripts/*.test.mjs > "$OUT/script-tests.log" 2>&1 || { grep -E "^not ok|# fail" "$OUT/script-tests.log"; exit 1; }
grep -E "^# (pass|fail)" "$OUT/script-tests.log" | tr '\n' ' '; echo
for w in .github/workflows/*.yml; do yaml "$w"; done; echo "workflows parse"
rm -rf "$T/tmp/smsparse"
(unset JAVA_TOOL_OPTIONS; javac -encoding UTF-8 -d "$(native "$T/tmp/smsparse")" native/sms/android/app/src/main/java/com/vyact/app/SmsLeanParser.java native/tools/SmsParityCheck.java
 java -cp "$(native "$T/tmp/smsparse")" com.vyact.app.SmsParityCheck native/sms-fixtures.tsv)

step "Clean copy -> $WORK"
FIREBASE=""
if [ -n "${GOOGLE_SERVICES_JSON:-}" ]; then
  [ -f "$GOOGLE_SERVICES_JSON" ] || { echo "GOOGLE_SERVICES_JSON does not exist"; exit 1; }
  export GOOGLE_SERVICES_JSON_BASE64="$(base64 -w0 "$GOOGLE_SERVICES_JSON")"; FIREBASE=1
fi
STAMP="$(cat package-lock.json android-toolchain.json scripts/install-capacitor.mjs | sha1sum | cut -c1-16)${FIREBASE:+-firebase}"
KEEP="$([ "$(cat "$WORK/.deps" 2>/dev/null || true)" = "$STAMP" ] && echo node_modules || echo "-none-")"
find "$WORK" -mindepth 1 -maxdepth 1 ! -name "$KEEP" -exec rm -rf {} +
git ls-files -z --cached --others --exclude-standard | tar --null -T - -cf - | tar -xf - -C "$WORK"
cd "$WORK"
if [ "$KEEP" = "-none-" ]; then npm ci --no-audit --no-fund --loglevel=error; fi
node scripts/install-capacitor.mjs > "$OUT/install-capacitor.log" 2>&1 || { tail -20 "$OUT/install-capacitor.log"; exit 1; }
grep -E "Firebase" "$OUT/install-capacitor.log" || true
node scripts/install-capacitor.mjs --artwork >> "$OUT/install-capacitor.log" 2>&1 || { tail -20 "$OUT/install-capacitor.log"; exit 1; }
printf '%s' "$STAMP" > .deps

if [ "$TESTS" = 1 ]; then
  step "Type-check"
  npx tsc --noEmit
  step "Unit tests (3 shards)"
  # Suites that read the monorepo around the app (supabase/, admin/) can't run in the fork; any OTHER failure stops the run.
  pids=(); for i in 1 2 3; do npx vitest run --shard=$i/3 --maxWorkers=2 --reporter=json --outputFile="$(native "$OUT/vitest-$i.json")" > "$OUT/vitest-$i.log" 2>&1 & pids+=($!); done
  for p in "${pids[@]}"; do wait "$p" || true; done
  node scripts/vitest-fork-gate.mjs "$(native "$OUT")"/vitest-{1,2,3}.json
fi

android_project() { # <web bundle already in dist/>
  rm -rf android; npx cap add android > "$OUT/cap.log" 2>&1 || { tail -20 "$OUT/cap.log"; exit 1; }
  npx cap sync android >> "$OUT/cap.log" 2>&1 || { tail -20 "$OUT/cap.log"; exit 1; }
  node scripts/inject-android-native.mjs
  node scripts/patch-android-manifest.mjs
  node scripts/setup-native-push.mjs
  node scripts/setup-crashlytics.mjs
  node scripts/setup-firebase-ab.mjs
}
artwork() { # launcher icon + splash, from assets-src/
  node scripts/gen-assets.mjs > "$OUT/assets.log" 2>&1 && npx capacitor-assets generate --android --assetPath assets >> "$OUT/assets.log" 2>&1 || { tail -20 "$OUT/assets.log"; exit 1; }
  echo "launcher icon + splash generated"
}
gradle() { (cd android && printf 'sdk.dir=%s\n' "$ANDROID_HOME" > local.properties && ./gradlew --no-daemon --console=plain "$@"); }
fail_log() { grep -A8 "What went wrong" "$1" | head -20; exit 1; }

if [ "$PLAY" = 1 ]; then
  step "Web bundle (production)"
  npm run build > "$OUT/web-build.log" 2>&1 || { tail -30 "$OUT/web-build.log"; exit 1; }
  grep -E "Entry chunk|source maps" "$OUT/web-build.log"

  step "Android project (Play) + artwork + R1-R5"
  android_project; artwork
  node scripts/patch-build-gradle.mjs
  node scripts/set-android-version.mjs "$VERSION_CODE"

  step "Gradle: debug APK, release bundle (R8), release APK"
  gradle assembleDebug bundleRelease assembleRelease > "$OUT/gradle-play.log" 2>&1 || fail_log "$OUT/gradle-play.log"
  node scripts/verify-android-r8.mjs
  AAB=android/app/build/outputs/bundle/release/app-release.aab
  cp "$AAB" "$OUT/app-release-unsigned.aab"
  cp android/app/build/outputs/apk/release/app-release-unsigned.apk "$OUT/"
  cp android/app/build/outputs/apk/debug/app-debug.apk "$OUT/"
  cp android/app/build/outputs/mapping/release/mapping.txt "$OUT/"
  # Hard rule 4: Play never gets SMS, nor the advertising ID.
  if unzip -p "$AAB" base/manifest/AndroidManifest.xml | grep -aqE "RECEIVE_SMS|READ_SMS|gms.permission.AD_ID"; then echo "FAIL: the Play bundle asks for SMS or the advertising ID"; exit 1; fi
  echo "Play bundle: no SMS permission, no advertising ID"
fi

if [ "$UI" = 1 ]; then
  step "Test build: local-only bundle + bank messages (never Play)"
  npx vite build --mode test > "$OUT/web-test-build.log" 2>&1 || { tail -30 "$OUT/web-test-build.log"; exit 1; }
  android_project; artwork
  node scripts/patch-android-sms.mjs
  gradle assembleDebug > "$OUT/gradle-ui.log" 2>&1 || fail_log "$OUT/gradle-ui.log"
  cp android/app/build/outputs/apk/debug/app-debug.apk "$OUT/app-ui-sms.apk"
fi

step "Done"
ls -la "$OUT"/*.apk "$OUT"/*.aab 2>/dev/null | awk '{print $5, $NF}'
echo "LOCAL CI PASSED${FIREBASE:+ (with Firebase)}. Next: bash scripts/local-emulator.sh"
