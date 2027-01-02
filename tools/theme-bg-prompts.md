# Фоны для новых тем оформления: промпты для генерации

Пять новых тем группировок: Варта, Mercs, Военные Сталкеры, Авторитеты, ИИГ. Промпты - на английском,
для генераторов вроде Midjourney, Flux, Imagen / Nano Banana, GPT-Image.

> Фоны и лист патчей уже сгенерированы и лежат в `tools/bg/` (`bg-<ключ>.png`, `patches.png`), нарезанные
> эмблемы - в `tools/bg/sliced/` и `assets/emblem-<ключ>.webp`. Промпты ниже пригодятся, если понадобится
> перегенерировать фон или патчи в том же стиле.

## Как пользоваться

1. Сгенерируйте картинку в формате **16:9** (минимум 1920×1072, лучше больше).
2. Сохраните файл в папку `tools/bg/` с именем по ключу темы:
   `bg-varta.png`, `bg-mercs.png`, `bg-mstalkers.png`, `bg-authority.png`, `bg-iig.png`.
3. Из широкой картинки скриптом нарежутся все размеры сайта: 1920×1072, 1280×714,
   вертикальная 800×948 (центральная часть кадра) и превью. Поэтому в каждом промпте
   центр оставлен тёмным и пустым: туда ложится текст интерфейса, а из центра же
   берётся вертикальный кадр для телефона.
4. Цветовая схема темы (акцент, второй акцент, фон) снимается с готовой картинки.

## Общие правила для всех промптов

- Стиль: фотореалистичный кинематографичный концепт-арт в духе S.T.A.L.K.E.R., 16:9.
- Композиция: главные объекты в левой и правой трети, центр - пустая тёмная дорога/коридор в тумане.
- Без интерфейса, подписей, водяных знаков и лишнего текста: только эмблемы на знамёнах.
- Если генератор искажает кириллицу на знамёнах - букву можно заменить на чистый знак
  (рамка, орёл, венок, корона), шеврон на сайте всё равно несёт эмблему.

---

## Промпт для патчей (шевронов) - все пять на одном листе

Патчи генерируются одной картинкой (лист 4:3, сетка 3×2: три патча в верхнем ряду,
два в нижнем, правая нижняя ячейка пустая) в том же плоском векторном стиле, что и
остальные 12 патчей сайта: щит с цветной рамкой и полосой сверху, тёмное поле,
пунктирная строчка внутри, плоская эмблема в центре, без градиентов, теней и объёма.

1. Сгенерируйте лист в формате **4:3** (например, 2048×1536).
2. Сохраните его как `tools/bg/patches.png` (подойдёт `.png`, `.webp` или `.jpg`).
3. Запустите из корня репозитория нарезку:
   ```bash
   node tools/slice-patch-sheets.mjs
   ```
   Скрипт сам найдёт пять патчей на листе (связные области на однотонном фоне),
   вырежет фон, впишет каждый в `160×180` с прозрачностью и положит
   `emblem-varta.webp`, `emblem-mercs.webp`, `emblem-mstalkers.webp`,
   `emblem-authority.webp`, `emblem-iig.webp` и `preview.png` в `tools/bg/sliced/`.
   После проверки `preview.png` файлы переносятся в `assets/`.

Если генератор не тянет пять патчей на одной картинке - сгенерируйте каждый отдельно
(1:1 или 8:9) по тому же описанию стиля и одному из блоков-описаний ниже, сохраните
как `tools/bg/patches-varta.png` и т. д., а нарезку можно будет сделать по одному
патчу на листе (скрипт берёт самый крупный объект).

