"""Test mod: add an animated equalizer pill above the bottom navigation.

The view itself is a small custom smali class (files/smali/com/ymusic/lab/
EqualizerView.smali). This hook injects it into the root coordinator layout of
the main screen (res/layout/activity_main_layout.xml).
"""

from __future__ import annotations

LAYOUT = "res/layout/activity_main_layout.xml"
CLOSING_TAG = "</androidx.coordinatorlayout.widget.CoordinatorLayout>"

EQUALIZER_VIEW = """    <com.ymusic.lab.EqualizerView
        android:layout_width="196dp"
        android:layout_height="54dp"
        android:layout_gravity="bottom|center_horizontal"
        android:layout_marginBottom="92dp"
        android:elevation="12dp"
        android:clickable="false"
        android:focusable="false" />
"""


def apply(stage, ctx) -> None:
    ctx.replace(
        LAYOUT,
        CLOSING_TAG,
        EQUALIZER_VIEW + CLOSING_TAG,
        count=1,
    )
    ctx.log(
        "injected com.ymusic.lab.EqualizerView into "
        f"{LAYOUT} (bottom center, 196x54dp pill above bottom tabs)"
    )
