# ARCHITECTURE — устройство `lab.py` и `labkit`

Документ описывает внутреннее устройство лаборатории `mobile/android`:
модули, жизненный цикл stage, формат состояния, проверки и точки расширения.
Пользовательские команды и правила работы см. в [`../README.md`](../README.md)
и [`../AGENTS.md`](../AGENTS.md).

## 1. Принципы

1. **Только стандартная библиотека Python 3.11+.** Внешние инструменты
   (Java, Android SDK, apktool, jadx, Ghidra, adb) вызываются как процессы;
   сторонние Python-пакеты не используются.
2. **Чистый эталон и воспроизводимый stage.** `work/base` — результат
   `apktool d` исходного APK и никогда не редактируется. Любое изменение
   оформляется модом (`mods/<id>/`) и применяется к заново скопированному
   `work/stage`.
3. **Громкие ошибки.** Точные замены в модах проверяют число вхождений и
   падают с `ModError` при изменении исходника. Конвейер не публикует
   непроверенный APK.
4. **Один поток данных и машинный вывод.** Прогресс и диагностика идут в
   `stderr`, результат — в `stdout`; с `--json` в `stdout` попадает только
   валидный JSON.
5. **Никакого управления эмулятором.** `lab.py` вызывает только `adb` к уже
   запущенному устройству; запуск/остановка эмулятора — вне зоны
   ответственности инструмента.

## 2. Карта модулей

```
mobile/android/
├─ lab.py                  # CLI: argparse, 17 подкоманд, вывод, exit code
└─ labkit/
   ├─ config.py            # LAB_ROOT, пути, версии, SHA-256, package/version
   ├─ tools.py             # поиск Java/SDK/adb, загрузка apktool/jadx, запуск команд
   ├─ workspace.py         # проверка source, decode work/base, копирование stage, diff
   ├─ mods.py              # обнаружение/выбор модов, overlay, deletes, hook API
   ├─ pipeline.py          # stage → apktool → zipalign → apksigner → verify → manifest
   ├─ verify.py            # apksigner/zipalign/aapt2/ZIP и отчёт
   ├─ device.py            # adb install/launch/deploy/probe/logs/screenshot
   ├─ analyze.py           # search, индекс классов, methods, jadx, Ghidra
   ├─ util.py              # SHA-256, атомарная запись, newline/safe_join
   └─ errors.py            # LabError и подклассы
```

### `lab.py`

* Строит парсер `argparse` для 17 подкоманд: `doctor`, `decode`, `mods`,
  `stage`, `diff`, `build`, `verify`, `install`, `launch`, `deploy`, `logs`,
  `search`, `find-class`, `methods`, `index`, `java`, `ghidra`.
* Настраивает `stdout`/`stderr` на UTF-8 и перехватывает `LabError` и его
  подклассы: печатает `error: ...` в `stderr` и возвращает код `1`
  (`KeyboardInterrupt` → `130`).
* Общие флаги: `--json` (у большинства команд), `--sdk PATH`, `--serial ID`.
  Флаги модов: `--mod-dir DIR` (повторяемый), `--mods a,b` (повторяемый),
  `--all-mods`. Флаги сборки: `-o/--output`, `--keystore`, `--ks-alias`,
  `--ks-pass`, `--key-pass`, `--allow-other-apk`, `--install`, `--deploy`,
  `--fresh`, `--wait`, `--no-screenshot`.
* `build --json --deploy` печатает объект manifest, в который добавляется
  ключ `deploy` с результатом `probe` (файл `manifest.json` при этом
  записывается до deploy и содержит только сборочную часть).

### `config.py`

Единая точка правды для путей и закреплённых значений:

* Каталоги: `LAB_ROOT`, `MODS_DIR`, `DOCS_DIR`, `TOOLS_DIR`, `SOURCE_DIR`,
  `WORK_DIR`, `BASE_DIR`, `STAGE_DIR`, `JAVA_DIR`, `BUILD_DIR`, `LOG_DIR`,
  `SCREENSHOT_DIR`, `FRAMEWORK_DIR`, `INDEX_DIR`, `GHIDRA_WORK_DIR`.
* Файлы состояния: `work/base-state.json`, `work/stage.json`,
  `work/build/manifest.json`; итоговый APK по умолчанию —
  `mobile/android/build/ymusic-customizer.apk`.
