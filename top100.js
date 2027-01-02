/* Топ-100: сцена с тройкой лидеров, рейтинги, сортировка, периоды, фильтры и дорожка 1-100. */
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

/* эмблемы группировок: один спрайт <symbol id="t100e-N"> на страницу, в строках - <use>.
   Каноничные эмблемы - из ui.js (window.__factionEmblem), для остальных - щиток цвета группировки с буквой */
function emblemSymbol(f) {
  const e = window.__factionEmblem && window.__factionEmblem(f.label);
  if (e && e.svg) return e.svg;
  const c = escAttr(f.color),
    ch = esc((f.label.normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase());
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
  if (v === null) return '<i class="t100-move new" title="Не было в списке (' + periodPhrase() + ')">новый</i>';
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
/* прирост метрики за выбранный период (TOP100_CHANGES -> delta): плашка в своей колонке, без данных - прочерк.
   Нули в данных пропущены: игрока нет в delta, но он был в списке (rank не null) - значит, прирост 0 */
const TREND_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l6-6 4 4 6-7"/></svg>';
const TREND_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8l6 6 4-4 6 7"/></svg>';
function metricDeltaMarkup(nick, tabKey) {
  const ch = periodChanges(),
    d = ch.delta && ch.delta[tabKey],
    r = ch.rank && ch.rank[tabKey],
    v = d && nick in d ? d[nick] : d && r && r[nick] !== null ? 0 : null;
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
/* строка таблицы (display: grid в top100-sort.css, поэтому роли прописаны явно). rank - реальное место.
   inScene - тройка лидеров уже стоит в сцене наверху: в обычном порядке её строки не повторяем.
   --p - доля от показателя лидера: до неё светится черта под строкой */
function top100RowMarkup(row, rank, inScene, tabKey, hasDelta, lead) {
  const [nick, level, value, inactive] = row;
  const f = factionOf(nick);
  return (
    '<tr role="row" data-rank="' +
    rank +
    '" class="t100-row' +
    (rank <= 10 ? " t100-near" : "") +
    (inScene && rank <= 3 ? " t100-in-scene" : "") +
    (inactive ? " top100-inactive" : "") +
    '" style="--p:' +
    (lead > 0 ? Math.max(0, Math.min(100, (value / lead) * 100)).toFixed(1) : 0) +
    '%"' +
    (inactive ? ' title="' + INACTIVE_TITLE + '"' : "") +
    '><td role="cell" class="top100-rank"><span class="top100-rank-num">' +
    rank +
    "</span>" +
    rankMoveMarkup(nick, tabKey) +
    '</td><td role="cell" class="top100-nick">' +
    emblemMarkup(f) +
    playerButton(nick) +
    (inactive
      ? '<span class="t100-off" aria-hidden="true">' +
        INACTIVE_ICON +
        '</span><span class="sr-only">, ' +
        INACTIVE_TITLE +
        "</span>"
      : "") +
    '</td><td role="cell" class="t100-fac">' +
    (f ? esc(f.label) : "без группировки") +
    '</td><td role="cell" class="t100-lvl"><small>ур.</small> ' +
    level +
    '</td><td role="cell" class="top100-value">' +
    fmt(value) +
    "</td>" +
    (hasDelta ? '<td role="cell" class="t100-dcell">' + metricDeltaMarkup(nick, tabKey) + "</td>" : "") +
    "</tr>"
  );
}
const playerButton = nick =>
  '<button type="button" class="t100-player" data-t100-player="' +
  escAttr(nick) +
  '" title="Карточка игрока">' +
  esc(nick) +
  "</button>";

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
  const metricTh = sortTh("rank", esc(tab.metric), !(sorted || deltaSorted), "Сортировать по месту", "top100-value");
  const levelTh = tab.sortLevel
    ? sortTh("level", "Уровень", sorted, "Сортировать по уровню", "t100-lvl")
    : '<th role="columnheader" class="t100-lvl">Уровень</th>';
  const deltaTh = hasDelta
    ? sortTh("delta", "Прирост", deltaSorted, "Сортировать по приросту (" + periodPhrase() + ")", "t100-dcell")
    : "";
  const plain = !sorted && !deltaSorted && !top100Query.trim() && !top100Faction;
  const lead = (tab.data()[0] || [])[2] || 0;
  const body = entries.length
    ? entries.map(e => top100RowMarkup(e.row, e.rank, plain, tab.key, hasDelta, lead)).join("")
    : '<tr role="row" class="t100-empty"><td role="cell" colspan="6"><b>Никого не нашли</b>Проверьте ник или уберите фильтр<button type="button" data-t100-reset>Показать всю сотню</button></td></tr>';
  return (
    '<div class="t100-board' +
    (hasDelta ? "" : " t100-nodelta") +
    '"><table class="top100-table' +
    (tab.sortLevel ? " top100-sortable" : "") +
    '" role="table" aria-label="' +
    escAttr("Рейтинг: " + tab.label) +
    '"><thead role="rowgroup"><tr role="row" class="t100-head"><th role="columnheader" class="top100-rank">Место</th><th role="columnheader" class="top100-nick">Сталкер</th><th role="columnheader" class="t100-fac">Группировка</th>' +
    levelTh +
    metricTh +
    deltaTh +
    '</tr></thead><tbody role="rowgroup">' +
    body +
    "</tbody></table></div>"
  );
}

/* кнопка фильтра показывает, что выбрано; сами группировки - в списке под ней */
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
  const { count } = factionCounts(),
    cur = FACTIONS.find(f => f.key === top100Faction);
  el.textContent = cur
    ? cur.label + ", " + (count[cur.key] || 0)
    : top100Faction === NO_FACTION
      ? "Без группировки, " + (count[NO_FACTION] || 0)
      : "Все группировки";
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
  const chip = (key, label, color, n) =>
    '<button type="button" class="t100-chip' +
    (top100Faction === key ? " active" : "") +
    '" data-t100-faction="' +
    escAttr(key) +
    '" style="--f:' +
    escAttr(color) +
    '" aria-pressed="' +
    (top100Faction === key) +
    '">' +
    chipIcon(key, color) +
    "<span>" +
    esc(label) +
    "</span><small>" +
    n +
    "</small></button>";
  const list = FACTIONS.map((f, i) => ({ f: f, i: i, n: count[f.key] || 0 }))
    /* пустые отряды не показываем (кроме выбранного, чтобы его можно было снять) */
    .filter(x => x.n > 0 || top100Faction === x.f.key)
    .sort((a, b) => b.n - a.n || a.i - b.i);
  $("top100Factions").innerHTML =
    chip("", "Все группировки", "#93a1b0", rows) +
    list.map(x => chip(x.f.key, x.f.label, x.f.color, x.n)).join("") +
    (count[NO_FACTION] || top100Faction === NO_FACTION
      ? chip(NO_FACTION, "Без группировки", "#93a1b0", count[NO_FACTION] || 0)
      : "");
  renderFactionSummary();
}
/* список группировок открывается под кнопкой; закрывается выбором, Esc и нажатием мимо */
function openFactions(open) {
  const list = $("top100Factions"),
    btn = $("top100FactionsToggle");
  if (!list || !btn) return;
  list.classList.toggle("open", open);
  btn.setAttribute("aria-expanded", open ? "true" : "false");
}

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
      '"><span>' +
      t.label +
      "</span>" +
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
  renderMe();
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
/* тройка лидеров: имя и показатель над фигурой сталкера, первый - ближе всех к нам */
function leaderMarkup(row, i, tabKey, hasDelta) {
  const rank = row[4] || i + 1,
    nick = row[0],
    f = factionOf(nick);
  return (
    '<li class="t100-lead t100-lead-' +
    (i + 1) +
    (row[3] ? " top100-inactive" : "") +
    '" data-t100-lead="' +
    escAttr(nick) +
    '"><div class="t100-lead-text"><span class="t100-lead-rank">' +
    rank +
    '</span><span class="t100-lead-nick">' +
    emblemMarkup(f) +
    playerButton(nick) +
    "</span><strong>" +
    fmt(row[2]) +
    '</strong><span class="t100-lead-sub">' +
    (hasDelta ? metricDeltaMarkup(nick, tabKey) : "") +
    rankMoveMarkup(nick, tabKey) +
    "<small>ур. " +
    row[1] +
    "</small></span></div><i></i></li>"
  );
}
const fact = (label, main, sub, title) =>
  "<div" +
  (title ? ' title="' + escAttr(title) + '"' : "") +
  "><dt>" +
  label +
  "</dt><dd><b>" +
  main +
  "</b> " +
  sub +
  "</dd></div>";
function renderStats() {
  const box = $("top100Stats");
  if (!box) return;
  const tab = currentTab(),
    rows = tab.data() || [];
  if (!rows.length) {
    box.innerHTML = "";
    return;
  }
  const last = rows[rows.length - 1],
    lastRank = last[4] || rows.length;
  /* лучший прирост за выбранный период - среди всей сотни */
  const pd = periodChanges().delta,
    dm = (pd && pd[tab.key]) || {},
    hasDelta = Object.keys(dm).length > 0;
  let best = null;
  rows.forEach(r => {
    if (dm[r[0]] > 0 && (!best || dm[r[0]] > dm[best])) best = r[0];
  });
  const upd = String(window.TOP100_UPDATED || ""),
    m = upd.match(/^(\d\d)\.(\d\d)\.\d{4}\s+(\d\d:\d\d)/);
  box.innerHTML =
    '<ol class="t100-leaders">' +
    rows
      .slice(0, 3)
      .map((r, i) => leaderMarkup(r, i, tab.key, hasDelta))
      .join("") +
    '</ol><dl class="t100-facts">' +
    fact("Порог входа", fmt(last[2]), lastRank + "-е место") +
    (best ? fact("Больше всех " + periodPhrase(), "+" + fmt(dm[best]), playerButton(best)) : "") +
    (upd
      ? fact("Обновлено", m ? m[3] : esc(upd), m ? +m[1] + " " + MONTHS[+m[2] - 1] : "", "Время московское: " + upd)
      : "") +
    "</dl>";
}

/* «Моё место» рисует my-place.js; здесь - чего не хватает до соседа сверху и сколько прибавилось */
let meRun = 0;
function renderMe() {
  const note = $("top100MeNote"),
    zp = window.ZonePlayers;
  if (!note || !zp || !zp.getMe) return;
  const run = ++meRun,
    me = zp.getMe(),
    tab = currentTab(),
    rows = tab.data() || [];
  const show = text => {
    note.hidden = !text;
    note.innerHTML = text;
  };
  document.querySelectorAll("[data-t100-lead]").forEach(el => {
    el.classList.toggle("is-me", !!me && el.dataset.t100Lead === me.n);
  });
  renderRail();
  if (!me) return show("");
  const i = rows.findIndex(r => r[0] === me.n);
  if (i >= 0) {
    const d = (periodChanges().delta || {})[tab.key],
      grow = d && d[me.n] > 0 ? "<b>+" + fmt(d[me.n]) + "</b> " + esc(periodPhrase()) : "";
    const up = rows[i - 1],
      down = rows[i + 1],
      gap = up
        ? "До " + (up[4] || i) + "-го места <b>" + fmt(up[2] - rows[i][2]) + "</b>"
        : down
          ? "Отрыв от второго <b>" + fmt(rows[i][2] - down[2]) + "</b>"
          : "";
    return show([grow, gap].filter(Boolean).join(". "));
  }
  show("");
  zp.load()
    .then(data => {
      if (run !== meRun) return;
      const id = me.id || (data.idByNick && data.idByNick[me.n]),
        p = id && data.players[id],
        k = data.metrics.indexOf(tab.key),
        last = rows[rows.length - 1];
      if (!p || k < 0 || !last) return;
      const gap = last[2] - p.v[k];
      show(
        (p.r[k] ? "Вы на " + fmt(p.r[k]) + "-м месте" : "Вас пока нет в рейтинге") +
          (gap > 0 ? ". До сотни <b>" + fmt(gap) + "</b>" : "")
      );
    })
    .catch(() => {});
}

/* дорожка сбоку: вся сотня одной чертой, бегунок - место на экране, огонёк - вы. Бегунок можно тянуть.
   Нужна только в обычном порядке: после поиска и сортировки места идут вразброс */
const railRows = () => [...document.querySelectorAll("#top100TableWrap tr[data-rank]")];
function renderRail() {
  const rail = $("top100Rail");
  if (!rail || !rail.querySelector || typeof window.addEventListener !== "function") return;
  const plain = !levelSortDesc && !deltaSortDesc && !top100Query.trim() && !top100Faction,
    rows = currentTab().data() || [],
    top = rows.length ? rows[rows.length - 1][4] || rows.length : 0;
  rail.hidden = !plain || top < 20;
  if (rail.hidden) return;
  const at = n => (((n - 1) / (top - 1)) * 100).toFixed(2) + "%",
    me = window.ZonePlayers && window.ZonePlayers.getMe && window.ZonePlayers.getMe(),
    mine = me ? rows.findIndex(r => r[0] === me.n) : -1,
    marks = [1];
  for (let n = 10; n <= top; n += 10) marks.push(n);
  rail.dataset.top = top;
  rail.innerHTML =
    '<div class="t100-rail-line">' +
    marks
      .map(
        n => '<button type="button" tabindex="-1" data-rail="' + n + '" style="top:' + at(n) + '">' + n + "</button>"
      )
      .join("") +
    (mine >= 0
      ? '<button type="button" tabindex="-1" class="t100-rail-me" data-rail="' +
        (rows[mine][4] || mine + 1) +
        '" style="top:' +
        at(rows[mine][4] || mine + 1) +
        '" title="Вы здесь">вы</button>'
      : "") +
    '<span class="t100-rail-thumb" id="top100RailThumb"><b></b></span></div>';
  syncRail();
}
/* строка, которая сейчас на середине экрана */
function syncRail() {
  const rail = $("top100Rail"),
    thumb = $("top100RailThumb"),
    wrap = $("top100TableWrap"),
    head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--t100-head")) || 76;
  /* подложка под шапкой таблицы нужна, только когда она прилипла */
  if (wrap && wrap.firstChild && wrap.firstChild.classList)
    wrap.firstChild.classList.toggle("stuck", wrap.getBoundingClientRect().top <= head);
  if (!rail || rail.hidden || !thumb) return;
  const box = wrap.getBoundingClientRect(),
    mid = window.innerHeight * 0.5;
  rail.classList.toggle("on", box.top < mid && box.bottom > mid);
  if (rail.classList.contains("drag")) return;
  const rows = railRows().filter(r => r.offsetHeight);
  let lo = 0,
    hi = rows.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (rows[m].getBoundingClientRect().bottom < mid) lo = m + 1;
    else hi = m;
  }
  if (rows[lo]) setThumb(+rows[lo].dataset.rank);
}
function setThumb(n) {
  const thumb = $("top100RailThumb"),
    top = +$("top100Rail").dataset.top;
  thumb.style.top = ((n - 1) / (top - 1)) * 100 + "%";
  thumb.firstChild.textContent = n;
}
function goToRank(n, smooth) {
  const row = railRows().find(r => +r.dataset.rank >= n && r.offsetHeight),
    calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = document.querySelector(".t100-scene");
  (n <= 3 && scene ? scene : row || scene).scrollIntoView({
    block: n <= 3 ? "start" : "center",
    behavior: smooth && !calm ? "smooth" : "auto"
  });
}

