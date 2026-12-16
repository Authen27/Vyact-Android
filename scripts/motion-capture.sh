#!/usr/bin/env bash
# Motion capture for the design review (16 Dec 2026): records real transitions on the booted emulator at a common
# phone size (412 CSS px wide) and turns each recording into a contact sheet, so motion is reviewed from frames the
# device actually drew, not from code or a still. Run from the emulator-runner script, after responsive-audit.sh:
#   bash scripts/motion-capture.sh
# Output: motion-<name>.mp4 (the recording) and motion-<name>.png (8 frames a second, 3 seconds, in a 6x4 grid).
# Every step is best effort: a missing label or ffmpeg skips that clip, never the job.
set +e

PKG=com.vyact.app
adb shell wm size 824x1648
adb shell wm density 320
sleep 2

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
  else
    echo "motion-capture: $name not captured (no recording or no ffmpeg)"
  fi
}

tap() { bash scripts/tap-label.sh "$@" >/dev/null 2>&1; }

# 1. Bottom tabs: Track -> Plan (a section change: crossfade between tabs).
open_route dashboard
record tabs 3 tap "Plan"

# 2. Sub-tabs inside a section: Budgets -> Recurring (the selected tab slides, the page crossfades).
open_route budgets
record subtabs 3 tap "Recurring"

# 3. A form route: open "Add budget" from the header, then Back (the page slides in, then out).
open_route budgets
record form 4 bash -c 'bash scripts/tap-label.sh "Budget" "Add budget" >/dev/null 2>&1; sleep 1.6; adb shell input keyevent 4'

# 4. A sheet: the notification sheet comes up from the bottom, then is dragged down to close.
open_route dashboard
record sheet 4 bash -c 'bash scripts/tap-label.sh "Notifications" "notifications" >/dev/null 2>&1; sleep 1.4; adb shell input swipe 412 700 412 1550 250'

# 5. Pip: the Ask tab opens Pip's panel.
open_route dashboard
record ask 3 tap "Ask"

adb shell input keyevent 4
ls -1 motion-*.png 2>/dev/null | sed 's/^/motion-capture: wrote /'
exit 0