```text
Flat vector icon sheet of five heraldic shield badges for a S.T.A.L.K.E.R.-themed website, 4:3 landscape, 2048x1536, pure flat white background (#ffffff), no shadows, no gradients, no paper texture, no captions, no numbers, no labels outside the badges. Five identical-size shield badges arranged in a 3-column by 2-row grid with generous even spacing: three badges in the top row, two badges in the bottom row aligned under the first two columns, the bottom-right cell completely empty white. Each badge is a clean small UI icon in one matching flat vector style: a classic pointed heraldic shield with slightly rounded top corners, straight vertical sides and lower sides curving inward to a point at bottom center; a thick solid-color outline border around the shield; a very dark near-black tinted field inside; a solid horizontal band of the border color across the top of the shield; a thin dashed stitch line in a light tint of the border color following the shield contour just inside the border; one centered flat emblem in two or three solid colors with crisp dark outlines. Flat solid fills only: no 3D, no bevels, no glow, no fabric texture, no grunge, no drop shadows, no perspective, no tilt, front view.

Top row, left badge (orange): vivid orange border and top band (#ff8a1f), warm near-black field, light-orange dashed stitch line; centered emblem: a thick rounded-square orange outline frame containing a bold geometric orange letter "В" (Cyrillic Ve, same shape as a Latin B), the canonical Ward patch from S.T.A.L.K.E.R. 2.

Top row, center badge (gold and blue): antique gold border and top band (#e0a83a), near-black navy field, pale gold dashed stitch line; centered emblem: a cobalt blue eagle head in profile facing left with a hooked beak, a fierce slanted eye and layered pointed neck feathers; below the eagle a small gold ribbon banner with bold dark uppercase Cyrillic lettering "АКАДЕМИЯ".

Top row, right badge (steel blue and brass): steel blue border and top band (#6a9ee0), very dark navy-charcoal field, pale steel-blue dashed stitch line; centered emblem: a brass-gold laurel wreath of two leafy branches curving up both sides, two crossed swords behind a small blue shield with a brass-gold border, and on the blue shield a bold brass-gold monogram "ВС" (Cyrillic letters).

Bottom row, left badge (burgundy and gold): deep wine-crimson border and top band (#c63c5a), near-black burgundy field, pale rose dashed stitch line; centered emblem: a gold three-pointed crown with small balls on its tips above a bold gold letter "А" (Cyrillic A, same shape as Latin A) enclosed in a thick gold ring, with two tiny gold stars at the sides of the ring.

Bottom row, center badge (violet and silver): electric violet border and top band (#8f6cf0), very dark violet-charcoal field, pale lavender dashed stitch line; centered emblem: a bold silver-white monogram "ИИГ" (Cyrillic letters) inside a thick violet ring, with a small silver diamond shape above the ring.

All five badges share exactly the same shield shape, border thickness, top band height, dashed stitch spacing and flat vector style, so they look like one matching icon set. Clean edges, high contrast, crisp geometry.
```

---

## 1. Варта - ключ `varta`

- Каноничный референс: патч S.T.A.L.K.E.R. 2 - чёрный скруглённый прямоугольник с оранжевой рамкой и оранжевой буквой «В».
- Палитра: графит и чёрный, сигнальный оранжевый `#ff8a1f`, холодный бетон и белый свет прожекторов.
- Шеврон: чёрный щит, оранжевая рамка и крупная оранжевая «В» в скруглённой рамке.

```text
Photorealistic cinematic game concept art in the style of S.T.A.L.K.E.R., 16:9 landscape, 1920x1072. A fortified government paramilitary base at an industrial chemical plant at blue hour, viewed straight down a wide wet concrete service road. Left and right thirds: heavy concrete perimeter walls topped with coiled razor wire, tall steel watchtowers with cold white searchlights cutting through fog, a row of modern dark-grey armored personnel carriers with white and orange markings parked along the road, disciplined soldiers in black tactical gear and helmets with orange armbands standing guard at sandbag checkpoints. Black cloth banners hanging from poles and walls, each printed with a bold bright-orange emblem: a rounded orange square frame with a thick stylized orange letter "В" (Cyrillic Ve, same shape as a Latin B). Industrial chemical plant in the background: pipelines, storage tanks, distillation columns, steam and chimneys fading into low clouds. Color palette: charcoal black, concrete grey, cold steel, vivid safety orange accents (#ff8a1f) from banners, lamps and armbands, white floodlight beams. Wet asphalt with orange puddle reflections, light fog, cinematic volumetric lighting, high detail, gritty realistic textures. Center of the frame: empty dark road disappearing into fog, uncluttered, slightly underexposed, no characters in the middle, so interface text can be overlaid. No UI, no watermarks, no captions.
```

