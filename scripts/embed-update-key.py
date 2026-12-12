from json import dumps
from pathlib import Path
from sys import argv

def embed(source, key, mornye, worker):
    marker = "'__YMC_UPDATE_PUBLIC_KEY__'"
    main_marker = "/* YMC_MORNYE_MAIN */ null"
    worker_marker = "/* YMC_MORNYE_WORKER */ ''"
    if source.count(marker) != 1 or source.count(main_marker) != 1 or mornye.count(worker_marker) != 1:
        raise ValueError("Updater must have exactly one key and one slot per component")
    mornye = mornye.replace(worker_marker, dumps(worker))
    main = "(() => { const module = { exports: {} };\n" + mornye + "\nreturn module.exports.attachMornye; })()"
    return source.replace(marker, dumps(key)).replace(main_marker, main)


if __name__ == "__main__":
    shared = Path(__file__).resolve().parents[1] / "shared"
    components = ["update.cjs", "update-public.pem", "mornye.cjs", "mornye_lyrics.py"]
    updater = embed(*((shared / name).read_text(encoding="utf-8") for name in components))
    Path(argv[1]).write_bytes(updater.encode("utf-8"))
