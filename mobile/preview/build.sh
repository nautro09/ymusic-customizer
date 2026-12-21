#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/36.0.0:$PATH"
bash android/build.sh
P="$PWD/preview"
SIGN="${YMC_ANDROID_KEYS:-$PWD/../.release/android-preview-signing}"
mkdir -p "$SIGN" "$P/build/webAssets/ymc"
cp build/Music.js "$P/build/webAssets/ymc/"
cp -R "$P/licenses" "$P/build/webAssets/"
"${GRADLE_BIN:-gradle}" -p "$P" ${YMC_OFFLINE:+--offline} assembleRelease
APK=$(find "$P/build/outputs/apk/release" -name "*-unsigned.apk" -print -quit)
test -f "$APK"
umask 077
if [[ ! -e "$SIGN/preview.p12" ]]; then
  [[ ! -e "$SIGN/password" && "${INIT_PREVIEW_KEY:-}" = 1 ]] || { echo 'Missing preview key'; exit 1; }
  openssl rand -hex 32 > "$SIGN/password"
  keytool -genkeypair -storetype PKCS12 -keystore "$SIGN/preview.p12" -alias androidpreview -storepass:file "$SIGN/password" -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=YMusic Customizer Android Preview'
fi
apksigner sign --ks "$SIGN/preview.p12" --ks-pass file:"$SIGN/password" --out build/Customizer-Android-Preview.apk "$APK"
apksigner verify --verbose --print-certs build/Customizer-Android-Preview.apk
