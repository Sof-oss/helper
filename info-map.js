/* Интерактивная «Карта Зоны» на странице «Информация». */
(function () {
  "use strict";

  var root = document.getElementById("mapRoot");
  if (!root) return;

  var C = typeof ZoneMapCore !== "undefined" ? ZoneMapCore : null;
  var RAW = typeof ZONE_MAP_DATA !== "undefined" ? ZONE_MAP_DATA : null;
  if (!C || !RAW) return;

  var DATA = C.unpackData(RAW);
  var MAP_IMAGE_SRC = "/assets/map-outskirts.webp";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var ICON_PALETTE = {
    boss: {
      primary: "#dc504a",
      secondary: "#7a2824",
      outline: "#0b0c0b",
      cavity: "rgba(28, 29, 20, 0.86)"
    },
    stash: {
      primary: "#a66ad4",
      outline: "#0b0c0b",
      cavity: "transparent"
    },
    anomaly: {
      primary: "#dc504a",
      outline: "#0b0c0b",
      cavity: "transparent"
    },
    faction: {
      primary: "#76a9c5",
      secondary: "rgba(20, 28, 32, 0.56)",
      outline: "#0b0c0b",
      cavity: "rgba(20, 28, 32, 0.56)"
    }
  };

  var ICON_PATHS = {
    boss: {
      skullOuter:
        "M64 13 C38 13 22 29 22 50 C22 57 24 62 27 65 C24 69 24 75 30 80 C34 84 39 87 40 91 L40 104 C40 109 45 112 50 111 C54 113 59 113 64 112 C69 113 74 113 78 111 C83 112 88 109 88 104 L88 91 C89 87 94 84 98 80 C104 75 104 69 101 65 C104 62 106 57 106 50 C106 29 90 13 64 13 Z",
      jawBlock:
        "M40 89 Q64 93 88 89 L88 104 C88 109 83 112 78 111 C74 113 69 113 64 112 C59 113 54 113 50 111 C45 112 40 109 40 104 Z",
      leftEye: "M32 54 C42 56 51 60 56 65 C55 71 48 74 39 72 C33 70 30 62 32 54 Z",
      rightEye: "M96 54 C86 56 77 60 72 65 C73 71 80 74 89 72 C95 70 98 62 96 54 Z",
      nose: "M64 70 L71 83 Q64 86 57 83 Z",
      details: "M53 53 L59 59 M75 53 L69 59 M52 91 L52 110 M64 92 L64 111 M76 91 L76 110"
    },
    stash: {
      ringCx: 64,
      ringCy: 64,
      ringR: 54,
      triangles: ["M64 24.5 L48.5 51.3 L79.5 51.3 Z", "M45.5 56.2 L30 83 L61 83 Z", "M82.5 56.2 L67 83 L98 83 Z"]
    },
    anomaly: {
      outerStar:
        "M64 10 Q70 30 78 33 Q93 24 103 23 Q94 40 96 49 Q111 55 119 63 Q99 69 96 77 Q105 93 105 103 Q88 94 79 96 Q73 111 65 119 Q59 99 51 96 Q35 105 25 105 Q34 88 32 79 Q17 73 9 65 Q29 59 32 51 Q23 35 23 25 Q40 34 49 32 Q55 17 64 10 Z",
      innerHole: "M64 46 A18 18 0 1 0 64 82 A18 18 0 1 0 64 46 Z"
    },
    faction: {
      shieldOuter: "M20 14 H108 V71 L64 114 L20 71 Z",
      shieldInner: "M32 26 H96 V66 L64 98 L32 66 Z",
      fistBody:
        "M52 92 L52 79 C46 77 42 71 42 63 L42 48 C42 43 46 40 50 40 C51 35 55 32 60 33 C62 31 68 31 71 34 C76 34 80 37 81 42 C85 43 87 47 87 52 L87 64 C87 72 82 78 76 80 L76 92 L64 102 Z",
      fistDetails:
        "M52 40 L52 54 M62 34 L62 54 M73 35 L73 54 M43 58 C49 54 66 54 71 61 C73 65 69 71 62 71 L46 71 M68 58 L79 58"
    }
  };

  function activityIconSvg(kind, size) {
    var s = size || 18;
    var pal = ICON_PALETTE[kind] || ICON_PALETTE.faction;
    var head =
      '<svg class="zm-act-svg" width="' +
      s +
      '" height="' +
      s +
      '" viewBox="0 0 128 128" fill="none" aria-hidden="true">';
    if (kind === "boss") {
      var b = ICON_PATHS.boss;
      return (
        head +
        '<path d="' +
        b.skullOuter +
        '" fill="' +
        pal.primary +
        '"/>' +
        '<path d="' +
        b.jawBlock +
        '" fill="' +
        pal.secondary +
        '"/>' +
        '<path d="' +
        b.skullOuter +
        '" stroke="' +
        pal.outline +
        '" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<path d="' +
        b.details +
        '" stroke="' +
        pal.outline +
        '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="' +
        b.leftEye +
        '" fill="' +
        pal.cavity +
        '" stroke="' +
        pal.outline +
        '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="' +
        b.rightEye +
        '" fill="' +
        pal.cavity +
        '" stroke="' +
        pal.outline +
        '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="' +
        b.nose +
        '" fill="' +
        pal.cavity +
        '" stroke="' +
        pal.outline +
        '" stroke-width="5" stroke-linejoin="round"/>' +
        "</svg>"
      );
    }
    if (kind === "stash") {
      var st = ICON_PATHS.stash;
      var tris = st.triangles
        .map(function (d) {
          return (
            '<path d="' +
            d +
            '" fill="' +
            pal.primary +
            '" stroke="' +
            pal.outline +
            '" stroke-width="7" stroke-linejoin="round" style="paint-order:stroke fill"/>'
          );
        })
        .join("");
      return (
        head +
        '<circle cx="' +
        st.ringCx +
        '" cy="' +
        st.ringCy +
        '" r="' +
        st.ringR +
        '" stroke="' +
        pal.outline +
        '" stroke-width="14"/>' +
        '<circle cx="' +
        st.ringCx +
        '" cy="' +
        st.ringCy +
        '" r="' +
        st.ringR +
        '" stroke="' +
        pal.primary +
        '" stroke-width="7"/>' +
        tris +
        "</svg>"
      );
    }
    if (kind === "anomaly") {
      var an = ICON_PATHS.anomaly;
      return (
        head +
        '<path d="' +
        an.outerStar +
        " " +
        an.innerHole +
        '" fill="' +
        pal.primary +
        '" fill-rule="evenodd"/>' +
        '<path d="' +
        an.outerStar +
        '" stroke="' +
        pal.outline +
        '" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<path d="' +
        an.innerHole +
        '" stroke="' +
        pal.outline +
        '" stroke-width="6.5" stroke-linejoin="round"/>' +
        "</svg>"
      );
    }
    var fc = ICON_PATHS.faction;
    return (
      head +
      '<path d="' +
      fc.shieldInner +
      '" fill="' +
      pal.cavity +
      '"/>' +
      '<path d="' +
      fc.shieldOuter +
      " " +
      fc.shieldInner +
      '" fill="' +
      pal.primary +
      '" fill-rule="evenodd"/>' +
      '<path d="' +
      fc.shieldOuter +
      '" stroke="' +
      pal.outline +
      '" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="' +
      fc.shieldInner +
      '" stroke="' +
      pal.outline +
      '" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="' +
      fc.fistBody +
      '" fill="' +
      pal.primary +
      '" stroke="' +
      pal.outline +
      '" stroke-width="10" stroke-linejoin="round" style="paint-order:stroke fill"/>' +
      '<path d="' +
      fc.fistDetails +
      '" stroke="' +
      pal.outline +
      '" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg>"
    );
  }

  function shellMarkup() {
    var counts = DATA.activityCounts;
    var totalAct = DATA.activities.length;
    var filterButtons = C.ACTIVITY_KINDS.map(function (k) {
      var m = C.ACTIVITY_META[k];
      var shortName = k === "faction" ? "Точки групп" : m.pluralLabel;
      return (
        '<button type="button" class="zm-filter-item active" data-zm-kind="' +
        k +
        '" aria-pressed="true" title="' +
        esc(m.pluralLabel) +
        '" style="--fk:' +
        m.color +
        '">' +
        '<span class="zm-filter-left">' +
        activityIconSvg(k, 17) +
        '<span class="zm-filter-name">' +
        esc(shortName) +
        "</span></span>" +
        '<span class="zm-filter-cnt">' +
        (counts[k] || 0) +
        "</span></button>"
      );
    }).join("");

    return (
      '<div class="zm-wrap">' +
      '<div class="zm-notice" role="note">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 10v6"/><path d="M12 7h.01"/></svg>' +
      "<span>Точки активностей могут меняться. У игроков на карте отображаются не все тайники, а только 3 случайных. Одновременно на карте находится не более двух боссов: после смерти предыдущего новый появляется примерно через 1 час в случайной точке. Время пути рассчитывается по 10 мин за гекс с учётом рельефа и преград.</span>" +
      "</div>" +
      '<div class="zm-shell" id="zmShell">' +
      '<div class="zm-stage">' +
      '<div class="zm-bar" role="toolbar" aria-label="Управление картой">' +
      '<div class="zm-search-box" id="zmSearchBox">' +
      '<svg class="zm-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input type="search" class="zm-search" id="zmSearch" autocomplete="off" placeholder="Поиск: (19, -4) или Вышка..." aria-label="Поиск по координатам, ориентиру или активности">' +
      '<button type="button" class="zm-search-clear" id="zmSearchClear" aria-label="Очистить поиск" hidden>&times;</button>' +
      '<div class="zm-search-drop" id="zmSearchDrop" hidden></div>' +
      "</div>" +
      '<div class="zm-tools">' +
      '<button type="button" class="zm-btn active" id="zmBtnGrid" aria-pressed="true" title="Показать или скрыть гексагональную сетку и координаты">Сетка</button>' +
      '<span class="zm-tool-sep" aria-hidden="true"></span>' +
      '<button type="button" class="zm-btn zm-btn-sq" id="zmZoomOut" aria-label="Уменьшить масштаб" title="Уменьшить">-</button>' +
      '<span class="zm-zoom-val" id="zmZoomLabel">10%</span>' +
      '<button type="button" class="zm-btn zm-btn-sq" id="zmZoomIn" aria-label="Увеличить масштаб" title="Увеличить">+</button>' +
      '<button type="button" class="zm-btn" id="zmZoomFit" title="Показать всю карту целиком">Вся карта</button>' +
      '<button type="button" class="zm-btn zm-btn-sq" id="zmExpand" aria-pressed="false" aria-label="Развернуть карту" title="Развернуть на весь экран">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>' +
      "</button>" +
      "</div>" +
      "</div>" +
      '<div class="zm-canvas-box" id="zmCanvasBox" data-mode="inspect" data-hovered-hex="" data-selected-hex="" data-route-steps="0" data-route-minutes="0" data-visible-activities="' +
      totalAct +
      '" data-map-loaded="0">' +
      '<canvas id="zmCanvas" data-testid="zone-map-canvas" aria-label="Интерактивная карта Зоны"></canvas>' +
      '<div class="zm-pick-hud" id="zmPickHud" hidden></div>' +
      '<div class="zm-loading" id="zmLoading">Загрузка карты Зоны...</div>' +
      "</div>" +
      '<div class="zm-foot">' +
      '<div class="zm-foot-info" id="zmFootInfo" aria-live="polite">Наведите курсор на карту, чтобы увидеть координаты гекса</div>' +
      '<div class="zm-foot-hint" id="zmFootHint">Shift+клик: отметить А / Б</div>' +
      "</div>" +
      "</div>" +
      '<aside class="zm-panel" aria-label="Активности и маршрут">' +
      '<section class="zm-sec" aria-label="Фильтр активностей">' +
      '<div class="zm-sec-head">' +
      "<h3>Активности</h3>" +
      '<span class="zm-coord" id="zmActCount">' +
      totalAct +
      " / " +
      totalAct +
      "</span>" +
      '<button type="button" class="zm-link-btn" id="zmToggleAllActs">Скрыть все</button>' +
      "</div>" +
      '<div class="zm-filter-grid" id="zmFilterGrid">' +
      filterButtons +
      "</div>" +
      "</section>" +
      '<section class="zm-sec zm-sec-route" id="zmRouteSec" aria-label="Расчёт пути" data-route-open="0">' +
      '<button type="button" class="zm-sec-toggle" id="zmRouteToggle" aria-expanded="false" aria-controls="zmRouteBodyWrap">' +
      '<span class="zm-sec-toggle-left"><span>Маршрут</span><span class="zm-route-badge" id="zmRouteBadge" hidden></span></span>' +
      '<span class="zm-sec-toggle-right"><span class="zm-sec-toggle-hint">А → Б</span><svg class="zm-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span>' +
      "</button>" +
      '<div class="zm-route-collapse" id="zmRouteBodyWrap" hidden>' +
      '<div class="zm-route-head-actions" id="zmRouteHeadActions" hidden>' +
      '<button type="button" class="zm-link-btn" id="zmSwapRoute" hidden title="Поменять старт А и финиш Б местами">Поменять А⇄Б</button>' +
      '<button type="button" class="zm-link-btn" id="zmClearRoute" hidden>Сбросить</button>' +
      "</div>" +
      '<div id="zmRouteBody"></div>' +
      "</div>" +
      "</section>" +
      "</aside>" +
      "</div>" +
      "</div>"
    );
  }

  root.innerHTML = shellMarkup();

  /* При пререндере (Node fakeDom в build.js) дальнейшая инициализация canvas не нужна */
  if (typeof window === "undefined" || typeof document.createElement !== "function") return;

  var canvas = document.getElementById("zmCanvas");
  var canvasBox = document.getElementById("zmCanvasBox");
  var shell = document.getElementById("zmShell");
  if (!canvas || !canvasBox || typeof canvas.getContext !== "function") return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var state = {
    showGrid: true,
    showActivities: true,
    kinds: { boss: true, stash: true, anomaly: true, faction: true },
    query: "",
    searchOpen: false,
    hovered: null,
    selected: { q: 19, r: -4 },
    pointA: null,
    pointB: null,
    pickTarget: null,
    pickWarn: "",
    route: null,
    routeOpen: false,
    cam: { x: 0, y: 0, scale: 0.25 },
    fittedOnce: false,
    imgReady: false,
    imgError: false,
    expanded: false
  };

  var mapImg = null;
  var mapLoadStarted = false;
  var needsDraw = true;
  var rafId = 0;

  var zoomLabel = document.getElementById("zmZoomLabel");
  var loadingEl = document.getElementById("zmLoading");
  var pickHudEl = document.getElementById("zmPickHud");
  var footInfoEl = document.getElementById("zmFootInfo");
  var footHintEl = document.getElementById("zmFootHint");
  var routeSecEl = document.getElementById("zmRouteSec");
  var routeToggleEl = document.getElementById("zmRouteToggle");
  var routeBadgeEl = document.getElementById("zmRouteBadge");
  var routeWrapEl = document.getElementById("zmRouteBodyWrap");
  var routeHeadActionsEl = document.getElementById("zmRouteHeadActions");
  var routeBodyEl = document.getElementById("zmRouteBody");
  var btnSwapRoute = document.getElementById("zmSwapRoute");
  var btnClearRoute = document.getElementById("zmClearRoute");
  var actCountEl = document.getElementById("zmActCount");
  var btnToggleAllActs = document.getElementById("zmToggleAllActs");
  var searchBoxEl = document.getElementById("zmSearchBox");
  var searchEl = document.getElementById("zmSearch");
  var searchClearEl = document.getElementById("zmSearchClear");
  var searchDropEl = document.getElementById("zmSearchDrop");
  var btnGrid = document.getElementById("zmBtnGrid");
  var btnExpand = document.getElementById("zmExpand");

  function clampScale(s) {
    return Math.min(2.4, Math.max(0.1, s));
  }

  function requestDraw() {
    needsDraw = true;
    if (!rafId && typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  }

  function getVisibleActivities() {
    return C.filterActivities(DATA.activities, {
      showActivities: state.showActivities,
      kinds: state.kinds
    });
  }

  function fitToView() {
    var rect = canvasBox.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    var pad = 24;
    var sx = (rect.width - pad * 2) / C.MAP_WIDTH;
    var sy = (rect.height - pad * 2) / C.MAP_HEIGHT;
    var sc = clampScale(Math.min(sx, sy));
    state.cam.scale = sc;
    state.cam.x = (rect.width - C.MAP_WIDTH * sc) / 2;
    state.cam.y = (rect.height - C.MAP_HEIGHT * sc) / 2;
    state.fittedOnce = true;
    updateZoomUi();
    requestDraw();
  }

  function focusHex(q, r, minScale) {
    var rect = canvasBox.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    var p = C.hexToPixel(q, r, DATA.tilesByKey);
    if (minScale && state.cam.scale < minScale) {
      state.cam.scale = clampScale(minScale);
    }
    state.cam.x = rect.width / 2 - p.x * state.cam.scale;
    state.cam.y = rect.height / 2 - p.y * state.cam.scale;
    updateZoomUi();
    requestDraw();
  }

  function zoomBy(factor, clientX, clientY) {
    var rect = canvasBox.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    var cx = clientX !== undefined ? clientX - rect.left : rect.width / 2;
    var cy = clientY !== undefined ? clientY - rect.top : rect.height / 2;
    var next = clampScale(state.cam.scale * factor);
    if (next === state.cam.scale) return;
    var wx = (cx - state.cam.x) / state.cam.scale;
    var wy = (cy - state.cam.y) / state.cam.scale;
    state.cam.scale = next;
    state.cam.x = cx - wx * next;
    state.cam.y = cy - wy * next;
    updateZoomUi();
    requestDraw();
  }

  function updateZoomUi() {
    if (zoomLabel) zoomLabel.textContent = Math.round(state.cam.scale * 100) + "%";
  }

  function ensureMapLoaded() {
    if (mapLoadStarted) return;
    mapLoadStarted = true;
    mapImg = new Image();
    mapImg.decoding = "async";
    mapImg.onload = function () {
      state.imgReady = true;
      canvasBox.setAttribute("data-map-loaded", "1");
      if (loadingEl) loadingEl.hidden = true;
      if (!state.fittedOnce) fitToView();
      requestDraw();
    };
    mapImg.onerror = function () {
      state.imgError = true;
      if (loadingEl) loadingEl.textContent = "Не удалось загрузить карту.";
    };
    mapImg.src = MAP_IMAGE_SRC;
  }

  function recomputeRoute() {
    state.route = state.pointA && state.pointB ? C.computeRoute([state.pointA, state.pointB], DATA.tilesByKey) : null;
    renderRoutePanel();
    updateControlsUi();
    syncAttrs();
    requestDraw();
  }

  function assignRoutePoint(slot, q, r, fromMapClick) {
    var tile = DATA.tilesByKey.get(C.hexKey(q, r));
    if (!tile) return false;
    if (tile.blocked) {
      state.pickWarn = "Гекс (" + q + ", " + r + ") непроходим - выберите другой";
      updateControlsUi();
      return false;
    }
    state.pickWarn = "";
    state.routeOpen = true;
    var pt = { q: tile.q, r: tile.r };
    if (slot === "A") {
      state.pointA = pt;
      if (state.pointB && state.pointB.q === pt.q && state.pointB.r === pt.r) {
        state.pointB = null;
      }
    } else {
      state.pointB = pt;
      if (state.pointA && state.pointA.q === pt.q && state.pointA.r === pt.r) {
        state.pointA = null;
      }
    }
    if (fromMapClick && state.pickTarget === slot) {
      if (slot === "A" && !state.pointB) state.pickTarget = "B";
      else if (slot === "B" && !state.pointA) state.pickTarget = "A";
      else state.pickTarget = null;
    }
    recomputeRoute();
    return true;
  }

  function toggleRouteOpen() {
    state.routeOpen = !state.routeOpen;
    updateControlsUi();
  }

  function togglePickTarget(slot) {
    state.pickWarn = "";
    state.routeOpen = true;
    state.pickTarget = state.pickTarget === slot ? null : slot;
    renderRoutePanel();
    updateControlsUi();
  }

  function clearRouteSlot(slot) {
    state.pickWarn = "";
    if (slot === "A") state.pointA = null;
    else state.pointB = null;
    recomputeRoute();
  }

  function clearAllRoute() {
    state.pointA = null;
    state.pointB = null;
    state.pickTarget = null;
    state.pickWarn = "";
    recomputeRoute();
  }

  function swapRoutePoints() {
    var tmp = state.pointA;
    state.pointA = state.pointB;
    state.pointB = tmp;
    state.pickWarn = "";
    recomputeRoute();
  }

  function syncAttrs() {
    canvasBox.setAttribute("data-mode", state.pickTarget ? "route" : "inspect");
    canvasBox.setAttribute("data-pick-target", state.pickTarget || "");
    canvasBox.setAttribute("data-hovered-hex", state.hovered ? state.hovered.q + "," + state.hovered.r : "");
    canvasBox.setAttribute("data-selected-hex", state.selected ? state.selected.q + "," + state.selected.r : "");
    canvasBox.setAttribute(
      "data-route-steps",
      state.route && state.route.allReachable ? String(state.route.totalSteps) : "0"
    );
    canvasBox.setAttribute(
      "data-route-minutes",
      state.route && state.route.allReachable ? String(state.route.totalMinutes) : "0"
    );
    canvasBox.setAttribute("data-visible-activities", String(getVisibleActivities().length));
  }

  function describeHexShort(q, r) {
    var act = DATA.activitiesByKey.get(C.hexKey(q, r));
    var near = C.findNearestLandmark(q, r, DATA.landmarks);
    if (act) {
      var m = C.ACTIVITY_META[act.kind];
      return (m ? m.label : act.kind) + (near && near.distance === 0 ? " · " + near.landmark.name : "");
    }
    if (near && near.distance === 0) {
      return near.landmark.name;
    }
    return "Точка на карте";
  }

  function renderFoot() {
    if (footInfoEl) {
      var h = state.hovered || state.selected;
      if (!h) {
        footInfoEl.textContent = "Наведите курсор на карту, чтобы увидеть координаты гекса";
      } else {
        var tile = DATA.tilesByKey.get(C.hexKey(h.q, h.r));
        if (tile) {
          var act = DATA.activitiesByKey.get(C.hexKey(tile.q, tile.r));
          var parts = ['<span class="zm-coord">(' + tile.q + ", " + tile.r + ")</span>"];
          if (act && state.showActivities && state.kinds[act.kind] !== false) {
            var m = C.ACTIVITY_META[act.kind];
            parts.push('<span class="zm-sep">·</span><span>' + esc(m ? m.label : act.kind) + "</span>");
          }
          footInfoEl.innerHTML = parts.join("");
        }
      }
    }

    if (footHintEl) {
      if (state.pickTarget) {
        footHintEl.classList.add("is-picking");
        footHintEl.textContent =
          state.pickWarn ||
          (state.pickTarget === "A"
            ? "Кликните гекс для старта А · Esc - отмена"
            : "Кликните гекс для финиша Б · Esc - отмена");
      } else {
        footHintEl.classList.remove("is-picking");
        footHintEl.textContent = "Shift+клик: отметить А / Б";
      }
    }
  }

  function renderPickHud() {
    if (!pickHudEl) return;
    if (!state.pickTarget) {
      pickHudEl.hidden = true;
      pickHudEl.innerHTML = "";
      return;
    }
    var isA = state.pickTarget === "A";
    var text = state.pickWarn
      ? state.pickWarn
      : isA
        ? "Кликните точку старта А на карте"
        : "Кликните точку финиша Б на карте";
    pickHudEl.hidden = false;
    pickHudEl.classList.toggle("is-warn", Boolean(state.pickWarn));
    pickHudEl.innerHTML =
      '<span class="zm-wp-badge ' +
      (isA ? "is-a" : "is-b") +
      '">' +
      (isA ? "А" : "Б") +
      "</span>" +
      '<span class="zm-pick-hud-text">' +
      esc(text) +
      "</span>" +
      '<button type="button" class="zm-pick-hud-cancel" id="zmCancelPick">Отмена</button>';
  }

  function renderSlotCard(slot, pt, selTile) {
    var isA = slot === "A";
    var letter = isA ? "А" : "Б";
    var cls = isA ? "is-a" : "is-b";
    var picking = state.pickTarget === slot;
    var sameAsSelected = Boolean(pt && selTile && pt.q === selTile.q && pt.r === selTile.r);
    var canUseSelected = Boolean(selTile && !selTile.blocked && !sameAsSelected);

    var mainHtml;
    if (pt) {
      mainHtml =
        '<button type="button" class="zm-slot-focus" data-zm-focus-slot="' +
        slot +
        '" title="Показать точку на карте">' +
        '<span class="zm-slot-title">' +
        esc(describeHexShort(pt.q, pt.r)) +
        "</span>" +
        '<span class="zm-coord">(' +
        pt.q +
        ", " +
        pt.r +
        ")</span></button>" +
        '<button type="button" class="zm-wp-del" data-zm-clear-slot="' +
        slot +
        '" aria-label="Убрать точку ' +
        letter +
        '" title="Убрать точку">&times;</button>';
    } else {
      mainHtml =
        '<button type="button" class="zm-slot-empty" data-zm-pick="' +
        slot +
        '">' +
        (picking ? "Кликните гекс на карте..." : isA ? "Старт не выбран" : "Финиш не выбран") +
        "</button>";
    }

    var selBtnLabel = selTile ? "Из гекса (" + selTile.q + ", " + selTile.r + ")" : "Выбранный гекс";
    var selBtnTitle = !selTile
      ? "Сначала выберите гекс на карте"
      : selTile.blocked
        ? "Выбранный гекс непроходим"
        : sameAsSelected
          ? "Эта точка уже задана"
          : "Подставить выбранный гекс (" + selTile.q + ", " + selTile.r + ")";

    return (
      '<div class="zm-slot ' +
      cls +
      (pt ? " is-filled" : " is-blank") +
      (picking ? " is-picking" : "") +
      '">' +
      '<div class="zm-slot-top">' +
      '<span class="zm-wp-badge ' +
      cls +
      '">' +
      letter +
      "</span>" +
      mainHtml +
      "</div>" +
      '<div class="zm-slot-actions">' +
      '<button type="button" class="zm-slot-btn' +
      (picking ? " is-active" : "") +
      '" data-zm-pick="' +
      slot +
      '" aria-pressed="' +
      String(picking) +
      '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>' +
      "<span>" +
      (picking ? "Отмена" : "На карте") +
      "</span></button>" +
      '<button type="button" class="zm-slot-btn" data-zm-use-sel="' +
      slot +
      '"' +
      (canUseSelected ? "" : " disabled") +
      ' title="' +
      esc(selBtnTitle) +
      '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.4-6-10.5a6 6 0 1 1 12 0C18 15.6 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2"/></svg>' +
      "<span>" +
      esc(selBtnLabel) +
      "</span></button>" +
      "</div></div>"
    );
  }

  function renderRoutePanel() {
    if (!routeBodyEl) return;
    var selTile = state.selected ? DATA.tilesByKey.get(C.hexKey(state.selected.q, state.selected.r)) : null;
    var r = state.route;

    var slotsHtml =
      '<div class="zm-route-track">' +
      renderSlotCard("A", state.pointA, selTile) +
      renderSlotCard("B", state.pointB, selTile) +
      "</div>";

    var summary = "";
    if (state.pointA && state.pointB && r) {
      if (r.allReachable) {
        var details = ["по прямой " + r.straightDistance];
        if (r.detourSteps > 0) details.push("обход +" + r.detourSteps);
        summary =
          '<div class="zm-route-summary" data-testid="route-summary">' +
          '<div class="zm-route-main">' +
          '<span class="zm-route-time">' +
          esc(C.formatMinutes(r.totalMinutes)) +
          "</span>" +
          '<span class="zm-route-steps">' +
          esc(C.pluralHexes(r.totalSteps)) +
          "</span>" +
          "</div>" +
          '<div class="zm-route-sub">' +
          esc(details.join(" · ")) +
          "</div></div>";
      } else {
        summary = '<div class="zm-route-err">' + esc(C.routeFailureText(r.firstFailureReason)) + "</div>";
      }
    }

    routeBodyEl.innerHTML = slotsHtml + summary;
  }

  function renderSearchDrop() {
    var visible = getVisibleActivities();
    if (actCountEl) {
      actCountEl.textContent = visible.length + " / " + DATA.activities.length;
    }

    if (!searchDropEl) return;
    var q = state.query.trim().toLowerCase();
    var showDrop = state.searchOpen && (q.length > 0 || document.activeElement === searchEl);
    searchDropEl.hidden = !showDrop;
    if (!showDrop) {
      syncAttrs();
      return;
    }

    var directCoord = C.parseCoordInput(q);
    var items = [];

    if (directCoord) {
      var tile = DATA.tilesByKey.get(C.hexKey(directCoord.q, directCoord.r));
      if (tile) {
        items.push(
          '<button type="button" class="zm-drop-row" data-zm-jump="' +
            tile.q +
            "," +
            tile.r +
            '">' +
            '<span class="zm-drop-main"><i class="zm-drop-dot" style="--fk:#9fdc9f"></i><span class="zm-drop-label">Перейти к гексу</span></span>' +
            '<span class="zm-coord">(' +
            tile.q +
            ", " +
            tile.r +
            ")</span></button>"
        );
      }
    }

    DATA.landmarks.forEach(function (lm) {
      var match =
        !q ||
        lm.name.toLowerCase().indexOf(q) >= 0 ||
        (directCoord && lm.q === directCoord.q && lm.r === directCoord.r) ||
        (lm.q + ", " + lm.r).indexOf(q) >= 0;
      if (!match) return;
      items.push(
        '<button type="button" class="zm-drop-row" data-zm-jump="' +
          lm.q +
          "," +
          lm.r +
          '">' +
          '<span class="zm-drop-main"><i class="zm-drop-dot" style="--fk:#ffcf8a"></i><span class="zm-drop-label">' +
          esc(lm.name) +
          "</span></span>" +
          '<span class="zm-coord">(' +
          lm.q +
          ", " +
          lm.r +
          ")</span></button>"
      );
    });

    if (state.showActivities && q.length > 0) {
      var matchedActs = C.filterActivities(DATA.activities, {
        showActivities: state.showActivities,
        kinds: state.kinds,
        query: state.query
      });
      matchedActs.slice(0, 12).forEach(function (a) {
        var meta = C.ACTIVITY_META[a.kind];
        var ot = C.objectTypeLabel(a.objectType);
        var label = (meta ? meta.label : a.kind) + (ot ? " · " + ot : "");
        if (a.nearestLandmark) label += " (" + a.nearestLandmark + ")";
        items.push(
          '<button type="button" class="zm-drop-row" data-zm-jump="' +
            a.q +
            "," +
            a.r +
            '">' +
            '<span class="zm-drop-main">' +
            activityIconSvg(a.kind, 16) +
            '<span class="zm-drop-label">' +
            esc(label) +
            "</span></span>" +
            '<span class="zm-coord">(' +
            a.q +
            ", " +
            a.r +
            ")</span></button>"
        );
      });
    }

    searchDropEl.innerHTML = items.length ? items.join("") : '<p class="zm-muted-note">Ничего не найдено.</p>';
    syncAttrs();
  }

  function anyKindActive() {
    return (
      state.showActivities &&
      C.ACTIVITY_KINDS.some(function (k) {
        return state.kinds[k] !== false;
      })
    );
  }

  function updateControlsUi() {
    if (btnGrid) {
      btnGrid.classList.toggle("active", state.showGrid);
      btnGrid.setAttribute("aria-pressed", String(state.showGrid));
    }
    var hasAnyPoint = Boolean(state.pointA || state.pointB);
    if (routeSecEl) {
      routeSecEl.setAttribute("data-route-open", state.routeOpen ? "1" : "0");
    }
    if (routeToggleEl) {
      routeToggleEl.setAttribute("aria-expanded", String(state.routeOpen));
    }
    if (routeWrapEl) {
      routeWrapEl.hidden = !state.routeOpen;
    }
    if (routeBadgeEl) {
      if (!state.routeOpen && hasAnyPoint) {
        routeBadgeEl.hidden = false;
        routeBadgeEl.textContent =
          state.route && state.route.allReachable
            ? C.formatMinutes(state.route.totalMinutes)
            : state.pointA && state.pointB
              ? "А → Б"
              : "1/2";
      } else {
        routeBadgeEl.hidden = true;
        routeBadgeEl.textContent = "";
      }
    }
    if (routeHeadActionsEl) {
      routeHeadActionsEl.hidden = !hasAnyPoint;
    }
    if (btnSwapRoute) {
      btnSwapRoute.hidden = !hasAnyPoint;
    }
    if (btnClearRoute) {
      btnClearRoute.hidden = !hasAnyPoint;
    }
    var hasAny = anyKindActive();
    if (btnToggleAllActs) {
      btnToggleAllActs.textContent = hasAny ? "Скрыть все" : "Показать все";
    }
    root.querySelectorAll("[data-zm-kind]").forEach(function (b) {
      var k = b.dataset.zmKind;
      var on = state.showActivities && state.kinds[k] !== false;
      b.classList.toggle("active", on);
      b.classList.toggle("is-muted", !state.showActivities);
      b.setAttribute("aria-pressed", String(on));
    });
    if (searchClearEl) searchClearEl.hidden = !state.query;
    renderPickHud();
    renderFoot();
    syncAttrs();
  }

  /* Кэш Path2D для точной отрисовки иконок активностей, как в исходной HTML-карте */
  var iconPathCache = null;
  function getIconPaths() {
    if (iconPathCache) return iconPathCache;
    if (typeof Path2D !== "function") return null;
    iconPathCache = {
      boss: {
        skullOuter: new Path2D(ICON_PATHS.boss.skullOuter),
        jawBlock: new Path2D(ICON_PATHS.boss.jawBlock),
        leftEye: new Path2D(ICON_PATHS.boss.leftEye),
        rightEye: new Path2D(ICON_PATHS.boss.rightEye),
        nose: new Path2D(ICON_PATHS.boss.nose),
        details: new Path2D(ICON_PATHS.boss.details)
      },
      stash: {
        triangles: ICON_PATHS.stash.triangles.map(function (d) {
          return new Path2D(d);
        })
      },
      anomaly: {
        combined: new Path2D(ICON_PATHS.anomaly.outerStar + " " + ICON_PATHS.anomaly.innerHole),
        outerStar: new Path2D(ICON_PATHS.anomaly.outerStar),
        innerHole: new Path2D(ICON_PATHS.anomaly.innerHole)
      },
      faction: {
        shieldOuter: new Path2D(ICON_PATHS.faction.shieldOuter),
        shieldInner: new Path2D(ICON_PATHS.faction.shieldInner),
        shieldCombined: new Path2D(ICON_PATHS.faction.shieldOuter + " " + ICON_PATHS.faction.shieldInner),
        fistBody: new Path2D(ICON_PATHS.faction.fistBody),
        fistDetails: new Path2D(ICON_PATHS.faction.fistDetails)
      }
    };
    return iconPathCache;
  }

  function drawActivityIcon(ctx2, kind, cx, cy, size) {
    var paths = getIconPaths();
    if (!paths) return;
    var pal = ICON_PALETTE[kind] || ICON_PALETTE.faction;
    var scale = size / 128;
    ctx2.save();
    ctx2.translate(cx, cy);
    ctx2.scale(scale, scale);
    ctx2.translate(-64, -64);
    ctx2.lineJoin = "round";
    ctx2.lineCap = "round";

    if (kind === "boss") {
      var bp = paths.boss;
      ctx2.fillStyle = pal.primary;
      ctx2.fill(bp.skullOuter);
      ctx2.fillStyle = pal.secondary;
      ctx2.fill(bp.jawBlock);
      ctx2.lineWidth = 6;
      ctx2.strokeStyle = pal.outline;
      ctx2.stroke(bp.skullOuter);
      ctx2.lineWidth = 4.5;
      ctx2.stroke(bp.details);
      ctx2.fillStyle = pal.cavity;
      ctx2.fill(bp.leftEye);
      ctx2.fill(bp.rightEye);
      ctx2.fill(bp.nose);
      ctx2.lineWidth = 5;
      ctx2.strokeStyle = pal.outline;
      ctx2.stroke(bp.leftEye);
      ctx2.stroke(bp.rightEye);
      ctx2.stroke(bp.nose);
    } else if (kind === "stash") {
      var st = ICON_PATHS.stash;
      ctx2.beginPath();
      ctx2.arc(st.ringCx, st.ringCy, st.ringR, 0, Math.PI * 2);
      ctx2.lineWidth = 14;
      ctx2.strokeStyle = pal.outline;
      ctx2.stroke();
      ctx2.beginPath();
      ctx2.arc(st.ringCx, st.ringCy, st.ringR, 0, Math.PI * 2);
      ctx2.lineWidth = 7;
      ctx2.strokeStyle = pal.primary;
      ctx2.stroke();
      for (var t = 0; t < paths.stash.triangles.length; t++) {
        var tr = paths.stash.triangles[t];
        ctx2.lineWidth = 7;
        ctx2.strokeStyle = pal.outline;
        ctx2.stroke(tr);
        ctx2.fillStyle = pal.primary;
        ctx2.fill(tr);
      }
    } else if (kind === "anomaly") {
      var ap = paths.anomaly;
      ctx2.fillStyle = pal.primary;
      ctx2.fill(ap.combined, "evenodd");
      ctx2.lineWidth = 6.5;
      ctx2.strokeStyle = pal.outline;
      ctx2.stroke(ap.outerStar);
      ctx2.stroke(ap.innerHole);
    } else {
      var fp = paths.faction;
      ctx2.fillStyle = pal.cavity;
      ctx2.fill(fp.shieldInner);
      ctx2.fillStyle = pal.primary;
      ctx2.fill(fp.shieldCombined, "evenodd");
      ctx2.lineWidth = 6;
      ctx2.strokeStyle = pal.outline;
      ctx2.stroke(fp.shieldOuter);
      ctx2.stroke(fp.shieldInner);
      ctx2.lineWidth = 10;
      ctx2.strokeStyle = pal.outline;
      ctx2.stroke(fp.fistBody);
      ctx2.fillStyle = pal.primary;
      ctx2.fill(fp.fistBody);
      ctx2.lineWidth = 4.8;
      ctx2.strokeStyle = pal.outline;
      ctx2.stroke(fp.fistDetails);
    }
    ctx2.restore();
  }

  function strokeHex(ctx2, cx, cy, inset) {
    var pts = C.hexPolygon(cx, cy, inset || 0);
    ctx2.beginPath();
    ctx2.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx2.lineTo(pts[i].x, pts[i].y);
    ctx2.closePath();
  }

  function drawFrame() {
    rafId = 0;
    if (!needsDraw) return;
    needsDraw = false;

    var rect = canvasBox.getBoundingClientRect();
    var w = Math.max(1, Math.floor(rect.width));
    var h = Math.max(1, Math.floor(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(state.cam.x, state.cam.y);
    ctx.scale(state.cam.scale, state.cam.scale);

    var sc = state.cam.scale;
    var viewLeft = -state.cam.x / sc - 90;
    var viewTop = -state.cam.y / sc - 90;
    var viewRight = viewLeft + w / sc + 180;
    var viewBottom = viewTop + h / sc + 180;

    if (state.imgReady && mapImg) {
      ctx.drawImage(mapImg, 0, 0, C.MAP_WIDTH, C.MAP_HEIGHT);
    }

    /* 1. Сетка гексов и координаты при приближении */
    if (state.showGrid) {
      ctx.lineWidth = Math.max(0.75, 1.05 / Math.sqrt(sc));
      var drawLabels = sc >= 0.44;
      if (drawLabels) {
        ctx.font = '600 10.5px "ZoneMono", ui-monospace, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
      }
      for (var i = 0; i < DATA.tiles.length; i++) {
        var tile = DATA.tiles[i];
        if (tile.x < viewLeft || tile.x > viewRight || tile.y < viewTop || tile.y > viewBottom) continue;
        strokeHex(ctx, tile.x, tile.y, 0.5);
        if (tile.blocked) {
          ctx.fillStyle = "rgba(255, 85, 85, 0.14)";
          ctx.fill();
          ctx.strokeStyle = "rgba(255, 107, 111, 0.34)";
        } else {
          ctx.strokeStyle = sc >= 0.44 ? "rgba(186, 224, 198, 0.25)" : "rgba(186, 224, 198, 0.11)";
        }
        ctx.stroke();

        if (drawLabels) {
          var txt = tile.q + "," + tile.r;
          ctx.fillStyle = "rgba(6, 12, 18, 0.7)";
          ctx.fillText(txt, tile.x + 1, tile.y + 18);
          ctx.fillStyle = tile.blocked ? "rgba(255, 170, 170, 0.8)" : "rgba(220, 238, 228, 0.68)";
          ctx.fillText(txt, tile.x, tile.y + 17);
        }
      }
    }

    /* 2. Маршрут */
    var route = state.route;
    if (route && route.combinedPath && route.combinedPath.length > 1) {
      var rPts = route.combinedPath.map(function (c) {
        return C.hexToPixel(c.q, c.r, DATA.tilesByKey);
      });
      for (var rp = 0; rp < rPts.length; rp++) {
        strokeHex(ctx, rPts[rp].x, rPts[rp].y, 2);
        ctx.fillStyle = "rgba(255, 183, 77, 0.2)";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "rgba(255, 183, 77, 0.5)";
        ctx.stroke();
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(rPts[0].x, rPts[0].y);
      for (var k = 1; k < rPts.length; k++) ctx.lineTo(rPts[k].x, rPts[k].y);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 9;
      ctx.strokeStyle = "rgba(10, 14, 18, 0.85)";
      ctx.stroke();

      ctx.lineWidth = 4.2;
      ctx.setLineDash([11, 7]);
      ctx.strokeStyle = "#ffb74d";
      ctx.stroke();
      ctx.restore();

      for (var d = 1; d < rPts.length - 1; d++) {
        ctx.beginPath();
        ctx.arc(rPts[d].x, rPts[d].y, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = "#fff3d6";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#0e1113";
        ctx.stroke();
      }
    }

    /* 3. Активности (без дублирующих текстовых плашек поверх подписей самой карты) */
    var visActs = getVisibleActivities();
    var markerScale = Math.max(1, Math.min(1.42, 0.5 / sc));
    var showGridLabels = state.showGrid && sc >= 0.44;
    for (var a = 0; a < visActs.length; a++) {
      var act = visActs[a];
      if (act.x < viewLeft || act.x > viewRight || act.y < viewTop || act.y > viewBottom) continue;
      var meta = C.ACTIVITY_META[act.kind] || C.ACTIVITY_META.faction;
      var isSel = state.selected && state.selected.q === act.q && state.selected.r === act.r;
      strokeHex(ctx, act.x, act.y, 1.5);
      ctx.fillStyle = meta.fillRgba;
      ctx.fill();
      ctx.lineWidth = isSel ? 3.5 : 2.5;
      ctx.strokeStyle = isSel ? "#ffffff" : meta.color;
      ctx.stroke();
      var baseSize = act.kind === "boss" ? 32 : 29;
      drawActivityIcon(ctx, act.kind, act.x, showGridLabels ? act.y - 5 : act.y, baseSize * markerScale);
    }

    /* 4. Наведённый и выбранный гекс */
    if (state.hovered) {
      var hp = C.hexToPixel(state.hovered.q, state.hovered.r, DATA.tilesByKey);
      var hTile = DATA.tilesByKey.get(C.hexKey(state.hovered.q, state.hovered.r));
      ctx.save();
      strokeHex(ctx, hp.x, hp.y, 0.5);
      ctx.fillStyle = hTile && hTile.blocked ? "rgba(255, 107, 111, 0.18)" : "rgba(255, 255, 255, 0.1)";
      ctx.fill();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = hTile && hTile.blocked ? "#ff6b6f" : "#f7e5bc";
      ctx.stroke();
      ctx.restore();
    }

    if (state.selected) {
      var sp = C.hexToPixel(state.selected.q, state.selected.r, DATA.tilesByKey);
      ctx.save();
      strokeHex(ctx, sp.x, sp.y, -1.5);
      ctx.fillStyle = "rgba(159, 220, 159, 0.14)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#9fdc9f";
      ctx.stroke();
      ctx.restore();
    }

    /* 5. Метки точек маршрута А / Б */
    var routeMarks = [];
    if (state.pointA) routeMarks.push({ slot: "A", pt: state.pointA });
    if (state.pointB) routeMarks.push({ slot: "B", pt: state.pointB });
    for (var wIdx = 0; wIdx < routeMarks.length; wIdx++) {
      var wp = routeMarks[wIdx].pt;
      var wPos = C.hexToPixel(wp.q, wp.r, DATA.tilesByKey);
      var isA = routeMarks[wIdx].slot === "A";
      var isB = !isA;
      var badge = isA ? "А" : "Б";
      var bg = isA ? "#5fd08a" : "#ffb74d";
      var fg = isA ? "#081a10" : "#1e1404";

      strokeHex(ctx, wPos.x, wPos.y, -2);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = bg;
      ctx.stroke();

      ctx.save();
      ctx.translate(wPos.x, wPos.y);
      ctx.scale(1 / sc, 1 / sc);
      ctx.beginPath();
      ctx.arc(0, -24, 13, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "#0b1016";
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = '800 12px "Roboto", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge, 0, -23.5);

      if (isB && route && route.allReachable && route.totalSteps > 0) {
        var rLabel = C.pluralHexes(route.totalSteps) + " · " + C.formatMinutes(route.totalMinutes);
        ctx.font = '700 11.5px "ZoneMono", ui-monospace, monospace';
        var rw = ctx.measureText(rLabel).width + 16;
        ctx.fillStyle = "rgba(10, 15, 22, 0.94)";
        ctx.strokeStyle = "#ffb74d";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(-rw / 2, -62, rw, 22, 5);
        else ctx.rect(-rw / 2, -62, rw, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffe1a3";
        ctx.fillText(rLabel, 0, -51);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function screenToWorld(clientX, clientY) {
    var rect = canvasBox.getBoundingClientRect();
    return {
      x: (clientX - rect.left - state.cam.x) / state.cam.scale,
      y: (clientY - rect.top - state.cam.y) / state.cam.scale
    };
  }

  function pickAtClient(clientX, clientY) {
    var w = screenToWorld(clientX, clientY);
    var hit = C.pickHexAtPixel(w.x, w.y, DATA.hitTiles);
    return hit ? hit.tile : null;
  }

  /* Ввод мышью, колесом и тач-жестами */
  var pointers = new Map();
  var drag = { active: false, moved: false, startX: 0, startY: 0, camX: 0, camY: 0 };
  var pinch = null;
  var suppressClick = false;

  canvas.addEventListener(
    "wheel",
    function (e) {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    },
    { passive: false }
  );

  canvas.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}

    if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      var midX = (pts[0].x + pts[1].x) / 2;
      var midY = (pts[0].y + pts[1].y) / 2;
      var dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      var rect = canvasBox.getBoundingClientRect();
      pinch = {
        dist: dist,
        scale: state.cam.scale,
        wx: (midX - rect.left - state.cam.x) / state.cam.scale,
        wy: (midY - rect.top - state.cam.y) / state.cam.scale
      };
      drag.active = false;
      suppressClick = true;
      return;
    }

    drag.active = true;
    drag.moved = false;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.camX = state.cam.x;
    drag.camY = state.cam.y;
  });

  canvas.addEventListener("pointermove", function (e) {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pointers.size === 2 && pinch) {
      var pts = Array.from(pointers.values());
      var midX = (pts[0].x + pts[1].x) / 2;
      var midY = (pts[0].y + pts[1].y) / 2;
      var dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      var nextScale = clampScale(pinch.scale * (dist / pinch.dist));
      var rect = canvasBox.getBoundingClientRect();
      state.cam.scale = nextScale;
      state.cam.x = midX - rect.left - pinch.wx * nextScale;
      state.cam.y = midY - rect.top - pinch.wy * nextScale;
      updateZoomUi();
      requestDraw();
      return;
    }
    if (drag.active) {
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 4) {
        drag.moved = true;
        suppressClick = true;
        canvasBox.classList.add("is-dragging");
      }
      if (drag.moved) {
        state.cam.x = drag.camX + dx;
        state.cam.y = drag.camY + dy;
        requestDraw();
        return;
      }
    }
    if (e.pointerType === "mouse") {
      var tile = pickAtClient(e.clientX, e.clientY);
      var prev = state.hovered;
      if ((tile && !prev) || (!tile && prev) || (tile && prev && (tile.q !== prev.q || tile.r !== prev.r))) {
        state.hovered = tile ? { q: tile.q, r: tile.r } : null;
        renderFoot();
        syncAttrs();
        requestDraw();
      }
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag.active) {
      drag.active = false;
      canvasBox.classList.remove("is-dragging");
      if (drag.moved) {
        window.setTimeout(function () {
          suppressClick = false;
        }, 50);
      }
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("pointerleave", function () {
    if (state.hovered) {
      state.hovered = null;
      renderFoot();
      syncAttrs();
      requestDraw();
    }
  });

  canvas.addEventListener("click", function (e) {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    var tile = pickAtClient(e.clientX, e.clientY);
    if (!tile) return;
    state.selected = { q: tile.q, r: tile.r };
    if (state.pickTarget) {
      assignRoutePoint(state.pickTarget, tile.q, tile.r, true);
    } else if (e.shiftKey) {
      var quickSlot = !state.pointA || (state.pointA && state.pointB) ? "A" : "B";
      assignRoutePoint(quickSlot, tile.q, tile.r, false);
    }
    renderRoutePanel();
    renderFoot();
    syncAttrs();
    requestDraw();
  });

  /* Обработчики интерфейса */
  root.addEventListener("click", function (e) {
    var kindBtn = e.target.closest("[data-zm-kind]");
    if (kindBtn) {
      var k = kindBtn.dataset.zmKind;
      if (!state.showActivities) {
        state.showActivities = true;
        C.ACTIVITY_KINDS.forEach(function (ak) {
          state.kinds[ak] = ak === k;
        });
      } else {
        state.kinds[k] = state.kinds[k] === false;
      }
      updateControlsUi();
      renderSearchDrop();
      renderFoot();
      requestDraw();
      return;
    }

    var jumpBtn = e.target.closest("[data-zm-jump]");
    if (jumpBtn) {
      var parts = jumpBtn.dataset.zmJump.split(",");
      var jq = Number(parts[0]);
      var jr = Number(parts[1]);
      if (Number.isInteger(jq) && Number.isInteger(jr)) {
        state.selected = { q: jq, r: jr };
        state.searchOpen = false;
        focusHex(jq, jr, 0.56);
        renderRoutePanel();
        renderSearchDrop();
        renderFoot();
      }
      return;
    }

    var pickBtn = e.target.closest("[data-zm-pick]");
    if (pickBtn) {
      togglePickTarget(pickBtn.dataset.zmPick);
      return;
    }

    var useSelBtn = e.target.closest("[data-zm-use-sel]");
    if (useSelBtn && state.selected) {
      assignRoutePoint(useSelBtn.dataset.zmUseSel, state.selected.q, state.selected.r, false);
      return;
    }

    var focusSlotBtn = e.target.closest("[data-zm-focus-slot]");
    if (focusSlotBtn) {
      var wp = focusSlotBtn.dataset.zmFocusSlot === "A" ? state.pointA : state.pointB;
      if (wp) {
        state.selected = { q: wp.q, r: wp.r };
        focusHex(wp.q, wp.r, 0.5);
        renderRoutePanel();
        renderFoot();
      }
      return;
    }

    var clearSlotBtn = e.target.closest("[data-zm-clear-slot]");
    if (clearSlotBtn) {
      clearRouteSlot(clearSlotBtn.dataset.zmClearSlot);
      return;
    }

    var id = e.target.id || (e.target.closest("button") && e.target.closest("button").id);
    if (!id) return;
    if (id === "zmBtnGrid") {
      state.showGrid = !state.showGrid;
      updateControlsUi();
      requestDraw();
    } else if (id === "zmRouteToggle") {
      toggleRouteOpen();
    } else if (id === "zmCancelPick") {
      state.pickTarget = null;
      state.pickWarn = "";
      renderRoutePanel();
      updateControlsUi();
    } else if (id === "zmToggleAllActs") {
      var nextOn = !anyKindActive();
      state.showActivities = nextOn;
      C.ACTIVITY_KINDS.forEach(function (ak) {
        state.kinds[ak] = nextOn;
      });
      updateControlsUi();
      renderSearchDrop();
      renderFoot();
      requestDraw();
    } else if (id === "zmZoomIn") {
      zoomBy(1.25);
    } else if (id === "zmZoomOut") {
      zoomBy(1 / 1.25);
    } else if (id === "zmZoomFit") {
      fitToView();
    } else if (id === "zmExpand") {
      state.expanded = !state.expanded;
      shell.classList.toggle("is-expanded", state.expanded);
      if (btnExpand) {
        btnExpand.classList.toggle("active", state.expanded);
        btnExpand.setAttribute("aria-pressed", String(state.expanded));
        btnExpand.setAttribute("aria-label", state.expanded ? "Свернуть карту" : "Развернуть карту");
        btnExpand.setAttribute("title", state.expanded ? "Свернуть карту" : "Развернуть на весь экран");
      }
      window.setTimeout(fitToView, 20);
    } else if (id === "zmSwapRoute") {
      swapRoutePoints();
    } else if (id === "zmClearRoute") {
      clearAllRoute();
    } else if (id === "zmSearchClear") {
      state.query = "";
      if (searchEl) searchEl.value = "";
      updateControlsUi();
      renderSearchDrop();
    }
  });

  if (searchEl) {
    searchEl.addEventListener("focus", function () {
      state.searchOpen = true;
      renderSearchDrop();
    });
    searchEl.addEventListener("input", function () {
      state.query = searchEl.value || "";
      state.searchOpen = true;
      updateControlsUi();
      renderSearchDrop();
    });
    searchEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        var first = searchDropEl && searchDropEl.querySelector("[data-zm-jump]");
        if (first) first.click();
      }
    });
  }

  document.addEventListener("click", function (e) {
    if (state.searchOpen && searchBoxEl && !searchBoxEl.contains(e.target)) {
      state.searchOpen = false;
      renderSearchDrop();
    }
  });

  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (state.searchOpen) {
        state.searchOpen = false;
        renderSearchDrop();
      } else if (state.pickTarget) {
        state.pickTarget = null;
        state.pickWarn = "";
        renderRoutePanel();
        updateControlsUi();
      } else if (state.expanded) {
        state.expanded = false;
        shell.classList.remove("is-expanded");
        if (btnExpand) {
          btnExpand.classList.remove("active");
          btnExpand.setAttribute("aria-pressed", "false");
          btnExpand.setAttribute("aria-label", "Развернуть карту");
          btnExpand.setAttribute("title", "Развернуть на весь экран");
        }
        window.setTimeout(fitToView, 20);
      }
    }
  });

  var lastBoxW = 0;
  var lastBoxH = 0;
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(function () {
      var rect = canvasBox.getBoundingClientRect();
      if (rect.width >= 40 && rect.height >= 40) {
        if (!state.fittedOnce) {
          fitToView();
        } else {
          if (lastBoxW > 0 && lastBoxH > 0) {
            state.cam.x += (rect.width - lastBoxW) / 2;
            state.cam.y += (rect.height - lastBoxH) / 2;
          }
          requestDraw();
        }
        lastBoxW = rect.width;
        lastBoxH = rect.height;
      }
    }).observe(canvasBox);
  }

  window.addEventListener("zone:info-section", function (e) {
    if (e.detail === "map") {
      ensureMapLoaded();
      window.setTimeout(function () {
        if (!state.fittedOnce) fitToView();
        else requestDraw();
      }, 20);
    }
  });

  renderRoutePanel();
  renderSearchDrop();
  renderFoot();
  updateControlsUi();

  var panel = document.getElementById("infoPanelMap");
  if (!panel || !panel.hidden) {
    ensureMapLoaded();
    fitToView();
  }
})();
