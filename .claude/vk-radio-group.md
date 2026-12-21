# Группа ВК «Радио Зоны» - план оформления и связки с сайтом

Цель: дублировать «Новости Зоны» в сообществе ВКонтакте, чтобы игроки читали выпуски Маяка, обсуждали их в комментариях и получали уведомления ВК о новых постах. На сайте в блоке «Новости Зоны» - ссылка на сообщество, в постах ВК - ссылка на выпуск на сайте (`/n/<id>`).

Картинки (обложку, аватар, плитки меню) генерирует владелец в другой нейросети по промтам ниже - здесь они только описаны. После получения файлов я обрежу их под размеры (как баннеры новостей) и подготовлю к загрузке в ВК.

## 1. Что создать в ВК (делает владелец)

- Тип: сообщество (публичная страница не даёт нужных кнопок и уведомлений подписчикам).
- Название: «Радио Зоны | Сердце Зоны» (вариант: «Радио Зоны - новости игры»).
- Короткий адрес: например `vk.com/radio_zony` (проверить занятость; если занят - `radio_zony_hotz`, `radio-zony`).
- Тематика: игры.
- Статус: «В эфире - новости Зоны. Ведущий Маяк».
- Описание сообщества (готовый текст):

  > В эфире «Радио Зоны»! Ведущий Маяк рассказывает, что происходит в игре «Сердце Зоны»: обновления, захваты точек, рейды, розыгрыши, слухи и достижения сталкеров.
  > Здесь можно обсудить выпуск в комментариях. Полные новости с картинками, баннерами и ссылками - на сайте heart-of-the-zone.ru.
  > Подписывайтесь, чтобы не пропустить новый эфир.

- Кнопка действия: тип «Перейти на сайт», текст «Читать на сайте», ссылка `https://heart-of-the-zone.ru/` (у стандартной кнопки ВК своей картинки нет - только текст).
- Меню сообщества: 3 плитки с картинками 376×256 (см. ниже):
  1. «Все выпуски» -> `https://heart-of-the-zone.ru/#zoneNews` (или на главную `https://heart-of-the-zone.ru/`).
  2. «Топ-100» -> `https://heart-of-the-zone.ru/top100`.
  3. «Калькулятор урона» -> `https://heart-of-the-zone.ru/calculator`.
- Обсуждения: включить раздел «Обсуждения» с темой «Эфир» (общие разговоры о новостях), если не хватает комментариев под постами.
- Комментарии под постами: включены, без предмодерации; правила - в закреплённом посте.
- Закреплённый пост (первый): приветственный текст с ссылкой на сайт и просьбой включить уведомления колокольчиком.

## 2. Оформление: размеры и безопасные зоны

| Элемент | Размер файла | Что в кадре | Безопасная зона |
|---|---|---|---|
| Обложка | 1920×768 (PNG/JPG, до 20 МБ) | Заброшенная радиостанция в Зоне на закате, тёплый янтарный свет в окне студии, красное свечение «в эфире», дымка; стиль как у баннеров сайта | На телефоне ВК обрезает края и сверху накладывает интерфейс: главное - в центре ~1100×520, не ближе 220px к левому/правому краю и 70px к верхнему/нижнему. Текст на обложку лучше не печатать в ИИ, а добавить в редакторе шрифтом Oswald (лежит в `assets/fonts/oswald-*.woff2`): «РАДИО ЗОНЫ» + подзаголовок «Новости игры "Сердце Зоны"» |
| Аватар | 800×800 (в ВК ставится 400×400, показывается кругом) | Круглая эмблема: радиовышка с волнами сигнала в янтарном кольце, красная точка «в эфире», тёмный фон. Можно взять готовый портрет Маяка (`assets/avatar-mayak.webp`), но эмблема лучше читается в маленьком круге у уведомлений | Всё важное - в центральном круге ~80% кадра, углы обрежутся |
| Плитки меню (3 шт.) | 376×256 каждая | Фон-картинка под кнопку меню ВК; низ затемнён - ВК сам подпишет плитку названием, поэтому печатный текст не нужен | Иконка/сюжет - в верхних 2/3, центр по горизонтали; низ ~70px оставить спокойным и тёмным |
| Закреплённый пост | картинка 1080×1080 или 1200×630 | Можно взять готовую карточку новости с сайта или обложку | - |

## 3. Промты для генерации картинок (на английском)

Общий стиль для всех картинок: постапокалиптическая Зона отчуждения, кинематографичный фотореализм, тёмная палитра (уголь, сине-зелёный), тёплый янтарный свет, без текста, без водяных знаков, без логотипов.

### 3.1. Обложка сообщества (1920×768, 2.5:1)

```
Wide panoramic cover image, 1920x768, 2.5:1 aspect ratio. An abandoned Soviet-era radio station in the Zone of Alienation at sunset: a tall rusty radio tower with red signal lights on the right, a low concrete studio building with warm amber light glowing in its dusty windows and a faint red ON AIR sign inside, cracked asphalt, overgrown grass, fog, distant abandoned apartment blocks on the horizon. Cinematic post-apocalyptic atmosphere, photorealistic, moody dark teal and charcoal palette with warm amber highlights, volumetric light, film grain, high detail. Composition: main subject on the right third, the left-center area kept calmer and darker as clean space for a title overlay. No people, no text, no letters, no watermark, no logos.
```

### 3.2. Аватар (1:1, 800×800)

