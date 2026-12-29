# Иконки и OG-превью: редкие операции

Читай при изменении логотипа, иконок приложения, обложек ссылок или шаблонов `previews/`. Обычная проверка сайта не требует запуска этих генераторов.

## Что какой сборщик меняет

| Команда | Вход и результат | Отслеживаемые файлы |
| --- | --- | --- |
| `node build-logo.js` | `previews/logo.html`, `previews/site.html`, `src/zone-sign.js`, `src/zone-artifact.js`; иконки, сердце, обложки разделов | Да, включая `partials/header.html` |
| `node build-guide-images.js` | Изображения в `guides/<slug>/`; копии `*-800w.webp` и обложки `og.jpg` | Да, вместе с гайдом; подробнее **guides** |
| `node build-previews.js` | После `node build.js`: `dist/top100-players.json`, новости; `dist/og/p/*.jpg`, `dist/p/*.html`, `dist/og/n/*.jpg`, `dist/n/*.html` | Нет, обычный результат только в `dist/` |
| `node build-previews.js --generic` | `previews/dossier.html`; общий `assets/preview-dossier.jpg` | Да |

`BUILD_OUT` понимает **только `build.js`** из перечисленных сборщиков. `build-previews.js` читает обычный `dist/`, не временный OUT.

## Логотип и обложка раздела

`build-logo.js` запускает установленный Chrome через Playwright: путь задаётся **`CHROME`**, не `CHROME_PATH`; иначе используется канал `chrome`. В отличие от двух других генераторов, отсутствие браузера здесь приводит к ошибке, а не к успешной сборке с общим превью.

Результаты:

- `assets/heart-logo.webp`, `assets/heart-core.webp`; живой SVG-знак и кардиограмма из `src/zone-sign.js` переписываются в шапке.
- `favicon.svg`, `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`.
- `assets/preview-{calculator,top100,info,guides}.jpg`, 1200x628.

Генератор не трогает готовые рисунки: общее превью `assets/preview.jpg` (стела «Сердце Зоны», 1200x628) и зимние иконки `icon-winter-*.png`, `apple-touch-icon-winter.png`, `favicon-winter.svg`, `favicon-winter-32.png`. Меняешь их - подставляй файл того же размера. Когда зимние иконки включаются - **seasonal-events**.

Новый раздел со своей обложкой: добавь ключ в `SECTION_PREVIEWS` в `build-logo.js`, при необходимости навигацию `.nav` в `previews/site.html`; поле `on` - номер подсвеченной ссылки. Поставь соответствующий абсолютный `og:image` в HTML. `assets/preview-build.jpg` этот генератор не рисует: это отдельный файл, который использует `BUILD_OG` в `build.js`.

После генерации просмотри diff и изображения: общая команда может задеть не только заказанную обложку, но и шапку/иконки. Не откатывай чужие изменения.

## Превью игрока и новости

`build-previews.js` и `build-guide-images.js` ищут Chrome/Edge через `build-chrome.js`: `CHROME_PATH`, стандартные пути и `which chromium`. При отсутствии браузера генератор превью всё равно пишет страницы-ссылки: игрокам - общий `assets/preview-dossier.jpg`, новостям - `assets/preview-news-zone.jpg` / `assets/preview-news-site.jpg`.

Шаблоны:

- `previews/dossier.html` - карточка игрока 1200x630. Полные профили с командованием берутся из **собранного** `dist/top100-players.json`, не напрямую из исходной выгрузки.
- `previews/news.html` - новость 1200x630: фон блока, аватар и подпись Маяка/Линзы, дата, заголовок, лид.
- Данные новостей - `ZONE_NEWS` из `news.js`, `CHANGELOG` из `changelog.js` через VM. ID соответствует `ZoneNewsSheet.entryId`: префикс `zn`/`sn`, дата и хэш заголовка. Меняешь заголовок - меняется адрес выпуска.

Страницы `/p/<id>` перенаправляют на `/top100#p=<id>`, `/n/<id>` - на `/#news=<id>`, имеют noindex, собственную CSP и OG. `/f/<slug>` делает не этот скрипт, а `writeFactionCards()` в `build.js`, с общей обложкой сайта.

Проверка: наличие страниц и картинок в `dist/`, правильные canonical/OG/редирект, загрузка картинки без CSP/HTTP-ошибок; открой ссылку обычным пользователем, а не только проверь HTML. Полная генерация может быть долгой: обрабатываются профили всей выгрузки, не только первые 100.
