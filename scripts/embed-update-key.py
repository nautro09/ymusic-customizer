from json import dumps
from base64 import b64encode
from pathlib import Path
from sys import argv
from os import environ

def embed(source, key, mornye, worker):
    marker = "'__YMC_UPDATE_PUBLIC_KEY__'"
    main_marker = "/* YMC_MORNYE_MAIN */ null"
    worker_marker = "/* YMC_MORNYE_WORKER */ ''"
    if source.count(marker) != 1 or source.count(main_marker) != 1 or mornye.count(worker_marker) != 1:
        raise ValueError("Updater must have exactly one key and one slot per component")
    mornye = mornye.replace(worker_marker, dumps(worker))
    main = "(() => { const module = { exports: {} };\n" + mornye + "\nreturn module.exports.attachMornye; })()"
    recap = (Path(__file__).resolve().parents[1] / 'shared/recap.cjs').read_text(encoding="utf-8")
    assets = {'audio': b64encode(Path(__file__).resolve().parents[1].joinpath('shared/recap.webm').read_bytes()).decode('ascii')}
    if environ.get('YMC_RECAP_DEMO_ART'):
        folder = Path(environ['YMC_RECAP_DEMO_ART'])
        assets['images'] = [b64encode((folder / (name + '.jpg')).read_bytes()).decode('ascii')
                            for name in ('face', 'sal', 'dep', 'faceP', 'salP', 'depP')]
    recap = recap.replace('/* YMC_STORY_ASSETS */ {}', dumps(assets))
    if source.count("/* YMC_RECAP */ null") != 1:
        raise ValueError("Missing recap slot")
    source = source.replace("/* YMC_RECAP */ null", "(() => { const module = { exports: {} };\n" + recap + "\nreturn module.exports.attachRecap; })()")
    plugins = (Path(__file__).resolve().parents[1] / 'shared/plugins.cjs').read_text(encoding="utf-8")
    if environ.get("YMC_BUNDLED_PLUGIN") and not environ.get("YMC_LOCAL_PLUGINS"):
        payload = b64encode(Path(environ["YMC_BUNDLED_PLUGIN"]).read_bytes()).decode("ascii")
        plugins = plugins.replace("/* YMC_BUNDLED_PLUGIN */ null", dumps(payload))
    bundle = "(() => { const module = { exports: {} };\n" + plugins + "\nreturn module.exports.attachPlugins; })()"
    source = source.replace("/* YMC_PLUGINS */ null", bundle)
    if environ.get("YMC_LOCAL_PLUGINS"):
        catalog = Path(environ["YMC_LOCAL_PLUGINS"]).resolve()
        source = source.replace("/* YMC_LOCAL_CATALOG */ null", dumps("windows-local" if "windows" in Path(argv[1]).parts else str(catalog)))
        source = source.replace("/* YMC_PLUGIN_KEY */ null", dumps((catalog / 'public.pem').read_text()))
    return source.replace(marker, dumps(key)).replace(main_marker, main)


if __name__ == "__main__":
    shared = Path(__file__).resolve().parents[1] / "shared"
    components = ["update.cjs", "update-public.pem", "mornye.cjs", "mornye_lyrics.py"]
    updater = embed(*((shared / name).read_text(encoding="utf-8") for name in components))
    Path(argv[1]).write_bytes(updater.encode("utf-8"))
