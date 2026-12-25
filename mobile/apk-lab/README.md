# YMusic APK Lab

Лаборатория для работы с ресурсами и модулями Android-приложения Яндекс Музыки.
Целевая версия — **2026.12.2 #177rur** (`ru.yandex.music`, versionCode `24026621`).

## Состав репозитория

| Путь | Назначение |
| --- | --- |
| [lab.py](lab.py) | Точка входа командной строки |
| [labkit/](labkit/) | Код ядра |
| [mods/](mods/) | Модули и шаблон |
| [tests/](tests/) | Автоматические тесты |
| [docs/](docs/) | Техническая документация |

Каталог с `lab.py` — корень отдельного проекта. В составе родительского
репозитория он находится в `mobile/apk-lab/`.

## Локальные данные

После клонирования каталоги `source/`, `.tools/` и `work/` могут отсутствовать.
В них хранятся локальные входные файлы, инструменты и результаты работы.
Исходный APK, ключи подписи и настройки компьютера в репозиторий не входят.
Скриншоты и диагностические отчёты храните в `work/`, поскольку они могут
содержать сведения об аккаунте.

Правила [`.gitignore`](.gitignore) действуют на неотслеживаемые файлы.
Перед коммитом проверьте `git status --short` и `git diff --cached --stat`.
Если файл уже отслеживается, добавление правила не удаляет его из истории.

## Документация

| Файл | Для кого / о чём |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | краткие правила и инварианты для ИИ-агентов и контрибьюторов |
| [`docs/AI_GUIDE.md`](docs/AI_GUIDE.md) | пошаговый плейбук для другой нейросети: как искать код, писать моды, проверять результат |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | устройство `lab.py` / `labkit`, формат состояния, детали конвейера |
| [`docs/REVERSE_ENGINEERING.md`](docs/REVERSE_ENGINEERING.md) | разбор проверки подписи `b03.k`, темы, нативных библиотек, отличий пересборки |
| [`mods/signature_bypass/README.md`](mods/signature_bypass/README.md) | описание core-мода обхода проверки подписи |
| [`mods/lab_theme/README.md`](mods/lab_theme/README.md) | тестовый default-мод: смена цвета кнопки Play (жёлтая → мятная), тема `YMusic Lab` |
| [`mods/lab_brand/README.md`](mods/lab_brand/README.md) | демо-мод `lab_brand`: переименование `My Vibe` → `My Lab Vibe` |
| [`mods/lab_equalizer/README.md`](mods/lab_equalizer/README.md) | опциональный тестовый UI-мод: анимированный эквалайзер над нижней навигацией |
| [`mods/_template/README.md`](mods/_template/README.md) | шаблон нового мода и API `ctx` |

---

## Быстрый старт

В примерах ниже пути приведены относительно родительского репозитория. В отдельном репозитории префикс `mobile/apk-lab/` отсутствует.

```powershell
python mobile/apk-lab/lab.py doctor
python mobile/apk-lab/lab.py decode
python mobile/apk-lab/lab.py mods
python mobile/apk-lab/lab.py stage --force
python mobile/apk-lab/lab.py diff
python mobile/apk-lab/lab.py build
python mobile/apk-lab/lab.py deploy --wait 6
```

Или одной командой — пересоздать stage из модов, собрать, подписать, проверить,
установить и запустить на эмуляторе:

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme --deploy --wait 6
```

Демонстрационный UI-мод `lab_brand` (заголовок `My Lab Vibe` вместо
`My Vibe`) не входит в набор по умолчанию и подключается явно:

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6
```

Установка без `--fresh` поверх сборки с тем же debug-ключом сохраняет вход в
аккаунт; это удобный сценарий проверки UI-модов на уже настроенном устройстве.

