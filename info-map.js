/* Карта Зоны на странице «Информация». Одна панель: список точек -> карточка точки -> маршрут через несколько точек.
   Землю, декорации и значки берём из игры (assets/map), расчёты - в zone-map-core.js. */
(function () {
  "use strict";

  const root = document.getElementById("mapRoot");
  const C = typeof ZoneMapCore !== "undefined" ? ZoneMapCore : null;
  const RAW = typeof ZONE_MAP_DATA !== "undefined" ? ZONE_MAP_DATA : null;
  if (!root || !C || !RAW) return;

  const DATA = C.unpackData(RAW);
  const SCENE = typeof ZONE_MAP_SCENE !== "undefined" ? ZONE_MAP_SCENE : null;
  const KINDS = C.ACTIVITY_KINDS;
  const META = C.ACTIVITY_META;
  const STORAGE_KEY = "zoneMapPdaStateV1";
  const ICONS = {
    boss: "/assets/map/icons/boss.webp",
    stash: "/assets/map/icons/stash.webp",
    anomaly: "/assets/map/icons/anomaly.webp",
    faction: "/assets/map/icons/faction.webp"
  };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const keyOf = c => C.hexKey(c.q, c.r);
  const same = (a, b) => Boolean(a && b) && a.q === b.q && a.r === b.r;
  const coords = c => "(" + c.q + ", " + c.r + ")";

  /* ---------- разметка ---------- */

  const svg = (d, size) =>
    '<svg viewBox="0 0 24 24" width="' +
    (size || 20) +
    '" height="' +
    (size || 20) +
    '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    d +
    '"/></svg>';
  const IC = {
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4",
    close: "M6 6l12 12M18 6 6 18",
    back: "M15 5l-7 7 7 7",
    plus: "M12 5v14M5 12h14",
    minus: "M5 12h14",
    fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
    full: "M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7",
    layers: "M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5",
    me: "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
    check: "M5 12.5l4.5 4.5L19 7.5",
    pin: "M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z",
    link: "M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"
  };
  const dot = kind =>
    '<span class="zm-dot" style="--k:' +
    META[kind].color +
    '"><img src="' +
    ICONS[kind] +
    '" width="20" height="20" alt=""></span>';
  const btn = (act, text, cls, extra) =>
    '<button type="button" class="' + cls + '" data-act="' + act + '"' + (extra || "") + ">" + text + "</button>";

  /* строка списка: value - время в пути справа */
  function rowMarkup(a, value, checked) {
    return (
      '<li><button type="button" class="zm-row' +
      (checked ? " is-checked" : "") +
      '" data-go="' +
      keyOf(a) +
      '">' +
      dot(a.kind) +
      '<span class="zm-row-t"><b>' +
      esc(a.title) +
      "</b><small>" +
      (checked ? "Проверено · " : "") +
      coords(a) +
      "</small></span>" +
      (value || "") +
      "</button></li>"
    );
  }

  const groupsMarkup = (list, checked) =>
    KINDS.map(k => {
      const rows = list.filter(a => a.kind === k);
      return rows.length
        ? '<h3 class="zm-h">' +
            META[k].plural +
            " <span>" +
            rows.length +
            '</span></h3><ul class="zm-list">' +
            rows.map(a => rowMarkup(a, "", checked && checked.has(keyOf(a)))).join("") +
            "</ul>"
        : "";
    }).join("");

  const RULES = [
    "Один ход - одна клетка. Пока вы стоите на месте, каждые 10 минут добавляется ход, в запасе бывает до 15. Копятся они и вне игры.",
    "Ходы из запаса тратятся сразу. Когда они кончились, сталкер идёт дальше сам: 10 минут на клетку, даже если игра закрыта.",
    "К точке подходят на соседнюю клетку, вставать на неё не нужно.",
    "Соседние клетки должны отличаться по высоте не больше чем на один уровень, иначе это обрыв и путь пойдёт в обход.",
    "В игре боссы, тайники и аномалии видны только там, где вы уже разведали туман. На этой карте места отмечены сразу."
  ];

  function shellMarkup() {
    const toggle = (layer, name, note) =>
      '<label class="zm-check"><input type="checkbox" data-layer="' +
      layer +
      '"><span>' +
      name +
      "<small>" +
      note +
      "</small></span></label>";
    const tool = (act, icon, name) =>
      btn(act, svg(IC[icon]), "zm-tool", ' aria-label="' + name + '" title="' + name + '"');
    return (
      '<div class="zm-shell" id="zmShell">' +
      '<div class="zm-side">' +
      '<div class="zm-find">' +
      svg(IC.search, 18) +
      '<input type="search" id="zmSearch" autocomplete="off" enterkeyhint="search" placeholder="Место или клетка: Вышка, 19 -4" aria-label="Найти место, точку или клетку">' +
      btn("clear-search", svg(IC.close, 16), "zm-find-x", ' aria-label="Очистить поиск" hidden') +
      "</div>" +
      '<div class="zm-kinds" role="group" aria-label="Что показывать на карте">' +
      KINDS.map(k =>
        btn(
          "kind",
          dot(k) + "<span>" + META[k].plural + "</span><i>" + DATA.activityCounts[k] + "</i>",
          "zm-kind",
          ' data-kind="' + k + '" aria-pressed="false" style="--k:' + META[k].color + '"'
        )
      ).join("") +
      "</div></div>" +
      '<div class="zm-stage" id="zmStage">' +
      '<canvas id="zmCanvas" tabindex="0" role="img" aria-label="Карта «Окраины зоны». Стрелки двигают карту, плюс и минус меняют масштаб. Все точки есть в списке рядом."></canvas>' +
      '<div class="zm-tip" id="zmTip" hidden></div>' +
      '<div class="zm-ask" id="zmAsk" role="status" hidden></div>' +
      '<div class="zm-legend" id="zmLegend" hidden><b>Высота</b><span>-8</span><i></i><span>+13</span><em class="is-cliff">обрыв</em><em class="is-block">не пройти</em></div>' +
      '<div class="zm-tools">' +
      '<div class="zm-tools-g">' +
      tool("zoom-in", "plus", "Приблизить") +
      tool("zoom-out", "minus", "Отдалить") +
      "</div>" +
      '<div class="zm-tools-g">' +
      tool("fit", "fit", "Вся карта") +
      btn(
        "layers",
        svg(IC.layers),
        "zm-tool",
        ' aria-label="Что показать на карте" title="Что показать на карте" aria-expanded="false" aria-controls="zmLayers"'
      ) +
      btn("full", svg(IC.full), "zm-tool", ' aria-label="На весь экран" title="На весь экран" aria-pressed="false"') +
      "</div></div>" +
      '<div class="zm-layers" id="zmLayers" hidden>' +
      toggle("names", "Названия мест", "Вышка, Ферма, Деревня") +
      toggle("grid", "Сетка и номера клеток", "видны, когда карта приближена") +
      toggle("heights", "Высоты и обрывы", "почему путь идёт в обход") +
      "</div>" +
      '<div class="zm-toast" id="zmToast" role="status" hidden></div>' +
      '<div class="zm-loading" id="zmLoading">Загружаю карту</div>' +
      "</div>" +
      '<section class="zm-panel" id="zmPanel" aria-label="Точки и маршрут">' +
      btn("sheet", "<i></i>", "zm-grip", ' aria-expanded="false" aria-label="Развернуть список"') +
      '<div class="zm-me" id="zmMe"></div>' +
      '<div class="zm-body" id="zmBody"><h2 class="zm-t">Все точки</h2>' +
      groupsMarkup(DATA.activities) +
      "</div></section></div>" +
      '<details class="zm-help"><summary>Как ходить по карте в игре</summary><ul>' +
      RULES.map(t => "<li>" + t + "</li>").join("") +
      "</ul></details>"
    );
  }

  root.innerHTML = shellMarkup();

  /* При сборке (fakeDom в build.js) нужна только разметка */
  if (typeof window === "undefined" || typeof document.createElement !== "function") return;
  const $ = id => document.getElementById(id);
  const canvas = $("zmCanvas");
  const ctx = canvas && canvas.getContext && canvas.getContext("2d");
  if (!ctx) return;
  const shell = $("zmShell");
  const stage = $("zmStage");
  const panel = $("zmPanel");
  const meEl = $("zmMe");
  const body = $("zmBody");
  const search = $("zmSearch");
  const tip = $("zmTip");
  const ask = $("zmAsk");
  const layersEl = $("zmLayers");
  const tools = shell.querySelector(".zm-tools");
  const mapPanel = $("infoPanelMap");

  const media = q => window.matchMedia(q);
  const calm = media("(prefers-reduced-motion: reduce)");
  /* тот же порог, что в info-map.css: панель становится шторкой снизу */
  const sheetMode = media("(max-width: 860px) and (max-aspect-ratio: 1/1), (max-width: 560px)");
  const lowEnd = media("(max-width: 760px), (pointer: coarse) and (max-width: 1024px)");

  /* ---------- состояние ---------- */

  const walkable = c => {
    const t = c && Number.isInteger(c.q) && Number.isInteger(c.r) ? DATA.tilesByKey.get(keyOf(c)) : null;
    return t && !t.blocked && !t.isolated ? { q: t.q, r: t.r } : null;
  };
  const onMap = c => Boolean(c) && DATA.tilesByKey.has(keyOf(c));

  const state = {
    me: null, // клетка, где стоит игрок
    reserve: 0, // запас ходов
    stops: [], // точки маршрута по порядку
    sel: null, // открытая карточка
    only: new Set(), // выбранные виды точек; пусто - показываем все
    query: "",
    picking: false, // ждём, что игрок покажет свою клетку
    hover: null,
    checked: new Set(),
    pins: new Map(),
    layers: { names: true, grid: true, heights: false }
  };
  /* открыли по чужой ссылке: своё место и маршрут игрока не затираем, пока он сам что-нибудь не изменит */
  let foreign = false;

  (function load() {
    let s;
    try {
      s = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return;
    }
    const list = v => (Array.isArray(v) ? v : []);
    state.checked = new Set(list(s.checked).filter(k => DATA.activitiesByKey.has(k)));
    list(s.pins)
      .filter(onMap)
      .slice(0, 40)
      .forEach(p => state.pins.set(keyOf(p), { q: p.q, r: p.r, label: String(p.label || "Метка").slice(0, 24) }));
    state.me = walkable(s.me);
    state.reserve = C.clampStepReserve(s.stepReserve);
    state.stops = list(s.stops)
      .filter(onMap)
      .slice(0, C.MAX_WAYPOINTS - 1);
    /* имена полей - от прежней карты, чтобы у игроков сохранились отметки и настройки */
    state.layers.names = s.showLandmarks !== false;
    state.layers.grid = s.showGrid !== false;
    state.layers.heights = s.showRelief === true;
  })();

  let kept = { me: state.me, stops: state.stops, reserve: state.reserve };
  function persist() {
    if (!foreign) kept = { me: state.me, stops: state.stops, reserve: state.reserve };
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          checked: [...state.checked],
          pins: [...state.pins.values()],
          me: kept.me,
          stops: kept.stops,
          stepReserve: kept.reserve,
          showLandmarks: state.layers.names,
          showGrid: state.layers.grid,
          showRelief: state.layers.heights
        })
      );
    } catch {}
  }

  /* ---------- маршрут и расстояния ---------- */

  let field = { key: "", map: null };
  function distances(from) {
    if (field.key !== keyOf(from)) field = { key: keyOf(from), map: C.computeDistanceField(from, DATA.tilesByKey) };
    return field.map;
  }

  /* линия на карте: я -> точки маршрута -> открытая карточка */
  let route = null;
  let outline = [];
  function recompute() {
    const inRoute = state.stops.some(s => same(s, state.sel));
    const to = state.sel && !inRoute && !same(state.sel, state.me) ? [...state.stops, state.sel] : state.stops;
    route = state.me && to.length ? C.computeRoute([state.me, ...to], DATA, state.reserve) : null;
    outline = state.me ? C.reachOutline(distances(state.me), state.reserve, DATA.tilesByKey) : [];
  }

  const shown = a => !state.only.size || state.only.has(a.kind);

  /* ---------- панель ---------- */

  const time = minutes => (minutes ? C.formatMinutes(minutes) : "сразу");
  const eta = minutes => '<span data-eta="' + minutes + '">' + C.formatArrival(minutes) + "</span>";

  function renderMe() {
    meEl.innerHTML = state.me
      ? '<div class="zm-me-r">' +
        svg(IC.me) +
        "<span><b>Вы " +
        esc(C.describePlace(state.me, DATA.landmarks, DATA.extraPois)) +
        "</b><small>Клетка " +
        coords(state.me) +
        "</small></span>" +
        btn("pick", "Изменить", "zm-b") +
        "</div>" +
        '<label class="zm-reserve"><span>Запас ходов <output id="zmReserveOut">' +
        state.reserve +
        "</output> из " +
        C.MAX_STEP_RESERVE +
        '</span><input type="range" id="zmReserve" min="0" max="' +
        C.MAX_STEP_RESERVE +
        '" value="' +
        state.reserve +
        '" style="--p:' +
        (state.reserve / C.MAX_STEP_RESERVE) * 100 +
        '%"><small>Столько клеток пройдёте без ожидания</small></label>'
      : '<div class="zm-me-r">' +
        svg(IC.me) +
        "<span><b>Где вы сейчас?</b><small>Покажу время в пути</small></span>" +
        btn("pick", "Указать", "zm-b zm-b-main") +
        "</div>";
  }

  const title = (text, action) =>
    '<div class="zm-th"><h2 class="zm-t" tabindex="-1">' + text + "</h2>" + (action || "") + "</div>";
  const checkedBar = list => {
    const n = list.filter(a => state.checked.has(keyOf(a))).length;
    return n ? btn("reset-checked", "Сбросить проверенные (" + n + ")", "zm-link") : "";
  };

  function listView() {
    const list = DATA.activities.filter(shown);
    const name =
      state.only.size === 1 ? META[[...state.only][0]].plural : state.only.size ? "Выбранные точки" : "Все точки";
    const pins = state.pins.size
      ? '<h3 class="zm-h">Мои метки</h3><ul class="zm-list">' + [...state.pins.values()].map(pinRow).join("") + "</ul>"
      : "";
    if (!state.me) return title(name, checkedBar(list)) + pins + groupsMarkup(list, state.checked);
    const near = list
      .map(a => ({ a, steps: C.stepsToActivity(distances(state.me), state.me, a), done: state.checked.has(keyOf(a)) }))
      .sort((x, y) => x.done - y.done || (x.steps ?? 1e9) - (y.steps ?? 1e9));
    return (
      title(state.only.size ? name + " рядом" : "Ближайшие к вам", checkedBar(list)) +
      pins +
      '<ul class="zm-list">' +
      near
        .map(({ a, steps, done }) =>
          rowMarkup(
            a,
            steps === null
              ? '<span class="zm-row-v">нет пути</span>'
              : '<span class="zm-row-v"><b' +
                  (C.estimateTravel(steps, state.reserve).waitMinutes ? "" : ' class="is-now"') +
                  ">" +
                  (steps ? time(C.estimateTravel(steps, state.reserve).waitMinutes) : "рядом") +
                  "</b>" +
                  (steps ? "<small>" + C.pluralCells(steps) + "</small>" : "") +
                  "</span>",
            done
          )
        )
        .join("") +
      "</ul>"
    );
  }

  const cellRow = (cell, name, icon) =>
    '<li><button type="button" class="zm-row" data-go="' +
    keyOf(cell) +
    '"><span class="zm-dot is-flat">' +
    svg(icon, 16) +
    '</span><span class="zm-row-t"><b>' +
    esc(name) +
    "</b><small>" +
    coords(cell) +
    "</small></span></button></li>";
  const pinRow = p => cellRow(p, p.label === "Метка" ? nameOf(p) : p.label, IC.pin);

  function searchView() {
    const found = C.searchMap(state.query, DATA);
    const rows =
      (found.cell ? cellRow(found.cell, nameOf(found.cell), IC.me) : "") +
      found.places.map(p => cellRow(p, p.name, IC.me)).join("") +
      found.activities.map(a => rowMarkup(a, "", state.checked.has(keyOf(a)))).join("");
    return (
      title("Поиск") +
      (rows
        ? '<ul class="zm-list">' + rows + "</ul>"
        : '<p class="zm-note">Ничего не нашлось. Ищите по месту («Ферма»), виду точки («тайник») или номеру клетки из игры («19 -4»).</p>')
    );
  }

  function nameOf(cell) {
    const act = DATA.activitiesByKey.get(keyOf(cell));
    if (act) return act.title;
    const place = [...DATA.landmarks, ...DATA.extraPois].find(p => same(p, cell));
    return place ? place.name : "Клетка " + C.describePlace(cell, DATA.landmarks, DATA.extraPois);
  }

  const FAIL = {
    blocked: "Сюда не пройти: клетка занята препятствием.",
    isolated: "Сюда не дойти: вокруг обрывы.",
    no_path: "Сюда нет пути: мешают обрывы."
  };

  /* крупное время, под ним клетки и прибытие */
  const tripMarkup = (big, steps, instant, wait, more) =>
    '<div class="zm-trip"><strong' +
    (wait ? "" : ' class="is-now"') +
    ">" +
    big +
    "</strong><p>" +
    C.pluralCells(steps) +
    (instant && wait ? ", из них " + instant + " сразу" : "") +
    (wait ? "<br>Прибытие " + eta(wait) : "<br>Хватит запаса ходов") +
    "</p></div>" +
    (more || "");

  function cardView() {
    const cell = state.sel;
    const tile = DATA.tilesByKey.get(keyOf(cell));
    const act = DATA.activitiesByKey.get(keyOf(cell));
    const key = keyOf(cell);
    const here = same(cell, state.me);
    const inRoute = state.stops.some(s => same(s, cell));
    const h = tile.heightLevel;
    let trip = "";
    let main = "";

    if (tile.blocked || tile.isolated) {
      trip = '<p class="zm-note is-warn">' + FAIL[tile.blocked ? "blocked" : "isolated"] + "</p>";
    } else if (here) {
      trip = '<p class="zm-note">Вы отметили, что стоите здесь.</p>';
      main = btn("forget-me", "Убрать отметку", "zm-b");
    } else if (!state.me) {
      main = btn("here", act ? "Я сейчас тут" : "Я на этой клетке", "zm-b");
    } else if (inRoute) {
      const n = state.stops.findIndex(s => same(s, cell)) + 1;
      trip = '<p class="zm-note">Точка ' + n + " вашего маршрута.</p>";
      main =
        btn("close-card", "К маршруту", "zm-b zm-b-main") +
        btn("del-stop", "Убрать", "zm-b", ' data-i="' + (n - 1) + '"');
    } else if (route && !route.reachable) {
      trip = '<p class="zm-note is-warn">' + (FAIL[route.reason] || FAIL.no_path) + "</p>";
    } else if (route) {
      const leg = route.legs[route.legs.length - 1];
      const before = C.estimateTravel(route.steps - leg.steps, state.reserve);
      const own = C.estimateTravel(leg.steps, before.reserveLeft);
      const stop =
        act && leg.steps
          ? '<p class="zm-note">Остановитесь на клетке ' + coords(leg.stop) + ": к точке подходят рядом.</p>"
          : "";
      trip = state.stops.length
        ? tripMarkup(
            "+ " + time(own.waitMinutes),
            leg.steps,
            own.instantSteps,
            own.waitMinutes && route.travel.waitMinutes,
            stop
          )
        : leg.steps
          ? tripMarkup(time(own.waitMinutes), leg.steps, own.instantSteps, own.waitMinutes, stop)
          : '<p class="zm-note">Вы рядом: точку можно открыть с вашей клетки.</p>';
      main = state.stops.length
        ? btn("add-stop", "Добавить в маршрут", "zm-b zm-b-main")
        : btn("arrived", "Я дошёл", "zm-b zm-b-main") + btn("add-stop", "В маршрут", "zm-b");
    }

    const ico = (action, icon, name, on) =>
      btn(
        action,
        svg(IC[icon], 18) + "<span>" + name + "</span>",
        "zm-ico",
        on === undefined ? "" : ' aria-pressed="' + on + '"'
      );
    return (
      '<div class="zm-card"><div class="zm-card-h">' +
      btn("close-card", svg(IC.back), "zm-back", ' aria-label="Назад"') +
      (act ? dot(act.kind) : "") +
      '<div><h2 class="zm-t" tabindex="-1">' +
      esc(nameOf(cell)) +
      "</h2><small>Клетка " +
      coords(cell) +
      (act ? "" : " · " + C.TERRAIN_LABELS[tile.terrain] + (h ? " · высота " + (h > 0 ? "+" : "") + h : "")) +
      "</small></div></div>" +
      trip +
      (main ? '<div class="zm-acts">' + main + "</div>" : "") +
      '<div class="zm-icos">' +
      (act && act.kind !== "faction" ? ico("check", "check", "Проверено", state.checked.has(key)) : "") +
      ico("pin", "pin", "Метка", state.pins.has(key)) +
      ico("share", "link", "Ссылка") +
      "</div>" +
      (act ? '<p class="zm-hint">' + META[act.kind].hint + "</p>" : "") +
      "</div>"
    );
  }

  function routeView() {
    const rows = state.stops
      .map((s, i) => {
        const act = DATA.activitiesByKey.get(keyOf(s));
        const leg = route && route.legs[i];
        return (
          '<li class="zm-stop"><button type="button" class="zm-row" data-go="' +
          keyOf(s) +
          '"><span class="zm-num"' +
          (act ? ' style="--k:' + META[act.kind].color + '"' : "") +
          ">" +
          (i + 1) +
          '</span><span class="zm-row-t"><b>' +
          esc(nameOf(s)) +
          "</b><small>" +
          coords(s) +
          (leg && leg.reachable ? " · " + C.pluralCells(leg.steps) : leg ? " · нет пути" : "") +
          "</small></span></button>" +
          btn("del-stop", svg(IC.close, 16), "zm-x", ' data-i="' + i + '" aria-label="Убрать точку ' + (i + 1) + '"') +
          "</li>"
        );
      })
      .join("");
    const better = state.me && route && route.reachable ? C.shorterOrder(state.me, state.stops, DATA) : null;
    const t = route && route.travel;
    return (
      title("Маршрут", btn("clear-route", "Очистить", "zm-link")) +
      (t ? tripMarkup(time(t.waitMinutes), route.steps, t.instantSteps, t.waitMinutes) : "") +
      (route && !route.reachable ? '<p class="zm-note is-warn">' + (FAIL[route.reason] || FAIL.no_path) + "</p>" : "") +
      (state.me
        ? '<div class="zm-acts">' +
          btn("arrived", state.stops.length > 1 ? "Дошёл до первой" : "Я дошёл", "zm-b zm-b-main") +
          btn("share", "Ссылка", "zm-b") +
          "</div>"
        : "") +
      '<ol class="zm-list">' +
      rows +
      "</ol>" +
      (better ? btn("shorten", "Переставить точки: короче на " + C.pluralCells(better.saved), "zm-b zm-b-wide") : "") +
      '<p class="zm-hint">' +
      (state.stops.length < C.MAX_WAYPOINTS - 1
        ? "Чтобы добавить точку, нажмите её на карте."
        : "В маршруте уже " + state.stops.length + " точек, больше не поместится.") +
      "</p>"
    );
  }

  let view = "";
  function render() {
    recompute();
    const next = state.query ? "search" : state.sel ? "card" : state.stops.length ? "route" : "list";
    const active = document.activeElement;
    const had = panel.contains(active);
    /* после перерисовки фокус возвращается на ту же кнопку, а в новой карточке - на её заголовок */
    const again =
      had && (active.dataset.act || active.dataset.go)
        ? active.dataset.go
          ? '[data-go="' + active.dataset.go + '"]'
          : '[data-act="' + active.dataset.act + '"]' + (active.dataset.i ? '[data-i="' + active.dataset.i + '"]' : "")
        : "";
    const top = body.scrollTop;
    renderMe();
    body.innerHTML = { search: searchView, card: cardView, route: routeView, list: listView }[next]();
    if (next === view) body.scrollTop = top;
    else {
      body.scrollTop = next === "list" ? listScroll : 0;
      panel.scrollTop = 0;
    }
    view = next;
    panel.dataset.view = next;
    panel.dataset.me = state.me ? "1" : "0";
    if (had && again) {
      const el = panel.querySelector(again) || body.querySelector(".zm-t[tabindex]");
      if (el) el.focus({ preventScroll: true });
    }
    fitSheet();
    requestDraw();
  }
  let listScroll = 0;

  /* ---------- шторка на телефоне ---------- */

  let sheetOpen = false;
  function setSheet(open) {
    sheetOpen = open;
    panel.classList.toggle("is-open", open);
    const grip = panel.querySelector(".zm-grip");
    grip.setAttribute("aria-expanded", String(open));
    grip.setAttribute("aria-label", open ? "Свернуть список" : "Развернуть список");
    if (!open) body.scrollTop = 0;
  }
  /* в свёрнутом виде шторка показывает карточку до кнопок, а список - только строку «Где вы сейчас?» */
  function fitSheet() {
    if (!sheetMode.matches) return;
    const acts = body.querySelector(".zm-acts, .zm-icos");
    const list = view === "list" || view === "search";
    const bottom = list || !acts ? meEl.getBoundingClientRect() : acts.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const peek = Math.round(bottom.bottom - box.top + (list ? 0 : body.scrollTop) + 12);
    panel.style.setProperty("--peek", Math.max(72, peek) + "px");
  }
  const sheetCover = () => {
    if (!sheetMode.matches) return 0;
    const full = panel.offsetHeight;
    const peek = parseFloat(panel.style.getPropertyValue("--peek")) || 80;
    return sheetOpen ? full : Math.min(peek, full || peek);
  };

  /* ---------- сцена: земля и декорации из игры ---------- */

  const WORLD = { left: -2110, top: -3077, width: 4685.29296875, height: 6180 };
  const S = C.CAL.scale;
  const img = { overview: null, icons: {} };
  const tiles = new Map();
  const props = [];
  const tileSet = new Set(SCENE ? SCENE.tiles : []);
  const loadImage = (src, done) => {
    const i = new Image();
    i.decoding = "async";
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = src;
  };

  let started = false;
  function loadMap() {
    if (started) return;
    started = true;
    $("zmLoading").textContent = "Загружаю карту";
    loadImage("/assets/map/overview.webp", i => {
      if (!i) {
        started = false;
        $("zmLoading").innerHTML = "Карта не загрузилась. " + btn("retry", "Повторить", "zm-b");
        return;
      }
      img.overview = i;
      $("zmLoading").hidden = true;
      stage.dataset.ready = "1";
      requestDraw();
    });
    for (const k of KINDS) {
      loadImage(ICONS[k], i => {
        img.icons[k] = i;
        requestDraw();
      });
    }
  }

  function tileImage(key) {
    let t = tiles.get(key);
    if (!t) {
      tiles.set(key, (t = { img: null }));
      loadImage("/assets/map/tiles/" + key + ".webp", i => {
        t.img = i;
        requestDraw();
      });
    }
    return t.img;
  }

  /* точка опоры спрайта: низ видимой части по центру */
  function propShape(i) {
    const k = Math.min(1, 160 / Math.max(i.naturalWidth, i.naturalHeight));
    const w = Math.max(1, Math.round(i.naturalWidth * k));
    const h = Math.max(1, Math.round(i.naturalHeight * k));
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(i, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    let x0 = w;
    let x1 = 0;
    let y0 = h;
    let y1 = 0;
    for (let y = 0, a = 3; y < h; y++) {
      for (let x = 0; x < w; x++, a += 4) {
        if (px[a] < 16) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
    }
    if (x1 <= x0) [x0, x1, y0, y1] = [0, w, 0, h];
    return { ox: (x0 + x1) / 2 / w, oy: y1 / h, w: (x1 - x0) / h, h: (y1 - y0) / h };
  }

  /* тень как в игре: силуэт спрайта, наклонённый по свету, и тёмное пятно у основания */
  function propShadow(i, shape, height) {
    const LEAN = 0.28;
    const spot = 10;
    const len = shape.h * height * LEAN;
    const w = 2 * (Math.max(spot, (shape.w * height) / 2 + len * 0.65) + 4);
    const h = 2 * (Math.max(spot * 0.38, len * 0.5) + 4);
    const c = Object.assign(document.createElement("canvas"), { width: Math.ceil(w * 2), height: Math.ceil(h * 2) });
    const g = c.getContext("2d");
    const k = height / i.naturalHeight;
    g.scale(2, 2);
    g.translate(w / 2, h / 2);
    g.save();
    g.transform(1, 0, 0.65 * LEAN, 0.5 * LEAN, 0, 0);
    if ("filter" in g) g.filter = "blur(2.5px)";
    g.drawImage(i, -shape.ox * i.naturalWidth * k, -shape.oy * height, i.naturalWidth * k, height);
    g.restore();
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "rgba(32, 29, 19, 0.29)";
    g.fillRect(-w / 2, -h / 2, w, h);
    g.globalCompositeOperation = "source-over";
    g.scale(1, 0.38);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, spot);
    r.addColorStop(0, "rgba(32, 29, 19, 0.38)");
    r.addColorStop(1, "rgba(32, 29, 19, 0)");
    g.fillStyle = r;
    g.fillRect(-spot, -spot, spot * 2, spot * 2);
    return { img: c, w, h };
  }

  function prop(idx) {
    if (!props[idx]) {
      const p = (props[idx] = { img: null });
      const [name, height] = SCENE.propTypes[idx];
      loadImage("/assets/map/props/" + name + ".webp", i => {
        if (!i) return;
        p.shape = propShape(i);
        p.shadow = propShadow(i, p.shape, height);
        p.h = height;
        p.w = (i.naturalWidth / i.naturalHeight) * height;
        p.img = i;
        requestDraw();
      });
    }
    return props[idx];
  }

  /* туман за краем карты: размытый силуэт земли, один раз */
  let haze = null;
  function ensureHaze() {
    if (haze || !img.overview) return haze;
    const k = 0.06;
    const pad = 46;
    haze = Object.assign(document.createElement("canvas"), {
      width: Math.round(WORLD.width * k) + pad * 2,
      height: Math.round(WORLD.height * k) + pad * 2
    });
    const g = haze.getContext("2d");
    if ("filter" in g) g.filter = "blur(18px)";
    g.drawImage(img.overview, pad, pad, WORLD.width * k, WORLD.height * k);
    g.globalCompositeOperation = "source-in";
    g.filter = "none";
    g.fillStyle = "#8fa9c8";
    g.fillRect(0, 0, haze.width, haze.height);
    haze.k = k;
    haze.pad = pad;
    return haze;
  }

  /* ---------- камера ---------- */

  const cam = { x: 0, y: 0, k: 0.12 };
  let size = { w: 0, h: 0 };
  let anim = null;
  let glide = null;
  let fitted = false;
  let needsDraw = false;
  let raf = 0;

  const visible = () => !document.hidden && !(mapPanel && mapPanel.hidden);
  function requestDraw() {
    needsDraw = true;
    if (!raf && visible()) raf = requestAnimationFrame(frame);
  }

  /* свободное от шторки место */
  const room = () => ({ w: size.w, h: Math.max(120, size.h - sheetCover()) });
  function fitScale() {
    const b = DATA.bounds;
    const h = sheetMode.matches ? size.h - Math.max(LIST_PEEK, sheetOpen ? 0 : sheetCover()) : size.h;
    return Math.min((size.w - 24) / (b.maxX - b.minX), (Math.max(160, h) - 28) / (b.maxY - b.minY));
  }
  /* высота свёрнутой шторки со строкой «Где вы сейчас?» */
  const LIST_PEEK = 84;
  const MAX_K = 1.6;
  const clampK = k => Math.min(MAX_K, Math.max(fitScale() * 0.92, k));
  /* середина экрана всегда остаётся над картой: её нельзя потерять */
  function clampCam(c) {
    const r = room();
    const b = DATA.bounds;
    c.x = Math.min(r.w / 2 - b.minX * c.k, Math.max(r.w / 2 - b.maxX * c.k, c.x));
    c.y = Math.min(r.h / 2 - b.minY * c.k, Math.max(r.h / 2 - b.maxY * c.k, c.y));
    return c;
  }
  const centered = (x, y, k) => {
    const r = room();
    return clampCam({ k, x: r.w / 2 - x * k, y: r.h / 2 - y * k });
  };
  function moveCam(to, smooth) {
    glide = null;
    if (!smooth || calm.matches || !fitted) {
      anim = null;
      Object.assign(cam, to);
    } else {
      anim = { from: { ...cam }, to, t0: performance.now() };
    }
    requestDraw();
  }
  function fitAll(smooth) {
    if (!size.w) return;
    const b = DATA.bounds;
    moveCam(centered((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, fitScale()), smooth);
    fitted = true;
  }
  /* показать клетки целиком; если они уже видны и не мелкие, карту не дёргаем */
  function showCells(cells, minK) {
    if (!size.w || !cells.length) return;
    const pts = cells.map(c => DATA.tilesByKey.get(keyOf(c)));
    const xs = pts.map(p => p.x);
    const ys = pts.map(p => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    /* справа кнопки, сверху подпись времени: цель под ними не прячем */
    const r = room();
    const pad = { l: 40, r: 76, t: 64, b: 36 };
    const w = r.w - pad.l - pad.r;
    const h = r.h - pad.t - pad.b;
    const inside =
      x0 * cam.k + cam.x > pad.l &&
      x1 * cam.k + cam.x < r.w - pad.r &&
      y0 * cam.k + cam.y > pad.t &&
      y1 * cam.k + cam.y < r.h - pad.b;
    if (inside && cam.k >= minK * 0.8) return;
    const k = clampK(Math.min(w / Math.max(1, x1 - x0), h / Math.max(1, y1 - y0), Math.max(minK, cam.k)));
    moveCam(clampCam({ k, x: pad.l + w / 2 - ((x0 + x1) / 2) * k, y: pad.t + h / 2 - ((y0 + y1) / 2) * k }), true);
  }
  function zoomAt(factor, px, py, smooth) {
    const k = clampK((anim ? anim.to.k : cam.k) * factor);
    const r = room();
    const x = px ?? r.w / 2;
    const y = py ?? r.h / 2;
    const wx = (x - cam.x) / cam.k;
    const wy = (y - cam.y) / cam.k;
    moveCam(clampCam({ k, x: x - wx * k, y: y - wy * k }), smooth);
  }

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h || (w === size.w && h === size.h)) return;
    const r = room();
    const at = { x: (r.w / 2 - cam.x) / cam.k, y: (r.h / 2 - cam.y) / cam.k };
    size = { w, h };
    const dpr = Math.min(window.devicePixelRatio || 1, lowEnd.matches ? 1.75 : 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.dpr = dpr;
    if (!fitted) fitAll(false);
    else moveCam(centered(at.x, at.y, clampK(cam.k)), false);
  }

  /* ---------- рисование ---------- */

  const FONT = '"Oswald", "Arial Narrow", sans-serif';
  const sx = p => p.x * cam.k + cam.x;
  const sy = p => p.y * cam.k + cam.y;

  function frame(now) {
    raf = 0;
    if (!visible() || !size.w) return;
    if (anim) {
      const t = Math.min(1, (now - anim.t0) / 320);
      const e = 1 - Math.pow(1 - t, 3);
      /* масштаб ведём по логарифму, а точку под центром - по прямой: перелёт без «нырка» */
      const r = room();
      const mid = c => ({ x: (r.w / 2 - c.x) / c.k, y: (r.h / 2 - c.y) / c.k });
      const a = mid(anim.from);
      const b = mid(anim.to);
      const k = anim.from.k * Math.pow(anim.to.k / anim.from.k, e);
      const z = anim.to.k === anim.from.k ? e : (k - anim.from.k) / (anim.to.k - anim.from.k);
      const w = anim.to.k === anim.from.k ? e : (z * anim.to.k) / k;
      cam.k = k;
      cam.x = r.w / 2 - (a.x + (b.x - a.x) * w) * k;
      cam.y = r.h / 2 - (a.y + (b.y - a.y) * w) * k;
      if (t >= 1) {
        Object.assign(cam, anim.to);
        anim = null;
      }
      needsDraw = true;
    } else if (glide) {
      cam.x += glide.x;
      cam.y += glide.y;
      glide.x *= 0.92;
      glide.y *= 0.92;
      clampCam(cam);
      if (Math.hypot(glide.x, glide.y) < 0.3) glide = null;
      needsDraw = true;
    }
    if (!needsDraw) return;
    needsDraw = false;
    draw();
    if (anim || glide) requestDraw();
  }

  /* прямоугольник экрана в координатах карты, с запасом на высокие объекты */
  function viewBox(pad) {
    return {
      l: (-pad - cam.x) / cam.k,
      t: (-pad - cam.y) / cam.k,
      r: (size.w + pad - cam.x) / cam.k,
      b: (size.h + pad - cam.y) / cam.k
    };
  }

  function draw() {
    const dpr = canvas.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* подложку рисует .zm-stage: сквозь неё видна дорога темы */
    ctx.clearRect(0, 0, size.w, size.h);
    if (!img.overview) return;

    /* мир игры */
    ctx.setTransform(
      dpr * cam.k * S,
      0,
      0,
      dpr * cam.k * S,
      dpr * (cam.x + C.CAL.offsetX * cam.k),
      dpr * (cam.y + C.CAL.offsetY * cam.k)
    );
    const hz = ensureHaze();
    ctx.globalAlpha = 0.34;
    ctx.drawImage(hz, WORLD.left - hz.pad / hz.k, WORLD.top - hz.pad / hz.k, hz.width / hz.k, hz.height / hz.k);
    ctx.globalAlpha = 1;
    ctx.drawImage(img.overview, WORLD.left, WORLD.top, WORLD.width, WORLD.height);
    if (SCENE) drawGround(dpr);

    /* карта сайта */
    ctx.setTransform(dpr * cam.k, 0, 0, dpr * cam.k, dpr * cam.x, dpr * cam.y);
    const box = viewBox(40);
    const near = DATA.tiles.filter(t => t.x > box.l && t.x < box.r && t.y > box.t && t.y < box.b);
    if (state.layers.heights) drawHeights(near, box);
    if (cam.k > 0.3 && (state.layers.grid || state.picking)) drawGrid(near);
    if (SCENE) {
      ctx.setTransform(
        dpr * cam.k * S,
        0,
        0,
        dpr * cam.k * S,
        dpr * (cam.x + C.CAL.offsetX * cam.k),
        dpr * (cam.y + C.CAL.offsetY * cam.k)
      );
      drawProps();
    }

    /* всё остальное - в пикселях экрана: значки и подписи не растут вместе с картой */
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cam.k > 0.6 && (state.layers.grid || state.picking)) drawNumbers(near);
    drawOutline();
    drawSelection();
    drawRoute();
    const taken = drawMarkers();
    if (state.layers.names) drawNames(taken);
    drawTime();
  }

  function drawGround(dpr) {
    const g = SCENE.grid;
    const world = viewBox(0);
    const toCol = x => Math.floor(((x - C.CAL.offsetX) / S - g.left) / g.tileSize);
    const toRow = y => Math.floor(((y - C.CAL.offsetY) / S - g.top) / g.tileSize);
    /* обзорной картинки хватает, пока пиксель экрана не мельче её пикселя */
    if (cam.k * S * dpr < (lowEnd.matches ? 0.62 : 0.55)) return;
    const used = new Set();
    for (let r = Math.max(0, toRow(world.t)); r <= Math.min(g.rows - 1, toRow(world.b)); r++) {
      for (let c = Math.max(0, toCol(world.l)); c <= Math.min(g.columns - 1, toCol(world.r)); c++) {
        const key = c + "-" + r;
        if (!tileSet.has(key)) continue;
        used.add(key);
        const i = tileImage(key);
        if (i)
          ctx.drawImage(i, 1, 1, 510, 510, g.left + c * g.tileSize, g.top + r * g.tileSize, g.tileSize, g.tileSize);
      }
    }
    /* память телефона: держим только свежие куски */
    const max = lowEnd.matches ? 40 : 96;
    for (const key of tiles.keys()) {
      if (tiles.size <= max) break;
      if (!used.has(key)) tiles.delete(key);
    }
  }

  function drawProps() {
    if (lowEnd.matches && cam.k < 0.2) return;
    const shadows = !lowEnd.matches || cam.k >= 0.3;
    const v = viewBox(0);
    const l = (v.l - C.CAL.offsetX) / S;
    const r = (v.r - C.CAL.offsetX) / S;
    const t = (v.t - C.CAL.offsetY) / S;
    const b = (v.b - C.CAL.offsetY) / S;
    for (const [type, x, y, level] of SCENE.objects) {
      if (x < l - 220 || x > r + 220 || y < t - 40 || y > b + 380) continue;
      const p = prop(type);
      if (!p.img) continue;
      const k = Math.pow(1.025, level);
      if (shadows)
        ctx.drawImage(p.shadow.img, x - (p.shadow.w * k) / 2, y - (p.shadow.h * k) / 2, p.shadow.w * k, p.shadow.h * k);
      ctx.drawImage(p.img, x - p.shape.ox * p.w * k, y - p.shape.oy * p.h * k, p.w * k, p.h * k);
    }
  }

  function tracePoly(poly) {
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < 6; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath();
  }
  const traceCell = (t, inset) => tracePoly(C.hexPolygon(t.x, t.y, inset));

  const heightColor = h =>
    h < 0
      ? "rgba(40, 130, 170, " + (0.16 - h * 0.05) + ")"
      : "hsla(" + (52 - h * 3.6) + ", 88%, " + (52 - h * 1.5) + "%, " + (0.2 + h * 0.034) + ")";

  function drawHeights(near, box) {
    for (const t of near) {
      if (!t.heightLevel && !t.blocked) continue;
      ctx.beginPath();
      traceCell(t, 0);
      ctx.fillStyle = t.blocked ? "rgba(150, 30, 34, 0.5)" : heightColor(t.heightLevel);
      ctx.fill();
    }
    ctx.beginPath();
    for (const e of DATA.cliffEdges) {
      if (e.x1 < box.l || e.x1 > box.r || e.y1 < box.t || e.y1 > box.b) continue;
      ctx.moveTo(e.x1, e.y1);
      ctx.lineTo(e.x2, e.y2);
    }
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(4, 1.4 / cam.k);
    ctx.strokeStyle = "#7c1f16";
    ctx.stroke();
  }

  function drawGrid(near) {
    ctx.beginPath();
    for (const t of near) traceCell(t, 0);
    ctx.lineWidth = 1 / cam.k;
    ctx.strokeStyle = "rgba(16, 24, 40, " + Math.min(0.3, (cam.k - 0.3) * 1.2 + 0.08) + ")";
    ctx.stroke();
    ctx.beginPath();
    for (const t of near) if (t.blocked) traceCell(t, 3);
    ctx.fillStyle = "rgba(150, 30, 34, 0.17)";
    ctx.fill();
  }

  function drawNumbers(near) {
    ctx.font = "500 " + Math.round(Math.min(13, 15 * cam.k)) + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(16, 24, 40, 0.62)";
    for (const t of near) ctx.fillText(t.q + ", " + t.r, sx(t), sy(t) + 22 * cam.k);
  }

  function drawOutline() {
    if (!outline.length) return;
    ctx.beginPath();
    for (const [a, b] of outline) {
      ctx.moveTo(sx(a), sy(a));
      ctx.lineTo(sx(b), sy(b));
    }
    ctx.lineCap = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#148a4a";
    ctx.stroke();
  }

  function drawSelection() {
    const c = state.sel || (cam.k > 0.3 && state.hover);
    if (!c) return;
    const t = DATA.tilesByKey.get(keyOf(c));
    const poly = C.hexPolygon(t.x, t.y, 2).map(p => ({ x: sx(p), y: sy(p) }));
    ctx.beginPath();
    tracePoly(poly);
    ctx.fillStyle = state.sel ? "rgba(227, 168, 43, 0.3)" : "rgba(255, 255, 255, 0.2)";
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = state.sel ? 3 : 2;
    ctx.strokeStyle = state.sel ? "#0b111c" : "rgba(11, 17, 28, 0.6)";
    ctx.stroke();
  }

  const GO = "#12a150";
  const WAIT = "#e0861a";
  function drawRoute() {
    if (!route || route.path.length < 2) return;
    const pts = route.path.map(t => ({ x: sx(t), y: sy(t) }));
    const split = route.travel ? route.travel.instantSteps : 0;
    const line = (from, to, width, color) => {
      if (to <= from) return;
      ctx.beginPath();
      ctx.moveTo(pts[from].x, pts[from].y);
      for (let i = from + 1; i <= to; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    const w = Math.min(7, 4 + cam.k * 5);
    ctx.lineCap = ctx.lineJoin = "round";
    line(0, pts.length - 1, w + 5, "#fff");
    line(0, pts.length - 1, w + 2.5, "#0b111c");
    line(split, pts.length - 1, w, WAIT);
    line(0, split, w, GO);
    /* клетки видно, когда карта приближена: можно сверить путь с игрой шаг в шаг */
    if (cam.k > 0.3) {
      ctx.fillStyle = "#fff";
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, w * 0.28, 0, 7);
        ctx.fill();
      }
    }
    /* место, где запас кончится */
    if (split > 0 && split < pts.length - 1) {
      const p = pts[split];
      ctx.beginPath();
      ctx.arc(p.x, p.y, w * 0.95, 0, 7);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = GO;
      ctx.stroke();
    }
  }

  const markerR = () => Math.min(19, Math.max(sheetMode.matches ? 9.5 : 11, 8 + cam.k * 18));

  function disc(x, y, r, color, icon, strong) {
    ctx.beginPath();
    ctx.arc(x, y, r + (strong ? 4 : 1.5), 0, 7);
    ctx.fillStyle = strong ? "#fff" : "rgba(11, 17, 28, 0.9)";
    ctx.fill();
    if (strong) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#0b111c";
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = color;
    ctx.fill();
    if (icon) ctx.drawImage(icon, x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44);
  }

  /* возвращает занятые места: подписи встают в свободные */
  function drawMarkers() {
    const r = markerR();
    const taken = [];
    const put = (p, radius) => taken.push({ x: sx(p) - radius, y: sy(p) - radius, w: radius * 2, h: radius * 2 });
    const order = DATA.activities.filter(a => shown(a) || same(a, state.sel) || state.stops.some(s => same(s, a)));
    const rank = a => (same(a, state.sel) ? 3 : same(a, state.hover) ? 2 : a.kind === "faction" ? 1 : 0);
    order.sort((a, b) => rank(a) - rank(b) || a.y - b.y);
    for (const a of order) {
      const x = sx(a);
      const y = sy(a);
      if (x < -30 || y < -30 || x > size.w + 30 || y > size.h + 30) continue;
      const big = rank(a) > 1;
      const done = state.checked.has(keyOf(a));
      ctx.globalAlpha = done && !big ? 0.55 : 1;
      disc(x, y, big ? r * 1.25 : r, done ? "#66707f" : META[a.kind].color, img.icons[a.kind], big);
      ctx.globalAlpha = 1;
      put(a, big ? r * 1.25 + 4 : r + 2);
    }
    for (const p of state.pins.values()) {
      const t = DATA.tilesByKey.get(keyOf(p));
      star(sx(t) + (DATA.activitiesByKey.has(keyOf(p)) ? r : 0), sy(t) - (DATA.activitiesByKey.has(keyOf(p)) ? r : 0));
      put(t, 9);
    }
    state.stops.forEach((s, i) => {
      const t = DATA.tilesByKey.get(keyOf(s));
      const act = DATA.activitiesByKey.has(keyOf(s));
      const x = sx(t) + (act ? r * 0.9 : 0);
      const y = sy(t) - (act ? r * 0.9 : 0);
      disc(x, y, 9, "#0b111c", null, false);
      ctx.fillStyle = "#fff";
      ctx.font = "600 12px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), x, y + 0.5);
      put(t, r + 8);
    });
    if (state.me) {
      const t = DATA.tilesByKey.get(keyOf(state.me));
      drawMe(sx(t), sy(t));
      taken.push({ x: sx(t) - 15, y: sy(t) - 38, w: 30, h: 42 });
    }
    return taken;
  }

  function star(x, y) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? 4 : 9;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0b111c";
    ctx.stroke();
    ctx.fillStyle = "#ffd24a";
    ctx.fill();
  }

  /* «Я здесь» - зелёная капля: её носик стоит на клетке */
  function drawMe(x, y) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 4, y - 9, x - 13, y - 13, x - 13, y - 23);
    ctx.arc(x, y - 23, 13, Math.PI, 0);
    ctx.bezierCurveTo(x + 13, y - 13, x + 4, y - 9, x, y);
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0b111c";
    ctx.stroke();
    ctx.fillStyle = GO;
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "600 12px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Вы", x, y - 22);
  }

  /* Подписи мест: пробуем восемь положений вокруг точки и берём то, где меньше накладок на значки и другие подписи */
  function drawNames(taken) {
    const fs = sheetMode.matches ? 13 : 15;
    const list = cam.k > 0.34 ? [...DATA.landmarks, ...DATA.extraPois] : DATA.landmarks;
    ctx.font = "500 " + fs + "px " + FONT;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.lineJoin = "round";
    const overlap = (a, b) =>
      Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
      Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    for (const lm of list) taken.push({ x: sx(lm) - 6, y: sy(lm) - 6, w: 12, h: 12 });
    /* под кнопками подпись не прочитать */
    taken.push({ x: tools.offsetLeft, y: tools.offsetTop, w: tools.offsetWidth, h: tools.offsetHeight });
    for (const lm of list) {
      const x = sx(lm);
      const y = sy(lm);
      if (x < -20 || y < -20 || x > size.w + 20 || y > size.h + 20) continue;
      const w = ctx.measureText(lm.name).width;
      const gap = DATA.activitiesByKey.has(keyOf(lm)) ? markerR() * (same(lm, state.sel) ? 1.25 : 1) + 6 : 8;
      const h = fs + 2;
      const spots = [
        { x: x + gap, y: y - h / 2, w, h },
        { x: x - gap - w, y: y - h / 2, w, h },
        { x: x - w / 2, y: y + gap - 1, w, h },
        { x: x - w / 2, y: y - gap - h + 1, w, h },
        { x: x + gap * 0.7, y: y + gap * 0.5, w, h },
        { x: x + gap * 0.7, y: y - gap * 0.5 - h, w, h },
        { x: x - gap * 0.7 - w, y: y + gap * 0.5, w, h },
        { x: x - gap * 0.7 - w, y: y - gap * 0.5 - h, w, h }
      ];
      let best = null;
      for (const s of spots) {
        const out = Math.max(0, 4 - s.x) + Math.max(0, s.x + w + 4 - size.w) + Math.max(0, 2 - s.y);
        const cover = taken.reduce((sum, t) => sum + overlap(s, t), 0);
        const cost = out * 60 + cover;
        if (!best || cost < best.cost - 1) best = { s, cost, cover };
      }
      if (gap === 8) {
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, 7);
        ctx.fillStyle = "#0b111c";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
      }
      /* тесно: остаётся точка, а название появится при приближении */
      if (best.cover > w * h * 0.45) continue;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(244, 248, 252, 0.95)";
      ctx.strokeText(lm.name, best.s.x, best.s.y + h / 2);
      ctx.fillStyle = "#0e1726";
      ctx.fillText(lm.name, best.s.x, best.s.y + h / 2);
      taken.push(best.s);
    }
  }

  /* время в пути прямо у цели */
  function drawTime() {
    if (!route || !route.reachable || !route.steps) return;
    const end = route.legs[route.legs.length - 1].target;
    const t = DATA.tilesByKey.get(keyOf(end));
    const text = time(route.travel.waitMinutes);
    ctx.font = "600 15px " + FONT;
    const w = ctx.measureText(text).width + 18;
    const r = markerR() * 1.25 + 8;
    const x = Math.min(size.w - w - 6, Math.max(6, sx(t) - w / 2));
    const y = sy(t) - r - 26 < 6 ? sy(t) + r : sy(t) - r - 26;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, 26, 4);
    else ctx.rect(x, y, w, 26);
    ctx.fillStyle = "#0b111c";
    ctx.fill();
    ctx.fillStyle = route.travel.waitMinutes ? "#ffc168" : "#6fe09c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, y + 14);
  }

  /* ---------- действия ---------- */

  let toastTimer = 0;
  function toast(text) {
    const el = $("zmToast");
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2600);
  }

  function select(cell) {
    if (view === "list") listScroll = body.scrollTop;
    state.sel = cell ? { q: cell.q, r: cell.r } : null;
    state.hover = null;
    tip.hidden = true;
    if (cell && state.query) {
      state.query = search.value = "";
      syncSearch();
    }
    setSheet(false);
    render();
    if (cell) showCells(route && route.reachable ? route.path.concat(cell) : [cell], route ? 0.16 : 0.3);
  }

  function setPicking(on) {
    state.picking = on;
    stage.classList.toggle("is-picking", on);
    ask.hidden = !on;
    if (on) {
      ask.innerHTML = "<span></span>" + btn("cancel-pick", "Отмена", "zm-b");
      setSheet(false);
      updateAsk();
    }
    requestDraw();
  }
  /* на общем плане клетку не попасть: сначала приближаем это место, потом ждём точную клетку */
  const cellsTooSmall = () => C.HEX_W * cam.k < 13;
  function updateAsk() {
    if (state.picking)
      ask.firstChild.textContent = cellsTooSmall() ? "Нажмите место, где вы стоите" : "Теперь нажмите свою клетку";
  }

  function setMe(cell) {
    const ok = walkable(cell);
    if (!ok) {
      toast("На этой клетке стоять нельзя, выберите соседнюю");
      return false;
    }
    foreign = false;
    state.me = ok;
    setPicking(false);
    persist();
    return true;
  }

  /* дошёл: встаём на клетку остановки, тратим ходы из запаса, точку отмечаем проверенной */
  function arrive() {
    const target = state.stops[0] || state.sel;
    const leg = C.computeRoute([state.me, target], DATA, state.reserve);
    if (!leg.reachable) return;
    foreign = false;
    state.me = { q: leg.legs[0].stop.q, r: leg.legs[0].stop.r };
    state.reserve = leg.travel.reserveLeft;
    const act = DATA.activitiesByKey.get(keyOf(target));
    if (act && act.kind !== "faction") state.checked.add(keyOf(target));
    if (state.stops.length) state.stops = state.stops.slice(1);
    state.sel = null;
    listScroll = 0;
    persist();
    render();
    toast(act && act.kind !== "faction" ? act.title + " - проверено" : "Вы на новом месте");
    showCells(route && route.reachable ? route.path : [state.me], 0.3);
  }

  async function share() {
    const hash =
      state.sel || !state.stops.length
        ? C.formatMapHash({ hex: state.sel })
        : C.formatMapHash({ route: [state.me, ...state.stops], steps: state.reserve });
    const url = location.origin + "/info-map" + hash;
    try {
      if (media("(pointer: coarse)").matches && navigator.share) return await navigator.share({ url });
      await navigator.clipboard.writeText(url);
      toast("Ссылка скопирована");
    } catch (e) {
      if (!e || e.name !== "AbortError") window.prompt("Скопируйте ссылку", url);
    }
  }

  const ACT = {
    kind(b) {
      const k = b.dataset.kind;
      if (state.only.has(k)) state.only.delete(k);
      else state.only.add(k);
      if (state.only.size === KINDS.length) state.only.clear();
      shell.querySelectorAll("[data-kind]").forEach(el => {
        el.setAttribute("aria-pressed", String(state.only.has(el.dataset.kind)));
      });
      listScroll = 0;
      body.scrollTop = 0;
      render();
    },
    "clear-search"() {
      state.query = search.value = "";
      syncSearch();
      search.focus();
    },
    "close-card": () => select(null),
    pick: () => setPicking(true),
    "cancel-pick": () => setPicking(false),
    here() {
      if (!setMe(state.sel)) return;
      state.sel = null;
      render();
      showCells([state.me], 0.3);
    },
    "forget-me"() {
      foreign = false;
      state.me = null;
      persist();
      render();
    },
    arrived: arrive,
    "add-stop"() {
      if (state.stops.length >= C.MAX_WAYPOINTS - 1) return toast("В маршруте уже семь точек, больше не поместится");
      foreign = false;
      state.stops = [...state.stops, state.sel];
      state.sel = null;
      persist();
      render();
    },
    "del-stop"(b) {
      foreign = false;
      state.stops = state.stops.filter((_, i) => i !== Number(b.dataset.i));
      state.sel = null;
      persist();
      render();
    },
    "clear-route"() {
      foreign = false;
      state.stops = [];
      persist();
      render();
    },
    shorten() {
      const better = C.shorterOrder(state.me, state.stops, DATA);
      if (!better) return;
      foreign = false;
      state.stops = better.stops;
      persist();
      render();
    },
    check() {
      const k = keyOf(state.sel);
      if (!state.checked.delete(k)) state.checked.add(k);
      persist();
      render();
    },
    "reset-checked"() {
      state.checked.clear();
      persist();
      render();
    },
    pin() {
      const k = keyOf(state.sel);
      if (!state.pins.delete(k)) state.pins.set(k, { ...state.sel, label: "Метка" });
      persist();
      render();
    },
    share,
    sheet: () => setSheet(!sheetOpen),
    "zoom-in": () => zoomAt(1.6, null, null, true),
    "zoom-out": () => zoomAt(1 / 1.6, null, null, true),
    fit: () => fitAll(true),
    layers: () => setLayers(layersEl.hidden),
    full: () => setFull(!shell.classList.contains("is-full")),
    retry: loadMap
  };

  function setLayers(open) {
    layersEl.hidden = !open;
    shell.querySelector('[data-act="layers"]').setAttribute("aria-expanded", String(open));
  }
  function syncLayers() {
    layersEl.querySelectorAll("[data-layer]").forEach(i => (i.checked = state.layers[i.dataset.layer]));
    $("zmLegend").hidden = !state.layers.heights;
  }
  layersEl.addEventListener("change", e => {
    state.layers[e.target.dataset.layer] = e.target.checked;
    syncLayers();
    persist();
    requestDraw();
  });

  /* Весь экран: карту переносим в <body>, потому что у .result-panel размытие, и fixed внутри неё не накрыл бы шапку */
  const holder = document.createComment("zm");
  function setFull(on) {
    if (on === shell.classList.contains("is-full")) return;
    if (on) {
      shell.replaceWith(holder);
      document.body.append(shell);
    } else holder.replaceWith(shell);
    shell.classList.toggle("is-full", on);
    document.documentElement.classList.toggle("zm-lock", on);
    for (const el of document.body.children) {
      if (el === shell || el.tagName === "SCRIPT") continue;
      if (on && !el.inert) {
        el.inert = true;
        el.dataset.zmInert = "";
      } else if (!on && "zmInert" in el.dataset) {
        el.inert = false;
        delete el.dataset.zmInert;
      }
    }
    const b = shell.querySelector('[data-act="full"]');
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? "Обычный размер" : "На весь экран";
    b.setAttribute("aria-label", b.title);
    b.focus({ preventScroll: true });
    resize();
    fitSheet();
    dock();
  }

  shell.addEventListener("click", e => {
    const b = e.target.closest("[data-act], [data-go]");
    if (!e.target.closest(".zm-layers, [data-act='layers']")) setLayers(false);
    if (!b) return;
    if (b.dataset.go) {
      const [q, r] = b.dataset.go.split(",").map(Number);
      /* ищем своё место по номеру клетки: строка поиска сразу ставит отметку */
      if (state.picking) {
        if (setMe({ q, r })) {
          state.query = search.value = "";
          syncSearch();
          showCells([state.me], 0.3);
        }
        return;
      }
      return select({ q, r });
    }
    ACT[b.dataset.act](b);
  });
  panel.addEventListener("input", e => {
    if (e.target.id !== "zmReserve") return;
    foreign = false;
    state.reserve = C.clampStepReserve(e.target.value);
    $("zmReserveOut").textContent = state.reserve;
    e.target.style.setProperty("--p", (state.reserve / C.MAX_STEP_RESERVE) * 100 + "%");
    persist();
    /* сам ползунок не перерисовываем: его держит палец */
    recompute();
    const top = body.scrollTop;
    body.innerHTML = { search: searchView, card: cardView, route: routeView, list: listView }[view]();
    body.scrollTop = top;
    requestDraw();
  });
  /* строка списка под мышью подсвечивает точку на карте */
  panel.addEventListener("pointerover", e => {
    const b = e.pointerType === "mouse" && e.target.closest("[data-go]");
    const next = b ? DATA.activitiesByKey.get(b.dataset.go) || null : null;
    if (next !== state.hover) {
      state.hover = next;
      requestDraw();
    }
  });
  panel.addEventListener("pointerleave", () => {
    state.hover = null;
    requestDraw();
  });

  function syncSearch() {
    shell.querySelector(".zm-find-x").hidden = !state.query;
    render();
    if (state.query) setSheet(true);
  }
  search.addEventListener("input", () => {
    state.query = search.value.trim();
    syncSearch();
  });
  search.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      const first = body.querySelector("[data-go]");
      if (state.query && first) {
        first.click();
        search.blur();
      }
    } else if (e.key === "Escape" && state.query) {
      e.stopPropagation();
      ACT["clear-search"]();
    }
  });

  /* ---------- мышь и пальцы ---------- */

  const pointers = new Map();
  let drag = null;

  /* что под указателем: сначала значок, потом клетка */
  function hit(px, py, touch) {
    const reach = markerR() + (touch ? 9 : 3);
    let best = null;
    for (const a of DATA.activities) {
      if (!shown(a) && !state.stops.some(s => same(s, a))) continue;
      const d = Math.hypot(sx(a) - px, sy(a) - py);
      if (d <= reach && (!best || d < best.d)) best = { a, d };
    }
    if (best) return { act: best.a };
    if (state.layers.names) {
      for (const p of cam.k > 0.34 ? [...DATA.landmarks, ...DATA.extraPois] : DATA.landmarks)
        if (Math.hypot(sx(p) - px, sy(p) - py) < (touch ? 16 : 9)) return { place: p };
    }
    const tile = C.pickHexAtPixel((px - cam.x) / cam.k, (py - cam.y) / cam.k, DATA.hitTiles);
    return tile ? { tile } : {};
  }

  const local = e => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function tap(p, touch) {
    const h = hit(p.x, p.y, touch);
    const cell = h.act || h.place || h.tile;
    if (state.picking) {
      if (!cell) return;
      if (cellsTooSmall()) {
        const t = DATA.tilesByKey.get(keyOf(cell));
        moveCam(centered(t.x, t.y, 0.64), true);
        ask.firstChild.textContent = "Теперь нажмите свою клетку";
        return;
      }
      if (setMe(cell)) {
        render();
        if (state.sel && route && route.reachable) showCells(route.path, 0.16);
      }
      return;
    }
    /* на общем плане пустое место закрывает карточку, при приближении - открывает клетку */
    if (h.tile && cellsTooSmall()) return state.sel ? select(null) : undefined;
    select(cell || null);
  }

  canvas.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    anim = glide = null;
    tip.hidden = true;
    const p = local(e);
    if (pointers.size === 1) drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, t: e.timeStamp, vx: 0, vy: 0, moved: false };
    else drag.moved = true;
  });
  canvas.addEventListener("pointermove", e => {
    const p = local(e);
    const old = pointers.get(e.pointerId);
    if (!old) return e.pointerType === "mouse" ? hover(p) : undefined;
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
      const was = Math.hypot(old.x - other.x, old.y - other.y);
      const now = Math.hypot(p.x - other.x, p.y - other.y);
      cam.x += (p.x - old.x) / 2;
      cam.y += (p.y - old.y) / 2;
      pointers.set(e.pointerId, p);
      if (was > 0) zoomAt(now / was, (p.x + other.x) / 2, (p.y + other.y) / 2);
      return;
    }
    pointers.set(e.pointerId, p);
    if (!drag.moved && Math.hypot(p.x - drag.x0, p.y - drag.y0) < (e.pointerType === "mouse" ? 4 : 9)) return;
    if (!drag.moved) {
      drag.moved = true;
      stage.classList.add("is-drag");
    }
    const dt = Math.max(1, e.timeStamp - drag.t);
    drag.vx = drag.vx * 0.6 + ((p.x - drag.x) / dt) * 0.4;
    drag.vy = drag.vy * 0.6 + ((p.y - drag.y) / dt) * 0.4;
    cam.x += p.x - drag.x;
    cam.y += p.y - drag.y;
    clampCam(cam);
    Object.assign(drag, { x: p.x, y: p.y, t: e.timeStamp });
    requestDraw();
  });
  const release = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) {
      const [p] = pointers.values();
      Object.assign(drag, { x: p.x, y: p.y, t: e.timeStamp, vx: 0, vy: 0 });
      return;
    }
    stage.classList.remove("is-drag");
    if (e.type === "pointercancel") return;
    if (!drag.moved) return tap(local(e), e.pointerType !== "mouse");
    if (!calm.matches && e.timeStamp - drag.t < 60 && Math.hypot(drag.vx, drag.vy) > 0.15) {
      glide = { x: drag.vx * 14, y: drag.vy * 14 };
      requestDraw();
    }
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("dblclick", e => {
    const p = local(e);
    zoomAt(2, p.x, p.y, true);
  });

  function hover(p) {
    const h = hit(p.x, p.y, false);
    const cell = h.act || h.place || (cellsTooSmall() ? null : h.tile) || null;
    canvas.style.cursor = h.act || h.place || state.picking ? "pointer" : "";
    if (!same(cell, state.hover)) {
      state.hover = cell;
      requestDraw();
    }
    tip.hidden = !cell;
    if (!cell) return;
    let text = h.act || h.place ? nameOf(cell) : coords(cell);
    if (state.me && !same(cell, state.me) && h.act) {
      const steps = C.stepsToActivity(distances(state.me), state.me, cell);
      if (steps) text += " · " + time(C.estimateTravel(steps, state.reserve).waitMinutes);
    }
    tip.textContent = text;
    const w = tip.offsetWidth;
    tip.style.transform =
      "translate(" +
      Math.round(Math.min(size.w - w - 6, Math.max(6, p.x + 14))) +
      "px," +
      Math.round(Math.max(6, p.y - 38)) +
      "px)";
  }
  canvas.addEventListener("pointerleave", () => {
    tip.hidden = true;
    if (!state.hover) return;
    state.hover = null;
    requestDraw();
  });

  /* Колесо приближает карту, но не перехватывает прокрутку страницы, если человек просто листает мимо */
  let scrolledAt = 0;
  canvas.addEventListener(
    "wheel",
    e => {
      const out = e.deltaY > 0 && cam.k <= clampK(0) * 1.001;
      if (!shell.classList.contains("is-full") && !e.ctrlKey && (out || performance.now() - scrolledAt < 350)) {
        scrolledAt = performance.now();
        return;
      }
      e.preventDefault();
      tip.hidden = true;
      const p = local(e);
      const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      zoomAt(Math.exp(-px * (e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y);
      updateAsk();
    },
    { passive: false }
  );

  canvas.addEventListener("keydown", e => {
    const step = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key];
    if (step) moveCam(clampCam({ k: cam.k, x: cam.x + step[0], y: cam.y + step[1] }), true);
    else if (e.key === "+" || e.key === "=") ACT["zoom-in"]();
    else if (e.key === "-") ACT["zoom-out"]();
    else if (e.key === "0") ACT.fit();
    else return;
    e.preventDefault();
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || e.defaultPrevented || !visible()) return;
    if (!layersEl.hidden) setLayers(false);
    else if (state.picking) setPicking(false);
    else if (shell.contains(document.activeElement) && state.sel) select(null);
    else if (shell.classList.contains("is-full")) setFull(false);
  });

  /* Шторку тянут за ручку или нажимают на неё */
  const grip = panel.querySelector(".zm-grip");
  let pull = null;
  grip.addEventListener("pointerdown", e => {
    pull = e.clientY;
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener("pointerup", e => {
    const d = e.clientY - pull;
    if (Math.abs(d) < 12) return;
    setSheet(d < 0);
    /* это был жест, а не нажатие */
    grip.addEventListener("click", ev => ev.stopPropagation(), { once: true, capture: true });
  });

  /* На телефоне палец листает страницу, пока карта не встала на место, и только потом двигает карту */
  function dock() {
    const head = document.querySelector(".site-header");
    const top = shell.getBoundingClientRect().top - (head ? head.offsetHeight : 0);
    stage.classList.toggle("is-docked", shell.classList.contains("is-full") || top < 48);
  }
  window.addEventListener(
    "scroll",
    () => {
      scrolledAt = performance.now();
      dock();
    },
    { passive: true }
  );

  /* ---------- запуск ---------- */

  function openHash() {
    const h = C.parseMapHash(location.hash);
    if (!h) return false;
    const stops = h.route.filter(onMap);
    const from = walkable(stops[0]);
    if (from && stops.length > 1) {
      foreign = true;
      state.me = from;
      state.stops = stops.slice(1);
      if (h.steps !== null) state.reserve = h.steps;
    }
    state.sel = onMap(h.hex) && !state.stops.length ? h.hex : null;
    return Boolean(state.sel || stops.length);
  }

  let active = false;
  function activate() {
    if (!visible()) return;
    loadMap();
    if (active) {
      resize();
      dock();
      return requestDraw();
    }
    active = true;
    const linked = openHash();
    syncLayers();
    render();
    resize();
    dock();
    if (linked || state.stops.length)
      showCells(route && route.path.length ? route.path : [state.sel || state.stops[0]], 0.16);
  }

  new ResizeObserver(() => {
    resize();
    fitSheet();
  }).observe(stage);
  sheetMode.addEventListener("change", () => {
    setSheet(false);
    render();
  });
  window.addEventListener("zone:info-section", e => {
    if (e.detail === "map") activate();
    else setFull(false);
  });
  window.addEventListener("hashchange", () => {
    if (!visible() || !openHash()) return;
    render();
    showCells(route && route.path.length ? route.path : [state.sel], 0.16);
  });
  document.addEventListener("visibilitychange", activate);
  /* время прибытия идёт вместе с часами */
  setInterval(() => {
    if (!visible()) return;
    body.querySelectorAll("[data-eta]").forEach(el => (el.textContent = C.formatArrival(Number(el.dataset.eta))));
  }, 20000);
  if (document.fonts && document.fonts.load)
    document.fonts.load("500 15px Oswald", "Вышка").then(requestDraw, () => {});
  activate();
})();
