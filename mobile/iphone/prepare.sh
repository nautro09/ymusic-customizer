#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node build.mjs
cp build/{Customizer.html,Music.js} iphone/