Тестовый UI-мод `lab_equalizer` (анимированная капсула-эквалайзер над нижней
навигацией) тоже опциональный:

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand,lab_equalizer --deploy --wait 6
```

Он проверен на эмуляторе: скриншот `work/screenshots/after-equalizer-mod.png`,
UI-узел `content-desc="Music equalizer"` с bounds `[282,2016][797,2158]`.
После проверки stage и итоговый APK возвращены к демо-сборке из трёх модов.

Что происходит при `build`:

1. `work/stage` пересоздаётся из чистого `work/base` и выбранных модов
   (если переданы `--mods` / `--all-mods`; без них собирается текущий stage).
2. `apktool b` компилирует ресурсы и все smali-каталоги в промежуточный APK.
3. `zipalign -P 16 -f 4` выравнивает APK с учётом 16 КБ страниц.
4. `apksigner sign` подписывает **v2 + v3** (v1/v4 отключены) локальным debug-ключом.
5. `verify` проверяет подпись, выравнивание, целостность ZIP и метаданные через
   `aapt2 dump badging`; отчёт пишется в `work/build/manifest.json`.
6. С `--deploy` APK устанавливается через `adb install -r`, приложение
   запускается, затем проверяются PID, верхняя активность, logcat и снимок экрана.

Прогресс и сообщения модов выводятся в **stderr**, результат — в **stdout**.
С флагом `--json` в stdout попадает только валидный JSON (удобно для скриптов и
других ИИ-агентов).

---

## Требования

* **Python 3.11+** (только стандартная библиотека, сторонние пакеты не нужны).
* **Android SDK**: `build-tools/36.0.0` (`aapt2`, `zipalign`, `apksigner`) и
  `platform-tools` (`adb`). Поиск идёт через `ANDROID_HOME` / `ANDROID_SDK_ROOT`
  или стандартный `%LOCALAPPDATA%\Android\Sdk`; можно указать `--sdk <path>`.
* **Java 17+** — используется JBR из Android Studio (`C:\Program Files\Android\Android Studio\jbr`),
  переменная `JAVA_HOME` или `java` в `PATH`.
* **Исходный APK**: `source/yandex-music-2026.12.2-177rur.apk`
  (размер `47 203 613` байт, SHA-256
  `a7b7c9c2d4296b9e4e2cfaf583a644dde603d0517f5ebd412395618fb66ec8a4`).
  Проверяется при каждом decode/build; для другой сборки есть `--allow-other-apk`
  (но моды с точными заменами могут не подойти).
* **Keystore**: `~/.android/debug.keystore` (на Windows
  `%USERPROFILE%\.android\debug.keystore`), alias `androiddebugkey`, пароли
  `android` (переопределяется `--keystore`, `--ks-alias`, `--ks-pass`,
  `--key-pass`).
* **Опционально**:
  * **jadx 1.5.7** — скачивается автоматически в `.tools/` при первом
    `lab.py java` (SHA-256 закреплён в `labkit/config.py`).
  * **Ghidra 12.2** — задаётся через `GHIDRA_HOME` или ищется автоматически
    (`ghidra_*_PUBLIC` в `~/Desktop`, `~/Downloads`, домашнем каталоге); нужна
    только для анализа `.so` (см. `docs/REVERSE_ENGINEERING.md`). Для Ghidra
    нужен JDK 21: `GHIDRA_JAVA_HOME` или `.tools/jdk-21` (JBR 25 из Android
    Studio Ghidra 12.2 не поддерживает).

---

## Структура каталога

```
mobile/apk-lab/
├─ lab.py                  # единый CLI (17 подкоманд)
├─ labkit/                 # библиотека конвейера (только stdlib)
│  ├─ config.py            # пути, версии, SHA-256 закреплённых инструментов/APK
│  ├─ tools.py             # поиск Java/SDK/ADB, загрузка apktool/jadx, запуск команд
│  ├─ workspace.py         # decode, work/base, work/stage, diff, состояния
│  ├─ mods.py              # манифесты модов, выбор, overlay, hook API (ModContext)
│  ├─ pipeline.py          # stage → apktool build → zipalign → sign → manifest
│  ├─ verify.py            # apksigner + zipalign + aapt2 badging + ZIP test
│  ├─ device.py            # install / launch / deploy / probe / logs / screenshot
│  ├─ analyze.py           # search, индекс классов, методы, jadx, Ghidra
│  ├─ util.py / errors.py  # файловые helpers, исключения
├─ mods/
│  ├─ signature_bypass/    # core-мод: обход проверки подписи PassportRuntime
│  ├─ lab_theme/           # default мод и тест смены цвета кнопки Play
│  ├─ lab_brand/           # опциональный демо-мод: заголовок My Lab Vibe
│  ├─ lab_equalizer/       # опциональный тестовый UI-мод: эквалайзер снизу
│  └─ _template/           # заготовка для нового мода
├─ docs/                   # подробная документация
├─ tests/                  # unit-тесты labkit (stdlib unittest, без APK)
├─ source/                 # (gitignore) исходный APK
├─ .tools/                 # (gitignore) apktool_3.0.3.jar, jadx-1.5.7, будущий jdk-21
└─ work/                   # (gitignore) рабочее дерево
   ├─ base/                # эталонный декодированный APK (не редактировать!)
   ├─ stage/               # редактируемая копия base + применённые моды
   ├─ framework/           # framework-res, извлечённый apktool
   ├─ index/               # classes-base.tsv / classes-stage.tsv
   ├─ java/                # результаты декомпиляции jadx
   ├─ build/manifest.json  # паспорт последней сборки
   ├─ logs/                # логи decode/build/sign/verify/adb/logcat
   ├─ screenshots/         # last-screen.png после deploy
   ├─ base-state.json      # метаданные work/base
   └─ stage.json           # метаданные work/stage (применённые моды, заметки)
