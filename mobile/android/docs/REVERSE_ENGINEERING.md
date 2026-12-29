# REVERSE_ENGINEERING — разбор сборки и результатов модификации

Документ фиксирует технические находки по standalone-сборке Яндекс Музыки
`2026.12.2 #177rur` (`ru.yandex.music`, versionCode `24026621`), объясняет
работу модов `signature_bypass`, `lab_theme`, `lab_brand`, отличия
пересборки от оригинала и подтверждает результат на эмуляторе.

## 1. Объект исследования

| Параметр | Значение |
| --- | --- |
| Исходный APK | `source/yandex-music-2026.12.2-177rur.apk` |
| Размер исходника | `47 203 613` байт |
| SHA-256 исходника | `a7b7c9c2d4296b9e4e2cfaf583a644dde603d0517f5ebd412395618fb66ec8a4` |
| Package / versionCode / versionName | `ru.yandex.music` / `24026621` / `2026.12.2 #177rur` |
| minSdk / targetSdk | `24` / `36` |
| ZIP-записей в оригинале | 4 457 (включая v1-подпись `META-INF`) |
| DEX-файлов | 7 (`classes.dex` … `classes7.dex`) |
| Декодированный `work/base` | 66 197 файлов, 547 351 509 байт |
| smali-каталоги | 7: `smali`, `smali_classes2` … `smali_classes7` |
| Нативные библиотеки | 4 ABI × 5 `.so` = 20 файлов, не изменялись |

Количество `.smali` по каталогам: `smali` — 10 130, `smali_classes2` —
9 475, `smali_classes3` — 13 078, `smali_classes4` — 14 063,
`smali_classes5` — 10 924, `smali_classes6` — 3 845,
`smali_classes7` — 145.

Декодирование выполнено apktool `3.0.3` (Java: Android Studio JBR 25);
исходный APK и `work/base` не редактируются.

## 2. Проверка подписи PassportRuntime и мод `signature_bypass`

### 2.1. Где находится проверка

Поиск строки `application signature mismatch` находит ровно одно место —
`smali/b03.smali`. Строка с сообщением:

```
1034: const-string v2, "Internal error, application signature mismatch"
```

Класс `Lb03;` — обфусцированный класс PassportRuntime; метод проверки:

```
.method private final k(Ljava/lang/Object;)Ljava/lang/Object;   # строки 97–1123
```

В `k` находится `invoke-static {p1, p0},
Lcom/yandex/passport/internal/t;->b(...)Z` (строка 917), результат
сохраняется в `v2`. Далее:

```smali
# строки 924–933
:goto_5
if-eqz v2, :cond_10
.line 403
.line 404
goto :goto_7
.line 405
:cond_10
...
```

Смысл ветвления:

* если `v2 == 0` (подпись не признана допустимой), `if-eqz` переходит на
  `:cond_10` — блок падения;
* если `v2 != 0`, выполнение проваливается на `goto :goto_7` (строка 930)
  и пропускает блок падения;
* `:goto_7` (строка 1117) возвращает `kotlin.Unit` (`return-object p0`,
  строка 1122) — успешное завершение корутины.

Блок падения (`:cond_10`, строки 933–1116):

1. проверяет условия (`i->d()`, флаги логирования);
2. пишет отладочные сообщения, в том числе про неизвестный аккаунт;
3. создаёт `IllegalStateException("Internal error, application signature
   mismatch")` (строки 1030–1038) и передаёт его в
   `Lcom/yandex/passport/internal/t;->d(...)` (строка 1043);
4. в конце создаёт `Ly91;` с режимом `2` (строки 1100–1107) и планирует
   его через `Handler.post` (строка 1112).