* Исходник: имя `yandex-music-2026.12.2-177rur.apk`, размер `47 203 613`,
  SHA-256 `a7b7c9c2d4296b9e4e2cfaf583a644dde603d0517f5ebd412395618fb66ec8a4`;
  package `ru.yandex.music`, versionName `2026.12.2 #177rur`,
  versionCode `24026621`.
* Инструменты: Java из `JAVA_HOME` / Android Studio JBR / `PATH`; SDK из
  `--sdk`, `ANDROID_HOME`, `ANDROID_SDK_ROOT`, `%LOCALAPPDATA%` и типовых
  путей; build-tools `36.0.0` (иначе самые новые). apktool `3.0.3` и jadx
  `1.5.7` (главный класс `jadx.cli.JadxCLI`) закреплены SHA-256.
* Ghidra по умолчанию ищется в `~/Desktop/ghidra_12.2_PUBLIC`
  или `GHIDRA_HOME`; для неё ожидается JDK 21.
* Выравнивание: `PAGE_ALIGN = "16"` (16 КБ страницы для `.so`).

### `tools.py`

* `Tools` — dataclass с путями к Java, SDK и build-tools; свойства
  `aapt2`, `zipalign`, `apksigner`, `adb`, `android_jar`, `apktool_jar`,
  `jadx_jar`, `ghidra_home`; `env()` выставляет `JAVA_HOME`, `ANDROID_HOME`,
  `ANDROID_SDK_ROOT`.
* `ensure_apktool()` / `ensure_jadx()` скачивают архив при отсутствии или
  несовпадении SHA-256 во временный `.part`/`jadx-extract.tmp` и атомарно
  публикуют результат.
* `run_command()` запускает процесс с `stdout=PIPE, stderr=STDOUT`, UTF-8,
  тайм-аутом, пишет полный вывод в лог и при `check=True` поднимает
  `ToolError` с хвостом лога.
* `run_apktool()` вызывает `java -Xmx6G -jar apktool_3.0.3.jar ...`;
  `run_jadx()` — `java -Xmx6G -cp jadx-1.5.7-all.jar jadx.cli.JadxCLI ...`.
* `tool_status()` собирает отчёт `doctor` без скачивания инструментов.

### `workspace.py`

* `verify_source(path, allow_other=False)` — проверяет существование, размер
  и SHA-256 исходника; возвращает `{path, name, sha256, size, pinned}`.
  При несовпадении SHA-256 без `--allow-other-apk` бросает `BuildError`.
* `decode_base()` — `apktool d -f -j <jobs> -p work/framework -o work/base`;
  удаляет возможный `work/base/build`, считает файлы/размер/каталоги
  `smali*` и пишет `work/base-state.json`. Без `--force` повторный decode
  возвращает существующее состояние, если base готов и SHA-256 исходника
  совпадает.
* `copy_base_to_stage()` — на Windows зеркалит `work/base` в `work/stage`
  через `robocopy /MIR /XD <base>/build /MT:24 /R:1 /W:1` (около 17 с на
  ~66 тыс. файлов), на других ОС — `shutil.copytree` с игнором `build`;
  затем удаляет `work/stage/build`.
* `diff_trees(base, stage)` — сравнивает деревья, игнорируя только
  `build/` в корне. Файлы классифицируются по размеру и `mtime_ns`; при
  одинаковом размере и разном `mtime` вычисляется SHA-256 обоих файлов.
  Если размер и `mtime` совпали, файл считается неизменённым (хуки пишут
  атомарно, поэтому изменение содержимого меняет `mtime`). Возвращает
  `added` / `modified` / `deleted` и `counts`.
* `read_json`/`write_json` — UTF-8 JSON с BOM-устойчивым чтением и
  атомарной записью; `read_stage_meta()`, `write_stage_meta()`,
  `clear_stage_meta()`.

### `mods.py`

* `ModSpec` — неизменяемое описание мода: `id`, `name`, `description`,
  `core`, `default`, `order`, `directory`, `hook_path`, `files_dir`,
  `deletes`, `applies_to`, `docs`, `version`.
* `load_mods(extra_dirs)` обходит `mods/` и переданные `--mod-dir`, пропуская
  каталоги, начинающиеся с `_` или `.`, требует `mod.json` в каждом
  подкаталоге и запрещает дубли `id`. `mod.json` читается как UTF-8 с
  поддержкой BOM (`utf-8-sig`); `id` проверяется regex
  `[a-z0-9][a-z0-9_-]*`; `order` должен быть целым; `deletes` — списком
  строк; объявленные `hook`/`files` должны существовать; мод без hook,
  overlay и deletes отклоняется. Пути проверяются через `safe_join`.
