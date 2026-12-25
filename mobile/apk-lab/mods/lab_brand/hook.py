"""Visible UI demo mod: rename the "My Vibe" feature title to "My Lab Vibe".

The title is the string resource ``rup_block_title`` (public id 0x7f1410e8).
It is used as the heading of the main "My Vibe" card on the home screen
(see ``ku60.a`` -> ``getString(R.string.rup_block_title)``), and in a few
other places of the app.

All replacements are exact and verified; the mod fails loudly if the source
resources differ from the pinned 2026.12.2 #177rur build.
"""

from __future__ import annotations

TITLE_RESOURCE = "rup_block_title"

# strings.xml -> (original value in 2026.12.2 #177rur, new value)
TITLES = {
    "res/values/strings.xml": ("My Vibe", "My Lab Vibe"),
    "res/values-kk/strings.xml": ("Менің толқыным", "Менің толқыным Lab"),
    "res/values-ru/strings.xml": ("Моя волна", "Моя волна Lab"),
    "res/values-uz/strings.xml": ("Mening toʻlqinim", "Mening toʻlqinim Lab"),
}


def apply(stage, ctx) -> None:
    for rel, (old, new) in TITLES.items():
        ctx.replace(
            rel,
            f'<string name="{TITLE_RESOURCE}">{old}</string>',
            f'<string name="{TITLE_RESOURCE}">{new}</string>',
            count=1,
        )
    ctx.log(
        f"renamed {TITLE_RESOURCE} in {len(TITLES)} locales: "
        + ", ".join(f"{old!r} -> {new!r}" for old, new in TITLES.values())
    )
