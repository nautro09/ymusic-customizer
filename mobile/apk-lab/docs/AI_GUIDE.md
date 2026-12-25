# AI_GUIDE — практический плейбук для ИИ-агента

Этот документ написан для другой нейросети (или инженера), которой нужно
безопасно и воспроизводимо модифицировать APK Яндекс Музыки в
`mobile/apk-lab`. Здесь — что читать, какие команды выполнять, как оформлять
изменения и по каким критериям проверять результат.

## 1. Прочитайте в первую очередь

1. [`../AGENTS.md`](../AGENTS.md) — инварианты и быстрые команды.
2. [`ARCHITECTURE.md`](ARCHITECTURE.md) — как устроены `lab.py` и `labkit`.
3. [`REVERSE_ENGINEERING.md`](REVERSE_ENGINEERING.md) — что уже выяснено про
   приложение (проверка подписи `b03.k`, тема, нативные библиотеки).
4. [`../mods/_template/README.md`](../mods/_template/README.md) — API модов.
5. Запустите `python mobile/apk-lab/lab.py doctor` и убедитесь, что `doctor: OK`.

Пути с префиксом `mobile/apk-lab/` относятся к родительскому репозиторию. В отдельном проекте корнем служит папка с `lab.py`.

## 2. Что уже есть в проекте

* **Оригинал**: `mobile/apk-lab/source/yandex-music-2026.12.2-177rur.apk`
  (SHA-256 закреплён в `labkit/config.py`).
* **`work/base`** — декодированный apktool оригинал: `smali/`, `smali_classes2..7/`,
  `res/`, `AndroidManifest.xml`, `assets/`, `lib/<abi>/*.so`, `apktool.yml`.
* **`work/stage`** — редактируемая копия `work/base` с применёнными модами
  текущей демо-сборки: `signature_bypass`, `lab_theme`, `lab_brand`.
* **Моды**:
  * `mods/signature_bypass` — core, обходит проверку подписи PassportRuntime
    (без него любая пересобранная сборка падает в цикл `application signature
    mismatch` и `System.exit`).
  * `mods/lab_theme` — default, меняет название на `YMusic Lab`, иконку и
    10 цветов.
  * `mods/lab_brand` — опциональный демо-мод (`default: false`): меняет
    заголовок `rup_block_title` (`My Vibe` → `My Lab Vibe` и локализованные
    варианты). Включён в текущую установленную демо-сборку.
  * `mods/lab_equalizer` — опциональный тестовый UI-мод (`default: false`):
    добавляет `com.ymusic.lab.EqualizerView` в `activity_main_layout.xml` —
    анимированную капсулу-эквалайзер над нижней навигацией (подключается явно
    через `--mods`; в финальную демо-сборку не входит).
  * `mods/_template` — заготовка нового мода.
* **Сборка**: `python mobile/apk-lab/lab.py build ...` →
  `mobile/build/apk-lab/ymusic-lab.apk` + `work/build/manifest.json`.
  Текущий проверенный APK — демо-сборка с тремя модами; на авторизованном
  аккаунте открывается `ru.yandex.music/.main.MainScreenActivity` с заголовком
  `My Lab Vibe` и мятной кнопкой Play.
* **Проверка**: `verify` (подпись v2/v3, zipalign 16 КБ, ZIP, aapt2 badging),
  `deploy` (adb install/launch/probe/logcat/screenshot).
* **Анализ**: `search`, `find-class`, `methods`, `index`, `java` (jadx),
  `ghidra` (опционально, нужен JDK 21).

## 3. Инварианты

* **Никогда не редактируйте `work/base` и исходный APK.** Только `work/stage`
  (временно) или моды `mods/<id>/` (постоянно). `work/base` — эталон для diff,
  overlay и отката.
* **`signature_bypass` обязателен** в любой устанавливаемой сборке. Он `core` и
  подключается автоматически.
* **Не трогайте `mobile/build/apk-experiment`** (отдельный worktree) и не
  делайте `git reset`/`git clean` — в репозитории есть чужие изменения.
* **Не запускайте и не убивайте эмулятор.** `deploy`/`install` работают только
  с уже запущенным `emulator-5554` (или другим устройством из `adb devices`).
