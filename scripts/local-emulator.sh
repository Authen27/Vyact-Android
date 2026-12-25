#!/usr/bin/env bash
# Local CI, part 2: every emulator job of android-apk.yml and android-release.yml, on this machine (no Actions minutes).
# Run scripts/local-ci.sh first; this tests what it left in --out.
#
#   bash scripts/local-emulator.sh [--out DIR] [boot|smoke|r8|sso|ui|sms|audit|motion|stop ...]
#
# With no names it runs them all: boot, smoke, r8, sso, ui, sms, audit, motion, stop.
#   smoke   the debug build launches, stays in front, no crash, no JS error, Pip's gateway reachable
#   r8      the RELEASE code (R8) does the same; signed with a throwaway debug key, only to install it here
#   sso     Google sign-in opens and returns (sso-emulator-test.sh)
#   ui/sms/audit/motion   the local-only test build: chrome, bank messages, five screen widths, real motion + Back
# Evidence (screenshots, logs, contact sheets) lands in --out/evidence. Exit 1 if a gate fails.
set -uo pipefail

unix() { cygpath -u "$1" 2>/dev/null || echo "$1"; }
native() { cygpath -m "$1" 2>/dev/null || echo "$1"; }
T="$(unix "${ANDROID_TOOLCHAIN:-$HOME/.android-toolchain}")"
OUT="$T/out"; STEPS=()
while [ $# -gt 0 ]; do case "$1" in --out) OUT="$(unix "$2")"; shift 2 ;; *) STEPS+=("$1"); shift ;; esac; done
[ ${#STEPS[@]} -gt 0 ] || STEPS=(boot smoke r8 sso ui sms audit motion stop)

JDK="$(ls -d "$T"/jdk-21* | head -1)"
export JAVA_HOME="$(native "$JDK")" ANDROID_HOME="$(native "$T/sdk")" ANDROID_SDK_ROOT="$(native "$T/sdk")" ANDROID_AVD_HOME="$(native "$T/avd")"
export JAVA_TOOL_OPTIONS="-Djdk.net.unixdomain.tmpdir=$(native "$T/tmp")"
export PATH="$JDK/bin:$T/sdk/platform-tools:$PATH"
IMAGE="${VYACT_SYSTEM_IMAGE:-system-images;android-35;google_apis;x86_64}"
AVD=vyact-ci
PKG=com.vyact.app
REPO="$(unix "$(git rev-parse --show-toplevel)")"
EV="$OUT/evidence"; mkdir -p "$EV"
export NODE_MODULES_DIR="$(native "$REPO")"   # contact-sheet.mjs finds Playwright here
BT="$(ls -d "$T"/sdk/build-tools/* | tail -1)"
# Git Bash would rewrite /sdcard/... into C:/Program Files/Git/sdcard/...; from here on, paths are passed as written.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

fails=0
say() { printf '\n== [%s] %s\n' "$(date +%H:%M:%S)" "$*"; }
gate() { if "${@:2}"; then echo "OK   $1"; else echo "FAIL $1"; fails=$((fails+1)); fi; }
# The test scripts read scripts/ and write their evidence relative to the current folder.
in_evidence() { (cd "$EV" && rm -rf scripts native && cp -r "$REPO/scripts" "$REPO/native" . && cp "$REPO"/.env.production . 2>/dev/null; "$@"); }

boot() {
  if adb devices | grep -q "^emulator-"; then echo "emulator already running"; return 0; fi
  if [ ! -d "$T/avd/$AVD.avd" ]; then
    mkdir -p "$T/avd"
    echo no | "$T/sdk/cmdline-tools/latest/bin/avdmanager.bat" create avd -n $AVD -k "$IMAGE" -d pixel_7 >/dev/null || return 1
  fi
  "$T/sdk/emulator/emulator.exe" -avd $AVD -no-window -no-snapshot -noaudio -no-boot-anim -gpu "${VYACT_GPU:-host}" \
    -memory "${VYACT_EMU_MB:-2048}" -cores 4 > "$OUT/emulator.log" 2>&1 &
  adb wait-for-device
  for i in $(seq 1 90); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break; sleep 2; done
  [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ] || return 1
  adb shell input keyevent 82; adb shell svc power stayon true
  # A busy emulator can say "Pixel Launcher isn't responding" over the app and swallow every tap. Hide those dialogs;
  # launch_ok still fails when Vyact itself crashes or stops responding (it reads the log, not the screen).
  adb shell settings put global hide_error_dialogs 1
  echo "booted: Android $(adb shell getprop ro.build.version.release | tr -d '\r'), WebView $(adb shell dumpsys package com.google.android.webview | grep -m1 versionName | tr -d '\r' | sed 's/.*=//')"
}
clear_dialogs() { # close an "isn't responding" dialog another app left open during the boot; one about Vyact is a failure
  local d="$OUT/dialog.xml" i p
  for i in 1 2 3 4; do
    rm -f "$d"; adb shell uiautomator dump /sdcard/dialog.xml >/dev/null 2>&1; adb pull /sdcard/dialog.xml "$(native "$d")" >/dev/null 2>&1
    grep -q "isn.\{1,6\}t responding" "$d" 2>/dev/null || { rm -f "$d"; return 0; }
    grep -qi "vyact isn" "$d" && { echo "Vyact itself is not responding"; return 1; }
    echo "closing: $(grep -o 'text="[^"]*responding"' "$d" | head -1)"
    p=$(node "$REPO/scripts/ui-find.mjs" "$(native "$d")" "Close app"); [ -n "$p" ] && adb shell input tap $p; sleep 4
  done
  echo "a system dialog will not close"; return 1
}
animations() { for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k "$1"; done; }
fresh() { # <apk>: a clean install; a build that will not install is a failure
  adb uninstall $PKG >/dev/null 2>&1
  adb install -r "$(native "$1")" 2>&1 | tail -1 | grep -q Success || { echo "FAIL install $(basename "$1")"; fails=$((fails+1)); return 1; }
  adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS 2>/dev/null; return 0
}

launch_ok() { # <log> <shot>: the CI smoke gates
  adb logcat -c; adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 25
  adb exec-out screencap -p > "$2"; adb logcat -d > "$1"
  adb shell pidof $PKG >/dev/null || { echo "app process not running (crashed on launch)"; return 1; }
  bash scripts/assert-app-in-front.sh || return 1
  ! grep -Eq "FATAL EXCEPTION|FATAL SIGNAL|AndroidRuntime: FATAL" "$1" || { echo "fatal native crash"; return 1; }
  ! grep -q "ANR in $PKG" "$1" || { echo "the app stopped responding"; return 1; }
  ! grep -Eq "Unable to open asset URL: https://localhost/assets/" "$1" || { echo "an app file failed to load"; return 1; }
  ! grep -Eq "js\.error|Uncaught Error" "$1" || { echo "uncaught JS error"; grep -E "Uncaught|js\.error" "$1" | tail -5; return 1; }
  ! grep -q "widget sync failed" "$1" || { echo "the widget bridge broke"; return 1; }
}

# A real connection to the live server, not just its name: the emulator sometimes boots without an IPv4 route. Google
# still answers then (IPv6), Supabase (IPv4 only) does not. Restarting the emulator's Wi-Fi brings the route back.
server_reached() {
  local host; host=$(sed -n 's#^VITE_SUPABASE_URL=["]*https://\([^/"[:space:]]*\).*#\1#p' "$REPO/.env.production" | head -1)
  [ -n "$host" ] || { echo "no VITE_SUPABASE_URL in .env.production"; return 1; }
  for try in 1 2; do
    for i in 1 2 3 4 5; do adb shell "echo | toybox nc -w 4 $host 443 >/dev/null 2>&1; echo rc=\$?" | grep -q "rc=0" && return 0; sleep 3; done
    [ $try = 1 ] && { echo "no route to $host: restarting the emulator's Wi-Fi"; adb shell svc wifi disable; sleep 3; adb shell svc wifi enable; sleep 10; }
  done
  echo "the emulator cannot reach $host"; return 1
}

for s in "${STEPS[@]}"; do
  case "$s" in boot|stop) ;; *) gate "no system dialog over the app" clear_dialogs ;; esac
  case "$s" in
  boot) say "Boot"; gate "emulator booted" boot || true; [ $fails -eq 0 ] || exit 1; animations 0 ;;
  smoke) say "Smoke: debug build, cloud bundle"
    gate "the emulator reaches the live server" server_reached
    fresh "$OUT/app-debug.apk"
    gate "launches, in front, no crash, no JS error" in_evidence launch_ok smoke-logcat.txt smoke.png
    gate "Pip's gateway reachable from the app" in_evidence node scripts/pip-native-probe.mjs ;;
  r8) say "Smoke: the release code (R8)"
    KS="$T/debug.keystore"
    [ -f "$KS" ] || keytool -genkeypair -keystore "$(native "$KS")" -storepass android -keypass android -alias debug -keyalg RSA -validity 10000 -dname "CN=Local test" >/dev/null 2>&1
    "$BT/zipalign.exe" -f -p 4 "$(native "$OUT/app-release-unsigned.apk")" "$(native "$OUT/r8-aligned.apk")"
    java -jar "$(native "$BT/lib/apksigner.jar")" sign --ks "$(native "$KS")" --ks-pass pass:android --out "$(native "$OUT/app-release-debugkey.apk")" "$(native "$OUT/r8-aligned.apk")" 2>/dev/null
    rm -f "$OUT/r8-aligned.apk" "$OUT/app-release-debugkey.apk.idsig"
    fresh "$OUT/app-release-debugkey.apk"
    gate "R8 build launches, in front, no crash, no JS error" in_evidence launch_ok r8-logcat.txt r8-smoke.png ;;
  sso) say "Google sign-in"; gate "the emulator reaches the live server" server_reached; fresh "$OUT/app-debug.apk"; gate "Google sign-in opens and returns" in_evidence bash scripts/sso-emulator-test.sh ;;
  ui) say "App chrome (local-only test build)"; fresh "$OUT/app-ui-sms.apk"
    gate "test build launches" in_evidence launch_ok ui-logcat.txt ui-dashboard.png ;;
  sms) say "Bank messages (never in the Play build)"; SMS_ENABLED=true in_evidence bash scripts/sms-emulator-test.sh > "$EV/sms.log" 2>&1; grep "SMS-TEST" "$EV/sms.log"
    # "0 failures" must be printed: the test skips itself (exit 0) when it thinks this isn't an SMS build.
    gate "bank messages" grep -q "SMS-TEST done: 0 failure" "$EV/sms.log" ;;
  audit) say "Five screen widths"; in_evidence bash scripts/responsive-audit.sh > "$EV/audit.log" 2>&1; n=$(ls "$EV"/audit-*-412.png 2>/dev/null | xargs md5sum | awk '{print $1}' | sort -u | wc -l)
    gate "every route shows its own page ($n different screens at 412 px)" test "$n" -ge 12 ;;
  motion) say "Motion + Back"; in_evidence bash scripts/motion-capture.sh > "$EV/motion.log" 2>&1; grep -E "LAUNCH-TEST|BACK-TEST|SCREEN-TEST|motion-capture:" "$EV/motion.log"
    gate "the launch motion hands over to the app" grep -q "LAUNCH-TEST PASS" "$EV/motion.log"
    gate "the Ask tab opens Pip" test "$(grep -c 'SCREEN-TEST PASS' "$EV/motion.log")" -eq 1
    gate "the app never stopped responding" bash -c "! adb logcat -d | grep -q 'ANR in $PKG'"
    gate "the sheet and the form really opened before Back" bash -c "! cmp -s '$EV/back-1-sheet-open.png' '$EV/back-2-sheet-closed.png' && ! cmp -s '$EV/back-3-form-open.png' '$EV/back-4-form-closed.png'"
    gate "every recording made its tap" test "$(grep -cE 'motion-capture: .* at [0-9]' "$EV/motion.log")" -eq 5
    gate "Back closes the top layer, steps back, leaves from Home" test "$(grep -c 'BACK-TEST PASS' "$EV/motion.log")" -eq 3 ;;
  stop) say "Stop"; adb emu kill >/dev/null 2>&1; echo "emulator stopped" ;;
  *) echo "unknown step $s"; exit 2 ;;
esac; done

rm -rf "$EV/scripts" "$EV/native" "$EV/.env.production"
echo; [ $fails -eq 0 ] && echo "LOCAL EMULATOR PASSED (${STEPS[*]})" || echo "LOCAL EMULATOR: $fails gate(s) FAILED"
[ $fails -eq 0 ]