```

---

## Команды `lab.py`

| Команда | Назначение |
| --- | --- |
| `doctor` | проверить Java, SDK, build-tools, adb, apktool, jadx, Ghidra, keystore, исходный APK, состояние base/stage, устройство и текущий output |
| `decode [--force] [--source APK] [--jobs N]` | декодировать исходный APK apktool в `work/base`; повторный decode без `--force` пропускается, если base готов |
| `mods [--mod-dir DIR]` | показать список модов (id, флаги, порядок, описание, путь к README) |
| `stage [--force] [--mods a,b] [--all-mods] [--mod-dir DIR]` | создать/пересоздать `work/stage` из `work/base` + выбранные моды; без `--force` существующий stage не перезаписывается |
| `diff` | показать, какие файлы `work/stage` отличаются от `work/base` (M/A/D) |
| `build [--mods a,b] [--all-mods] [--mod-dir DIR] [-o APK] [--install] [--deploy]` | собрать APK из stage; с `--mods`/`--all-mods` сначала пересоздать stage; `--deploy` = установить + запустить + проверить; `--install` = только установить |
| `verify [APK]` | проверить APK (по умолчанию `mobile/build/apk-lab/ymusic-lab.apk`): подпись v2/v3, zipalign 16 КБ, ZIP, badging |
| `install [APK] [--fresh]` | установить APK через adb (`--fresh` сначала удаляет пакет, стирая данные приложения) |
| `launch [--keep-log]` | force-stop, очистить logcat (если не `--keep-log`) и запустить приложение через monkey |
| `deploy [APK] [--fresh] [--wait N]` | install + launch + probe: PID, активность, запрещённые строки logcat, скриншот |
| `logs [--lines N] [--grep REGEX] [--full]` | показать отфильтрованный logcat приложения с устройства |
| `search QUERY [--regex] [-i] [--glob G] [--path P] [--context N] [--max N] [--base]` | искать текст в smali/resources/assets (по умолчанию в `work/stage`, с `--base` — в `work/base`) |
| `find-class QUERY [--limit N] [--base]` | найти smali-классы по дескриптору, пути или имени исходника (использует индекс) |
| `methods CLASS [--base]` | перечислить `.method` выбранного smali-класса с номерами строк |
| `index [--force] [--base]` | построить/обновить индекс классов `work/index/classes-*.tsv` |
| `java CLASS [--print] [--output PATH]` | декомпилировать один класс исходного APK через jadx в Java |
| `ghidra LIB [--name PROJECT]` | импортировать нативную библиотеку в Ghidra headless (нужен JDK 21) |

Общие флаги:

* `--json` — машинный вывод (у `doctor`, `decode`, `mods`, `stage`, `diff`,
  `build`, `verify`, `deploy`, `search`, `find-class`, `methods`, `index`,
  `java`, `ghidra`).
* `--mod-dir DIR` (можно повторять) — дополнительный каталог с модами; моды из
  него участвуют в `mods`, `stage`, `build` наравне со встроенными.
* `--serial ID` — выбрать устройство, если подключено несколько (или переменная
  `ANDROID_SERIAL`). Если устройство одно, выбирается автоматически.
* `--sdk PATH` — переопределить путь к Android SDK.

Примеры:

```powershell
# Проверка готовности
python mobile/apk-lab/lab.py doctor

