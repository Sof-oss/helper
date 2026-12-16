# S.T.A.L.K.E.R. Achievement Art Prompts (184 Badges in 21 Ready-to-Use 3×3 Sheets)

Все **184 достижения** разбиты на **21 квадратный лист формата 3×3** (по 9 значков на одну генерацию - так современные ИИ-генераторы вроде **ChatGPT / GPT-Image-1**, **Gemini Imagen / Nano Banana**, **Midjourney v6/v7** и **Flux** держат максимальную детализацию и не путают ячейки).

- **Листы 01-18** покрывают все **160** небоссовых достижений (включая все 19 «Особых испытаний» и задел на будущее).
- **Листы 19-21** *(опционально)* покрывают **24** достижения по отдельным боссам - если вы хотите оставить в них официальные портреты боссов из игры, эти 3 листа можно не генерировать.

---

## Как генерировать и автоматически нарезать на 184 `.webp`

1. Выберите ИИ-генератор и поставьте соотношение сторон **1:1** (чем выше разрешение, тем лучше - идеально `1536×1536` или `2048×2048`).
2. Скопируйте промт нужного листа целиком (блок внутри `` ```text ... ``` ``) и сгенерируйте картинку.
3. Сохраните полученные файлы в папку `tools/sheets/` с именами:
   `sheet-01.png`, `sheet-02.png`, ..., `sheet-21.png` *(поддерживаются `.png`, `.webp`, `.jpg`)*.
4. Запустите из корня репозитория одну команду:
   ```bash
   python3 tools/slice-achievement-sheets.py
   ```
   Скрипт сам аккуратно разрежет каждый лист 3×3 на отдельные значки, удалит чёрный фон вокруг медальонов (если нужно оставить фон, добавьте флаг `--keep-bg`), отцентрирует их и сохранит как `512×512` `.webp` прямо в `assets/achievements/<id>.webp` с точными именами файлов, которые уже прописаны в `achievements.js`.

> **Почему в промтах запрещён текст (`strictly NO text, NO letters, NO numbers`)**: генераторы часто искажают кириллицу и цифры на мелких элементах. Все подписи и пороги сайт уже показывает рядом со значком и в окне осмотра.

---

## Единый визуальный стиль (вшит в каждый промт)

- **Обычное (`common`)**: weathered brushed gunmetal steel military shield badge, stitched dark canvas inner trim.
- **Редкое (`rare`)**: beveled dark teal-emerald enameled tactical crest with copper rivets and faint phosphor glow.
- **Эпическое (`epic`)**: forged dark obsidian and brushed silver-amethyst hexagonal medallion with subtle violet psi-energy glow.
- **Легендарное (`legendary`)**: ornate imperial forged gold-and-brass Hall of Fame crest with sculpted golden laurel leaves and warm amber glow.
- **Особое испытание (`special`)**: heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks and fiery crimson-amber anomaly aura.

---

## Sheet 01 - Levels (Уровни персонажа: 5 -> 50)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `lvl-5` | Первые шаги (5 ур.) | `assets/achievements/lvl-5.webp` |
| Row 1, Center | `lvl-10` | Опытный сталкер (10 ур.) | `assets/achievements/lvl-10.webp` |
| Row 1, Right | `lvl-20` | Ветеран Зоны (20 ур.) | `assets/achievements/lvl-20.webp` |
| Row 2, Left | `lvl-25` | Мастер Зоны (25 ур.) | `assets/achievements/lvl-25.webp` |
| Row 2, Center | `lvl-30` | Легенда Зоны (30 ур.) | `assets/achievements/lvl-30.webp` |
| Row 2, Right | `lvl-35` | Повелитель периметра (35 ур.) | `assets/achievements/lvl-35.webp` |
| Row 3, Left | `lvl-40` | Покоритель Центра (40 ур.) | `assets/achievements/lvl-40.webp` |
| Row 3, Center | `lvl-45` | Голос Монолита (45 ур.) | `assets/achievements/lvl-45.webp` |
| Row 3, Right | `lvl-50` | Сердце Зоны (50 ур.) | `assets/achievements/lvl-50.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Weathered gunmetal steel shield badge (Common). Inside: a muddy rookie stalker bootprint beside a tossed rusted steel bolt sparking near a faint shimmering air anomaly on wet grass.
Row 1 Center: Weathered gunmetal steel shield badge (Common). Inside: a battered Soviet GP-5 gas mask resting next to a flickering flashlight and worn tactical compass on dark concrete.
Row 1 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: a battle-scarred stalker helmet with cracked visor lenses glowing softly emerald, crossed tactical combat knives behind it.
Row 2 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a seasoned stalker silhouette in a hooded exo-coat holding a glowing anomalous detector scanning purple psi-sparks.
Row 2 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a radiant golden Chernobyl stalker helm crowned with a glowing artifact crystal, golden sparks rising from ruins.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a commanding stalker standing atop a rusted perimeter watchtower overlooking barbed wire and glowing anomalies at dawn.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: the iconic red-and-white Chernobyl power plant chimney framed by swirling golden anomaly rings and a solitary victorious stalker.
Row 3 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a towering crystalline Monolith obelisk radiating intense golden-blue psychic lightning inside a ruined reactor hall.
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a radiant molten-amber crystalline heart pulsing with living anomaly energy inside a fractured containment ring.
```

---

## Sheet 02 - Zone Tenure & First Pass (Стаж в Зоне: 1 день -> 540 дней)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `path-first-blood` | Пропуск в Зону (1 дн. + 2 ур.) | `assets/achievements/path-first-blood.webp` |
| Row 1, Center | `time-7` | Первая неделя (7 дн.) | `assets/achievements/time-7.webp` |
| Row 1, Right | `time-30` | Месяц за периметром (30 дн.) | `assets/achievements/time-30.webp` |
| Row 2, Left | `time-60` | Два месяца под выбросами (60 дн.) | `assets/achievements/time-60.webp` |
| Row 2, Center | `time-90` | Сезон в аномалиях (90 дн.) | `assets/achievements/time-90.webp` |
| Row 2, Right | `time-180` | Полгода в Зоне (180 дн.) | `assets/achievements/time-180.webp` |
| Row 3, Left | `time-210` | Семь лун Зоны (210 дн.) | `assets/achievements/time-210.webp` |
| Row 3, Center | `time-365` | Старожил Зоны (365 дн.) | `assets/achievements/time-365.webp` |
| Row 3, Right | `time-540` | Хранитель эпохи (540 дн.) | `assets/achievements/time-540.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Weathered gunmetal steel shield badge (Common). Inside: a stamped folded military checkpoint pass and a hole cut cleanly through a barbed-wire fence at twilight.
Row 1 Center: Weathered gunmetal steel shield badge (Common). Inside: a warm crackling campfire in a ruined cellar with a dented tin mug and seven carved notch marks on a wooden beam.
Row 1 Right: Weathered gunmetal steel shield badge (Common). Inside: an old battered brass pocket watch with cracked glass lying over a weathered topographic map of the Zone.
Row 2 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: a stalker bracing under a glowing crimson-emerald Emission sky behind a crumbling concrete bunker doorway.
Row 2 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: an antique brass hourglass filled with glowing green anomaly dust, autumn leaves and rain swirling around it.
Row 2 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a half-frozen, half-sunlit Zone road with a weathered backpack and glowing purple artifact compass suspended in the center.
Row 3 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a dramatic nocturnal crescent moon glowing over a ruined Ferris wheel with six faint lunar halos arched around it.
Row 3 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an ornate brass astrolabe-compass glowing golden over four seasons of the Zone (snow, rain, sunset, golden fog).
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an ancient glowing golden chronometer fused with an anomalous crystal core hovering above ruined Pripyat towers.
```