* `select_mods(registry, requested, all_mods)`:
  * без `requested` и без `all_mods` → все `core` + все `default`;
  * с `requested`/`all_mods` → все `core` + перечисленные (или все
    не-core) моды; `default`-моды без явного указания не добавляются;
  * результат сортируется по `(order, id)`.
* `apply_mods(stage, mods)` применяет каждый мод в порядке сортировки:
  1. **overlay** — все файлы из `files/` копируются в stage с тем же
     относительным путём через временный `*.lab-overlay-tmp` и `replace`;
     конфликт файла с каталогом — `ModError`;
  2. **deletes** — `ctx.delete(rel)`;
  3. **hook** — импорт `hook.py` как `_lab_mod_<id>`, проверка
     `apply(stage, ctx)` с ровно двумя позиционными аргументами; любое
     исключение заворачивается в `ModError` с traceback.
* `ModContext` — API хука:
  * `path(rel)` / `exists(rel)` — безопасный путь внутри stage
    (`safe_join` запрещает абсолютные пути, диски и `..`);
  * `read_text(rel)` — только UTF-8, нормализует переводы строк в `\n` и
    запоминает исходный стиль (CRLF/LF);
  * `write_text(rel, text, newline=None)` — атомарная запись с сохранением
    исходного CRLF/LF (у новых файлов — LF);
  * `write_bytes(rel, data)` — атомарная бинарная запись;
  * `replace(rel, old, new, count=1)` — точная замена с проверкой
    `text.count(old) == count`, иначе `ModError`;
  * `replace_regex(rel, pattern, repl, count=1, flags=0)` — regex-замена с
    проверкой числа совпадений и факта изменения;
  * `delete(rel, missing_ok=False)` — удаление файла/каталога;
  * `log(message)` — строка `[id] ...` в `stderr` и в `notes` результата.
  * `touched` и `notes` попадают в `stage.json` и `manifest.json`.

### `android_java.py`

Для модов с нативными Android Views хук может вызвать
`compile_views(ctx, target="smali_classes7", required=(...))`.
Пример есть в [`customizer`](../mods/customizer/hook.py).
Параметр `required` содержит пути обязательных классов относительно
каталога smali, например `com/ymusic/lab/Customizer.smali`.

Через `ctx.tools` хук получает тот же SDK, который выбрал CLI.
Временный каталог содержит результат компиляции `java/**/*.java` через
`javac` и D8 для API 24. Apktool декодирует только полученный DEX.
До записи в stage проверяются наличие обязательных классов и отсутствие
одноимённых классов во всех каталогах smali. Итоговые файлы попадают
в `touched`. Моды без Java не запускают этот этап.

### `pipeline.py`

* `prepare_stage_from_mods(tools, source, mods)`:
  проверка source → `ensure_base` → удаление старого `stage.json` →
  `copy_base_to_stage()` → `apply_mods()` → запись `stage.json`. Если
  копирование или хук упали, `stage.json` отсутствует, и последующий
  `build` без `--mods` откажется собирать недоделанный stage
  (`ensure_no_stale_stage`).
* `validate_output_path()` запрещает совпадение с source и размещение
  внутри `work/base` или `work/stage`.
* `build_from_stage()`:
  1. проверяет source, готовность stage (`apktool.yml`), keystore;
  2. вычисляет `diff_trees(base, stage)` и читает `stage.json` (только для
     штатного `work/stage`);
  3. удаляет возможный `stage/build`;
  4. создаёт временный каталог `.apktool-build-*` внутри `work/` и в нём
     последовательно получает `raw.apk`, `aligned.apk`, `signed.apk`;
  5. `apktool b <stage> -p work/framework -o raw.apk` (тайм-аут 1800 с, лог
     `work/logs/apktool-build.log`);
  6. `zipalign -P 16 -f 4 raw.apk aligned.apk` (лог `zipalign.log`);
  7. `apksigner sign --ks ... --v1-signing-enabled false
     --v2-signing-enabled true --v3-signing-enabled true
     --v4-signing-enabled false --out signed.apk aligned.apk`
     (лог `sign.log`);
  8. копирует `signed.apk` в `<output>.tmp` и атомарно заменяет итоговый
     файл; временный каталог удаляется;
  9. запускает `verify_apk(..., raise_on_fail=True)` на итоговом файле;
  10. формирует и записывает `work/build/manifest.json`; возвращает
      `{manifest, verify, diff}`.
