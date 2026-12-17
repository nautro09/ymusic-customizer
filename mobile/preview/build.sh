#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/36.0.0:$PATH"
SDK=$ANDROID_HOME/platforms/android-36/android.jar
bash android/build.sh
P="$PWD/preview"
RUN=$(mktemp -d "$PWD/build/preview.XXXXXXXX")
SIGN="${YMC_ANDROID_KEYS:-$PWD/../.release/android-preview-signing}"
mkdir -p "$SIGN"
cd "$RUN"
unzip -q ../Customizer.aar
mkdir java
cp -R "$P/licenses" assets/
javac --release 11 -encoding UTF-8 -cp "$SDK:classes.jar" -d java "$P"/src/*.java
jar cf preview.jar -C java .
d8 --lib "$SDK" --min-api 26 preview.jar classes.jar
aapt2 compile --dir "$P/res" -o resources.zip
aapt2 link -I "$SDK" -A assets --manifest "$P/AndroidManifest.xml" resources.zip -o unsigned.apk
zip -q unsigned.apk classes.dex
zipalign 4 unsigned.apk aligned.apk
umask 077
if [[ ! -e "$SIGN/preview.p12" ]]; then
  [[ ! -e "$SIGN/password" && "${INIT_PREVIEW_KEY:-}" = 1 ]] || { echo 'Missing preview key'; exit 1; }
  openssl rand -hex 32 > "$SIGN/password"
  keytool -genkeypair -storetype PKCS12 -keystore "$SIGN/preview.p12" -alias androidpreview -storepass:file "$SIGN/password" -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=YMusic Customizer Android Preview'
fi
apksigner sign --ks "$SIGN/preview.p12" --ks-pass file:"$SIGN/password" --out ../Customizer-Android-Preview.apk aligned.apk
apksigner verify --verbose --print-certs ../Customizer-Android-Preview.apk
