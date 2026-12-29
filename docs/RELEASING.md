# Сборка и выпуск

## Собрать установщик macOS из исходников

На Mac с Python 3 и Xcode Command Line Tools выполните из корня репозитория:

```bash
bash macos/macos/build.sh
```

Готовое приложение для Apple Silicon и Intel появится в `macos/build/`. У него локальная подпись. Приватные ключи для такой сборки не нужны.

## Подготовить публичный релиз

Для выпуска нужны:

- **Developer ID Application** с закрытым ключом в связке ключей Mac. [Сертификаты Developer ID](https://developer.apple.com/help/account/certificates/create-developer-id-certificates)
- Профиль для `notarytool` в связке ключей. Создайте его через `xcrun notarytool store-credentials`, следуя подсказкам инструмента. [Нотариальное заверение Apple](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
- Тот же закрытый ключ проекта, которым подписывались списки обновлений для установленных копий: `.release/signing.pem` или файл из `YMC_SIGNING_KEY`. Этот ключ не связан с сертификатом Apple и не должен попадать в Git.

1. Поднимите версию в обоих редакторах, установщиках, `macos/macos/Info.plist` и `shared/update.cjs`.
2. Выполните из корня:

   ```bash
   YMC_MACOS_SIGN_IDENTITY='Developer ID Application: Имя (TEAMID)' \
   YMC_NOTARY_PROFILE='ymc-notary' \
   bash scripts/release.sh 'Краткий список изменений'
   ```

   Скрипт подпишет универсальный установщик, отправит его на проверку Apple, прикрепит билет и проверит его после распаковки итогового ZIP. Затем создаст и подпишет список обновлений по контрольным суммам готовых архивов. При отказе Apple используйте ID отправки для просмотра причины через `xcrun notarytool log <ID> --keychain-profile ymc-notary`.

3. На Mac проверьте открытие скачанного архива и создание отдельной копии клиента. На Windows проверьте установку и запуск Customizer.
4. Опубликуйте GitHub Release с тегом `v<версия>` и всеми четырьмя файлами из `dist/v<версия>`:

   - `YMusic-Customizer-macOS.zip`
   - `YMusic-Customizer-Windows.zip`
   - `update.json`
   - `update.sig`

Для тестовой сборки без заверения доступен явный режим `YMC_ALLOW_ADHOC_RELEASE=1`. У такой сборки macOS будет локальная подпись. Заверение относится к скачиваемому **установщику**: копия Яндекс Музыки создаётся на Mac пользователя и подписывается локально.

## Android APK в GitHub Release

Workflow [`.github/workflows/android-release.yml`](../.github/workflows/android-release.yml) запускается **только при push в `main`**. Он проверяет unit-тесты `labkit`, собирает стандартный набор модов (`signature_bypass` подключается автоматически), подписывает APK и загружает файл `YMusic-Customizer-Android-<версия>.apk` в последний опубликованный стабильный GitHub Release, где уже лежат PC-артефакты (`YMusic-Customizer-macOS.zip`, `YMusic-Customizer-Windows.zip`, `update.json`, `update.sig`). Существующие PC-файлы и подписанный `update.json` не изменяются.

Перед публикацией поднимите версию Android-обновления в `mobile/android/mods/customizer/files/res/values/ymc_update.xml` (`ymc_update_version`). Приложение выбирает среди нечерновых и не prerelease релизов самый высокий APK-ассет такого формата. Для установки поверх старой сборки новый APK должен быть подписан тем же сертификатом, что и установленный. Настройки, моды и вход в Яндекс Музыку при этом сохраняются.

При повторном push с уже опубликованной или более старой версией Android проходят тесты, а workflow пропускает сборку и публикацию. Для отдельного списка изменений в описании общего релиза добавьте заголовок `## Android`. Текст до следующего заголовка первого или второго уровня появится в Customizer. Если раздела нет, приложение покажет общее описание релиза.

Исходный APK хранится в [служебном черновике GitHub Releases](https://github.com/nautro09/ymusic-customizer/releases/edit/503086052) с тегом `android-source-24026621`. Оставляйте его в черновиках. Удаление файла или черновика остановит сборку на чистом runner. Скрипт `mobile/android/fetch_source.py` скачивает файл по ID через GitHub CLI с токеном workflow и проверяет размер и SHA-256 по `labkit/config.py`. При замене исходника обновите `ASSET_ID` в скрипте и закреплённые параметры в конфигурации.

Для локальной сборки с уже скачанным оригиналом доступ к черновику не требуется. Чтобы получить файл на новом ПК, выполните `python mobile/android/fetch_source.py` после входа в GitHub CLI с правами на черновик.

Workflow сверяет отпечаток сертификата готового APK с локальной сборкой перед загрузкой. Параметры GitHub Actions для этого репозитория

- `YMC_ANDROID_KEYSTORE_BASE64` — base64-содержимое постоянного release-keystore;
- `YMC_ANDROID_KS_PASS` — пароль keystore;
- `YMC_ANDROID_KEY_PASS` — пароль ключа (если не задан, используется пароль keystore).

Дополнительно можно задать переменную репозитория `YMC_ANDROID_KS_ALIAS` (по умолчанию `androiddebugkey`). Если исходный файл недоступен или отсутствуют секреты подписи, workflow остановится до сборки. Локальные сборки по-прежнему используют `~/.android/debug.keystore`.
