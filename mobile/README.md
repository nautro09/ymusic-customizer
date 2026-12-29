# YMusic Customizer для мобильных устройств

## Android

Открывайте [android/](android/) как корень проекта. Здесь находятся инструменты сборки, модули, тесты и документация.

* [Установка инструментов и сборка](android/README.md)
* [Настройки Customizer](android/mods/customizer/README.md)
* [Устройство проекта](android/docs/ARCHITECTURE.md)
* [Правила для разработчиков](android/AGENTS.md)

Проверки из корня репозитория

```powershell
python mobile/android/lab.py doctor
python -m unittest discover -s mobile/android/tests
python mobile/android/lab.py mods
```

Локальные данные находятся в `android/source/`, `android/.tools/` и `android/work/`.
Готовый APK по умолчанию сохраняется в `android/build/ymusic-customizer.apk`.
Эти каталоги исключены из Git.

## iOS

[Каталог iOS](ios/) зарезервирован для новой реализации.

## Архив

Предыдущая мобильная версия 0.3.7 сохранена в ветке `archive/mobile-0.3.7` на коммите `961c2d5`.
Чтобы посмотреть старую инструкцию без переключения рабочей копии, выполните `git show 961c2d5:mobile/README.md`.