* `ensure_no_stale_stage()` — понятная ошибка, если `work/stage` есть, но
  `stage.json` отсутствует.

### `verify.py`

* `verify_apk(tools, apk, log_prefix="verify", raise_on_fail=True)`:
  * `apksigner verify --verbose --print-certs <apk>` — разбор схем
    `v1/v2/v3/v3.1/v4`, числа подписантов, SHA-256 сертификата и DN;
    успех — код 0 и наличие `Verifies` в выводе;
  * `zipalign -c -P 16 4 <apk>` — успех по коду 0;
  * `aapt2 dump badging <apk>` — разбор package/versionCode/versionName,
    `application-label`, локализованных `application-label-*`,
    min/target SDK, `launchable-activity`;
  * `zipfile.ZipFile.testzip()`, наличие `resources.arsc`, список dex.
  * Итог `verified` требует: успешный apksigner, zipalign, целостный ZIP,
    `resources.arsc`, прочитанный package и **хотя бы одну** из схем v2/v3
    (код проверяет `v2 or v3`; конвейер подписывает обе и критерий приёмки
    требует `v2=yes, v3=yes`).
* Возвращает словарь отчёта (`apk`, `size`, `sha256`, `verified`,
  `apksigner_ok`, `zipalign_ok`, `zip_ok`, `zip_error`, `entries`,
  `dex_files`, `has_resources_arsc`, `badging`, `signature`, `logs`).
* Логи проверки: `work/logs/<prefix>-apksigner.log`, `...-zipalign.log`,
  `...-badging.log`; CLI `verify` использует префикс `verify-cli`.

### `device.py`

* `list_adb_devices()` / `resolve_serial()`: `--serial` → `ANDROID_SERIAL` →
  единственное online-устройство; при нескольких устройствах требуется
  явный выбор. Эмулятор не запускается.
* `install_apk(apk, fresh=False)`:
  * `fresh=True` сначала `adb uninstall ru.yandex.music` (стирает данные);
  * затем всегда `adb install -r <apk>` (переустановка с сохранением данных
    при том же ключе);
  * лог — `work/logs/adb-install.log`;
  * при `INSTALL_FAILED_UPDATE_INCOMPATIBLE` / `signatures do not match`
    подсказывает `--fresh` и бросает `DeviceError`.
* `launch_app(clear_log=True)`: `am force-stop ru.yandex.music`, при
  необходимости `logcat -c`, запуск через
  `monkey -p ru.yandex.music -c android.intent.category.LAUNCHER 1`.
* `deploy_apk()` = `install_apk()` + `launch_app(clear_log=True)` +
  `probe_app()`.
* `probe_app(wait=8, screenshot=True)`:
  * ждёт `wait` секунд, читает PID, делает `dumpsys activity activities`,
    ищет `topResumedActivity`/`mResumedActivity` и первую активность
    приложения в дампе;
  * ждёт ещё 2 с и повторно читает PID;
  * снимает `logcat -d -v brief` в `work/logs/device-logcat.txt` и ищет
    запрещённые строки: `application signature mismatch`,
    `Passport initial error`, `FATAL EXCEPTION`, `E/AndroidRuntime`,
    `[IWE]/ ru.yandex.music ... System.exit called`;
  * `PASS`, если PID жив в обоих замерах, верхняя активность принадлежит
    `ru.yandex.music` **или** наверху системный диалог разрешений
    (`com.google.android.permissioncontroller/` /
    `com.android.permissioncontroller/`) при живой активности приложения в
    стеке, и нет запрещённых строк;
  * скриншот: `adb exec-out screencap -p` → PNG проверяется по сигнатуре
    `\x89PNG` и сохраняется в `work/screenshots/last-screen.png`.
* `fetch_logs()` — фильтрация logcat по regex (по умолчанию
  `DEFAULT_LOG_FILTER`: пакет, `PassportRuntime`, mismatch, `FATAL
  EXCEPTION`, `AndroidRuntime`, `System.exit`), опционально `--full`,
  `--grep`, `--lines` (берутся последние N строк).

### `analyze.py`

