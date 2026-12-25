"""Default/test mod: YMusic Lab label, adaptive icon and mint theme colors.

The Play button color is the primary smoke-test change: the yellow primary
button colors from the original APK become mint (``#ff62f5d0``) and teal when
pressed (``#ff35d6b1``). The launcher icon XMLs live in
``files/res/drawable/`` and are copied over the decoded resources by the mod
loader. This hook edits the human-readable ``values`` XML files with
exact-match replacements that preserve CRLF/LF.
"""

from __future__ import annotations

LABEL = "YMusic Lab"

# Resource name -> (original decoded color, replacement ARGB color).
COLORS = {
    "bg_primary_night": ("#ff000000", "#ff10101c"),
    "bg_secondary_night": ("#ff141414", "#ff1e1e31"),
    "button_primary_day": ("#ffee00", "#ff62f5d0"),
    "button_primary_night": ("#ffff00", "#ff62f5d0"),
    "button_primary_pressed_day": ("#fff780", "#ff35d6b1"),
    "button_primary_pressed_night": ("#ffff80", "#ff35d6b1"),
    "icon_accent_day": ("#ffffee00", "#ff00836b"),
    "icon_accent_night": ("#ffffff00", "#ff62f5d0"),
    "text_accent_night": ("#ffff00", "#ff62f5d0"),
    "text_feature_night": ("#ffff00", "#ff62f5d0"),
}

# strings.xml resource configurations and their original values.
APP_NAME_VALUES = {
    "res/values/strings.xml": "Yandex Music",
    "res/values-kk/strings.xml": "Яндекс Музыка",
    "res/values-ru/strings.xml": "Яндекс Музыка",
    "res/values-uz/strings.xml": "Yandex Music",
}


def apply(stage, ctx) -> None:
    colors_file = "res/values/colors.xml"
    for name, (old, new) in COLORS.items():
        ctx.replace(
            colors_file,
            f'<color name="{name}">{old}</color>',
            f'<color name="{name}">{new}</color>',
            count=1,
        )

    for rel, old in APP_NAME_VALUES.items():
        ctx.replace(
            rel,
            f'<string name="app_name_full">{old}</string>',
            f'<string name="app_name_full">{LABEL}</string>',
            count=1,
        )

    ctx.log(
        f"updated {len(COLORS)} colors in {colors_file}, app_name_full in "
        f"{len(APP_NAME_VALUES)} locales, and launcher icon overlay is copied to "
        "res/drawable/ic_launcher_background.xml + ic_launcher_foreground.xml"
    )
