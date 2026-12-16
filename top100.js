/* Топ-100: вкладки, сортировка, периоды и фильтры. */
const $ = id => document.getElementById(id);
const TOP100_TAB_KEY = "gameHelperTop100Tab";
const TOP100_PERIOD_KEY = "gameHelperTop100Period";

const FACTIONS = (Array.isArray(window.TOP100_FACTIONS) ? window.TOP100_FACTIONS : []).map(f => ({
  key: f.name,
  label: f.name,
  color: f.color
}));
const FACTION_BY_KEY = new Map(FACTIONS.map(f => [f.key, f]));
const GROUPS = window.TOP100_GROUPS || {};
const factionOf = nick => FACTION_BY_KEY.get(GROUPS[nick]) || null;
const NO_FACTION = "-"; // «-» в выгрузке = без группировки, своей группировкой быть не может

const urlState = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return null;
  }
})();
let currentTop100Tab = TOP100_TABS[0].key;
try {
  const saved = localStorage.getItem(TOP100_TAB_KEY);
  if (TOP100_TABS.some(t => t.key === saved)) currentTop100Tab = saved;
} catch {}
const urlMetric = urlState && urlState.get("metric");
if (urlMetric && TOP100_TABS.some(t => t.key === urlMetric)) currentTop100Tab = urlMetric;
const currentTab = () => TOP100_TABS.find(t => t.key === currentTop100Tab) || TOP100_TABS[0];

/* сортировка по уровню (только для вкладок с sortLevel), поиск и фильтр по отряду (общие для всех вкладок) */
let levelSortDesc = false,
  deltaSortDesc = false,
  top100Query = "",
  top100Faction = "";
const urlFaction = urlState && urlState.get("faction");
if (urlFaction !== null && (urlFaction === NO_FACTION || FACTIONS.some(f => f.key === urlFaction)))
  top100Faction = urlFaction;
if (urlState && urlState.get("sort") === "level") levelSortDesc = true;
else if (urlState && urlState.get("sort") === "delta") deltaSortDesc = true;
if (levelSortDesc && !currentTab().sortLevel) levelSortDesc = false;

/* период изменений: список отдаёт top100-data.js (TOP100_PERIODS), выбор помним между визитами. */
let top100Period = "last";
try {
  top100Period = localStorage.getItem(TOP100_PERIOD_KEY) || "last";
} catch {}
const periodList = () => (Array.isArray(window.TOP100_PERIODS) ? window.TOP100_PERIODS : []);
const urlPeriod = urlState && urlState.get("period");
if (urlPeriod && periodList().some(p => p.key === urlPeriod)) top100Period = urlPeriod;
if (!periodList().some(p => p.key === top100Period)) top100Period = periodList()[0] ? periodList()[0].key : "last";
const currentPeriod = () => {
  const l = periodList();
  return l.find(p => p.key === top100Period) || l[0] || null;
};
/* изменения выбранного периода; со старым top100-data.js (без периодов) работают прежние TOP100_DELTA / TOP100_RANK */
function periodChanges() {
  const p = currentPeriod(),
    all = window.TOP100_CHANGES;
  if (p && all && all[p.key]) return all[p.key];
  return { delta: window.TOP100_DELTA, rank: window.TOP100_RANK };
}
/* выбранная метрика, период, отряд и сортировка - в адресе, чтобы ссылкой делиться */
function syncUrl() {
  if (typeof history === "undefined" || !history.replaceState) return;
  const u = new URL(location.href);
  u.searchParams.set("metric", currentTop100Tab);
  if (currentPeriod()) u.searchParams.set("period", top100Period);
  else u.searchParams.delete("period");
  if (top100Faction) u.searchParams.set("faction", top100Faction);
  else u.searchParams.delete("faction");
  const deltaMap = periodChanges().delta,
    hasDelta = !!(deltaMap && deltaMap[currentTop100Tab] && Object.keys(deltaMap[currentTop100Tab]).length);
  if (levelSortDesc && currentTab().sortLevel) u.searchParams.set("sort", "level");
  else if (deltaSortDesc && hasDelta) u.searchParams.set("sort", "delta");
  else u.searchParams.delete("sort");
  const next = u.pathname + u.search + u.hash;
  if (next !== location.pathname + location.search + location.hash) history.replaceState(null, "", next);
}
/* «за неделю», «с прошлого обновления» - для подсказок у стрелок */
function periodPhrase() {
  const p = currentPeriod();
  return p ? p.label.charAt(0).toLowerCase() + p.label.slice(1) : "с прошлого обновления";
}

