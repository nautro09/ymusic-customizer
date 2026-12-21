#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node build.mjs
: "${ANDROID_HOME:?Use Android SDK with platform 36}"
: "${JAVA_HOME:?Set JAVA_HOME to a JDK}"
OUT=$(mktemp -d "$PWD/build/aar.XXXXXXXX")
mkdir -p "$OUT/classes" "$OUT/package/assets/ymc"
"$JAVA_HOME/bin/javac" --release 11 -encoding UTF-8 -cp "$ANDROID_HOME/platforms/android-36/android.jar" -d "$OUT/classes" android/src/local/ymusic/customizer/*.java
"$JAVA_HOME/bin/jar" cf "$OUT/package/classes.jar" -C "$OUT/classes" .
cp build/Customizer.html "$OUT/package/assets/ymc/"
cp android/AndroidManifest.xml "$OUT/package/"
cp ../LICENSE "$OUT/package/assets/ymc/"
echo '-keepclassmembers class local.ymusic.customizer.CustomizerView$Endpoint { @android.webkit.JavascriptInterface <methods>; }' > "$OUT/package/proguard.txt"
touch "$OUT/package/R.txt"
(cd "$OUT/package" && zip -qr "$OUT/Customizer.aar" .)
mv "$OUT/Customizer.aar" build/Customizer.aar
