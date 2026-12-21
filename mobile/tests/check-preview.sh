#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
SDK=$ANDROID_HOME/platforms/android-36/android.jar
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/36.0.0:$PATH"
mkdir -p build
OUT=$(mktemp -d "$PWD/build/check-preview.XXXXXXXX")
javac --release 11 -encoding UTF-8 -cp "$SDK" -d "$OUT" preview/src/{Catalog,Net,Updates,UpdateFile,Mornye}.java tests/PreviewCheck.java
jar cf "$OUT/input.jar" -C "$OUT" local
d8 --lib "$SDK" --min-api 26 "$OUT/input.jar" --output "$OUT/tests.jar"
cp "$OUT/tests.jar" build/preview-checks.jar