/* место: 1–3 - медаль (круг цвета металла), дальше - просто номер */
function rankCell(rank) {
  if (rank > 3) return '<span class="top100-rank-num">' + rank + "</span>";
  return '<span class="top100-medal top100-medal-' + rank + '" title="' + rank + ' место">' + rank + "</span>";
}

/* эмблемы группировок: один спрайт <symbol id="t100e-N"> на страницу, в строках - <use>.
   Каноничные эмблемы - из ui.js (window.__factionEmblem), для остальных - щиток цвета группировки с буквой */
function emblemSymbol(f) {
  const e = window.__factionEmblem && window.__factionEmblem(f.label);
  if (e && e.svg) return e.svg;
  const c = escAttr(f.color),
    ch = esc((f.label.replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase());
  return (
    '<path d="M7 3h50a3 3 0 0 1 3 3v34c0 14-12 24-28 30C16 64 4 54 4 40V6a3 3 0 0 1 3-3z" fill="#0b0f14" stroke="' +
    c +
    '" stroke-width="3.5" stroke-linejoin="round"/><path d="M5.8 4.8h52.4V13H5.8z" fill="' +
    c +
    '"/><text x="32" y="50" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="30" font-weight="600" fill="' +
    c +
    '">' +
    ch +
    "</text>"
  );
}
function renderEmblems() {
  const box = $("top100Emblems");
  if (!box || box.innerHTML || !FACTIONS.length) return;
  box.innerHTML =
    "<defs>" +
    FACTIONS.map((f, i) => '<symbol id="t100e-' + i + '" viewBox="0 0 64 72">' + emblemSymbol(f) + "</symbol>").join(
      ""
    ) +
    "</defs>";
}
const FACTION_INDEX = new Map(FACTIONS.map((f, i) => [f.key, i]));
const emblemMarkup = f =>
  f
    ? '<svg class="t100-emb" viewBox="0 0 64 72" aria-hidden="true"><use href="#t100e-' +
      FACTION_INDEX.get(f.key) +
      '"/></svg>'
    : '<span class="t100-emb t100-emb-none" aria-hidden="true"></span>';

/* изменение места за выбранный период (TOP100_CHANGES -> rank): данных может не быть */
function rankMoveMarkup(nick, tabKey) {
  const r = periodChanges().rank,
    d = r && r[tabKey];
  if (!d || !(nick in d)) return "";
  const v = d[nick];
  if (v === null) return '<i class="t100-move new" title="Не было в списке (' + periodPhrase() + ')">new</i>';
  if (!v) return "";
  return (
    '<i class="t100-move ' +
    (v > 0 ? "up" : "down") +
    '" title="Место (' +
    periodPhrase() +
    "): " +
    (v > 0 ? "+" : "") +
    v +
    '">' +
    (v > 0 ? "▲" : "▼") +
    Math.abs(v) +
    "</i>"
  );
}
/* прирост метрики за выбранный период (TOP100_CHANGES -> delta): плашка в своей колонке, без данных - прочерк */
const TREND_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l6-6 4 4 6-7"/></svg>';
const TREND_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8l6 6 4-4 6 7"/></svg>';
function metricDeltaMarkup(nick, tabKey) {
  const r = periodChanges().delta,
    d = r && r[tabKey],
    v = d && nick in d ? d[nick] : null;
  if (v === null || v === undefined)
    return '<span class="t100-delta none" title="Нет данных (' + escAttr(periodPhrase()) + ')">-</span>';
  if (!v) return '<span class="t100-delta same" title="Без изменений (' + escAttr(periodPhrase()) + ')">0</span>';
  return (
    '<span class="t100-delta ' +
    (v > 0 ? "up" : "down") +
    '" title="Прирост (' +
    escAttr(periodPhrase()) +
    ')">' +
    (v > 0 ? TREND_UP + "+" : TREND_DOWN + "−") +
    fmt(Math.abs(v)) +
    "</span>"
  );
}

/* «давно не заходил»: fetch-players.js ставит отметку, если игрок не заходил дольше OFFLINE_DAYS (5) дней */
const INACTIVE_TITLE = "не заходил в игру больше 5 дней";
const INACTIVE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
/* строка - отдельная стеклянная капсула (display: grid в top100-sort.css), поэтому роли таблицы прописаны явно.
   rank - реальное место. plain - без медалей и подсветки (при сортировке по уровню или приросту места вразброс) */
function top100RowMarkup(row, rank, plain, tabKey, hasDelta) {
  const [nick, level, value, inactive] = row;
  const podium = !plain && rank <= 3;
  const f = factionOf(nick);
  return (
    '<tr role="row" class="t100-row' +
    (podium ? " top100-podium top100-podium-" + rank : "") +
    (inactive ? " top100-inactive" : "") +
    '"' +
    (f ? ' style="--c:' + escAttr(f.color) + '"' : "") +
    (inactive ? ' title="' + INACTIVE_TITLE + '"' : "") +
    '><td role="cell" class="top100-rank"><div class="top100-rank-in">' +
    (plain ? '<span class="top100-rank-num">' + rank + "</span>" : rankCell(rank)) +
    rankMoveMarkup(nick, tabKey) +
    '</div></td><td role="cell" class="top100-nick">' +
    emblemMarkup(f) +
    '<button type="button" class="t100-player" data-t100-player="' +
    escAttr(nick) +
    '" title="Карточка игрока">' +
    esc(nick) +
    "</button>" +
    (inactive
      ? '<span class="t100-off" aria-hidden="true">' +
        INACTIVE_ICON +
        '</span><span class="sr-only">, ' +
        INACTIVE_TITLE +
        "</span>"
      : "") +
    '</td><td role="cell" class="t100-fac">' +
    (f
      ? esc(f.label)
      : '<span class="t100-fac-none" aria-hidden="true">-</span><span class="sr-only">без группировки</span>') +
    '</td><td role="cell" class="t100-lvl"><span title="Уровень">' +
    level +
    '</span></td><td role="cell" class="top100-value">' +
    fmt(value) +
    "</td>" +
    (hasDelta ? '<td role="cell" class="t100-dcell">' + metricDeltaMarkup(nick, tabKey) + "</td>" : "") +
    "</tr>"
  );
}

/* строки после поиска и фильтра; место = 5-й элемент, если в выгрузке был пропуск, иначе индекс+1 */
function top100Entries(tab) {
  const q = norm(top100Query).trim();
  return tab
    .data()
    .map((r, i) => ({ row: r, rank: r[4] || i + 1 }))
    .filter(e => {
      if (q && !norm(e.row[0]).includes(q)) return false;
      if (!top100Faction) return true;
      const f = factionOf(e.row[0]);
      return top100Faction === NO_FACTION ? !f : !!f && f.key === top100Faction;
    });
}

/* заголовок колонки с сортировкой: место (по умолчанию), уровень, прирост */
function sortTh(kind, label, active, title, cls) {
  return (
    '<th role="columnheader" class="top100-sort ' +
    cls +
    (active ? " active" : "") +
    '" data-top100-sort="' +
    kind +
    '" aria-sort="' +
    (active ? "descending" : "none") +
    '"><button type="button" class="t100-sort-btn" title="' +
    escAttr(title) +
    '">' +
    label +
    '<i aria-hidden="true">▼</i></button></th>'
  );
}
function top100TableMarkup(tab) {
  const entries = top100Entries(tab);
  const sorted = !!tab.sortLevel && levelSortDesc;
  /* сортировка по приросту работает там, где у раздела есть данные за выбранный период; нет прироста = 0 */
  const pd = periodChanges().delta,
    deltaMap = pd && pd[tab.key];
  const hasDelta = !!deltaMap && Object.keys(deltaMap).length > 0;
  const deltaSorted = hasDelta && deltaSortDesc;
  if (sorted) entries.sort((a, b) => b.row[1] - a.row[1] || a.rank - b.rank);
  else if (deltaSorted)
    entries.sort((a, b) => (deltaMap[b.row[0]] || 0) - (deltaMap[a.row[0]] || 0) || a.rank - b.rank);
  /* у колонки показателя сортировка «по месту» - обычный порядок, по умолчанию включена */
  const metricTh = sortTh("rank", tab.metric, !(sorted || deltaSorted), "Сортировать по месту", "top100-value");
  const levelTh = tab.sortLevel
    ? sortTh("level", "Ур.", sorted, "Сортировать по уровню", "t100-lvl")
    : '<th role="columnheader" class="t100-lvl">Ур.</th>';
  const deltaTh = hasDelta
    ? sortTh("delta", "Прирост", deltaSorted, "Сортировать по приросту (" + periodPhrase() + ")", "t100-dcell")
    : "";
  const body = entries.length
    ? entries.map(e => top100RowMarkup(e.row, e.rank, sorted || deltaSorted, tab.key, hasDelta)).join("")
    : '<tr role="row" class="t100-empty"><td role="cell" colspan="6">' +
      (top100Query.trim() || top100Faction
        ? "Никого не нашли. Попробуй другой ник или сбрось фильтр"
        : "Данных пока нет. Рейтинг появится после ближайшего обновления") +
      "</td></tr>";
  return (
    '<div class="t100-board' +
    (hasDelta ? "" : " t100-nodelta") +
    '" style="--accent:' +
    tab.accent +
    '"><table class="top100-table' +
    (tab.sortLevel ? " top100-sortable" : "") +
    '" role="table" aria-label="' +
    escAttr("Рейтинг: " + tab.label) +
    '"><thead role="rowgroup"><tr role="row" class="t100-head"><th role="columnheader" class="top100-rank">#</th><th role="columnheader" class="top100-nick">Сталкер</th><th role="columnheader" class="t100-fac">Группировка</th>' +
    levelTh +
    metricTh +
    deltaTh +
    '</tr></thead><tbody role="rowgroup">' +
    body +
    "</tbody></table></div>"
  );
}

/* в свёрнутом виде (телефон) заголовок фильтра показывает, что выбрано */
function factionCounts() {
  const rows = currentTab().data(),
    count = {};
  rows.forEach(r => {
    const f = factionOf(r[0]),
      k = f ? f.key : NO_FACTION;
    count[k] = (count[k] || 0) + 1;
  });
  return { rows: rows.length, count: count };
}
function renderFactionSummary() {
  const el = $("top100FactionSummary");
  if (!el) return;
  const { rows, count } = factionCounts(),
    cur = FACTIONS.find(f => f.key === top100Faction);
  el.textContent = cur
    ? cur.label + " " + (count[cur.key] || 0)
    : top100Faction === NO_FACTION
      ? "Прочие " + (count[NO_FACTION] || 0)
      : "Все " + rows;
}
let factionsExpanded = false;
function updateFiltersBadge() {
  const b = $("top100FiltersBadge");
  if (!b) return;
  const defPeriod = periodList()[0] ? periodList()[0].key : "last";
  const n = (top100Faction ? 1 : 0) + (top100Period && top100Period !== defPeriod ? 1 : 0);
  b.hidden = !n;
  b.textContent = n ? String(n) : "";
}
function renderFactions() {
  const { rows, count } = factionCounts();
  const chipIcon = (key, color) => {
    if (!key) return "";
    if (key === NO_FACTION) {
      return window.__factionPatch ? window.__factionPatch("", color, "t100-chip-emb") : "";
    }
    const idx = FACTION_INDEX.get(key);
    if (idx !== undefined) {
      return '<svg class="t100-chip-emb" viewBox="0 0 64 72" aria-hidden="true"><use href="#t100e-' + idx + '"/></svg>';
    }
    return window.__factionPatch ? window.__factionPatch(key, color, "t100-chip-emb") : "";
  };
  const chip = (key, label, color, n, extra) =>
    '<button type="button" class="t100-chip' +
    (top100Faction === key ? " active" : "") +
    (extra ? " t100-chip-extra" : "") +
    '" data-t100-faction="' +
    escAttr(key) +
    '" style="--f:' +
    escAttr(color) +
    '" aria-pressed="' +
    (top100Faction === key) +
    '">' +
    chipIcon(key, color) +
    esc(label) +
    "<small>" +
    n +
    "</small></button>";
  const list = FACTIONS.map((f, i) => ({ f: f, i: i, n: count[f.key] || 0 }))
    /* пустые отряды не показываем (кроме выбранного, чтобы его можно было снять) */
    .filter(x => x.n > 0 || top100Faction === x.f.key)
    .sort((a, b) => b.n - a.n || a.i - b.i);
  const TOP_VISIBLE = 6;
  let extraCount = 0;
  const chipsHtml = list
    .map((x, idx) => {
      const extra = idx >= TOP_VISIBLE && top100Faction !== x.f.key;
      if (extra) extraCount++;
      return chip(x.f.key, x.f.label, x.f.color, x.n, extra);
    })
    .join("");
  const box = $("top100Factions");
  box.classList.toggle("expanded", factionsExpanded);
  box.innerHTML =
    chip("", "Все", "#54bfff", rows, false) +
    chipsHtml +
    (count[NO_FACTION] || top100Faction === NO_FACTION
      ? chip(NO_FACTION, "Прочие", "#8196a9", count[NO_FACTION] || 0, false)
      : "") +
    (extraCount
      ? '<button type="button" class="t100-chips-more" id="top100FactionsMore" aria-expanded="' +
        (factionsExpanded ? "true" : "false") +
        '">' +
        (factionsExpanded ? "Скрыть ▴" : "Ещё " + extraCount + " ▾") +
        "</button>"
      : "");
  renderFactionSummary();
  updateFiltersBadge();
}

/* иконки вкладок (ключи как в TOP100_TABS) */
const TAB_ICONS = {
  reputation: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  bosses:
    '<path d="M12 3c-4.4 0-8 3.2-8 7.3 0 2.4 1.2 4.4 3 5.7V20h3v-2h4v2h3v-4c1.8-1.3 3-3.3 3-5.7C20 6.2 16.4 3 12 3zm-3 9.5a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zm6 0a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6z"/>',
  stashes: '<path d="M3 8l9-4 9 4v9l-9 4-9-4zm9 1.8L6.2 7.3 12 5l5.8 2.3z"/>',
  talents: '<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>',
  collections: '<path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z"/>',
  expeditions: '<path d="M9 4l6 2 5-2v16l-5 2-6-2-5 2V6zm0 2.2v11.6l6 2V8.2z"/>',
  defense: '<path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/>',
  training: '<path d="M4 19h3.4V11H4zm6.3 0h3.4V5h-3.4zm6.3 0H20v-6h-3.4z"/>'
};
let tabsRendered = false;
function renderTop100Tabs() {
  $("top100Tabs").innerHTML = TOP100_TABS.map(
    t =>
      '<button type="button" class="t100-mtab' +
      (t.key === currentTop100Tab ? " active" : "") +
      '" role="tab" aria-selected="' +
      (t.key === currentTop100Tab) +
      '" aria-controls="top100TableWrap" tabindex="' +
      (t.key === currentTop100Tab ? 0 : -1) +
      '" data-top100-tab="' +
      t.key +
      '" style="--accent:' +
      t.accent +
      '">' +
      (TAB_ICONS[t.key] ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + TAB_ICONS[t.key] + "</svg>" : "") +
      t.label +
      "</button>"
  ).join("");
  /* при загрузке активная вкладка сразу на месте, при смене раздела - плавно */
  centerActiveTab(tabsRendered);
  tabsRendered = true;
}
/* вкладки на телефоне идут одной строкой: показываем, что строку можно прокрутить, и держим активную на виду. */
function updateTabsFade() {
  const t = $("top100Tabs");
  if (!t || typeof t.scrollWidth !== "number") return;
  const max = t.scrollWidth - t.clientWidth;
  t.classList.toggle("fade-l", t.scrollLeft > 2);
  t.classList.toggle("fade-r", max > 2 && t.scrollLeft < max - 2);
}
function centerActiveTab(smooth) {
  const t = $("top100Tabs");
  if (!t || typeof t.scrollWidth !== "number") return;
  const a = t.querySelector(".t100-mtab.active");
  if (a && t.scrollWidth > t.clientWidth) {
    const left =
      t.scrollLeft +
      a.getBoundingClientRect().left -
      t.getBoundingClientRect().left -
      (t.clientWidth - a.offsetWidth) / 2;
    if (smooth && t.scrollTo) t.scrollTo({ left, behavior: "smooth" });
    else t.scrollLeft = left;
  }
  updateTabsFade();
}
function renderTop100Table() {
  const entries = top100Entries(currentTab());
  $("top100TableWrap").innerHTML = top100TableMarkup(currentTab());
  /* поиск и фильтр меняют таблицу без перезагрузки - сообщаем результат экранному диктору */
  const status = $("top100Results");
  if (status)
    status.textContent =
      top100Query.trim() || top100Faction ? (entries.length ? "Найдено: " + entries.length : "Никого не нашли") : "";
  syncUrl();
}

/* кнопки периодов и подпись, за какие именно даты показаны изменения. */
function renderPeriod() {
  const box = $("top100Period"),
    btns = $("top100PeriodBtns"),
    range = $("top100PeriodRange");
  if (!box || !btns || !range) return;
  const list = periodList(),
    cur = currentPeriod();
  box.hidden = !cur;
  if (!cur) return;
  /* один период - выбирать не из чего: кнопку и «Изменения:» не показываем, остаётся только подпись с датами */
  const single = list.length < 2;
  btns.hidden = single;
  const title = box.querySelector(".t100-period-title");
  if (title) title.hidden = single;
  box.classList.toggle("single", single);
  btns.innerHTML = list
    .map(
      p =>
        '<button type="button" class="t100-pbtn' +
        (p === cur ? " active" : "") +
        '" data-t100-period="' +
        esc(p.key) +
        '" aria-pressed="' +
        (p === cur) +
        '">' +
        esc(p.label) +
        "</button>"
    )
    .join("");
  const to = window.TOP100_UPDATED ? String(window.TOP100_UPDATED).slice(0, 16) : "";
  range.innerHTML = cur.from
    ? "Показаны изменения с <b>" +
      esc(cur.from) +
      "</b>" +
      (to ? " по <b>" + esc(to) + "</b>" : "") +
      (cur.partial ? "<small>Данных за полный период пока нет: считаем с самой ранней сохранённой даты</small>" : "")
    : "Показаны изменения <b>" + esc(cur.label.toLowerCase()) + "</b>";
  /* коротко: «05.10 15:20 → 19:29», полная фраза - в подсказке и для экранного диктора */
  /* в подсказке две строки: период и, если он неполный, пояснение (textContent склеил бы их без пробела) */
  const full = cur.from
    ? "Показаны изменения с " +
      cur.from +
      (to ? " по " + to : "") +
      (cur.partial ? "\n* Данных за полный период пока нет: считаем с самой ранней сохранённой даты" : "")
    : range.textContent;
  range.title = full;
  range.setAttribute("aria-label", full.replace("\n* ", ". "));
  if (cur.from) {
    const f = shortStamp(cur.from),
      t = to ? shortStamp(to) : null;
    range.innerHTML =
      (t && f.day === t.day
        ? esc(f.day) + " <b>" + esc(f.time) + "</b> → <b>" + esc(t.time) + "</b>"
        : "<b>" + esc(f.day + " " + f.time) + "</b>" + (t ? " → <b>" + esc(t.day + " " + t.time) + "</b>" : "")) +
      (cur.partial ? '<i class="t100-partial" aria-hidden="true">*</i>' : "");
  } else range.innerHTML = "<b>" + esc(cur.label) + "</b>";
}
/* «05.10.2026 15:20(:52)» → {day:"05.10", time:"15:20"} */
function shortStamp(s) {
  const m = String(s).match(/^(\d\d\.\d\d)\.\d{4}\s+(\d\d:\d\d)/);
  return m ? { day: m[1], time: m[2] } : { day: String(s), time: "" };
}

/* сводка в шапке: лидер, лучший рост за период, порог входа в сотню и время обновления (МСК) */
const MONTHS = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря"
];
function statTile(cls, label, main, sub, title) {
  return (
    '<div class="t100-stat ' +
    cls +
    '"' +
    (title ? ' title="' + escAttr(title) + '"' : "") +
    "><small>" +
    label +
    "</small><b>" +
    main +
    "</b><span>" +
    sub +
    "</span></div>"
  );
}
const statNick = nick =>
  '<button type="button" class="t100-stat-nick" data-t100-player="' +
  escAttr(nick) +
  '" title="Карточка игрока: ' +
  escAttr(nick) +
  '">' +
  esc(nick) +
  "</button>";