## 2. Mercs - ключ `mercs`

- Академия новичков для группировки «Наёмники».
- Каноничный референс: патч наёмников - чёрный квадрат с золотой рамкой и синей головой орла в профиль влево.
- Палитра: чёрный и тёмный графит, античное золото `#e0a83a`, кобальт `#4f8fe6`.
- Шеврон: чёрный щит с золотой рамкой, синяя голова орла в профиль (как в каноне) и золотая лента «АКАДЕМИЯ» - отметка о том, что это академия Наёмников. В списке тем у Mercs будет подпись «академия Наёмников».

```text
Photorealistic cinematic game concept art in the style of S.T.A.L.K.E.R., 16:9 landscape, 1920x1072. A private military contractor training academy in the Exclusion Zone at dusk, seen from the end of a muddy wet road. Left third: an outdoor firing range with wooden and steel targets, a weathered concrete barracks with warm yellow windows, stacks of olive ammo crates and sandbags, a black banner with a gold border hanging from a pole, bearing a blue eagle head in profile facing left. Right third: a formation of young recruits in dark tactical gear and black helmets with gold armbands standing at attention under a floodlight, a stern instructor in a beret facing them, an old military truck, coiled wire fence. Background: pine forest and concrete watchtower in fog, low grey-violet clouds, cold dusk sky. Color palette: charcoal black, dark olive, antique gold accents (#e0a83a) from banners, lamps and armbands, cobalt blue accent (#4f8fe6) from the eagle emblem and blue paint stripes on gear, warm tungsten lamp pools on wet asphalt. Light fog, cinematic volumetric lighting, gritty realistic textures. Center of the frame: empty dark wet road fading into fog, uncluttered, slightly underexposed, no characters in the middle, so interface text can be overlaid. No UI, no watermarks, no captions.
```

## 3. Военные Сталкеры - ключ `mstalkers`

- Каноничный референс: патч военных из «Тени Чернобыля» - чёрное поле, золотой лавровый венок, скрещённые клинки и синий щит в центре.
- Палитра: тёмный оливковый и графит, латунь `#d6ac52`, стальной синий `#6a9ee0`.
- Шеврон: щит с латунным лавровым венком, скрещёнными клинками и синим щитом с золотым вензелем «ВС» (национальную символику с каноничного патча заменили на нейтральный вензель).

```text
Photorealistic cinematic game concept art in the style of S.T.A.L.K.E.R., 16:9 landscape, 1920x1072. A fortified outpost of elite military stalkers built around an abandoned Soviet military depot at cold dawn, viewed along a wet cracked asphalt road. Left third: a concrete command bunker with sandbags and camouflage netting, a tall radio antenna mast and rotating radar dish silhouetted against the sky, an olive-green armored off-road vehicle parked with headlights on, crates of weapons. Right third: soldiers in heavy olive-drab exoskeleton armor and steel-blue shoulder patches standing guard at a barricade of concrete blocks and barbed wire, a guard tower with a searchlight, tattered black banners with a brass-gold emblem: a laurel wreath around crossed swords and a blue shield. Background: misty pine forest, distant power lines and cooling towers in haze, heavy grey clouds with a thin cold band of pale gold at the horizon. Color palette: dark olive and graphite, weathered brass-gold accents (#d6ac52), steel-blue highlights (#6a9ee0), cold fog and pale gold dawn light, wet ground reflections. Light fog, cinematic volumetric lighting, gritty realistic textures. Center of the frame: empty dark wet road disappearing into mist, uncluttered, slightly underexposed, no characters in the middle, so interface text can be overlaid. No UI, no watermarks, no captions.
```

