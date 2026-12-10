# shellcheck shell=bash
# Source me: `source scripts/android-env.sh`
# Sets JDK 17 + Android SDK env for building the TAILRUNNER APK.
# In CI (GitHub Actions) JAVA_HOME / ANDROID_HOME already point at the runner's
# installs, so existing values are kept when the local defaults are absent.

if [ -d /usr/lib/jvm/java-17-openjdk-amd64 ]; then
  export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
elif [ -n "${JAVA_HOME_17_X64:-}" ]; then
  export JAVA_HOME="$JAVA_HOME_17_X64"
fi

if [ -d /opt/android-sdk ]; then
  export ANDROID_HOME=/opt/android-sdk
fi
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"

_bt_dir="$(ls -d "$ANDROID_HOME"/build-tools/* 2>/dev/null | sort -V | tail -1)"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:${_bt_dir:+$_bt_dir:}$PATH"
unset _bt_dir
