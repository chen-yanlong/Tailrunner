#!/usr/bin/env bash
# Build a signed TAILRUNNER release APK.
#
#   scripts/build-apk.sh
#
# Env (all optional):
#   APP_DIR          Expo app dir (default: <repo>/app)
#   ABIS             reactNativeArchitectures (default: arm64-v8a; CI emulator uses x86_64)
#   OUT_DIR          where to copy the APK (default: <repo>/dist)
#   KEYSTORE_ENV     file with KEYSTORE_PATH/KEYSTORE_PASSWORD/KEY_ALIAS/KEY_PASSWORD
#                    (default: /home/user/tailrunner-secrets/keystore.env; skipped if the
#                    variables are already exported, e.g. in CI)
#   SKIP_NPM_CI=1    reuse existing node_modules
#   SKIP_PREBUILD=1  reuse existing android/ dir
#   GRADLE_XMX       Gradle daemon heap (default 4g);  GRADLE_WORKERS (default 3)
#   ALLOW_UNSIGNED=1 build even without a keystore (APK signed with debug key - NOT for release)
#
# Signing is injected at build time via AGP's android.injected.signing.* Gradle
# properties, written temporarily into the generated android/gradle.properties and
# restored afterwards (never on a command line, never in git).
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$(cd "${APP_DIR:-$REPO_DIR/app}" && pwd)"
ABIS="${ABIS:-arm64-v8a}"
OUT_DIR="${OUT_DIR:-$REPO_DIR/dist}"
KEYSTORE_ENV="${KEYSTORE_ENV:-/home/user/tailrunner-secrets/keystore.env}"
GRADLE_XMX="${GRADLE_XMX:-4g}"
GRADLE_WORKERS="${GRADLE_WORKERS:-3}"

log() { printf '\n\033[1;36m[build-apk]\033[0m %s\n' "$*" >&2; }
die() { printf '\033[1;31m[build-apk] ERROR:\033[0m %s\n' "$*" >&2; exit 1; }

# shellcheck source=android-env.sh
source "$REPO_DIR/scripts/android-env.sh"
[ -n "${ANDROID_HOME:-}" ] && [ -d "$ANDROID_HOME" ] || die "ANDROID_HOME not set; run scripts/setup-android-sdk.sh"
export EXPO_NO_TELEMETRY=1 CI="${CI:-1}" NODE_ENV=production
# NOTE: React Native AARs are served from repo.reactnative.dev (Maven Central 301-redirects
# com.facebook.react artifacts there), so that host must be reachable.

# ---- signing credentials ----
if [ -z "${KEYSTORE_PATH:-}" ] && [ -f "$KEYSTORE_ENV" ]; then
  log "loading signing config from $KEYSTORE_ENV"
  set -a
  # shellcheck disable=SC1090
  . "$KEYSTORE_ENV"
  set +a
fi
SIGNED=1
if [ -z "${KEYSTORE_PATH:-}" ] || [ ! -f "${KEYSTORE_PATH}" ] || [ -z "${KEYSTORE_PASSWORD:-}" ]; then
  [ "${ALLOW_UNSIGNED:-0}" = 1 ] || die "no keystore (set KEYSTORE_PATH/KEYSTORE_PASSWORD/KEY_ALIAS/KEY_PASSWORD or create $KEYSTORE_ENV with scripts/gen-keystore.sh)"
  log "WARNING: no keystore - APK will be signed with the DEBUG key"
  SIGNED=0
fi
KEY_ALIAS="${KEY_ALIAS:-tailrunner}"
KEY_PASSWORD="${KEY_PASSWORD:-${KEYSTORE_PASSWORD:-}}"
KEYSTORE_PATH="$(cd "$(dirname "${KEYSTORE_PATH:-.}")" && pwd)/$(basename "${KEYSTORE_PATH:-.}")"

cd "$APP_DIR"
[ -f package.json ] || die "$APP_DIR has no package.json"

# ---- JS deps ----
if [ "${SKIP_NPM_CI:-0}" != 1 ]; then
  log "npm ci ($APP_DIR)"
  npm ci --no-audit --no-fund
fi

# ---- version ----
APP_CONFIG_JSON="$(npx expo config --type public --json 2>/dev/null || echo '{}')"
VERSION="$(node -e 'const c=JSON.parse(process.argv[1]||"{}");process.stdout.write(String(c.version||require(process.cwd()+"/package.json").version||"0.0.0"))' "$APP_CONFIG_JSON")"
PACKAGE="$(node -e 'const c=JSON.parse(process.argv[1]||"{}");process.stdout.write(String((c.android&&c.android.package)||""))' "$APP_CONFIG_JSON")"
[ -n "$PACKAGE" ] || die "app config has no expo.android.package (required for prebuild)"
log "app version $VERSION, package $PACKAGE, ABIs $ABIS"

