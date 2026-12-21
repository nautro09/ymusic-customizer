#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
SDK=$ANDROID_HOME/platforms/android-36/android.jar
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/36.0.0:$PATH"
RUN=$(mktemp -d "$PWD/build/test.XXXXXX")
cd "$RUN"
unzip -q ../Customizer.aar
sed -i '' -e 's/ymusic.customizer"/ymusic.test"/' -e 's/android:minSdkVersion="26"/android:minSdkVersion="26" android:targetSdkVersion="36"/' -e 's|<application>|<application><activity android:name="local.ymusic.test.Host" android:exported="true"/>|' AndroidManifest.xml
mkdir host
javac --release 11 -cp "$SDK:classes.jar" -d host ../../tests/Host.java
jar cf host.jar -C host .
d8 --lib "$SDK" --min-api 26 host.jar classes.jar
aapt2 link -I "$SDK" -A assets --manifest AndroidManifest.xml -o unsigned.apk
zip -q unsigned.apk classes.dex
zipalign 4 unsigned.apk aligned.apk
if [[ ! -e ../device/test.p12 ]]; then
  mkdir -p ../device
  keytool -genkeypair -keystore ../device/test.p12 -alias test -storepass testing -keyalg RSA -validity 10 -dname CN=Test
fi
apksigner sign --ks ../device/test.p12 --ks-pass pass:testing --out ../test-only.apk aligned.apk