# Поиск строки в декодированном коде
python mobile/apk-lab/lab.py search "application signature mismatch"

# Поиск по регулярному выражению только в smali
python mobile/apk-lab/lab.py search "PassportRuntime" --glob "*.smali" -i --context 2

# Класс, его методы и Java-декомпиляция
python mobile/apk-lab/lab.py find-class b03
python mobile/apk-lab/lab.py methods b03
python mobile/apk-lab/lab.py java b03 --print

# Сборка только core-мода (без темы) в отдельный файл
python mobile/apk-lab/lab.py build --mods signature_bypass -o mobile/apk-lab/work/test-core.apk

# Сборка с внешним тестовым модом
python mobile/apk-lab/lab.py mods --mod-dir C:\mods
python mobile/apk-lab/lab.py build --mod-dir C:\mods --mods my_mod -o mobile/apk-lab/work/test-mod.apk

# Проверка и установка готового APK
python mobile/apk-lab/lab.py verify
python mobile/apk-lab/lab.py deploy --wait 6
python mobile/apk-lab/lab.py logs --lines 40
```

---

## Моды

Мод — это каталог `mods/<name>/` с файлом `mod.json` и хотя бы одним из:
`hook.py`, каталог `files/` (overlay), список `deletes`.

```json
{
  "id": "my_mod",
  "name": "My mod",
  "description": "Что меняет мод",
  "version": "0.1",
  "core": false,
  "default": false,
  "order": 100,
  "applies_to": {"versionName": "2026.12.2 #177rur", "versionCode": 24026621},
  "hook": "hook.py",
  "files": "files",
  "docs": "README.md"
}
```

* `id` — уникальный идентификатор (`[a-z0-9_-]+`); используется в `--mods`.
* `core: true` — мод подключается **всегда**, даже если указан явный список
  `--mods`. Сейчас это `signature_bypass` (order 0).
* `default: true` — мод подключается по умолчанию (когда `--mods` не задан).
  Сейчас это `lab_theme` (order 10).
* Явный `--mods a,b` отключает все `default`-моды, оставляя только `core` +
  перечисленные. `--all-mods` подключает все найденные моды.
* Порядок применения: сортировка по `(order, id)`.

Встроенные моды:

| id | флаги | order | Что делает |
| --- | --- | --- | --- |
| `signature_bypass` | `core` | 0 | нейтрализует ветку `if-eqz` в `smali/b03.smali` → `PassportRuntime` идёт по успешному пути |
| `lab_theme` | `default` | 10 | `app_name_full` → `YMusic Lab` в 4 локалях, иконка, 10 цветов |
| `lab_brand` | опциональный (`default: false`) | 20 | `rup_block_title`: `My Vibe` → `My Lab Vibe` (и локализованные варианты) |
| `lab_equalizer` | опциональный тестовый (`default: false`) | 30 | добавляет `com.ymusic.lab.EqualizerView` в `activity_main_layout.xml`: анимированная капсула-эквалайзер над нижней навигацией |

Подробности и проверка каждого мода — в `mods/<id>/README.md`.

Порядок применения мода к stage:

1. **overlay**: все файлы из `files/` копируются в stage с тем же относительным
   путём (перезаписывая существующие).
2. **deletes**: удаляются пути из списка `deletes`.
3. **hook**: вызывается `apply(stage, ctx)` из `hook.py`.

API `ctx` (см. [`mods/_template/README.md`](mods/_template/README.md)):

| Метод | Поведение |
| --- | --- |
| `ctx.read_text(rel)` | читает UTF-8, переводы строк нормализуются в `\n` |
| `ctx.write_text(rel, text)` | атомарно пишет, сохраняя исходный CRLF/LF файла |
| `ctx.write_bytes(rel, data)` | атомарная запись бинарных данных |
| `ctx.replace(rel, old, new, count=1)` | точная замена с проверкой числа вхождений (ошибка, если совпадений не `count`) |
| `ctx.replace_regex(rel, pattern, repl, count=1, flags=0)` | regex-замена с проверкой числа вхождений |
| `ctx.delete(rel, missing_ok=False)` | удалить файл/каталог из stage |
| `ctx.path(rel)` | абсолютный путь внутри stage (с защитой от `..`) |
| `ctx.log(message)` | сообщение в stderr и в заметки мода в `stage.json` / `manifest.json` |

Все пути в `ctx` — относительно корня декодированного APK (`smali/...`,
`res/values/strings.xml`, `assets/...`). Хук обязан падать с понятной ошибкой,
если ожидаемая структура исходника изменилась: лучше упасть при сборке, чем
молча собрать нерабочий APK.

Быстрый рецепт нового мода:

```powershell
Copy-Item -Recurse mobile/apk-lab/mods/_template mobile/apk-lab/mods/my_mod
# правим mods/my_mod/mod.json, hook.py, files/, README.md
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,my_mod
python mobile/apk-lab/lab.py diff
python mobile/apk-lab/lab.py deploy --wait 6
```

Для временных экспериментов мод не обязательно класть в `mods/`: создайте его
в любом каталоге и передайте `--mod-dir <каталог>` (каталог содержит подпапки
модов с `mod.json`).

---

## Проверка качества сборки

`verify` и `build` считают APK валидным, только если одновременно выполнено:

* `apksigner verify --verbose --print-certs` — успешно, подписи **v2** и **v3**
  включены (`v1` и `v4` намеренно выключены);
* `zipalign -c -P 16 4` — успешно (выравнивание 4 байта и 16 КБ страницы для
  нативных библиотек);
* ZIP читается без ошибок (`ZipFile.testzip()`), внутри есть `resources.arsc`
  и `classes*.dex`;
* `aapt2 dump badging` читает манифест: пакет `ru.yandex.music`,
  versionCode `24026621`, versionName `2026.12.2 #177rur`.

