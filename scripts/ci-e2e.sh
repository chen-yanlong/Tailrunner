#!/usr/bin/env bash
# E2E on the CI emulator (run inside reactivecircus/android-emulator-runner).
# Installs TAILRUNNER + Solana Mobile Fake Wallet, runs each Maestro flow in .maestro/e2e/
# while recording the screen (chained screenrecord segments, 3-min limit each), collects
# screenshots + logcat, and writes e2e-out/summary.md. Optional demo-cut (DEMO=1) -> demo.mp4.
#
#   APK_PATH         TAILRUNNER x86_64 APK (required)
#   FAKEWALLET_APK   Fake Wallet APK (required for flow c / demo)
#   FLOWS            space-separated flow names (default: all in .maestro/e2e)
#   DEMO=1           also record the demo-cut (.maestro/demo-cut.yaml)
# Always exits 0; per-flow results are in e2e-out/status.txt (the workflow fails the job later,
# after the results have been pushed).
set -uo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"
: "${APK_PATH:?APK_PATH not set}"
OUT="$REPO_DIR/e2e-out"
mkdir -p "$OUT/shots" "$OUT/video" "$OUT/logs"
: > "$OUT/status.txt"

export MAESTRO_CLI_NO_ANALYTICS=1
log() { printf '\n[ci-e2e] %s\n' "$*" >&2; }

BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
APP_ID="$("$BT/aapt2" dump packagename "$APK_PATH")"
log "app $APP_ID from $APK_PATH"

adb wait-for-device
adb shell 'while [ "$(getprop sys.boot_completed)" != "1" ]; do sleep 1; done'
adb shell input keyevent 82 || true
# CI emulators often show "Pixel Launcher/System UI isn't responding" right after boot: hide
# ANR/crash dialogs and give the system time to settle before the first flow.
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put secure anr_show_background 0 || true
sleep "${SETTLE_SECONDS:-45}"
dismiss_anr() {
  if adb shell dumpsys window 2>/dev/null | grep -qE "Application Not Responding|mCurrentFocus=.*Error"; then
    log "dismissing ANR dialog"; adb shell input keyevent KEYCODE_BACK || true
  fi
}
adb shell settings put system show_touches 1 || true
adb shell settings put global stay_on_while_plugged_in 7 || true
adb shell svc power stayon true || true
adb shell settings put global low_power 0 || true
adb shell cmd battery unplug >/dev/null 2>&1; adb shell cmd battery reset >/dev/null 2>&1 || true
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
adb shell wm size >&2 || true

adb install -r -g "$APK_PATH" || { echo "install-app FAIL" >> "$OUT/status.txt"; }
if [ -n "${FAKEWALLET_APK:-}" ] && [ -f "$FAKEWALLET_APK" ]; then
  adb install -r -g "$FAKEWALLET_APK" || echo "install-fakewallet FAIL" >> "$OUT/status.txt"
  FW_ID="$("$BT/aapt2" dump packagename "$FAKEWALLET_APK")"
  log "fake wallet $FW_ID installed"
  # resolve the solana-wallet: scheme once, for the record
  adb shell cmd package query-activities -a android.intent.action.VIEW -d 'solana-wallet:/v1/associate/local?association=x&port=1' 2>/dev/null | grep -E 'packageName|name=' | head -5 >&2 || true
else
  log "WARNING: no FAKEWALLET_APK"
fi

# ---------- screen recording (chained segments) ----------
REC_FLAG=""
REC_PID=""
rec_start() { # $1 = name
  local name="$1"
  REC_FLAG="$(mktemp)"
  adb shell "rm -f /sdcard/rec_${name}_*.mp4" || true
  (
    i=0
    while [ -f "$REC_FLAG" ]; do
      i=$((i + 1))
      # 720x1600 @ 2 Mbps: a full 175 s segment is ~44 MB (< 50 MB git limit)
      adb shell screenrecord --size 720x1600 --bit-rate 2000000 --time-limit 175 "/sdcard/rec_${name}_$(printf %02d $i).mp4" || sleep 1
    done
  ) &
  REC_PID=$!
  sleep 2
}
rec_stop() { # $1 = name
  local name="$1"
  sleep 1.5
  rm -f "$REC_FLAG"
  adb shell pkill -INT screenrecord || true
  wait "$REC_PID" 2>/dev/null || true
  sleep 2
  for f in $(adb shell "ls /sdcard/rec_${name}_*.mp4 2>/dev/null" | tr -d '\r'); do
    adb pull "$f" "$OUT/video/$(basename "$f")" >/dev/null || true
  done
  adb shell "rm -f /sdcard/rec_${name}_*.mp4" || true
}

collect_shots() { # $1 = marker file, $2 = dest
  find "$REPO_DIR" "$HOME/.maestro" -name '*.png' -newer "$1" -not -path "$OUT/*" 2>/dev/null | while read -r f; do
    mv "$f" "$2/" 2>/dev/null || true
  done
}