`Ly91.run()` (режим `2` — ветка `packed-switch`) находит процесс
`<package>:passport` через `ActivityManager.getRunningAppProcesses()`,
убивает его (`Process.killProcess(pid)`) и вызывает `System.exit(0)`
(`smali_classes2/y91.smali`). Отсюда в непатченной пересобранной сборке
наблюдаются ошибка `Passport initial error: ... application signature
mismatch` и завершение процесса.

### 2.2. Что меняет мод

`mods/signature_bypass/hook.py`:

1. Находит файл по строке `Internal error, application signature mismatch`
   (сначала проверяет `smali/b03.smali`, затем все `smali*`; файл должен
   быть ровно один);
2. В пределах метода ищет единственную конструкцию «условный переход перед
   блоком падения + `goto` на успешную метку, определённую позже в этом же
   методе»; если кандидатов не ровно один — `ModError`;
3. Заменяет строку 926 `if-eqz v2, :cond_10` на комментарий-маркер:

```smali
    # [signature_bypass] forced success branch :goto_7 (removed `if-eqz v2, :cond_10` -> crash label :cond_10)
```

Комментарий не является инструкцией, поэтому управление всегда проходит
на следующую инструкцию — `goto :goto_7`. Блок падения остаётся в DEX, но
становится недостижимым из `k`; smali-верификатор не требует изменять
регистры или метки. В старом бинарном патче это соответствовало замене
`if-eqz v2, 0194; goto 01f2` на `goto/16 01f2; nop` (безусловный переход
на успешную ветку).

Мод идемпотентен по маркеру: повторное применение к уже пропатченному
stage пропускается. При изменении структуры кода в другой версии APK хук
упадёт с `ModError`, а не соберёт молча нерабочий APK.

### 2.3. Почему это нужно после пересборки

Оригинальный APK подписан ключом Яндекса (v1-подпись
`META-INF/PRIVATE_.SF` + `.DSA`). Пересобранный apktool APK подписывается
локальным debug-ключом (`CN=Android Debug`, SHA-256 сертификата
`76f7c422d1346b5bfcd6a7425a0eedd202a93457ffae5ad623fbb6694f0029a1`)
по схемам v2 + v3. PassportRuntime сверяет подпись и без обхода завершает
процесс. Поэтому `signature_bypass` — обязательный `core`-мод (order 0) и
подключается даже при явном списке `--mods`.

## 3. Мод `lab_theme`

### 3.1. Название приложения

`app_name_full` в четырёх файлах строк заменяется на `YMusic Lab`:

| Файл | Было | Стало |
| --- | --- | --- |
| `res/values/strings.xml` | `Yandex Music` | `YMusic Lab` |
| `res/values-ru/strings.xml` | `Яндекс Музыка` | `YMusic Lab` |
| `res/values-kk/strings.xml` | `Яндекс Музыка` | `YMusic Lab` |
| `res/values-uz/strings.xml` | `Yandex Music` | `YMusic Lab` |

В отчёте `aapt2 dump badging` это даёт `Label: YMusic Lab` и
`Labels: en=YMusic Lab, kk=YMusic Lab, ru=YMusic Lab, uz=YMusic Lab`.

### 3.2. Иконка

`res/mipmap-anydpi-v26/ic_launcher.xml` — adaptive-icon, ссылающийся на
`@drawable/ic_launcher_background` и `@drawable/ic_launcher_foreground`
(оба также используются для `monochrome`). В исходном APK этим ресурсам
соответствуют обфусцированные `res/0w3.xml` (фон) и `res/Qrq.xml`
(передний план); apktool представляет их в декодированном дереве как
`res/drawable/ic_launcher_background.xml` и
`res/drawable/ic_launcher_foreground.xml`.

Overlay-файлы мода заменяют оба drawable:

* `ic_launcher_background.xml` — однотонный фон `#121222`
  (`108×108`, viewport `108×108`);
* `ic_launcher_foreground.xml` — пять вертикальных штрихов с круглыми
  концами: бирюзовые `#62F5D0` (три штриха) и сиреневые `#B6A1FF` (два
  штриха), viewport `108×108`.