## 4. Авторитеты - ключ `authority`

- Каноничного патча нет - эмблема придумана с нуля в бандитско-воровской стилистике.
- Палитра: почти чёрный, бордовый и винный `#c63c5a`, античное золото `#e0b04a`.
- Шеврон: бордовый щит, золотое кольцо с вензелем «А», над кольцом золотая корона.

```text
Photorealistic cinematic game concept art in the style of S.T.A.L.K.E.R., 16:9 landscape, 1920x1072. A fortified criminal "authorities" clubhouse in a converted truck depot in the Zone at night, seen from across a wet asphalt yard. Left third: two glossy black luxury SUVs with chrome grilles parked under a canopy, guards in black leather jackets and dark tracksuits with thick gold chains and pistols standing by the entrance, a glowing red lantern. Right third: an open garage turned into a lavish den: a poker table under a hanging lamp, wooden crates with bottles and stacks of cash, a safe, velvet armchairs, a huge dark burgundy banner with gold fringe and a gold emblem: a crown above a bold gold letter "А" (Cyrillic A, same shape as Latin A) inside a gold ring. Background: rusted warehouses, concrete fence, distant industrial chimneys in fog, dark burgundy night sky with a deep crimson glow on the horizon. Color palette: near-black, deep burgundy and wine red (#c63c5a), rich antique gold accents (#e0b04a), warm tungsten and crimson light pools reflecting in puddles, cigarette smoke haze. Light fog, cinematic volumetric lighting, gritty realistic textures. Center of the frame: empty dark wet yard fading into haze, uncluttered, slightly underexposed, no characters in the middle, so interface text can be overlaid. No UI, no watermarks, no captions.
```

## 5. ИИГ - ключ `iig`

- Каноничного патча нет - образ придуман как закрытая техническая группа: штаб-бункер, мониторы, связь.
- Палитра: графит и почти чёрный, электрический фиолетовый `#8f6cf0`, серебристо-белый `#dfe6f2`.
- Шеврон: тёмно-фиолетовый щит, светящееся кольцо и белый вензель «ИИГ».

```text
Photorealistic cinematic game concept art in the style of S.T.A.L.K.E.R., 16:9 landscape, 1920x1072. A secretive high-tech command post of a clandestine research-and-operations group hidden inside a concrete bunker in the Zone at night, viewed down a wide empty concrete corridor opening toward a courtyard. Left third: racks of glowing monitors, radio equipment and radar screens casting violet-indigo light, maps pinned to the wall, a generator with cables snaking across the floor, technicians in dark grey coveralls with violet armbands working at consoles. Right third: armed operatives in matte-black tactical gear with night-vision goggles standing by a steel blast door, crates of electronic equipment, antennas and a satellite dish on the roof, black banners with a white-violet emblem: the bold monogram "ИИГ" (Cyrillic letters) inside a glowing violet ring. Background: ruined industrial buildings and power lines in mist, overcast night sky with a faint violet-blue glow. Color palette: deep graphite and near-black, electric violet-indigo accents (#8f6cf0), cold silver-white highlights (#dfe6f2), soft violet screen glow reflecting on wet concrete, fog. Cinematic volumetric lighting, gritty realistic textures. Center of the frame: empty dark concrete floor and corridor fading into fog, uncluttered, slightly underexposed, no characters in the middle, so interface text can be overlaid. No UI, no watermarks, no captions.
```

---

## Дорога темы - `assets/road/<ключ>.webp` и `<ключ>-m.webp`

Фон «Информации». Это правка готовой картины, а не рисунок с нуля: дорога и горизонт обязаны остаться на месте,
по ним стоят отметки уровней, сталкер и светится пройденный путь.

