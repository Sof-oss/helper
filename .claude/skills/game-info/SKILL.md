---
name: game-info
description: Бери для уровней, заданий, энергии и боссов в «Информации», в том числе по скриншотам игры. Новости - zone-news/site-news, урон и снаряжение - calculator, имена Топ-100 - top100, декор - seasonal-events, карта/сборка - site-dev, итоговая проверка - verify-and-ship.
---

# Справочник «Информация»

## Основной путь

1. Источник цифр - Sof (скриншоты, таблицы, пост игры), не API Топ-100. Не придумывай/не экстраполируй: неизвестное необязательное поле опусти, обязательное уточни до публикации.
2. По разделам ниже измени данные и связи, сохрани формат и ключи хранения.
3. Выполни «Чек-лист проверки». Сопутствующая новость игры - `zone-news`, изменение сайта - `site-news` (`site-news.json`, не коммиты); повторённые цифры должны совпадать.
4. Ветки/коммиты/PR/push делает Sof, если явно не поручил агенту; main = деплой. Для проверки только `node build.js`, не `npm run build` (переписывает `changelog.js`, может дополнить `site-news.json`).

## Карта файлов и адресов

- `info.html`: **четыре** раздела `levels|tasks|bosses|map`; кнопки `#infoSections [data-section]`, панели `[data-section-panel]`; корни `#infoTabs`, `#infoGroups`, `#infoProgress`, `#tasksRoot`, `#bossesRoot`, `#mapRoot`.
- Уровни: `info-data.js` - таблицы; `info.js` - вкладки, график/план, таблицы, переход к уровню; `styles.css` - оформление. Точки расширения ниже.
- `tasks-data.js`: `window.TASKS_DATA`; `info-tasks.js`: лист «Распоряжение» (фотографии локаций, задания, итоги), `energyYield`, **маршрутизация всех разделов** (`SECTIONS`, `secFromPath`, `setSection`); `info-tasks.css`: задания/боссы/разделы.
- Боссы: `info-bosses.js`; медиа - `assets/bosses/`. Общие ресурсы - `ICON` заданий и `RES` боссов, энергетик - `assets/energy-drink.webp`; переиспользуй иконки.
- Карта: `info-map.js`/`info-map.css`, расчёты `zone-map-core.js`, данные игры `map-data.js`/`map-scene.js`, картинки `assets/map/`; устройство - `DEVELOPMENT.md`, «Карта Зоны». Слова как в игре: «клетка», «запас ходов», «прибытие», не «гекс» и не «активность». Подсказки видов точек - `ACTIVITY_META.hint`, правила под картой - `RULES`; имена мест в родительном падеже - `PLACE_GENITIVE`.
- Карта обновилась в игре: замени данные целиком, затем сверь `GAME_ROUTES` в `test/zone-map.test.mjs` с путями игры. Не ломай четвёртый раздел общей правкой.
- Скрипты `info.html`: `ui.js`, `info-data.js`, `info.js`, `tasks-data.js`, `info-tasks.js`, **`lightbox.js`**, `info-bosses.js`, `map-data.js`, `map-scene.js`, `zone-map-core.js`, `info-map.js`, `nav.js`, `tour.js`. Lightbox нужен до боссов. Четыре скрипта карты `build.js` оставляет только в `/info-map`, с других вкладок их грузит `info-tasks.js` (`MAP_SCRIPTS`).
- `/info`, `/info-tasks`, `/info-bosses`, `/info-map` - одна клиентская страница; `build.js` создаёт четыре HTML. Метки `<!--sec:...-->` оставляют пререндер своего раздела, но не удаляют чужие панели/скрипты.
- Якоря `/info#talents`, `#pda`, `#char`, `#t21` важнее сохранённой вкладки. Вкладка - `replaceState`, раздел - `pushState`; проверяй Back/Forward.
- h1/title синхронизируй в `SECTIONS` и `build.js: INFO_SECTIONS`, для `/info` - `info.html`. Сборка проверяет наличие, не равенство конфигураций; `INFO_SECTIONS` задаёт также description/OG/canonical/крошки.
- Связи: `nav.js` - последний раздел; `tour.js: infoView` - тур; новая страница - `sitemap.xml`, `build.js: SHELL_PAGES` (`site-dev`). Топ-100 (`fetch-players.js: BOSSES`) и снаряжение (`src/gear-data.js`) независимы от справочника.

## Уровни

`info-data.js` исключён из Prettier и ESLint. Каждая таблица - одна строка без пробелов: `window.X=[[уровень,шаг,итого],...];`. Не переформатируй.