```
Square emblem for a community avatar, 1:1, centered composition on a dark charcoal background. A weathered vintage radio tower with concentric broadcast waves inside a distressed amber ring, a small glowing red on-air dot at the top right of the ring, subtle grunge texture and faint glow. Post-apocalyptic stalker style, cinematic, photorealistic 3D render, dark teal and charcoal palette with warm amber and a touch of red. The emblem fits inside a centered circle with generous margins. No text, no letters, no watermark.
```

### 3.3. Плитка меню 1 - «Все выпуски» (376×256)

```
Menu tile background image, 376x256, 1.47:1. An old portable radio receiver with a glowing amber tuning dial and a soft red on-air light, standing on a worn wooden table in a dim abandoned radio studio, dust in the air, faint signal waves in the background. Post-apocalyptic stalker style, cinematic, photorealistic, dark teal and charcoal palette with warm amber highlights, main object centered in the upper two thirds, bottom part darker and calmer for a caption overlay. No text, no letters, no watermark, no logos.
```

### 3.4. Плитка меню 2 - «Топ-100» (376×256)

```
Menu tile background image, 376x256, 1.47:1. A weathered metal medal with a star and a torn ribbon lying on a dark map of the Zone, a faint amber glow on the star, scratched surface, smoke and dust in the background. Post-apocalyptic stalker style, cinematic, photorealistic, dark teal and charcoal palette with warm amber highlights, medal centered in the upper two thirds, bottom part darker and calmer for a caption overlay. No text, no letters, no watermark, no logos.
```

### 3.5. Плитка меню 3 - «Калькулятор урона» (376×256)

```
Menu tile background image, 376x256, 1.47:1. A worn tactical PDA and a brass compass with a glowing amber crosshair reticle on a scratched metal workbench, a few cartridges and a wrench nearby, dim workshop light. Post-apocalyptic stalker style, cinematic, photorealistic, dark teal and charcoal palette with warm amber highlights, the PDA and reticle centered in the upper two thirds, bottom part darker and calmer for a caption overlay. No text, no letters, no watermark, no logos.
```

## 4. Как выпуски попадают в ВК

### 4.1. Текст поста

Основа - запись из `news.js` (голос Маяка). В ВК идёт простой текст без HTML:

```
В эфире «Радио Зоны»!

<text записи>

<note.title>: <note.text - абзацы через пустую строку>

Полный выпуск на сайте: https://heart-of-the-zone.ru/n/<id>
#РадиоЗоны #СердцеЗоны
```

- `id` - тот же, что у ссылки «Ссылка» на сайте (`zn-ГГГГММДД-хэш`, считается из даты и заголовка).
- Промокод в тексте оставлять ссылкой на игру (`https://vk.ru/app54612839#promo=<КОД>`) или просто кодом, если ВК режет ссылки.
- Картинки: к посту приложить баннер события (если есть) и скриншоты из `shots`; если картинок нет - ВК сам подтянет карточку-превью из ссылки `/n/<id>` (og:title, описание, картинка 1200×630 с фоном радиостанции и портретом Маяка). Ссылку лучше ставить в конец поста - она даёт кликабельную карточку.
- Хэштеги: `#РадиоЗоны #СердцеЗоны #НовостиЗоны` (ВК показывает их как кликабельные подписи).

### 4.2. Как публиковать

Вариант А (сразу, без токенов): вручную - я делаю скрипт `tools/vk-post.js`, который берёт свежую (или указанную) запись из `news.js` и печатает готовый текст поста + ссылку `/n/<id>` + список файлов картинок; владелец копирует текст и прикрепляет картинки в ВК.

Вариант Б (позже, автоматически): `post-vk.js` через VK API (`wall.post`, `owner_id=-<id сообщества>`, `from_group=1`, `attachments` - ссылка `/n/<id>` и загруженные фото через `photos.getWallUploadServer`/`photos.save`). Нужен токен сообщества с правами `wall` и `photos` (хранить в переменной окружения, не в репозитории). Запускать вручную или в CI после `build-previews.js`.

## 5. Что добавить на сайт

- В блок «Новости Зоны» (`news.js` + `home.css`): под строкой эфира `.zn-radio` - кнопка-ссылка «Подписаться на «Радио Зоны» в ВК» с иконкой ВК и подписью «Новости приходят уведомлениями - читайте первыми». Открывается в новой вкладке, оформление в стиле блока (янтарная рамка/акцент), на телефоне - на всю ширину. Ссылка хранится константой в `news.js` (например `VK_GROUP_URL`), чтобы менять в одном месте.
- В листе «крупнее» (`sheetBody` в `news.js`): внизу под «Читать в ВК» - небольшая строка-ссылка «Обсудить выпуск в «Радио Зоны» ВК» (по желанию владельца).
- Если владелец захочет - запись в «Новости сайта» (`site-news.json`) голосом Линзы про кнопку новостей в шапке и группу ВК.
- Обновить скиллы `zone-news` (ссылка на группу, шаблон поста), `site-dev` (если появится скрипт), `README.md`.

## 6. Что нужно от владельца

1. Создать сообщество ВК и прислать короткий адрес и id сообщества (число в адресе или через настройки).
2. Подтвердить название и описание (или прислать свои варианты).
3. Сгенерировать картинки по промтам выше и прислать файлы - я обрежу обложку, аватар и плитки под размеры и покажу, как они выглядят в ВК.
4. Решить: публиковать вручную (скрипт готовит текст) или подключать автопостинг через VK API (нужен токен).
5. Нужна ли отдельная запись в «Новости сайта» про эти изменения.