* **После экспериментов восстановите финальное состояние**:
  `python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6`
  (набор по умолчанию без демо-мода — `signature_bypass,lab_theme`).
  Не используйте `--fresh` без необходимости: на эмуляторе пользователь вошёл
  в аккаунт, а установка без `--fresh` с тем же debug-ключом сохраняет
  сессию.
* **Не ослабляйте проверки модов**: точные замены с `count=1`, падение при
  несовпадении структуры. Ошибка на этапе сборки лучше нерабочего APK.
* **Только stdlib Python**; новые зависимости не добавляйте.

## 4. Рабочий цикл

```
1. Понять задачу и найти код        search / find-class / methods / java
2. Проверить гипотезу на stage      lab.py stage --force → правка work/stage → build
   (или сразу оформить мод)
3. Оформить изменение как мод       mods/<id>/{mod.json,hook.py,files/,README.md}
4. Собрать и проверить              build --mods ... → verify → deploy --wait 6
5. Убедиться в чистом logcat        logs --lines 60
6. Вернуть финальную сборку         build --mods signature_bypass,lab_theme,lab_brand --deploy
7. Прибрать временные файлы         diff, manifest.json, git status
```

Помните: `build` без `--mods` собирает **текущий** `work/stage` (включая ручные
правки). `build --mods ...` и `stage --force` **пересоздают** stage из
`work/base`, теряя ручные правки.

## 5. Рецепты исследования

### 5.1. Найти строку или фрагмент кода

```powershell
python mobile/apk-lab/lab.py search "application signature mismatch"
python mobile/apk-lab/lab.py search "PassportRuntime" --glob "*.smali" -i
python mobile/apk-lab/lab.py search "if-eqz" --path smali/b03.smali --context 2
python mobile/apk-lab/lab.py search "class=\"..." --regex ...
```

* По умолчанию поиск идёт по `work/stage` (если stage готов), иначе по
  `work/base`; флаг `--base` — принудительно по эталону.
* Без `--path` сканируются `smali*`, `res*`, `assets`, `unknown`,
  `AndroidManifest.xml`, `apktool.yml`. `lib/` (бинарные `.so`) и `original/`
  пропускаются — для них используйте `strings`/Ghidra.
* `--path` может указывать файл или каталог, включая `lib`.
* Первый поиск после свежего копирования stage на Windows может занять минуты
  (антивирус сканирует ~66 тыс. файлов при первом чтении). Повторный — ~5 с.
  Не убивайте процесс, дождитесь результата.

### 5.2. Найти класс, методы и Java-код

```powershell
python mobile/apk-lab/lab.py find-class b03
python mobile/apk-lab/lab.py find-class "Lb03;"
python mobile/apk-lab/lab.py methods b03
python mobile/apk-lab/lab.py java b03 --print
python mobile/apk-lab/lab.py java b03 --output mobile/apk-lab/work/java/b03.java
```

* `find-class` ищет по индексу `work/index/classes-stage.tsv` (дескриптор, путь,
  `SourceFile`). Индекс строится автоматически; обновить:
  `lab.py index --force` (для base — `--base --force`).
* `methods` печатает строки `.method` с номерами строк в smali-файле.
* `java` декомпилирует класс **из оригинального `source/` APK** (не из stage и
  не из собранного APK) через jadx. Это удобно для понимания логики, но
  проверять применённый патч нужно на собранном APK или на эмуляторе.
  * jadx часто возвращает код 3 из-за неполного classpath — это нормально:
    команда успешна, если файл создан (см. `work/logs/jadx-*.log`).
  * Для проверки уже пропатченного APK можно запустить jadx вручную:
    ```powershell
    & 'C:\Program Files\Android\Android Studio\jbr\bin\java.exe' -Xmx6G `
      -cp mobile/apk-lab/.tools/jadx-1.5.7/lib/jadx-1.5.7-all.jar `
      jadx.cli.JadxCLI --single-class b03 `
      --single-class-output mobile/apk-lab/work/java/b03-built.java `
      mobile/build/apk-lab/ymusic-lab.apk
    ```
    В пропатченной сборке в `k(...)` уже нет ветки с
    `application signature mismatch` — jadx схлопывает мёртвый блок.