- `row[0] === индекс + 1`; уровни идут с 1 без пропусков, `итого[i] = итого[i-1] + шаг[i]`, первая сумма равна первому шагу. Код обращается к `rows[lvl-1]`, максимум берёт из последней строки.
- `TALENT_LEVELS`: 135 строк, начало `[1,7000,7000]`, шаг `7000 + 1500*(n-1)`. Это вложенные очки: 27 талантов по 5 рангов (`talents.js`), а не 135 разных талантов.
- `PDA_LEVELS`: 50 строк, начало `[1,0,0]`, со второго уровня шаг `45 + 5*(n-2)`. `PDA_LEVEL_NOTES` - подписи; `infoNoteColor` распознаёт «ветерана» (оранжевый), «ученого»/«учёного» (бирюзовый), иначе зелёный.
- `CHAR_LEVELS`: 50 строк, начало `[1,0,0]`, со второго уровня шаг `25*n*n + 50*n + 125` (325, 500, 725).
- `T21_LEVELS`: 50 строк, начало `[1,0,0]`, со второго уровня шаг `30 + 3*(n-2)`; комментарий в данных называет 50 последним уровнем.
- Формулы - описание данных, **не разрешение экстраполировать без Sof**. Новый максимум: обнови комментарии, упоминания в `tour.js`/новостях сайта. Новые таланты: согласуй расширение `TALENT_LEVELS` до числа талантов × 5.

`readCalcProgress` читает `gameHelperState`: уровень персонажа ограничен длиной таблицы, таланты - сумма рангов 0..5, не больше `TALENT_LEVELS.length`. ПДА/«21» отмечаются по «С уровня» графика (`PLAN_FROM_KEYS`, `readPlanFrom`), включая подсветку таблиц. План - разность накопленных сумм, уже полученный уровень исключён.

### Новая вкладка прогресса

1. `info-data.js`: новая глобальная таблица одной строкой; `eslint.config.mjs`: её имя в `globals` для `info.js`.
2. `info.js`: `INFO_TABS` (`key/label/accent`), `infoGroupsData` (`key/title/color/rows/reached/step/need/gen`, опционально `notes`), `infoGroupMarkup` с колонками в табличной ветке `renderInfo`. График строят `chartMarkup`, `chartCardsMarkup`, `planMarkup`.
3. Без уровня в калькуляторе: `PLAN_FROM_KEYS` (`gameHelperInfo<Name>From`), `readPlanFrom`, подсветка табличной ветки. **Также `INFO_JUMP_MAX`, `infoGroupReached` и подсказки `renderJumpBar`** - иначе ломается переход к уровню.
4. `styles.css`: `.info-group-<key>` (фон/рамка, отдельно `--grp`), селекторы `.info-groups[data-active]` для телефона и `[data-view="chart"][data-active]`. Цвет един в CSS, `INFO_TABS`, группе и табличной ветке. При 5+ вкладках проверь `#infoTabs[data-view]` до 460px (2 колонки).
5. Обнови `.info-lead` (`info.html`), комментарии якорей/максимумов, `tour.js`; проверь meta description и `README.md`.

## Задания

`tasks-data.js` также вне Prettier/ESLint: одна строка JSON после `window.TASKS_DATA=`.

- `locations` - названия в порядке колонок (обычные двойные кавычки внутри названия рендерятся как «ёлочки»).
- `stages[]`: `{n, name:[], exp:[], bullets:[], rep:[], energy:[], reps:[]}`. `name` - названия задания по локациям, дословно из игры, обычным регистром (заглавными их делает CSS); без названия выводится «Задание N». Ресурсы и энергия - за **одно** задание, `reps` - число повторов (квадратиков).
- `reward`: `{exp:[], bullets:[], rep:[], tokens:[]}` - награда за целую локацию.
- `total`: `{exp:[], bullets:[], rep:[], energy:[]}` - хранится явно. Пересчитай `total[k][i] = Σ stage[k][i]*stage.reps[i] + reward[k][i]`, для энергии без награды. Жетоны не входят в `total`: берутся из `reward.tokens`.
- Длина массивов = `locations.length`; сейчас 5 локаций, 7 этапов. Новая локация: все массивы, `LOC_IMG` (`outskirts/swamps/dump/north/bar`), `assets/loc-<ключ>.webp` 480×420, наклон в `TILT`, `.tq-photos` (5 колонок). Новый этап добавляется только в данных; «семь заданий» есть в тексте `tour.js`.
- Лист: стили `.tq-*`, рукописный шрифт `assets/fonts/caveat-tasks.woff2` (`TaskHand`, урезан: русские буквы, цифры, знаки - латиницы нет), `assets/tasks-paper.webp`, `assets/tasks-clip.webp`. Выбор локации и энергия - в `gameHelperEnergyCalc`; `gameHelperTasksLoc` только читается как прежний выбор. `energyYield`: полные проходы + остаток по этапам **по порядку**, без финального бонуса. Энергетик: `DRINK_ENERGY = 100`, `DRINK_PRICE = 15` жетонов; число банок округляется вверх.