### 3.3. Цвета

В `res/values/colors.xml` заменяются 10 ресурсов:

| Ресурс | Было | Стало |
| --- | --- | --- |
| `bg_primary_night` | `#ff000000` | `#ff10101c` |
| `bg_secondary_night` | `#ff141414` | `#ff1e1e31` |
| `button_primary_day` | `#ffee00` | `#ff62f5d0` |
| `button_primary_night` | `#ffff00` | `#ff62f5d0` |
| `button_primary_pressed_day` | `#fff780` | `#ff35d6b1` |
| `button_primary_pressed_night` | `#ffff80` | `#ff35d6b1` |
| `icon_accent_day` | `#ffffee00` | `#ff00836b` |
| `icon_accent_night` | `#ffffff00` | `#ff62f5d0` |
| `text_accent_night` | `#ffff00` | `#ff62f5d0` |
| `text_feature_night` | `#ffff00` | `#ff62f5d0` |

Фактически тема меняет чёрный/жёлтый акценты на тёмно-синий фон и мятный
акцент `#62F5D0`; на главном экране это видно по мятной кнопке Play вместо
жёлтой.

## 4. Демонстрационный мод `lab_brand`

### 4.1. Ресурс и использование в UI

`rup_block_title` — строковый ресурс с публичным id `0x7f1410e8`
(`res/values/public.xml`). В коде он читается, например, в
`smali_classes4/ku60.smali`:

```smali
const p1, 0x7f1410e8
invoke-virtual {p0, p1}, Landroid/content/Context;->getString(I)Ljava/lang/String;
```

Результат попадает в модель `ap60` для большой карточки «Моя волна» /
«My Vibe» на главном экране.

Мод меняет значение ресурса во всех четырёх локалях:

| Файл | Было | Стало |
| --- | --- | --- |
| `res/values/strings.xml` | `My Vibe` | `My Lab Vibe` |
| `res/values-ru/strings.xml` | `Моя волна` | `Моя волна Lab` |
| `res/values-kk/strings.xml` | `Менің толқыным` | `Менің толқыным Lab` |
| `res/values-uz/strings.xml` | `Mening toʻlqinim` | `Mening toʻlqinim Lab` |

Все замены точные (`<string name="rup_block_title">...</string>`,
`count=1`); при несовпадении мод падает с `ModError`. Мод не входит в
набор по умолчанию (`default: false`, order 20) и подключается явно.

### 4.2. Наблюдаемый результат

На авторизованном аккаунте (`emulator-5554`, Android 17 / API 37,
x86_64) после установки без `--fresh`:

* верхняя активность — `ru.yandex.music/.main.MainScreenActivity`;
* в `uiautomator dump` присутствует `content-desc="My Lab Vibe"` (заголовок
  карточки);
* отдельная accessibility-подпись навигации `Listen to My Vibe` и пункт
  `My Collection` не изменились — мод точечный;
* мятная кнопка Play (`lab_theme`) отображается рядом с новым заголовком;
* скриншот: `work/screenshots/after-brand-mod.png`;
* дамп UI: `work/logs/ui-after-brand.xml`.

### 4.3. Тестовый UI-мод `lab_equalizer`

Опциональный тестовый мод (`default: false`, order 30) добавляет в конец
`CoordinatorLayout` файла `res/layout/activity_main_layout.xml` собственный
view `com.ymusic.lab.EqualizerView` (`196×54 dp`,
`layout_gravity="bottom|center_horizontal"`, `layout_marginBottom="92dp"`,
`elevation="12dp"`). Класс лежит в overlay
`mods/lab_equalizer/files/smali/com/ymusic/lab/EqualizerView.smali`:
наследник `android.view.View` рисует на `Canvas` полупрозрачную тёмную
капсулу (`#E61A1A2B`) с мятной обводкой (`#4D62F5D0`) и девятью
чередующимися полосками `#62F5D0` / `#B6A1FF`; высота полосок задаётся
двумя синусоидами от `SystemClock.uptimeMillis()`, перерисовка —
`postInvalidateOnAnimation()`, пока view attached и окно видимо. Хук требует
ровно один закрывающий тег `</androidx.coordinatorlayout.widget.CoordinatorLayout>`
(иначе `ModError`).

