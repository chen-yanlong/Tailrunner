#!/usr/bin/env bash
# Run inside reactivecircus/android-emulator-runner: install APK, record the screen
# while .maestro/demo.yaml runs, pull the mp4 into demo-out/.
#   APK_PATH  path of the (x86_64) APK to install (required)
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"
: "${APK_PATH:?APK_PATH not set}"
mkdir -p demo-out

BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
APP_ID="$("$BT/aapt2" dump packagename "$APK_PATH")"
echo "Installing $APK_PATH ($APP_ID)"

adb wait-for-device
adb shell 'while [ "$(getprop sys.boot_completed)" != "1" ]; do sleep 1; done'
adb install -r -g "$APK_PATH"
adb shell settings put system show_touches 1 || true

# screenrecord stops after --time-limit (max 180s); 1080p at 6 Mbps
adb shell rm -f /sdcard/demo.mp4
adb shell screenrecord --bit-rate 6000000 --time-limit 180 /sdcard/demo.mp4 &
REC_PID=$!
sleep 2

set +e
maestro test -e APP_ID="$APP_ID" --format junit --output demo-out/maestro-report.xml .maestro/demo.yaml
MAESTRO_RC=$?
set -e

sleep 2
# Stop screenrecord gracefully so the mp4 is finalized
adb shell pkill -INT screenrecord || true
wait "$REC_PID" || true
sleep 3
adb pull /sdcard/demo.mp4 demo-out/tailrunner-demo.mp4 || true
adb logcat -d > demo-out/logcat.txt || true
ls -la demo-out
exit "$MAESTRO_RC"
