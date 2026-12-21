# Группа ВК «Радио Зоны» - план оформления и связки с сайтом

Сообщество создано: **https://vk.ru/radio_zony**

Цель: сообщество посвящено только «Новостям Зоны» - дублировать выпуски Маяка в ВК, чтобы игроки читали их, обсуждали в комментариях и получали уведомления ВК о новых постах. Других разделов сайта (Топ-100, калькулятор и т.п.) в меню сообщества нет: две кнопки меню - «Все выпуски» (новости Зоны на сайте) и «Начать играть» (реферальная ссылка владельца на игру). На сайте в блоке «Новости Зоны» уже стоит ссылка на группу (полоса `.zn-vk` под строкой эфира), в постах ВК - ссылка на выпуск на сайте (`/n/<id>`), из которой ВК сам делает карточку-превью.

Публикация: **вручную, без токенов ВК и автопостинга**. Текст поста по ссылке на новость собирает локальный скрипт `tools/vk-post.mjs` (или `vk-post.bat` двойным кликом): вводишь ссылку на новость с сайта - получаешь готовый текст (заголовок, текст Маяка, заметка, пункты, промокод со ссылкой, ссылка на выпуск, хэштеги) и он сразу копируется в буфер обмена. Ники игроков - без ссылок, как в тексте. В ВК скрипт ничего не публикует: владелец сам вставляет текст и прикрепляет картинки.

Картинки (обложку, мобильную обложку, аватар, плитки меню) генерирует владелец в другой нейросети по промтам ниже - здесь они только описаны. После получения файлов я обрежу их под размеры (как баннеры новостей) и подготовлю к загрузке в ВК.

## 1. Что настроить в ВК (делает владелец)

- Тип: сообщество (публичная страница не даёт нужных кнопок и уведомлений подписчикам). Уже создано: https://vk.ru/radio_zony
- Название: «Радио Зоны | Новости Зоны» (вариант: «Радио Зоны - новости игры "Сердце Зоны"»).
- Тематика: игры.
- Статус: «В эфире - новости Зоны. Ведущий Маяк».
- Описание сообщества (готовый текст):

  > В эфире «Радио Зоны»! Ведущий Маяк рассказывает, что происходит в игре «Сердце Зоны»: обновления, захваты точек, рейды, розыгрыши, слухи и достижения сталкеров.
  > Здесь можно обсудить выпуск в комментариях. Полные новости с картинками, баннерами и ссылками - на сайте heart-of-the-zone.ru.
  > Подписывайтесь, чтобы не пропустить новый эфир.

- Кнопка действия: тип «Перейти на сайт», текст «Читать на сайте», ссылка `https://heart-of-the-zone.ru/` (у стандартной кнопки ВК своей картинки нет - только текст). Внешнюю ссылку на сайт в ВК можно ставить только здесь (в кнопке действия) - в плитках меню внешние ссылки запрещены, только на ВК.
- Меню сообщества: **две плитки** с картинками 376×256 (в меню ВК картинка выводится ~88×56 px, подпись - под ней, поэтому печатный текст на картинке не нужен; см. ниже). Ссылки в плитках - только на ВК (`vk.ru`/`vk.com`, мини-приложения):
  1. «Все выпуски» -> **закреплённый пост-навигация** (VK-ссылка вида `https://vk.ru/wall-244402328_<id>`): в нём первым делом стоит ссылка на новости Зоны на сайте `https://heart-of-the-zone.ru/#zoneNews`, ниже - «Начать играть» и просьба включить уведомления. Так плитка проходит ограничение ВК, а до сайта - одно нажатие в посте. (Можно назвать «Новости Зоны» - как понятнее.)
  2. «Начать играть» -> реферальная ссылка владельца на игру: `https://vk.com/app54612839#ref_user_id=672` (мини-приложение на VK-домене - ограничение плиток не мешает).
  - Плитки делаются в одном стиле и палитре, чтобы меню выглядело парой: слева «новости» (крупный радиоприёмник с горящей янтарной шкалой), справа «вход в Зону» (силуэт сталкера на фоне большого солнца). В меню ВК картинка крошечная (~88×56 px), поэтому сюжеты - крупные и контрастные, без мелких деталей.
- Обсуждения: включить раздел «Обсуждения» с темой «Эфир» (общие разговоры о новостях), если не хватает комментариев под постами.
- Комментарии под постами: включены, без предмодерации.
- Закреплённый пост (первый): приветственный текст с ссылкой на сайт и просьбой включить уведомления колокольчиком (см. 4.3).