Полный отчёт сохраняется в `mobile/apk-lab/work/build/manifest.json`:
применённые моды, список изменённых файлов, хэш/размер APK, badging, схемы
подписи, сертификат, список dex, пути к логам.

`deploy` (и `build --deploy`) запускает `probe`:

* `adb shell pidof ru.yandex.music` непустой сразу после ожидания и через 2 с;
* верхняя активность принадлежит `ru.yandex.music`, **либо** наверху системный
  диалог разрешений (`GrantPermissionsActivity`), а активность приложения жива
  под ним в стеке (первый запуск);
* в logcat нет строк `application signature mismatch`,
  `Passport initial error`, `FATAL EXCEPTION`, `E/AndroidRuntime`,
  `ru.yandex.music ... System.exit called`;
* делается скриншот `work/screenshots/last-screen.png` и сохраняется
  `work/logs/device-logcat.txt`.

Текущая проверка (25.12.2026, `emulator-5554`, Android 17 / API 37, x86_64):

```
Result:       PASS
PID:          22403 (after 2s: 22403)
Top activity: ru.yandex.music/.main.MainScreenActivity
```

Дополнительно проверено на авторизованном аккаунте (установка без `--fresh`
поверх предыдущей сборки с тем же ключом):

* главный экран загрузился, сессия сохранилась;
* вместо `My Vibe` отображается `My Lab Vibe` (мод `lab_brand`, видно на
  `work/screenshots/after-brand-mod.png` и в `uiautomator dump`:
  `content-desc="My Lab Vibe"`);
* кнопка Play стала мятной `#62F5D0` вместо жёлтой (мод `lab_theme`);
* в logcat нет ошибок подписи и крашей.

После первого запуска на эмуляторе был системный запрос разрешений
(`POST_NOTIFICATIONS` / `RECORD_AUDIO`). Для чистого прохода `probe` без
примечания о диалоге разрешения были выданы вручную:

```powershell
adb -s emulator-5554 shell pm grant ru.yandex.music android.permission.POST_NOTIFICATIONS
adb -s emulator-5554 shell pm grant ru.yandex.music android.permission.RECORD_AUDIO
```