## Боссы

`info-bosses.js` - обычный форматируемый код. Не заменяй неизвестную награду или комплект нулём/`null`: это означает отсутствие, а не отсутствие данных.

### Обычная цепочка

`BOSSES` - порядок боёв; номер карточки = индекс + 1. Объект:

```js
{
  key: "alpha",
  name: "Альфа-пёс",
  level: 1,
  hp: 10000,
  req: "green",
  reward: { card: "blue", exp: 30, bullets: 100, tokens: 3, rep: 15 },
  set: { name: "Марафонец", img: "marathon", items: ["Олимпийка", "Спортивные штаны"] }
}
```

- `key` - `data-boss`/имена медиа. Обязательный `reward.card` из `CARDS`: `green/blue/purple/orange/red/cyan/rust`; новый цвет - `{color, one, many}`. Награда **+1** ключ зашита в `bossCard`.
- `req: null` - вход сразу; иначе `req = reward.card` предыдущего: подпись читает `BOSSES[i-1].name`, **3** ключа зашиты. Первый босс с `req` сломает эту логику.
- `exp`, `bullets`, `tokens`, `stew` (консервы), `rep` необязательны; нулевые/пропущенные не выводятся. У «Болотной твари» есть 7 жетонов; без жетонов - «Упырь», «Излом» и «Табун» (у него 70 консервов).
- `set: null` = «Комплект с этого босса не выпадает»; `items[j]` - `assets/bosses/<img>-<j+1>.webp`. Карточки всех обычных боссов одинаковы по размеру, составу и подписи «может выпасть», без цены вещей; оставшийся в ряду один босс тоже обычная карточка. Вещи/обычные боссы: 3 колонки; проверяй неполные ряды и адаптив.
- `level` - уровень персонажа для нападения (правило игры с 29.12.2026), обязателен: первая строка «Требований». Числа - `required_level` из ответа игры `/bosses`; там же `required_keys` и `rewards` для сверки ключей и наград.
- Новый босс: медиа + объект цепочки; проверь имена в `fetch-players.js` (`top100`), комплект в `src/gear-data.js` (`calculator`), `README.md`.
- `build.js: homeLive` ищет `/^ {6}key: "/gm`: обычный `key` - отдельная строка с 6 пробелами, ивентовый - с 4. **Счётчика уже нет**: при совпадениях `#hcInfo` = «Боссы, задания, карта Зоны».

### Ивенты: две разные схемы

Есть **два** объекта, не универсальный `EVENT`; оба вне цепочки ключей. Перед заменой спроси Sof, оставлять ли старую карточку. Новый параллельный ивент - согласованное расширение рендера/превью, не простая замена `EVENT`.

- Хэллоуин: `EVENT` («Эксперимент №31»), `EVENT_FROM`, `EVENT_END`, `EVENT_SPAWNS_MSK`; функции `eventBody/eventCard/rewardTable/startEventCountdown`. Даты/расписание вычисляются, текст «2 раза в день» зашит.
- `EVENT.rewards[]`: обязательны `place` (строка, 1/2/3 - медали), `exp/tokens/set` (set - %); опциональны `pda`, `key+keyCount`, `extra+extraCount`, иначе прочерк. `key` из `CARDS`, `extra` из `EXTRA` (`gauss/ubgl/grenade`); новый тип - описание/иконка в `EXTRA`, файл в `assets/bosses/`.
- Новый год: `NEWYEAR_EVENT` («Клешня под шубой»), `NY_EVENT_FROM`, `NY_EVENT_END`, `newyearEventBody/newyearEventCard`; **`reward`, не `rewards`**: `{tokens:10, mandarin:25, exp:300}`. `mandarin` в `RES`, комплект той же схемы `set`.
- Общие `key/name/hp/set`; месяцы `Date.UTC` от 0, МСК = UTC+3: `Date.UTC(2026,10,5,24-MSK)` = 6 ноября 00:00 МСК, последний день 5-е. Начало задано UTC, не местной полуночью; не меняй смысл без источника.
- `EVENT_ENDED`/`NY_EVENT_ENDED` вычисляются при запуске: завершённый ивент - `<details>` без видео. `data-boss-preview` открывает постер/видео в `window.ZoneLightbox`: пустой атрибут - Хэллоуин, новогодний key - Новый год. Сохрани клик/клавиатуру, не возвращай встроенную миниатюру-видео.
- Флаги окончания не сворачивают открытую страницу на лету (таймер меняет лишь надпись); проверяй загрузки до/после конца. До начала карточки тоже развёрнуты: состояния «ещё не началось» нет.
- При замене проверь **зашитые тексты**: бейдж/иконка, сноска под сеткой, `boss-reward-note` («Пятничный вечер»), правила/число появлений. Новый год: попытка в день, 7 часов, без ключей, шкала ДК «Колос» 3/7/12/20, помощь игроков. Не переноси условия без подтверждения.
- Обнови шаг «Боссы» в `tour.js` (оба ивента/новогодний комплект), согласуй HP/награды с `zone-news`; декор - `seasonal-events`.

