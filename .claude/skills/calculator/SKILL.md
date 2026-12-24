---
name: calculator
description: "Бери для /calculator и /build: новый комплект, вещь или талант, баланс арены, формулы урона, старые ссылки, «Мои билды» и окна калькулятора. Стоимость прокачки и опыт - game-info; общая сборка/CSP/PWA - site-dev; новости сайта - site-news, игры - zone-news; итоговые проверки - verify-and-ship."
---

# Калькулятор урона

## Основной путь

1. Прочитай `AGENTS.md`, `DEVELOPMENT.md`, нужный код из карты и `test/calc-core.test.mjs`. Числа не угадывай: нужны данные пользователя/API или замер (уровень, вещи, арена, таланты).
2. Сохрани старую ссылку `g` с одиночными вещами/оружием, слот и ожидаемые коды. Ошибку формулы сначала воспроизведи падающим тестом.
3. Выполни нужный сценарий. Не ломай контракты ниже: биты, порядок талантов/старых массивов, коды и хранилище.
4. Пройди чек-лист. Эталоны меняй только при подтверждённой смене данных/формулы; укажи источник и причину, не подгоняй тесты.
5. Без просьбы Sof - только файлы, без коммита/PR/push; push в `main` выкладывает сайт. Тексты русские, кавычки «ёлочки», дефис «-»; названия вещей как в игре.

## Чек-лист проверки

- [ ] `node --no-warnings --test test/calc-core.test.mjs`, затем `npm test && npm run lint && npm run format:check`, `node build.js`; скриншоты/детали - **verify-and-ship**. Не запускай `npm run build`: переписывает `changelog.js`, может дописать `site-news.json`. Markdown исключён `*.md` в `.prettierignore`, Prettier на нём не запускай.
- [ ] Пустой билд, 1 уровень: нож 47, пистолет 49, автомат 55, граната 56, подствольник 115, гаусс 367. Ещё 1-2 билда - по `GOLDEN`/замеру; пять частей под числом дают итог.
- [ ] Снаряжение: новый комплект первый **среди комплектов**, после карточки «Оружие»; метка «новый», иконки, выбор вещи/комплекта/всего, «Выбрано N из M», начальный `#equipmentCount` в HTML.
- [ ] Ссылки открывают прежние вещи в сравнении, свой билд не меняют: `/build#l=25&s=1&i=1&t=0` (4 вещи), `/build#l=25&s=1023&i=15&t=505505505000010000000000000`, сохранённая до правки ссылка `g`. Проверь старый неактивный слот, создание/переименование/импорт/ссылку слота.
- [ ] Окна талантов, жетонов/арсенала, сравнения загружаются; Esc, возврат фокуса, `inert` фона работают. Пояснения - «?» (`.sec-help`), не сноски.
- [ ] Телефон не шире 760px: `#calcDock` с шестью числами карточек виден, пока `.side-actions` ниже экрана; ведёт к результатам, у действий исчезает. Закрытие скрывает до перезагрузки; удержание кнопок повторяет шаг.
- [ ] `test/build.test.mjs` собирает во временный `BUILD_OUT`, проверяет три `calc/*.js` без общего `chunk-*.js` и их наличие в SW. Новое окно требует обновить ожидание.

## Карта кода

| Задача | Файлы и точки входа |
| --- | --- |
| Баланс | `src/arena-data.js`: `ARENA_COEF_PERCENT`, `BASE_DAMAGE_LEVEL0`, `BASE_CRIT_DAMAGE` |
| Вещи | `src/gear-data.js`: `SETS`, `ITEMS`; `assets/equipment/<code>.webp` |
| Таланты | `talents.js`: `TALENTS`; `src/calc-talents.js`: `TALENT_ASSETS`, подписи, дерево |
| Формулы и ссылка | `src/calc-core.js`: `ITEM_BIT_ORDER`, маски, `parseBuild`, `buildHashOf`, нормализация, `talentTotals`, `buildTotals`, `buildResults`; `test/calc-core.test.mjs` |
| Основной интерфейс | `app.js`: `state`, `CARDS`, `BD_PARTS`, `renderEquipment`, `equipmentCard`, `gearSets`, `calc`, `shareBuild`, `ctx`, `lazyPart`, `applyBuild`, `#calcDock` |
| Ленивые окна | `src/calc-talents.js`, `src/calc-tokens.js`, `src/calc-compare.js`: `export function setup(c)` |
| Слоты | `src/calc-slots.js` импортирует API `app.js`; `src/calculator.js` включает оба в основной бандл |
| Разметка/стили | `calculator.html`, `calculator.css` (включая слоты и `.weapon-<icon>`); упоминание `calc-slots.css` в HTML устарело, такого файла нет |
| Сборка/превью | `build.js`: `MODULES["calculator.js"]` для исходников и даты sitemap, `LAZY_JS["calculator.js"]` для CSS-очистки, esbuild с `chunkNames: "calc/[name]-[hash]"`, `BUILD_OG` для `dist/build.html` |

