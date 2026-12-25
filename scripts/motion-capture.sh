#!/usr/bin/env bash
# Motion capture for the design review (16 Dec 2026): records real transitions on the booted emulator at a common
# phone size (412 CSS px wide) and turns each recording into a contact sheet, so motion is reviewed from frames the
# device actually drew, not from code or a still. Run from the emulator-runner script, after responsive-audit.sh:
#   bash scripts/motion-capture.sh
# Output: motion-<name>.mp4 (the recording) and motion-<name>.png (8 frames a second, 3 seconds, in a 6x4 grid).
# Every step is best effort: a missing label or ffmpeg skips that clip, never the job.
set +e

PKG=com.vyact.app
# The emulator boots with animations off (disable-animations), and a WebView reads that as "reduce motion", so every
# transition would be its reduced-motion fade. Turn them back on and relaunch so the clips show the real motion.
adb shell settings put global window_animation_scale 1
adb shell settings put global transition_animation_scale 1
adb shell settings put global animator_duration_scale 1
adb shell wm size 824x1648
adb shell wm density 320
adb shell am force-stop "$PKG"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
sleep 10

open_route() { adb shell am start -W -a android.intent.action.VIEW -d "vyact://open/$1" "$PKG" >/dev/null 2>&1; sleep 3; }

# record <name> <seconds> <action...>: start screenrecord, wait for it to begin, run the action, let it settle.
record() {
  local name="$1" secs="$2"; shift 2
  adb shell rm -f "/sdcard/motion-$name.mp4"
  adb shell screenrecord --time-limit "$secs" --bit-rate 6000000 "/sdcard/motion-$name.mp4" &
  local rec=$!
  sleep 0.7
  "$@"
  wait "$rec"
  adb pull "/sdcard/motion-$name.mp4" "motion-$name.mp4" >/dev/null 2>&1
  if [ -s "motion-$name.mp4" ] && command -v ffmpeg >/dev/null; then
    ffmpeg -loglevel error -y -i "motion-$name.mp4" -vf "fps=8,scale=206:-1,tile=6x4:padding=4:color=black" -frames:v 1 "motion-$name.png"
    echo "motion-capture: $name -> motion-$name.png"
  elif [ -s "motion-$name.mp4" ] && node scripts/contact-sheet.mjs "motion-$name.mp4" "motion-$name.png"; then
    echo "motion-capture: $name -> motion-$name.png"   # no ffmpeg (local-emulator.sh): Edge or Chrome decodes it
  else
    echo "motion-capture: $name not captured (no recording or no ffmpeg)"
  fi
}

tap() { bash scripts/tap-label.sh "$@" >/dev/null 2>&1; }
# Find a label's coordinates BEFORE recording: a uiautomator dump takes 2-4 s, longer than a clip, so tapping by label
# inside the clip landed after it ended (run 49798416692's clips were all still). xy <label> [fallback] -> "x y".
xy() {
  local c="" look
  for look in 1 2 3; do
    rm -f mc.xml; adb shell uiautomator dump /sdcard/mc.xml >/dev/null 2>&1; adb pull /sdcard/mc.xml mc.xml >/dev/null 2>&1
    c=$(node scripts/ui-find.mjs mc.xml "$1" 2>/dev/null); [ -z "$c" ] && [ -n "$2" ] && c=$(node scripts/ui-find.mjs mc.xml "$2" 2>/dev/null)
    [ -n "$c" ] && break; sleep 2
  done
  echo "$c"
}
tapxy() { [ -n "$1" ] && adb shell input tap $1; }

# 0. The launch motion, from a cold start: Android's splash draws the mark, LaunchMotionView grows its strokes and the app
# opens out of the dot. A finer sheet (15 frames a second), because the whole motion is about two seconds.
adb shell am force-stop "$PKG"; adb shell input keyevent 3; sleep 2
record launch 8 adb shell am start -n "$PKG/.MainActivity"
[ -s motion-launch.mp4 ] && node scripts/contact-sheet.mjs motion-launch.mp4 motion-launch-fine.png 15 15 120 && echo "motion-capture: launch -> motion-launch-fine.png"
if [ -n "$(xy "Notifications" "notifications")" ]; then echo "LAUNCH-TEST PASS: the app is in reach after the launch motion"; else echo "LAUNCH-TEST FAIL: the app is not in reach after the launch motion"; fi

# 1. Bottom tabs: Track -> Plan (a section change: crossfade between tabs).
open_route dashboard
P=$(xy "Plan"); echo "motion-capture: Plan at ${P:-?}"
record tabs 3 tapxy "$P"

# 2. Sub-tabs inside a section: Budgets -> Recurring (the selected tab slides, the page crossfades).
open_route budgets
P=$(xy "Recurring"); echo "motion-capture: Recurring at ${P:-?}"
record subtabs 3 tapxy "$P"

# 3. A form route: open "Add budget" from the header, then Back (the page slides in, then out).
open_route budgets
P=$(xy "Add budget" "Budget"); echo "motion-capture: Add budget at ${P:-?}"
record form 4 bash -c "adb shell input tap $P; sleep 1.6; adb shell input keyevent 4"

# 4. A sheet: the notification sheet comes up from the bottom, then Back closes it.
open_route dashboard
P=$(xy "Notifications" "notifications"); echo "motion-capture: Notifications at ${P:-?}"
# This sheet (PullDownSheet) has no drag: its handle is a Close button. Sheets made with AccessibleDialog do drag; no clip
# covers that yet.
record sheet 4 bash -c "adb shell input tap $P; sleep 1.4; adb shell input keyevent 4"

# 5. Pip: the Ask tab opens Pip's panel.
open_route dashboard
P=$(xy "Ask Pip"); echo "motion-capture: Ask at ${P:-?}"
record ask 3 tapxy "$P"
[ -n "$(xy "Pip is AI-based")" ] && echo "SCREEN-TEST PASS: the Ask tab opens Pip" || echo "SCREEN-TEST FAIL: the Ask tab did not open Pip"

adb shell input keyevent 4
sleep 1

# 6. Back (fork 0.7, NativeBackHandler): close the sheet on top, close a form, then leave the app from Home.
front() { adb shell dumpsys activity activities 2>/dev/null | grep -m1 -E "topResumedActivity|mResumedActivity"; }
in_app() { front | grep -q "$PKG"; }
check() { if "$2"; then echo "BACK-TEST PASS: $1"; else echo "BACK-TEST FAIL: $1 ($(front))"; fi; }
not_in_app() { ! in_app; }
open_route dashboard
tap "Notifications" "notifications"; sleep 1.5
adb exec-out screencap -p > back-1-sheet-open.png
adb shell input keyevent 4; sleep 1.5
adb exec-out screencap -p > back-2-sheet-closed.png
check "Back with a sheet open stays in the app" in_app
open_route budgets
tap "Add budget" "Budget"; sleep 2
adb exec-out screencap -p > back-3-form-open.png
adb shell input keyevent 4; sleep 2
adb exec-out screencap -p > back-4-form-closed.png
check "Back on a form closes the form and stays in the app" in_app
open_route dashboard
record back 4 bash -c 'adb shell input keyevent 4'
sleep 1
check "Back on Home with nothing open leaves the app" not_in_app

ls -1 motion-*.png 2>/dev/null | sed 's/^/motion-capture: wrote /'
exit 0
