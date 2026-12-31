#!/usr/bin/env bash
# Installs the test build on the running Android emulator and runs every flow. Run it inside
# `firebase emulators:exec`, so the app has a local Firebase to talk to.
set -uo pipefail
export MAESTRO_CLI_NO_ANALYTICS=1
out="${E2E_OUT:-e2e-output}"
mkdir -p "$out"
maestro --version
adb install -r "$1"
adb logcat -G 16M
code=0
for flow in e2e/flows/*.yaml; do
  name=$(basename "$flow" .yaml)
  echo "=== $name"
  adb logcat -c
  if maestro test --debug-output "$out/$name" "$flow"; then
    adb logcat -d -b crash | grep -q "com.valziyan.margo" || continue
    echo "The flow passed, but the app crashed on the way."
  else
    echo "Maestro stopped with code $?"
  fi
  code=1
  adb exec-out screencap -p > "$out/$name.png"
  adb logcat -d -v time > "$out/$name.log"
  echo "--- crashes"
  adb logcat -d -b crash -v brief | head -150
  echo "--- app log"
  grep -E "ReactNativeJS|Firestore|ANR in" "$out/$name.log" | tail -40
  echo "--- maestro log"
  # Maestro can stop without naming a failed step. Its own log has the reason.
  find "$out/$name" -name maestro.log -exec tail -n 60 {} \; | cut -c1-400
  echo "--- words on the screen"
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null && adb shell cat /sdcard/ui.xml | grep -oE '(text|content-desc)="[^"]+"' | head -60
  if command -v convert > /dev/null; then
    # Small enough to read from the job log.
    echo "--- screenshot $name"; convert "$out/$name.png" -resize 300x -quality 45 jpg:- | base64 -w0; echo
  fi
  adb shell cmd connectivity airplane-mode disable
done
exit "$code"
