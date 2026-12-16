#!/usr/bin/env bash
# Fails when something other than the app is in front after launch. A live process is not enough: in 0.7's first run a
# plugin opened Android's "Alarms & reminders" settings over the app and the smoke test still passed.
#   bash scripts/assert-app-in-front.sh
PKG=com.vyact.app
top=$(adb shell dumpsys activity activities 2>/dev/null | grep -m1 -E "topResumedActivity|mResumedActivity")
echo "front: ${top:-unknown}"
case "$top" in *"$PKG"*) exit 0 ;; esac
echo "FAIL: $PKG is not in front after launch (another screen opened over it): ${top:-none}"
adb exec-out screencap -p > not-in-front.png 2>/dev/null
exit 1