function renderStats() {
  const box = $("top100Stats");
  if (!box) return;
  const tab = currentTab(),
    rows = tab.data() || [];
  if (!rows.length) {
    box.innerHTML = "";
    return;
  }
  const lead = rows[0],
    last = rows[rows.length - 1],
    lastRank = last[4] || rows.length;
  /* лучший прирост за выбранный период - среди строк, которые сейчас видны (поиск и отряд) */
  const pd = periodChanges().delta,
    dm = (pd && pd[tab.key]) || {};
  let best = null;
  top100Entries(tab).forEach(e => {
    const nick = e.row[0];
    if (dm[nick] > 0 && (!best || dm[nick] > dm[best])) best = nick;
  });
  const p = currentPeriod(),
    growLabel = p ? "Рост " + p.label.charAt(0).toLowerCase() + p.label.slice(1) : "Рост";
  const upd = String(window.TOP100_UPDATED || ""),
    m = upd.match(/^(\d\d)\.(\d\d)\.\d{4}\s+(\d\d:\d\d)/);
  box.innerHTML =
    statTile("lead", "Лидер", statNick(lead[0]), fmt(lead[2]) + " · " + esc(tab.metric.toLowerCase())) +
    (best
      ? statTile("grow", growLabel, "+" + fmt(dm[best]), statNick(best))
      : statTile("grow", growLabel, "-", "пока без изменений")) +
    statTile("gate", "Порог входа", fmt(last[2]), lastRank + "-е место") +
    (m
      ? statTile("time", "Обновлено", m[3], +m[1] + " " + MONTHS[+m[2] - 1], "Обновлено: " + upd + " (МСК)")
      : upd
        ? statTile("time", "Обновлено", esc(upd), "МСК")
        : "");
}

