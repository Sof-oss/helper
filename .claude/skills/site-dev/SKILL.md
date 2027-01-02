---
name: site-dev
description: "Бери для общей разработки сайта: сборка, новая страница, меню, CSS-очистка, CSP, PWA, фон, превью, иконки и техническая документация. Содержимое разделов - в профильных скиллах; темы группировок - factions; Хэллоуин и Новый год - seasonal-events; итоговые проверки и публикация - verify-and-ship."
---

# Устройство сайта

## Основной путь

1. Открой `AGENTS.md`, нужную страницу и её скрипты. Найди владельца поведения в карте ниже; не редактируй результат в `dist/`.
2. Для новой страницы пройди [сценарий](#новая-страница-new); для пропавшего CSS, CSP или офлайна - [ловушки](#ловушки-сборки).
3. Проверь исходники и **собранный** сайт по **verify-and-ship**. По умолчанию агент только отдаёт файлы: ветки, коммиты, PR и push делает владелец.
4. Заметное игрокам изменение опиши в `README.md` и через **site-news**; техническое устройство - в `DEVELOPMENT.md`.

Безопасная отдельная сборка при параллельной работе (POSIX shell):

```sh
OUT="$(mktemp -d)"
BUILD_OUT="$OUT" node build.js
node .claude/skills/verify-and-ship/screenshots.mjs --dist "$OUT" --pages /,/calculator
```

`build.js` **удаляет целиком** выбранную выходную папку перед сборкой. Не указывай корень репозитория, исходники или чужую папку. Без `BUILD_OUT` это `dist/`. Не запускай `npm run build` ради проверки: он перезаписывает отслеживаемые файлы. `dev.js` использует общий `dist/`, а не отдельный сервер для `BUILD_OUT`.

## Карта: что где менять

Исходники страниц - в корне; публичные адреса - без `.html`. Точные подключения CSS/JS смотри в самой странице, а не копируй устаревающий список.

| Адрес / исходник | Владелец поведения |
| --- | --- |
| `/`, `index.html` | `news.js`, `changelog.js`, `news-sheet.js`, `characters.js`, `news-links.js`, `home-live.js`, `my-place.js`; стили `home-scene.css` (сцена и разметка) и `home.css` (новости). Пререндер `#homeNews`, `#zoneNews`, `homeLive()` для `#hcInfo`, `#hcTop`, `#hcGuides`, `#hcFactions` |
| `/calculator`, `calculator.html` | ES-вход `src/calculator.js`, `app.js`, модули `src/calc-*`, `calculator.css`; скилл **calculator** |
| `/build` | Копия калькулятора из `build.js`, своё превью `BUILD_OG`, `noindex`; canonical остаётся `/calculator` |
| `/info`, `info.html` | Уровни `info.js`/`info-data.js`; задания `info-tasks.js`/`tasks-data.js`; боссы `info-bosses.js`; карта `info-map.js`, `map-data.js`, `map-scene.js`, `zone-map-core.js`; скилл **game-info** |
| `/info-tasks`, `/info-bosses`, `/info-map` | Производные `info.html`: `INFO_SECTIONS` и метки `<!--sec:ключ-->` в `build.js` |
| `/top100`, `top100.html` | `top100.js`, `top100-common.js`, `top100-data.js`; `player-card.js`, `faction-card.js`, `achievements.js`, `zone-players.js`, `my-place.js`; скилл **top100** |
| `/achievements`, `achievements.html` | `build-achievements.js` пререндерит рейтинг, пишет `achievements-data.json`; `achievements-page.js`/`.css`, общие карточки и `achievements.js` |
| `/compare`, `compare.html` | `compare.js`/`.css`, `zone-players.js`, `achievements.js`; меню подсвечивает `/top100`, тура нет |
| `/factions`, `factions.html` | `build-factions.js` пререндерит список, `factions.js` фильтрует; штаб `faction-card.js`/`.css`; скилл **factions** |
| `/guides`, `guides.html` | Список из `guides/<slug>/index.md`; форма `guide-submit.js`, конфиг `guides-config.js`; скилл **guides** |
| `/guide/<slug>` | Из шаблона `guides.html`, без скриптов формы; `guide-toc.js`, `guide-video.js`, `lightbox.js` остаются |
| `/404`, `404.html` | Переадресации `/p/<id>`, `/f/<slug>`, известных адресов с `.html`/слешем; иначе страница ошибки |
| `/offline`, `offline.html` | Запасная страница `sw.js`; `notfound.js` |
| `/f/<slug>` | `writeFactionCards()` в `build.js`: OG и переход на `/factions#f=<slug>` |
| `/p/<id>`, `/n/<id>` | Только `build-previews.js` **после** `build.js`; переход в досье / лист новости |

Общее: `partials/header.html`, `partials/footer.html`, `ui.js`, `nav.js`, `styles.css`. `nav.js` нормализует адрес по canonical и сохраняет query/hash; это не серверный редирект. Вход в сравнение - из рейтинга/досье, не отдельный пункт меню.

`withBackground()` добавляет `zone3d.css` и модуль `home-3d.js` на все корневые страницы, кроме `404.html`/`offline.html`. Это уже не эффект только главной: код фона - `src/home-3d.js`, `zone-motion.js`, `zone-bg.js`, `zone-render.js`, `zone-scenes.js`, `zone-theme.js`. Темы и изображения - **factions**.

## Новая страница `/new`

1. Возьми `compare.html` как структурный образец, **не оставляй её canonical/active/метаданные**. Нужны:
   - ровно `<meta charset="UTF-8">`, viewport, свой `title`, description и canonical;
   - OG с абсолютным `https://heart-of-the-zone.ru/assets/...`, JSON-LD хлебных крошек, иконки, preload Oswald;
   - скрипт темы до первой отрисовки, как в существующих страницах;
   - CSS точно `<link rel="stylesheet" href="/имя.css">`, `styles.css` первым, `page.css` после стилей раздела;
   - `<!-- @include header active="/new" -->`, `<main id="main" ...>` для skip-link, заголовок `<div class="result-title"><h1>…</h1></div>` без значка и плашек, цвета только из темы, `<!-- @include footer -->`;
   - `ui.js`, `nav.js`, нужные обычные скрипты с `defer`; стили раздела в отдельном файле.
2. В `partials/header.html` добавь настоящий `<a href="/new">` в `.main-nav` и в мобильную `.tabbar` либо `#tabbarMore`. `active` должен совпасть с href **буквально**, иначе сборка упадёт. Для подстраницы допустим active родителя. Пункт «Ещё» подсвечивается отдельно: обнови проверку `herePath` в `ui.js`, если новый раздел живёт там.
3. Добавь страницу в `SHELL_PAGES` в `build.js`: это включает её **ресурсы**, не сам HTML, в офлайн-оболочку.
4. Для индексации добавь в исходный `sitemap.xml` строку `<url><loc>https://heart-of-the-zone.ru/new</loc></url>`. Неиндексируемой странице - robots noindex. Гайды сборка дописывает сама; `robots.txt` обычно менять не нужно.
5. В `404.html` расширь список известных адресов для нормализации слеша/`.html`. Для основного раздела добавь ссылку в навигацию `404.html` и `offline.html` (сейчас `.nf-secs`).
6. По задаче: раздел `a.home-card` в `.home-grid` главной (цвета из темы, колонок в `home-scene.css` станет больше), живая строка `.hc-live` и соответствующий `fill()` в `homeLive()`; обнови текст шага тура `.home-grid`.
7. Если нужен тур: подключи `tour.css` и точно `<script src="/tour.js" defer></script>` (допустим путь без начального `/`). В `tour.js` добавь группу в `G`, последовательные шаги в `STEPS`: `{ g, page, sel?, title, text, list?, prep? }`. `sel` - строка или массив, без него окно по центру; `prep()` открывает нужное состояние. Сборка заменит подключение на `tourLoader`; без подключения место кнопки «?» будет скрыто через `data-no-tour`.
8. Для собственной OG-обложки - [редкий сценарий превью](references/previews.md); иначе общий `assets/preview.jpg`. По необходимости добавь PWA shortcuts в `manifest.webmanifest`.
9. Данные, меняющиеся отдельно от статики, включай в `networkFirst` в `sw.js` и исключай из оболочки в `build.js` по образцу `news-links-data.js`.
10. Обнови документацию и проверь [чек-лист](#чек-лист).

Не добавляй `onclick=` и другие встроенные обработчики: CSP их не разрешает. Выполняемый inline-JS должен быть в **обычном `<script>` без атрибутов**; внешние модули подключай с `type="module"`. JSON-LD - данные, не исполняемый JS.

## Ловушки сборки

При изменении самого конвейера, ES-входов или порядка преобразований открой [references/build-pipeline.md](references/build-pipeline.md). Для обычной правки страницы достаточно правил ниже.

- **Служебное в корне публикуется.** Добавляй точное имя в `SKIP`, включая новую рабочую папку. Не считай точечные файлы автоматически скрытыми: `.gitattributes` в текущем SKIP нет; `.cache` тоже не исключена. `check.bat`, `build-depth.py`, `tools` исключены.
- **CSS пропал:** `LOCAL_CSS` распознаёт только указанную выше форму link без дополнительных атрибутов. Слова берутся из HTML, подключённых скриптов, `LAZY_JS`, `EVERY_PAGE_JS`, корневых JSON кроме `package*`/`top100-players*`, `build.js`; дополнительно из сборщиков группировок/достижений для их страниц.
  Пиши динамический класс целым словом либо префиксом: `"x-" + key`, `` `x-${key}` ``; `"step" + n` сохраняет нумерованные классы. Скрипт, загружающий другой скрипт, внеси в `LAZY_JS`. Вложенные селекторы внутри псевдоклассов очистка не проверяет.
- **Ленивый CSS исчез из dist:** использованные в bundle исходные CSS удаляются. Не подключай `intro.css`, `halloween.css`, `newyear.css` обычным link ни на одной странице: их загружают JS.
- **Пререндер:** `fill()` принимает только непустой рендер и элемент с текстовой заглушкой, без вложенных тегов; иначе ошибка «В HTML нет элемента #...». Выполняемые в `fakeDom()` скрипты не должны требовать настоящие `location`, `body`, canvas и т. п. Защищай браузерную ветку. `runPageScripts()` берёт только обычные подключения формы `<script src="..." defer></script>` (defer необязателен).
- **Версии:** обычный `version()` пропускает внешние URL, data, якоря и любой URL с `?`. Поэтому ручной query у CSS/JS не обновится. OG-картинки обрабатываются отдельно: для абсолютного адреса своего сайта старый query заменяется хэшем. В HTML версии получают link/script, img из `/assets`/`/guide-img` и абсолютные пути srcset; в CSS - `url()`, в корневых немодульных JS - подходящие строковые `/assets/...` пути. Пиши пути от корня и проверяй предупреждения о файлах.
- **CSP:** хэшируются только `<script>...</script>` без атрибутов. Политика: self по умолчанию; inline-стили разрешены; картинки self/data/blob; frame запрещён; worker self/blob. Капча и `functions.yandexcloud.net` разрешены только HTML с `guide-submit.js`. Новый внешний скрипт/fetch/iframe требует узкой правки соответствующей директивы `cspFor()`. Картинки лучше хранить локально. После `addCsp()` не меняй inline-JS/HTML без пересчёта хэшей.
- **Падение структуры:** include с несуществующим active, `fill()` без цели, нет `</body>` или точного `<meta charset="UTF-8">` для view transitions - сборка падает.
- **sitemap:** `lastmod` зависит от последнего коммита страницы, подключённых CSS/JS (для модулей - исходников `MODULES`) и partials; у top100/factions/achievements берётся `TOP100_UPDATED`. Для корректной истории в деплое стоит `fetch-depth: 0`.
- **PWA:** оболочка содержит `/offline`, ресурсы страниц, тур, `calc/*.js`, картинки боссов; не содержит сами страницы (кроме offline), ежедневные данные и медиа новостей/гайдов из исключений. CSS-ресурсы фонов `bg-*`, глубины, картины `assets/road/`, `assets/levels/`, `assets/top100/`, запасные ttf/woff не предзагружаются. `networkFirst` обслуживает профили/шарды, рейтинги, штабы, достижения, индекс новостных ссылок; версии и `3d`/`calc`/шрифты - cache-first. Новую страницу сначала открой онлайн.

## Локальный сервер и стиль кода

`node dev.js --no-open` или `dev.bat`: сборка в `dist/`, сервер на 3000 (при занятости перебирает до 3020), `--port N`, слежение и reload через `/__dev/reload.js`. SW подменён самоудаляющимся; `--sw` включает настоящий. При изменении `site-news.json` дополнительно запускает `build-changelog.js` и **меняет исходники**. На стартовой сборке его не запускает. Не строит картинки гайдов/иконок и `/p/*`, `/n/*`; скрытые пути, `dist/`, `node_modules/` игнорируются. Процесс после проверки останови. Для отдельного OUT - сервер `screenshots.mjs --serve --dist ...`.

- Обычные корневые браузерные скрипты - без import/export, обычно IIFE и `"use strict"`. Общие функции `window.__vt`, `__roll`, `__trapTab`, `__factionEmblem`, `__groupDigits` - в `ui.js`. Чужой глобал объявляется у потребителя в `eslint.config.mjs`; `/* exported имя */` у источника - по существующему образцу.
- ES-модули: `src/**`, `app.js`, `talents.js`, `*.mjs`; браузерные входы из исходников собирает esbuild. Node-скрипт в корне называй `build-*.js` либо явно добавляй его Node-глобалы в ESLint. Для нового шага деплоя проверь `package.json` **и** `.github/workflows/pages.yml`.
- Короткие русские комментарии `/* ... */`: зачем, а не пересказ кода; первая строка - назначение. Тексты по-русски, «ёлочки», только дефис.
- Prettier: ширина 120, `arrowParens: "avoid"`, `trailingComma: "none"`. Markdown и HTML исключены, **кроме partials HTML**; точный список данных/папок - `.prettierignore`. В partials длинные строки могут иметь `<!-- prettier-ignore -->`. Не форматируй весь проект ради одной правки.
- LF для текста, CRLF для `.bat` **и `.cmd`** (`.gitattributes`). Полный список исключений ESLint - в `eslint.config.mjs`, не переноси в скилл.

## Чек-лист

- [ ] Изменён источник, а не `dist/`; новые служебные имена в `SKIP`.
- [ ] Меню/active/canonical/skip-link верны на ПК и телефоне; для «Ещё» учтён `herePath`.
- [ ] В сборке нет `@include`, есть bundle и CSP; динамические классы, ленивые скрипты/стили не потеряны.
- [ ] Нужный адрес в sitemap, ресурсы страницы - в `PRECACHE`; нет лишних ежедневных данных/медиа в оболочке.
- [ ] Тур открывается своей кнопкой, закрывается и не ломает фокус; внешние ресурсы не нарушают CSP.
- [ ] При PWA-правках проверены онлайн -> офлайн с настоящим SW, обновление версии и уже открытые разделы.
- [ ] Пройдены **verify-and-ship**, `test/build.test.mjs`, `test/pwa.test.mjs`; для карты/фона/сезона - их профильные тесты.
- [ ] README для игроков, DEVELOPMENT для устройства, новость сайта - по необходимости. Коммиты и push не выполнялись без явной просьбы.