Проверено на эмуляторе (сборка с `signature_bypass,lab_theme,lab_brand,lab_equalizer`,
установка без `--fresh`):

* `Verified: OK`, `deploy`: `Result: PASS`, верхняя активность
  `ru.yandex.music/.main.MainScreenActivity`;
* в UI-дампе присутствует узел `android.view.View` с
  `content-desc="Music equalizer"` и bounds `[282,2016][797,2158]`
  (над нижней навигацией, `clickable=false`);
* два снимка с интервалом 1,2 с различаются — анимация работает;
* в logcat нет ошибок инфляции `EqualizerView`, крашей и ошибок подписи;
* скриншот: `work/screenshots/after-equalizer-mod.png`, UI-дамп:
  `work/logs/ui-after-equalizer.xml`.

После проверки stage и итоговый APK возвращены к финальной демо-сборке
`signature_bypass,lab_theme,lab_brand`; мод остаётся доступным для явного
подключения.

## 5. Отличия пересобранной сборки от оригинала

| Параметр | Оригинал | Пересобранная сборка |
| --- | --- | --- |
| Размер | 47 203 613 байт | 49 273 759 байт |
| SHA-256 | `a7b7c9c2...66ec8a4` | `1ca4ccc7...797ad7` |
| ZIP-записей | 4 457 | 4 454 |
| Ресурсы `res/` | 4 094 записи | 4 094 записи |
| DEX | 7 | 7 (`classes.dex` … `classes7.dex`) |
| Подпись | v1 (`META-INF/PRIVATE_.SF`, `.DSA`, `MANIFEST.MF`) | v2 + v3, debug-ключ |
| Package / version | `ru.yandex.music` / `24026621` / `2026.12.2 #177rur` | без изменений |
| Label | `Yandex Music` (и локали) | `YMusic Lab` (все 4 локали) |
| minSdk / targetSdk | 24 / 36 | 24 / 36 |

Причины отличий:

* из ZIP исчезают три файла v1-подписи оригинала
  (`META-INF/MANIFEST.MF`, `META-INF/PRIVATE_.SF`,
  `META-INF/PRIVATE_.DSA`); 4 457 − 3 = 4 454;
* apktool пересобирает `resources.arsc` и DEX-файлы; обфусцированные имена
  resource-файлов в `res/` заменяются на семантические
  (`res/0w3.xml` → `ic_launcher_background.xml` и т. п.), поэтому
  содержимое ZIP отличается даже вне изменённых модов;
* подпись v2 + v3 добавляет блоки подписи APK Signing Block и меняет
  размер/выравнивание;
* SHA-256 пересборки не детерминирован между запусками из-за временных
  меток ZIP; фиксировать нужно конкретный артефакт через
  `work/build/manifest.json`, а не ожидать одинаковый хеш после каждой
  сборки.

Изменённые относительно `work/base` файлы в финальной демо-сборке (8):

```
M res/drawable/ic_launcher_background.xml
M res/drawable/ic_launcher_foreground.xml
M res/values-kk/strings.xml
M res/values-ru/strings.xml
M res/values-uz/strings.xml
M res/values/colors.xml
M res/values/strings.xml
M smali/b03.smali
```

Добавленных и удалённых файлов в stage нет.

## 6. Нативные библиотеки

В `lib/` четыре ABI, по пять `.so` в каждом (20 файлов, не изменялись):