`/build` - копия калькулятора со своими title/description/og, `noindex, follow`; `assets/preview-build.jpg` готовая, не из `build-logo.js`. Не ломай селекторы `tour.js`: `#openEquipment`, `#openTalents`, `#shareBuild`, `#openCompare`, `[data-tok-tab]`.

## Контракт расчёта

- `DAMAGE_KEYS`: `knife`, `pistol`, `auto` - бесплатные удары; `grenade`, `gl`, `gauss` - жетонные. Игровые цели талантов `rifle` и `ubgl` переводятся в `auto` и `gl` в `talentTotals`; иконки используют игровые имена.
- Уровень: `clampLevel` округляет до 1-100, `clampArena` - до целого >= 0, без верхней границы в ядре. База всех ударов: `freeBase(b0, L) = Math.round(b0 * 1.02 ** L)`. `baseDamageByLevel(0)` нужен для разбивки; `buildResults` ограничивает уровень 1-100.
- Арена: `Math.floor(BASE_DAMAGE_LEVEL0[k] * (clampArena(p) * ARENA_COEF_PERCENT / 100))`. Коэффициент сейчас `0.05` (%), ключи в `arenaBonus` перечислены вручную.
- `buildTotals` суммирует **вещи**, арену и таланты. Поля комплекта не читает: бонуса за полный комплект нет, ограничения одной вещью на слот тоже.
- `buildResults`: база уровня + снаряжение + арена + таланты. `BD_PARTS` делит базу на 0 уровень и прибавку уровня.
- Крит жетонных ударов: `critGrenade = critChance + critGrenadeChance`, `critGl = critChance`, `critGauss = critChance + critGaussChance`. Крит-урон - **прибавка**: `BASE_CRIT_DAMAGE` + общий бонус вещей + бонус оружия от вещей/талантов (`gl`: `critGlDamageTal`).
- `src/calc-tokens.js`: `TOKEN_PRICES = { grenade: 3, gl: 5, gauss: 15 }`, средний удар = `dmg + Math.min(1, chance) * bonus`. Само ядро шанс до 100% не ограничивает. `firstFreeHitDamage(damage, bonus) = damage * (1 + bonus)` - «Засада»; интерфейс округляет вывод.

## Форматы и совместимость

### Снаряжение

В `src/gear-data.js` сейчас 13 комплектов, 42 вещи; новый `SET_013` - «Минус тридцать».

- Комплект: уникальный `code` (`SET_NNN`), `name`, необязательный `isNew`, `bonuses`, `extras`, `items`. Бонусы комплекта - справочная сумма вещей; до трёх вещей карточка дополнена пустыми клетками.
- Вещь: уникальный во всех `SETS`/`ITEMS` игровой `code` (`HEAD_NNN`, `JACKET_NNN`, `PANTS_NNN`, `WEAPON_NNN`), `name` как в игре, `slot` (`head`, `jacket`, `pants`, `weapon`), `rarity` (`common`, `uncommon`, `rare`, сейчас в отрисовке не используется), `icon`, `bonuses`, `extras`.
- `extras: {}` обязателен: ядро терпит отсутствие, `equipmentChips`/`gearExtras` в `app.js` - нет.
- Иконки `/assets/equipment/<code>.webp`: 128x128, оружие 256x128 с обрезкой по рисунку; CSS 58x58/116x58, на узком экране 42x42/84x42. Оружие в конце `ITEMS`, отдельная карточка `WEAPON_ITEMS`.
- `bonuses`: целые прибавки по `DAMAGE_KEYS`. `extras`: `critChance`, `critDamage`, `critGaussChance`, `critGrenadeChance`, `critGaussDamage`, `critGrenadeDamage`, `freeNoCooldown`, `cooldown`. Шансы/сокращение отката - долями (`0.01` = 1%), крит-урон - целым.
- Для нового extra обнови `ex` и возвращаемые поля `buildTotals`, `buildResults`, а в `app.js` - `GEAR_BONUS_LABELS`, `EQ_BONUS_LABELS`, `GEAR_EXTRA`, `gearExtras`, для процентов `GEAR_BONUS_PCT`.

