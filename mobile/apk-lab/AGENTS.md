# AGENTS.md — правила для ИИ-агентов и контрибьюторов

Краткая карта проекта и обязательные инварианты. Подробности:

* [`README.md`](README.md) — обзор, команды, требования, диагностика.
* [`docs/AI_GUIDE.md`](docs/AI_GUIDE.md) — практический плейбук по модификации.
* [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — устройство `labkit` и конвейера.
* [`docs/REVERSE_ENGINEERING.md`](docs/REVERSE_ENGINEERING.md) — разбор `b03.k`,
  проверки подписи, темы, нативных библиотек и тестовых модов.

## Что это

`mobile/apk-lab` — автономная лаборатория модификации standalone-сборки
Яндекс Музыки `2026.12.2 #177rur` (`ru.yandex.music`, versionCode `24026621`),
написанная на стандартной библиотеке Python 3.11+. Конвейер:

```
source APK → apktool decode → work/base (эталон, не редактируется)
                                   │
mods/<id> (mod.json + hook.py + files/) → work/stage → apktool build
                                   → zipalign → apksigner (v2+v3) → verify
                                   → work/build/manifest.json
                                   → deploy (adb install/launch/probe/logcat/screenshot)
```

Корень проекта — каталог, содержащий `lab.py`. Префикс `mobile/apk-lab/` в примерах относится к родительскому репозиторию.

## Архитектура

* `lab.py` — CLI (17 подкоманд), только разбор аргументов и вывод.
* `labkit/` — переиспользуемая библиотека: `config`, `tools`, `workspace`,
  `mods`, `pipeline`, `verify`, `device`, `analyze`, `util`, `errors`.
* `mods/<id>/` — независимые моды: `mod.json`, `hook.py`, опциональные
  `files/` (overlay) и `README.md`.
* `mods/signature_bypass` — обязательный `core`-мод (обход проверки подписи
  PassportRuntime).
* `mods/lab_theme` — `default`-мод и тестовый пример смены цвета кнопки Play
  (жёлтая → мятная), а также названия, иконки и акцентных цветов.
* `mods/lab_brand`, `mods/lab_equalizer` — опциональные демо-/UI-моды
  (`default: false`), подключаются явно.
* `mods/_template/` — заготовка нового мода и документация API `ctx`.
* `tests/` — быстрые unit-тесты `labkit` без APK и Android SDK.
* `source/`, `.tools/`, `work/` — локальные/регенерируемые данные, исключены
  из git через `.gitignore`. Сюда попадают исходный APK, скачанные инструменты,
  декодированные деревья, логи, скриншоты и собранные APK.

## Жёсткие правила

1. **Не редактировать `work/base` и исходный APK.** Все изменения — только через
   моды (`mods/<id>/`) или временно в `work/stage` после `lab.py stage --force`.
2. **`signature_bypass` — обязательный core-мод** для любой пересобранной и
   заново подписанной сборки. Он подключается автоматически, даже если указан
   явный `--mods`.
3. **Ошибки модов должны быть громкими:** точные замены через `ctx.replace` с
   проверкой числа вхождений; если структура исходника изменилась — падать с
   `ModError`, а не собирать молча нерабочий APK.
4. **Только стандартная библиотека Python** (Python 3.11+). Внешние Python-
   зависимости не добавлять.
5. **Новые изменения оформлять модом**, если это не разовый эксперимент;
   шаблон — `mods/_template/`.
6. **Не коммитить** `source/`, `.tools/`, `work/`, `build/`, `*.apk`, `*.idsig`
   и кеши. Ветка должна содержать только исходники, моды, тесты и документацию.
7. **Не трогать чужие рабочие деревья/worktree и незакоммиченные изменения
   пользователя.** Не делать `git reset`, `git clean`, `git checkout -- .`.
8. **Не запускать и не убивать эмулятор.** `device.py` работает только с уже
   подключённым устройством через `adb`; `--fresh` допустим только при реальной
   необходимости (стирает данные приложения). Без `--fresh` установка поверх
   сборки с тем же debug-ключом сохраняет сессию.
9. **Не оставлять проект в сломанном состоянии.** После экспериментов вернуть
   финальную демо-сборку:
   `python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6`.
   Без `lab_brand` набор по умолчанию — `signature_bypass,lab_theme`.

## Быстрые команды

```powershell
# Статические проверки и unit-тесты (без устройства и APK)
python -m compileall -q mobile/apk-lab/lab.py mobile/apk-lab/labkit mobile/apk-lab/mods mobile/apk-lab/tests
python -m unittest discover -s mobile/apk-lab/tests -v

# Диагностика окружения и список модов
python mobile/apk-lab/lab.py doctor
python mobile/apk-lab/lab.py mods

# Исследование декодированного APK
python mobile/apk-lab/lab.py diff
python mobile/apk-lab/lab.py search "application signature mismatch"
python mobile/apk-lab/lab.py find-class b03
python mobile/apk-lab/lab.py methods b03
python mobile/apk-lab/lab.py java b03 --print

# Демо-сборка: stage из модов → build → sign → verify → install/launch/probe
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6

# Проверка и диагностика уже собранного APK
python mobile/apk-lab/lab.py verify
python mobile/apk-lab/lab.py deploy --wait 6
python mobile/apk-lab/lab.py logs --lines 60
```

* Прогресс/логи — в **stderr**; результат — в **stdout**; с `--json` stdout
  содержит только валидный JSON.
* `build` без `--mods` собирает **текущий** `work/stage`. `--mods`/`--all-mods`
  пересоздают stage из `work/base` (ручные правки в stage теряются).
* Внешние моды: `--mod-dir <каталог>` (каталог содержит подпапки с `mod.json`).
* `build --mods signature_bypass -o <файл>` собирает сборку без темы (label
  остаётся `Yandex Music`) — удобно для проверки выборки модов.

## Чек-лист перед завершением задачи

1. `python -m compileall -q mobile/apk-lab/lab.py mobile/apk-lab/labkit mobile/apk-lab/mods mobile/apk-lab/tests`
2. `python -m unittest discover -s mobile/apk-lab/tests -v` — `OK`.
3. `python mobile/apk-lab/lab.py doctor` — `doctor: OK` (Ghidra опциональна).
4. Если меняли код/моды: сборка демо-набора с `--deploy --wait 6` —
   `Verified: OK`, `Result: PASS`, чистый logcat.
5. `python mobile/apk-lab/lab.py verify` — `Label: YMusic Lab`, v2/v3 = yes,
   `min=24 target=36`, 7 dex.
6. `work/build/manifest.json` соответствует последней сборке; `work/stage.json`
   содержит `signature_bypass`, `lab_theme` (и `lab_brand`, если собирали
   демо-набор).
7. Временные файлы/тестовые APK/`__pycache__` убраны; `git status --short` чистый
   (кроме намеренно игнорируемых локальных `source/`, `.tools/`, `work/`).

## Окружение (ожидаемые инструменты)

* **Python 3.11+**, только стандартная библиотека.
* **Java 17+**: `JAVA_HOME`, Android Studio JBR или `java` в `PATH`.
* **Android SDK**: `ANDROID_HOME` / `ANDROID_SDK_ROOT` или типовое расположение
  (`%LOCALAPPDATA%\Android\Sdk`, `~/Android/Sdk`, `~/Library/Android/sdk`);
  build-tools `36.0.0` (иначе самые новые) и `platform-tools` (`adb`).
* **Debug keystore**: `~/.android/debug.keystore`, alias `androiddebugkey`,
  пароль `android` (можно переопределить флагами CLI).
* **apktool 3.0.3** и **jadx 1.5.7** скачиваются автоматически в `.tools/` с
  проверкой SHA-256.
* **Ghidra 12.2** (опционально): `GHIDRA_HOME` или авто-поиск `ghidra_*_PUBLIC`
  в `~/Desktop`, `~/Downloads`, домашнем каталоге; нужен JDK 21 через
  `GHIDRA_JAVA_HOME` или `.tools/jdk-21`.