const SHELL_HTML =
  '<div class="t100-tools"><label class="t100-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="top100Search" type="search" placeholder="Найти ник" autocomplete="off" aria-label="Поиск по нику"></label>' +
  '<button type="button" class="t100-filters-toggle" id="top100FiltersToggle" aria-expanded="false" aria-controls="top100ToolsDrawer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>Фильтры</span><b class="t100-filters-badge" id="top100FiltersBadge" hidden></b><svg class="t100-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>' +
  '<div class="t100-tools-drawer" id="top100ToolsDrawer">' +
  '<div class="t100-period" id="top100Period" role="group" aria-label="За какой период показывать изменения" hidden><span class="t100-period-title">Изменения</span><p class="t100-period-range" id="top100PeriodRange" role="status" aria-live="polite"></p><div class="t100-period-btns" id="top100PeriodBtns"></div></div>' +
  '<button type="button" class="t100-factions-toggle" id="top100FactionsToggle" aria-expanded="false" aria-controls="top100Factions">Отряды: <b id="top100FactionSummary">Все</b><svg class="t100-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>' +
  '<div class="t100-factions" id="top100Factions"></div></div></div>';
let shellReady = false;
function ensureShell() {
  if (shellReady) return;
  shellReady = true;
  if (!$("top100Search")) $("top100Tabs").insertAdjacentHTML("afterend", SHELL_HTML);
  /* на старой странице без статуса поиска добавляем его после таблицы */
  if (!$("top100Results")) {
    const wrap = $("top100TableWrap");
    if (wrap)
      wrap.insertAdjacentHTML(
        "afterend",
        '<p class="sr-only" id="top100Results" role="status" aria-live="polite"></p>'
      );
  }
  $("top100Search").addEventListener("input", e => {
    top100Query = e.target.value;
    renderTop100Table();
  });
}
function renderTop100() {
  ensureShell();
  renderEmblems();
  renderTop100Tabs();
  renderStats();
  renderPeriod();
  renderFactions();
  renderTop100Table();
}