### 5.3. Особенности smali

* Файлы в `work/base` имеют **CRLF**. В хуках используйте `ctx.read_text` /
  `ctx.write_text` / `ctx.replace` — они нормализуют переводы строк и
  восстанавливают исходный стиль.
* Метки (`:cond_10`, `:goto_7`) действуют в пределах метода. При структурном
  поиске ограничивайте диапазон `.method ... .end method` (см.
  `mods/signature_bypass/hook.py`).
* Регистры (`v0`, `p0`) и `.locals` менять только осознанно; при добавлении
  инструкций следите за количеством регистров.
* Строки в smali — `const-string vX, "..."`; строковые ресурсы —
  `const-string` + `invoke-virtual ... getString` или прямая ссылка на
  `R.string.*` в коде (после apktool — числовые id в `const`).
* Для простых ветвлений достаточно заменить условный переход на комментарий
  (как в `signature_bypass`) или на безусловный `goto`.

## 6. Рецепты модов

### 6.1. Создать мод

```powershell
Copy-Item -Recurse mobile/apk-lab/mods/_template mobile/apk-lab/mods/my_mod
```

1. В `mod.json` задайте уникальный `id` (`[a-z0-9_-]+`), `name`, `description`,
   `version`, `order`, `core: false`, `default: false`.
2. Реализуйте `apply(stage, ctx)` в `hook.py` и/или положите файлы в `files/`.
3. Опишите мод в `README.md`.
4. Соберите с явным списком:
   `python mobile/apk-lab/lab.py build --mods my_mod` (core подключится сам;
   `lab_theme` не подключится, если не указан явно).

Временный мод можно держать вне репозитория:

```powershell
python mobile/apk-lab/lab.py build --mod-dir C:\temp\my_mods --mods my_mod -o mobile/apk-lab/work/test.apk
```

`--mod-dir` указывает каталог, внутри которого лежат подпапки модов с
`mod.json`. UTF-8 с BOM в `mod.json` допускается.

### 6.2. Изменить ресурсы (overlay)

Положите новые файлы в `mods/<id>/files/` с тем же путём относительно корня
декодированного APK:

```
mods/my_mod/files/res/drawable/ic_launcher_background.xml
mods/my_mod/files/res/drawable/ic_launcher_foreground.xml
mods/my_mod/files/assets/my_config.json
```

Overlay копируется до вызова `hook.py`. Если файла ещё нет в `work/base`,
он просто добавится (`A ...` в `lab.py diff`). Новые XML-ресурсы должны быть
валидными для aapt2; новые ID ресурсов apktool генерирует сам.

### 6.3. Изменить XML/values точечно

```python
ctx.replace(
    "res/values/strings.xml",
    '<string name="app_name_full">Yandex Music</string>',
    '<string name="app_name_full">YMusic Lab</string>',
    count=1,
)
```

* `ctx.replace` требует точного совпадения и ровно `count` вхождений; иначе
  `ModError`.
* Для нескольких локалей перебирайте все файлы (`res/values*/strings.xml`) или
  явный список, как в `mods/lab_theme/hook.py`.
* Цвета: `<color name="...">#ffRRGGBB</color>` в `res/values/colors.xml`
  (значения в apktool обычно в формате `#aarrggbb`).
* Для регулярных правок есть `ctx.replace_regex(rel, pattern, repl, count=1)`.

### 6.4. Изменить smali

Сначала найдите цель (`search`, `methods`, `java`), затем сделайте точную
замену:

```python
ctx.replace(
    "smali/example/Foo.smali",
    "    const/4 v0, 0x0\n",
    "    const/4 v0, 0x1\n",
    count=1,
)
```

Для структурных правок (когда номер строки/метки может измениться) пишите
небольшой поиск по строкам, как в `mods/signature_bypass/hook.py`:
валидируйте окружение, требуйте ровно один кандидат, падайте при
неоднозначности, добавляйте маркер от повторного применения.

### 6.5. Манифест, assets, нативные библиотеки

* `AndroidManifest.xml` — обычный XML; правьте через `ctx.replace` с точным
  контекстом (атрибуты, namespace). После сборки проверьте badging/установку.
