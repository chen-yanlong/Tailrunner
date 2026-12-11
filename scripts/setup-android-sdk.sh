#!/usr/bin/env bash
# Idempotent install of JDK 17 + Android SDK/NDK for building the TAILRUNNER APK
# (Expo SDK 58 / React Native 0.88: compileSdk 37, build-tools 37.0.0, NDK 27.1.12297006).
#
# Usage: sudo scripts/setup-android-sdk.sh        (Ubuntu/Debian, needs root for apt)
# Override: ANDROID_HOME=/some/dir SDK_PACKAGES="..." scripts/setup-android-sdk.sh
set -euo pipefail

ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
CMDLINE_TOOLS_BUILD="${CMDLINE_TOOLS_BUILD:-17093898}"   # "latest" cmdline-tools as of 2026-12
SDK_PACKAGES="${SDK_PACKAGES:-platform-tools platforms;android-37.0 platforms;android-36 build-tools;37.0.0 build-tools;36.0.0 ndk;27.1.12297006 cmake;3.22.1 cmake;3.30.5}"

log() { printf '[setup-android-sdk] %s\n' "$*" >&2; }

# 1. JDK 17 (keeps any other JDK, e.g. 21, installed). SKIP_JDK=1 in CI (setup-java).
if [ "${SKIP_JDK:-0}" = 1 ]; then
  log "SKIP_JDK=1: using JAVA_HOME=${JAVA_HOME:-unset}"
elif [ ! -x /usr/lib/jvm/java-17-openjdk-amd64/bin/javac ]; then
  if command -v apt-get >/dev/null 2>&1; then
    log "installing openjdk-17-jdk-headless"
    apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq openjdk-17-jdk-headless unzip curl
  else
    log "WARNING: JDK 17 not found and apt-get unavailable; install JDK 17 manually"
  fi
else
  log "JDK 17 already installed"
fi
command -v unzip >/dev/null 2>&1 || { apt-get update -qq && apt-get install -y -qq unzip; }

if [ "${SKIP_JDK:-0}" != 1 ]; then
  export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
  export PATH="$JAVA_HOME/bin:$PATH"
fi

# 2. cmdline-tools
SDKMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
if [ ! -x "$SDKMANAGER" ] || [ "${FORCE_CMDLINE_TOOLS:-0}" = 1 ]; then
  log "installing cmdline-tools build $CMDLINE_TOOLS_BUILD into $ANDROID_HOME"
  tmp="$(mktemp -d)"
  curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-${CMDLINE_TOOLS_BUILD}_latest.zip" -o "$tmp/clt.zip"
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  unzip -q "$tmp/clt.zip" -d "$tmp"
  rm -rf "$ANDROID_HOME/cmdline-tools/latest"
  mv "$tmp/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  rm -rf "$tmp"
else
  log "cmdline-tools already installed"
fi

# sdkmanager uses Java's proxy settings; pass through JAVA_TOOL_OPTIONS proxy if present
# (JAVA_TOOL_OPTIONS is honoured automatically by the JVM).

# 3. licenses + packages
log "accepting licenses"
yes | "$SDKMANAGER" --sdk_root="$ANDROID_HOME" --licenses >/dev/null 2>&1 || true

missing=()
# shellcheck disable=SC2206
pkgs=($SDK_PACKAGES)
for p in "${pkgs[@]}"; do
  dir="$ANDROID_HOME/${p//;//}"
  if [ -d "$dir" ]; then log "present: $p"; else missing+=("$p"); fi
done
if [ "${#missing[@]}" -gt 0 ]; then
  log "installing: ${missing[*]}"
  { yes 2>/dev/null || true; } | "$SDKMANAGER" --sdk_root="$ANDROID_HOME" "${missing[@]}" | grep -vE "^\[=* *\]|^ *$" || true
  for p in "${missing[@]}"; do [ -d "$ANDROID_HOME/${p//;//}" ] || { log "FAILED to install $p"; exit 1; }; done
fi

log "done. Installed packages:"
"$SDKMANAGER" --sdk_root="$ANDROID_HOME" --list_installed 2>/dev/null | sed -n '/Installed packages/,/^$/p' >&2 || true
log "now: source scripts/android-env.sh"