1. Картинка 1 - любая готовая дорога (`assets/road/merc.webp`, для телефона `merc-m.webp`, увеличенная до 1024×1536).
   Картинка 2 - фон темы `assets/bg-<ключ>.webp`.
2. Вместо `{scene}` впишите мир темы: небо, свет, что стоит слева на горизонте и у правого края.
3. Сохраните лежачую 1536×1024 (webp, качество 80) и стоячую 820×1230 (качество 78).
4. Проверьте на `/info` с отметками 70 и 150, на компьютере и телефоне: свет пройденного пути должен лежать точно по краю
   асфальта. Модель иногда сдвигает дорогу на 10-25 px: такую картину не правьте, а закажите заново.

```text
Repaint image 1 as the same place seen in the world of image 2. Image 1 fixes the composition: keep the winding asphalt road in EXACTLY the same position, shape, width and perspective, keep the horizon line at exactly the same height, and keep the small distant power station silhouette at the same spot on the horizon. Do not move, widen, straighten or re-route the road. Same framing, no crop, no zoom.
Take from image 2 only its world: sky, light, colour palette, weather, vegetation and mood. {scene}
Everything added stands on the horizon or at the far left and far right edges of the frame; the field beside the road stays open and rather dark but textured with grass, puddles and small details, no flat empty areas; the road surface stays clear and wet, catching the light of the sky. Painterly photorealistic cinematic concept art in the spirit of S.T.A.L.K.E.R., rich detail, no people, no vehicles, no text, no logos, no flags, no banners, no watermark, no frame.
```

---

## Площадка темы - `assets/top100/<ключ>.webp` и `<ключ>-m.webp`

Фон «Топ-100». На площадке стоят три тёмные фигуры, поэтому за ними должно быть светло, а сама площадка пустая и ровная.

1. Картинка 1 - серая схема света: тёмное небо, светлая полоса над горизонтом, тёмный передний план. Картинка 2 - дорога темы
   `assets/road/<ключ>.webp`.
2. `{scene}` - мир темы, `{ground}` - площадка: заводской двор, вертолётная площадка, дощатый настил во всю ширину.
3. Горизонт на лежачей картине (1536×1024, качество 82) на 0,69 высоты, на стоячей (820×1230, качество 79) на 0,73.
4. Проверьте `/top100` на компьютере и телефоне: фигуры темнее фона хотя бы в два раза, ноги стоят на площадке.

```text
Atmospheric background plate for a game website: painterly photorealistic cinematic concept art in the spirit of S.T.A.L.K.E.R., the Chernobyl Exclusion Zone. Dark figures will be composited later, standing in the foreground across the centre and the right two thirds, so the plate itself has NO people.
Image 1 is only the light layout (grey gradient), follow it exactly: a straight horizon line at 69% of the height from the top. Right above the horizon, up to about 45% of the height, across the centre and the right two thirds, a broad luminous bank of low light and fog: clearly the brightest area of the picture, soft, uncluttered, tinted with the theme colour rather than pure white, so that dark silhouettes read perfectly against it. Above it the sky darkens smoothly and stays calm and rather dark in the upper part; the left third is darker too.
Image 2 gives the world: palette, light, weather, landmarks (ignore its winding road, there is no road here). {scene}
Foreground below the horizon: {ground}. The ground is flat and empty, seen from a low eye level at knee height, fully visible and detailed, with long soft reflections of the glow on it, a little darker towards the bottom edge.
Large landmarks stand as soft silhouettes at the far left and far right edges, melting into the fog; nothing tall in front of the glow. Rich believable detail, depth, layers of mist, subtle film grain. No people, no animals, no vehicles, no text, no letters, no logos, no flags, no watermark, no frame.
```

---

## Знамёна и виды Зоны - `assets/factions/`