## 2. Оформление: размеры и безопасные зоны

| Элемент | Размер файла | Что в кадре | Безопасная зона |
|---|---|---|---|
| Обложка (ПК) | 1920×768 (PNG/JPG, до 20 МБ) | Заброшенная радиостанция в Зоне на закате, тёплый янтарный свет в окне студии, красное свечение «в эфире», дымка; стиль как у баннеров сайта | На телефоне ВК обрезает края и сверху накладывает интерфейс: главное - в центре ~1100×520, не ближе 220px к левому/правому краю и 70px к верхнему/нижнему. Текст на обложку лучше не печатать в ИИ, а добавить в редакторе шрифтом Oswald (лежит в `assets/fonts/oswald-*.woff2`): «РАДИО ЗОНЫ» + подзаголовок «Новости игры "Сердце Зоны"» |
| Мобильная обложка (живая, видна только в приложении) | 5 кадров по 1080×1920 (9:16, PNG/JPG, до 20 МБ каждый; ВК листает их сам, можно и видео до 30 сек) | Серия «прогулка по станции»: туманная дорога, станция на закате, вышка ночью, окно студии, сама студия - та же палитра и стиль, что у обложки для ПК (промты 3.1-м) | В приложении ВК поверх картинки сверху и снизу ложится интерфейс (статус-бар, стрелка «назад», аватар, название и кнопки сообщества): сюжет - в средней полосе кадра, верхние ~200px и нижние ~450px оставить спокойными и тёмными, ничего важного у левого/правого края. Текст не печатать: название и так пишет ВК поверх |
| Аватар | 800×800 (в ВК ставится 400×400, показывается кругом) | Круглая эмблема: радиовышка с волнами сигнала в янтарном кольце, красная точка «в эфире», тёмный фон. Можно взять готовый портрет Маяка (`assets/avatar-mayak.webp`), но эмблема лучше читается в маленьком круге у уведомлений | Всё важное - в центральном круге ~80% кадра, углы обрежутся |
| Плитки меню (2 шт.) | 376×256 каждая (1.47:1); в меню ВК картинка показывается ~88×56 px, подпись - под ней | Картинка-иконка под кнопку меню ВК; печатный текст не нужен. Один крупный объект или силуэт во весь кадр, 2-3 цвета, сильный контраст, минимум фона и мелких деталей | Всё должно читаться уже в 88×56: проверять, уменьшив готовую картинку до 88×56; сюжет - в центре, без мелких надписей и тонких деталей |
| Закреплённый пост | картинка 1080×1080 или 1200×630 | Можно взять готовую карточку новости с сайта или обложку | - |

## 3. Промты для генерации картинок (на английском)

Общий стиль для всех картинок: постапокалиптическая Зона отчуждения, кинематографичный фотореализм, тёмная палитра (уголь, сине-зелёный), тёплый янтарный свет, без текста, без водяных знаков, без логотипов.

### 3.1. Обложка сообщества (1920×768, 2.5:1)

```
Wide panoramic cover image, 1920x768, 2.5:1 aspect ratio. An abandoned Soviet-era radio station in the Zone of Alienation at sunset: a tall rusty radio tower with red signal lights on the right, a low concrete studio building with warm amber light glowing in its dusty windows and a faint red ON AIR sign inside, cracked asphalt, overgrown grass, fog, distant abandoned apartment blocks on the horizon. Cinematic post-apocalyptic atmosphere, photorealistic, moody dark teal and charcoal palette with warm amber highlights, volumetric light, film grain, high detail. Composition: main subject on the right third, the left-center area kept calmer and darker as clean space for a title overlay. No people, no text, no letters, no watermark, no logos.
```

### 3.1-м. Живая мобильная обложка со сменой кадров (5 картинок × 1080×1920, 9:16)

Владелец выбрал живую обложку: ВК показывает её только в приложении и сам листает кадры (до 5 картинок или видео до 30 сек, до 20 МБ; интервал смены ВК задаёт сам). Размер и пропорции проверить в окне загрузки ВК (в сообществе: Управление -> Настройки -> Обложка -> мобильная/живая обложка) - ВК может предложить обрезать кадр под своё окно.

Ниже 5 промтов в одном стиле и с одним правилом композиции (сюжет в средней полосе кадра, верхние ~200px и нижние ~450px спокойные и тёмные под интерфейс ВК, у краёв ничего важного, без людей и текста): это как короткая «прогулка» по станции - дорога, станция на закате, вышка ночью, окно студии, сама студия. Генерировать лучше в одном диалоге (нейросеть держит стиль) или с одним сидом; если сервис умеет референсы - приложить кадр 1 как образец стиля для остальных. Кадры загружаются в ВК по порядку.