* `search_code()`:
  * по умолчанию обходит `smali*`, `assets`, `unknown`, `res*`,
    `AndroidManifest.xml`, `apktool.yml`; пропускает `build`, `lib`,
    `original`, `framework`, `node_modules`, `__pycache__`;
  * `--path` разрешает файл или каталог (включая `lib`); `--glob`
    фильтрует по имени или относительному пути; `--base` меняет корень на
    `work/base`, иначе используется готовый stage;
  * пропускает пустые файлы и файлы с NUL в первых 4096 байтах;
  * для литерального поиска без `-i` использует быстрый байтовый
    префильтр `query.encode("utf-8")` до декодирования;
  * `ThreadPoolExecutor` с воркерами `max(4, min(16, cpu*2))`, батчи
    `SEARCH_BATCH = 512` файлов; лимит `--max` (по умолчанию 200) и
    `--context`; `--regex`, `-i`; результат содержит `files_scanned`,
    `match_lines`, `matches`, `truncated`.
* Индекс классов:
  * обходит все `smali*` каталоги, читает первые 4096 байт каждого
    `.smali`, извлекает `.source`, считает `.method `;
  * TSV-колонки: `# descriptor`, `smali_file`, `source_file`, `methods`;
  * файлы `work/index/classes-base.tsv`, `classes-stage.tsv`,
    `classes-custom.tsv` и одноимённые `.json` с метаданными;
  * `find_class()` ищет подстроку по дескриптору, пути и `SourceFile`
    (принимает `b03`, `Lb03;`); `list_methods()` выбирает точное
    совпадение класса или единственного кандидата и печатает строки
    `.method` с номерами строк.
* `decompile_class()` — jadx `--single-class <class>
  --single-class-output <out>` по **исходному** `source/` APK; выход по
  умолчанию `work/java/single/<class>.java`, лог
  `work/logs/jadx-<class>.log`; ненулевой код jadx допустим, если файл
  создан и непуст.
* `run_ghidra_headless()` — находит `.so` по пути или имени в
  `lib/<abi>/` (stage, затем base), создаёт проект в `work/ghidra/`
  (`<stem>_<abi>`), пишет лог `work/logs/ghidra-<name>.log`; JDK ищется в
  `GHIDRA_JAVA_HOME` → `.tools/jdk-21`/`jdk-17`/`jdk-24` → Java
  лаборатории. Ненулевой код возврата превращается в `ToolError` с
  подсказкой про JDK 21.

### `util.py` / `errors.py`

* `sha256_file`, `human_size`, `now_iso`, `rel_posix`;
* `safe_join(root, rel)` — отклоняет абсолютные пути, диски и `..`;
* `normalize_text`, `read_text_lf`, `encode_text`, `write_text_lf`,
  `atomic_write_bytes` (временный файл в том же каталоге + `os.replace`);
* исключения: `LabError` → `ToolError`, `BuildError`, `VerifyError`,
  `ModError`, `DeviceError`.

## 3. Жизненный цикл данных

```
source/yandex-music-2026.12.2-177rur.apk
        │  lab.py decode (apktool d -f -j 8)
        ▼
work/base + work/base-state.json            (эталон; не редактируется)
        │  lab.py stage --force --mods ... / build --mods ...
        │  robocopy /MIR + apply_mods(order,id)
        ▼
work/stage + work/stage.json                (изменяемая копия)
        │  lab.py build (apktool b → zipalign -P 16 4 → apksigner v2/v3)
        ▼
mobile/android/build/ymusic-customizer.apk
        │  verify (apksigner/zipalign/aapt2/ZIP)
        ▼
work/build/manifest.json
        │  --deploy / lab.py deploy
        ▼
adb install -r → monkey launch → probe → logs/screenshot
```

Особенности выбора stage в `build`:

* `build --mods ...` / `build --all-mods`: stage **всегда** пересоздаётся из
  `work/base` и выбранных модов;
* `build` без `--mods`: собирается текущий `work/stage` (включая ручные
  правки); если stage отсутствует, создаётся stage по умолчанию
  (`core` + `default`); если `stage.json` отсутствует при существующем
  stage — ошибка;
* `stage --force` требует явного `--force` для перезаписи существующего
  stage;
* `build` без `--mods` и с `--mod-dir` не пересоздаёт stage, поэтому
  `--mod-dir` влияет только на `mods`, `stage` и `build --mods/--all-mods`.

## 4. Файлы состояния

### `work/base-state.json`

```json
{
  "schema": 1,
  "decoded_at": "2026-12-25T13:52:24+00:00",
  "source": {"path": "...", "name": "...", "sha256": "...", "size": 47203613, "pinned": true},
  "version_name": "2026.12.2 #177rur",
  "version_code": 24026621,
  "package": "ru.yandex.music",
  "apktool_version": "3.0.3",
  "files": 66197,
  "size_bytes": 547351509,
  "smali_dirs": ["smali", "smali_classes2", "..."],
  "log": "work/logs/decode.log"
}
```

