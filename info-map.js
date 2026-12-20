/* Интерактивная «Карта Зоны» в стилистике тактического ПДА на странице «Информация». */
(function () {
  "use strict";

  var root = document.getElementById("mapRoot");
  if (!root) return;

  var C = typeof ZoneMapCore !== "undefined" ? ZoneMapCore : null;
  var RAW = typeof ZONE_MAP_DATA !== "undefined" ? ZONE_MAP_DATA : null;
  if (!C || !RAW) return;

  var DATA = C.unpackData(RAW);
  var SCENE = typeof ZONE_MAP_SCENE !== "undefined" ? ZONE_MAP_SCENE : null;
  var MAP_IMAGE_SRC = "/assets/map/overview.webp";
  var MAP_TILES_SRC = "/assets/map/tiles/";
  var MAP_PROPS_SRC = "/assets/map/props/";
  /* Обзорная подложка «Полевой карты» в мировых координатах игрового клиента */
  var OVERVIEW_RECT = { left: -2110, top: -3077, width: 4685.29296875, height: 6180 };
  var SHADOW_CAST = { x: -0.65, y: -0.5 };
  var SHADOW_FO = 0.28;
  var SHADOW_PAD = 4;
  var SHADOW_RGB = "rgba(32, 29, 19,";
  var PROP_ALPHA_MIN = 16;
  var PROP_SCALE_STEP = 1.025;
  var PROP_SHAPE_MAX_SIDE = 160;
  /* На телефонах декорации и детальные тайлы подключаются только при приближении, чтобы общий план оставался лёгким */
  var COMPACT_PROPS_MIN_SCALE = 0.24;
  var COMPACT_SHADOW_MIN_SCALE = 0.32;
  var COMPACT_TILES_MIN_SCALE = 0.4;
  var STORAGE_KEY = "zoneMapPdaStateV1";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var ICON_PALETTE = {
    boss: {
      primary: "#e2554e",
      secondary: "#872a25",
      outline: "#0b0d0b",
      cavity: "rgba(22, 16, 14, 0.9)"
    },
    stash: {
      primary: "#b474eb",
      outline: "#0b0d0b",
      cavity: "transparent"
    },
    anomaly: {
      primary: "#f0a236",
      outline: "#0b0d0b",
      cavity: "transparent"
    },
    faction: {
      primary: "#5bc2e7",
      secondary: "rgba(14, 24, 30, 0.65)",
      outline: "#0b0d0b",
      cavity: "rgba(14, 24, 30, 0.65)"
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

  /* Смещения подписей ориентиров в экранных пикселях, чтобы не перекрывались на общем масштабе */
  var LANDMARK_OFFSETS = {
    "Северный КПП": { dx: 0, dy: -18, align: "center" },
    "Перевёрнутый грузовик": { dx: 12, dy: -10, align: "left" },
    Ферма: { dx: -12, dy: -12, align: "right" },
    Вышка: { dx: 18, dy: -22, align: "left" },
    Тоннель: { dx: 12, dy: -16, align: "left" },
    Мастерские: { dx: 12, dy: 14, align: "left" },
    "Сгоревшая усадьба": { dx: 12, dy: -14, align: "left" },
    "Охотничья избушка": { dx: -12, dy: -14, align: "right" },
    Остановка: { dx: 12, dy: -12, align: "left" },
    "Бункер торговца": { dx: -12, dy: 0, align: "right" },
    Деревня: { dx: 12, dy: 0, align: "left" },
    "Южный КПП": { dx: 0, dy: 18, align: "center" }
  };

  var ROUTE_PRESETS = [
    {
      name: "Подъём на Вышку",
      desc: "Ферма → Вышка (+13 ур., соседний гекс)",
      points: [
        { q: 14, r: -17 },
        { q: 19, r: -4 }
      ]
    },
    {
      name: "Сквозь Кордон",
      desc: "Деревня → Ферма → Северный КПП",
      points: [
        { q: -26, r: 25 },
        { q: 14, r: -17 },
        { q: 31, r: -30 }
      ]
    },
    {
      name: "Южный обход",
      desc: "Южный КПП → Бункер → Мастерские",
      points: [
        { q: -31, r: 30 },
        { q: -29, r: 22 },
        { q: -6, r: 12 }
      ]
    },
    {
      name: "Срез у обрыва",
      desc: "Вышка → Тайник (11, 11) · ровно 15 ходов",
      points: [
        { q: 19, r: -4 },
        { q: 11, r: 11 }
      ]
    }
  ];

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

  function formatHeight(h) {
    return h > 0 ? "+" + h : String(h);
  }

  function formatCompactMinutes(minutes) {
    var t = Math.max(0, Math.round(Number(minutes) || 0));
    var h = Math.floor(t / 60);
    var m = t % 60;
    if (h > 0 && m > 0) return h + "ч " + m + "м";
    if (h > 0) return h + " ч";
    return m + " м";
  }

  function shellMarkup() {
    var counts = DATA.activityCounts;
    var totalAct = DATA.activities.length;
    var filterButtons = C.ACTIVITY_KINDS.map(function (k) {
      var m = C.ACTIVITY_META[k];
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
        esc(m.shortLabel || m.pluralLabel) +
        "</span></span>" +
        '<span class="zm-filter-cnt">' +
        (counts[k] || 0) +
        "</span></button>"
      );
    }).join("");

    return (
      '<div class="zm-wrap">' +
      '<details class="zm-notice">' +
      '<summary class="zm-notice-head">' +
      '<span class="zm-notice-lead">' +
      '<span class="zm-led" aria-hidden="true"></span>' +
      '<span class="zm-notice-tag">СВОДКА ПДА</span>' +
      '<span class="zm-notice-chips">' +
      '<span class="zm-nchip">Запас до 15 ходов (1/10 мин)</span>' +
      '<span class="zm-nchip">Подход на соседний гекс</span>' +
      '<span class="zm-nchip">Захваты: раз в 3 дня · 18:00 МСК</span>' +
      '<span class="zm-nchip">≤ 2 босса · 3 тайника</span>' +
      "</span></span>" +
      '<svg class="zm-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
      "</summary>" +
      '<p class="zm-notice-body">Аномалии (16) и точки группировок (3) статичны на карте; боссы (не более двух одновременно, респавн ~1 ч) и тайники (3 случайных у игрока из 20 точек). Стоя на месте, сталкер копит до 15 ходов (1 ход / 10 мин, в том числе оффлайн) и проходит их без ожидания; сверх запаса - 10 мин за гекс с учётом обрывов. Подход к активности ведёт на соседний гекс, а запись на захват поста (раз в 3 дня в 18:00 МСК) доступна на посту или соседней клетке (после записи перемещение блокируется).</p>' +
      "</details>" +
      '<div class="zm-shell" id="zmShell">' +
      '<div class="zm-pda-top">' +
      '<div class="zm-pda-id">' +
      '<span class="zm-pda-dot" aria-hidden="true"></span>' +
      '<span class="zm-pda-code">ПДА // СЕКТОР: ОКРАИНЫ ЗОНЫ</span>' +
      '<span class="zm-pda-meta">2 294 ГЕКСА · ВЫС. -8..+13</span>' +
      "</div>" +
      '<div class="zm-pda-sig" aria-hidden="true"><i></i><i></i><i></i><i></i><span>GPS OK</span></div>' +
      "</div>" +
      '<div class="zm-workspace">' +
      '<div class="zm-stage">' +
      '<div class="zm-bar" role="toolbar" aria-label="Управление картой">' +
      '<div class="zm-search-box" id="zmSearchBox">' +
      '<svg class="zm-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input type="search" class="zm-search" id="zmSearch" autocomplete="off" placeholder="Поиск: (19, -4), Вышка, Трактор..." aria-label="Поиск по координатам, ориентиру или активности">' +
      '<button type="button" class="zm-search-clear" id="zmSearchClear" aria-label="Очистить поиск" hidden>&times;</button>' +
      '<div class="zm-search-drop" id="zmSearchDrop" role="listbox" hidden></div>' +
      "</div>" +
      '<div class="zm-tools">' +
      '<button type="button" class="zm-btn active" id="zmBtnGrid" aria-pressed="true" title="Гексагональная сетка и координаты (клавиша G)">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 19 7v10l-7 4-7-4V7z"/></svg>' +
      "<span>Сетка</span></button>" +
      '<button type="button" class="zm-btn active" id="zmBtnLandmarks" aria-pressed="true" title="Подписи 12 ключевых ориентиров (клавиша L)">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a2 2 0 0 1 2-2h11l-2.5 4.5L17 12H6"/></svg>' +
      "<span>Ориентиры</span></button>" +
      '<button type="button" class="zm-btn" id="zmBtnRelief" aria-pressed="false" title="Карта высот, обрывы, преграды и 63 изолированных гекса (клавиша T)">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 18 6-9 4 5 3-4 5 8Z"/></svg>' +
      "<span>Рельеф</span></button>" +
      '<button type="button" class="zm-btn" id="zmBtnRoads" aria-pressed="false" title="Дороги и железная дорога (коридоры без обрывов, клавиша R)">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 20 10 4M18 20 14 4M12 6v3M12 12v3M12 18v2"/></svg>' +
      "<span>Дороги</span></button>" +
      '<button type="button" class="zm-btn zm-btn-sq" id="zmExpand" aria-pressed="false" aria-label="Развернуть карту" title="На весь экран (клавиша F)">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>' +
      "</button>" +
      "</div>" +
      "</div>" +
      '<div class="zm-canvas-box" id="zmCanvasBox" data-mode="inspect" data-hovered-hex="" data-selected-hex="19,-4" data-route-steps="0" data-route-minutes="0" data-route-wait-minutes="0" data-step-reserve="0" data-visible-activities="' +
      totalAct +
      '" data-map-loaded="0">' +
      '<canvas id="zmCanvas" data-testid="zone-map-canvas" aria-label="Интерактивная карта Зоны"></canvas>' +
      '<div class="zm-hud-frame" aria-hidden="true"></div>' +
      '<div class="zm-compass" aria-hidden="true">' +
      '<svg viewBox="0 0 36 36" fill="none"><circle cx="18" cy="18" r="15" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.2"/><path d="M18 5 21.5 18 18 15.5 14.5 18Z" fill="#f0a236"/><path d="M18 31 14.5 18 18 20.5 21.5 18Z" fill="currentColor" fill-opacity="0.35"/><circle cx="18" cy="18" r="2" fill="#0b100d" stroke="#8fe69c" stroke-width="1.2"/></svg>' +
      '<div class="zm-compass-txt"><b>С ↑</b><span>1 гекс = 10 м</span></div>' +
      "</div>" +
      '<div class="zm-relief-legend" id="zmReliefLegend" hidden>' +
      '<div class="zm-rl-title">Рельеф и проходимость</div>' +
      '<div class="zm-rl-scale"><span>-8</span><i class="zm-rl-bar"></i><span>+13</span></div>' +
      '<div class="zm-rl-keys"><span><i class="zm-rl-cliff"></i>Обрыв</span><span><i class="zm-rl-block"></i>Преграда (' +
      DATA.blockedCount +
      ')</span><span><i class="zm-rl-iso"></i>Изолирован (' +
      DATA.isolatedCount +
      ")</span></div>" +
      "</div>" +
      '<div class="zm-pick-hud" id="zmPickHud" hidden></div>' +
      '<div class="zm-toast" id="zmToast" role="status" aria-live="polite" hidden></div>' +
      '<div class="zm-minimap-wrap" id="zmMinimapWrap">' +
      '<div class="zm-minimap-bar"><span>РАДАР</span><button type="button" class="zm-minimap-toggle" id="zmMinimapToggle" aria-label="Свернуть мини-карту" title="Свернуть мини-карту">−</button></div>' +
      '<canvas id="zmMinimap" width="208" height="276" aria-label="Мини-карта сектора"></canvas>' +
      "</div>" +
      '<div class="zm-zoom-rail" role="group" aria-label="Масштаб и камера">' +
      '<button type="button" class="zm-zbtn" id="zmZoomIn" aria-label="Увеличить масштаб" title="Увеличить (+)">+</button>' +
      '<span class="zm-zoom-val" id="zmZoomLabel">16%</span>' +
      '<button type="button" class="zm-zbtn" id="zmZoomOut" aria-label="Уменьшить масштаб" title="Уменьшить (-)">−</button>' +
      '<span class="zm-zsep" aria-hidden="true"></span>' +
      '<button type="button" class="zm-zbtn" id="zmZoomFit" aria-label="Показать всю карту" title="Вся карта (0)">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/></svg>' +
      "</button>" +
      '<button type="button" class="zm-zbtn" id="zmFocusSel" aria-label="К выбранному гексу" title="К выбранному гексу">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>' +
      "</button>" +
      "</div>" +
      '<div class="zm-ctx-menu" id="zmCtxMenu" role="menu" hidden></div>' +
      '<div class="zm-loading" id="zmLoading"><span class="zm-load-ring" aria-hidden="true"></span><span>Загрузка тактической карты...</span></div>' +
      "</div>" +
      '<div class="zm-foot">' +
      '<div class="zm-foot-info" id="zmFootInfo" aria-live="polite">Наведите курсор на карту, чтобы увидеть данные гекса</div>' +
      '<div class="zm-foot-hint" id="zmFootHint">ПКМ: меню · Shift+клик: маршрут</div>' +
      "</div>" +
      "</div>" +
      '<aside class="zm-panel" aria-label="Тактическая панель ПДА">' +
      '<div class="zm-filter-box">' +
      '<div class="zm-sec-head">' +
      "<h3>Активности</h3>" +
      '<div class="zm-head-right">' +
      '<span class="zm-coord" id="zmActCount">' +
      totalAct +
      " / " +
      totalAct +
      "</span>" +
      '<button type="button" class="zm-link-btn" id="zmToggleAllActs">Скрыть все</button>' +
      "</div></div>" +
      '<div class="zm-filter-grid" id="zmFilterGrid">' +
      filterButtons +
      "</div>" +
      '<div class="zm-steps-bar" aria-label="Запас ходов без ожидания">' +
      '<div class="zm-steps-top">' +
      '<span class="zm-steps-lbl" title="Восстанавливается 1 ход за 10 мин стоя на месте (до 15, включая оффлайн)">Запас ходов</span>' +
      '<div class="zm-steps-ctrl">' +
      '<button type="button" class="zm-step-pm" id="zmStepsDec" aria-label="Уменьшить запас ходов">−</button>' +
      '<span class="zm-steps-val" id="zmStepsVal">0 / 15</span>' +
      '<button type="button" class="zm-step-pm" id="zmStepsInc" aria-label="Увеличить запас ходов">+</button>' +
      "</div>" +
      '<button type="button" class="zm-zone-btn" id="zmBtnReachZone" aria-pressed="true" title="Подсветить на карте зону досягаемости за текущий запас ходов (клавиша Z)">Зона</button>' +
      "</div>" +
      '<div class="zm-steps-presets">' +
      '<button type="button" class="zm-step-chip active" data-zm-steps="0">0</button>' +
      '<button type="button" class="zm-step-chip" data-zm-steps="5">5</button>' +
      '<button type="button" class="zm-step-chip" data-zm-steps="10">10</button>' +
      '<button type="button" class="zm-step-chip" data-zm-steps="15">15 (полный)</button>' +
      "</div>" +
      "</div>" +
      '<div class="zm-checked-bar" id="zmCheckedBar" hidden>' +
      '<button type="button" class="zm-check-toggle" id="zmHideChecked" aria-pressed="false">Скрыть проверенные (<span id="zmCheckedCnt">0</span>)</button>' +
      '<button type="button" class="zm-link-btn" id="zmResetChecked">Сбросить</button>' +
      "</div>" +
      "</div>" +
      '<div class="zm-tabs" role="tablist" aria-label="Режимы панели">' +
      '<button type="button" class="zm-tab active" data-zm-tab="hex" role="tab" aria-selected="true">Разведка</button>' +
      '<button type="button" class="zm-tab" data-zm-tab="places" role="tab" aria-selected="false">Объекты</button>' +
      '<button type="button" class="zm-tab" data-zm-tab="route" role="tab" aria-selected="false"><span>Маршрут</span><span class="zm-route-badge" id="zmRouteBadge" hidden></span></button>' +
      "</div>" +
      '<div class="zm-tab-scroll">' +
      '<div class="zm-tab-pane" id="zmPaneHex" data-zm-pane="hex"></div>' +
      '<div class="zm-tab-pane" id="zmPanePlaces" data-zm-pane="places" hidden></div>' +
      '<div class="zm-tab-pane" id="zmPaneRoute" data-zm-pane="route" hidden></div>' +
      "</div>" +
      "</aside>" +
      "</div>" +
      "</div>" +
      "</div>"
    );
  }

  root.innerHTML = shellMarkup();

  /* При пререндере (Node fakeDom в build.js) дальнейшая инициализация canvas не нужна */
  if (typeof window === "undefined" || typeof document.createElement !== "function") return;

  var canvas = document.getElementById("zmCanvas");
  var minimapCanvas = document.getElementById("zmMinimap");
  var canvasBox = document.getElementById("zmCanvasBox");
  var shell = document.getElementById("zmShell");
  if (!canvas || !canvasBox || typeof canvas.getContext !== "function") return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;
  var mctx = minimapCanvas && typeof minimapCanvas.getContext === "function" ? minimapCanvas.getContext("2d") : null;

  var reducedMotion =
    typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isCompact = function () {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 760px), (pointer: coarse) and (max-width: 1024px)").matches
    );
  };
  var mapPanel = document.getElementById("infoPanelMap");
  var isMapVisible = function () {
    return !document.hidden && (!mapPanel || !mapPanel.hidden);
  };
  var lastRoutePulse = 0;
  var panelsRendered = false;

  function loadPersisted() {
    var out = {
      checked: [],
      pins: [],
      hideChecked: false,
      showGrid: true,
      showLandmarks: true,
      showRelief: false,
      showRoads: false,
      stepReserve: 0,
      showReachZone: true,
      stopAdjacent: true
    };
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return out;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (Array.isArray(parsed.checked)) out.checked = parsed.checked.slice(0, 120);
        if (Array.isArray(parsed.pins)) out.pins = parsed.pins.slice(0, 40);
        if (typeof parsed.hideChecked === "boolean") out.hideChecked = parsed.hideChecked;
        if (typeof parsed.showGrid === "boolean") out.showGrid = parsed.showGrid;
        if (typeof parsed.showLandmarks === "boolean") out.showLandmarks = parsed.showLandmarks;
        if (typeof parsed.showRelief === "boolean") out.showRelief = parsed.showRelief;
        if (typeof parsed.showRoads === "boolean") out.showRoads = parsed.showRoads;
        if (Number.isInteger(parsed.stepReserve)) out.stepReserve = C.clampStepReserve(parsed.stepReserve);
        if (typeof parsed.showReachZone === "boolean") out.showReachZone = parsed.showReachZone;
        if (typeof parsed.stopAdjacent === "boolean") out.stopAdjacent = parsed.stopAdjacent;
      }
    } catch {}
    return out;
  }

  var saved = loadPersisted();
  var checkedSet = new Set(saved.checked);
  var pinsMap = new Map();
  saved.pins.forEach(function (p) {
    if (p && Number.isInteger(p.q) && Number.isInteger(p.r)) {
      var k = C.hexKey(p.q, p.r);
      if (DATA.tilesByKey.has(k)) pinsMap.set(k, { q: p.q, r: p.r, label: String(p.label || "Метка").slice(0, 24) });
    }
  });

  var state = {
    showGrid: saved.showGrid,
    showLandmarks: saved.showLandmarks,
    showRelief: saved.showRelief,
    showRoads: saved.showRoads,
    stepReserve: saved.stepReserve,
    showReachZone: saved.showReachZone,
    stopAdjacent: saved.stopAdjacent,
    showMinimap: true,
    showActivities: true,
    hideChecked: saved.hideChecked,
    kinds: { boss: true, stash: true, anomaly: true, faction: true },
    activeTab: "hex",
    placesFilter: "all",
    query: "",
    searchOpen: false,
    searchIdx: -1,
    hovered: null,
    selected: { q: 19, r: -4 },
    waypoints: [null, null],
    pickTarget: null,
    pickWarn: "",
    route: null,
    routeHoverStep: null,
    contextMenu: null,
    cam: { x: 0, y: 0, scale: 0.2 },
    camAnim: null,
    inertia: null,
    fittedOnce: false,
    imgReady: false,
    imgError: false,
    expanded: false,
    distCacheKey: "",
    distCache: null,
    reachOriginKey: "",
    reachOriginDist: null,
    reachCacheKey: "",
    reachCache: null
  };

  function persistState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          checked: Array.from(checkedSet),
          pins: Array.from(pinsMap.values()),
          hideChecked: state.hideChecked,
          showGrid: state.showGrid,
          showLandmarks: state.showLandmarks,
          showRelief: state.showRelief,
          showRoads: state.showRoads,
          stepReserve: state.stepReserve,
          showReachZone: state.showReachZone,
          stopAdjacent: state.stopAdjacent
        })
      );
    } catch {}
  }

  if (typeof window.innerWidth === "number" && window.innerWidth <= 560) {
    state.showMinimap = false;
  }

  var shellHomeParent = shell ? shell.parentNode : null;
  var shellPlaceholder = document.createElement("div");
  shellPlaceholder.className = "zm-shell-placeholder";
  shellPlaceholder.hidden = true;
  if (shellHomeParent && shell) {
    shellHomeParent.insertBefore(shellPlaceholder, shell);
  }

  var mapImg = null;
  var mapLoadStarted = false;
  var fogMaskCanvas = null;
  var minimapBaseCanvas = null;
  var sceneTileSet = null;
  var sceneTiles = {};
  var sceneTileOrder = [];
  var sceneTileCacheMax = 128;
  var propState = [];
  var isCompactDevice = false;
  var propScaleByLevel = (function () {
    var table = [];
    for (var lvl = -8; lvl <= 13; lvl++) table.push(Math.pow(PROP_SCALE_STEP, lvl));
    return table;
  })();
  var needsDraw = true;
  var rafId = 0;
  var toastTimer = 0;

  var zoomLabel = document.getElementById("zmZoomLabel");
  var loadingEl = document.getElementById("zmLoading");
  var pickHudEl = document.getElementById("zmPickHud");
  var toastEl = document.getElementById("zmToast");
  var reliefLegendEl = document.getElementById("zmReliefLegend");
  var minimapWrapEl = document.getElementById("zmMinimapWrap");
  var minimapToggleEl = document.getElementById("zmMinimapToggle");
  var ctxMenuEl = document.getElementById("zmCtxMenu");
  var footInfoEl = document.getElementById("zmFootInfo");
  var footHintEl = document.getElementById("zmFootHint");
  var routeBadgeEl = document.getElementById("zmRouteBadge");
  var actCountEl = document.getElementById("zmActCount");
  var btnToggleAllActs = document.getElementById("zmToggleAllActs");
  var checkedBarEl = document.getElementById("zmCheckedBar");
  var checkedCntEl = document.getElementById("zmCheckedCnt");
  var btnHideChecked = document.getElementById("zmHideChecked");
  var searchBoxEl = document.getElementById("zmSearchBox");
  var searchEl = document.getElementById("zmSearch");
  var searchClearEl = document.getElementById("zmSearchClear");
  var searchDropEl = document.getElementById("zmSearchDrop");
  var btnGrid = document.getElementById("zmBtnGrid");
  var btnLandmarks = document.getElementById("zmBtnLandmarks");
  var btnRelief = document.getElementById("zmBtnRelief");
  var btnRoads = document.getElementById("zmBtnRoads");
  var btnExpand = document.getElementById("zmExpand");
  var stepsValEl = document.getElementById("zmStepsVal");
  var btnStepsDec = document.getElementById("zmStepsDec");
  var btnStepsInc = document.getElementById("zmStepsInc");
  var btnReachZone = document.getElementById("zmBtnReachZone");
  var paneHexEl = document.getElementById("zmPaneHex");
  var panePlacesEl = document.getElementById("zmPanePlaces");
  var paneRouteEl = document.getElementById("zmPaneRoute");

  function clampScale(s) {
    return Math.min(2.4, Math.max(0.075, s));
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.hidden = true;
    }, 2200);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          showToast(okMsg || "Скопировано");
        })
        .catch(function () {
          fallbackCopy(text, okMsg);
        });
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(okMsg || "Скопировано");
    } catch {
      showToast("Не удалось скопировать");
    }
  }

  function validWaypoints() {
    var out = [];
    for (var i = 0; i < state.waypoints.length; i++) {
      var p = state.waypoints[i];
      if (!p) continue;
      if (out.length && out[out.length - 1].q === p.q && out[out.length - 1].r === p.r) continue;
      out.push(p);
    }
    return out;
  }

  function hasAnyWaypoint() {
    return state.waypoints.some(function (p) {
      return Boolean(p);
    });
  }

  function getNearestInfoForSelected() {
    if (!state.selected) return null;
    var key = C.hexKey(state.selected.q, state.selected.r);
    if (state.distCacheKey !== key || !state.distCache) {
      state.distCacheKey = key;
      state.distCache = C.computeDistanceField(state.selected, DATA.tilesByKey);
    }
    return C.findNearestActivities(state.selected, DATA.activities, DATA.tilesByKey, {
      distMap: state.distCache,
      excludeSelf: true,
      skipChecked: state.hideChecked,
      checkedSet: checkedSet,
      stopAdjacent: state.stopAdjacent,
      stepReserve: state.stepReserve
    });
  }

  function getReachZoneOrigin() {
    if (state.activeTab === "route" && state.waypoints[0]) {
      var wt = DATA.tilesByKey.get(C.hexKey(state.waypoints[0].q, state.waypoints[0].r));
      if (wt && !wt.blocked && !wt.isolated) return state.waypoints[0];
    }
    if (state.selected) {
      var st = DATA.tilesByKey.get(C.hexKey(state.selected.q, state.selected.r));
      if (st && !st.blocked && !st.isolated) return state.selected;
    }
    return null;
  }

  function getReachZoneData() {
    if (!state.showReachZone || state.stepReserve <= 0) return null;
    var origin = getReachZoneOrigin();
    if (!origin) return null;
    var oKey = C.hexKey(origin.q, origin.r);
    var cKey = oKey + ":" + state.stepReserve;
    if (state.reachCacheKey === cKey && state.reachCache) return state.reachCache;
    var distMap;
    if (state.distCacheKey === oKey && state.distCache) {
      distMap = state.distCache;
    } else if (state.reachOriginKey === oKey && state.reachOriginDist) {
      distMap = state.reachOriginDist;
    } else {
      distMap = C.computeDistanceField(origin, DATA.tilesByKey);
      state.reachOriginKey = oKey;
      state.reachOriginDist = distMap;
    }
    state.reachCacheKey = cKey;
    state.reachCache = C.buildReachableZoneBoundary(distMap, state.stepReserve, DATA.tilesByKey);
    return state.reachCache;
  }

  function setStepReserve(val) {
    var next = C.clampStepReserve(val);
    if (next === state.stepReserve) return;
    state.stepReserve = next;
    persistState();
    recomputeRoute();
    renderPlacesPane();
  }

  function getVisibleActivities() {
    return C.filterActivities(DATA.activities, {
      showActivities: state.showActivities,
      kinds: state.kinds,
      hideChecked: state.hideChecked,
      checkedSet: checkedSet
    });
  }

  function requestDraw() {
    needsDraw = true;
    if (!rafId && typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  }

  /* Тайлы земли «Полевой карты»: 19×25 квадратов по 255 мировых пикселей клиента игры, грузятся по видимой области */
  function ensureSceneTileSet() {
    if (sceneTileSet) return sceneTileSet;
    sceneTileSet = {};
    if (SCENE && SCENE.tiles) {
      for (var i = 0; i < SCENE.tiles.length; i++) sceneTileSet[SCENE.tiles[i]] = 1;
    }
    return sceneTileSet;
  }

  function requestSceneTile(key) {
    var entry = sceneTiles[key];
    if (entry) return entry;
    entry = { img: null, failed: false };
    sceneTiles[key] = entry;
    var img = new Image();
    img.decoding = "async";
    img.onload = function () {
      entry.img = img;
      sceneTileOrder.push(key);
      requestDraw();
    };
    img.onerror = function () {
      entry.failed = true;
    };
    img.src = MAP_TILES_SRC + key + ".webp";
    return entry;
  }

  /* Видимая область карты в мировых координатах игрового клиента (для слоёв сцены) */
  function viewInGameCoords(viewLeft, viewTop, viewRight, viewBottom) {
    var s = C.CAL.scale;
    return {
      left: (viewLeft - C.CAL.offsetX) / s,
      top: (viewTop - C.CAL.offsetY) / s,
      right: (viewRight - C.CAL.offsetX) / s,
      bottom: (viewBottom - C.CAL.offsetY) / s
    };
  }

  function drawSceneTiles(ctx2, viewLeft, viewTop, viewRight, viewBottom, sc, dpr) {
    if (!SCENE || !SCENE.tiles || !SCENE.tiles.length) return;
    var grid = SCENE.grid;
    var gv = viewInGameCoords(viewLeft, viewTop, viewRight, viewBottom);
    var c0 = Math.max(0, Math.floor((gv.left - grid.left) / grid.tileSize));
    var c1 = Math.min(grid.columns - 1, Math.floor((gv.right - grid.left) / grid.tileSize));
    var r0 = Math.max(0, Math.floor((gv.top - grid.top) / grid.tileSize));
    var r1 = Math.min(grid.rows - 1, Math.floor((gv.bottom - grid.top) / grid.tileSize));
    if (c1 < c0 || r1 < r0) return;
    var wantTiles = isCompactDevice ? sc >= COMPACT_TILES_MIN_SCALE : sc * dpr >= 0.62;
    var set = ensureSceneTileSet();
    var visible = {};
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        var key = c + "-" + r;
        if (!set[key]) continue;
        visible[key] = 1;
        var entry = sceneTiles[key];
        if (!entry && wantTiles) entry = requestSceneTile(key);
        if (entry && entry.img) {
          var tx = grid.left + c * grid.tileSize;
          var ty = grid.top + r * grid.tileSize;
          ctx2.drawImage(entry.img, 1, 1, 510, 510, tx, ty, grid.tileSize, grid.tileSize);
        }
      }
    }
    /* LRU: вытесняем только тайлы вне текущего окна просмотра */
    if (sceneTileOrder.length > sceneTileCacheMax) {
      for (var i = 0; i < sceneTileOrder.length && sceneTileOrder.length > sceneTileCacheMax;) {
        var oldKey = sceneTileOrder[i];
        if (!visible[oldKey]) {
          delete sceneTiles[oldKey];
          sceneTileOrder.splice(i, 1);
        } else {
          i++;
        }
      }
    }
  }

  /* Силуэт спрайта декорации по альфа-каналу: точка опоры снизу по центру и габариты видимой части.
     Считаем по уменьшенной копии (до 160 px по длинной стороне) - на телефонах это в разы быстрее. */
  function computePropShape(img) {
    var w = img.naturalWidth;
    var h = img.naturalHeight;
    var scale = Math.min(1, PROP_SHAPE_MAX_SIDE / Math.max(w, h));
    var cw = Math.max(1, Math.round(w * scale));
    var ch = Math.max(1, Math.round(h * scale));
    var c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    var g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return { x0: 0, x1: 1, y0: 0, y1: 1, originX: 0.5, originY: 1 };
    g.drawImage(img, 0, 0, cw, ch);
    var data = g.getImageData(0, 0, cw, ch).data;
    var x0 = cw;
    var x1 = 0;
    var y0 = ch;
    var y1 = 0;
    var a = 3;
    for (var y = 0; y < ch; y++) {
      for (var x = 0; x < cw; x++, a += 4) {
        if (data[a] >= PROP_ALPHA_MIN) {
          if (x < x0) x0 = x;
          if (x + 1 > x1) x1 = x + 1;
          if (y < y0) y0 = y;
          if (y + 1 > y1) y1 = y + 1;
        }
      }
    }
    if (x1 <= x0 || y1 <= y0) {
      x0 = 0;
      x1 = cw;
      y0 = 0;
      y1 = ch;
    }
    return {
      x0: x0 / cw,
      x1: x1 / cw,
      y0: y0 / ch,
      y1: y1 / ch,
      originX: (x0 + x1) / (2 * cw),
      originY: y1 / ch
    };
  }

  /* Мягкая тень декорации со смещением (как в клиенте игры: наклон, размытие, эллипс у основания) */
  function makePropShadow(img, shape, height) {
    var texW = img.naturalWidth;
    var texH = img.naturalHeight;
    var k = height / texH;
    var visH = (shape.y1 - shape.y0) * height;
    var halfW = ((shape.x1 - shape.x0) * height) / 2;
    var u = 10;
    var d = visH * SHADOW_FO;
    var f = 2 * (Math.max(u, halfW + d * Math.abs(SHADOW_CAST.x)) + SHADOW_PAD);
    var p = 2 * (Math.max(u * 0.38, d * Math.abs(SHADOW_CAST.y)) + SHADOW_PAD);
    var ss = 2;
    var cv = document.createElement("canvas");
    cv.width = Math.max(2, Math.ceil(f * ss));
    cv.height = Math.max(2, Math.ceil(p * ss));
    var s = cv.getContext("2d");
    if (!s) return null;
    s.scale(ss, ss);
    s.translate(f / 2, p / 2);
    s.save();
    s.transform(1, 0, -SHADOW_CAST.x * SHADOW_FO, -SHADOW_CAST.y * SHADOW_FO, 0, 0);
    if ("filter" in s) s.filter = "blur(" + 1.25 * ss + "px)";
    s.drawImage(img, -shape.originX * texW * k, -shape.originY * height, texW * k, texH * k);
    s.restore();
    s.globalCompositeOperation = "source-in";
    s.fillStyle = SHADOW_RGB + " 0.29)";
    s.fillRect(-f / 2, -p / 2, f, p);
    s.globalCompositeOperation = "source-over";
    s.scale(1, 0.38);
    var g = s.createRadialGradient(0, 0, 0, 0, 0, u);
    g.addColorStop(0, SHADOW_RGB + " 0.38)");
    g.addColorStop(1, SHADOW_RGB + " 0)");
    s.fillStyle = g;
    s.fillRect(-u, -u, u * 2, u * 2);
    return { canvas: cv, f: f, p: p };
  }

  function ensurePropType(idx) {
    var p = propState[idx];
    if (p) return p;
    var def = SCENE.propTypes[idx];
    if (!def) return null;
    p = { img: null, shape: null, shadow: null, failed: false };
    propState[idx] = p;
    var img = new Image();
    img.decoding = "async";
    img.onload = function () {
      p.img = img;
      p.shape = computePropShape(img);
      p.shadow = makePropShadow(img, p.shape, def[1]);
      requestDraw();
    };
    img.onerror = function () {
      p.failed = true;
    };
    img.src = MAP_PROPS_SRC + def[0] + ".webp";
    return p;
  }

  function drawSceneProps(ctx2, viewLeft, viewTop, viewRight, viewBottom, sc) {
    if (!SCENE || !SCENE.objects || !SCENE.objects.length) return;
    /* На телефонах общий план рисуем без декораций: они подключаются и появляются при приближении */
    if (isCompactDevice && sc < COMPACT_PROPS_MIN_SCALE) return;
    var drawShadows = !isCompactDevice || sc >= COMPACT_SHADOW_MIN_SCALE;
    var gv = viewInGameCoords(viewLeft, viewTop, viewRight, viewBottom);
    var objs = SCENE.objects;
    var defs = SCENE.propTypes;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      var ti = o[0];
      var x = o[1];
      var y = o[2];
      var lvl = o[3];
      /* Грубая отсечка до загрузки спрайта: высокие объекты уходят вверх, тени - чуть вниз */
      if (x < gv.left - 220 || x > gv.right + 220 || y < gv.top - 380 || y > gv.bottom + 60) continue;
      var p = propState[ti] || ensurePropType(ti);
      if (!p || !p.img || !p.shape) continue;
      var def = defs[ti];
      var img = p.img;
      var shape = p.shape;
      var r = propScaleByLevel[lvl + 8] || Math.pow(PROP_SCALE_STEP, lvl);
      var texW = img.naturalWidth;
      var texH = img.naturalHeight;
      var kk = (def[1] * r) / texH;
      var drawW = texW * kk;
      var drawH = texH * kk;
      var left = x - shape.originX * drawW;
      var top = y - shape.originY * drawH;
      if (left + drawW < gv.left || left > gv.right || top + drawH < gv.top || top > gv.bottom) continue;
      if (drawShadows && p.shadow) {
        var sh = p.shadow;
        ctx2.drawImage(sh.canvas, x - (sh.f * r) / 2, y - (sh.p * r) / 2, sh.f * r, sh.p * r);
      }
      ctx2.drawImage(img, left, top, drawW, drawH);
    }
  }

  /* Органическая маска тумана по силуэту всех 2294 гексов: убирает серый прямоугольник и верхнюю полосу подложки */
  function ensureFogMask() {
    if (fogMaskCanvas) return fogMaskCanvas;
    var mw = 340;
    var mh = 460;
    var c = document.createElement("canvas");
    c.width = mw;
    c.height = mh;
    var fctx = c.getContext("2d");
    if (!fctx) return null;

    fctx.fillStyle = "#090e0b";
    fctx.fillRect(0, 0, mw, mh);
    fctx.globalCompositeOperation = "destination-out";

    var sx = mw / C.MAP_WIDTH;
    var sy = mh / C.MAP_HEIGHT;
    var stampR = 17.5;
    var stamp = document.createElement("canvas");
    stamp.width = Math.ceil(stampR * 2);
    stamp.height = Math.ceil(stampR * 2);
    var sctx = stamp.getContext("2d");
    if (sctx) {
      var grad = sctx.createRadialGradient(stampR, stampR, stampR * 0.44, stampR, stampR, stampR);
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(0.68, "rgba(0,0,0,0.88)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, stamp.width, stamp.height);
      for (var i = 0; i < DATA.tiles.length; i++) {
        var t = DATA.tiles[i];
        fctx.drawImage(stamp, t.x * sx - stampR, t.y * sy - stampR);
      }
    }

    /* Усиливаем затухание у самой верхней границы обрезанного кадра (если у подложки была служебная полоса) */
    fctx.globalCompositeOperation = "source-over";
    if (C.MAP_CROP_TOP > 0) {
      var topY = Math.ceil(C.MAP_CROP_TOP * sy);
      fctx.fillStyle = "#090e0b";
      fctx.fillRect(0, 0, mw, topY + 2);
      var topFade = fctx.createLinearGradient(0, topY, 0, topY + 14);
      topFade.addColorStop(0, "rgba(9, 14, 11, 1)");
      topFade.addColorStop(1, "rgba(9, 14, 11, 0)");
      fctx.fillStyle = topFade;
      fctx.fillRect(0, topY, mw, 14);
    }

    fogMaskCanvas = c;
    return fogMaskCanvas;
  }

  /* Базовая картинка мини-карты строится один раз (обзорная подложка + тактические точки) */
  function ensureMinimapBase() {
    if (minimapBaseCanvas || !minimapCanvas) return minimapBaseCanvas;
    var c = document.createElement("canvas");
    c.width = minimapCanvas.width;
    c.height = minimapCanvas.height;
    var bctx = c.getContext("2d");
    if (!bctx) return null;

    var w = c.width;
    var h = c.height;
    bctx.fillStyle = "#080d0a";
    bctx.fillRect(0, 0, w, h);

    var sx = w / C.MAP_WIDTH;
    var sy = h / C.MAP_HEIGHT;
    var hasOverview = Boolean(mapImg && mapImg.complete && mapImg.naturalWidth);
    if (hasOverview) {
      bctx.globalAlpha = 0.92;
      bctx.drawImage(
        mapImg,
        (C.CAL.offsetX + OVERVIEW_RECT.left * C.CAL.scale) * sx,
        (C.CAL.offsetY + OVERVIEW_RECT.top * C.CAL.scale) * sy,
        OVERVIEW_RECT.width * C.CAL.scale * sx,
        OVERVIEW_RECT.height * C.CAL.scale * sy
      );
      bctx.globalAlpha = 1;
      bctx.fillStyle = "rgba(6, 12, 9, 0.2)";
      bctx.fillRect(0, 0, w, h);
    }

    /* Радарная сетка мини-карты */
    bctx.strokeStyle = "rgba(130, 200, 142, 0.08)";
    bctx.lineWidth = 1;
    for (var gx = 32; gx < w; gx += 32) {
      bctx.beginPath();
      bctx.moveTo(gx, 0);
      bctx.lineTo(gx, h);
      bctx.stroke();
    }
    for (var gy = 32; gy < h; gy += 32) {
      bctx.beginPath();
      bctx.moveTo(0, gy);
      bctx.lineTo(w, gy);
      bctx.stroke();
    }

    for (var i = 0; i < DATA.tiles.length; i++) {
      var t = DATA.tiles[i];
      if (t.blocked) {
        bctx.fillStyle = "rgba(232, 84, 78, 0.8)";
      } else if (t.isolated) {
        bctx.fillStyle = "rgba(176, 130, 228, 0.78)";
      } else if (hasOverview) {
        continue;
      } else if (t.terrain === "asphalt") {
        bctx.fillStyle = "rgba(128, 140, 148, 0.65)";
      } else if (t.heightLevel >= 5) {
        bctx.fillStyle = "rgba(176, 140, 74, 0.55)";
      } else {
        bctx.fillStyle = "rgba(92, 128, 76, 0.48)";
      }
      bctx.fillRect(t.x * sx - 2, t.y * sy - 2, 4.2, 4.2);
    }

    minimapBaseCanvas = c;
    return minimapBaseCanvas;
  }

  function computeFitCamera() {
    var rect = canvasBox.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return null;
    var b = DATA.bounds;
    var bw = Math.max(200, b.maxX - b.minX);
    var bh = Math.max(200, b.maxY - b.minY);
    var padX = rect.width < 560 ? 12 : 24;
    var padY = rect.width < 560 ? 14 : 20;
    var sx = (rect.width - padX * 2) / bw;
    var sy = (rect.height - padY * 2) / bh;
    var sc = clampScale(Math.min(sx, sy));
    var cx = (b.minX + b.maxX) / 2;
    var cy = (b.minY + b.maxY) / 2;
    return {
      scale: sc,
      x: rect.width / 2 - cx * sc,
      y: rect.height / 2 - cy * sc
    };
  }

  function startCameraAnim(target, duration) {
    state.inertia = null;
    if (reducedMotion || !duration) {
      state.camAnim = null;
      state.cam.x = target.x;
      state.cam.y = target.y;
      state.cam.scale = target.scale;
      updateZoomUi();
      requestDraw();
      return;
    }
    state.camAnim = {
      start: typeof performance !== "undefined" ? performance.now() : Date.now(),
      duration: duration,
      fromX: state.cam.x,
      fromY: state.cam.y,
      fromScale: state.cam.scale,
      toX: target.x,
      toY: target.y,
      toScale: target.scale
    };
    requestDraw();
  }

  function fitToView(animate) {
    var target = computeFitCamera();
    if (!target) return;
    state.fittedOnce = true;
    startCameraAnim(target, animate ? 280 : 0);
  }

  function focusHex(q, r, minScale, animate) {
    var rect = canvasBox.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    var p = C.hexToPixel(q, r, DATA.tilesByKey);
    var targetScale = minScale && state.cam.scale < minScale ? clampScale(minScale) : state.cam.scale;
    startCameraAnim(
      {
        scale: targetScale,
        x: rect.width / 2 - p.x * targetScale,
        y: rect.height / 2 - p.y * targetScale
      },
      animate === false ? 0 : 320
    );
  }

  function fitRouteInView() {
    var route = state.route;
    if (!route || !route.combinedPath || route.combinedPath.length < 2) return;
    var rect = canvasBox.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    for (var i = 0; i < route.combinedPath.length; i++) {
      var p = C.hexToPixel(route.combinedPath[i].q, route.combinedPath[i].r, DATA.tilesByKey);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    var pad = 90;
    var bw = Math.max(360, maxX - minX + pad * 2);
    var bh = Math.max(360, maxY - minY + pad * 2);
    var sc = clampScale(Math.min((rect.width - 40) / bw, (rect.height - 40) / bh, 0.9));
    startCameraAnim(
      {
        scale: sc,
        x: rect.width / 2 - ((minX + maxX) / 2) * sc,
        y: rect.height / 2 - ((minY + maxY) / 2) * sc
      },
      320
    );
  }

  function zoomBy(factor, clientX, clientY) {
    var rect = canvasBox.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    state.camAnim = null;
    state.inertia = null;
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
    sceneTileCacheMax = isCompact() ? 40 : 160;
    isCompactDevice = isCompact();
    ensureFogMask();
    ensureMinimapBase();
    mapImg = new Image();
    mapImg.decoding = "async";
    mapImg.onload = function () {
      state.imgReady = true;
      minimapBaseCanvas = null;
      ensureMinimapBase();
      canvasBox.setAttribute("data-map-loaded", "1");
      if (loadingEl) loadingEl.hidden = true;
      if (!state.fittedOnce) fitToView(false);
      requestDraw();
    };
    mapImg.onerror = function () {
      state.imgError = true;
      if (loadingEl) loadingEl.textContent = "Не удалось загрузить подложку карты.";
    };
    mapImg.src = MAP_IMAGE_SRC;
  }

  function setActiveTab(tab) {
    if (tab !== "hex" && tab !== "places" && tab !== "route") return;
    state.activeTab = tab;
    shell.querySelectorAll("[data-zm-tab]").forEach(function (b) {
      var on = b.dataset.zmTab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    if (paneHexEl) paneHexEl.hidden = tab !== "hex";
    if (panePlacesEl) panePlacesEl.hidden = tab !== "places";
    if (paneRouteEl) paneRouteEl.hidden = tab !== "route";
    if (state.showReachZone && state.stepReserve > 0) requestDraw();
  }

  function closeContextMenu() {
    state.contextMenu = null;
    if (ctxMenuEl) {
      ctxMenuEl.hidden = true;
      ctxMenuEl.innerHTML = "";
    }
  }

  function computeCurrentRoute(wps) {
    return C.computeRoute(wps, DATA.tilesByKey, {
      stopAdjacentToActivity: state.stopAdjacent,
      activitiesByKey: DATA.activitiesByKey,
      stepReserve: state.stepReserve
    });
  }

  function recomputeRoute() {
    var wps = validWaypoints();
    state.route = wps.length >= 2 ? computeCurrentRoute(wps) : null;
    state.routeHoverStep = null;
    renderRoutePane();
    renderHexPane();
    updateControlsUi();
    syncAttrs();
    requestDraw();
  }

  function isTileWalkable(tile) {
    return Boolean(tile && !tile.blocked && !tile.isolated);
  }

  function unwalkableMessage(tile) {
    if (!tile) return "Гекс вне карты";
    if (tile.blocked) return "Гекс (" + tile.q + ", " + tile.r + ") непроходим - выберите другой";
    if (tile.isolated) return "Гекс (" + tile.q + ", " + tile.r + ") изолирован обрывами - выберите другой";
    return "";
  }

  function assignWaypoint(slotIdx, q, r, opts) {
    var o = opts || {};
    var tile = DATA.tilesByKey.get(C.hexKey(q, r));
    if (!tile) return false;
    var isAct = DATA.activitiesByKey.has(C.hexKey(q, r));
    if (!isTileWalkable(tile) && !(state.stopAdjacent && isAct && slotIdx > 0)) {
      var msg = unwalkableMessage(tile);
      state.pickWarn = msg;
      updateControlsUi();
      showToast(msg.split(" - ")[0]);
      return false;
    }
    state.pickWarn = "";
    while (state.waypoints.length <= slotIdx) state.waypoints.push(null);
    state.waypoints[slotIdx] = { q: tile.q, r: tile.r };

    if (o.fromMapClick && state.pickTarget === slotIdx) {
      var nextBlank = -1;
      for (var i = 0; i < state.waypoints.length; i++) {
        if (!state.waypoints[i]) {
          nextBlank = i;
          break;
        }
      }
      state.pickTarget = nextBlank >= 0 ? nextBlank : null;
    } else if (o.clearPick) {
      state.pickTarget = null;
    }
    if (o.openRouteTab) setActiveTab("route");
    recomputeRoute();
    return true;
  }

  function addWaypointSmart(q, r, openTab) {
    var idx = state.waypoints.findIndex(function (p) {
      return !p;
    });
    if (idx < 0) {
      if (state.waypoints.length < C.WAYPOINT_LETTERS.length) {
        idx = state.waypoints.length;
      } else {
        idx = state.waypoints.length - 1;
      }
    }
    return assignWaypoint(idx, q, r, { openRouteTab: openTab !== false, clearPick: true });
  }

  function routeFromSelectedTo(q, r) {
    if (!state.selected) return;
    var sTile = DATA.tilesByKey.get(C.hexKey(state.selected.q, state.selected.r));
    if (!isTileWalkable(sTile)) {
      showToast(unwalkableMessage(sTile).split(" - ")[0] || "Стартовый гекс недоступен");
      return;
    }
    state.waypoints = [
      { q: sTile.q, r: sTile.r },
      { q: q, r: r }
    ];
    state.pickTarget = null;
    state.pickWarn = "";
    setActiveTab("route");
    recomputeRoute();
    fitRouteInView();
  }

  function addBlankSlot() {
    if (state.waypoints.length >= C.WAYPOINT_LETTERS.length) {
      showToast("Максимум " + C.WAYPOINT_LETTERS.length + " точек маршрута");
      return;
    }
    state.waypoints.push(null);
    state.pickTarget = state.waypoints.length - 1;
    state.pickWarn = "";
    renderRoutePane();
    updateControlsUi();
  }

  function removeWaypointSlot(idx) {
    if (idx < 0 || idx >= state.waypoints.length) return;
    state.pickWarn = "";
    if (state.waypoints.length > 2) {
      state.waypoints.splice(idx, 1);
      if (state.pickTarget === idx) state.pickTarget = null;
      else if (state.pickTarget !== null && state.pickTarget > idx) state.pickTarget--;
    } else {
      state.waypoints[idx] = null;
    }
    recomputeRoute();
  }

  function moveWaypointSlot(idx, dir) {
    var target = idx + dir;
    if (target < 0 || target >= state.waypoints.length) return;
    var tmp = state.waypoints[idx];
    state.waypoints[idx] = state.waypoints[target];
    state.waypoints[target] = tmp;
    state.pickTarget = null;
    recomputeRoute();
  }

  function reverseWaypoints() {
    state.waypoints.reverse();
    state.pickTarget = null;
    state.pickWarn = "";
    recomputeRoute();
  }

  function clearAllRoute() {
    state.waypoints = [null, null];
    state.pickTarget = null;
    state.pickWarn = "";
    recomputeRoute();
  }

  function togglePickTarget(slotIdx) {
    state.pickWarn = "";
    state.pickTarget = state.pickTarget === slotIdx ? null : slotIdx;
    renderRoutePane();
    updateControlsUi();
  }

  function toggleCheckedHex(q, r) {
    var k = C.hexKey(q, r);
    if (checkedSet.has(k)) {
      checkedSet.delete(k);
      showToast("Отметка снята");
    } else {
      checkedSet.add(k);
      showToast("Отмечено как проверенное");
    }
    persistState();
    renderAllPanels();
    requestDraw();
  }

  function togglePinHex(q, r) {
    var k = C.hexKey(q, r);
    if (pinsMap.has(k)) {
      pinsMap.delete(k);
      showToast("Личная метка удалена");
    } else {
      var near = C.findNearestLandmark(q, r, DATA.landmarks);
      var lbl = near && near.distance <= 3 ? near.landmark.name : "Метка (" + q + "," + r + ")";
      pinsMap.set(k, { q: q, r: r, label: lbl });
      showToast("Личная метка поставлена");
    }
    persistState();
    renderAllPanels();
    requestDraw();
  }

  function buildShareUrl(includeRoute) {
    var hash = C.formatMapHash({
      hex: state.selected,
      route: includeRoute ? validWaypoints() : [],
      stepReserve: state.stepReserve
    });
    return window.location.origin + "/info-map" + hash;
  }

  function applyHashFromLocation() {
    if (typeof window.location === "undefined") return;
    var parsed = C.parseMapHash(window.location.hash);
    if (!parsed) return;
    if (parsed.stepReserve !== null) {
      state.stepReserve = C.clampStepReserve(parsed.stepReserve);
    }
    if (parsed.hex && DATA.tilesByKey.has(C.hexKey(parsed.hex.q, parsed.hex.r))) {
      state.selected = { q: parsed.hex.q, r: parsed.hex.r };
    }
    if (parsed.route && parsed.route.length >= 2) {
      var clean = parsed.route.filter(function (p) {
        var t = DATA.tilesByKey.get(C.hexKey(p.q, p.r));
        return isTileWalkable(t);
      });
      if (clean.length >= 2) {
        state.waypoints = clean;
        state.route = computeCurrentRoute(clean);
        state.activeTab = "route";
      }
    }
  }

  function syncAttrs() {
    canvasBox.setAttribute("data-mode", state.pickTarget !== null ? "route" : "inspect");
    canvasBox.setAttribute("data-pick-target", state.pickTarget !== null ? C.waypointLetter(state.pickTarget) : "");
    canvasBox.setAttribute("data-hovered-hex", state.hovered ? state.hovered.q + "," + state.hovered.r : "");
    canvasBox.setAttribute("data-selected-hex", state.selected ? state.selected.q + "," + state.selected.r : "");
    canvasBox.setAttribute("data-step-reserve", String(state.stepReserve));
    canvasBox.setAttribute(
      "data-route-steps",
      state.route && state.route.allReachable ? String(state.route.totalSteps) : "0"
    );
    canvasBox.setAttribute(
      "data-route-minutes",
      state.route && state.route.allReachable ? String(state.route.totalMinutes) : "0"
    );
    canvasBox.setAttribute(
      "data-route-wait-minutes",
      state.route && state.route.allReachable && state.route.travel ? String(state.route.travel.waitMinutes) : "0"
    );
    canvasBox.setAttribute("data-visible-activities", String(getVisibleActivities().length));
  }

  function describeHexShort(q, r) {
    var act = DATA.activitiesByKey.get(C.hexKey(q, r));
    var near = C.findNearestLandmark(q, r, DATA.landmarks);
    if (act) {
      var m = C.ACTIVITY_META[act.kind];
      var ot = C.objectTypeLabel(act.objectType);
      var lbl = ot || (m ? m.label : act.kind);
      return lbl + (near && near.distance <= 3 ? " · " + near.landmark.name : "");
    }
    if (near && near.distance === 0) return near.landmark.name;
    if (near && near.distance <= 4) return "У «" + near.landmark.name + "»";
    var pin = pinsMap.get(C.hexKey(q, r));
    if (pin) return pin.label;
    return "Гекс сектора";
  }

  function renderFoot() {
    if (footInfoEl) {
      var h = state.hovered || state.selected;
      if (!h) {
        footInfoEl.textContent = "Наведите курсор на карту, чтобы увидеть телеметрию гекса";
      } else {
        var tile = DATA.tilesByKey.get(C.hexKey(h.q, h.r));
        if (tile) {
          var act = DATA.activitiesByKey.get(C.hexKey(tile.q, tile.r));
          var near = C.findNearestLandmark(tile.q, tile.r, DATA.landmarks);
          var parts = [
            '<span class="zm-coord">(' + tile.q + ", " + tile.r + ")</span>",
            '<span class="zm-sep">·</span><span class="zm-foot-stat">Выс. <b>' +
              formatHeight(tile.heightLevel) +
              "</b></span>",
            '<span class="zm-sep">·</span><span>' + esc(C.terrainLabel(tile.terrain)) + "</span>"
          ];
          if (tile.blocked) {
            parts.push('<span class="zm-sep">·</span><span class="zm-state-bad">Непроходим</span>');
          } else if (tile.isolated) {
            parts.push('<span class="zm-sep">·</span><span class="zm-state-iso">Изолирован обрывами</span>');
          }
          if (act && state.showActivities && state.kinds[act.kind] !== false) {
            var m = C.ACTIVITY_META[act.kind];
            var ot = C.objectTypeLabel(act.objectType);
            parts.push(
              '<span class="zm-sep">·</span><span style="color:' +
                (m ? m.coordColor : "#fff") +
                '">' +
                esc(ot || (m ? m.label : act.kind)) +
                "</span>"
            );
          } else if (near && near.distance <= 6) {
            parts.push(
              '<span class="zm-sep">·</span><span class="zm-foot-lm">' +
                esc(near.distance === 0 ? near.landmark.name : near.landmark.name + " (" + near.distance + ")") +
                "</span>"
            );
          }
          footInfoEl.innerHTML = parts.join("");
        }
      }
    }

    if (footHintEl) {
      if (state.pickTarget !== null) {
        footHintEl.classList.add("is-picking");
        footHintEl.textContent =
          state.pickWarn || "Кликните гекс для точки " + C.waypointLetter(state.pickTarget) + " · Esc - отмена";
      } else {
        footHintEl.classList.remove("is-picking");
        footHintEl.textContent = "ПКМ: меню · Shift+клик: маршрут";
      }
    }
  }

  function renderPickHud() {
    if (!pickHudEl) return;
    if (state.pickTarget === null) {
      pickHudEl.hidden = true;
      pickHudEl.innerHTML = "";
      return;
    }
    var letter = C.waypointLetter(state.pickTarget);
    var isFirst = state.pickTarget === 0;
    var text = state.pickWarn ? state.pickWarn : "Кликните гекс на карте для точки «" + letter + "»";
    pickHudEl.hidden = false;
    pickHudEl.classList.toggle("is-warn", Boolean(state.pickWarn));
    pickHudEl.innerHTML =
      '<span class="zm-wp-badge ' +
      (isFirst ? "is-a" : "is-b") +
      '">' +
      esc(letter) +
      "</span>" +
      '<span class="zm-pick-hud-text">' +
      esc(text) +
      "</span>" +
      '<button type="button" class="zm-pick-hud-cancel" id="zmCancelPick">Отмена</button>';
  }

  /* Вкладка 1: Разведка (досье выбранного гекса + ближайшие цели по реальному пути) */
  function renderHexPane() {
    if (!paneHexEl) return;
    var sel = state.selected;
    var tile = sel ? DATA.tilesByKey.get(C.hexKey(sel.q, sel.r)) : null;
    if (!tile) {
      paneHexEl.innerHTML = '<p class="zm-muted-note">Кликните любой гекс на карте, чтобы открыть его досье.</p>';
      return;
    }

    var key = C.hexKey(tile.q, tile.r);
    var act = DATA.activitiesByKey.get(key);
    var pin = pinsMap.get(key);
    var isChecked = checkedSet.has(key);
    var nearLm = C.findNearestLandmark(tile.q, tile.r, DATA.landmarks);
    var nb = C.countPassableNeighbors(tile, DATA.tilesByKey);
    var hRange = DATA.heightRange;
    var hPct = Math.round(((tile.heightLevel - hRange.min) / Math.max(1, hRange.max - hRange.min)) * 100);

    var actHtml = '<span class="zm-tel-muted">Чистый сектор</span>';
    if (act) {
      var am = C.ACTIVITY_META[act.kind];
      var ot = C.objectTypeLabel(act.objectType);
      actHtml =
        '<span class="zm-tel-act" style="--fk:' +
        (am ? am.color : "#8fe69c") +
        '">' +
        activityIconSvg(act.kind, 16) +
        "<span>" +
        esc(ot || (am ? am.label : act.kind)) +
        "</span></span>";
    }

    var lmHtml = nearLm
      ? '<button type="button" class="zm-tel-link" data-zm-jump="' +
        nearLm.landmark.q +
        "," +
        nearLm.landmark.r +
        '" title="Перейти к ориентиру">' +
        esc(nearLm.landmark.name) +
        (nearLm.distance > 0 ? " · " + nearLm.distance : " · здесь") +
        "</button>"
      : '<span class="zm-tel-muted">Нет данных</span>';

    var passNote = tile.blocked
      ? "Непроходимая преграда"
      : tile.isolated
        ? "Окружён обрывами - нет входа с карты"
        : nb.passable +
          " из " +
          nb.totalNeighbors +
          " выходов" +
          (nb.cliffNeighbors ? " · обрыв ×" + nb.cliffNeighbors : "");

    var statusCls = tile.blocked ? "is-bad" : tile.isolated ? "is-iso" : "is-ok";
    var statusTxt = tile.blocked ? "ПРЕГРАДА" : tile.isolated ? "ИЗОЛИРОВАН" : "ПРОХОДИМ";
    var walkable = isTileWalkable(tile);

    var actIntelHtml = "";
    if (act) {
      var actMeta = C.ACTIVITY_META[act.kind];
      var iNbs = C.getInteractionNeighbors(tile, DATA.tilesByKey);
      var reachNbs = iNbs.filter(function (n) {
        return n.reachable;
      });
      var cliffShortcutNbs = reachNbs.filter(function (n) {
        return n.acrossCliff;
      });
      actIntelHtml =
        '<div class="zm-act-intel" style="--fk:' +
        (actMeta ? actMeta.color : "#8fe69c") +
        '">' +
        '<div class="zm-act-badges">' +
        '<span class="zm-ibadge">' +
        esc(actMeta ? actMeta.spawnLabel : "Активность") +
        "</span>" +
        '<span class="zm-ibadge is-range">Подход: ' +
        reachNbs.length +
        " г.</span>" +
        (cliffShortcutNbs.length ? '<span class="zm-ibadge is-cut">Срез у обрыва</span>' : "") +
        "</div>" +
        '<p class="zm-act-rule">' +
        esc(actMeta ? actMeta.ruleHint : "") +
        "</p></div>";
    }

    var headerHtml =
      '<div class="zm-dossier">' +
      '<div class="zm-dossier-top">' +
      '<div class="zm-dossier-id">' +
      '<span class="zm-dossier-coord">(' +
      tile.q +
      ", " +
      tile.r +
      ")</span>" +
      '<span class="zm-status-pill ' +
      statusCls +
      '">' +
      statusTxt +
      "</span>" +
      "</div>" +
      '<div class="zm-dossier-icons">' +
      '<button type="button" class="zm-icon-btn" data-zm-copy-coord="' +
      tile.q +
      "," +
      tile.r +
      '" title="Скопировать координаты" aria-label="Скопировать координаты">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>' +
      "</button>" +
      '<button type="button" class="zm-icon-btn" data-zm-share-hex="1" title="Скопировать ссылку на этот гекс" aria-label="Скопировать ссылку на гекс">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>' +
      "</button>" +
      "</div></div>" +
      '<div class="zm-tel-grid">' +
      '<div class="zm-tel-card">' +
      '<span class="zm-tel-lbl">Высота</span>' +
      '<div class="zm-tel-val">' +
      '<span class="zm-coord">' +
      formatHeight(tile.heightLevel) +
      ' ур.</span><span class="zm-hbar"><i style="width:' +
      hPct +
      '%"></i></span>' +
      "</div>" +
      '<span class="zm-tel-sub">' +
      esc(passNote) +
      "</span></div>" +
      '<div class="zm-tel-card">' +
      '<span class="zm-tel-lbl">Местность</span>' +
      '<div class="zm-tel-val"><i class="zm-tdot" style="background:' +
      C.terrainColor(tile.terrain) +
      '"></i><span>' +
      esc(C.terrainLabel(tile.terrain)) +
      "</span></div>" +
      '<span class="zm-tel-sub">10 мин / гекс (сверх запаса)</span></div>' +
      '<div class="zm-tel-card">' +
      '<span class="zm-tel-lbl">Объект</span>' +
      '<div class="zm-tel-val">' +
      actHtml +
      "</div></div>" +
      '<div class="zm-tel-card">' +
      '<span class="zm-tel-lbl">Ориентир</span>' +
      '<div class="zm-tel-val">' +
      lmHtml +
      "</div></div>" +
      "</div>" +
      actIntelHtml +
      '<div class="zm-dossier-actions">' +
      '<button type="button" class="zm-act-btn is-a" data-zm-set-a="' +
      tile.q +
      "," +
      tile.r +
      '"' +
      (walkable ? "" : " disabled") +
      ">Старт А</button>" +
      '<button type="button" class="zm-act-btn is-b" data-zm-add-wp="' +
      tile.q +
      "," +
      tile.r +
      '"' +
      (walkable || (act && state.stopAdjacent) ? "" : " disabled") +
      ">" +
      (state.waypoints[0] && state.waypoints[1] ? "+ Точка" : "Финиш Б") +
      "</button>" +
      (act
        ? '<button type="button" class="zm-act-btn' +
          (isChecked ? " is-checked" : "") +
          '" data-zm-toggle-check="' +
          tile.q +
          "," +
          tile.r +
          '">' +
          (isChecked ? "Проверено ✓" : "Отметить ✓") +
          "</button>"
        : '<button type="button" class="zm-act-btn' +
          (pin ? " is-checked" : "") +
          '" data-zm-toggle-pin="' +
          tile.q +
          "," +
          tile.r +
          '">' +
          (pin ? "Убрать метку" : "Моя метка") +
          "</button>") +
      "</div></div>";

    /* Ближайшие цели по реальному пути BFS (с учётом соседнего гекса и запаса ходов) */
    var nearHtml = "";
    if (walkable) {
      var nearInfo = getNearestInfoForSelected();
      var rows = C.ACTIVITY_KINDS.map(function (k) {
        var item = nearInfo && nearInfo.byKind[k];
        if (!item) return "";
        var a = item.activity;
        var m = C.ACTIVITY_META[k];
        var ot = C.objectTypeLabel(a.objectType);
        var title = ot || (m ? m.label : k);
        var sub = (a.nearestLandmark ? a.nearestLandmark + " · " : "") + "(" + a.q + ", " + a.r + ")";
        var timeTxt = !item.reachable ? "нет пути" : item.noWait ? "Без ож." : C.formatMinutes(item.waitMinutes);
        var stepTxt = !item.reachable
          ? "обрыв"
          : item.alreadyAdjacent
            ? "рядом"
            : C.pluralHexes(item.steps) + (item.savedByCliff > 0 ? " · срез" : "");
        return (
          '<div class="zm-near-row">' +
          '<button type="button" class="zm-near-main" data-zm-jump="' +
          a.q +
          "," +
          a.r +
          '" title="Показать на карте">' +
          activityIconSvg(k, 17) +
          '<span class="zm-near-txt"><b>' +
          esc(title) +
          "</b><small>" +
          esc(sub) +
          "</small></span>" +
          '<span class="zm-near-dist' +
          (item.noWait ? " is-instant" : "") +
          '"><b>' +
          esc(timeTxt) +
          "</b><small>" +
          esc(stepTxt) +
          "</small></span>" +
          "</button>" +
          (item.reachable
            ? '<button type="button" class="zm-near-go" data-zm-route-to="' +
              a.q +
              "," +
              a.r +
              '" title="Проложить маршрут сюда" aria-label="Проложить маршрут">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' +
              "</button>"
            : "") +
          "</div>"
        );
      }).join("");
      var nearSub =
        (state.stopAdjacent ? "соседний гекс" : "на клетку") +
        (state.stepReserve > 0 ? " · запас " + state.stepReserve : "");
      nearHtml =
        '<div class="zm-subsec">' +
        '<div class="zm-subsec-head"><h4>Ближайшие цели отсюда</h4><span>' +
        esc(nearSub) +
        "</span></div>" +
        '<div class="zm-near-list">' +
        (rows || '<p class="zm-muted-note">Нет доступных активностей.</p>') +
        "</div></div>";
    } else {
      nearHtml =
        '<div class="zm-subsec"><p class="zm-muted-note">' +
        (tile.isolated
          ? "Эта клетка со всех сторон отрезана обрывами - выберите проходимый гекс, чтобы рассчитать путь до ближайших целей."
          : "Этот гекс непроходим - выберите соседнюю свободную клетку, чтобы увидеть время хода до ближайших целей.") +
        "</p></div>";
    }

    paneHexEl.innerHTML = headerHtml + nearHtml;
  }

  /* Вкладка 2: Объекты (12 ориентиров + каталог активностей, отсортированный по времени хода) */
  function renderPlacesPane() {
    if (!panePlacesEl) return;
    var sel = state.selected;
    var lmButtons = DATA.landmarks
      .map(function (lm) {
        var active = sel && sel.q === lm.q && sel.r === lm.r;
        return (
          '<button type="button" class="zm-lm-btn' +
          (active ? " is-active" : "") +
          '" data-zm-jump="' +
          lm.q +
          "," +
          lm.r +
          '">' +
          '<span class="zm-lm-name">' +
          esc(lm.name) +
          "</span>" +
          '<span class="zm-lm-meta">' +
          (lm.heightLevel !== 0 ? formatHeight(lm.heightLevel) + " · " : "") +
          lm.q +
          "," +
          lm.r +
          "</span></button>"
        );
      })
      .join("");

    var chips = [
      { k: "all", lbl: "Все" },
      { k: "boss", lbl: "Боссы" },
      { k: "stash", lbl: "Тайники" },
      { k: "anomaly", lbl: "Аномалии" },
      { k: "faction", lbl: "Группы" }
    ]
      .map(function (ch) {
        return (
          '<button type="button" class="zm-chip' +
          (state.placesFilter === ch.k ? " active" : "") +
          '" data-zm-places-filter="' +
          ch.k +
          '">' +
          ch.lbl +
          "</button>"
        );
      })
      .join("");

    var nearInfo = getNearestInfoForSelected();
    var list = nearInfo ? nearInfo.all : [];
    var filtered = list.filter(function (entry) {
      if (state.placesFilter !== "all" && entry.activity.kind !== state.placesFilter) return false;
      return true;
    });

    var actRows = filtered
      .map(function (entry) {
        var a = entry.activity;
        var k = C.hexKey(a.q, a.r);
        var checked = checkedSet.has(k);
        var m = C.ACTIVITY_META[a.kind];
        var ot = C.objectTypeLabel(a.objectType);
        var title = ot || (m ? m.label : a.kind);
        var timeLabel = !entry.reachable ? "-" : entry.noWait ? "Без ож." : C.formatMinutes(entry.waitMinutes);
        return (
          '<div class="zm-cat-row' +
          (checked ? " is-checked" : "") +
          '">' +
          '<button type="button" class="zm-cat-main" data-zm-jump="' +
          a.q +
          "," +
          a.r +
          '">' +
          activityIconSvg(a.kind, 15) +
          '<span class="zm-cat-txt"><b>' +
          esc(title) +
          "</b><small>" +
          esc((a.nearestLandmark || "Сектор") + " (" + a.q + ", " + a.r + ")") +
          "</small></span>" +
          '<span class="zm-cat-time' +
          (entry.noWait ? " is-instant" : "") +
          '">' +
          esc(timeLabel) +
          "</span></button>" +
          '<button type="button" class="zm-cat-chk' +
          (checked ? " active" : "") +
          '" data-zm-toggle-check="' +
          a.q +
          "," +
          a.r +
          '" title="' +
          (checked ? "Снять отметку" : "Отметить проверенным") +
          '" aria-label="Проверено">' +
          (checked ? "✓" : "○") +
          "</button></div>"
        );
      })
      .join("");

    var extraPoiButtons = (DATA.extraPois || [])
      .map(function (poi) {
        var active = sel && sel.q === poi.q && sel.r === poi.r;
        return (
          '<button type="button" class="zm-poi-pill' +
          (active ? " is-active" : "") +
          '" data-zm-jump="' +
          poi.q +
          "," +
          poi.r +
          '"><span>' +
          esc(poi.name) +
          "</span><small>(" +
          poi.q +
          "," +
          poi.r +
          ")</small></button>"
        );
      })
      .join("");

    var pinsHtml = "";
    if (pinsMap.size > 0) {
      var pRows = Array.from(pinsMap.values())
        .map(function (p) {
          return (
            '<div class="zm-cat-row">' +
            '<button type="button" class="zm-cat-main" data-zm-jump="' +
            p.q +
            "," +
            p.r +
            '">' +
            '<span class="zm-pin-ico" aria-hidden="true">◆</span>' +
            '<span class="zm-cat-txt"><b>' +
            esc(p.label) +
            "</b><small>(" +
            p.q +
            ", " +
            p.r +
            ")</small></span></button>" +
            '<button type="button" class="zm-cat-chk" data-zm-toggle-pin="' +
            p.q +
            "," +
            p.r +
            '" title="Удалить метку" aria-label="Удалить метку">&times;</button></div>'
          );
        })
        .join("");
      pinsHtml =
        '<div class="zm-subsec"><div class="zm-subsec-head"><h4>Мои метки</h4><span>' +
        pinsMap.size +
        '</span></div><div class="zm-cat-list">' +
        pRows +
        "</div></div>";
    }

    panePlacesEl.innerHTML =
      '<div class="zm-subsec">' +
      '<div class="zm-subsec-head"><h4>Ориентиры</h4><span>12 локаций</span></div>' +
      '<div class="zm-lm-grid">' +
      lmButtons +
      "</div></div>" +
      (extraPoiButtons
        ? '<div class="zm-subsec"><div class="zm-subsec-head"><h4>Приметные объекты</h4><span>из карты v7</span></div><div class="zm-poi-list">' +
          extraPoiButtons +
          "</div></div>"
        : "") +
      pinsHtml +
      '<div class="zm-subsec">' +
      '<div class="zm-subsec-head"><h4>Каталог точек</h4><span>от выбранного гекса</span></div>' +
      '<div class="zm-chip-row">' +
      chips +
      "</div>" +
      '<div class="zm-cat-list">' +
      (actRows || '<p class="zm-muted-note">Нет точек в этой категории.</p>') +
      "</div></div>";
  }

  /* Профиль высот маршрута (интерактивный SVG) */
  function buildElevationSvg(path) {
    if (!path || path.length < 2) return "";
    var w = 300;
    var h = 76;
    var padL = 26;
    var padR = 8;
    var padT = 10;
    var padB = 18;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var minH = Infinity;
    var maxH = -Infinity;
    for (var i = 0; i < path.length; i++) {
      if (path[i].heightLevel < minH) minH = path[i].heightLevel;
      if (path[i].heightLevel > maxH) maxH = path[i].heightLevel;
    }
    if (minH === maxH) {
      minH -= 1;
      maxH += 1;
    }
    var span = Math.max(1, maxH - minH);
    var coords = path.map(function (st, idx) {
      var x = padL + (idx / (path.length - 1)) * plotW;
      var y = padT + plotH - ((st.heightLevel - minH) / span) * plotH;
      return { x: x, y: y, st: st, idx: idx };
    });

    var linePts = coords
      .map(function (c) {
        return c.x.toFixed(1) + "," + c.y.toFixed(1);
      })
      .join(" ");
    var areaPts =
      padL.toFixed(1) +
      "," +
      (padT + plotH).toFixed(1) +
      " " +
      linePts +
      " " +
      (padL + plotW).toFixed(1) +
      "," +
      (padT + plotH).toFixed(1);

    var zeroLine = "";
    if (minH < 0 && maxH > 0) {
      var zy = padT + plotH - ((0 - minH) / span) * plotH;
      zeroLine =
        '<line x1="' +
        padL +
        '" y1="' +
        zy.toFixed(1) +
        '" x2="' +
        (w - padR) +
        '" y2="' +
        zy.toFixed(1) +
        '" stroke="rgba(143,230,156,0.28)" stroke-dasharray="3 3" stroke-width="1"/>';
    }

    var hitRects = coords
      .map(function (c, idx) {
        var rw = plotW / Math.max(1, path.length - 1);
        var rx = Math.max(padL, c.x - rw / 2);
        return (
          '<rect class="zm-elev-hit" data-zm-route-step="' +
          idx +
          '" x="' +
          rx.toFixed(1) +
          '" y="' +
          padT +
          '" width="' +
          Math.max(4, rw).toFixed(1) +
          '" height="' +
          plotH +
          '" fill="transparent"/>'
        );
      })
      .join("");

    return (
      '<div class="zm-elev-box">' +
      '<div class="zm-elev-head"><span>Профиль высот</span><span id="zmElevReadout">наведите на график</span></div>' +
      '<svg class="zm-elev-svg" viewBox="0 0 ' +
      w +
      " " +
      h +
      '" preserveAspectRatio="none" role="img" aria-label="Профиль высот маршрута">' +
      '<defs><linearGradient id="zmElevGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#f5b84c" stop-opacity="0.38"/>' +
      '<stop offset="100%" stop-color="#f5b84c" stop-opacity="0.02"/>' +
      "</linearGradient></defs>" +
      zeroLine +
      '<polygon points="' +
      areaPts +
      '" fill="url(#zmElevGrad)"/>' +
      '<polyline points="' +
      linePts +
      '" fill="none" stroke="#f5b84c" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<text x="2" y="' +
      (padT + 8) +
      '" fill="#8ba394" font-size="9" font-family="ZoneMono, monospace">' +
      formatHeight(maxH) +
      "</text>" +
      '<text x="2" y="' +
      (padT + plotH) +
      '" fill="#8ba394" font-size="9" font-family="ZoneMono, monospace">' +
      formatHeight(minH) +
      "</text>" +
      '<text x="' +
      padL +
      '" y="' +
      (h - 3) +
      '" fill="#789182" font-size="9" font-family="ZoneMono, monospace">0</text>' +
      '<text x="' +
      (w - padR) +
      '" y="' +
      (h - 3) +
      '" text-anchor="end" fill="#789182" font-size="9" font-family="ZoneMono, monospace">' +
      (path.length - 1) +
      " ш.</text>" +
      hitRects +
      "</svg></div>"
    );
  }

  /* Вкладка 3: Многоточечный планировщик маршрута */
  function renderRoutePane() {
    if (!paneRouteEl) return;
    var selTile = state.selected ? DATA.tilesByKey.get(C.hexKey(state.selected.q, state.selected.r)) : null;
    var r = state.route;
    var anyPt = hasAnyWaypoint();

    var topActions =
      '<div class="zm-route-toolbar">' +
      '<button type="button" class="zm-mini-btn" id="zmAddWaypoint"' +
      (state.waypoints.length >= C.WAYPOINT_LETTERS.length ? " disabled" : "") +
      ">+ Точка</button>" +
      '<button type="button" class="zm-mini-btn" id="zmSwapRoute"' +
      (anyPt ? "" : " disabled") +
      ' title="Развернуть порядок точек">Развернуть</button>' +
      '<button type="button" class="zm-mini-btn" id="zmShareRoute"' +
      (r && r.allReachable ? "" : " disabled") +
      ' title="Скопировать ссылку на маршрут">Ссылка</button>' +
      '<button type="button" class="zm-mini-btn is-danger" id="zmClearRoute"' +
      (anyPt ? "" : " disabled") +
      ">Сбросить</button>" +
      "</div>" +
      '<button type="button" class="zm-adj-toggle' +
      (state.stopAdjacent ? " active" : "") +
      '" id="zmToggleStopAdj" aria-pressed="' +
      String(state.stopAdjacent) +
      '" title="В клиенте игры подход к активности останавливается на ближайшем соседнем гексе, экономя от 1 до 14 ходов">' +
      '<span class="zm-adj-dot" aria-hidden="true"></span>' +
      "<span>Подход к активности: <b>" +
      (state.stopAdjacent ? "на соседний гекс" : "на саму клетку") +
      "</b></span></button>";

    var validIdx = 0;
    var slotParts = [];
    for (var i = 0; i < state.waypoints.length; i++) {
      var pt = state.waypoints[i];
      var letter = C.waypointLetter(i);
      var isFirst = i === 0;
      var isLast = i === state.waypoints.length - 1;
      var badgeCls = isFirst ? "is-a" : isLast ? "is-b" : "is-mid";
      var picking = state.pickTarget === i;
      var sameAsSel = Boolean(pt && selTile && pt.q === selTile.q && pt.r === selTile.r);
      var selIsAct = Boolean(selTile && DATA.activitiesByKey.has(C.hexKey(selTile.q, selTile.r)));
      var canUseSel = Boolean(
        selTile && !sameAsSel && (isTileWalkable(selTile) || (state.stopAdjacent && selIsAct && i > 0))
      );

      var mainHtml;
      if (pt) {
        mainHtml =
          '<button type="button" class="zm-slot-focus" data-zm-focus-slot="' +
          i +
          '" title="Показать точку на карте">' +
          '<span class="zm-slot-title">' +
          esc(describeHexShort(pt.q, pt.r)) +
          "</span>" +
          '<span class="zm-coord">(' +
          pt.q +
          ", " +
          pt.r +
          ")</span></button>" +
          (state.waypoints.length > 2
            ? '<button type="button" class="zm-wp-mv" data-zm-move-slot="' +
              i +
              ':-1"' +
              (i === 0 ? " disabled" : "") +
              ' title="Поднять выше" aria-label="Выше">↑</button>' +
              '<button type="button" class="zm-wp-mv" data-zm-move-slot="' +
              i +
              ':1"' +
              (i === state.waypoints.length - 1 ? " disabled" : "") +
              ' title="Опустить ниже" aria-label="Ниже">↓</button>'
            : "") +
          '<button type="button" class="zm-wp-del" data-zm-clear-slot="' +
          i +
          '" aria-label="Убрать точку ' +
          letter +
          '" title="Убрать точку">&times;</button>';
      } else {
        mainHtml =
          '<button type="button" class="zm-slot-empty" data-zm-pick="' +
          i +
          '">' +
          (picking
            ? "Кликните гекс на карте..."
            : isFirst
              ? "Старт не выбран"
              : isLast
                ? "Финиш не выбран"
                : "Промежуточная точка") +
          "</button>" +
          (state.waypoints.length > 2
            ? '<button type="button" class="zm-wp-del" data-zm-clear-slot="' +
              i +
              '" aria-label="Удалить слот" title="Удалить слот">&times;</button>'
            : "");
      }

      var selBtnLabel = selTile ? "Гекс (" + selTile.q + "," + selTile.r + ")" : "Выбранный гекс";
      slotParts.push(
        '<div class="zm-slot ' +
          badgeCls +
          (pt ? " is-filled" : " is-blank") +
          (picking ? " is-picking" : "") +
          '">' +
          '<div class="zm-slot-top">' +
          '<span class="zm-wp-badge ' +
          badgeCls +
          '">' +
          esc(letter) +
          "</span>" +
          mainHtml +
          "</div>" +
          '<div class="zm-slot-actions">' +
          '<button type="button" class="zm-slot-btn' +
          (picking ? " is-active" : "") +
          '" data-zm-pick="' +
          i +
          '" aria-pressed="' +
          String(picking) +
          '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>' +
          "<span>" +
          (picking ? "Отмена" : "На карте") +
          "</span></button>" +
          '<button type="button" class="zm-slot-btn" data-zm-use-sel="' +
          i +
          '"' +
          (canUseSel ? "" : " disabled") +
          ">" +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.4-6-10.5a6 6 0 1 1 12 0C18 15.6 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2"/></svg>' +
          "<span>" +
          esc(selBtnLabel) +
          "</span></button>" +
          "</div></div>"
      );

      if (pt) {
        if (r && r.legs && r.legs[validIdx] && i < state.waypoints.length - 1) {
          var leg = r.legs[validIdx];
          var legTxt = "";
          if (leg.reachable) {
            legTxt =
              "↓ " +
              esc(C.pluralHexes(leg.steps)) +
              " · " +
              esc(leg.steps === 0 ? "уже рядом" : C.formatMinutes(leg.minutes));
            if (leg.elevationGain || leg.elevationDrop) {
              legTxt += " · ↗+" + leg.elevationGain + " ↘-" + leg.elevationDrop;
            }
            if (leg.stoppedAdjacent && leg.stopCell) {
              legTxt += " · стоп (" + leg.stopCell.q + "," + leg.stopCell.r + ")";
            }
            if (leg.cliffSavedSteps > 0) {
              legTxt += ' <b class="zm-leg-cut">срез -' + leg.cliffSavedSteps + " г.</b>";
            }
          } else {
            legTxt = "✕ Участок непроходим";
          }
          slotParts.push('<div class="zm-leg-pill' + (leg.reachable ? "" : " is-err") + '">' + legTxt + "</div>");
        }
        validIdx++;
      }
    }

    var summaryHtml = "";
    if (r) {
      if (r.allReachable) {
        var tr = r.travel || C.estimateTravel(r.totalSteps, state.stepReserve);
        var metaBits = ["по прямой " + r.straightDistance];
        if (r.detourSteps > 0) metaBits.push("обход +" + r.detourSteps);
        if (r.elevationGain || r.elevationDrop) metaBits.push("↗+" + r.elevationGain + " / ↘-" + r.elevationDrop);
        if (state.stepReserve > 0 && tr.instantSteps > 0)
          metaBits.push("без запаса " + C.formatMinutes(r.totalMinutes));

        var mainTimeTxt = state.stepReserve > 0 ? C.formatWaitMinutes(tr.waitMinutes) : C.formatMinutes(r.totalMinutes);
        var travelChips = [];
        if (state.stepReserve > 0) {
          travelChips.push('<span class="zm-tchip is-ok">Без ож.: ' + tr.instantSteps + " г.</span>");
          if (tr.waitSteps > 0) travelChips.push('<span class="zm-tchip">Ждать: ' + tr.waitSteps + " г.</span>");
          travelChips.push('<span class="zm-tchip">Остаток: ' + tr.reserveLeft + "/15</span>");
        }
        travelChips.push(
          '<span class="zm-tchip is-eta">Прибытие: ' + esc(C.formatArrivalTime(tr.waitMinutes)) + "</span>"
        );

        var lastLeg = r.legs && r.legs.length ? r.legs[r.legs.length - 1] : null;
        var stopNote =
          lastLeg && lastLeg.stoppedAdjacent && lastLeg.stopCell
            ? '<div class="zm-route-stop">Клетка остановки: <span class="zm-coord">(' +
              lastLeg.stopCell.q +
              ", " +
              lastLeg.stopCell.r +
              ")</span>" +
              (lastLeg.cliffSavedSteps > 0
                ? ' · <b class="zm-leg-cut">срез у обрыва -' + lastLeg.cliffSavedSteps + " гекс.</b>"
                : " · соседний гекс активности") +
              "</div>"
            : "";

        summaryHtml =
          '<div class="zm-route-summary" data-testid="route-summary">' +
          '<div class="zm-route-main">' +
          '<span class="zm-route-time' +
          (state.stepReserve > 0 && tr.noWait ? " is-instant" : "") +
          '">' +
          esc(mainTimeTxt) +
          "</span>" +
          '<span class="zm-route-steps">' +
          esc(C.pluralHexes(r.totalSteps)) +
          "</span>" +
          "</div>" +
          '<div class="zm-travel-chips">' +
          travelChips.join("") +
          "</div>" +
          stopNote +
          '<div class="zm-route-sub">' +
          esc(metaBits.join(" · ")) +
          "</div>" +
          buildElevationSvg(r.combinedPath) +
          '<button type="button" class="zm-fit-route-btn" id="zmFitRoute">Показать маршрут целиком</button>' +
          "</div>";
      } else {
        summaryHtml = '<div class="zm-route-err">' + esc(C.routeFailureText(r.firstFailureReason)) + "</div>";
      }
    } else if (!anyPt) {
      var presets = ROUTE_PRESETS.map(function (pr, idx) {
        return (
          '<button type="button" class="zm-preset-btn" data-zm-preset="' +
          idx +
          '"><b>' +
          esc(pr.name) +
          "</b><span>" +
          esc(pr.desc) +
          "</span></button>"
        );
      }).join("");
      summaryHtml =
        '<div class="zm-subsec">' +
        '<div class="zm-subsec-head"><h4>Быстрые маршруты</h4><span>1 клик</span></div>' +
        '<div class="zm-preset-list">' +
        presets +
        "</div></div>";
    }

    paneRouteEl.innerHTML = topActions + '<div class="zm-route-track">' + slotParts.join("") + "</div>" + summaryHtml;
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
      state.searchIdx = -1;
      syncAttrs();
      return;
    }

    var directCoord = C.parseCoordInput(q);
    var items = [];

    if (directCoord) {
      var tile = DATA.tilesByKey.get(C.hexKey(directCoord.q, directCoord.r));
      if (tile) {
        items.push({
          q: tile.q,
          r: tile.r,
          html:
            '<span class="zm-drop-main"><i class="zm-drop-dot" style="--fk:#8fe69c"></i><span class="zm-drop-label">Перейти к гексу · Выс. ' +
            formatHeight(tile.heightLevel) +
            '</span></span><span class="zm-coord">(' +
            tile.q +
            ", " +
            tile.r +
            ")</span>"
        });
      }
    }

    DATA.landmarks.forEach(function (lm) {
      var match =
        !q ||
        lm.name.toLowerCase().indexOf(q) >= 0 ||
        (directCoord && lm.q === directCoord.q && lm.r === directCoord.r) ||
        (lm.q + ", " + lm.r).indexOf(q) >= 0;
      if (!match) return;
      items.push({
        q: lm.q,
        r: lm.r,
        html:
          '<span class="zm-drop-main"><i class="zm-drop-dot" style="--fk:#f5b84c"></i><span class="zm-drop-label">' +
          esc(lm.name) +
          '</span></span><span class="zm-coord">(' +
          lm.q +
          ", " +
          lm.r +
          ")</span>"
      });
    });

    if (q.length > 0 && DATA.extraPois) {
      DATA.extraPois.forEach(function (poi) {
        var match =
          poi.name.toLowerCase().indexOf(q) >= 0 ||
          (poi.tag && poi.tag.toLowerCase().indexOf(q) >= 0) ||
          (directCoord && poi.q === directCoord.q && poi.r === directCoord.r) ||
          (poi.q + ", " + poi.r).indexOf(q) >= 0;
        if (!match) return;
        items.push({
          q: poi.q,
          r: poi.r,
          html:
            '<span class="zm-drop-main"><i class="zm-drop-dot" style="--fk:#5bc2e7"></i><span class="zm-drop-label">' +
            esc(poi.name) +
            '</span></span><span class="zm-coord">(' +
            poi.q +
            ", " +
            poi.r +
            ")</span>"
        });
      });
    }

    if (state.showActivities && q.length > 0) {
      var matchedActs = C.filterActivities(DATA.activities, {
        showActivities: state.showActivities,
        kinds: state.kinds,
        query: state.query
      });
      matchedActs.slice(0, 12).forEach(function (a) {
        var meta = C.ACTIVITY_META[a.kind];
        var ot = C.objectTypeLabel(a.objectType);
        var label = ot || (meta ? meta.label : a.kind);
        if (a.nearestLandmark) label += " (" + a.nearestLandmark + ")";
        items.push({
          q: a.q,
          r: a.r,
          html:
            '<span class="zm-drop-main">' +
            activityIconSvg(a.kind, 16) +
            '<span class="zm-drop-label">' +
            esc(label) +
            '</span></span><span class="zm-coord">(' +
            a.q +
            ", " +
            a.r +
            ")</span>"
        });
      });
    }

    if (state.searchIdx >= items.length) state.searchIdx = items.length - 1;
    searchDropEl.innerHTML = items.length
      ? items
          .map(function (it, idx) {
            return (
              '<button type="button" class="zm-drop-row' +
              (idx === state.searchIdx ? " is-active" : "") +
              '" role="option" data-zm-jump="' +
              it.q +
              "," +
              it.r +
              '">' +
              it.html +
              "</button>"
            );
          })
          .join("")
      : '<p class="zm-muted-note">Ничего не найдено.</p>';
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
    if (btnLandmarks) {
      btnLandmarks.classList.toggle("active", state.showLandmarks);
      btnLandmarks.setAttribute("aria-pressed", String(state.showLandmarks));
    }
    if (btnRelief) {
      btnRelief.classList.toggle("active", state.showRelief);
      btnRelief.setAttribute("aria-pressed", String(state.showRelief));
    }
    if (btnRoads) {
      btnRoads.classList.toggle("active", state.showRoads);
      btnRoads.setAttribute("aria-pressed", String(state.showRoads));
    }
    if (stepsValEl) {
      stepsValEl.textContent = state.stepReserve + " / " + C.MAX_STEP_RESERVE;
    }
    if (btnStepsDec) btnStepsDec.disabled = state.stepReserve <= 0;
    if (btnStepsInc) btnStepsInc.disabled = state.stepReserve >= C.MAX_STEP_RESERVE;
    if (btnReachZone) {
      var zoneOn = state.showReachZone && state.stepReserve > 0;
      btnReachZone.classList.toggle("active", zoneOn);
      btnReachZone.classList.toggle("is-idle", state.stepReserve === 0);
      btnReachZone.setAttribute("aria-pressed", String(state.showReachZone));
    }
    shell.querySelectorAll("[data-zm-steps]").forEach(function (b) {
      var v = Number(b.dataset.zmSteps);
      b.classList.toggle("active", v === state.stepReserve);
    });
    if (reliefLegendEl) {
      reliefLegendEl.hidden = !state.showRelief;
    }
    if (minimapWrapEl) {
      minimapWrapEl.classList.toggle("is-collapsed", !state.showMinimap);
    }
    if (minimapToggleEl) {
      minimapToggleEl.textContent = state.showMinimap ? "−" : "+";
      minimapToggleEl.setAttribute("aria-label", state.showMinimap ? "Свернуть мини-карту" : "Показать мини-карту");
    }

    var wps = validWaypoints();
    if (routeBadgeEl) {
      if (state.route && state.route.allReachable) {
        routeBadgeEl.hidden = false;
        var bTr = state.route.travel;
        routeBadgeEl.textContent =
          state.stepReserve > 0 && bTr
            ? bTr.noWait
              ? "0 м"
              : formatCompactMinutes(bTr.waitMinutes)
            : formatCompactMinutes(state.route.totalMinutes);
      } else if (wps.length > 0) {
        routeBadgeEl.hidden = false;
        routeBadgeEl.textContent = wps.length + " т.";
      } else {
        routeBadgeEl.hidden = true;
        routeBadgeEl.textContent = "";
      }
    }

    var hasAny = anyKindActive();
    if (btnToggleAllActs) {
      btnToggleAllActs.textContent = hasAny ? "Скрыть все" : "Показать все";
    }
    shell.querySelectorAll("[data-zm-kind]").forEach(function (b) {
      var k = b.dataset.zmKind;
      var on = state.showActivities && state.kinds[k] !== false;
      b.classList.toggle("active", on);
      b.classList.toggle("is-muted", !state.showActivities);
      b.setAttribute("aria-pressed", String(on));
    });

    if (checkedBarEl) checkedBarEl.hidden = checkedSet.size === 0;
    if (checkedCntEl) checkedCntEl.textContent = String(checkedSet.size);
    if (btnHideChecked) {
      btnHideChecked.classList.toggle("active", state.hideChecked);
      btnHideChecked.setAttribute("aria-pressed", String(state.hideChecked));
    }

    if (searchClearEl) searchClearEl.hidden = !state.query;
    renderPickHud();
    renderFoot();
    syncAttrs();
  }

  function renderAllPanels() {
    renderHexPane();
    renderPlacesPane();
    renderRoutePane();
    renderSearchDrop();
    updateControlsUi();
  }

  /* Кэш Path2D для векторных значков активностей */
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

  function reliefFillForHeight(h) {
    if (h <= -4) return "rgba(44, 140, 176, 0.36)";
    if (h < 0) return "rgba(64, 162, 154, 0.23)";
    if (h <= 1) return "";
    if (h <= 4) return "rgba(196, 188, 86, 0.17)";
    if (h <= 8) return "rgba(232, 146, 52, 0.25)";
    return "rgba(232, 86, 62, 0.33)";
  }

  function drawRoundedRect(ctx2, x, y, w, h, r) {
    ctx2.beginPath();
    if (typeof ctx2.roundRect === "function") ctx2.roundRect(x, y, w, h, r);
    else ctx2.rect(x, y, w, h);
  }

  function drawMinimap(viewW, viewH) {
    if (!mctx || !minimapCanvas || !state.showMinimap) return;
    var base = ensureMinimapBase();
    var mw = minimapCanvas.width;
    var mh = minimapCanvas.height;
    mctx.clearRect(0, 0, mw, mh);
    if (base) mctx.drawImage(base, 0, 0);

    var sx = mw / C.MAP_WIDTH;
    var sy = mh / C.MAP_HEIGHT;

    /* Зона досягаемости на мини-карте */
    var rzMini = getReachZoneData();
    if (rzMini && rzMini.tiles.length) {
      mctx.fillStyle = "rgba(94, 212, 125, 0.24)";
      for (var rzi = 0; rzi < rzMini.tiles.length; rzi++) {
        var rzt = rzMini.tiles[rzi];
        mctx.fillRect(rzt.x * sx - 1.8, rzt.y * sy - 1.8, 3.6, 3.6);
      }
    }

    /* Видимые активности точками */
    var visActs = getVisibleActivities();
    for (var i = 0; i < visActs.length; i++) {
      var a = visActs[i];
      var m = C.ACTIVITY_META[a.kind];
      mctx.fillStyle = m ? m.color : "#8fe69c";
      mctx.beginPath();
      mctx.arc(a.x * sx, a.y * sy, 2.3, 0, Math.PI * 2);
      mctx.fill();
    }

    /* Линия маршрута */
    if (state.route && state.route.combinedPath && state.route.combinedPath.length > 1) {
      mctx.beginPath();
      for (var k = 0; k < state.route.combinedPath.length; k++) {
        var rp = C.hexToPixel(state.route.combinedPath[k].q, state.route.combinedPath[k].r, DATA.tilesByKey);
        if (k === 0) mctx.moveTo(rp.x * sx, rp.y * sy);
        else mctx.lineTo(rp.x * sx, rp.y * sy);
      }
      mctx.strokeStyle = "#f5b84c";
      mctx.lineWidth = 2.6;
      mctx.stroke();
    }

    /* Выбранный гекс */
    if (state.selected) {
      var sp = C.hexToPixel(state.selected.q, state.selected.r, DATA.tilesByKey);
      mctx.fillStyle = "#8fe69c";
      mctx.beginPath();
      mctx.arc(sp.x * sx, sp.y * sy, 3.6, 0, Math.PI * 2);
      mctx.fill();
    }

    /* Рамка текущего окна камеры */
    var sc = state.cam.scale;
    var vx = (-state.cam.x / sc) * sx;
    var vy = (-state.cam.y / sc) * sy;
    var vw = (viewW / sc) * sx;
    var vh = (viewH / sc) * sy;
    mctx.fillStyle = "rgba(143, 230, 156, 0.11)";
    mctx.fillRect(vx, vy, vw, vh);
    mctx.strokeStyle = "#8fe69c";
    mctx.lineWidth = 2;
    mctx.strokeRect(vx, vy, vw, vh);
  }

  function drawFrame(now) {
    rafId = 0;
    if (!isMapVisible()) return;
    var keepAnimating = false;
    var ts = typeof now === "number" ? now : typeof performance !== "undefined" ? performance.now() : Date.now();
    var interactiveMove = Boolean(
      state.camAnim || state.inertia || (drag && drag.active) || (pointers && pointers.size > 0)
    );

    /* Плавный перелёт камеры */
    if (state.camAnim) {
      var anim = state.camAnim;
      var p = Math.min(1, (ts - anim.start) / anim.duration);
      var ease = 1 - Math.pow(1 - p, 3);
      state.cam.x = anim.fromX + (anim.toX - anim.fromX) * ease;
      state.cam.y = anim.fromY + (anim.toY - anim.fromY) * ease;
      state.cam.scale = anim.fromScale + (anim.toScale - anim.fromScale) * ease;
      updateZoomUi();
      if (p < 1) keepAnimating = true;
      else state.camAnim = null;
      needsDraw = true;
    }

    /* Инерция после перетаскивания */
    if (state.inertia) {
      state.cam.x += state.inertia.vx;
      state.cam.y += state.inertia.vy;
      state.inertia.vx *= 0.88;
      state.inertia.vy *= 0.88;
      if (Math.hypot(state.inertia.vx, state.inertia.vy) > 0.35) {
        keepAnimating = true;
      } else {
        state.inertia = null;
      }
      needsDraw = true;
    }

    var hasActiveRoute = Boolean(state.route && state.route.combinedPath && state.route.combinedPath.length > 1);
    if (hasActiveRoute && !reducedMotion) {
      keepAnimating = true;
      /* В покое на мобильном снижаем частоту пульсации маршрута до ~20 FPS, не трогая 60 FPS при перетаскивании */
      if (!needsDraw && !interactiveMove && isCompact() && ts - lastRoutePulse < 50) {
        if (typeof window.requestAnimationFrame === "function") {
          rafId = window.requestAnimationFrame(drawFrame);
        }
        return;
      }
      lastRoutePulse = ts;
      needsDraw = true;
    }

    if (!needsDraw) return;
    needsDraw = false;

    var rect = canvasBox.getBoundingClientRect();
    var w = Math.max(1, Math.floor(rect.width));
    var h = Math.max(1, Math.floor(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, isCompact() ? 1.5 : 2);

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#090e0b";
    ctx.fillRect(0, 0, w, h);

    /* Картографическая радарная сетка фона */
    var sc = state.cam.scale;
    var bgStep = 280 * sc;
    while (bgStep < 44) bgStep *= 2;
    while (bgStep > 140) bgStep /= 2;
    var ox = ((state.cam.x % bgStep) + bgStep) % bgStep;
    var oy = ((state.cam.y % bgStep) + bgStep) % bgStep;
    ctx.strokeStyle = "rgba(138, 206, 149, 0.055)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = ox; gx < w; gx += bgStep) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    for (var gy = oy; gy < h; gy += bgStep) {
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    ctx.save();
    ctx.translate(state.cam.x, state.cam.y);
    ctx.scale(sc, sc);

    var viewLeft = -state.cam.x / sc - 96;
    var viewTop = -state.cam.y / sc - 96;
    var viewRight = viewLeft + w / sc + 192;
    var viewBottom = viewTop + h / sc + 192;

    /* 1. «Полевая карта» из клиента игры: обзорная подложка, детальные тайлы земли и декорации с тенями */
    if (state.imgReady && mapImg) {
      ctx.save();
      ctx.translate(C.CAL.offsetX, C.CAL.offsetY);
      ctx.scale(C.CAL.scale, C.CAL.scale);
      ctx.drawImage(mapImg, OVERVIEW_RECT.left, OVERVIEW_RECT.top, OVERVIEW_RECT.width, OVERVIEW_RECT.height);
      drawSceneTiles(ctx, viewLeft, viewTop, viewRight, viewBottom, sc, dpr);
      ctx.restore();
      var fog = ensureFogMask();
      if (fog) {
        ctx.drawImage(fog, 0, 0, C.MAP_WIDTH, C.MAP_HEIGHT);
      }
      if (SCENE) {
        ctx.save();
        ctx.translate(C.CAL.offsetX, C.CAL.offsetY);
        ctx.scale(C.CAL.scale, C.CAL.scale);
        drawSceneProps(ctx, viewLeft, viewTop, viewRight, viewBottom, sc);
        ctx.restore();
      }
    }

    /* 1.5. Слой дорог и железной дороги из Oi (главные коридоры h=0 без обрывов) */
    if (state.showRoads && DATA.network) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (var rdi = 0; rdi < DATA.network.roads.length; rdi++) {
        var road = DATA.network.roads[rdi];
        var pts = road.points;
        if (pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (var rpi = 1; rpi < pts.length; rpi++) ctx.lineTo(pts[rpi].x, pts[rpi].y);

        if (road.kind === "asphalt") {
          ctx.setLineDash([]);
          ctx.lineWidth = Math.max(10, 5.2 / sc);
          ctx.strokeStyle = "rgba(8, 12, 10, 0.84)";
          ctx.stroke();
          ctx.lineWidth = Math.max(5.8, 3.0 / sc);
          ctx.strokeStyle = "rgba(168, 190, 204, 0.84)";
          ctx.stroke();
          ctx.lineWidth = Math.max(1.5, 0.9 / sc);
          var cDash = Math.max(12, 6 / sc);
          ctx.setLineDash([cDash, cDash * 0.8]);
          ctx.strokeStyle = "rgba(250, 238, 200, 0.72)";
          ctx.stroke();
        } else {
          ctx.setLineDash([]);
          ctx.lineWidth = Math.max(7, 3.8 / sc);
          ctx.strokeStyle = "rgba(8, 12, 10, 0.76)";
          ctx.stroke();
          ctx.lineWidth = Math.max(3.6, 2.0 / sc);
          var dDash = Math.max(10, 5 / sc);
          ctx.setLineDash([dDash, dDash * 0.65]);
          ctx.strokeStyle = "rgba(232, 188, 112, 0.88)";
          ctx.stroke();
        }
      }

      for (var rli = 0; rli < DATA.network.railways.length; rli++) {
        var rail = DATA.network.railways[rli];
        var lpts = rail.points;
        if (lpts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(lpts[0].x, lpts[0].y);
        for (var lpi = 1; lpi < lpts.length; lpi++) ctx.lineTo(lpts[lpi].x, lpts[lpi].y);
        ctx.setLineDash([]);
        ctx.lineWidth = Math.max(11, 5.6 / sc);
        ctx.strokeStyle = "rgba(10, 12, 14, 0.88)";
        ctx.stroke();
        ctx.lineWidth = Math.max(8, 4.2 / sc);
        var sDash = Math.max(3.5, 1.8 / sc);
        ctx.setLineDash([sDash, sDash * 2.4]);
        ctx.strokeStyle = "rgba(196, 162, 122, 0.88)";
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = Math.max(2.6, 1.4 / sc);
        ctx.strokeStyle = "#e4eff6";
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 2. Топографический слой высот, преград (46), изолированных гексов (63) и 801 обрыва */
    if (state.showRelief) {
      var drawHNums = sc >= 0.44;
      if (drawHNums) {
        ctx.font = '700 11px "ZoneMono", ui-monospace, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
      }
      for (var rt = 0; rt < DATA.tiles.length; rt++) {
        var rtile = DATA.tiles[rt];
        if (rtile.x < viewLeft || rtile.x > viewRight || rtile.y < viewTop || rtile.y > viewBottom) continue;
        var rfill = rtile.blocked
          ? "rgba(226, 72, 68, 0.36)"
          : rtile.isolated
            ? "rgba(164, 118, 214, 0.34)"
            : reliefFillForHeight(rtile.heightLevel);
        if (rfill) {
          strokeHex(ctx, rtile.x, rtile.y, 0.5);
          ctx.fillStyle = rfill;
          ctx.fill();
          if (rtile.blocked) {
            ctx.lineWidth = Math.max(1.2, 1.8 / Math.sqrt(sc));
            ctx.strokeStyle = "rgba(255, 112, 108, 0.72)";
            ctx.stroke();
          } else if (rtile.isolated) {
            ctx.lineWidth = Math.max(1.2, 1.6 / Math.sqrt(sc));
            ctx.strokeStyle = "rgba(196, 154, 245, 0.72)";
            ctx.stroke();
          }
        }
        if (drawHNums && !rtile.blocked && rtile.heightLevel !== 0) {
          var htxt = formatHeight(rtile.heightLevel);
          ctx.fillStyle = "rgba(8, 12, 10, 0.78)";
          ctx.fillText(htxt, rtile.x + 1, rtile.y - 12);
          ctx.fillStyle = rtile.isolated ? "#e2c8ff" : rtile.heightLevel > 0 ? "#ffe2b0" : "#9fe3f0";
          ctx.fillText(htxt, rtile.x, rtile.y - 13);
        }
      }

      /* Линии обрывов */
      ctx.save();
      ctx.lineCap = "round";
      ctx.beginPath();
      for (var ce = 0; ce < DATA.cliffEdges.length; ce++) {
        var e1 = DATA.cliffEdges[ce];
        if (e1.x1 < viewLeft && e1.x2 < viewLeft) continue;
        if (e1.x1 > viewRight && e1.x2 > viewRight) continue;
        if (e1.y1 < viewTop && e1.y2 < viewTop) continue;
        if (e1.y1 > viewBottom && e1.y2 > viewBottom) continue;
        ctx.moveTo(e1.x1, e1.y1);
        ctx.lineTo(e1.x2, e1.y2);
      }
      ctx.lineWidth = Math.max(3.6, 4.4 / Math.sqrt(sc));
      ctx.strokeStyle = "rgba(8, 10, 9, 0.85)";
      ctx.stroke();
      ctx.lineWidth = Math.max(1.8, 2.3 / Math.sqrt(sc));
      ctx.strokeStyle = "#ff8547";
      ctx.stroke();
      ctx.restore();
    }

    /* 2.5. Зона «Без ожидания» - все гексы, достижимые за текущий запас ходов (1..15) */
    var reachZone = getReachZoneData();
    if (reachZone && reachZone.tiles.length > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(94, 212, 125, 0.22)";
      for (var rz = 0; rz < reachZone.tiles.length; rz++) {
        var zt = reachZone.tiles[rz];
        if (zt.x < viewLeft || zt.x > viewRight || zt.y < viewTop || zt.y > viewBottom) continue;
        strokeHex(ctx, zt.x, zt.y, 0.6);
        ctx.fill();
      }
      ctx.lineCap = "round";
      ctx.beginPath();
      for (var re = 0; re < reachZone.edges.length; re++) {
        var ed = reachZone.edges[re];
        if (ed.x1 < viewLeft && ed.x2 < viewLeft) continue;
        if (ed.x1 > viewRight && ed.x2 > viewRight) continue;
        if (ed.y1 < viewTop && ed.y2 < viewTop) continue;
        if (ed.y1 > viewBottom && ed.y2 > viewBottom) continue;
        ctx.moveTo(ed.x1, ed.y1);
        ctx.lineTo(ed.x2, ed.y2);
      }
      ctx.lineWidth = Math.max(6, 4.4 / sc);
      ctx.strokeStyle = "rgba(4, 10, 6, 0.88)";
      ctx.stroke();
      ctx.lineWidth = Math.max(3.2, 2.2 / sc);
      ctx.strokeStyle = "#6dff98";
      ctx.stroke();
      ctx.restore();
    }

    /* 3. Гексагональная сетка и подписи координат при приближении */
    if (state.showGrid) {
      ctx.lineWidth = Math.max(0.7, 1.0 / Math.sqrt(sc));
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
          if (!state.showRelief) {
            ctx.fillStyle = "rgba(232, 78, 74, 0.16)";
            ctx.fill();
          }
          ctx.strokeStyle = "rgba(245, 108, 104, 0.42)";
        } else if (tile.isolated) {
          ctx.strokeStyle = sc >= 0.44 ? "rgba(192, 146, 240, 0.34)" : "rgba(192, 146, 240, 0.14)";
        } else {
          ctx.strokeStyle = sc >= 0.44 ? "rgba(164, 224, 174, 0.24)" : "rgba(164, 224, 174, 0.1)";
        }
        ctx.stroke();

        if (drawLabels) {
          var txt = tile.q + "," + tile.r;
          ctx.fillStyle = "rgba(6, 11, 8, 0.78)";
          ctx.fillText(txt, tile.x + 1, tile.y + 18);
          ctx.fillStyle = tile.blocked
            ? "rgba(255, 174, 172, 0.86)"
            : tile.isolated
              ? "rgba(218, 186, 255, 0.84)"
              : "rgba(214, 238, 220, 0.72)";
          ctx.fillText(txt, tile.x, tile.y + 17);
        }
      }
    }

    /* 3.5. Подсветка зоны взаимодействия для выбранной активности */
    if (state.selected) {
      var selAct = DATA.activitiesByKey.get(C.hexKey(state.selected.q, state.selected.r));
      if (selAct) {
        var selMeta = C.ACTIVITY_META[selAct.kind] || C.ACTIVITY_META.faction;
        var inbs = C.getInteractionNeighbors(selAct, DATA.tilesByKey);
        ctx.save();
        for (var ii = 0; ii < inbs.length; ii++) {
          var inb = inbs[ii];
          if (!inb.reachable) continue;
          var nt = inb.tile;
          strokeHex(ctx, nt.x, nt.y, 1.8);
          ctx.fillStyle = inb.acrossCliff ? "rgba(245, 184, 76, 0.16)" : "rgba(91, 194, 231, 0.11)";
          ctx.fill();
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = Math.max(1.8, 1.4 / sc);
          ctx.strokeStyle = inb.acrossCliff ? "#f5b84c" : selMeta.color;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* 4. Многоточечный маршрут: зелёный (без ожидания) + янтарный (10 мин/гекс) + коннектор соседней клетки */
    var route = state.route;
    if (hasActiveRoute) {
      var rPts = route.combinedPath.map(function (c) {
        return C.hexToPixel(c.q, c.r, DATA.tilesByKey);
      });
      var instSteps = route.travel ? route.travel.instantSteps : 0;
      var splitIdx = state.stepReserve > 0 ? Math.min(rPts.length - 1, instSteps) : 0;

      for (var rp = 0; rp < rPts.length; rp++) {
        var isInstCell = splitIdx > 0 && rp <= splitIdx;
        strokeHex(ctx, rPts[rp].x, rPts[rp].y, 2);
        ctx.fillStyle = isInstCell ? "rgba(94, 212, 125, 0.2)" : "rgba(245, 184, 76, 0.18)";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isInstCell ? "rgba(94, 212, 125, 0.56)" : "rgba(245, 184, 76, 0.48)";
        ctx.stroke();
      }

      /* Общая тёмная подложка всей линии маршрута */
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(rPts[0].x, rPts[0].y);
      for (var k = 1; k < rPts.length; k++) ctx.lineTo(rPts[k].x, rPts[k].y);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(8, 5.5 / sc);
      ctx.strokeStyle = "rgba(8, 12, 10, 0.88)";
      ctx.stroke();

      var dashLen = Math.max(12, 8 / sc);
      var dashOff = reducedMotion ? 0 : -((ts / 36) % (dashLen * 1.65));
      ctx.lineWidth = Math.max(4, 2.8 / sc);
      ctx.setLineDash([dashLen, dashLen * 0.65]);
      ctx.lineDashOffset = dashOff;

      if (splitIdx > 0) {
        ctx.beginPath();
        ctx.moveTo(rPts[0].x, rPts[0].y);
        for (var ki = 1; ki <= splitIdx; ki++) ctx.lineTo(rPts[ki].x, rPts[ki].y);
        ctx.strokeStyle = "#5ed47d";
        ctx.stroke();
      }
      if (splitIdx < rPts.length - 1) {
        ctx.beginPath();
        ctx.moveTo(rPts[splitIdx].x, rPts[splitIdx].y);
        for (var kw = splitIdx + 1; kw < rPts.length; kw++) ctx.lineTo(rPts[kw].x, rPts[kw].y);
        ctx.strokeStyle = "#f5b84c";
        ctx.stroke();
      }
      ctx.restore();

      /* Точки шагов вдоль маршрута */
      for (var d = 1; d < rPts.length - 1; d++) {
        var isSplitPt = splitIdx > 0 && d === splitIdx && splitIdx < rPts.length - 1;
        ctx.beginPath();
        ctx.arc(rPts[d].x, rPts[d].y, isSplitPt ? Math.max(6.2, 4.2 / sc) : Math.max(3.6, 2.4 / sc), 0, Math.PI * 2);
        ctx.fillStyle = isSplitPt ? "#5ed47d" : splitIdx > 0 && d < splitIdx ? "#d8ffe2" : "#fff1cc";
        ctx.fill();
        ctx.lineWidth = isSplitPt ? 2.2 : 1.4;
        ctx.strokeStyle = "#0b100d";
        ctx.stroke();
      }

      /* Подсветка шага при наведении на график высот */
      if (state.routeHoverStep !== null && rPts[state.routeHoverStep]) {
        var hpt = rPts[state.routeHoverStep];
        ctx.save();
        ctx.translate(hpt.x, hpt.y);
        ctx.scale(1 / sc, 1 / sc);
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.strokeStyle = "#8fe69c";
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#8fe69c";
        ctx.fill();
        ctx.restore();
      }
    }

    /* Пунктирный коннектор от клетки остановки до активности (если подход на соседний гекс) */
    if (route && route.allReachable && route.legs) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = Math.max(2.2, 1.8 / sc);
      ctx.strokeStyle = "#5bc2e7";
      for (var li2 = 0; li2 < route.legs.length; li2++) {
        var lg = route.legs[li2];
        if (!lg.stoppedAdjacent || !lg.stopCell || !lg.targetCell) continue;
        if (lg.stopCell.q === lg.targetCell.q && lg.stopCell.r === lg.targetCell.r) continue;
        var spStop = C.hexToPixel(lg.stopCell.q, lg.stopCell.r, DATA.tilesByKey);
        var spTgt = C.hexToPixel(lg.targetCell.q, lg.targetCell.r, DATA.tilesByKey);
        ctx.beginPath();
        ctx.moveTo(spStop.x, spStop.y);
        ctx.lineTo(spTgt.x, spTgt.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 5. Экранно-адаптивные маркеры активностей (чёткие и на 15%, и на 200%) */
    var visActs = getVisibleActivities();
    var badgeR = Math.max(10.5, Math.min(18.5, 8.8 + sc * 17));
    for (var a = 0; a < visActs.length; a++) {
      var act = visActs[a];
      if (act.x < viewLeft || act.x > viewRight || act.y < viewTop || act.y > viewBottom) continue;
      var meta = C.ACTIVITY_META[act.kind] || C.ACTIVITY_META.faction;
      var isSel = state.selected && state.selected.q === act.q && state.selected.r === act.r;
      var isHov = state.hovered && state.hovered.q === act.q && state.hovered.r === act.r;
      var isChk = checkedSet.has(C.hexKey(act.q, act.r));

      if (sc >= 0.34) {
        strokeHex(ctx, act.x, act.y, 1.6);
        ctx.fillStyle = meta.fillRgba;
        ctx.fill();
        ctx.lineWidth = isSel ? 3.2 : 2.2;
        ctx.strokeStyle = isSel ? "#ffffff" : meta.color;
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(act.x, act.y);
      ctx.scale(1 / sc, 1 / sc);
      if (isChk) ctx.globalAlpha = 0.45;

      var rr = isSel || isHov ? badgeR * 1.16 : badgeR;
      if (isSel || isHov) {
        ctx.beginPath();
        ctx.arc(0, 0, rr + 5, 0, Math.PI * 2);
        ctx.fillStyle = meta.fillRgba;
        ctx.fill();
      }

      /* Тёмный тактический медальон с цветным кантом */
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(10, 14, 12, 0.9)";
      ctx.fill();
      ctx.lineWidth = isSel ? 2.4 : 1.8;
      ctx.strokeStyle = isSel ? "#ffffff" : meta.color;
      ctx.stroke();

      drawActivityIcon(ctx, act.kind, 0, 0, rr * 1.48);

      if (isChk) {
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(rr * 0.7, rr * 0.7, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "#5ed47d";
        ctx.fill();
        ctx.strokeStyle = "#08120c";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 6. Личные метки игрока */
    pinsMap.forEach(function (pin) {
      var pp = C.hexToPixel(pin.q, pin.r, DATA.tilesByKey);
      if (pp.x < viewLeft || pp.x > viewRight || pp.y < viewTop || pp.y > viewBottom) return;
      ctx.save();
      ctx.translate(pp.x, pp.y);
      ctx.scale(1 / sc, 1 / sc);
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fillStyle = "#8fe69c";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#09100c";
      ctx.stroke();
      ctx.restore();
    });

    /* 7. Наведённый и выбранный гекс (рамка-видоискатель) */
    if (state.hovered) {
      var hp = C.hexToPixel(state.hovered.q, state.hovered.r, DATA.tilesByKey);
      var hTile = DATA.tilesByKey.get(C.hexKey(state.hovered.q, state.hovered.r));
      ctx.save();
      strokeHex(ctx, hp.x, hp.y, 0.5);
      ctx.fillStyle =
        hTile && hTile.blocked
          ? "rgba(235, 86, 82, 0.22)"
          : hTile && hTile.isolated
            ? "rgba(164, 118, 214, 0.24)"
            : "rgba(245, 224, 174, 0.14)";
      ctx.fill();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = Math.max(2.2, 1.5 / sc);
      ctx.strokeStyle = hTile && hTile.blocked ? "#ff6b6f" : hTile && hTile.isolated ? "#c49af5" : "#f7e5bc";
      ctx.stroke();
      ctx.restore();
    }

    if (state.selected) {
      var sp = C.hexToPixel(state.selected.q, state.selected.r, DATA.tilesByKey);
      ctx.save();
      strokeHex(ctx, sp.x, sp.y, -1.5);
      ctx.fillStyle = "rgba(143, 230, 156, 0.18)";
      ctx.fill();
      ctx.lineWidth = Math.max(2.8, 2.0 / sc);
      ctx.strokeStyle = "#8fe69c";
      ctx.stroke();
      ctx.restore();
    }

    /* 8. Интерактивные тактические плашки ориентиров (у новой подложки своих подписей нет) */
    if (state.showLandmarks) {
      ctx.save();
      for (var li = 0; li < DATA.landmarks.length; li++) {
        var lm = DATA.landmarks[li];
        if (lm.x < viewLeft || lm.x > viewRight || lm.y < viewTop || lm.y > viewBottom) continue;
        var off = LANDMARK_OFFSETS[lm.name] || { dx: 0, dy: -16, align: "center" };
        var isLmSel = state.selected && state.selected.q === lm.q && state.selected.r === lm.r;
        ctx.save();
        ctx.translate(lm.x, lm.y);
        ctx.scale(1 / sc, 1 / sc);

        /* Точка якоря ориентира */
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = isLmSel ? "#8fe69c" : "#f5c56b";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#080d0a";
        ctx.stroke();

        ctx.font = '600 10.5px "Oswald", "Arial Narrow", sans-serif';
        var tw = ctx.measureText(lm.name).width;
        var bw = tw + 14;
        var bh = 18;
        var bx = off.align === "left" ? off.dx : off.align === "right" ? off.dx - bw : off.dx - bw / 2;
        var by = off.dy - bh / 2;

        /* Тонкая линия-выноска */
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(off.align === "left" ? bx : off.align === "right" ? bx + bw : bx + bw / 2, by + bh / 2);
        ctx.strokeStyle = "rgba(245, 197, 107, 0.5)";
        ctx.lineWidth = 1;
        ctx.stroke();

        drawRoundedRect(ctx, bx, by, bw, bh, 3);
        ctx.fillStyle = isLmSel ? "rgba(18, 34, 22, 0.94)" : "rgba(10, 15, 12, 0.86)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = isLmSel ? "#8fe69c" : "rgba(227, 168, 43, 0.52)";
        ctx.stroke();

        /* Акцентная риска слева */
        ctx.fillStyle = isLmSel ? "#8fe69c" : "#e3a82b";
        ctx.fillRect(bx + 1, by + 3, 2, bh - 6);

        ctx.fillStyle = isLmSel ? "#e8ffec" : "#efe6cf";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(lm.name, bx + 7, by + bh / 2 + 0.5);
        ctx.restore();
      }
      ctx.restore();
    }

    /* 9. Пины точек маршрута А, Б, В... */
    var filledCount = 0;
    for (var wi = 0; wi < state.waypoints.length; wi++) {
      if (state.waypoints[wi]) filledCount++;
    }
    var seenFilled = 0;
    for (var wIdx = 0; wIdx < state.waypoints.length; wIdx++) {
      var wp = state.waypoints[wIdx];
      if (!wp) continue;
      seenFilled++;
      var wPos = C.hexToPixel(wp.q, wp.r, DATA.tilesByKey);
      var isFirstWp = wIdx === 0;
      var isLastWp = seenFilled === filledCount && filledCount >= 2;
      var badge = C.waypointLetter(wIdx);
      var bg = isFirstWp ? "#5ed47d" : isLastWp ? "#f5b84c" : "#5bc2e7";
      var fg = "#08120c";

      strokeHex(ctx, wPos.x, wPos.y, -2);
      ctx.lineWidth = Math.max(3, 2.2 / sc);
      ctx.strokeStyle = bg;
      ctx.stroke();

      ctx.save();
      ctx.translate(wPos.x, wPos.y);
      ctx.scale(1 / sc, 1 / sc);

      /* Ножка пина */
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(-5, -14);
      ctx.lineTo(5, -14);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, -24, 12.5, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "#080e0a";
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = '700 11.5px "ZoneMono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge, 0, -23.5);

      if (isLastWp && route && route.allReachable) {
        var trEnd = route.travel || C.estimateTravel(route.totalSteps, state.stepReserve);
        var timeEnd =
          state.stepReserve > 0
            ? C.formatWaitMinutes(trEnd.waitMinutes)
            : route.totalSteps === 0
              ? "Уже рядом"
              : C.formatMinutes(route.totalMinutes);
        var rLabel = C.pluralHexes(route.totalSteps) + " · " + timeEnd;
        ctx.font = '700 11.5px "ZoneMono", ui-monospace, monospace';
        var rw = ctx.measureText(rLabel).width + 18;
        var pinScreenX = wPos.x * sc + state.cam.x;
        var pinScreenY = wPos.y * sc + state.cam.y;
        var boxX = -rw / 2;
        if (pinScreenX + rw / 2 > w - 64) boxX -= pinScreenX + rw / 2 - (w - 64);
        if (pinScreenX + boxX < 12) boxX = 12 - pinScreenX;
        var boxY = pinScreenY < 86 ? 12 : -64;
        ctx.fillStyle = "rgba(10, 15, 12, 0.95)";
        ctx.strokeStyle = state.stepReserve > 0 && trEnd.noWait ? "#5ed47d" : "#f5b84c";
        ctx.lineWidth = 1.4;
        drawRoundedRect(ctx, boxX, boxY, rw, 23, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = state.stepReserve > 0 && trEnd.noWait ? "#b8ffd0" : "#ffe3a8";
        ctx.fillText(rLabel, boxX + rw / 2, boxY + 11.5);
      }
      ctx.restore();
    }

    ctx.restore();

    drawMinimap(w, h);

    if (keepAnimating && typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(drawFrame);
    }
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

  function openContextMenu(clientX, clientY, tile) {
    if (!ctxMenuEl || !tile) return;
    var rect = canvasBox.getBoundingClientRect();
    var k = C.hexKey(tile.q, tile.r);
    var act = DATA.activitiesByKey.get(k);
    var isChk = checkedSet.has(k);
    var hasPin = pinsMap.has(k);

    var walkable = isTileWalkable(tile);
    ctxMenuEl.innerHTML =
      '<div class="zm-ctx-head"><span>(' +
      tile.q +
      ", " +
      tile.r +
      ")</span><small>" +
      (tile.blocked ? "Преграда" : tile.isolated ? "Изолирован" : "Выс. " + formatHeight(tile.heightLevel)) +
      "</small></div>" +
      '<button type="button" class="zm-ctx-item" data-zm-ctx-a="' +
      tile.q +
      "," +
      tile.r +
      '"' +
      (walkable ? "" : " disabled") +
      ">Старт маршрута (А)</button>" +
      '<button type="button" class="zm-ctx-item" data-zm-ctx-add="' +
      tile.q +
      "," +
      tile.r +
      '"' +
      (walkable || (act && state.stopAdjacent) ? "" : " disabled") +
      ">Добавить точку / Финиш</button>" +
      (act
        ? '<button type="button" class="zm-ctx-item" data-zm-ctx-chk="' +
          tile.q +
          "," +
          tile.r +
          '">' +
          (isChk ? "Снять отметку «Проверено»" : "Отметить «Проверено» ✓") +
          "</button>"
        : '<button type="button" class="zm-ctx-item" data-zm-ctx-pin="' +
          tile.q +
          "," +
          tile.r +
          '">' +
          (hasPin ? "Удалить личную метку" : "Поставить личную метку ◆") +
          "</button>") +
      '<button type="button" class="zm-ctx-item" data-zm-ctx-copy="' +
      tile.q +
      "," +
      tile.r +
      '">Скопировать координаты</button>';

    ctxMenuEl.hidden = false;
    var mw = ctxMenuEl.offsetWidth || 210;
    var mh = ctxMenuEl.offsetHeight || 160;
    var x = Math.min(Math.max(8, clientX - rect.left), Math.max(8, rect.width - mw - 8));
    var y = Math.min(Math.max(8, clientY - rect.top), Math.max(8, rect.height - mh - 8));
    ctxMenuEl.style.left = x + "px";
    ctxMenuEl.style.top = y + "px";
    state.contextMenu = { q: tile.q, r: tile.r };
  }

  /* Ввод мышью, колесом, двойным кликом, ПКМ и тач-жестами */
  var pointers = new Map();
  var drag = { active: false, moved: false, startX: 0, startY: 0, camX: 0, camY: 0, lastX: 0, lastY: 0, vx: 0, vy: 0 };
  var pinch = null;
  var suppressClick = false;

  canvas.addEventListener(
    "wheel",
    function (e) {
      e.preventDefault();
      closeContextMenu();
      var step = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      zoomBy(step, e.clientX, e.clientY);
    },
    { passive: false }
  );

  canvas.addEventListener("dblclick", function (e) {
    e.preventDefault();
    zoomBy(1.5, e.clientX, e.clientY);
  });

  canvas.addEventListener("contextmenu", function (e) {
    e.preventDefault();
    var tile = pickAtClient(e.clientX, e.clientY);
    if (!tile) {
      closeContextMenu();
      return;
    }
    state.selected = { q: tile.q, r: tile.r };
    renderHexPane();
    renderFoot();
    syncAttrs();
    requestDraw();
    openContextMenu(e.clientX, e.clientY, tile);
  });

  canvas.addEventListener("pointerdown", function (e) {
    closeContextMenu();
    if (e.button !== 0 && e.pointerType === "mouse") return;
    state.camAnim = null;
    state.inertia = null;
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
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.vx = 0;
    drag.vy = 0;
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
        drag.vx = (e.clientX - drag.lastX) * 0.7 + drag.vx * 0.3;
        drag.vy = (e.clientY - drag.lastY) * 0.7 + drag.vy * 0.3;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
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
      var hadMove = drag.moved;
      var vx = drag.vx;
      var vy = drag.vy;
      drag.active = false;
      canvasBox.classList.remove("is-dragging");
      if (hadMove) {
        if (!reducedMotion && Math.hypot(vx, vy) > 1.8) {
          state.inertia = { vx: Math.max(-28, Math.min(28, vx)), vy: Math.max(-28, Math.min(28, vy)) };
          requestDraw();
        }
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
    if (state.pickTarget !== null) {
      assignWaypoint(state.pickTarget, tile.q, tile.r, { fromMapClick: true, openRouteTab: true });
    } else if (e.shiftKey) {
      if (!state.waypoints[0] || (state.waypoints[0] && state.waypoints[1])) {
        if (!isTileWalkable(tile)) {
          showToast(unwalkableMessage(tile).split(" - ")[0]);
          return;
        }
        state.waypoints = [{ q: tile.q, r: tile.r }, null];
        setActiveTab("route");
        recomputeRoute();
      } else {
        assignWaypoint(1, tile.q, tile.r, { openRouteTab: true });
      }
    } else {
      renderHexPane();
      renderPlacesPane();
      renderRoutePane();
      renderFoot();
      syncAttrs();
      requestDraw();
    }
  });

  /* Интерактивная мини-карта (клик и перетаскивание) */
  if (minimapCanvas) {
    var miniDrag = false;
    var panFromMinimap = function (e) {
      var mrect = minimapCanvas.getBoundingClientRect();
      var crect = canvasBox.getBoundingClientRect();
      if (mrect.width < 10 || crect.width < 10) return;
      var wx = ((e.clientX - mrect.left) / mrect.width) * C.MAP_WIDTH;
      var wy = ((e.clientY - mrect.top) / mrect.height) * C.MAP_HEIGHT;
      state.camAnim = null;
      state.inertia = null;
      state.cam.x = crect.width / 2 - wx * state.cam.scale;
      state.cam.y = crect.height / 2 - wy * state.cam.scale;
      requestDraw();
    };
    minimapCanvas.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      miniDrag = true;
      try {
        minimapCanvas.setPointerCapture(e.pointerId);
      } catch {}
      panFromMinimap(e);
    });
    minimapCanvas.addEventListener("pointermove", function (e) {
      if (!miniDrag) return;
      e.stopPropagation();
      panFromMinimap(e);
    });
    minimapCanvas.addEventListener("pointerup", function () {
      miniDrag = false;
    });
    minimapCanvas.addEventListener("pointercancel", function () {
      miniDrag = false;
    });
  }

  /* Интерактивность графика высот маршрута */
  shell.addEventListener("pointermove", function (e) {
    var hit = e.target.closest("[data-zm-route-step]");
    if (!hit || !state.route || !state.route.combinedPath) {
      if (state.routeHoverStep !== null) {
        state.routeHoverStep = null;
        var outEl = document.getElementById("zmElevReadout");
        if (outEl) outEl.textContent = "наведите на график";
        requestDraw();
      }
      return;
    }
    var idx = Number(hit.dataset.zmRouteStep);
    if (!Number.isInteger(idx) || idx === state.routeHoverStep) return;
    state.routeHoverStep = idx;
    var st = state.route.combinedPath[idx];
    var out = document.getElementById("zmElevReadout");
    if (out && st) {
      out.textContent = "Шаг " + idx + " · (" + st.q + "," + st.r + ") · выс. " + formatHeight(st.heightLevel);
    }
    requestDraw();
  });

  function parsePair(str) {
    var p = String(str || "").split(",");
    var q = Number(p[0]);
    var r = Number(p[1]);
    return Number.isInteger(q) && Number.isInteger(r) ? { q: q, r: r } : null;
  }

  /* Перенос корпуса в document.body при разворачивании (у .result-panel есть backdrop-filter, ломающий fixed) */
  function toggleExpanded(force) {
    var next = typeof force === "boolean" ? force : !state.expanded;
    if (next === state.expanded) return;
    state.expanded = next;
    closeContextMenu();
    if (state.expanded) {
      if (shellHomeParent && shellPlaceholder) {
        shellPlaceholder.style.height = shell.offsetHeight + "px";
        shellPlaceholder.hidden = false;
      }
      document.body.appendChild(shell);
      document.documentElement.classList.add("zm-no-scroll");
    } else {
      document.documentElement.classList.remove("zm-no-scroll");
      if (shellHomeParent && shellPlaceholder && shellPlaceholder.parentNode === shellHomeParent) {
        shellHomeParent.insertBefore(shell, shellPlaceholder.nextSibling);
        shellPlaceholder.hidden = true;
        shellPlaceholder.style.height = "";
      }
    }
    shell.classList.toggle("is-expanded", state.expanded);
    if (btnExpand) {
      btnExpand.classList.toggle("active", state.expanded);
      btnExpand.setAttribute("aria-pressed", String(state.expanded));
      btnExpand.setAttribute("aria-label", state.expanded ? "Свернуть карту" : "Развернуть карту");
      btnExpand.setAttribute("title", state.expanded ? "Свернуть карту (Esc)" : "На весь экран (F)");
      btnExpand.innerHTML = state.expanded
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
    }
    window.setTimeout(function () {
      fitToView(false);
    }, 30);
  }

  /* Главный делегат кликов по интерфейсу ПДА */
  shell.addEventListener("click", function (e) {
    var tabBtn = e.target.closest("[data-zm-tab]");
    if (tabBtn) {
      setActiveTab(tabBtn.dataset.zmTab);
      return;
    }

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
      renderAllPanels();
      requestDraw();
      return;
    }

    var pFilter = e.target.closest("[data-zm-places-filter]");
    if (pFilter) {
      state.placesFilter = pFilter.dataset.zmPlacesFilter;
      renderPlacesPane();
      return;
    }

    var jumpBtn = e.target.closest("[data-zm-jump]");
    if (jumpBtn) {
      var jp = parsePair(jumpBtn.dataset.zmJump);
      if (jp) {
        state.selected = jp;
        state.searchOpen = false;
        focusHex(jp.q, jp.r, 0.56, true);
        renderAllPanels();
      }
      return;
    }

    var copyCoordBtn = e.target.closest("[data-zm-copy-coord]");
    if (copyCoordBtn) {
      var cp = parsePair(copyCoordBtn.dataset.zmCopyCoord);
      if (cp) copyText("(" + cp.q + ", " + cp.r + ")", "Координаты (" + cp.q + ", " + cp.r + ") скопированы");
      return;
    }

    var shareHexBtn = e.target.closest("[data-zm-share-hex]");
    if (shareHexBtn) {
      copyText(buildShareUrl(false), "Ссылка на гекс скопирована");
      return;
    }

    var setABtn = e.target.closest("[data-zm-set-a]");
    if (setABtn) {
      var ap = parsePair(setABtn.dataset.zmSetA);
      if (ap) assignWaypoint(0, ap.q, ap.r, { openRouteTab: true, clearPick: true });
      return;
    }

    var addWpBtn = e.target.closest("[data-zm-add-wp]");
    if (addWpBtn) {
      var wp = parsePair(addWpBtn.dataset.zmAddWp);
      if (wp) addWaypointSmart(wp.q, wp.r, true);
      return;
    }

    var routeToBtn = e.target.closest("[data-zm-route-to]");
    if (routeToBtn) {
      var rt = parsePair(routeToBtn.dataset.zmRouteTo);
      if (rt) routeFromSelectedTo(rt.q, rt.r);
      return;
    }

    var toggleCheckBtn = e.target.closest("[data-zm-toggle-check]");
    if (toggleCheckBtn) {
      var ck = parsePair(toggleCheckBtn.dataset.zmToggleCheck);
      if (ck) toggleCheckedHex(ck.q, ck.r);
      return;
    }

    var togglePinBtn = e.target.closest("[data-zm-toggle-pin]");
    if (togglePinBtn) {
      var pn = parsePair(togglePinBtn.dataset.zmTogglePin);
      if (pn) togglePinHex(pn.q, pn.r);
      return;
    }

    var presetBtn = e.target.closest("[data-zm-preset]");
    if (presetBtn) {
      var pr = ROUTE_PRESETS[Number(presetBtn.dataset.zmPreset)];
      if (pr) {
        state.waypoints = pr.points.map(function (pt) {
          return { q: pt.q, r: pt.r };
        });
        state.selected = { q: pr.points[0].q, r: pr.points[0].r };
        state.pickTarget = null;
        recomputeRoute();
        fitRouteInView();
      }
      return;
    }

    /* Контекстное меню ПКМ */
    var ctxA = e.target.closest("[data-zm-ctx-a]");
    if (ctxA) {
      var ca = parsePair(ctxA.dataset.zmCtxA);
      closeContextMenu();
      if (ca) assignWaypoint(0, ca.q, ca.r, { openRouteTab: true, clearPick: true });
      return;
    }
    var ctxAdd = e.target.closest("[data-zm-ctx-add]");
    if (ctxAdd) {
      var cad = parsePair(ctxAdd.dataset.zmCtxAdd);
      closeContextMenu();
      if (cad) addWaypointSmart(cad.q, cad.r, true);
      return;
    }
    var ctxChk = e.target.closest("[data-zm-ctx-chk]");
    if (ctxChk) {
      var cch = parsePair(ctxChk.dataset.zmCtxChk);
      closeContextMenu();
      if (cch) toggleCheckedHex(cch.q, cch.r);
      return;
    }
    var ctxPin = e.target.closest("[data-zm-ctx-pin]");
    if (ctxPin) {
      var cpi = parsePair(ctxPin.dataset.zmCtxPin);
      closeContextMenu();
      if (cpi) togglePinHex(cpi.q, cpi.r);
      return;
    }
    var ctxCopy = e.target.closest("[data-zm-ctx-copy]");
    if (ctxCopy) {
      var cco = parsePair(ctxCopy.dataset.zmCtxCopy);
      closeContextMenu();
      if (cco) copyText("(" + cco.q + ", " + cco.r + ")", "Координаты (" + cco.q + ", " + cco.r + ") скопированы");
      return;
    }

    var pickBtn = e.target.closest("[data-zm-pick]");
    if (pickBtn) {
      togglePickTarget(Number(pickBtn.dataset.zmPick));
      return;
    }

    var useSelBtn = e.target.closest("[data-zm-use-sel]");
    if (useSelBtn && state.selected) {
      assignWaypoint(Number(useSelBtn.dataset.zmUseSel), state.selected.q, state.selected.r, { clearPick: true });
      return;
    }

    var focusSlotBtn = e.target.closest("[data-zm-focus-slot]");
    if (focusSlotBtn) {
      var fpt = state.waypoints[Number(focusSlotBtn.dataset.zmFocusSlot)];
      if (fpt) {
        state.selected = { q: fpt.q, r: fpt.r };
        focusHex(fpt.q, fpt.r, 0.56, true);
        renderAllPanels();
      }
      return;
    }

    var moveSlotBtn = e.target.closest("[data-zm-move-slot]");
    if (moveSlotBtn) {
      var mp = moveSlotBtn.dataset.zmMoveSlot.split(":");
      moveWaypointSlot(Number(mp[0]), Number(mp[1]));
      return;
    }

    var clearSlotBtn = e.target.closest("[data-zm-clear-slot]");
    if (clearSlotBtn) {
      removeWaypointSlot(Number(clearSlotBtn.dataset.zmClearSlot));
      return;
    }

    var stepPresetBtn = e.target.closest("[data-zm-steps]");
    if (stepPresetBtn) {
      setStepReserve(Number(stepPresetBtn.dataset.zmSteps));
      return;
    }

    var btnEl = e.target.closest("button");
    var id = btnEl ? btnEl.id : e.target.id;
    if (!id) return;

    if (id === "zmBtnGrid") {
      state.showGrid = !state.showGrid;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (id === "zmBtnLandmarks") {
      state.showLandmarks = !state.showLandmarks;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (id === "zmBtnRelief") {
      state.showRelief = !state.showRelief;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (id === "zmBtnRoads") {
      state.showRoads = !state.showRoads;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (id === "zmStepsDec") {
      setStepReserve(state.stepReserve - 1);
    } else if (id === "zmStepsInc") {
      setStepReserve(state.stepReserve + 1);
    } else if (id === "zmBtnReachZone") {
      if (state.stepReserve === 0) {
        state.showReachZone = true;
        setStepReserve(C.MAX_STEP_RESERVE);
        showToast("Запас выставлен на 15 ходов - показана зона без ожидания");
      } else {
        state.showReachZone = !state.showReachZone;
        persistState();
        updateControlsUi();
        requestDraw();
      }
    } else if (id === "zmToggleStopAdj") {
      state.stopAdjacent = !state.stopAdjacent;
      persistState();
      recomputeRoute();
      renderPlacesPane();
    } else if (id === "zmMinimapToggle") {
      state.showMinimap = !state.showMinimap;
      updateControlsUi();
      requestDraw();
    } else if (id === "zmCancelPick") {
      state.pickTarget = null;
      state.pickWarn = "";
      renderRoutePane();
      updateControlsUi();
    } else if (id === "zmToggleAllActs") {
      var nextOn = !anyKindActive();
      state.showActivities = nextOn;
      C.ACTIVITY_KINDS.forEach(function (ak) {
        state.kinds[ak] = nextOn;
      });
      renderAllPanels();
      requestDraw();
    } else if (id === "zmHideChecked") {
      state.hideChecked = !state.hideChecked;
      persistState();
      renderAllPanels();
      requestDraw();
    } else if (id === "zmResetChecked") {
      checkedSet.clear();
      state.hideChecked = false;
      persistState();
      showToast("Отметки очищены");
      renderAllPanels();
      requestDraw();
    } else if (id === "zmZoomIn") {
      zoomBy(1.28);
    } else if (id === "zmZoomOut") {
      zoomBy(1 / 1.28);
    } else if (id === "zmZoomFit") {
      fitToView(true);
    } else if (id === "zmFocusSel") {
      if (state.selected) focusHex(state.selected.q, state.selected.r, 0.56, true);
    } else if (id === "zmExpand") {
      toggleExpanded();
    } else if (id === "zmAddWaypoint") {
      addBlankSlot();
    } else if (id === "zmSwapRoute") {
      reverseWaypoints();
    } else if (id === "zmClearRoute") {
      clearAllRoute();
    } else if (id === "zmShareRoute") {
      copyText(buildShareUrl(true), "Ссылка на маршрут скопирована");
    } else if (id === "zmFitRoute") {
      fitRouteInView();
    } else if (id === "zmSearchClear") {
      state.query = "";
      state.searchIdx = -1;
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
      state.searchIdx = 0;
      updateControlsUi();
      renderSearchDrop();
    });
    searchEl.addEventListener("keydown", function (e) {
      var rows = searchDropEl ? searchDropEl.querySelectorAll("[data-zm-jump]") : [];
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (rows.length) {
          state.searchIdx = (state.searchIdx + 1) % rows.length;
          renderSearchDrop();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (rows.length) {
          state.searchIdx = (state.searchIdx - 1 + rows.length) % rows.length;
          renderSearchDrop();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        var target = rows[state.searchIdx >= 0 ? state.searchIdx : 0];
        if (target) target.click();
      }
    });
  }

  document.addEventListener("click", function (e) {
    if (state.searchOpen && searchBoxEl && !searchBoxEl.contains(e.target)) {
      state.searchOpen = false;
      renderSearchDrop();
    }
    if (state.contextMenu && ctxMenuEl && !ctxMenuEl.contains(e.target)) {
      closeContextMenu();
    }
  });

  window.addEventListener("keydown", function (e) {
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    var typing = tag === "input" || tag === "textarea" || tag === "select";

    if (e.key === "Escape") {
      if (state.contextMenu) {
        closeContextMenu();
      } else if (state.searchOpen) {
        state.searchOpen = false;
        renderSearchDrop();
      } else if (state.pickTarget !== null) {
        state.pickTarget = null;
        state.pickWarn = "";
        renderRoutePane();
        updateControlsUi();
      } else if (state.expanded) {
        toggleExpanded(false);
      }
      return;
    }

    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    var panel = document.getElementById("infoPanelMap");
    if (panel && panel.hidden) return;

    var code = e.code || "";
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomBy(1.25);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomBy(1 / 1.25);
    } else if (e.key === "0") {
      e.preventDefault();
      fitToView(true);
    } else if (code === "KeyG") {
      state.showGrid = !state.showGrid;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (code === "KeyL") {
      state.showLandmarks = !state.showLandmarks;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (code === "KeyT") {
      state.showRelief = !state.showRelief;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (code === "KeyR") {
      state.showRoads = !state.showRoads;
      persistState();
      updateControlsUi();
      requestDraw();
    } else if (code === "KeyZ") {
      if (state.stepReserve === 0) {
        state.showReachZone = true;
        setStepReserve(C.MAX_STEP_RESERVE);
      } else {
        state.showReachZone = !state.showReachZone;
        persistState();
        updateControlsUi();
        requestDraw();
      }
    } else if (code === "KeyF") {
      toggleExpanded();
    }
  });

  var lastBoxW = 0;
  var lastBoxH = 0;
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(function () {
      var rect = canvasBox.getBoundingClientRect();
      if (rect.width >= 40 && rect.height >= 40) {
        if (!state.fittedOnce) {
          fitToView(false);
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

  function activateMap() {
    if (!panelsRendered) {
      panelsRendered = true;
      setActiveTab(state.activeTab);
      renderAllPanels();
    }
    ensureMapLoaded();
  }

  window.addEventListener("zone:info-section", function (e) {
    if (e.detail === "map") {
      activateMap();
      window.setTimeout(function () {
        if (!state.fittedOnce) fitToView(false);
        else requestDraw();
      }, 25);
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (isMapVisible() && panelsRendered) requestDraw();
  });

  applyHashFromLocation();

  if (!mapPanel || !mapPanel.hidden) {
    activateMap();
    fitToView(false);
    if (state.route && state.route.allReachable) {
      window.setTimeout(fitRouteInView, 80);
    }
  }
})();
