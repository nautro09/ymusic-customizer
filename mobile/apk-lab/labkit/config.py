"""Paths, pinned versions and constants for the YMusic APK Lab."""

from __future__ import annotations

from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parent.parent

# ----------------------------------------------------------------- directories
MODS_DIR = LAB_ROOT / "mods"
DOCS_DIR = LAB_ROOT / "docs"
TOOLS_DIR = LAB_ROOT / ".tools"
SOURCE_DIR = LAB_ROOT / "source"
WORK_DIR = LAB_ROOT / "work"

BASE_DIR = WORK_DIR / "base"
STAGE_DIR = WORK_DIR / "stage"
JAVA_DIR = WORK_DIR / "java"
BUILD_DIR = WORK_DIR / "build"
LOG_DIR = WORK_DIR / "logs"
SCREENSHOT_DIR = WORK_DIR / "screenshots"
FRAMEWORK_DIR = WORK_DIR / "framework"
INDEX_DIR = WORK_DIR / "index"
GHIDRA_WORK_DIR = WORK_DIR / "ghidra"

BASE_STATE_FILE = WORK_DIR / "base-state.json"
STAGE_META_FILE = WORK_DIR / "stage.json"
BUILD_MANIFEST_FILE = BUILD_DIR / "manifest.json"

# --------------------------------------------------------------------- source
DEFAULT_SOURCE_NAME = "yandex-music-2026.12.2-177rur.apk"
DEFAULT_SOURCE = SOURCE_DIR / DEFAULT_SOURCE_NAME
PACKAGE_NAME = "ru.yandex.music"
VERSION_NAME = "2026.12.2 #177rur"
VERSION_CODE = 24026621
SOURCE_SHA256 = "a7b7c9c2d4296b9e4e2cfaf583a644dde603d0517f5ebd412395618fb66ec8a4"
SOURCE_SIZE = 47203613

# Final artifact is kept in the same place as in the previous lab iteration.
DEFAULT_OUTPUT = LAB_ROOT.parent / "build" / "apk-lab" / "ymusic-lab.apk"
DEFAULT_KEYSTORE = Path.home() / ".android" / "debug.keystore"
DEFAULT_KS_ALIAS = "androiddebugkey"
DEFAULT_KS_PASS = "android"

# ------------------------------------------------------------- pinned tools
APKTOOL_VERSION = "3.0.3"
APKTOOL_JAR = TOOLS_DIR / f"apktool_{APKTOOL_VERSION}.jar"
APKTOOL_URL = (
    "https://github.com/iBotPeaches/Apktool/releases/download/"
    f"v{APKTOOL_VERSION}/apktool_{APKTOOL_VERSION}.jar"
)
APKTOOL_SHA256 = "dbf930b076c6b9be08d57c449cacefc3bdd6b71ebd59b3066fc0e1f5b14f9423"

JADX_VERSION = "1.5.7"
JADX_ZIP = TOOLS_DIR / f"jadx-{JADX_VERSION}.zip"
JADX_DIR = TOOLS_DIR / f"jadx-{JADX_VERSION}"
JADX_ALL_JAR = JADX_DIR / "lib" / f"jadx-{JADX_VERSION}-all.jar"
JADX_URL = (
    "https://github.com/skylot/jadx/releases/download/"
    f"v{JADX_VERSION}/jadx-{JADX_VERSION}.zip"
)
JADX_SHA256 = "1755e4242ade71a077438723689f404079592ec7764a3a0572f98fef94ebcbf3"
JADX_MAIN_CLASS = "jadx.cli.JadxCLI"

# Build-tools version used by default; tools.py falls back to the newest one.
PREFERRED_BUILD_TOOLS = "36.0.0"
# 16 KB page alignment for native libraries (Android 15+ requirement).
PAGE_ALIGN = "16"
