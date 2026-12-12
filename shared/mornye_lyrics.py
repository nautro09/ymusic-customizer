"""Mornye-Python process entry point. One JSON request on standard input."""

import asyncio
import json
import re
import sys

from mornye.core.http import NetworkManager
from mornye.core.lyrics import fetch_lyrics_async

PROVIDERS = ("apple", "binilyrics", "unison", "lrclib")
LRC_LINE = re.compile(r"^\[\d+:\d+(?:\.\d+)?\]", re.MULTILINE)
LRC_WORD = re.compile(r"<(\d+:\d+(?:\.\d+)?)>([^<]*)")


def timing_rank(lyrics):
    if not LRC_LINE.search(lyrics):
        return 0
    for line in lyrics.splitlines():
        timings = {timestamp for timestamp, word in LRC_WORD.findall(line) if any(ch.isalnum() for ch in word)}
        if len(timings) > 1:
            return 2
    return 1


async def lookup_providers(track, album, timeout):
    tasks = [
        asyncio.create_task(fetch_lyrics_async(
            track["title"], track["artist"], album, track["duration"],
            providers=[provider], apple_word_by_word=True,
        ))
        for provider in PROVIDERS
    ]
    try:
        await asyncio.wait(tasks, timeout=timeout)
        candidates = [
            task.result() for task in tasks
            if task.done() and not task.cancelled() and task.exception() is None
        ]
        return max(
            (pair for pair in candidates if pair[0] and len(pair[0]) <= 1_000_000),
            key=lambda pair: timing_rank(pair[0]),
            default=("", ""),
        )
    finally:
        for task in tasks:
            if not task.done():
                task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


async def lookup(track):
    album = track["album"]
    try:
        result = await lookup_providers(track, album, 8 if album else 14)
        if album and not result[0]:
            return await lookup_providers(track, "", 6)
        return result
    finally:
        await NetworkManager.aclose_loop_client()


if __name__ == "__main__":
    lyrics, provider = asyncio.run(lookup(json.load(sys.stdin)))
    print(json.dumps({"lyrics": lyrics, "provider": provider}))