---

## Жизненный цикл и типичные сценарии

### 1. Быстро поменять ресурс или smali

```powershell
python mobile/apk-lab/lab.py stage --force
# отредактировать файлы в mobile/apk-lab/work/stage/...
python mobile/apk-lab/lab.py diff        # проверить, что изменилось
python mobile/apk-lab/lab.py build       # соберёт текущий stage
python mobile/apk-lab/lab.py deploy --wait 6
```

### 2. Оформить изменение как мод (рекомендуется)

Создать `mods/<id>/`, описать изменения в `hook.py` / `files/`, собрать:

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,<id> --deploy --wait 6
```

`work/stage` будет пересоздан из `work/base` и выбранных модов; ручные правки
в stage при этом теряются (они должны быть перенесены в мод).

### 3. Другая версия/сборка APK

```powershell
python mobile/apk-lab/lab.py decode --force --source path\to\other.apk --allow-other-apk
```

Внимание: `signature_bypass` ищет конструкцию по строке
`Internal error, application signature mismatch` и падает, если паттерн не
найден или неоднозначен. `lab_theme` требует точных старых значений ресурсов.
Для новой версии может понадобиться обновить хуки.

### 4. Только обход подписи (без темы)

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass -o mobile/apk-lab/work/ymusic-core.apk
```

Label в этом случае останется `Yandex Music`; это проверено на тестовой сборке.

---

## Диагностика проблем

| Симптом | Что делать |
| --- | --- |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` / `signatures do not match` | на устройстве стоит сборка с другим ключом; `lab.py deploy --fresh` или `install --fresh` (удалит данные приложения) |
| На эмуляторе висит диалог разрешений | примите его вручную или выдайте разрешения через `adb shell pm grant ...`; `probe` также считает такой экран PASS с примечанием, если активность приложения в стеке |
| `Unexpected source APK checksum` | положите оригинальный APK с закреплённым SHA-256 в `source/` или используйте `--allow-other-apk` |
| `apktool` упал при сборке | смотрите `work/logs/apktool-build.log`; проверьте, что не редактировали `work/base`; попробуйте `lab.py decode --force` |
| `jadx` вернул код 3 | это нормально при неполном classpath: команда `java` успешна, если файл создан; подробности в `work/logs/jadx-<class>.log` |
| `Ghidra headless failed` / `Failed to find a supported JDK` | Ghidra 12.2 не работает на JBR 25; установите JDK 21 и задайте `GHIDRA_JAVA_HOME` (или положите JDK в `.tools/jdk-21`). Ghidra опциональна |
| Первый `search` после копирования stage идёт ~1–5 минут | на Windows антивирус сканирует ~66 тыс. новых файлов при первом чтении; поиск/индексация распараллелены, повторные запуски ~5 с |
| `No active stage` | выполните `lab.py stage --force` или `lab.py build --mods ...` |
| Ошибка мода `expected 1 match(es) ... found 0` | изменился исходник/версия; обновите точную строку в хуке, не ослабляйте проверку без необходимости |

---

## Ограничения и замечания

* Проверена работа standalone-приложения на эмуляторе Android 17 (x86_64):
  запуск, обход проверки подписи, отображение темы и демо-мода `lab_brand` на
  авторизованном аккаунте (сессия сохраняется при установке без `--fresh`).
  Оплата, push-уведомления и серверные функции отдельно не проверялись.
* Сборка подписана отладочным ключом (`CN=Android Debug`), а не оригинальной
  подписью Яндекса; это ожидаемо для модификации и требует `signature_bypass`.
* Пересборка apktool не побитово идентична оригиналу: имена ресурсов
  деобфусцируются, ZIP-структура и подпись меняются (подробнее в
  `docs/REVERSE_ENGINEERING.md`). Это нормально.
* Проект не трогает соседний worktree `mobile/build/apk-experiment` и не
  запускает/не закрывает эмулятор — `adb`-команды работают только с уже
  запущенным устройством.
* APK, декодированные файлы и инструменты не коммитятся (`.gitignore`).
  Используйте проект только для личных исследований и тестирования с учётом
  лицензии/прав на приложение.