### Таланты

Строка `TALENTS`: `[code, branch, name, desc, row, col, values, stat, target, requires]`.

- Ветки окна: `free_hits` («Боевая подготовка»), `paid_hits` («Арсенал»). `row` - ряд сверху вниз, внутри порядок массива; `col` не читается.
- `values` - пять значений рангов 1-5; `requires` - коды предков на 5/5. Однопроходный `sanitizeTalents` требует предков раньше потомка.
- `stat`: `free_boss_damage_flat`, `free_hit_damage_flat`, `paid_hit_damage_flat`, `paid_hit_crit_damage_flat`, `paid_hit_crit_chance_pct`, `first_free_hit_damage_bonus_pct`, `free_hit_cooldown_reduction_pct`, `free_hit_cooldown_dodge_chance_pct`. Здесь `_pct` в процентах (`6` = 6%), не в долях.
- `target`: `null` или массив игровых целей `knife`, `pistol`, `rifle`, `grenade`, `ubgl`, `gauss`; берётся только первая. Крит-урон - для `grenade`, `ubgl`, `gauss`; `free_boss_damage_flat` добавляет всем трём бесплатным ударам.
- Иконки `assets/TALENT_XXXX-<хэш>.webp` (200x200) - в `TALENT_ASSETS`. Без записи - «✥», неверный путь этого fallback не даёт.

### Ссылка и хранилище - не ломать

`buildHashOf` даёт `l=<1-100>&g=<маска base36>&a=<очки арены>&t=<ранги>`. `shareBuild` и слоты копируют `location.origin + "/build#" + hash`.

- **Бит `g` - индекс в `ITEM_BIT_ORDER`, не в `ALL_ITEMS`.** `ALL_ITEMS = [...SETS.flatMap(s => s.items), ...ITEMS]` нужен для каталога. `ITEM_BIT_ORDER` только дополняй в конце: одиночные куртки занимают биты 32-35, оружие 36-38, `SET_013` 39-41. Не перестраивай биты из каталога.
- Маска - `Number`, `2 ** i`: больше 53 позиций теряют точность, заранее нужна совместимая смена формата.
- `t` позиционен по `TALENTS`, недостающие цифры - 0. Новые таланты только в конец, существующие не переставлять.
- Без `g` читаются старые десятичные `s` (маска индексов `SETS`, весь комплект) и `i` (индексы `LEGACY_STANDALONE = [JACKET_003, JACKET_008, JACKET_009, JACKET_011]`). Не меняй этот список и старые индексы `SETS`/`ITEMS`; тест `s=1023` даёт 26 вещей первых 10 комплектов.
- `code` нельзя менять: вещь пропадёт из `gameHelperState`. `g`/`t` общие для ссылок, слотов, сравнения.
- `/build#...` и `/calculator#...` идут **в сравнение**, не в свой билд. `app.js` убирает hash, меняет `/build` на `/calculator`; `applyBuild` - для слотов.

| Ключ localStorage | Формат |
| --- | --- |
| `gameHelperState` | `{gear, arena, level, talents}`; `gear` - коды, старые `sets`/`items` - массивы индексов, миграция в `loadState` |
| `zoneBuildSlots` | `{active, list:[{id,name,hash}]}`, до 12 слотов, имя до 32 символов, `hash` - строка билда |
| `gameHelperCompare` | Строка билда для сравнения |
| `gameHelperTokens` | `{count,target}` |
| `gameHelperArsenal` | `{count:{grenade,gl,gauss}, tab}` |

Ключи/поля не менять без миграции. Из них внешние читатели используют **только `gameHelperState`**: `home-live.js` - все четыре поля, `info.js` - уровень/сумму рангов.

## Сценарии правки

### Новый комплект или вещь

