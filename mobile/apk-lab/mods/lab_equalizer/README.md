# lab_equalizer (optional, тестовый UI-мод)

Добавляет снизу главного экрана анимированный «эквалайзер»: тёмную
полупрозрачную капсулу с 9 пульсирующими полосками мятного (`#62F5D0`) и
сиреневого (`#B6A1FF`) цветов — в стиле `lab_theme`.

## Что меняется

* `smali/com/ymusic/lab/EqualizerView.smali` (overlay) — новый класс
  `com.ymusic.lab.EqualizerView`, наследник `android.view.View`. Рисует
  скруглённую панель и полоски на `Canvas`; амплитуды считаются по времени
  (`SystemClock.uptimeMillis()`), перерисовка через
  `postInvalidateOnAnimation()` (~60 fps). Анимация активна, пока view
  attached и окно видимо.
* `res/layout/activity_main_layout.xml` — в конец `CoordinatorLayout`
  добавляется `com.ymusic.lab.EqualizerView` (`196×54 dp`,
  `layout_gravity="bottom|center_horizontal"`, `layout_marginBottom="92dp"`,
  `elevation="12dp"`), то есть капсула находится по центру чуть выше нижней
  навигации.

Мод точечный: разметка bottom-tabs и плеера не меняется, view не
перехватывает нажатия (`clickable=false`, `focusable=false`). Хук требует
ровно один закрывающий тег `CoordinatorLayout`, иначе падает с `ModError`.

## Сборка и проверка

Мод не входит в набор по умолчанию (`default: false`), подключается явно:

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand,lab_equalizer --deploy --wait 6
```

Ожидается `Verified: OK`, `Result: PASS`, в нижней части главного экрана —
анимированная капсула с полосками. Отключить мод можно, вернувшись к сборке
без него:

```powershell
python mobile/apk-lab/lab.py build --mods signature_bypass,lab_theme,lab_brand --deploy --wait 6
```