* `assets/...` — overlay-файлом или `ctx.write_text/write_bytes`.
* `lib/<abi>/*.so` — overlay-файлом (замена `.so`). Помните о 4 ABI:
  `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`; для эмулятора x86_64 нужна
  как минимум `x86_64`. Нативные библиотеки не проверяются подписью отдельно,
  но при замене легко получить краш — проверяйте `logcat`.

### 6.6. Удаление файлов

В `mod.json`: `"deletes": ["relative/path", ...]` — удаляется до вызова hook.

### 6.7. Проверка мода без порчи финального результата

* Собирайте тестовые варианты в отдельный файл:
  `-o mobile/apk-lab/work/tmp/test.apk` (каталог `work/tmp` можно создать).
* После тестов удалите временный APK и верните финальный stage/APK:
  `build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6`.
* `work/build/manifest.json` всегда описывает **последнюю** сборку; не
  оставляйте его от тестовой сборки.

## 7. Проверка и критерии приёмки

### 7.1. Сборочные проверки (`verify` / `build`)

Ожидаемый вывод:

```
Verified:   OK
Package:    ru.yandex.music  versionName=2026.12.2 #177rur  versionCode=24026621
Label:      YMusic Lab
SDK:        min=24 target=36
Schemes:    v1=no, v2=yes, v3=yes, v3.1=no, v4=no
ZIP:        4454 entries, dex=classes.dex ... classes7.dex
Labels:     en=YMusic Lab, kk=YMusic Lab, ru=YMusic Lab, uz=YMusic Lab
```

* `v2=yes` и `v3=yes` обязательны; v1/v4 выключены намеренно.
* `zipalign -c -P 16 4` должен быть успешен.
* `4454 entries` — норма для чистой сборки (4 457 в оригинале минус 3 файла
  v1-подписи `META-INF`); overlay-файлы могут менять число.
* Если label `Yandex Music` — вероятно, `lab_theme` не был выбран.

### 7.2. Проверка на устройстве (`deploy`)

Ожидается `Result: PASS`:

* PID `ru.yandex.music` жив сразу и через 2 с;
* верхняя активность — `ru.yandex.music/...` (на авторизованном аккаунте
  обычно `.main.MainScreenActivity`; до входа/на первом запуске возможны
  `.entry.EntryScreenActivity` или `.gdpr.GdprScreenActivity`), либо системный
  диалог разрешений при живой активности приложения в стеке (тогда в выводе
  будет `Note: system permission dialog is on top...`);
* в logcat нет `application signature mismatch`, `Passport initial error`,
  `FATAL EXCEPTION`, `E/AndroidRuntime`, `ru.yandex.music ... System.exit called`.
  (Строки `I/AndroidRuntime ... Monkey` и `app_process System.exit` от процесса
  `monkey` — это не приложение; не пугайтесь.)
* Скриншот: `work/screenshots/last-screen.png`; лог:
  `work/logs/device-logcat.txt`.

Полезно дополнительно:

```powershell
python mobile/apk-lab/lab.py logs --lines 60
adb -s emulator-5554 shell pidof ru.yandex.music
adb -s emulator-5554 shell dumpsys activity activities | Select-String topResumedActivity
```

### 7.3. Проверка изменений

```powershell
python mobile/apk-lab/lab.py diff
```

Для финальной демо-сборки с `signature_bypass,lab_theme,lab_brand` должно быть
8 изменённых файлов:
`smali/b03.smali`, `res/drawable/ic_launcher_background.xml`,
`res/drawable/ic_launcher_foreground.xml`,
`res/values/colors.xml`, `res/values/strings.xml`,
`res/values-ru/strings.xml`, `res/values-kk/strings.xml`,
`res/values-uz/strings.xml`. `lab_brand` меняет те же четыре файла
`strings.xml` (ресурс `rup_block_title`), поэтому общее число файлов остаётся
8; без `lab_brand` состав файлов такой же, но заголовок остаётся `My Vibe`.
Если состав другой — проверьте, не остались ли ручные правки в stage или
лишние моды.

## 8. Частые ловушки

1. **Запуск `stage --force`/`build --mods` после ручных правок stage** — правки
   пропадут. Сначала перенесите их в мод.