### `work/stage.json`

Хранит `schema`, `created_at`, `mode` (`"mods"`), `source_sha256`,
`apktool_version`, `applied_mods` (id в порядке применения) и
`mod_results`. Каждый элемент `mod_results`: `id`, `name`, `order`,
`core`, `default`, `overlay_files`, `hook`, `deletes`, `touched`, `notes`.
Текущее состояние: `["signature_bypass", "customizer"]`,
изменения относительно base (см. `manifest.json`).

### `work/build/manifest.json`

Структура (`schema: 1`):

* `created_at`, `source`, `base` (содержимое `base-state.json`);
* `stage`: `path`, `meta` (копия `stage.json`) и `changed_vs_base`
  (`added`/`modified`/`deleted`/`counts`);
* `apktool`: `version`, `log`;
* `logs`: `decode`, `apktool_build`, `zipalign_build`, `sign`,
  `apksigner_verify`, `zipalign_verify`, `badging_verify`;
* `output`: `path`, `size`, `sha256`, `verified`, `badging`, `signature`,
  `entries`, `dex_files`.

Манифест всегда описывает **последнюю** сборку и перезаписывается при
каждом `build`; при `build --json --deploy` в stdout-объект добавляется
`deploy` (без перезаписи файла).

Текущая сборка (25.12.2026): размер `49 273 759`, SHA-256
`1ca4ccc7fe0d58022b8abf61df32f55580c7f7cc48043eb326c18e4078797ad7`,
label `YMusic Lab`, `min=24 target=36`, 7 dex, 4 454 ZIP-записи,
сертификат `CN=Android Debug` SHA-256
`76f7c422d1346b5bfcd6a7425a0eedd202a93457ffae5ad623fbb6694f0029a1`.

### Логи

`work/logs/`: `decode.log`, `apktool-build.log`, `zipalign.log`, `sign.log`,
`verify-apksigner.log`, `verify-zipalign.log`, `verify-badging.log`,
`adb-install.log`, `device-logcat.txt`, `jadx-*.log`, `ghidra-*.log`, а
также `verify-cli-*.log` после ручного `lab.py verify`.

## 5. Производительность и особенности Windows

* `robocopy /MIR /MT:24` копирует ~66 тыс. файлов примерно за 17 с;
  `shutil`-фолбэк используется только на не-Windows.
* Первое чтение свежего stage на Windows может занять минуты из-за
  антивирусного сканирования (~293 с для первого `search`); повторные
  поиск и индексация занимают единицы секунд (по замерам ~5,5 с поиск и
  ~4,75 с индекс) за счёт `ThreadPoolExecutor` и батчей по 512 файлов.
* subprocess-вызовы читают весь вывод в память и пишут логи в UTF-8; для
  больших логов (`logcat`) это приемлемо для лабораторного масштаба.
* PowerShell 5.1 при `>` пишет UTF-16, поэтому JSON/скриншоты лучше
  получать через Python/сам `lab.py`, а не через перенаправление `>`.
* `diff_trees` опирается на `mtime` при одинаковом размере; ручное
  редактирование файла в stage без изменения размера и с сохранением
  `mtime` (например, некоторые архиваторы) может быть не замечено —
  обычные редакторы и `ModContext` меняют `mtime`.

## 6. Точки расширения

* **Новый мод**: скопировать `mods/_template` в `mods/<id>`, описать
  `mod.json`, при необходимости положить overlay в `files/`, реализовать
  `apply(stage, ctx)` с точными проверками. Для временных экспериментов —
  внешний каталог с `--mod-dir`.
* **Новая команда CLI**: добавить функцию `cmd_*` и парсер в `lab.py`,
  бизнес-логику держать в `labkit/*`; ошибки поднимать через `LabError`.
* **Новая проверка в `verify`**: расширить `verify_apk()` и
  `format_verify_report()`, при необходимости добавить поля в `output`
  манифеста; критерий `verified` должен оставаться строгим.
* **Новый инструмент анализа**: обёртка в `tools.py` (закрепление версии
  и SHA-256) + функция в `analyze.py`; длительные операции писать в
  `work/logs/` и поддерживать `--json`.
* **Другая версия APK**: обновить `config.py` (source SHA-256, версии),
  перепроверить хуки `signature_bypass`/`customizer`; моды с
  точными строками должны упасть, если структура изменилась, после чего
  обновляются их пары old → new.