**Кадр 1 - станция на закате (основной, как обложка для ПК, только вертикально)**

```
Vertical mobile cover image, 1080x1920, 9:16 aspect ratio. An abandoned Soviet-era radio station in the Zone of Alienation at sunset, tall vertical composition: a tall rusty radio tower with red signal lights rising in the upper-middle of the frame, a low concrete studio building below it with warm amber light glowing in its dusty windows and a faint red ON AIR sign inside, cracked asphalt and overgrown grass in the lower foreground, fog, distant abandoned apartment blocks on the horizon. Cinematic post-apocalyptic atmosphere, photorealistic, moody dark teal and charcoal palette with warm amber highlights, volumetric light, film grain, high detail. Composition: main subject in the middle band of the frame; the top 200 px and the bottom 450 px kept calmer and darker as clean space for the app interface overlays (status bar, back arrow, community avatar, name and buttons); nothing important near the left or right edges. No people, no text, no letters, no watermark, no logos.
```

**Кадр 2 - туманная дорога к станции**

```
Vertical mobile cover image, 1080x1920, 9:16 aspect ratio. A cracked asphalt road leading through thick fog and overgrown grass toward an abandoned Soviet-era radio station in the Zone of Alienation at dusk: leaning concrete power poles with sagging wires along both sides, the silhouette of a tall rusty radio tower and a low concrete studio building with one warm amber lit window in the distance, cold blue mist, faint red signal lights on the tower. Cinematic post-apocalyptic atmosphere, photorealistic, moody dark teal and charcoal palette with warm amber highlights, volumetric light, film grain, high detail. Composition: the road and station in the middle band of the frame; the top 200 px and the bottom 450 px kept calmer and darker as clean space for the app interface overlays (status bar, back arrow, community avatar, name and buttons); nothing important near the left or right edges. No people, no text, no letters, no watermark, no logos.
```

**Кадр 3 - радиовышка ночью**

```
Vertical mobile cover image, 1080x1920, 9:16 aspect ratio. Low-angle close view of a tall rusty radio tower at night in the Zone of Alienation: red signal lights glowing on its top and middle sections, a pale searchlight beam sweeping across the dark cloudy sky, silhouettes of old antennas, dishes and cables, thick fog around the base, a few stars barely visible. Cinematic post-apocalyptic atmosphere, photorealistic, moody dark teal and charcoal palette with warm amber highlights and a touch of red, volumetric light, film grain, high detail. Composition: the tower in the middle band of the frame; the top 200 px and the bottom 450 px kept calmer and darker as clean space for the app interface overlays (status bar, back arrow, community avatar, name and buttons); nothing important near the left or right edges. No people, no text, no letters, no watermark, no logos.
```

**Кадр 4 - окно студии**

```
Vertical mobile cover image, 1080x1920, 9:16 aspect ratio. Close-up of a dusty window of an abandoned concrete radio studio building at dusk in the Zone of Alienation: warm amber light pouring out, inside the window the silhouettes of an old mixing console, a vintage microphone and a glowing red ON AIR sign, cracked glass with reflections of the radio tower and sunset clouds, rust stains and ivy on the concrete wall around the window. Cinematic post-apocalyptic atmosphere, photorealistic, moody dark teal and charcoal palette with warm amber highlights and a touch of red, volumetric light, film grain, high detail. Composition: the window in the middle band of the frame; the top 200 px and the bottom 450 px kept calmer and darker as clean space for the app interface overlays (status bar, back arrow, community avatar, name and buttons); nothing important near the left or right edges. No people, no text, no letters, no watermark, no logos.
```

**Кадр 5 - внутри студии**

```
Vertical mobile cover image, 1080x1920, 9:16 aspect ratio. Interior of an abandoned Soviet-era radio studio in the Zone of Alienation: a dusty mixing console with glowing amber VU meters and toggle switches, a vintage microphone on the desk, a warm desk lamp, a red ON AIR lamp lit above the console, a large window behind showing the rusty radio tower and the sunset over the Zone, hanging cables and peeling paint on the walls, dust particles floating in the light. Cinematic post-apocalyptic atmosphere, photorealistic, moody dark teal and charcoal palette with warm amber highlights and a touch of red, volumetric light, film grain, high detail. Composition: the console and microphone in the middle band of the frame; the top 200 px and the bottom 450 px kept calmer and darker as clean space for the app interface overlays (status bar, back arrow, community avatar, name and buttons); nothing important near the left or right edges. No people, no text, no letters, no watermark, no logos.
```