2. **Ожидание, что `java` покажет ваши правки** — `lab.py java` читает
   оригинальный APK. Для пропатченного APK используйте jadx на собранном файле
   или проверяйте на устройстве.
3. **Сравнение хэшей APK между пересборками** — SHA-256 меняется из-за
   временных меток ZIP; фиксируйте результат в manifest, но не требуйте
   побайтовой воспроизводимости.
4. **Установка поверх сборки с другим ключом** —
   `INSTALL_FAILED_UPDATE_INCOMPATIBLE`. Решение: `deploy --fresh` (удаляет
   данные приложения) или тот же keystore.
5. **Первый запуск на эмуляторе** — системный диалог разрешений
   `GrantPermissionsActivity`; `probe` считает это PASS с примечанием, но для
   чистого PASS и проверки следующего экрана выдайте разрешения:
   ```powershell
   adb -s emulator-5554 shell pm grant ru.yandex.music android.permission.POST_NOTIFICATIONS
   adb -s emulator-5554 shell pm grant ru.yandex.music android.permission.RECORD_AUDIO
   ```
6. **Редактирование `work/base`** — ломает diff и эталон. Восстановление:
   `python mobile/apk-lab/lab.py decode --force`.
7. **`work/stage` без `stage.json`** (прерванная сборка) — `build` попросит
   пересоздать stage: `stage --force` или `build --mods ...`.
8. **`jadx` exit code 3** — не ошибка, если файл декомпиляции создан.
9. **Ghidra на JBR 25** — падает с `Failed to find a supported JDK`; нужен
   JDK 21 через `GHIDRA_JAVA_HOME` или `.tools/jdk-21`. Не блокирует пайплайн.
10. **Медленный первый поиск** на Windows — это сканирование антивирусом
    ~66 тыс. новых файлов, а не зависание; подождите или используйте `--path`.
11. **PowerShell `>` пишет UTF-16** — не перенаправляйте `--json` через `>` в
    PowerShell 5.1, если потом читаете как UTF-8; используйте Python-пайплайн,
    `Out-File -Encoding utf8` или `Set-Content -Encoding utf8`.
12. **`--json` и прогресс** — прогресс идёт в stderr, stdout чистый; в
    `build --json --deploy` блок `deploy` добавляется в объект manifest.
13. **Не запускайте `labkit` в обход `lab.py`** без необходимости — команды
    дают логи, manifest и проверки.
14. **Не трогайте `mobile/build/apk-experiment`** и не запускайте
    `apktool`/`build.py` из старых инструкций — они удалены.

## 9. Что делать, если структура кода изменилась

* `signature_bypass` упадёт с `expected exactly one branch before mismatch` или
  `no smali file contains ...`. Это сигнал, что в новой версии проверка подписи
  переехала/изменилась. Ищите строку `application signature mismatch`, затем
  `methods <class>`, `java <class> --print`, анализируйте ветку и обновляйте
  структурный поиск в `mods/signature_bypass/hook.py` (или пишите новый мод).
* `lab_theme` упадёт на `expected 1 match(es)`, если изменились строки/цвета.
  Найдите актуальные значения через `search` и обновите точные пары
  old → new в `mods/lab_theme/hook.py`; overlay-файлы иконок проверьте через
  `search "ic_launcher"` / `find-class`.
* После обновления мода обязательно пересоберите финальный APK и проверьте
  `verify` + `deploy` + `logs`.

## 10. Чек-лист завершения

- [ ] `python -m compileall -q mobile/apk-lab/lab.py mobile/apk-lab/labkit mobile/apk-lab/mods`
- [ ] `python mobile/apk-lab/lab.py doctor` → `doctor: OK`
- [ ] `python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6`
- [ ] `Verified: OK`, `Result: PASS`, logcat без запрещённых строк
- [ ] `work/build/manifest.json` и `work/stage.json` соответствуют финальной сборке
      (`signature_bypass`, `lab_theme`, `lab_brand`)
- [ ] `mobile/build/apk-lab/ymusic-lab.apk` обновлён
- [ ] временные файлы/тестовые APK удалены; `mobile/apk-lab` содержит только
      исходники, моды, документацию и ожидаемые артефакты в `work/`
- [ ] эмулятор оставлен запущенным, приложение на нём работает