run_flow() { # $1 = flow file, $2 = name, $3 = status suffix (e.g. "(informational)")
  local flow="$1" name="$2" suffix="${3:-}" marker rc
  marker="$(mktemp)"
  log "=== flow $name ==="
  adb logcat -c || true
  dismiss_anr
  # start each recording from a clean launcher, not the previous flow's last screen
  adb shell am force-stop "$APP_ID" || true
  adb shell input keyevent KEYCODE_HOME || true
  rec_start "$name"
  date -u +%H:%M:%S.%N > "$OUT/logs/$name-recstart.txt"
  local t0=$(date +%s)
  maestro test -e APP_ID="$APP_ID" \
    --format junit --output "$OUT/logs/$name-junit.xml" \
    --debug-output "$OUT/logs/debug-$name" \
    "$flow" > "$OUT/logs/$name-maestro.txt" 2>&1
  rc=$?
  local dt=$(( $(date +%s) - t0 ))
  rec_stop "$name"
  collect_shots "$marker" "$OUT/shots"
  adb logcat -d > "$OUT/logs/$name-logcat-full.txt" 2>/dev/null || true
  grep -E 'ReactNativeJS|AndroidRuntime|FATAL|ReactNative|xyz\.tailrunner|fakewallet|MobileWalletAdapter|MWA|Scenario|LocalAssociation' \
    "$OUT/logs/$name-logcat-full.txt" > "$OUT/logs/$name-logcat.txt" || true
  gzip -f "$OUT/logs/$name-logcat-full.txt" || true
  # keep failure screenshots + maestro.log from the debug dir, flatten
  if [ -d "$OUT/logs/debug-$name" ]; then
    find "$OUT/logs/debug-$name" -name '*.png' -exec sh -c 'for f; do cp "$f" "'"$OUT/shots"'/'"$name"'-debug-$(basename "$f")"; done' _ {} + 2>/dev/null || true
    find "$OUT/logs/debug-$name" -name 'maestro.log' -exec sh -c 'tail -400 "$1" > "'"$OUT/logs/$name"'-maestro.log"' _ {} \; 2>/dev/null || true
    find "$OUT/logs/debug-$name" -name 'maestro.log' -exec sh -c 'grep -E "CliConsoleListener.onCommand(Finished|Failed|Skipped|Warned)" "$1" | sed -E "s/^([0-9:.]+).*onCommand(Finished|Failed|Skipped|Warned): /\\1 /" > "'"$OUT/logs/$name"'-steps.txt"' _ {} \; 2>/dev/null || true
    rm -rf "$OUT/logs/debug-$name"
  fi
  sed -i 's/\x1b\[[0-9;]*[A-Za-z]//g' "$OUT/logs/$name-maestro.txt" || true
  if [ "$rc" = 0 ]; then echo "$name PASS ${dt}s $suffix" >> "$OUT/status.txt"; else echo "$name FAIL ${dt}s (maestro rc=$rc) $suffix" >> "$OUT/status.txt"; fi
  rm -f "$marker"
  # leave the wallet app closed between flows
  [ -n "${FW_ID:-}" ] && adb shell am force-stop "$FW_ID" || true
}

FLOWS="${FLOWS:-$(cd .maestro/e2e && ls *.yaml | sed 's/\.yaml$//' | tr '\n' ' ')}"
for f in $FLOWS; do
  run_flow ".maestro/e2e/$f.yaml" "$f"
done

if [ "${PROBES:-1}" = 1 ]; then
  for p in .maestro/probe/*.yaml; do
    [ -f "$p" ] && run_flow "$p" "probe-$(basename "$p" .yaml)" "(informational)"
  done
fi

if [ "${DEMO:-0}" = 1 ]; then
  [ -n "${FW_ID:-}" ] && adb shell pm clear "$FW_ID" >/dev/null 2>&1 || true
  run_flow ".maestro/demo-cut.yaml" "demo-cut"
  # trim the lead-in (Maestro start-up) so the video starts ~1 s before the app launches
  TRIM_START=0
  launch="$(grep -m1 'Launch app' "$OUT/logs/demo-cut-steps.txt" 2>/dev/null | cut -d' ' -f1)"
  if [ -n "$launch" ] && [ -f "$OUT/logs/demo-cut-recstart.txt" ]; then
    TRIM_START="$(awk -v a="$(date -u -d "$launch" +%s.%N)" -v b="$(date -u -d "$(cat "$OUT/logs/demo-cut-recstart.txt")" +%s.%N)" 'BEGIN{t=a-b-1.5; if(t<0)t=0; printf "%.2f", t}')"
  fi
  log "demo lead-in trim: ${TRIM_START}s"
  TRIM_START="$TRIM_START" bash "$REPO_DIR/scripts/make-demo-video.sh" "$OUT/video" "$OUT/demo.mp4" >&2 || echo "demo-video FAIL" >> "$OUT/status.txt"
fi

log "status:"; cat "$OUT/status.txt" >&2
ls -laR "$OUT" >&2 || true
exit 0
