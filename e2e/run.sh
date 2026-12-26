#!/usr/bin/env bash
# Installs the test build on the running Android emulator and runs every flow. Run it inside
# `firebase emulators:exec`, so the app has a local Firebase to talk to.
set -uo pipefail
out="${E2E_OUT:-e2e-output}"
mkdir -p "$out"
adb install -r "$1"
adb logcat -c
adb logcat -v time > "$out/logcat.txt" &
log=$!
maestro test --format junit --output "$out/report.xml" --debug-output "$out/maestro" e2e/flows
code=$?
adb exec-out screencap -p > "$out/last-screen.png"
sleep 2
kill "$log"
echo "--- crashes seen in the phone log"
grep -nE "FATAL EXCEPTION|Fatal signal|ReactNativeJS|AndroidRuntime|libc  .*Abort|DEBUG   " "$out/logcat.txt" | tail -120
exit "$code"
