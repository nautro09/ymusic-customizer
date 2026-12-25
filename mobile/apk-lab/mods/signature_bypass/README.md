# signature_bypass (core)

Обязательный мод для любой пересобранной и заново подписанной сборки Яндекс Музыки.

## Что он делает

В `2026.12.2 #177rur` PassportRuntime при старте проверяет подпись приложения
в методе `k` класса `b03` (`smali/b03.smali`). При несовпадении подписи он пишет
в лог `Passport initial error: java.lang.IllegalStateException: Internal error,
application signature mismatch` и вызывает `System.exit` через `Handler.post`.

Мод находит в smali перед блоком падения конструкцию:

```smali
:goto_5
if-eqz v2, :cond_10

.line 403
.line 404
goto :goto_7
...
:cond_10
... // блок с "Internal error, application signature mismatch"
:goto_7
return-object p0
```

и комментирует условный переход. Теперь управление всегда проходит на
`goto :goto_7` (успешное завершение корутины), а блок падения остаётся
недостижимым. В старом бинарном патче это соответствовало замене
`if-eqz v2, 0194; goto 01f2` на `goto/16 01f2; nop`.

Хук не привязан жёстко к имени файла: сначала проверяется `smali/b03.smali`, а
если строки там нет — поиск идёт по всем `smali*`. Патч проверяет, что найден
ровно один кандидат, и падает с понятной ошибкой, если структура кода изменилась.

## Проверка

После сборки и установки:

```powershell
python mobile/apk-lab/lab.py deploy --wait 8
```

Ожидается `Result: PASS`: процесс `ru.yandex.music` жив, верхняя активность —
этап приложения (на авторизованном аккаунте обычно
`ru.yandex.music/.main.MainScreenActivity`; до входа возможны
`EntryScreenActivity` / `GdprScreenActivity`), в logcat нет `PassportRuntime` /
`application signature mismatch` / `FATAL EXCEPTION`. Установка без `--fresh`
сохраняет данные и сессию пользователя; `--fresh` используйте только при
необходимости (он удаляет данные приложения).
