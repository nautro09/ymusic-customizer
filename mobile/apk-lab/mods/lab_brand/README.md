# lab_brand (optional, демонстрационный)

Меняет видимый заголовок раздела «Моя волна» / «My Vibe» на брендированный
вариант `My Lab Vibe` во всех локалях. Это наглядный пример ресурсного
UI-мода: после сборки и установки заголовок большой карточки на главном экране
меняется с `My Vibe` на `My Lab Vibe` (а также обновляется его
accessibility-описание).

## Что меняется

Строковый ресурс `rup_block_title` (id `0x7f1410e8` в `public.xml`):

| Файл | Было | Стало |
| --- | --- | --- |
| `res/values/strings.xml` | `My Vibe` | `My Lab Vibe` |
| `res/values-ru/strings.xml` | `Моя волна` | `Моя волна Lab` |
| `res/values-kk/strings.xml` | `Менің толқыным` | `Менің толқыным Lab` |
| `res/values-uz/strings.xml` | `Mening toʻlqinim` | `Mening toʻlqinim Lab` |

В коде ресурс используется, например, в `smali_classes4/ku60.smali`
(`getString(R.string.rup_block_title)` → модель `ap60` для главной карточки
«My Vibe»). Точные замены проверяются хуком; при несовпадении мод падает с
`ModError`.

Мод **не входит** в набор по умолчанию (`default: false`), подключается явно:

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6
```

## Проверка

1. `python mobile/apk-lab/lab.py diff` — в списке изменённых файлов появятся
   4 файла `res/values*/strings.xml` (в дополнение к файлам `lab_theme` и
   `smali/b03.smali`).
2. `python mobile/apk-lab/lab.py verify` — `Verified: OK`, label `YMusic Lab`.
3. На эмуляторе открыть главный экран: заголовок большой карточки должен
   показывать `My Lab Vibe` (в `uiautomator dump` — `content-desc="My Lab Vibe"`).
   Если аккаунт уже авторизован, установка без `--fresh` сохраняет сессию.