---

## Sheet 03 - Path Feats & Reputation I (Путь и Репутация 1k -> 500k)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `path-all-fronts` | Сталкер на все руки (все 7 показателей) | `assets/achievements/path-all-fronts.webp` |
| Row 1, Center | `path-iron-will` | Без единой маски (20 ур. без смены ника) | `assets/achievements/path-iron-will.webp` |
| Row 1, Right | `rep-1k` | Знакомое имя (1 000 репутации) | `assets/achievements/rep-1k.webp` |
| Row 2, Left | `rep-10k` | Уважаемый боец (10 000 репутации) | `assets/achievements/rep-10k.webp` |
| Row 2, Center | `rep-50k` | Авторитет Зоны (50 000 репутации) | `assets/achievements/rep-50k.webp` |
| Row 2, Right | `rep-150k` | Имя на слуху (150 000 репутации) | `assets/achievements/rep-150k.webp` |
| Row 3, Left | `rep-300k` | Миф Зоны (300 000 репутации) | `assets/achievements/rep-300k.webp` |
| Row 3, Center | `rep-350k` | Живая легенда (350 000 репутации) | `assets/achievements/rep-350k.webp` |
| Row 3, Right | `rep-500k` | Полумиллионник (500 000 репутации) | `assets/achievements/rep-500k.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: a gleaming seven-pointed tactical compass star surrounded by miniature engraved silhouettes of a rifle, backpack, artifact, compass, and shield.
Row 1 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a pristine unscratched steel military dogtag hanging firmly on a chain above a shattered theatrical mask on the ground.
Row 1 Right: Weathered gunmetal steel shield badge (Common). Inside: a warm handshake between two gloved stalkers across a dim bar counter lit by a hanging oil lamp.
Row 2 Left: Weathered gunmetal steel shield badge (Common). Inside: a pinned steel medal ribbon and a raised assault rifle silhouetted in front of a grateful stalker camp.
Row 2 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a polished silver-emerald officer star emblem resting atop a folded tactical map and green radio transceiver.
Row 2 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a glowing purple tactical radio tower broadcasting luminous signal waves across shadowed Zone hills.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a hooded legendary stalker figure emerging from golden anomalous mist like a folklore phantom, halo of light behind.
Row 3 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an ornate sculpted golden sun-star emblem set with a burning amber artifact jewel at its center.
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a heavy golden bullion crest crowned by twin crossed rifles and a glowing golden radiation halo.
```

---