function toggleSort(kind, refocus) {
  if (kind === "rank") {
    levelSortDesc = false;
    deltaSortDesc = false;
  } else if (kind === "delta") {
    deltaSortDesc = !deltaSortDesc;
    levelSortDesc = false;
  } else {
    levelSortDesc = !levelSortDesc;
    deltaSortDesc = false;
  }
  renderTop100Table();
  if (refocus) {
    const btn = document.querySelector('[data-top100-sort="' + kind + '"] .t100-sort-btn');
    if (btn) btn.focus();
  }
}

document.addEventListener("click", e => {
  const sort = e.target.closest("[data-top100-sort]");
  if (sort) {
    /* Enter и пробел на кнопке дают click с detail = 0 - вернём фокус после перерисовки */
    toggleSort(sort.dataset.top100Sort, e.detail === 0);
    return;
  }
  /* смена периода: пересчитываются стрелки и прирост, вкладка, поиск и фильтр остаются */
  const per = e.target.closest("[data-t100-period]");
  if (per) {
    top100Period = per.dataset.t100Period;
    try {
      localStorage.setItem(TOP100_PERIOD_KEY, top100Period);
    } catch {}
    renderPeriod();
    renderStats();
    renderTop100Table();
    updateFiltersBadge();
    const again = document.querySelector('[data-t100-period="' + top100Period + '"]');
    if (again) again.focus();
    return;
  }
  const filtersBtn = e.target.closest("#top100FiltersToggle");
  if (filtersBtn) {
    const drawer = $("top100ToolsDrawer"),
      open = drawer && drawer.classList.toggle("open");
    filtersBtn.setAttribute("aria-expanded", open ? "true" : "false");
    return;
  }
  const moreBtn = e.target.closest("#top100FactionsMore");
  if (moreBtn) {
    factionsExpanded = !factionsExpanded;
    renderFactions();
    const again = $("top100FactionsMore");
    if (again) again.focus();
    return;
  }
  /* на телефоне список отрядов открывается по кнопке */
  const toggle = e.target.closest("#top100FactionsToggle");
  if (toggle) {
    const list = $("top100Factions"),
      open = list && list.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    return;
  }
  const chip = e.target.closest("[data-t100-faction]");
  if (chip) {
    const v = chip.dataset.t100Faction;
    top100Faction = v && top100Faction === v ? "" : v;
    renderFactions();
    renderTop100Table();
    /* после выбора отряда список прячется, чтобы сразу был виден рейтинг */
    const list = $("top100Factions"),
      btn = $("top100FactionsToggle");
    if (list && window.matchMedia && window.matchMedia("(max-width:760px)").matches) {
      list.classList.remove("open");
      if (btn) btn.setAttribute("aria-expanded", "false");
    }
    return;
  }
  const btn = e.target.closest("[data-top100-tab]");
  if (!btn) return;
  /* смена раздела сразу без View Transition: иначе снимок 100 строк с backdrop-filter мигает полупрозрачностью */
  currentTop100Tab = btn.dataset.top100Tab;
  levelSortDesc = false;
  deltaSortDesc = false; // сортировка не переносится на другую вкладку
  try {
    localStorage.setItem(TOP100_TAB_KEY, currentTop100Tab);
  } catch {}
  renderTop100();
});
renderTop100();
{
  const t = $("top100Tabs");
  if (t && typeof window.addEventListener === "function") {
    t.addEventListener("scroll", updateTabsFade, { passive: true });
    window.addEventListener("resize", updateTabsFade);
  }
}

/* шапка таблицы прилипает ровно под шапкой сайта: её высота разная на телефоне и компьютере */
{
  const header = typeof document.querySelector === "function" ? document.querySelector(".site-header") : null;
  const syncHead = () => {
    const h = header && header.getBoundingClientRect ? Math.round(header.getBoundingClientRect().height) : 0;
    if (h > 0) document.documentElement.style.setProperty("--t100-head", h + "px");
  };
  if (header && typeof window.addEventListener === "function") {
    syncHead();
    window.addEventListener("resize", syncHead);
  }
}
