# Шаблон мода

Скопируйте каталог `_template` в `mods/<id>` (имя каталога может отличаться от
`id` в `mod.json`, но `id` должен быть уникальным):

```powershell
Copy-Item -Recurse mobile/apk-lab/mods/_template mobile/apk-lab/mods/my_mod
```

Затем:

1. Поменяйте `id`, `description`, `order` в `mod.json`.
2. Отредактируйте `hook.py` (функция `apply(stage, ctx)`) и/или положите файлы
   в `files/` — они копируются в декодированное дерево APK с тем же путём.
3. Соберите: `python mobile/apk-lab/lab.py build --mods signature_bypass,customizer,my_mod`
   (core-мод `signature_bypass` подключается автоматически, его можно не указывать).
4. Проверьте `lab.py verify`, `lab.py deploy --wait 6` (без `--fresh`, чтобы
   сохранить данные/сессию на устройстве), `lab.py logs`.

Переменная `stage` — путь к `work/stage` (изменяемая копия декодированного APK).
`ctx` — объект `labkit.mods.ModContext`:

| Метод | Назначение |
| --- | --- |
| `ctx.read_text(rel)` | прочитать UTF-8 текст, переводы строк нормализованы в `\n` |
| `ctx.write_text(rel, text)` | атомарно записать, сохранив CRLF/LF существующего файла |
| `ctx.write_bytes(rel, data)` | записать бинарный файл |
| `ctx.replace(rel, old, new, count=1)` | точная замена с проверкой числа вхождений |
| `ctx.replace_regex(rel, pattern, repl, count=1)` | regex-замена с проверкой числа вхождений |
| `ctx.delete(rel)` | удалить файл/каталог из stage |
| `ctx.path(rel)` | абсолютный путь внутри stage |
| `ctx.log(message)` | записать шаг в лог/манифест сборки |

Полезные команды для исследования приложения:

```powershell
python mobile/apk-lab/lab.py search "application signature mismatch"
python mobile/apk-lab/lab.py find-class passport
python mobile/apk-lab/lab.py methods b03
python mobile/apk-lab/lab.py java b03 --print
python mobile/apk-lab/lab.py diff
```