## Sheet 04 - Endgame Reputation & Rankings (Репутация 750k-1M и Топ-100 -> Топ-1)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `rep-750k` | Властитель репутации (750 000) | `assets/achievements/rep-750k.webp` |
| Row 1, Center | `rep-1m` | Миллионер Зоны (1 000 000) | `assets/achievements/rep-1m.webp` |
| Row 1, Right | `rank-100` | В сотне лучших (Топ-100) | `assets/achievements/rank-100.webp` |
| Row 2, Left | `rank-50` | Первая полусотня (Топ-50) | `assets/achievements/rank-50.webp` |
| Row 2, Center | `rank-25` | Гвардия Зоны (Топ-25) | `assets/achievements/rank-25.webp` |
| Row 2, Right | `rank-10` | Элита Зоны (Топ-10) | `assets/achievements/rank-10.webp` |
| Row 3, Left | `rank-3` | На пьедестале (Топ-3) | `assets/achievements/rank-3.webp` |
| Row 3, Center | `rank-1` | Номер один (#1 место) | `assets/achievements/rank-1.webp` |
| Row 3, Right | `multi-3` | Универсал (Топ-100 в 3 рейтингах) | `assets/achievements/multi-3.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an ornate golden scepter and heavy tactical crown hovering over a glowing golden Zone horizon.
Row 1 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an overflowing vault of gleaming golden artifacts, diamond-like crystals, and radiant sunbeams bursting outward.
Row 1 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: an illuminated bronze-and-emerald leaderboard tablet rising above a crowd of shadowed stalker silhouettes.
Row 2 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: a sharp silver-teal winged chevron medal piercing upward through dark clouds toward a bright beacon.
Row 2 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: an elite armored guard helmet flanked by twin teal ceremonial halberd-bayonets and glowing stars.
Row 2 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a gleaming diamond-faceted purple-silver star insignia suspended in a ring of electric violet sparks.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a three-tier sculpted stone-and-brass winners podium bathed in dramatic golden spotlight beams.
Row 3 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a grand forged golden champion chalice trophy blazing with golden fire and laurel wings.
Row 3 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: three interlocking glowing amethyst rings forming a balanced triangle over a dark tactical radar screen.
```

---

## Sheet 05 - Multi-Rankings, Callsigns & First Faction (Рейтинги, Позывные, Вступление)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `multi-5` | Пятикратный мастер (5× Топ-100) | `assets/achievements/multi-5.webp` |
| Row 1, Center | `multi-7` | Повелитель рейтингов (7× Топ-100) | `assets/achievements/multi-7.webp` |
| Row 1, Right | `elite-3` | Тройная корона (3× Топ-10) | `assets/achievements/elite-3.webp` |
| Row 2, Left | `elite-5` | Совет Зоны (5× Топ-10) | `assets/achievements/elite-5.webp` |
| Row 2, Center | `elite-7` | Элита без слабых мест (7× Топ-10) | `assets/achievements/elite-7.webp` |
| Row 2, Right | `nick-change` | Новое имя (смена позывного) | `assets/achievements/nick-change.webp` |
| Row 3, Left | `nick-3` | Многоликий (3 смены позывного) | `assets/achievements/nick-3.webp` |
| Row 3, Center | `nick-5` | Призрак без лица (5 смен позывного) | `assets/achievements/nick-5.webp` |
| Row 3, Right | `fac-join` | Под знамёнами (вступить в группировку) | `assets/achievements/fac-join.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a gleaming forged silver pentagon star with five glowing violet artifact gems set into its tips.
Row 1 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a radiant golden heptagram compass crown uniting seven bright golden beacons in a circle.
Row 1 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: three majestic interlocking forged golden crowns stacked in triumph with warm embers.
Row 2 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a round dark-stone war table lit from above with five golden insignias laid out like a high council.
Row 2 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a flawless blazing golden octahedron crystal ringed by seven orbiting golden stars, ultimate perfection.
Row 2 Right: Weathered gunmetal steel shield badge (Common). Inside: two worn military dogtags on a ball chain, one scratched out and a fresh gleaming steel tag resting over it.
Row 3 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: three overlapping weathered stalker gas masks turned in slightly different angles emerging from emerald mist.
Row 3 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a mysterious hooded stalker with a blank mirror-reflective visor fading into swirling violet smoke.
Row 3 Right: Weathered gunmetal steel shield badge (Common). Inside: a proud tattered cloth faction flag planted firmly into rubble and flying against an overcast Zone sky.
```

---

## Sheet 06 - Faction Loyalty & Leadership (Верность группировке и Лидерство)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `fac-leave` | Вольный ветер (покинуть группировку) | `assets/achievements/fac-leave.webp` |
| Row 1, Center | `fac-stay-7` | Свой среди своих (7 дн. в отряде) | `assets/achievements/fac-stay-7.webp` |
| Row 1, Right | `fac-stay-14` | Плечом к плечу (14 дн. в отряде) | `assets/achievements/fac-stay-14.webp` |
| Row 2, Left | `fac-stay-30` | Верность отряду (30 дн. в отряде) | `assets/achievements/fac-stay-30.webp` |
| Row 2, Center | `fac-stay-90` | Хранитель знамени (90 дн. в отряде) | `assets/achievements/fac-stay-90.webp` |
| Row 2, Right | `fac-stay-180` | Несгибаемый ветеран (180 дн. в отряде) | `assets/achievements/fac-stay-180.webp` |
| Row 3, Left | `fac-stay-365` | Клятва на крови (365 дн. в отряде) | `assets/achievements/fac-stay-365.webp` |
| Row 3, Center | `fac-leader-ever` | Главенство в отряде (стать лидером) | `assets/achievements/fac-leader-ever.webp` |
| Row 3, Right | `fac-leader-now` | Действующий командир (лидер сейчас) | `assets/achievements/fac-leader-now.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Weathered gunmetal steel shield badge (Common). Inside: an open rusty iron gate leading out onto an empty misty road with a detached velcro shoulder patch lying on the ground.
Row 1 Center: Weathered gunmetal steel shield badge (Common). Inside: a needle stitching a fresh cloth squad patch firmly onto a dark olive tactical jacket sleeve.
Row 1 Right: Weathered gunmetal steel shield badge (Common). Inside: two armored stalker silhouettes standing shoulder-to-shoulder watching over a dim barricade.
Row 2 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: a heavy steel squad shield bolted onto a bunker wall wrapped with an unbroken teal tactical cord.
Row 2 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: an armored standard-bearer holding a tall glowing battle banner high amid swirling purple dust.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a battle-dented gilded steel wall-shield scarred by bullets yet completely unbroken, lit by warm embers.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a solemn crimson-and-gold wax-sealed brotherhood oath ring resting on a crossed saber and battle banner.
Row 3 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a heavy metal commander epaulette with raised officer stars and a vintage field binoculars on a war map.
Row 3 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: an illuminated commander tactical beret and glowing radio handset over a live holographic squad banner.
```

---

## Sheet 07 - Faction Nomads & Lone Wolf Path (Смена знамён и Путь Одиночки)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `fac-nomad` | Кочевник Зоны (2 смены отряда) | `assets/achievements/fac-nomad.webp` |
| Row 1, Center | `fac-frequent` | Перекати-поле (3 смены за 30 дн.) | `assets/achievements/fac-frequent.webp` |
| Row 1, Right | `fac-boomerang` | Возвращение домой (вернуться в свой отряд) | `assets/achievements/fac-boomerang.webp` |
| Row 2, Left | `fac-tri-flags` | Под тремя знамёнами (3 группировки) | `assets/achievements/fac-tri-flags.webp` |
| Row 2, Center | `fac-quad-flags` | Четыре штандарта (4 группировки) | `assets/achievements/fac-quad-flags.webp` |
| Row 2, Right | `fac-veteran-5` | Ветеран переходов (5 смен отряда) | `assets/achievements/fac-veteran-5.webp` |
| Row 3, Left | `fac-lone-15` | Волк-одиночка (15 ур. без отряда) | `assets/achievements/fac-lone-15.webp` |
| Row 3, Center | `fac-lone-20` | Свободный сталкер (20 ур. без отряда) | `assets/achievements/fac-lone-20.webp` |
| Row 3, Right | `fac-lone-30` | Мифический одиночка (30 ур. без отряда) | `assets/achievements/fac-lone-30.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: a crossroads wooden signpost with two weathered directional arrows leading toward distant Zone campfires in fog.
Row 1 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a dry thorny tumbleweed blowing briskly across a windswept asphalt road beneath purple storm clouds.
Row 1 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: a glowing looping footpath returning back to a warm lit shelter doorway with a familiar patch hanging beside it.
Row 2 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: three distinct colored weathered cloth pennants crossed cleanly together like a fan (red, green, blue).
Row 2 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: four crossed medieval-tactical battle standards arranged around a central iron compass hub.
Row 2 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a rugged traveler's satchel overflowing with five different collected velcro faction patches tied on a cord.
Row 3 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: a fierce lone grey wolf silhouette standing on a rocky hill beneath a pale emerald full moon.
Row 3 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a solitary hooded stalker striding confidently down an abandoned highway with blank unpatched shoulders and rifle slung.
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a majestic silver-maned lone wolf beside a legendary hooded stalker backlit by a blazing golden sunset.
```

---

## Sheet 08 - Lone Wolf Fame & Total Bosses I (Слава одиночки и Боссы 1 -> 2 500)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `fac-lone-top` | Соло в Топ-100 (Топ-100 без отряда) | `assets/achievements/fac-lone-top.webp` |
| Row 1, Center | `fac-lone-rep` | Авторитет без нашивки (50k соло) | `assets/achievements/fac-lone-rep.webp` |
| Row 1, Right | `fac-lone-rep-100k` | Свободный авторитет (100k соло) | `assets/achievements/fac-lone-rep-100k.webp` |
| Row 2, Left | `boss-first` | Боевое крещение (1-й босс) | `assets/achievements/boss-first.webp` |
| Row 2, Center | `boss-10` | Первая кровь (10 боссов) | `assets/achievements/boss-10.webp` |
| Row 2, Right | `boss-100` | Охотник на мутантов (100 боссов) | `assets/achievements/boss-100.webp` |
| Row 3, Left | `boss-500` | Зверобой (500 боссов) | `assets/achievements/boss-500.webp` |
| Row 3, Center | `boss-1500` | Гроза мутантов (1 500 боссов) | `assets/achievements/boss-1500.webp` |
| Row 3, Right | `boss-2500` | Истребитель Зоны (2 500 боссов) | `assets/achievements/boss-2500.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a lone glowing violet star rising high above a dark mountain ridge completely separate from all banners below.
Row 1 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a gleaming unadorned tactical shoulder pauldron with zero faction insignia radiating pure purple respect aura.
Row 1 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a solitary crowned golden wolf medallion resting on an unpatched weathered stalker cloak.
Row 2 Left: Weathered gunmetal steel shield badge (Common). Inside: a scarred military combat knife planted firmly into cracked earth beside a smoking spent shotgun shell.
Row 2 Center: Weathered gunmetal steel shield badge (Common). Inside: a sharp crimson-tipped hunter's dagger crossed with a fresh mutant claw trophy on dark steel.
Row 2 Right: Weathered gunmetal steel shield badge (Common). Inside: a glowing sniper scope reticle locked tightly onto a snarling mutant skull silhouette in fog.
Row 3 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: twin crossed heavy double-barreled hunting shotguns over a dark horned beast skull with emerald eyes.
Row 3 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a battle-worn stalker wielding a heavy assault rifle atop a pile of shattered mutant bones in violet lightning.
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a blazing golden electromagnetic Gauss rifle barrel cutting through dark smoke over a crown of monster skulls.
```

---

## Sheet 09 - Endgame Bosses, Bestiary & First Stash (Боссы 3k-10k, Бестиарий, Первый схрон)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `boss-3000` | Абсолютный хищник (3 000 боссов) | `assets/achievements/boss-3000.webp` |
| Row 1, Center | `boss-5000` | Бич Зоны (5 000 боссов) | `assets/achievements/boss-5000.webp` |
| Row 1, Right | `boss-10000` | Ангел истребления (10 000 боссов) | `assets/achievements/boss-10000.webp` |
| Row 2, Left | `boss-all` | Полный бестиарий (все 6 по 1) | `assets/achievements/boss-all.webp` |
| Row 2, Center | `boss-all-5` | Опытный бестиарий (все 6 по 5) | `assets/achievements/boss-all-5.webp` |
| Row 2, Right | `boss-all-10` | Энциклопедия мутантов (все 6 по 10) | `assets/achievements/boss-all-10.webp` |
| Row 3, Left | `boss-all-25` | Мастер бестиария (все 6 по 25) | `assets/achievements/boss-all-25.webp` |
| Row 3, Center | `boss-all-50` | Абсолютный охотник (все 6 по 50) | `assets/achievements/boss-all-50.webp` |
| Row 3, Right | `stash-10` | Первый схрон (10 тайников) | `assets/achievements/stash-10.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a terrifying gilded predator skull mask with glowing amber eyes and twin crossed tactical machetes.
Row 1 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a burning golden warhammer smashing through a dark nest of mutated silhouettes amid glowing sparks.
Row 1 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an apocalyptic winged stalker silhouette forged from golden fire holding twin glowing energy blades.
Row 2 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a leather-bound field hunter's notebook opened to anatomical sketches of Zone mutants beside a brass magnifying glass.
Row 2 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: six miniature mutant trophy fangs arranged symmetrically in a circle around a glowing violet hunter's cross.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a thick gold-clasped bestiary tome radiating golden light with six embossed beast silhouettes on its cover.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a grand circular wooden trophy plaque mounted with six fierce metallic monster skulls glowing gold.
Row 3 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a legendary master trophy-hunter helmet crowned with glowing mutant horns and golden hunting laurels.
Row 3 Right: Weathered gunmetal steel shield badge (Common). Inside: a half-buried rusted green military ammo box pried open under pine roots revealing bandages and cartridges.
```

---

## Sheet 10 - Stashes & Early Talents (Тайники 100 -> 50 000 и Таланты)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `stash-100` | Кладоискатель (100 тайников) | `assets/achievements/stash-100.webp` |
| Row 1, Center | `stash-1000` | Мародёр (1 000 тайников) | `assets/achievements/stash-1000.webp` |
| Row 1, Right | `stash-5000` | Хранитель схронов (5 000 тайников) | `assets/achievements/stash-5000.webp` |
| Row 2, Left | `stash-10000` | Владыка тайников (10 000 тайников) | `assets/achievements/stash-10000.webp` |
| Row 2, Center | `stash-20000` | Империя схронов (20 000 тайников) | `assets/achievements/stash-20000.webp` |
| Row 2, Right | `stash-50000` | Бездонный рюкзак (50 000 тайников) | `assets/achievements/stash-50000.webp` |
| Row 3, Left | `tal-first` | Первый талант (1 талант) | `assets/achievements/tal-first.webp` |
| Row 3, Center | `tal-10` | Ученик Зоны (10 талантов) | `assets/achievements/tal-10.webp` |
| Row 3, Right | `tal-40` | Мастер ремесла (40 талантов) | `assets/achievements/tal-40.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Weathered gunmetal steel shield badge (Common). Inside: a worn canvas stalker backpack resting inside a hollow tree trunk with a flashlight beam illuminating hidden loot.
Row 1 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a heavy steel crowbar snapping open a padlocked military footlocker overflowing with glowing teal supplies.
Row 1 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a hidden underground bunker hatch opened to reveal shelves of armored crates and glowing purple artifacts.
Row 2 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an ornate brass-bound military treasure chest bursting open with radiant golden artifacts and rare gear.
Row 2 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a vast secret subterranean armory vault filled with stacked golden-lit supply crates and artifact containers.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an iconic legendary stalker rucksack glowing from within like an endless golden spatial anomaly portal.
Row 3 Left: Weathered gunmetal steel shield badge (Common). Inside: a single luminous glowing blue-steel spark igniting inside a simple technical blueprint gear.
Row 3 Center: Weathered gunmetal steel shield badge (Common). Inside: a workbench with gunsmithing wrenches, soldering iron, and a glowing technical skill circuit diagram.
Row 3 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: intricate interlocking brass-and-emerald clockwork gears connected by glowing phosphor energy pathways.
```

---

## Sheet 11 - Endgame Talents & Collections (Таланты 100-135 и Коллекции 1 -> 200)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `tal-100` | Гений Зоны (100 талантов) | `assets/achievements/tal-100.webp` |
| Row 1, Center | `tal-120` | Архитектор билдов (120 талантов) | `assets/achievements/tal-120.webp` |
| Row 1, Right | `tal-135` | Предел мастерства (все 135 талантов) | `assets/achievements/tal-135.webp` |
| Row 2, Left | `col-first` | Первая находка (1 коллекция) | `assets/achievements/col-first.webp` |
| Row 2, Center | `col-10` | Собиратель (10 коллекций) | `assets/achievements/col-10.webp` |
| Row 2, Right | `col-50` | Антиквар (50 коллекций) | `assets/achievements/col-50.webp` |
| Row 3, Left | `col-120` | Хранитель артефактов (120 коллекций) | `assets/achievements/col-120.webp` |
| Row 3, Center | `col-150` | Музей Зоны (150 коллекций) | `assets/achievements/col-150.webp` |
| Row 3, Right | `col-200` | Архив артефактов (200 коллекций) | `assets/achievements/col-200.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a luminous golden neural-constellation tree blazing inside a crystalline human mind silhouette.
Row 1 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: golden drafting calipers and an illuminated holographic armor-and-weapon master blueprint.
Row 1 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a fully completed blazing golden skill-constellation mandala with a radiant white-gold core star.
Row 2 Left: Weathered gunmetal steel shield badge (Common). Inside: a gloved stalker hand gently lifting a single small glowing amber relic crystal from dark wet soil.
Row 2 Center: Weathered gunmetal steel shield badge (Common). Inside: a neat velvet-lined metal field case holding several small curios, Soviet pins, and a tiny glowing stone.
Row 2 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: a brass magnifying glass inspecting an antique Zone pocket compass, rare artifact shard, and vintage Geiger tube.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a reinforced glass containment cylinder cradling three hovering luminous artifacts in golden magnetic rings.
Row 3 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an atmospheric grand museum gallery display case illuminated by golden spotlights holding priceless Zone relics.
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a sacred vault of floating golden crystal artifacts orbiting an ancient scientific archive pedestal.
```

---

## Sheet 12 - Expeditions & Combined Field Ops (Вылазки 1 -> 1 000 и Полевые операции)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `exp-first` | Первая вылазка (1 вылазка) | `assets/achievements/exp-first.webp` |
| Row 1, Center | `exp-25` | Разведчик (25 вылазок) | `assets/achievements/exp-25.webp` |
| Row 1, Right | `exp-100` | Проводник (100 вылазок) | `assets/achievements/exp-100.webp` |
| Row 2, Left | `exp-200` | Первопроходец (200 вылазок) | `assets/achievements/exp-200.webp` |
| Row 2, Center | `exp-300` | Легенда рейдов (300 вылазок) | `assets/achievements/exp-300.webp` |
| Row 2, Right | `exp-500` | Владыка маршрутов (500 вылазок) | `assets/achievements/exp-500.webp` |
| Row 3, Left | `exp-1000` | Тысяча дорог (1 000 вылазок) | `assets/achievements/exp-1000.webp` |
| Row 3, Center | `field-100` | Полевой оперативник (100 вылазок+защит) | `assets/achievements/field-100.webp` |
| Row 3, Right | `field-500` | Бессменный караул (500 вылазок+защит) | `assets/achievements/field-500.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Weathered gunmetal steel shield badge (Common). Inside: a lone stalker stepping out from a misty forest trail holding a simple glowing steel bolt in front of him.
Row 1 Center: Weathered gunmetal steel shield badge (Common). Inside: tactical field binoculars and a plotted pencil trail across a folded Zone sector map.
Row 1 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: an illuminated brass-and-emerald stalker compass guiding a narrow glowing safe path through treacherous anomalies.
Row 2 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a brave pioneer planting a glowing beacon flare atop an uncharted rocky ridge inside purple fog.
Row 2 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an elite raid squad emerging triumphant from a glowing Chernobyl tunnel with golden flares burning.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a glowing golden holographic relief map of the entire Exclusion Zone with shimmering golden route lines.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an endless misty highway stretching toward a radiant golden horizon beneath winged golden boots.
Row 3 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a tactical compass crossed with a fortified camp shield over a glowing emerald field radio.
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a heroic armored stalker holding both a golden patrol lantern and a fortress shield in rain and embers.
```

---

## Sheet 13 - Camp Defense & Rhythm Start (Защита лагеря 1 -> 1 000 и Начало Ритма)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `def-first` | Первый бой у костра (1 защита) | `assets/achievements/def-first.webp` |
| Row 1, Center | `def-25` | Часовой (25 защит) | `assets/achievements/def-25.webp` |
| Row 1, Right | `def-100` | Защитник периметра (100 защит) | `assets/achievements/def-100.webp` |
| Row 2, Left | `def-200` | Несокрушимый щит (200 защит) | `assets/achievements/def-200.webp` |
| Row 2, Center | `def-300` | Бастион лагеря (300 защит) | `assets/achievements/def-300.webp` |
| Row 2, Right | `def-500` | Цитадель Зоны (500 защит) | `assets/achievements/def-500.webp` |
| Row 3, Left | `def-1000` | Вечный гарнизон (1 000 защит) | `assets/achievements/def-1000.webp` |
| Row 3, Center | `trail-3` | На связи (3 дня подряд) | `assets/achievements/trail-3.webp` |
| Row 3, Right | `trail-7` | Семь рассветов (7 дней подряд) | `assets/achievements/trail-7.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Weathered gunmetal steel shield badge (Common). Inside: a muzzle flash lighting up stacked sandbags around a glowing camp barrel fire at night.
Row 1 Center: Weathered gunmetal steel shield badge (Common). Inside: a vigilant sentry in a watchtower sweeping a bright searchlight beam across dark barbed wire.
Row 1 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: reinforced steel perimeter barricades and coiled razor wire glowing with a protective emerald energy line.
Row 2 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a massive heavy ballistic riot shield deflecting mutant claws and sparks in a burst of violet light.
Row 2 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a fortified concrete bunker bastion with armored turret embrasures glowing warm gold against dark night.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an impregnable steel-and-concrete Zone fortress citadel standing victorious under golden rays.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a timeless golden eternal flame burning atop an unbreakable fortress gate flanked by crossed rifles.
Row 3 Center: Weathered gunmetal steel shield badge (Common). Inside: a rugged handheld tactical walkie-talkie emitting three crisp glowing green signal arcs in the dark.
Row 3 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: a brilliant rising sun breaking over ruined Chernobyl silhouettes with seven radiant golden-teal sunbeams.
```

---

## Sheet 14 - Rhythm of the Zone (Ритм Зоны: серии и активные дни)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `trail-21` | Дальний ход (21 день подряд) | `assets/achievements/trail-21.webp` |
| Row 1, Center | `trail-45` | Железная дисциплина (45 дней подряд) | `assets/achievements/trail-45.webp` |
| Row 1, Right | `trail-60` | Непрерывный дозор (60 дней подряд) | `assets/achievements/trail-60.webp` |
| Row 2, Left | `trail-90` | Сезон без сна (90 дней подряд) | `assets/achievements/trail-90.webp` |
| Row 2, Center | `trail-180` | Полгода в ритме (180 дней подряд) | `assets/achievements/trail-180.webp` |
| Row 2, Right | `pulse-4` | Широкий шаг (4 из 7 показателей за день) | `assets/achievements/pulse-4.webp` |
| Row 3, Left | `pulse-7` | Полный спектр (все 7 показателей за день) | `assets/achievements/pulse-7.webp` |
| Row 3, Center | `active-30` | Месяц на ходу (30 активных дней) | `assets/achievements/active-30.webp` |
| Row 3, Right | `active-60` | Два месяца на ногах (60 активных дней) | `assets/achievements/active-60.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a glowing uninterrupted trail of bright footsteps winding steadily across dark hills toward a distant purple beacon.
Row 1 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a heavy forged iron metronome-pendulum swinging with crisp violet lightning sparks, symbolizing unyielding discipline.
Row 1 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an all-seeing glowing golden night-vision optic hovering above an unbroken golden radar sweep circle.
Row 2 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a golden steel thermos and glowing tactical watch ticking beneath both a golden sun and crescent moon together.
Row 2 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a blazing golden heartbeat pulse wave looping endlessly into an infinity emblem over the Zone skyline.
Row 2 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: a dynamic four-way emerald energy burst expanding outward from a central stalker PDA screen.
Row 3 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a luminous optical glass prism splitting a single beam of light into seven vibrant spectral anomaly rays.
Row 3 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a rugged field journal with worn pages and a glowing emerald checkmark seal over a marching boot silhouette.
Row 3 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: sturdy armored exo-boots striding forward through rain and glowing violet sparks along a muddy Zone road.
```

---

## Sheet 15 - Daily Bursts I (Рекорды дня: Репутация, Боссы, Тайники)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `active-120` | Сталкер на каждый день (120 акт. дн.) | `assets/achievements/active-120.webp` |
| Row 1, Center | `day-rep-2k` | Ударная смена (+2 000 реп./сут) | `assets/achievements/day-rep-2k.webp` |
| Row 1, Right | `day-rep-5k` | Легендарный рейд (+5 000 реп./сут) | `assets/achievements/day-rep-5k.webp` |
| Row 2, Left | `day-rep-10k` | Триумф суток (+10 000 реп./сут) | `assets/achievements/day-rep-10k.webp` |
| Row 2, Center | `day-boss-20` | День охоты (20 боссов/сут) | `assets/achievements/day-boss-20.webp` |
| Row 2, Right | `day-boss-35` | Зачистка сектора (35 боссов/сут) | `assets/achievements/day-boss-35.webp` |
| Row 3, Left | `day-boss-50` | Армагеддон мутантов (50 боссов/сут) | `assets/achievements/day-boss-50.webp` |
| Row 3, Center | `day-stash-60` | Лихорадка схронов (60 тайников/сут) | `assets/achievements/day-stash-60.webp` |
| Row 3, Right | `day-stash-90` | Золотая лихорадка (60 тайников + 25 боссов/сут) | `assets/achievements/day-stash-90.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a golden perpetual calendar dial fused with a glowing stalker campfire and radiant sun.
Row 1 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a sharp glowing emerald lightning bolt striking an officer star medal with flying electric sparks.
Row 1 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: twin crackling violet lightning bolts supercharging a gleaming reputation crest over a stormy Zone sky.
Row 2 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a colossal pillar of blazing golden solar lightning erupting behind a triumphant golden glory emblem.
Row 2 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: smoking hot rifle barrels surrounded by a cascade of falling brass shell casings and emerald hunter sparks.
Row 2 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a tactical sector radar screen flashing cleared amidst blazing violet tracer fire and shattered mutant claws.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a fiery apocalyptic mushroom-cloud of golden sparks erupting behind crossed glowing hunter blades and monster skulls.
Row 3 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a flurry of three cracked-open supply boxes spilling glowing teal vials and ammunition under a speed bolt.
Row 3 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an avalanche of open golden-lit stash crates overflowing with radiant artifacts and gleaming gold coins.
```

---

## Sheet 16 - Daily Bursts II & Special Challenges I (Вылазки/Защита/Таланты/Коллекции за сутки + Особые 1-3)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `day-exp-3` | Тройной рейд (3 вылазки/сут) | `assets/achievements/day-exp-3.webp` |
| Row 1, Center | `day-exp-4` | Марш без привала (3 вылазки + 3 защиты/сут) | `assets/achievements/day-exp-4.webp` |
| Row 1, Right | `day-def-3` | Три тревоги (3 защиты/сут) | `assets/achievements/day-def-3.webp` |
| Row 2, Left | `day-def-4` | Непробиваемая смена (4 защиты/сут) | `assets/achievements/day-def-4.webp` |
| Row 2, Center | `day-tal-5` | Вспышка озарения (+5 талантов/сут) | `assets/achievements/day-tal-5.webp` |
| Row 2, Right | `day-col-5` | Удачный улов (+5 коллекций/сут) | `assets/achievements/day-col-5.webp` |
| Row 3, Left | `spec-silent-hunter` | Тихий охотник (500 боссов без смен) | `assets/achievements/spec-silent-hunter.webp` |
| Row 3, Center | `spec-clean-record` | Чистое досье (100k реп. без смен) | `assets/achievements/spec-clean-record.webp` |
| Row 3, Right | `spec-balance-master` | Мастер равновесия (4× Топ-100) | `assets/achievements/spec-balance-master.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: three glowing emerald flare trails streaking swiftly across a dark Zone map from one camp to another.
Row 1 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a sprinting stalker silhouette leaving purple wind-streaks beside an overheating glowing compass.
Row 1 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: a flashing red-and-teal camp alarm siren beacon ringing above raised rifle barrels behind sandbags.
Row 2 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a glowing energy dome shielding a camp watchtower from relentless dark claw impacts on all sides.
Row 2 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a brilliant exploding violet plasma lightbulb-spark igniting five branching skill circuits at once.
Row 2 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a heavy magnetic artifact net pulling in five radiant multi-colored relics in a single sweep.
Row 3 Left: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a silent hooded sniper in a dark gas mask aiming a suppressed rifle from shadows beside a pristine steel dogtag.
Row 3 Center: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: an immaculate sealed tactical dossier folder embossed with a glowing crimson-gold wax seal of honor.
Row 3 Right: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: forged iron justice scales holding a mutant skull, stash crate, compass, and shield in flawless balance.
```

---

## Sheet 17 - Special Challenges II (Особые испытания 4-12)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `spec-order-keeper` | Хранитель порядка (30 дн. + 100 защит) | `assets/achievements/spec-order-keeper.webp` |
| Row 1, Center | `spec-shadow-magnate` | Магнат теней (25 ур. + 3k схронов + 60 колл.) | `assets/achievements/spec-shadow-magnate.webp` |
| Row 1, Right | `spec-universal` | Абсолютный универсал (5 условий сразу) | `assets/achievements/spec-universal.webp` |
| Row 2, Left | `spec-titan-slayer` | Убийца титанов (Излом + Упырь + Тварь) | `assets/achievements/spec-titan-slayer.webp` |
| Row 2, Center | `spec-peoples-hero` | Народный герой (Топ-25 выл.+защ. + отряд) | `assets/achievements/spec-peoples-hero.webp` |
| Row 2, Right | `spec-faction-legend` | Знамя клана (лидер + 25 ур. + 100k реп.) | `assets/achievements/spec-faction-legend.webp` |
| Row 3, Left | `spec-perimeter-shadow` | Тень периметра (20 ур. + 400 боссов + 800 схр. соло) | `assets/achievements/spec-perimeter-shadow.webp` |
| Row 3, Center | `spec-all-roads` | Ветеран всех дорог (180 дн. + 30 сер. + 1k боссов) | `assets/achievements/spec-all-roads.webp` |
| Row 3, Right | `spec-relentless` | Неутомимый (серия 30 дн. + 7 из 7 за день) | `assets/achievements/spec-relentless.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct game achievement medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: an armored bunker gate fortified by a glowing copper clan shield and crossed rifles standing guard.
Row 1 Center: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a shadowy trader silhouette behind stacked secret stash cases and gleaming rare artifacts in warm candlelight.
Row 1 Right: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a glowing five-pointed tactical star uniting a compass, fortress shield, brain gear, artifact crystal, and ammo box.
Row 2 Left: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: twin battle-scarred machetes driven into fractured anomaly stone surrounded by three eerie fallen monster silhouettes.
Row 2 Center: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a heroic stalker lifting a glowing camp lantern high while comrades rally behind his fortified banner.
Row 2 Right: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a grand gold-trimmed faction war standard planted atop a smoking ruin beneath a crimson-gold commander star.
Row 3 Left: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a phantom lone stalker melting into dark forest mist beside a hidden stash crate and fallen mutant fangs.
Row 3 Center: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a battered veteran compass resting over crossed hunting blades and a long winding muddy highway into Chernobyl.
Row 3 Right: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a blazing molten heart-rate oscilloscope waveform surging through seven glowing anomaly sparks without stopping.
```

---

## Sheet 18 - Special Challenges III (Особые испытания 13-19, 7 значков)

> На этом листе **7 значков** (Row 3 Center и Row 3 Right остаются чистым чёрным фоном `#000000` - скрипт нарезки это знает и сам пропустит пустые ячейки).

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `spec-storm-day` | Штормовой день (2k реп + 15 босс + 30 схр за сутки) | `assets/achievements/spec-storm-day.webp` |
| Row 1, Center | `spec-tri-elements` | Три стихии (10 боссов + 2 выл + 2 защ за сутки) | `assets/achievements/spec-tri-elements.webp` |
| Row 1, Right | `spec-archivist` | Сталкер-архивариус (30 ур + 80 тал + 80 колл) | `assets/achievements/spec-archivist.webp` |
| Row 2, Left | `spec-double-crown` | Двойная корона (#1 в 2+ рейтингах) | `assets/achievements/spec-double-crown.webp` |
| Row 2, Center | `spec-seven-crowns` | Семь корон (Топ-25 во всех 7 рейтингах) | `assets/achievements/spec-seven-crowns.webp` |
| Row 2, Right | `spec-gold-vein` | Золотая жила (10k тайников + 250k репутации) | `assets/achievements/spec-gold-vein.webp` |
| Row 3, Left | `spec-zone-myth` | Абсолют Зоны (40 ур + 500k реп + 5k боссов) | `assets/achievements/spec-zone-myth.webp` |
| Row 3, Center | *(пусто)* | - | - |
| Row 3, Right | *(пусто)* | - | - |

```text
A crisp 3x3 grid sprite sheet of 7 distinct game achievement medallions (leaving Row 3 Center and Row 3 Right completely blank solid #000000 black) in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside equal grid cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a violent crimson-amber Emission lightning storm tearing the sky above a cracked stash box and fallen mutant claw.
Row 1 Center: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: an elemental glowing triangle uniting fire (gunfire), wind (compass trail), and iron (fortress shield).
Row 1 Right: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: an ancient illuminated stalker codex surrounded by floating anomaly artifacts and glowing technical schematics.
Row 2 Left: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: two forged golden champion crowns interlocked over a glowing crimson-amber tactical chalice.
Row 2 Center: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: seven miniature gleaming golden crowns arranged in a majestic radiant arc around a glowing tactical PDA.
Row 2 Right: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: a fractured dark cliffside veined with blazing molten gold ore leading into an overflowing treasure cache.
Row 3 Left: Heavy dark-titanium and weathered copper octagonal Black-Ops seal with dosimeter bezel ticks (Special). Inside: an awe-inspiring mythic armored stalker silhouetted against a blazing solar eclipse over the Chernobyl Sarcophagus.
Row 3 Center: completely empty solid #000000 black background.
Row 3 Right: completely empty solid #000000 black background.
```

---

## Sheet 19 (Опционально) - Bosses I: Крыса (I-IV), Альфа-пёс (I-IV), Боров (I)

> Листы 19-21 нужны только если вы хотите заменить официальные портреты боссов из игры на единую серию рисованных медальонов.

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `rat-50` | Крысолов (50 Крыс) | `assets/achievements/rat-50.webp` |
| Row 1, Center | `rat-500` | Гроза подземелий (500 Крыс) | `assets/achievements/rat-500.webp` |
| Row 1, Right | `rat-1000` | Бич подземелий (1 000 Крыс) | `assets/achievements/rat-1000.webp` |
| Row 2, Left | `rat-2500` | Король коллекторов (2 500 Крыс) | `assets/achievements/rat-2500.webp` |
| Row 2, Center | `alpha-25` | Волкодав (25 Альфа-псов) | `assets/achievements/alpha-25.webp` |
| Row 2, Right | `alpha-250` | Вожак стаи (250 Альфа-псов) | `assets/achievements/alpha-250.webp` |
| Row 3, Left | `alpha-750` | Альфа-охотник (750 Альфа-псов) | `assets/achievements/alpha-750.webp` |
| Row 3, Center | `alpha-1500` | Гроза стаи (1 500 Альфа-псов) | `assets/achievements/alpha-1500.webp` |
| Row 3, Right | `boar-15` | Загонщик (15 Боровов) | `assets/achievements/boar-15.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct mutant-hunting trophy medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Weathered gunmetal steel shield badge (Common). Inside: a snarling mutated giant sewer rat emerging from a rusty drainage pipe lit by a dim flashlight.
Row 1 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a fierce mutated tunnel rat skull pierced by a hunter's bayonet over dark subway rails with emerald glow.
Row 1 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a monstrous scarred subterranean rat alpha backlit by crackling purple electrical arcs in a flooded tunnel.
Row 2 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a crowned gilded giant mutant rat skull resting atop crossed shotguns in blazing golden sewer mist.
Row 2 Center: Weathered gunmetal steel shield badge (Common). Inside: a ferocious scarred Chernobyl mutant alpha-hound baring fangs against tall dry steppe grass.
Row 2 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a terrifying hulking alpha-dog head howling under a violet moon with glowing hunter crosshairs.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a fierce golden-lit trophy mount of an alpha-hound skull flanked by glowing amber fangs and laurel leaves.
Row 3 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a legendary blazing golden predator hound silhouetted against storm lightning, conquered by crossed blades.
Row 3 Right: Weathered gunmetal steel shield badge (Common). Inside: a heavy mutated Chernobyl wild boar charging through scrap metal and rusted car wrecks.
```

---

## Sheet 20 (Опционально) - Bosses II: Боров (II-IV), Болотная тварь (I-IV), Упырь (I-II)

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `boar-150` | Король свалки (150 Боровов) | `assets/achievements/boar-150.webp` |
| Row 1, Center | `boar-400` | Потрошитель свалки (400 Боровов) | `assets/achievements/boar-400.webp` |
| Row 1, Right | `boar-1000` | Хозяин Свалки (1 000 Боровов) | `assets/achievements/boar-1000.webp` |
| Row 2, Left | `swamp-10` | Болотный следопыт (10 Тварей) | `assets/achievements/swamp-10.webp` |
| Row 2, Center | `swamp-75` | Хозяин топей (75 Тварей) | `assets/achievements/swamp-75.webp` |
| Row 2, Right | `swamp-150` | Властитель болот (150 Тварей) | `assets/achievements/swamp-150.webp` |
| Row 3, Left | `swamp-500` | Владыка трясины (500 Тварей) | `assets/achievements/swamp-500.webp` |
| Row 3, Center | `ghoul-5` | Ночной дозор (5 Упырей) | `assets/achievements/ghoul-5.webp` |
| Row 3, Right | `ghoul-20` | Охотник на нежить (20 Упырей) | `assets/achievements/ghoul-20.webp` |

```text
A crisp 3x3 grid sprite sheet of 9 distinct mutant-hunting trophy medallions in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside 9 equal cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a colossal armored mutant boar head with massive cracked tusks amid purple sparks on a scrapyard heap.
Row 1 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: gleaming broken giant boar tusks framing a battle-scarred golden hunting blade over burning scrapyard ruins.
Row 1 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an imperial gilded mutant boar trophy skull crowned with golden thorns above glowing embers.
Row 2 Left: Beveled teal-emerald enameled tactical crest (Rare). Inside: a grotesque glowing-eyed mutated swamp creature rising through thick emerald marsh reeds and fog.
Row 2 Center: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: an eerie marsh leviathan silhouette caught in a hunter's violet flare over bubbling swamp water.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a dramatic golden-lit trophy head of a horned bog-beast draped in glowing marsh mist and reeds.
Row 3 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a mythic gilded swamp-monster crown forged from twisted bone and golden fire rising above dark waters.
Row 3 Center: Beveled teal-emerald enameled tactical crest (Rare). Inside: a pale nocturnal mutant ghoul lurking inside a ruined attic window lit by an eerie teal spotlight.
Row 3 Right: Forged amethyst-obsidian hexagonal medallion with violet glow (Epic). Inside: a snarling fanged ghoul silhouette severed by a bright silver-violet slash under a dark moon.
```

---

## Sheet 21 (Опционально) - Bosses III: Упырь (III-IV) и Излом (I-IV, 6 значков)

> На этом листе **6 значков** (Row 3 полностью пустой чёрный `#000000`).

| Позиция | ID | Достижение | Файл |
| --- | --- | --- | --- |
| Row 1, Left | `ghoul-50` | Рассветный страж (50 Упырей) | `assets/achievements/ghoul-50.webp` |
| Row 1, Center | `ghoul-150` | Истребитель нежити (150 Упырей) | `assets/achievements/ghoul-150.webp` |
| Row 1, Right | `izlom-1` | Разлом (1 Излом) | `assets/achievements/izlom-1.webp` |
| Row 2, Left | `izlom-10` | Покоритель Излома (10 Изломов) | `assets/achievements/izlom-10.webp` |
| Row 2, Center | `izlom-15` | Сокрушитель аномалии (15 Изломов) | `assets/achievements/izlom-15.webp` |
| Row 2, Right | `izlom-50` | Повелитель разломов (50 Изломов) | `assets/achievements/izlom-50.webp` |
| Row 3, Left/Center/Right | *(пусто)* | - | - |

```text
A crisp 3x3 grid sprite sheet of 6 distinct mutant-hunting trophy medallions in Row 1 and Row 2 (leaving all 3 cells of Row 3 completely blank solid #000000 black) in gritty post-apocalyptic S.T.A.L.K.E.R. Chernobyl Exclusion Zone oil-painted game UI art style, centered evenly inside equal grid cells with generous margin between badges, on a solid pure #000000 pitch-black background, dramatic rim lighting, metallic relief, strictly NO text, NO letters, NO numbers, NO watermarks, NO grid lines.

Row 1 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: blinding golden dawn rays piercing a dark crypt and turning a nocturnal ghoul shadow into ash.
Row 1 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a gleaming golden hunter's cross-blade planted through a shattered fanged ghoul skull in golden embers.
Row 1 Right: Beveled teal-emerald enameled tactical crest (Rare). Inside: a tall unsettling lanky mutant Fracture (Izlom) with one elongated distorted arm silhouetted in eerie emerald bridge fog.
Row 2 Left: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: the menacing distorted Fracture (Izlom) silhouette trapped inside a golden anomalous binding ring.
Row 2 Center: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: a shattering gravitational space-rift exploding into golden shards around a victorious stalker scope.
Row 2 Right: Imperial forged gold-and-brass shield crest with sculpted golden laurels (Legendary). Inside: an imperial crowned golden dimensional vortex tamed inside a heavy forged Zone seal.
Row 3 Left: completely empty solid #000000 black background.
Row 3 Center: completely empty solid #000000 black background.
Row 3 Right: completely empty solid #000000 black background.
```