### 3.2. Аватар (1:1, 800×800)

```
Square emblem for a community avatar, 1:1, centered composition on a dark charcoal background. A weathered vintage radio tower with concentric broadcast waves inside a distressed amber ring, a small glowing red on-air dot at the top right of the ring, subtle grunge texture and faint glow. Post-apocalyptic stalker style, cinematic, photorealistic 3D render, dark teal and charcoal palette with warm amber and a touch of red. The emblem fits inside a centered circle with generous margins. No text, no letters, no watermark.
```

### 3.3. Плитка меню 1 - «Все выпуски» (376×256, 1.47:1; читается в 88×56)

```
Small menu tile icon, 376x256, 1.47:1 aspect ratio, designed to read clearly as a tiny 88x56 thumbnail. A single vintage portable radio receiver in close-up, filling most of the frame, its large round amber tuning dial glowing brightly, a small red on-air lamp lit on the front panel, short antenna, dark charcoal background with a soft warm glow and subtle broadcast wave arcs behind the radio. Bold simple shapes, strong contrast, one clear central subject, minimal background detail, no clutter. Post-apocalyptic stalker style, cinematic, photorealistic, dark teal and charcoal palette with warm amber highlights. No text, no letters, no numbers, no watermark, no logos.
```

### 3.4. Плитка меню 2 - «Начать играть» (376×256, 1.47:1; читается в 88×56)

```
Small menu tile icon, 376x256, 1.47:1 aspect ratio, designed to read clearly as a tiny 88x56 thumbnail. Bold iconic silhouette of a lone stalker in a hooded cloak with a backpack and a rifle over his shoulder, seen from behind and filling most of the frame, standing against a huge glowing amber-orange sun low over the Zone horizon, strong warm rim light on his silhouette, dark teal ground and a simple foggy horizon, minimal background. Bold simple shapes, strong contrast, one clear central subject, no fine details, no clutter. Post-apocalyptic stalker style, cinematic, photorealistic, dark teal and charcoal palette with warm amber highlights. No text, no letters, no watermark, no logos.
```

Почему так: ВК показывает картинку плитки размером ~88×56 px (загружается 376×256, ВК сам уменьшает), поэтому в промте - «designed to read clearly as a tiny 88x56 thumbnail», один крупный объект/силуэт во весь кадр, сильный контраст и минимум фона. После генерации уменьши картинку до 88×56 и посмотри, читается ли сюжет; если нет - перегенерируй.

## 4. Как выпуски попадают в ВК (вручную)

### 4.1. Что в посте

- **Текст** - заголовок, текст Маяка, заметка, пункты списка, промокод (ссылкой на игру), строка «Полный выпуск на сайте: https://heart-of-the-zone.ru/n/<id>» и хэштеги `#РадиоЗоны #СердцеЗоны #STALKER #Сталкер #ЗонаОтчуждения #ИгрыВК`. Готовый текст собирает скрипт: `node tools/vk-post.mjs <ссылка на новость>` (без аргумента - спросит ссылку; `vk-post.bat` - то же двойным кликом) - текст печатается и сразу кладётся в буфер обмена. Ссылка - любая с сайта: `https://heart-of-the-zone.ru/n/<id>` (кнопка «Ссылка» в открытой новости) или `https://heart-of-the-zone.ru/#news=<id>`.
- **Ники игроков** - в постах ВК якорных ссылок на внешние сайты нет, поэтому ники пишутся просто текстом, как в выпуске (ссылки на карточки `/p/<id>` в скобках владелец решил не добавлять).
- **Ссылка на выпуск** - `/n/<id>` (id тот же, что у кнопки «Ссылка» на сайте; ВК по ней строит карточку-превью с og-тегами, если страница собрана `build-previews.js`).
- **Картинки** - двумя шагами: баннер события идёт в саму запись один, а скриншоты - в первый комментарий от имени сообщества (появятся под записью, отдельно от баннера).
- **Баннер для ВК = тот же баннер, что на сайте**: `assets/event-<тип>-1200.webp`. Новые баннеры делаются сразу **16:9 (1200×675, превью 600×338)** - такая картинка целиком показывается и на сайте, и в посте ВК без обрезки и без размытых полей (ВК режет фото в записи до 16:9 даже одно, в адресе картинки `crop=…1360,765`, поэтому баннер 3.2:1 теряет бока). Старые архивные баннеры 3.2:1 (1200×375) на сайте остаются как есть, но для нового поста в ВК не годятся - нужен новый арт 16:9. Требования к арту и промты - в скилле `zone-news`.
- Если прикрепить баннер и скриншоты вместе, ВК собирает их в карусель «1/3» и режет широкий баннер по бокам (проверено на посте `wall-244402328_1`).