### Медиа и производительность

- Обычный босс: `assets/bosses/<key>.webp` постер 512×320, `.mp4` H.264 и `.webm` VP9 того же размера, без звука, короткий цикл (имеющиеся примерно 1-18 с).
- Ивенты: только `.webm` + `.webp`; текущие размеры: `experiment` 1856×800 + 928×400, `kleshnya` 2200×940 + 1100×470. Сохраняй пропорцию постера/видео, проверяй кадрирование CSS.
- Комплекты: квадратные webp, обычные 236×236, `friday-*` и `minus30-*` 512×512; иконки наград тоже webp. Все `assets/bosses/*.webp` автоматически добавляет в прекэш `build.js`, видео - нет.
- Видео: `muted loop playsinline preload="none"`; reduced motion/saveData - постер, скрытая вкладка - пауза. На телефоне играет одна наиболее видимая карточка. Не включай безусловный autoplay/предзагрузку всех видео.

## Общие ловушки

- Пререндер в `fakeDom` (`build.js`): защищай доступ к location/matchMedia/IntersectionObserver и другим браузерным API проверкой наличия. Пустой корень в `fill` валит сборку. Ивентовый статус в HTML - на момент сборки, в браузере пересчитывается при загрузке.
- Не переименовывай ключи игроков: `gameHelperInfoTab`, `gameHelperInfoView`, `gameHelperInfoPdaFrom`, `gameHelperInfoT21From`, `gameHelperInfoSection`, `gameHelperTasksLoc`, `gameHelperEnergyCalc` (и читаемый `gameHelperState`). Иначе потеряется сохранённый выбор/прогресс.
- Текст по-русски, «ёлочки», только дефис «-», числа в данных без разделителей (рендер форматирует `ru-RU`). В текущем `EVENT.rewards` диапазон 4-10 записан коротким тире: сборка его не исправляет, заменяет только длинное. В новых строках используй дефис.

## Чек-лист проверки

Из корня, только чтение данных; команды должны падать при нарушении:

```sh
node <<'JS'
const assert = require('node:assert/strict');
global.window = {};
require('./info-data.js');
for (const name of ['TALENT_LEVELS', 'PDA_LEVELS', 'CHAR_LEVELS', 'T21_LEVELS']) {
  const rows = window[name];
  assert.ok(rows.length > 1, name);
  rows.forEach((r, i) => {
    assert.equal(r[0], i + 1, name);
    assert.equal(r[2], (i ? rows[i - 1][2] : 0) + r[1], name);
  });
  console.log(name, rows.length, 'ok');
}
require('./tasks-data.js');
const d = window.TASKS_DATA, n = d.locations.length;
const arrays = [...d.stages.flatMap(s => ['exp','bullets','rep','energy','reps'].map(k => s[k])),
  ...Object.values(d.reward), ...Object.values(d.total)];
arrays.forEach(a => assert.equal(a.length, n));
for (const k of ['exp','bullets','rep','energy']) {
  const sums = d.locations.map((_, i) => d.stages.reduce((a, s) => a + s[k][i] * s.reps[i], 0)
    + (d.reward[k] ? d.reward[k][i] : 0));
  assert.deepEqual(d.total[k], sums, k);
}
console.log('TASKS_DATA ok');
JS
```

- Для кода: `npm test && npm run lint && npm run format:check`, `node build.js` (`verify-and-ship`). Для Markdown не запускай Prettier: `*.md` игнорируется.
- Арифметика таблиц/заданий отдельно не тестируется. `test/build.test.mjs` проверяет сборку, превью боссов/lightbox и страницу карты/ресурсы/sitemap, не заменяет инварианты и ручную проверку.
- Локальный сервер (`verify-and-ship`), компьютер/телефон до 460px: `/info` - оба вида/якоря, график/план, переход к введённому/текущему уровню, подсветка из калькулятора/«С уровня».
- `/info-tasks`: фотографии/задания/награда по нажатию, сохранение выбора; энергия 0, ровно полный проход (лист закрыт целиком), остаток.
- `/info-bosses`: ключи/награды/комплекты, видео/пауза; оба ивента до/после конца, раскрытие/превью мышью и клавиатурой. Не сломай `/info-map`.
- Прямые адреса/клики/Back/Forward, h1/title/canonical, меню/тур, консоль/CSP; `dist/info-bosses.html` без чужого пререндера, `#hcInfo` на главной на месте. `git diff`/`git status`: только нужные правки.
