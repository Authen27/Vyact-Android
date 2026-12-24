#!/usr/bin/env bash
# Google sign-in on the booted emulator, as far as it goes without a Google account (scripts/local-emulator.sh runs it):
#   1. signed out, the app offers its OWN "Continue with Google" button (the web's Google ID-token button is web-only)
#   2. tapping it opens Google in the in-app browser, asking Supabase to return to vyact://auth-callback
#   3. coming back with a code: the browser closes, the app is in front, the code is exchanged in the app; a refused
#      code says "Google sign-in didn't finish…"
#   4. closing Google's page: back on sign-in, quietly
# The last step, a real account, is a person's: nobody types a password into a test. Needs the DEBUG apk (cloud bundle)
# installed: only a debug build logs the plugin calls this reads.
set +e
PKG=com.vyact.app
fails=0
ok()   { echo "SSO-TEST PASS: $1"; }
fail() { echo "SSO-TEST FAIL: $1"; fails=$((fails+1)); }
front() { adb shell dumpsys activity activities 2>/dev/null | grep -m1 -E "topResumedActivity|mResumedActivity"; }
dump() { rm -f sso-ui.xml; for i in 1 2 3 4; do adb shell uiautomator dump /sdcard/sso-ui.xml >/dev/null 2>&1; adb pull /sdcard/sso-ui.xml sso-ui.xml >/dev/null 2>&1; [ -s sso-ui.xml ] && return 0; sleep 1; done; return 1; }
wait_ui() { for i in $(seq 1 "$2"); do dump; grep -qE "$1" sso-ui.xml 2>/dev/null && return 0; sleep 1; done; return 1; }
wait_front() { for i in $(seq 1 "$2"); do front | grep -qE "$1" && return 0; sleep 1; done; return 1; }

# Chrome's first-run screens would cover the sign-in page.
adb shell "echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"
adb shell am set-debug-app --persistent com.android.chrome >/dev/null 2>&1

adb shell am force-stop $PKG; adb shell pm clear $PKG >/dev/null
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS 2>/dev/null
adb logcat -c
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1

if wait_ui "Continue with Google" 40; then ok "signed out, the app offers its own Continue with Google button"; else fail "no Continue with Google button on the sign-in page"; fi
sleep 3; adb exec-out screencap -p > sso-1-sign-in.png   # the launch screen is still closing
adb logcat -d | grep -q "accounts.google.com/gsi/client" && fail "the web's Google script loaded inside the app" || ok "the web's Google script is not loaded in the app"

bash scripts/tap-label.sh "Continue with Google" >/dev/null || fail "could not tap Continue with Google"
if wait_front "com.android.chrome|CustomTab" 20; then ok "Google opens in the in-app browser"; else fail "no in-app browser in front: $(front)"; fi
sleep 5; adb exec-out screencap -p > sso-2-google.png
adb logcat -d > sso-logcat.txt
open=$(grep -E "pluginId: Browser, methodName: open" sso-logcat.txt | tail -1)
echo "$open" | grep -qE "redirect_to=vyact(:|%3A)(/|%2F)(/|%2F)auth-callback" && ok "Supabase is asked to return to vyact://auth-callback" || fail "unexpected sign-in address"
echo "$open" | grep -q "code_challenge=" && ok "the sign-in is protected with PKCE" || fail "no PKCE challenge"
# Only words the app's own sign-in page does not have ("Sign in" is on both), and only with the browser in front.
front | grep -qE "com.android.chrome|CustomTab" && wait_ui "Email or phone|Choose an account|accounts\.google\.com" 15 && ok "Google's own sign-in page is showing" || fail "Google's page did not show (see sso-2-google.png)"

# 3 — the return, with a code Google never issued: it must reach the app, be exchanged there, and be explained.
adb logcat -c
adb shell am start -a android.intent.action.VIEW -d "vyact://auth-callback?code=00000000-0000-0000-0000-000000000000" $PKG >/dev/null 2>&1
if wait_front "$PKG/" 15; then ok "the return brings the app back in front"; else fail "the app is not in front after the return: $(front)"; fi
if wait_ui "finish\. Please try the button again" 12; then ok "a refused sign-in says so"; else fail "a refused sign-in said nothing"; fi
adb exec-out screencap -p > sso-3-refused.png
adb logcat -d | grep -q "OAuth callback exchange failed" && ok "the code was exchanged inside the app" || fail "no sign the code reached the app"
dump; grep -q "Continue with Google" sso-ui.xml && ok "the button is ready to try again" || fail "the sign-in button is gone"

# 4 — closing Google's page is a choice, not an error.
sleep 6
bash scripts/tap-label.sh "Continue with Google" >/dev/null; wait_front "com.android.chrome|CustomTab" 20 || fail "second try did not open Google"
adb shell am start -a android.intent.action.VIEW -d "vyact://auth-callback?error=access_denied&error_description=denied" $PKG >/dev/null 2>&1
wait_front "$PKG/" 15; sleep 2; dump
grep -q "Please try the button again" sso-ui.xml && fail "closing Google's page showed an error" || ok "closing Google's page is quiet"
adb exec-out screencap -p > sso-4-cancelled.png

echo "SSO-TEST done: $fails failure(s)"
[ "$fails" -eq 0 ]