### 4.2. Порядок публикации

1. Новая запись в сообществе -> вставить текст поста из буфера (его положил туда `vk-post.bat` / `node tools/vk-post.mjs` по ссылке на новость) -> прикрепить ТОЛЬКО баннер `assets/event-<тип>-1200.webp` (16:9; если он есть) -> опубликовать.
2. Под записью: комментарий от имени сообщества -> прикрепить скриншоты (`assets/news/...`) -> отправить.
3. Комментарии должны быть включены: в настройках сообщества (Управление -> Настройки -> Комментарии) и у самой записи при публикации/редактировании. Если комментарии выключены, ВК пишет под постом «Автор ограничил возможность комментирования» и комментарий со скриншотами не добавить.
4. Ссылка на выпуск в конце поста сама даст кликабельную карточку-превью выпуска на сайте; если ВК не показывает превью при прикреплённом баннере - не страшно, главное ссылка кликабельна.
5. Если нужны именно скрытые ссылки-слова и картинки в любом месте текста (как на сайте) - это формат не поста, а статьи ВК (лонгрид); обычные посты так не умеют.

### 4.3. Закреплённый пост-навигация (первый, вручную)

Он же - цель плитки «Все выпуски» (в меню ВК можно ставить только VK-ссылки, поэтому плитка ведёт на этот пост, а из поста - ссылка на сайт).

```
В эфире «Радио Зоны»!

Ведущий Маяк рассказывает, что происходит в игре «Сердце Зоны»: обновления, захваты точек, рейды, розыгрыши, слухи и достижения сталкеров.

Все выпуски с баннерами и скриншотами - на сайте: https://heart-of-the-zone.ru/#zoneNews

Начать играть: https://vk.com/app54612839#ref_user_id=672

Подпишитесь на сообщество и включите уведомления (колокольчик вверху справа), чтобы новые выпуски приходили сразу, в числе первых.

#РадиоЗоны #СердцеЗоны #STALKER #Сталкер #ЗонаОтчуждения #ИгрыВК
```

### 4.4. Автопостинг (Вариант Б)

Не используется: владелец публикует вручную, без токенов и скриптов. Если когда-нибудь понадобится - понадобится токен сообщества с правами `wall` и `photos` (хранить в переменной окружения, не в репозитории) и скрипт через VK API (`wall.post`, `photos.getWallUploadServer`/`photos.save`).

## 5. Что сделано на сайте

- В блок «Новости Зоны» (`news.js` + `home.css`): под строкой эфира `.zn-radio` - полоса-ссылка `.zn-vk` ««Радио Зоны» в ВК» с иконкой ВК, подписью «Подпишись - получай новости в числе первых» и стрелкой. Открывается в новой вкладке (`target="_blank" rel="noopener noreferrer"`), ссылка хранится константой `VK_GROUP` в `news.js` (`https://vk.ru/radio_zony`). На телефоне - компактнее, не вылезает за блок.
- Скиллы `zone-news` (ссылка на группу, `VK_GROUP`, как оформить пост в ВК), `README.md`.

## 6. Что осталось от владельца

1. Сгенерировать картинки по промтам выше (обложка для ПК и аватар уже стоят; остались живая мобильная обложка из 5 кадров 1080×1920 и 2 плитки меню) и прислать файлы - обложку для ПК и кадры живой обложки приведу к нужным размерам, плитки обрежу под 376×256 и подготовлю к загрузке.
2. Реферальная ссылка на игру получена: `https://vk.com/app54612839#ref_user_id=672` (вписана в разделы 1 и 4.3; на сайте - кнопка «Играть в „Сердце Зоны“» в экране ПДА на главной; в шапке и подвале её нет).
3. Опубликовать и закрепить пост-навигацию (4.3), затем в настройках сообщества https://vk.ru/radio_zony поставить: плитки меню (2 шт.: «Все выпуски» -> ссылка на закреплённый пост, «Начать играть» -> реферальная ссылка), статус, кнопку «Перейти на сайт».
4. Прислать числовой id сообщества (если захочешь когда-нибудь автопостинг или ссылку вида `vk.ru/wall-<id>_...`).
5. Нужна ли отдельная запись в «Новости сайта» про кнопку новостей в шапке и группу ВК.