| Библиотека | arm64-v8a | armeabi-v7a | x86 | x86_64 |
| --- | ---: | ---: | ---: | ---: |
| `libandroidx.graphics.path.so` | 10 096 | 7 252 | 9 284 | 10 760 |
| `libdatastore_shared_counter.so` | 10 360 | 8 432 | 7 976 | 9 424 |
| `libflacJNI.so` | 412 104 | 255 028 | 413 664 | 434 264 |
| `libnetwork_traceroute.so` | 7 192 | 4 980 | 5 744 | 7 144 |
| `libsqlite3x.so` | 1 836 120 | 1 236 616 | 1 877 480 | 1 841 936 |

Сборка выравнивает `.so` по 16 КБ страницам (`zipalign -P 16 4`,
проверка `zipalign -c -P 16 4`), что важно для Android 15+ и совместимости
с Android 17 на эмуляторе. Нативные библиотеки в текущих модах не
патчатся; `search` по умолчанию пропускает `lib/` (для поиска строк
используйте `--path lib` или внешние `strings`).

## 7. Инструменты анализа

* **smali / apktool** — основной способ чтения и правки: `lab.py search`,
  `find-class`, `methods`, `java`. `lab.py java <class>` декомпилирует
  класс из **оригинального** `source/` APK через jadx 1.5.7
  (`jadx.cli.JadxCLI`). jadx часто возвращает код 3 из-за неполного
  classpath — это нормально, если `.java` создан.
* **jadx для собранного APK** — вручную:
  `java -Xmx6G -cp .tools/jadx-1.5.7/lib/jadx-1.5.7-all.jar jadx.cli.JadxCLI
  --single-class b03 --single-class-output work/java/single/b03-built.java
  mobile/android/build/ymusic-customizer.apk`.
  В пропатченной сборке ветка с `application signature mismatch`
  схлопывается как мёртвая.
* **Ghidra 12.2** — обёртка `lab.py ghidra <lib>` ищет Ghidra в
  `GHIDRA_HOME` или `~/Desktop/ghidra_12.2_PUBLIC`, создаёт
  проект в `work/ghidra/` и требует JDK 21 (`GHIDRA_JAVA_HOME` или
  `.tools/jdk-21`); JBR 25 не поддерживается. Ghidra опциональна и не
  блокирует сборку/проверку; при отсутствии JDK 21 команда завершается
  понятной ошибкой.
* **ZIP/ресурсы** — стандартный `zipfile` Python и `aapt2 dump badging`.

## 8. Проверка на эмуляторе

Окружение: `emulator-5554`, Android 17 / API 37, x86_64; пользователь
заранее вошёл в аккаунт. Установка выполнялась без `--fresh`
(`adb install -r`), поэтому данные и сессия сохранились.

Команда воспроизведения:

```powershell
python mobile/android/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6
```

Подтверждённые факты (25.12.2026):

* `verify`: `Verified: OK`, label `YMusic Lab`, `v1=no, v2=yes, v3=yes`,
  `min=24 target=36`, 7 dex, 4 454 записи;
* `deploy`: `Result: PASS`, PID процесса `ru.yandex.music` жив сразу и
  через 2 с, верхняя активность
  `ru.yandex.music/.main.MainScreenActivity`;
* в `work/logs/device-logcat.txt` нет строк `application signature
  mismatch`, `Passport initial error`, `FATAL EXCEPTION`,
  `E/AndroidRuntime` и `System.exit called` от процесса приложения;
* UI показывает `My Lab Vibe`, мятную кнопку Play и сохранённый
  авторизованный главный экран;
* артефакты: `work/screenshots/after-brand-mod.png`,
  `work/screenshots/after-login.png`, `work/logs/ui-after-brand.xml`,
  `work/build/manifest.json`, `mobile/android/build/ymusic-customizer.apk`.

Ограничения проверки: вход в аккаунт, главный экран и отсутствие ошибок
подписи проверены; оплата, push-уведомления и серверные функции отдельно
не тестировались.
