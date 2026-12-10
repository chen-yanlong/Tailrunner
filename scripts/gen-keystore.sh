#!/usr/bin/env bash
# Generate the TAILRUNNER release keystore OUTSIDE the repo.
#   SECRETS_DIR (default /home/user/tailrunner-secrets)
#     release.keystore  - PKCS12 keystore, alias "tailrunner", RSA 4096, ~30y validity
#     keystore.env      - KEYSTORE_PATH / KEYSTORE_PASSWORD / KEY_ALIAS / KEY_PASSWORD (chmod 600)
# Passwords are never printed. Refuses to overwrite an existing keystore (losing it
# means the app can never be updated under the same signature): pass --force to override.
set -euo pipefail

SECRETS_DIR="${SECRETS_DIR:-/home/user/tailrunner-secrets}"
KEYSTORE_PATH="$SECRETS_DIR/release.keystore"
ENV_FILE="$SECRETS_DIR/keystore.env"
KEY_ALIAS="${KEY_ALIAS:-tailrunner}"
DNAME="${DNAME:-CN=TAILRUNNER, OU=Mobile, O=TAILRUNNER, C=TW}"

if [ -e "$KEYSTORE_PATH" ] && [ "${1:-}" != "--force" ]; then
  echo "Keystore already exists at $KEYSTORE_PATH (use --force to replace; back it up first!)" >&2
  exit 1
fi

umask 077
mkdir -p "$SECRETS_DIR"
chmod 700 "$SECRETS_DIR"

# 32 random alnum chars (keytool/gradle-safe). PKCS12 uses one password for store + key.
PASS="$(openssl rand -base64 48 | LC_ALL=C tr -dc 'A-Za-z0-9' | cut -c1-32)"
[ "${#PASS}" -ge 24 ] || { echo "password generation failed" >&2; exit 1; }

rm -f "$KEYSTORE_PATH"
# Pass the password via environment so it never shows in `ps` output.
KS_PASS="$PASS" keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore "$KEYSTORE_PATH" \
  -alias "$KEY_ALIAS" \
  -keyalg RSA -keysize 4096 \
  -validity 10950 \
  -dname "$DNAME" \
  -storepass:env KS_PASS -keypass:env KS_PASS >/dev/null 2>"$SECRETS_DIR/keytool.log" \
  || { echo "keytool failed, see $SECRETS_DIR/keytool.log" >&2; exit 1; }
rm -f "$SECRETS_DIR/keytool.log"

cat >"$ENV_FILE" <<EOF
KEYSTORE_PATH=$KEYSTORE_PATH
KEYSTORE_PASSWORD=$PASS
KEY_ALIAS=$KEY_ALIAS
KEY_PASSWORD=$PASS
EOF
chmod 600 "$ENV_FILE" "$KEYSTORE_PATH"
unset PASS

echo "Keystore: $KEYSTORE_PATH"
echo "Env file: $ENV_FILE (chmod 600)"
echo "Certificate fingerprint:"
# shellcheck disable=SC1090
( set -a; . "$ENV_FILE"; set +a
  keytool -list -v -keystore "$KEYSTORE_PATH" -storepass:env KEYSTORE_PASSWORD -alias "$KEY_ALIAS" 2>/dev/null \
    | grep -E 'SHA256:|Owner:|Valid' )
echo
echo "BACK UP both files somewhere safe (password manager). For GitHub Actions:"
echo "  base64 -w0 $KEYSTORE_PATH  -> secret ANDROID_KEYSTORE_BASE64"
echo "  KEYSTORE_PASSWORD / KEY_ALIAS / KEY_PASSWORD from $ENV_FILE -> secrets of the same names"