/* лидеры занимают почти весь экран: чтобы найденное не осталось под его краем, подводим страницу к поиску */
function showFound() {
  const tools = document.querySelector(".t100-tools"),
    calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!tools || tools.getBoundingClientRect().top < window.innerHeight * 0.4) return;
  tools.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}

let shellReady = false;
function ensureShell() {
  if (shellReady) return;
  shellReady = true;
  $("top100Search").addEventListener("input", e => {
    top100Query = e.target.value;
    renderTop100Table();
    if (top100Query.trim()) showFound();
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
    const again = document.querySelector('[data-t100-period="' + top100Period + '"]');
    if (again) again.focus();
    return;
  }
  if (e.target.closest("[data-t100-reset]")) {
    top100Query = "";
    top100Faction = "";
    $("top100Search").value = "";
    renderFactions();
    renderTop100Table();
    $("top100Search").focus();
    return;
  }
  if (e.target.closest("#top100FactionsToggle")) {
    openFactions(!$("top100Factions").classList.contains("open"));
    return;
  }
  if (!e.target.closest("#top100Factions")) openFactions(false);
  const railTo = e.target.closest("[data-rail]");
  if (railTo) {
    goToRank(+railTo.dataset.rail, true);
    return;
  }
  /* «К моему месту», когда вы в тройке: ваша строка стоит в сцене, а не в таблице */
  if (e.target.closest('[data-mp="go"]')) {
    const mine = document.querySelector(".t100-lead.is-me");
    if (mine && document.querySelector(".t100-row.t100-in-scene.mp-me")) {
      goToRank(1, true);
      mine.classList.remove("mp-flash");
      void mine.offsetWidth;
      mine.classList.add("mp-flash");
    }
    return;
  }
  const chip = e.target.closest("[data-t100-faction]");
  if (chip) {
    const v = chip.dataset.t100Faction;
    top100Faction = v && top100Faction === v ? "" : v;
    renderFactions();
    renderTop100Table();
    const typed = e.detail === 0;
    openFactions(false);
    if (typed) $("top100FactionsToggle").focus({ preventScroll: true });
    if (top100Faction) showFound();
    return;
  }
  const btn = e.target.closest("[data-top100-tab]");
  if (!btn) return;
  /* смена раздела сразу, без View Transition: снимок ста строк на телефоне заметно тормозит */
  currentTop100Tab = btn.dataset.top100Tab;
  levelSortDesc = false;
  deltaSortDesc = false; // сортировка не переносится на другую вкладку
  try {
    localStorage.setItem(TOP100_TAB_KEY, currentTop100Tab);
  } catch {}
  renderTop100();
});
renderTop100();
if (typeof window.addEventListener === "function") {
  /* zone-players.js и my-place.js подключены после этого файла */
  document.addEventListener("DOMContentLoaded", renderMe);
  document.addEventListener("zone:me", renderMe);
  document.addEventListener("keydown", e => {
    const list = $("top100Factions");
    if (e.key !== "Escape" || !list || !list.classList.contains("open")) return;
    openFactions(false);
    $("top100FactionsToggle").focus();
  });
  let queued = false;
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      syncRail();
    });
  };
  window.addEventListener("scroll", later, { passive: true });
  window.addEventListener("resize", later);
  const rail = $("top100Rail");
  rail.addEventListener("pointerdown", e => {
    if (!e.target.closest(".t100-rail-thumb")) return;
    e.preventDefault();
    const line = rail.querySelector(".t100-rail-line").getBoundingClientRect(),
      top = +rail.dataset.top;
    rail.setPointerCapture(e.pointerId);
    rail.classList.add("drag");
    const move = ev => {
      const n = Math.round(1 + Math.max(0, Math.min(1, (ev.clientY - line.top) / line.height)) * (top - 1));
      setThumb(n);
      goToRank(Math.max(4, n), false);
    };
    const stop = () => {
      rail.classList.remove("drag");
      rail.removeEventListener("pointermove", move);
      later();
    };
    rail.addEventListener("pointermove", move);
    rail.addEventListener("pointerup", stop, { once: true });
    rail.addEventListener("pointercancel", stop, { once: true });
  });
}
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
