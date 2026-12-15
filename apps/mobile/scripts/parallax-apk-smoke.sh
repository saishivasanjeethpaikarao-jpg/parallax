#!/usr/bin/env bash
# Only runs against a disposable emulator with the local-test APK and no account data.
set -euo pipefail
apk=${1:?expected test APK path}
adb install "$apk"
started=$(adb shell am start -W -n app.parallax.mobile/bot.dusk.mobile.MainActivity)
printf '%s\n' "$started"
grep -q '^Status: ok' <<< "$started"
sleep 8
adb shell pidof app.parallax.mobile
adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | grep 'app.parallax.mobile' > "$RUNNER_TEMP/parallax-resumed.txt"
