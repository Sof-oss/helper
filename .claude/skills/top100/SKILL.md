---
name: top100
description: Для выгрузки игроков, рейтингов/стрелок, «Моего места», «Личного дела», /compare, /achievements, достижений/нашивок. Штабы/группировки - factions, праздники - seasonal-events, общая сборка/CSS/CSP - site-dev, публикация - verify-and-ship.
---

# Топ-100 и игроки

## Главный путь

1. Прочитай `AGENTS.md`, найди участок ниже; ошибку расчёта сначала закрепи падающим тестом.
2. Правь источник, не генерацию. Ветки, коммиты, PR, push делает Sof, если не попросил иное; push в main публикует сайт.
3. Форматы/API, миграция, периоды и шарды - [references/data.md](references/data.md).
4. Пройди [чеклист](#чеклист). Тексты: русский, «ёлочки», только дефис `-`. Новости сайта отдельно по **site-news**, не из коммитов.

## Карта кода

- `.github/workflows/top100.yml`: `fetch-players.js` -> `build-top100.js` -> коммит -> dispatch `pages.yml`. Fetch пишет CSV `top100/heart-of-the-zone-top100-all.csv`, `top100/clans*.json`, `top100/registered.json`; build - `top100-data.js`, `top100/history`, цвета; `build-players.js` `buildPlayers` - `top100/players`, `top100-players.json`.
- `build-top100.js` после профилей дописывает `top100/achievements-log.json` через `build-awards-log.js`; сбой журнала не отменяет выгрузку.
- `build.js`: `build-factions.js` -> `build-awards-log.js` (догон в памяти) -> `build-shards.js` (индекс/шарды/обогащённые профили); `build-achievements.js` - `dist/achievements-data.json`.
- `top100.html`, `top100.js`, `top100-sort.css`, `assets/top100/`: сцена с тройкой лидеров на площадке темы (`--podium`, `podium.css`), таблица с 4-го места, шкала мест. CSS подключён и на /achievements: новые правила - с `:not(.achp-content)`. Держи инструменты HTML и `SHELL_HTML` согласованными. `top100-common.js`: глобальные `TOP100_TABS`, `fmt/esc/escAttr/norm` (eslint.config.mjs).
- `zone-players.js/.css`: `ZonePlayers`, поиск/загрузка/getMe/setMe. `my-place.js/.css`: главная и /top100; «Это я»/«Сравнить» в карточке подключаются на /top100.
- `player-card.js/.css`: `data-pc-tab`, показатели/достижения/активность/нашивки на главной, /top100, /factions, /achievements.
- `compare.html/.js/.css`; `achievements.html`, `achievements-page.js/.css`, общий расчёт `achievements.js`; ручные нашивки `awards.js`/`assets/awards/*.svg`.
- `build-previews.js` - /p и OG; `404.html` - fallback /p -> /top100#p.

Смежное: **factions** - штабы/контакты/активность; **seasonal-events** - праздники; **site-dev** - сборка/новая страница.

## Выгрузка не обновилась

1. `gh run list --workflow top100.yml -L 10`, `gh run view <id>`, `gh run view <id> --log-failed`. Только `workflow_dispatch`, не schedule. Комментарий: cron-job.org в 02:55 МСК (23:55 UTC); фактическую настройку/длительность код не подтверждает.
2. Нет запуска - Sof проверяет историю/включённость cron-job.org, срок GitHub-токена. POST `https://api.github.com/repos/Sof-oss/helper/actions/workflows/top100.yml/dispatches`, `{"ref":"main"}`, fine-grained токен только этого репозитория с Actions: read/write; 204 - принято.
3. Пустой/непохожий/истёкший токен, 401/403 - Sof обновляет `ZONE_TOKEN`: HotZ Helper -> Настройки -> Данные -> Токен игры -> «Копировать» -> Settings -> Secrets and variables -> Actions -> Update. Агент токен не просит/не видит; `Bearer` добавляет код. Сутки жизни/запас до 04:00 МСК - указания workflow, не гарантия; предупреждение при остатке до 3 дней.
4. Сеть/5xx/429 - повторить позже. WARN отдельного профиля означает частичную выгрузку; сбой кланов может оставить старые файлы. Пропущенный игрок может стать `new` относительно базы без него, не обязательно назавтра.
5. Коммит «Топ-100: обновление ДД.ММ.ГГГГ ЧЧ:ММ» (МСК) делает `git pull --rebase`, возможен конфликт ручных правок данных. Только отсутствие staged diff здесь означает отсутствие коммита/деплоя. «Данные не изменились» в сборщике относится к снимку рейтинга, не профилям/кланам.
6. Зелёный run, старый сайт - `gh run list --workflow pages.yml -L 5`, проверки и SHA публикации. Push бота требует dispatch Pages; перед ним workflow ждёт remote main == HEAD, иначе падает. Ручной Pages только по просьбе для нужного main.
7. Ответ: причина, действие Sof, перезапуск Actions -> «Обновление Топ-100» -> Run workflow или `gh run rerun <id>` (перечитает секрет). Сам `gh workflow run top100.yml --ref main` - по просьбе, с Actions: write. `update-top100.bat` (спросит токен)/`build-top100.bat` - только владельцу.

## Ловушки клиента

- UI-порядок - `TOP100_TABS`, первая вкладка по умолчанию, затем сохранённый выбор/URL; `sortLevel` только reputation. Порядок `SOURCES` иной: используй `metrics.indexOf(key)`, не номер вкладки.
- Таблица берёт готовые периоды, карточка/сравнение считают по `s`; /compare от предпоследнего снимка.
- Карточка: `ZonePlayers.loadShard`, сравнение: `loadPlayer`. HTTP-ошибка индекса даёт fallback на полный JSON, rejected fetch - нет. `loadShard` добирает activity даже при полной истории. Версии/слияние в reference; сохрани `openSeq` и перенос профиля/дат после позднего ZonePlayers. Сбой активности/доски не блокирует показатели.
- Активность: `factions-cards.json` `players`, формула как у штаба (**factions**). В evaluate передавай `p.leaderInfo ?? actData?.leaders?.[id]`, не всю карту leaders.
- `build.js` `runPageScripts` пререндерит /top100 с заглушкой DOM. Не трогай браузерные API на верхнем уровне без проверок; карточка/ZonePlayers проверяют fetch/body.
- Превью читает `dist/top100-players.json`: HTML всем ID, личная картинка только top-100 любой метрики; без Chrome общая. `node build.js` /p не создаёт. Регулярка вкладок: `key` сразу перед `label` (whitespace), `accent` в том же объекте. Одна вкладка может исчезнуть молча, ошибка при нуле распознанных.

### Адреса и «я»

- `/p/<id>` -> `/top100#p=<id>`; неизвестный через 404, отсутствующий игрок не создаётся. Карточка ставит `/p/<id>`, закрытие возвращает pathname/query; ID в шапке дополнен до 6 цифр.
- `/top100?metric=<key>&period=<last|d1|d7|d30>&faction=<имя или ->&sort=<level|delta>`, `/top100#me`, `/compare?a=<id>&b=<id>`.
- `zoneMyPlayer={id:string|null,n:ник}`, `zone:me`, синхронизация вкладок; `gameHelperTop100Tab`, `gameHelperTop100Period`. `hotzHwFound`, `hotzNyFound`, праздничные звания - **seasonal-events**.

## Изменения

### Рейтинг/стрелки

- Поле API подтверди схемой/обезличенным примером от Sof, не токеном. `fetch-players.js`: `head`/`cells` на одной позиции; `build-top100.js`: в конец `SOURCES` запись `column,varName,key`.
- Согласуй `TOP100_TABS`, `zone-players.js` `TABS`; `build-factions.js` `METRICS`, если нужно группировкам. Тест: `HEAD/row/KEYS` в `test/build-top100.test.mjs`; проверь потребителей истории/достижений, `rg -n -i 'семи|семь'`.
- `key` не меняй (история, ссылки, localStorage); название - `label` и копии; старую колонку сохрани в `alt`. Старые снимки без метрики допустимы, прирост требует сопоставимой пары.
- Сначала падающий тест `setup(csvRows,snaps)`/`run(dir)`, `snapName/snapAll`; затем `periodBase/compareWith/prevEntry/sameData`. Отображение: `top100.js`, `my-place.js` `lastPeriod`, карточка/compare. Новая формула попадёт в данные после выгрузки.

### Достижения и /achievements

- Один `ZoneAchievements.evaluate(player,{metrics,bosses,dates,leaderInfo})` в браузере/Node. `MILESTONES` - фиксированные очки, `rankProgress` по точным очкам, не процентам каталога; редкости common/rare/epic/legendary.
- Запись добавляй по схеме соседней `DEFINITIONS`: ID/icon уникальны, очки ступеней серии растут. Очки только за открытые; в процессе ближайшая закрытая ступень. Проверяй границы, булевы условия и места, не только счётчик.
- Добавь `assets/achievements/<id>.webp` в `BADGE_IMAGES`: файл на каждый ID проверяется тестом, одного `GLYPHS`/fallback SVG мало. Сохрани читаемость и общий `openBadgeModal`. Объёмный значок строит `src/badge-3d.js` из той же картинки: проверь его в окне награды с обеих сторон.
- Ритм: соседние дни МСК, рост одной из 7 метрик (не уровня); первая точка/null/спад/ноль не прогресс, пропуск обрывает серию. Суточный рывок - 23-25 часов включительно, составные условия в одном дне. «Никогда не вступал/не менял ник» и рекорд - только доступная история.
- `computeAchievementsBoard` считает всех выгруженных: top-100, ranks всем, статистика по всей базе. Порядок/владельцев проверяют тесты доски; формулы на клиенте не дублируй.
- Вкладки страницы: `/achievements`, `#rating`, `#ranks` (`showView` в achievements-page.js); id секций с адресом не совпадают, чтобы браузер не прокручивал. Порядок наград по редкости - `byRarity` (уровень, внутри - число владельцев), им же пользуется досье («По дате» / «По редкости»).
- Рейтинг: `renderTopRows` (build-achievements.js) рисует пьедестал из трёх карточек (`top[].b` - 4 самые редкие награды игрока), строку столбцов и остальные строки со званием; своё место рисует `drawTop` (achievements-page.js) той же разметкой. При поиске `.is-list` превращает карточки в строки.
- Пересобери доску, проверь карточку, /compare и OG-звания, /achievements (rank/catalog/guide, фильтры, «я»). `loadBoard` версионируется каталогом/порогами, проверяет структуру/число: смену формулы при том же числе не обнаружит.
- Тесты границ/серий/истории: `test/achievements.test.mjs`; доска, порядок/владельцы: `test/build-achievements.test.mjs`.

### Хроника наград и журнал

- Каталог - 232 награды, 21 435 очков. Новые определения требуют картинки и тестов порога; звания остаются по фиксированным `MILESTONES`.
- Полный профиль несёт `aw={день:"id id"}` и `ax` (рекорды истории). Лёгкий индекс их не содержит. `evaluate` учитывает `p.leaderInfo`, если контекст не передал командование.
- В `items[].day` строка - известная дата, `""` - до начала истории, `null` - записи нет. Полученное постоянно, кроме `current: true` у `fac-leader-now` и наград с `bestiary: true` (`boss-all*`, `day-types-6`): при смене `BESTIARY` журнал снимает их вместе с серией `meta` и выдаёт заново по факту.
- Журнал `{since,last,ids,bestiary,p:{id:{r,a}}}` дополняется по снимкам. При новом ID проигрывается вся история и проверяются зависимые награды за число наград. Не удаляй журнал: `r` и ранний стаж восстановлены по истории строки «В Зоне».
- Снимок до 04:00 МСК закрывает вчерашние сутки. Дата - первое подтверждение выгрузкой, не время события. До 05.10.2026 у обычных наград даты нет; стаж может иметь более раннюю дату. Игра округляет строку («1 месяц» с 16-го дня, «2 месяца» с 46-го); условие не менять незаметно.
- Рекорд суток требует окна 23-25 часов включительно, включая число видов боссов. Удержание топа рвут день вне топа, снимок без игрока и две пропущенные выгрузки подряд; опоздавшая или одна пропущенная - нет, это сбой сайта, а не игрока.
- `firsts` доски - дата, число получивших в первый день, имя доступного владельца; неизвестная ранняя дата исключает достижение. Личный `meta-first` - только без ничьей, без стажа, праздников и метанаград.
- `byDate` сортирует хронику от новых к старым, без даты в конце. `TRACKS` задаёт лестницы, `nearestGoals` - ближайшие ступени. Старые `filterItems`, `board.rarest`, `renderHeroStats` больше не используются.
- `writeLog` пишет атомарно. Ошибка журнала не роняет выгрузку/сборку, но предупреждение надо разобрать; повреждённый файл не перезаписывается.
- Дополнительно `node --test test/awards-log.test.mjs`; в `build-shards.test.mjs` проверены `aw/ax/leaderInfo` и совпадение звания в доске/полном профиле для сравнения и OG. Реальную выгрузку и API ради теста не запускать.

### Ручная нашивка (не достижение)

Найди ID:

```sh
node -e 'const d=require("./top100-players.json");for(const[id,p]of Object.entries(d.players))if(p.n.toLowerCase().includes(process.argv[1].toLowerCase()))console.log(id,p.n,p.g)' "ник"
```

Неоднозначность/нет игрока - спроси Sof (без карточки нашивки не видно). В `awards.js` `players[ID]` допиши тип, сохрани прежние и порядок. Получателей решает владелец. Новый ID - латиница с дефисами, SVG по `assets/awards/first-tester.svg`: щиток 64×72, уникальный префикс defs; проверь читаемость при 36×40 и 30×34 на телефоне (CSS перекрывает базовые 40×45). `types`: короткое `name` с заглавной, необязательный `desc` одним предложением без конечной точки, `icon: "/assets/awards/<id>.svg"`, необязательный `color` (default `#e3b53c`). Без name/icon не показывается. Только карточка, не /compare, «Моё место» или OG.

### Удаление/исправление игрока

API игры требует токен, выгрузка перезаписывает данные. Ручные правки генерации пропадут/вызовут конфликт. Скрытия игрока нет: согласуй с Sof фильтр по ID в генераторах; прошлое останется в git. Исключения для ручной правки - нашивки и цвета `top100/factions.json`.

## Чеклист

- [ ] Согласованы источники/потребители, сохранены ID/ключи/история/hash/version.
- [ ] Не правились `top100-data.js`, `top100-players.json`, `top100/history`, `top100/players`, `top100/clans*.json`, `top100/registered.json`; не запускались `fetch-players.js`, реальный `build-top100.js`, `*.bat`. CSV в checkout нет; тесты во временных папках безопасны.
- [ ] `node --test test/build-top100.test.mjs test/build-shards.test.mjs test/achievements.test.mjs test/build-achievements.test.mjs`.
- [ ] **verify-and-ship**: `npm test`, `npm run lint`, `npm run format:check`, `node build.js`. Не `npm run build` (перепишет changelog/новости). Markdown игнорируется Prettier, отдельно не проверяй; awards.js проверяется, данные исключены (конфиги).
- [ ] `node dev.js`/`npx serve dist`: /top100 (вкладки/периоды/сортировка/стрелки/new), /top100#p=746 (нашивка/активность/достижения/фильтры), /compare?a=746&b=3085, /achievements, главная после «Это я». /p/746 после превью или через 404 в dev.
- [ ] Данные: runs выгрузки/Pages и SHA. Служебные файлы корня - в `build.js` `SKIP`, иначе попадут на сайт. Публикация по просьбе.
