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

## Свой тип аккаунта Passport

Мод также меняет тип аккаунта с `com.yandex.passport` на
`com.yandex.passport.music`:

* `res/values/strings.xml` — строка `passport_account_type` (её используют
  `res/xml/authenticator.xml`, `res/xml/passport_sync_adapter.xml`, инициализация
  `Androidx.core.app.u.b` в `YMApplication` и `b03`);
* `smali/androidx/core/app/u.smali` — значение по умолчанию статического поля
  `b`;
* `smali/com/yandex/passport/internal/v.smali` — первый `equals` в проверке
  типа аккаунта (`v.i`) теперь сравнивает с новым типом. Без этого
  PassportRuntime считает не-`com.yandex.passport` тип отладочным, пишет
  `Debug account type is supported only in debuggable applications` и завершает
  процесс Passport (`System.exit`).

Зачем это нужно: на телефонах с Яндекс Картами (`ru.yandex.yandexmaps`)
аутентификатор для типа `com.yandex.passport` принадлежит Картам. Android
разрешает явно добавлять аккаунты только владельцу аутентификатора, поэтому
переподписанная Музыка при входе получает ошибку
`cannot explicitly add accounts of type: com.yandex.passport`
(`authorizeByCookie`, `addAccountExplicitly`). Уникальный тип, начинающийся с
`com.yandex.passport`, проходит внутреннюю проверку Passport и регистрирует
собственный аутентификатор Музыки (по той же схеме у Кинопоиска —
`com.yandex.passport.kinopoisk`). Все патчи идемпотентны и падают с `ModError`,
если исходная строка или поле изменились.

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
