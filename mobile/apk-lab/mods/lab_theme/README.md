# lab_theme — тестовый мод темы и цвета кнопки (default, optional)

Демонстрационный мод, который одновременно служит smoke-тестом пайплайна:
его главное видимое изменение — **кнопка Play на главном экране перестаёт
быть жёлтой и становится мятной** (`#FF62F5D0` в покое и `#FF35D6B1` при
нажатии). Дополнительно мод оформляет сборку как «YMusic Lab»: меняет
название приложения, adaptive icon и акцентные цвета.

Включён по умолчанию (`default: true`, `order: 10`); отключается, если
перечислить моды явно, например `--mods signature_bypass` собирает только
core-мод.

## Изменения

* **Цвет кнопки Play**: в `res/values/colors.xml` заменяются
  `button_primary_day` (`#ffee00` → `#ff62f5d0`),
  `button_primary_night` (`#ffff00` → `#ff62f5d0`),
  `button_primary_pressed_day` (`#fff780` → `#ff35d6b1`) и
  `button_primary_pressed_night` (`#ffff80` → `#ff35d6b1`).
* **Название приложения**: `app_name_full` в `res/values/strings.xml`,
  `res/values-ru/strings.xml`, `res/values-kk/strings.xml`,
  `res/values-uz/strings.xml` → `YMusic Lab`.
* **Иконка**: overlay-файлы `files/res/drawable/ic_launcher_background.xml`
  (тёмный фон `#121222`) и `files/res/drawable/ic_launcher_foreground.xml`
  (знак из бирюзовых и сиреневых штрихов). В исходном APK это обфусцированные
  `res/0w3.xml` и `res/Qrq.xml`, после apktool они называются
  `ic_launcher_background` / `ic_launcher_foreground` и подключены в
  `res/mipmap-anydpi-v26/ic_launcher.xml`.
* **Остальные акцентные цвета** в `res/values/colors.xml` (6 ресурсов):
  тёмный фон `#ff10101c` / `#ff1e1e31`, иконный акцент `#ff00836b`, мятный
  `#ff62f5d0`.

Хук проверяет точные старые значения. Если исходный ресурс изменился в другой
версии приложения, мод упадёт с `ModError`, а не испортит ресурс молча.

## Проверка

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme -o mobile/apk-lab/work/test-theme.apk
python mobile/apk-lab/lab.py verify mobile/apk-lab/work/test-theme.apk
```

В отчёте: `Label: YMusic Lab`, в `Labels:` — все 4 локали, `Verified: OK`.
После установки на устройстве проверьте, что кнопка Play мятная, а в
`res/values/colors.xml` из stage стоят ожидаемые значения.