1. Получи игровые коды, названия, слоты, редкость и бонусы. Добавь комплект в конец `SETS` или вещь в конец `ITEMS`, заполни поля по контракту, обнови дату/описание выгрузки в шапке данных.
2. Допиши новые коды **в конец `ITEM_BIT_ORDER`**. Проверь уникальность и соответствие каталогу; сохрани тест старой маски `2 ** 32 + 2 ** 35` и оружия. Иконки - по схеме выше.
3. `isNew: true` - ровно у одного комплекта: сними со старого. `gearSets` берёт первый `isNew`, остальные такие комплекты исчезнут из списка. Карточка оружия помечается новой отдельно, это не второй `SETS.isNew`.
4. Обнови тест нового ивентового комплекта (`SET_013`, имена, количество), маски и эталон `GOLDEN` «100 уровень, всё снаряжение…». Источник/причину новых ожиданий запиши в отчёте или запрошенном PR.
5. Проверь упоминания количества и нового комплекта в `README.md`, `DEVELOPMENT.md` и стартовый `#equipmentCount`. Новость сайта - **site-news**, новость игры - **zone-news**.

### Баланс или ошибка формулы

- Меняется коэффициент арены/база/базовый крит - правь `src/arena-data.js`, формулу только если изменилась именно она. Попроси 1-2 замера пользователя, обнови ожидания и источник: тесты базы 0/1, бесплатных ударов 24/25, арены (включая границу 124 очка), базового крита, `GOLDEN`.
- Формулы правь в `src/calc-core.js`, не дублируй в DOM. Но средние жетонных ударов/округление вывода проверяй в потребителях, а не только в ядре.

### Новый талант

1. Добавь строку в конец `TALENTS`, предки должны уже существовать раньше. Новый `stat` реализуй в `talentTotals`, при новом типе результата - и в `buildTotals`/`buildResults`; подпись - `TALENT_STAT_LABELS`, новую цель - `TALENT_TARGET_NAMES` и маппинг ядра.
2. Добавь иконку и запись в `TALENT_ASSETS`.
3. Сейчас 27 талантов, `MAX_TALENT_POINTS = TALENTS.length * 5`. Тест ограничивает сумму 135: при расширении уточни у Sof новый максимум, не просто ослабляй тест. Обнови начальные 135 в `#talentPointsBadge`/`#modalMaxPoints` (`calculator.html`), хотя JS переписывает их. Стоимость прокачки - **game-info**.

### Новый вид удара, не просто вещь с `slot: weapon`

Проверь все ручные списки:

- `src/arena-data.js`: база и, для жетонного, базовый крит; `src/calc-core.js`: `DAMAGE_KEYS`, `arenaBonus`, цели талантов, крит-поля и результаты.
- `app.js`: `CARDS`, `ARENA_ICON`, `ARENA_LABEL`, `GEAR_BONUS_LABELS`, цикл крита в `calc`, бесплатный первый удар при необходимости, `announceResults`, экспорт `window.HOTZ_CALC`/событие `hotz-calc-update`.
- `calculator.html`: `#calcDock`, id вида `dock` + `cap(k)`; `calculator.css`: `.weapon-<icon>` и картинка.
- `src/calc-compare.js`: `CMP_GROUPS`; `src/calc-tokens.js`: `TOKEN_PRICES`, `TOKEN_WEAPONS`, `TOKEN_CRIT`, `TOKEN_ICON_CLASS`, `ARSENAL_COLOR`, начальный объект арсенала; подписи целей талантов.
- Тесты базы/арены/`GOLDEN` и потребители `HOTZ_CALC` (поиск по репозиторию). Сам формат ссылки от нового вида урона не меняется; новая вещь требует своего бита.

### Новое ленивое окно

1. `src/calc-<имя>.js`: `export function setup(c)`, API `{open, ...}`. Общее через `ctx`, собственных import не добавляй: общий импорт может дать `calc/chunk-*.js` (предупреждение сборки и падение теста).
2. `app.js`: расширь `ctx`, добавь `lazyPart(() => import(...))` и `preload`, click через `xUI.run(t => t.open())`; id - в `MutationObserver` (фокус/`inert`) и Esc.
3. Разметка в `calculator.html` по `#tokensModal` с `.talent-dialog`, стили в `calculator.css`. Исходник добавь в `MODULES["calculator.js"]`/`LAZY_JS["calculator.js"]` (`build.js`): дата sitemap/CSS-очистка. SW подхватит `calc/*.js` сам; список кусков теста обнови.
