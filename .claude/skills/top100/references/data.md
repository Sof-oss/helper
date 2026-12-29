# Данные: генерация, миграция, загрузка

Для CSV/API, периодов/истории; не для обычной правки UI/нашивки.

## API/CSV

`fetch-players.js`: база `https://korzhik-studio.ru/api`, `/users/search`, `/users/<id>/profile` при reputation > 0 или level > 1, `/clans/search`. `cleanToken` снимает Bearer/authorization/кавычки; сеть/таймаут 30 с/5xx/429 повторяются, 401/403 фатальны.

Профиль запрашивается, если `last_login` не старше последнего снимка минус `LOGIN_GAP_MS` (48 ч), изменились уровень/репутация, нет даты в `top100/registered.json` или подошла перепроверка (`RECHECK_DAYS=14`, по ID). Иначе показатели из снимка, ник/группировка из списка. В снимке нет колонки босса из `BOSSES` или `--full` - запрашиваются все. `registered.json` пишет выгрузка, руками не править.

CSV: BOM, `;`, CRLF, убывание репутации; `№,ID,Ник,В Зоне,Группировка,Уровень`, метрики, `Боссы: <имя>`, `Нет сигнала` («да» при last_login строго старше `OFFLINE_DAYS=5` дней). Группа `-` -> пустая. ID/«В Зоне»/разбивка боссов необязательны при чтении.

| key | CSV | API | Массив |
| --- | --- | --- | --- |
| reputation | Репутация | reputation | TOP100_REPUTATION |
| bosses | Убито боссов | bosses | TOP100_BOSSES |
| stashes | Собрано тайников | stashes | TOP100_STASHES |
| talents | Таланты | talents | TOP100_TALENTS |
| collections | Собрано коллекций | collections | TOP100_COLLECTIONS |
| expeditions | Завершено вылазок (alt: Завершено экспедиций) | explorations | TOP100_EXPEDITIONS |
| defense | Защищено лагерей | camp_defenses | TOP100_DEFENSE |

Боссы: Альфа-пёс, Болотная тварь, Боров, Излом, Крыса, Табун, Упырь (`BOSSES` в `fetch-players.js`; имя - как в `boss_kills` игры). Табун с 29.12.2026: в прежних снимках колонки нет (null, не ноль). «Личное дело» рисует всех из `bosses`, награды «каждого из 7»/«все 7 видов» считают `BESTIARY` из `achievements.js` - тоже вместе с Табуном; полученные раньше держит журнал. `SOURCES`: talents, defense, expeditions, collections, stashes, reputation, bosses. UI/палитра - `TOP100_TABS`. Топ: finite > 0, убывание, равенство по CSV, лимит `Number(TOP_N)||100`.

## Рейтинг/снимки

`top100-data.js`:
- `TOP100_UPDATED` - МСК `ДД.ММ.ГГГГ ЧЧ:ММ:СС`.
- `TOP100_PERIODS=[{key,label,from,partial}]`, last/d1/d7/d30 по доступным базам. `periodBase`: последняя база <= `dataMs-period+min(period*0.25,12h)`, иначе самая старая partial; last с уже выбранной временной базой исключается. Без истории периодов может не быть.
- `TOP100_CHANGES[period]={delta:{key:{ник:прирост}},rank:{key:{ник:wasRank-nowRank|null}}}`; плюс - подъём, null - не было в базе, нули опущены. Нет ника в `delta`, а в `rank` не null - прирост 0 («Без изменений»); null - «Нет данных» (`metricDeltaMarkup` в `top100.js`, тест `test/site-fixes.test.mjs`).
- `TOP100_FACTIONS=[{name,color}]`, `TOP100_GROUPS={ник:группа}` только для верхушки (GROUPS без пустых групп); `TOP100_HISTORY={id,from}` для версии URL.
- `TOP100_*=[[ник,уровень,значение,off],...]`, off 0/1, ранг = индекс + 1.

`top100/history/ГГГГ-ММ-ДД_ЧЧ-ММ-СС.json` (МСК): `{key:{ник:[место,значение]}}`; старый формат - место числом, старые имена `ГГГГ-Wнн.json`. `sameData` сравнивает только места/значения: равенство переиспользует ID, не доказывает неизменность профилей. Удаляются только снимки вне последних 50 И старше 40 дней, git сохраняет прошлое.

`prevEntry`: точный ник -> ID/`nickAt` -> `normNick` (NFKC/пробелы). `build-players.js` привязывает историю без ID по ранним совместимым неубывающим значениям, защищая от новичка-тёзки. Ник не уникальный ID.

`top100/factions.json={имя:"#rrggbb"}`: ручные цвета, `pickColor` дописывает неизвестные группы только из верхних списков.

## Профили и шарды

- `top100/players/<снимок>.json={cols:["level",...SOURCES keys,..."b:<босс>"],p:{id:[ник,группа,off,уровень,...метрики,...боссы]}}`. Не чистится; дедупликация по `p`, не `cols`.
- `top100-players.json={updated,dates:[epochMS],metrics:[SOURCES keys],bosses:[имена],factions:{имя:цвет},players:{id:профиль}}`.
- Профиль: `n,g,z` (ник/группа/«В Зоне»), `off,l,v,b,r` (нет сигнала/уровень/метрики/боссы/места). `v/r` по metrics, `b` по bosses; r среди выгруженных игроков с прогрессом, null без места. `s:[[dateIndex,уровень,...метрики|null]]` сжат на изменениях плюс последняя точка; необязательны `gh:[[dateIndex,группа]]`, `nh:[[dateIndex,старыйНик,новыйНик]]`.
- `dist/top100-players.json`: плюс `leaderInfo=[isCurrent0|1,...группы]`, evaluate принимает и `{current,ever}`; карта - `factions-cards.json` `leaders`.
- `dist/top100-index.json={updated,metrics,bosses,factions,players:{id:{n,g,z,off,l,v,r}}}`: нет dates/s/gh/nh/b/leaderInfo.
- `dist/top100-shards/<N>.json={updated,dates,metrics,bosses,factions,players:{id:полныйПрофиль},activity:{id:[dateIndex,score,...]}}`; activity сжата на изменениях плюс последняя точка, из расчёта группировок. `shardOf`: unsigned hash ×31, остаток %16; одинаков в build-shards/zone-players/player-card.

Версия - `TOP100_HISTORY.id` или `#main[data-history]`, без неё ZonePlayers использует no-cache. При слиянии shard activity только с равным updated; players если исходные неполны ИЛИ updated равен; dates при отсутствии своих. При полном fallback ошибка шарда не ломает уже загруженный профиль.
