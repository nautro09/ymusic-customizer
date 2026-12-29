"""Fetch the original Android build input from the repository's draft release."""
from hashlib import sha256
import os
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile

from labkit.config import DEFAULT_SOURCE, SOURCE_SHA256, SOURCE_SIZE

ASSET_ID = 967741954
REPOSITORY = "nautro09/ymusic-customizer"


def verified(path: Path) -> bool:
    return (
        path.is_file()
        and path.stat().st_size == SOURCE_SIZE
        and sha256(path.read_bytes()).hexdigest() == SOURCE_SHA256
    )


def fetch(destination: Path) -> None:
    if verified(destination):
        print("Verified local source APK")
        return
    if destination.exists():
        raise SystemExit(f"Unexpected APK at {destination}. Refusing to overwrite it.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=destination.parent, suffix=".part", delete=False) as output:
        temporary = Path(output.name)
    try:
        # The asset ID stays stable even when newer desktop releases appear.
        with temporary.open("wb") as stream:
            subprocess.run(
                ["gh", "api", "--hostname", "github.com",
                 f"repos/{REPOSITORY}/releases/assets/{ASSET_ID}",
                 "-H", "Accept: application/octet-stream"],
                stdout=stream, check=True, timeout=180,
            )
        if not verified(temporary):
            raise SystemExit("GitHub source APK size or SHA-256 mismatch")
        os.replace(temporary, destination)
        print(f"Verified GitHub asset {ASSET_ID} ({SOURCE_SIZE} bytes)")
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    fetch(DEFAULT_SOURCE)