Знамёна `flag-<1-3>.webp` стоят на «Группировках» и в штабе. Картинку заказывайте с прозрачным фоном и ярко-зелёным сукном: по зелёному
отделяется маска `flag-<n>-cloth.webp`, потом сукно обесцвечивается, и цвет группировки ложится на него в CSS. Древко - по центру кадра, высота 900.

```text
Single game asset on a fully transparent background: a tall military field standard (gonfalon), photographed straight from the front at eye level, painterly photorealistic, in the spirit of S.T.A.L.K.E.R. A dark weathered steel pole stands vertically in the centre, spear tip at the very top of the image, bare foot in a small heap of stones at the very bottom. A short horizontal steel crossbar; from it hangs one large heavy canvas banner from 9% to 80% of the height. The cloth is ONE plain solid vivid chroma-key GREEN (#22c03a), no emblem, no text, no border; only real cloth shading: {folds}. Pole, crossbar and stones are neutral dark grey without any green. Nothing else: no ground, no shadow, no background.
```

Виды Зоны `zone-<1-5>.webp` (840×440) достаются группировкам без своей темы. Они чёрно-белые: в цвет группировки их красит CSS.

```text
Wide cinematic establishing shot, painterly photorealistic concept art in the spirit of S.T.A.L.K.E.R., Chernobyl Exclusion Zone at dusk, strictly MONOCHROME neutral grey, full tonal range with a luminous misty sky and dark foreground. {scene} Layers of fog, rich detail, composition readable when small, main subject in the right half, calmer left half. No people, no text, no logos, no flags, no watermark, no frame.
```

## Сталкеры «Личного дела» - `assets/stalkers/`

Фигура стоит на площадке темы в карточке игрока. `<ключ>.webp` - броня группировки (10-24 уровень), `<ключ>-x.webp` - она же в экзоскелете
(с 25 уровня), `rookie.webp` - новичок до 10 уровня, `zone.webp` и `zone-x.webp` - одиночки и группировки без своей темы. Фон прозрачный, кадр
640×960, ступни на нижнем крае и по центру; новичок занимает 93% высоты, броня 96,5%, экзоскелет 100%.

```text
Full-body character concept art of one lone S.T.A.L.K.E.R.-style survivor standing still, for a game website hero. Photorealistic, gritty, cinematic, painterly detail, believable worn cloth, rubber and metal. Costume: {костюм в цветах группировки, противогаз или шлем закрывает лицо, оружие}. Camera: eye level at waist height, straight-on three-quarter front view, body turned slightly toward the left of the frame, head looking calmly past the viewer. Calm confident standing pose, both boots flat on the ground, feet on the same level. Entire figure visible from the top of the head to the soles of the boots, centered, filling 94% of the image height, nothing cropped, no part of the weapon cropped. Lighting: overcast dusk, soft dim light from the front so the costume colours are readable but moody and low-key, a thin warm pale rim light from behind on both shoulders and the head. Muted natural colours, deep shadows, no glow around the figure. Fully transparent background, clean crisp cut-out edges, no ground, no cast shadow, no smoke, no scenery, no text, no letters, no logos, no flags, no emblem, no blood.
```

Экзоскелет рисуется по готовой броне как по образцу, чтобы это был тот же человек:

```text
Redraw exactly the same character from the reference image as a hardened veteran: same faction colours, same mask and headgear style, same body direction, same lighting and same photorealistic painterly style, but now wearing a massive full-body powered exoskeleton armor in exactly the same colours and with the same coloured accents as the reference suit: thick chest and shoulder plates, mechanical frame along arms and legs, reinforced boots. Believable Soviet-industrial S.T.A.L.K.E.R. exoskeleton engineering: steel struts, hydraulic pistons, bolted plates, worn paint, scratches. Noticeably broader and more massive silhouette than the reference, calm standing pose, weapon held low, muzzle down, entire weapon inside the frame. Entire figure visible, nothing cropped. Fully transparent background, no ground, no cast shadow, no text, no logos, no glow.
```