# ---- prebuild ----
if [ "${SKIP_PREBUILD:-0}" != 1 ] || [ ! -d android ]; then
  log "expo prebuild --platform android --clean"
  npx expo prebuild --platform android --clean --no-install
fi
printf 'sdk.dir=%s\n' "$ANDROID_HOME" > android/local.properties

# ---- gradle ----
# Signing: AGP's android.injected.signing.* properties are appended to the generated
# (gitignored) android/gradle.properties for the duration of the build only, then the
# original file is restored. (ORG_GRADLE_PROJECT_* env vars are NOT picked up by AGP for
# these, and -P would expose passwords in `ps`.)
GP=android/gradle.properties
GP_BAK="$(mktemp)"
cp "$GP" "$GP_BAK"
# Memory: on a 16 GB box a 4g Gradle daemon + per-module Kotlin daemons + clang got
# OOM-killed, so Kotlin compiles in-process and daemons are stopped afterwards.
cleanup() {
  cp "$GP_BAK" "$APP_DIR/$GP" 2>/dev/null || true
  rm -f "$GP_BAK"
  if [ "${KEEP_GRADLE_DAEMON:-0}" != 1 ]; then
    (cd "$APP_DIR/android" && ./gradlew --stop >/dev/null 2>&1) || true
  fi
}
trap cleanup EXIT
if [ "$SIGNED" = 1 ]; then
  chmod 600 "$GP"
  ( umask 077
    { echo
      echo "android.injected.signing.store.file=$KEYSTORE_PATH"
      echo "android.injected.signing.store.password=$KEYSTORE_PASSWORD"
      echo "android.injected.signing.key.alias=$KEY_ALIAS"
      echo "android.injected.signing.key.password=$KEY_PASSWORD"
    } >> "$GP" )
fi

log "gradlew assembleRelease"
start=$(date +%s)
(
  cd android
  ./gradlew assembleRelease \
    -PreactNativeArchitectures="$ABIS" \
    "-Dorg.gradle.jvmargs=-Xmx$GRADLE_XMX -XX:MaxMetaspaceSize=1g -Dfile.encoding=UTF-8" \
    -Dorg.gradle.internal.repository.max.retries=8 -Dorg.gradle.internal.repository.initial.backoff=1000 \
    -Pkotlin.compiler.execution.strategy="${KOTLIN_EXECUTION_STRATEGY:-in-process}" \
    --max-workers="$GRADLE_WORKERS" --console=plain ${GRADLE_ARGS:-}
)
log "gradle finished in $(( $(date +%s) - start ))s"

APK_SRC="$(ls -t android/app/build/outputs/apk/release/*.apk | head -1)"
[ -f "$APK_SRC" ] || die "no APK produced"

mkdir -p "$OUT_DIR"
suffix=""
[ "$ABIS" = "arm64-v8a" ] || suffix="-${ABIS//,/-}"
[ "$SIGNED" = 1 ] || suffix="$suffix-debugsigned"
APK_OUT="$OUT_DIR/tailrunner-${VERSION}${suffix}.apk"
cp "$APK_SRC" "$APK_OUT"

# ---- verify ----
BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
log "apksigner verify"
"$BT/apksigner" verify --verbose --print-certs "$APK_OUT" 2>&1 | grep -E '^Verifies|^Verified using v[1-3] |certificate (DN|SHA-256)' || true
"$BT/apksigner" verify "$APK_OUT" >/dev/null 2>&1 || die "apksigner verify FAILED"

log "aapt2 dump badging"
"$BT/aapt2" dump badging "$APK_OUT" 2>/dev/null | grep -E "^(package|sdkVersion|targetSdkVersion|application-label:|native-code|uses-permission)" || true

if [ "$SIGNED" = 1 ]; then
  want="$(keytool -list -v -keystore "$KEYSTORE_PATH" -storepass:env KEYSTORE_PASSWORD -alias "$KEY_ALIAS" 2>/dev/null | awk '/SHA256:/{print $2}' | tr -d ':' | tr 'A-F' 'a-f')"
  got="$("$BT/apksigner" verify --print-certs "$APK_OUT" 2>/dev/null | awk '/certificate SHA-256 digest/{print $NF; exit}')"
  [ -n "$want" ] && [ "$want" = "$got" ] || die "APK is not signed with the release key (got $got)"
  log "signed with release key (SHA-256 $got)"
fi

ls -la "$APK_OUT" >&2
sha256sum "$APK_OUT" >&2
echo "$APK_OUT"
