/* Чистая логика карты Зоны: геометрия гексов, 3D-террасы, рельеф, обрывы, запас ходов (Fi) и поиск пути (Ri). */
(function (root) {
  "use strict";

  var MAP_WIDTH = 3389;
  var MAP_HEIGHT = 4589;
  var MAP_CROP_TOP_IMG_RATIO = 92 / 2979;
  var MAP_CROP_TOP = Math.round(MAP_HEIGHT * MAP_CROP_TOP_IMG_RATIO);
  var MINUTES_PER_HEX = 10;
  var MAX_STEP_RESERVE = 15;
  var HEX_BASE_R = 62;
  var G0 = (HEX_BASE_R * Math.sqrt(3)) / 2;
  var KI = G0 * 0.9;
  var CAL = { scale: 0.7, offsetX: 1531.5, offsetY: 2363.7 };
  var HEIGHT_PX_V7 = 15;
  var TERRACE_EDGE_BASE = 8;
  var NEIGHBORS = [
    [1, -1],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1]
  ];
  /* Южные грани гекса (левая, центральная, правая) как в Si/Di игрового клиента */
  var CLIFF_DIRS = [
    [-1, 0],
    [-1, 1],
    [0, 1]
  ];
  var WAYPOINT_LETTERS = ["А", "Б", "В", "Г", "Д", "Е", "Ж", "З"];

  var TERRAIN_LABELS = {
    grass: "Трава",
    earth: "Земля",
    scrub: "Кустарник",
    asphalt: "Асфальт",
    concrete: "Бетон",
    swamp: "Болото",
    ash: "Пепел",
    gravel: "Гравий"
  };

  var TERRAIN_COLORS = {
    grass: "#6e8f4e",
    earth: "#9c7c52",
    scrub: "#557d4d",
    asphalt: "#6f7a84",
    concrete: "#9ca4aa",
    swamp: "#4a8478",
    ash: "#8c877c",
    gravel: "#8a8576"
  };

  var OBJECT_TYPE_LABELS = {
    springboard_anomaly: "Трамплин",
    vortex_anomaly: "Воронка",
    gas_mask_cross: "Тайник (противогаз)",
    stash_bag: "Тайник (рюкзак)"
  };

  var ACTIVITY_META = {
    boss: {
      key: "boss",
      label: "Босс",
      pluralLabel: "Боссы",
      shortLabel: "Боссы",
      color: "#e2554e",
      coordColor: "#f7948e",
      fillRgba: "rgba(226, 85, 78, 0.24)",
      spawnMode: "dynamic",
      spawnLabel: "Динамический спавн",
      inGameStatus: "active",
      ruleHint:
        "Одновременно на карте до 2 боссов (респавн ~1 ч). Вход с соседнего гекса (G <= 1); у босса ограничено время жизни и общее HP."
    },
    stash: {
      key: "stash",
      label: "Тайник",
      pluralLabel: "Тайники",
      shortLabel: "Тайники",
      color: "#b474eb",
      coordColor: "#d3aaf7",
      fillRgba: "rgba(180, 116, 235, 0.24)",
      spawnMode: "dynamic",
      spawnLabel: "3 случайных из 20",
      inGameStatus: "soon",
      ruleHint:
        "У каждого игрока отображаются 3 случайных тайника из 20 точек, взаимодействие с соседнего гекса. В текущей сборке игры при клике показывается «Скоро»."
    },
    anomaly: {
      key: "anomaly",
      label: "Аномалия",
      pluralLabel: "Аномалии",
      shortLabel: "Аномалии",
      color: "#f0a236",
      coordColor: "#ffd085",
      fillRgba: "rgba(240, 162, 54, 0.24)",
      spawnMode: "static",
      spawnLabel: "Постоянная точка",
      inGameStatus: "soon",
      ruleHint:
        "Фиксированная точка на карте (Трамплин или Воронка), подход на соседний гекс. В текущей сборке игры при клике показывается «Скоро»."
    },
    faction: {
      key: "faction",
      label: "Точка группировок",
      pluralLabel: "Точки группировок",
      shortLabel: "Точки групп",
      color: "#5bc2e7",
      coordColor: "#99dff8",
      fillRgba: "rgba(91, 194, 231, 0.24)",
      spawnMode: "static",
      spawnLabel: "Постоянный пост",
      inGameStatus: "active",
      ruleHint:
        "Бои за все посты стартуют раз в 3 дня в 21:00 МСК. Запись на посту или соседнем гексе (нужна группировка, 1 пост на бойца; после записи движение блокируется до отмены или конца боя). Ход в бою - 30 сек."
    }
  };

  /* Задел под 5-й тип активности и будущие локации из клиента игры */
  var STALKER_HELP_META = {
    key: "stalker_help",
    label: "Помощь сталкеру",
    color: "#ffd43b"
  };

  var FUTURE_ZONES = [
    { id: "outskirts", name: "Окраины зоны", available: true },
    { id: "marsh", name: "Болота", available: false },
    { id: "garbage", name: "Свалка", available: false },
    { id: "bar", name: "Бар", available: false },
    { id: "north_passage", name: "Перегон Север", available: false }
  ];

  var ACTIVITY_KINDS = ["boss", "stash", "anomaly", "faction"];

  /* Точная дорожная и ж/д сеть «Окраин зоны» из клиентского Oi (выровнена по h=0 без обрывов) */
  var OUTSKIRTS_NETWORK = {
    railways: [
      {
        id: "rail-1",
        name: "Железная дорога",
        points: [
          [-13, -7],
          [-13, -6],
          [-12, -6],
          [-12, -5],
          [-11, -5],
          [-11, -4],
          [-10, -4],
          [-10, -3],
          [-9, -3],
          [-9, -2],
          [-8, -2],
          [-8, -1],
          [-7, -1],
          [-7, 0],
          [-6, 0],
          [-6, 1],
          [-5, 1],
          [-5, 2],
          [-4, 2],
          [-4, 3],
          [-3, 3],
          [-3, 4],
          [-2, 4],
          [-2, 5],
          [-1, 5],
          [-1, 6],
          [0, 6],
          [0, 7],
          [1, 7],
          [1, 8],
          [2, 8],
          [2, 9],
          [3, 9],
          [3, 10],
          [4, 10],
          [4, 11],
          [5, 11],
          [5, 12],
          [6, 12],
          [6, 13],
          [7, 13],
          [7, 14],
          [8, 14],
          [8, 15],
          [9, 15],
          [9, 16],
          [10, 16],
          [10, 17]
        ]
      }
    ],
    roads: [
      {
        id: "road-1",
        kind: "asphalt",
        name: "Центральная трасса",
        points: [
          [31, -31],
          [30, -30],
          [29, -29],
          [28, -28],
          [28, -27],
          [27, -26],
          [27, -25],
          [26, -24],
          [25, -23],
          [24, -22],
          [23, -21],
          [22, -20],
          [21, -19],
          [20, -18],
          [19, -17],
          [19, -16],
          [18, -15],
          [17, -14],
          [16, -13],
          [15, -12],
          [14, -11],
          [13, -10],
          [12, -9],
          [12, -8],
          [11, -7],
          [11, -6],
          [10, -5],
          [9, -4],
          [8, -3],
          [7, -2],
          [6, -2],
          [5, -1],
          [4, -1],
          [3, 0],
          [2, 0],
          [1, 1],
          [0, 2],
          [-1, 3],
          [-2, 4],
          [-3, 5],
          [-4, 6],
          [-5, 7],
          [-5, 8],
          [-6, 9],
          [-6, 10],
          [-7, 11],
          [-8, 12],
          [-9, 13],
          [-10, 13],
          [-11, 14],
          [-12, 15],
          [-13, 16],
          [-14, 17],
          [-15, 18],
          [-15, 19],
          [-16, 20],
          [-17, 21],
          [-18, 22],
          [-19, 23],
          [-20, 24],
          [-21, 25],
          [-22, 25],
          [-23, 26],
          [-24, 27],
          [-25, 28],
          [-26, 28],
          [-27, 29],
          [-28, 29],
          [-29, 29],
          [-30, 30],
          [-31, 31]
        ]
      },
      {
        id: "road-2",
        kind: "dirt",
        name: "Грунтовка к Сгоревшей усадьбе",
        points: [
          [-20, 4],
          [-20, 5],
          [-20, 6],
          [-20, 7],
          [-20, 8],
          [-21, 9],
          [-21, 10],
          [-21, 11],
          [-21, 12],
          [-21, 13],
          [-21, 14],
          [-22, 15],
          [-23, 16],
          [-24, 17],
          [-24, 18],
          [-25, 19],
          [-25, 20],
          [-26, 21],
          [-27, 22],
          [-28, 23]
        ]
      },
      {
        id: "road-3",
        kind: "dirt",
        name: "Дорога к Бункеру торговца",
        points: [
          [-26, 28],
          [-26, 27],
          [-26, 26],
          [-26, 25],
          [-27, 24],
          [-27, 23],
          [-28, 23],
          [-29, 23],
          [-29, 22]
        ]
      },
      {
        id: "road-4",
        kind: "dirt",
        name: "Подъезд к Мастерским",
        points: [
          [-13, 16],
          [-12, 16],
          [-11, 16],
          [-10, 16],
          [-9, 16],
          [-8, 16],
          [-7, 15]
        ]
      },
      {
        id: "road-5",
        kind: "dirt",
        name: "Дорога Мастерские - Тоннель",
        points: [
          [-7, 15],
          [-6, 15],
          [-5, 14],
          [-4, 14],
          [-3, 13],
          [-2, 13],
          [-1, 12],
          [0, 11],
          [0, 10],
          [1, 9]
        ]
      },
      {
        id: "road-6",
        kind: "dirt",
        name: "Въезд во двор Мастерских",
        points: [
          [-7, 15],
          [-6, 14]
        ]
      },
      {
        id: "road-7",
        kind: "dirt",
        name: "Подъезд к Ферме",
        points: [
          [17, -14],
          [16, -14],
          [15, -13],
          [14, -13],
          [14, -14],
          [14, -15],
          [14, -16],
          [14, -17]
        ]
      }
    ]
  };

  /* Дополнительные узнаваемые объекты из Oi.objects для поиска и вкладки «Объекты» */
  var EXTRA_POIS = [
    { id: "poi-rail-bridge", name: "Ж/д мост и переезд", q: -2, r: 4, tag: "переезд" },
    { id: "poi-zil", name: "ЗИЛ у ж/д переезда", q: 0, r: 3, tag: "техника" },
    { id: "poi-tractor", name: "Трактор в поле", q: -18, r: 13, tag: "техника" },
    { id: "poi-campfire", name: "Костёр сталкеров", q: -6, r: 26, tag: "привал" },
    { id: "poi-btr", name: "БТР у Южного КПП", q: -30, r: 31, tag: "техника" }
  ];

  function hexKey(q, r) {
    return q + "," + r;
  }

  function hexDistance(a, b) {
    var dq = a.q - b.q;
    var dr = a.r - b.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }

  function parseCoordInput(raw) {
    var s = String(raw || "").trim();
    if (!s) return null;
    var m = /^[([]?\s*(-?\d+)\s*[,;\s]\s*(-?\d+)\s*[)\]]?$/.exec(s);
    if (!m) return null;
    var q = Number(m[1]);
    var r = Number(m[2]);
    if (!Number.isInteger(q) || !Number.isInteger(r)) return null;
    return { q: q, r: r };
  }

  function formatMinutes(minutes) {
    var t = Math.max(0, Math.round(Number(minutes) || 0));
    if (t === 0) return "0 мин";
    var h = Math.floor(t / 60);
    var m = t % 60;
    if (h > 0 && m > 0) return h + " ч " + m + " мин";
    if (h > 0) return h + " ч";
    return m + " мин";
  }

  function formatWaitMinutes(minutes) {
    var t = Math.max(0, Math.round(Number(minutes) || 0));
    if (t === 0) return "Без ожидания";
    return formatMinutes(t);
  }

  function clampStepReserve(val) {
    var n = Math.round(Number(val) || 0);
    if (!Number.isFinite(n) || n < 0) return 0;
    return n > MAX_STEP_RESERVE ? MAX_STEP_RESERVE : n;
  }

  /* Точная формула запаса ходов из Fi игрового клиента */
  function estimateTravel(steps, reserveSteps) {
    var total = Math.max(0, Math.round(Number(steps) || 0));
    var reserve = clampStepReserve(reserveSteps);
    var instant = Math.min(total, reserve);
    var waitSteps = total - instant;
    var waitMinutes = waitSteps * MINUTES_PER_HEX;
    return {
      totalSteps: total,
      reserveUsed: instant,
      reserveLeft: reserve - instant,
      instantSteps: instant,
      waitSteps: waitSteps,
      waitMinutes: waitMinutes,
      baseMinutes: total * MINUTES_PER_HEX,
      noWait: waitSteps === 0
    };
  }

  function formatArrivalTime(waitMinutes, nowDate) {
    var mins = Math.max(0, Math.round(Number(waitMinutes) || 0));
    if (mins === 0) return "сразу";
    var base = nowDate instanceof Date ? nowDate : new Date();
    var arr = new Date(base.getTime() + mins * 60000);
    var hh = String(arr.getHours()).padStart(2, "0");
    var mm = String(arr.getMinutes()).padStart(2, "0");
    var sameDay =
      arr.getFullYear() === base.getFullYear() &&
      arr.getMonth() === base.getMonth() &&
      arr.getDate() === base.getDate();
    return (sameDay ? "в " : "завтра в ") + hh + ":" + mm;
  }

  function pluralHexes(n) {
    var a = Math.abs(n);
    var m10 = a % 10;
    var m100 = a % 100;
    var word =
      m10 === 1 && m100 !== 11 ? "гекс" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "гекса" : "гексов";
    return n + " " + word;
  }

  function terrainLabel(t) {
    return TERRAIN_LABELS[t] || t || "Неизвестно";
  }

  function terrainColor(t) {
    return TERRAIN_COLORS[t] || "#7f9282";
  }

  function objectTypeLabel(ot) {
    return OBJECT_TYPE_LABELS[ot] || "";
  }

  function waypointLetter(idx) {
    return WAYPOINT_LETTERS[idx] || String(idx + 1);
  }

  function heightPixelY(q, r, heightLevel) {
    var h = Number.isFinite(heightLevel) ? heightLevel : 0;
    var wx = 93 * (q + r);
    var wy = G0 * (r - q) * 0.9 - h * HEIGHT_PX_V7;
    return {
      x: CAL.offsetX + wx * CAL.scale,
      y: CAL.offsetY + wy * CAL.scale,
      heightLevel: h
    };
  }

  function hexToPixel(q, r, tilesByKey) {
    var tile = tilesByKey && tilesByKey.get ? tilesByKey.get(hexKey(q, r)) : null;
    var h = tile ? tile.heightLevel : 0;
    return heightPixelY(q, r, h);
  }

  function hexPolygon(cx, cy, inset) {
    var r = Math.max(0, HEX_BASE_R - (inset || 0)) * CAL.scale;
    var half = r / 2;
    var ry = (KI / HEX_BASE_R) * r;
    return [
      { x: cx - half, y: cy - ry },
      { x: cx + half, y: cy - ry },
      { x: cx + r, y: cy },
      { x: cx + half, y: cy + ry },
      { x: cx - half, y: cy + ry },
      { x: cx - r, y: cy }
    ];
  }

  /* Высота 3D-склона террасы (left, center, right) в пикселях карты, как в Si клиента */
  function computeTerraceSkirts(tile, tilesByKey) {
    var hPx = tile.heightLevel * HEIGHT_PX_V7;
    var drops = [0, 0, 0];
    for (var i = 0; i < CLIFF_DIRS.length; i++) {
      var nb = tilesByKey ? tilesByKey.get(hexKey(tile.q + CLIFF_DIRS[i][0], tile.r + CLIFF_DIRS[i][1])) : null;
      var worldDrop = nb ? Math.max(0, hPx - nb.heightLevel * HEIGHT_PX_V7) : TERRACE_EDGE_BASE + Math.max(0, hPx);
      drops[i] = worldDrop * CAL.scale;
    }
    return { left: drops[0], center: drops[1], right: drops[2] };
  }

  function buildHitList(tiles, tilesByKey) {
    var list = tiles.map(function (tile) {
      var pos = heightPixelY(tile.q, tile.r, tile.heightLevel);
      var skirts = computeTerraceSkirts(tile, tilesByKey);
      return {
        tile: tile,
        x: pos.x,
        y: pos.y,
        left: skirts.left,
        center: skirts.center,
        right: skirts.right
      };
    });
    /* Южные (передний план) и более высокие террасы проверяются первыми */
    list.sort(function (a, b) {
      var ay = a.tile.r - a.tile.q;
      var by = b.tile.r - b.tile.q;
      return by !== ay ? by - ay : b.tile.heightLevel - a.tile.heightLevel;
    });
    return list;
  }

  /* 3D-выбор гекса с учётом вертикальной «юбки» склона (точная формула Di из клиента игры) */
  function pickHexAtPixel(px, py, hitTiles) {
    if (!hitTiles || !hitTiles.length) return null;
    var u = HEX_BASE_R * CAL.scale;
    var n = KI * CAL.scale;
    for (var i = 0; i < hitTiles.length; i++) {
      var h = hitTiles[i];
      var dx = Math.abs(px - h.x);
      if (dx > u) continue;
      var halfY = n * Math.min(1, 2 * (1 - dx / u));
      var side = px < h.x ? h.left || 0 : h.right || 0;
      var skirt = h.center || 0;
      if (dx > u / 2) skirt = side;
      else if (dx === u / 2) skirt = Math.max(skirt, side);
      if (py >= h.y - halfY - 1e-6 && py <= h.y + halfY + skirt + 1e-6) {
        return h;
      }
    }
    var best = null;
    var bestD2 = u * 0.92 * (u * 0.92);
    for (var j = 0; j < hitTiles.length; j++) {
      var t = hitTiles[j];
      var ddx = px - t.x;
      var ddy = py - t.y;
      var d2 = ddx * ddx + ddy * ddy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = t;
      }
    }
    return best;
  }

  function findNearestLandmark(q, r, landmarks) {
    if (!landmarks || !landmarks.length) return null;
    var best = null;
    for (var i = 0; i < landmarks.length; i++) {
      var lm = landmarks[i];
      var d = hexDistance({ q: q, r: r }, lm);
      if (!best || d < best.distance) best = { landmark: lm, distance: d };
    }
    return best;
  }

  function buildCliffEdges(tiles, tilesByKey) {
    var edges = [];
    if (!tiles || !tilesByKey) return edges;
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      var poly = null;
      for (var d = 0; d < NEIGHBORS.length; d++) {
        var nb = tilesByKey.get(hexKey(t.q + NEIGHBORS[d][0], t.r + NEIGHBORS[d][1]));
        if (!nb) continue;
        var dh = t.heightLevel - nb.heightLevel;
        if (dh > 1) {
          if (!poly) poly = hexPolygon(t.x, t.y, 0.5);
          var a = poly[d];
          var b = poly[(d + 1) % 6];
          edges.push({
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            dh: dh,
            highQ: t.q,
            highR: t.r
          });
        }
      }
    }
    return edges;
  }

  function countPassableNeighbors(tile, tilesByKey) {
    var res = { passable: 0, cliffNeighbors: 0, blockedNeighbors: 0, totalNeighbors: 0 };
    if (!tile || !tilesByKey) return res;
    for (var d = 0; d < NEIGHBORS.length; d++) {
      var nb = tilesByKey.get(hexKey(tile.q + NEIGHBORS[d][0], tile.r + NEIGHBORS[d][1]));
      if (!nb) continue;
      res.totalNeighbors++;
      if (nb.blocked) {
        res.blockedNeighbors++;
      } else if (Math.abs(nb.heightLevel - tile.heightLevel) > 1) {
        res.cliffNeighbors++;
      } else {
        res.passable++;
      }
    }
    return res;
  }

  /* Соседи взаимодействия (G === 1) для активности, с разделением на обычный шаг и срез через обрыв */
  function getInteractionNeighbors(coord, tilesByKey) {
    var out = [];
    if (!coord || !tilesByKey) return out;
    var center = tilesByKey.get(hexKey(coord.q, coord.r));
    var centerH = center ? center.heightLevel : 0;
    for (var d = 0; d < NEIGHBORS.length; d++) {
      var nb = tilesByKey.get(hexKey(coord.q + NEIGHBORS[d][0], coord.r + NEIGHBORS[d][1]));
      if (!nb) continue;
      var dh = Math.abs(nb.heightLevel - centerH);
      out.push({
        tile: nb,
        q: nb.q,
        r: nb.r,
        reachable: !nb.blocked && !nb.isolated,
        acrossCliff: dh > 1,
        dh: dh
      });
    }
    return out;
  }

  function canStep(fromTile, toTile) {
    if (!fromTile || !toTile) return false;
    if (toTile.blocked === true) return false;
    return Math.abs(toTile.heightLevel - fromTile.heightLevel) <= 1;
  }

  function computeDistanceField(fromCoord, tilesByKey) {
    var dist = new Map();
    if (!fromCoord || !tilesByKey) return dist;
    var startKey = hexKey(fromCoord.q, fromCoord.r);
    var start = tilesByKey.get(startKey);
    if (!start || start.blocked) return dist;
    dist.set(startKey, 0);
    var queue = [start];
    var head = 0;
    while (head < queue.length) {
      var cur = queue[head++];
      var curD = dist.get(hexKey(cur.q, cur.r));
      for (var d = 0; d < NEIGHBORS.length; d++) {
        var nq = cur.q + NEIGHBORS[d][0];
        var nr = cur.r + NEIGHBORS[d][1];
        var nKey = hexKey(nq, nr);
        if (dist.has(nKey)) continue;
        var nextTile = tilesByKey.get(nKey);
        if (!canStep(cur, nextTile)) continue;
        dist.set(nKey, curD + 1);
        queue.push(nextTile);
      }
    }
    return dist;
  }

  /* Определяем главную связную область проходимой карты, чтобы выявить 63 изолированных обрывами гекса */
  function computeMainReachableSet(tiles, tilesByKey) {
    var visited = new Set();
    var bestSet = new Set();
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      if (t.blocked) continue;
      var k = hexKey(t.q, t.r);
      if (visited.has(k)) continue;
      var comp = computeDistanceField(t, tilesByKey);
      comp.forEach(function (_, ck) {
        visited.add(ck);
      });
      if (comp.size > bestSet.size) {
        bestSet = new Set(comp.keys());
      }
    }
    return bestSet;
  }

  /* Внешний контур зоны досягаемости за N ходов («Зона без ожидания») */
  function buildReachableZoneBoundary(distMap, maxSteps, tilesByKey) {
    var tiles = [];
    var edges = [];
    var limit = Math.max(0, Math.floor(Number(maxSteps) || 0));
    if (!distMap || !tilesByKey || limit <= 0) return { tiles: tiles, edges: edges };

    distMap.forEach(function (d, k) {
      if (d > limit) return;
      var tile = tilesByKey.get(k);
      if (!tile) return;
      tiles.push(tile);
      var poly = null;
      for (var dir = 0; dir < NEIGHBORS.length; dir++) {
        var nk = hexKey(tile.q + NEIGHBORS[dir][0], tile.r + NEIGHBORS[dir][1]);
        var nd = distMap.get(nk);
        if (nd === undefined || nd > limit) {
          if (!poly) poly = hexPolygon(tile.x, tile.y, 0.8);
          var p1 = poly[dir];
          var p2 = poly[(dir + 1) % 6];
          edges.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
        }
      }
    });
    return { tiles: tiles, edges: edges };
  }

  function projectNetwork(tilesByKey) {
    function mapLine(item) {
      var pts = [];
      for (var i = 0; i < item.points.length; i++) {
        var q = item.points[i][0];
        var r = item.points[i][1];
        var tile = tilesByKey.get(hexKey(q, r));
        if (!tile) continue;
        pts.push({ q: q, r: r, x: tile.x, y: tile.y });
      }
      return { id: item.id, kind: item.kind || "rail", name: item.name || "", points: pts };
    }
    return {
      railways: OUTSKIRTS_NETWORK.railways.map(mapLine).filter(function (l) {
        return l.points.length >= 2;
      }),
      roads: OUTSKIRTS_NETWORK.roads.map(mapLine).filter(function (l) {
        return l.points.length >= 2;
      })
    };
  }

  function unpackData(raw) {
    var terrains = raw.terrains || [];
    var objectTypes = raw.objectTypes || [];
    var tiles = (raw.tiles || []).map(function (row) {
      return {
        q: row[0],
        r: row[1],
        heightLevel: row[2] || 0,
        terrain: terrains[row[3]] || "grass",
        blocked: row[4] === 1,
        isolated: false
      };
    });
    var tilesByKey = new Map();
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    var minH = Infinity;
    var maxH = -Infinity;
    var blockedCount = 0;

    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      var p = heightPixelY(t.q, t.r, t.heightLevel);
      t.x = p.x;
      t.y = p.y;
      if (t.blocked) blockedCount++;
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
      if (t.heightLevel < minH) minH = t.heightLevel;
      if (t.heightLevel > maxH) maxH = t.heightLevel;
      tilesByKey.set(hexKey(t.q, t.r), t);
    }

    var reachableSet = computeMainReachableSet(tiles, tilesByKey);
    var isolatedCount = 0;
    for (var ti = 0; ti < tiles.length; ti++) {
      var tt = tiles[ti];
      if (!tt.blocked && !reachableSet.has(hexKey(tt.q, tt.r))) {
        tt.isolated = true;
        isolatedCount++;
      }
    }

    var landmarks = (raw.landmarks || []).map(function (lm) {
      var p = hexToPixel(lm.q, lm.r, tilesByKey);
      var tile = tilesByKey.get(hexKey(lm.q, lm.r));
      return {
        id: lm.id,
        name: lm.name,
        q: lm.q,
        r: lm.r,
        heightLevel: tile ? tile.heightLevel : lm.h || 0,
        dy: lm.dy || -42,
        x: p.x,
        y: p.y
      };
    });

    var extraPois = EXTRA_POIS.filter(function (poi) {
      return tilesByKey.has(hexKey(poi.q, poi.r));
    }).map(function (poi) {
      var p = hexToPixel(poi.q, poi.r, tilesByKey);
      return {
        id: poi.id,
        name: poi.name,
        tag: poi.tag,
        q: poi.q,
        r: poi.r,
        heightLevel: p.heightLevel,
        x: p.x,
        y: p.y
      };
    });

    var activitiesByKey = new Map();
    var counts = { boss: 0, stash: 0, anomaly: 0, faction: 0 };
    var activities = (raw.activities || []).map(function (row, idx) {
      var kind = row[0];
      var q = row[1];
      var r = row[2];
      var objectType = row[3] >= 0 ? objectTypes[row[3]] || null : null;
      var p = hexToPixel(q, r, tilesByKey);
      var near = findNearestLandmark(q, r, landmarks);
      var act = {
        id: "act-" + (idx + 1),
        kind: kind,
        q: q,
        r: r,
        objectType: objectType,
        heightLevel: p.heightLevel,
        x: p.x,
        y: p.y,
        nearestLandmark: near ? near.landmark.name : "",
        nearestDistance: near ? near.distance : 0
      };
      if (Object.prototype.hasOwnProperty.call(counts, kind)) counts[kind]++;
      activitiesByKey.set(hexKey(q, r), act);
      return act;
    });

    var pad = HEX_BASE_R * CAL.scale;
    return {
      version: raw.version || 7,
      radius: raw.radius || 35,
      tiles: tiles,
      tilesByKey: tilesByKey,
      reachableSet: reachableSet,
      blockedCount: blockedCount,
      isolatedCount: isolatedCount,
      hitTiles: buildHitList(tiles, tilesByKey),
      cliffEdges: buildCliffEdges(tiles, tilesByKey),
      network: projectNetwork(tilesByKey),
      bounds: {
        minX: Number.isFinite(minX) ? minX - pad : 0,
        maxX: Number.isFinite(maxX) ? maxX + pad : MAP_WIDTH,
        minY: Number.isFinite(minY) ? minY - pad : MAP_CROP_TOP,
        maxY: Number.isFinite(maxY) ? maxY + pad : MAP_HEIGHT
      },
      heightRange: {
        min: Number.isFinite(minH) ? minH : 0,
        max: Number.isFinite(maxH) ? maxH : 0
      },
      activities: activities,
      activitiesByKey: activitiesByKey,
      activityCounts: counts,
      landmarks: landmarks,
      extraPois: extraPois
    };
  }

  function findNearestActivities(fromCoord, activities, tilesByKey, opts) {
    var o = opts || {};
    var distMap = o.distMap || computeDistanceField(fromCoord, tilesByKey);
    var excludeSelf = o.excludeSelf === true;
    var stopAdjacent = o.stopAdjacent === true;
    var stepReserve = clampStepReserve(o.stepReserve || 0);
    var byKind = {};
    var all = [];

    for (var i = 0; i < (activities || []).length; i++) {
      var a = activities[i];
      if (excludeSelf && fromCoord && a.q === fromCoord.q && a.r === fromCoord.r) continue;
      if (o.kinds && o.kinds[a.kind] === false) continue;
      if (o.skipChecked && o.checkedSet && o.checkedSet.has(hexKey(a.q, a.r))) continue;
      var k = hexKey(a.q, a.r);
      var straight = fromCoord ? hexDistance(fromCoord, a) : 0;
      var steps = null;
      var stopCell = null;
      var exactSteps = distMap.has(k) ? distMap.get(k) : null;

      if (stopAdjacent) {
        if (fromCoord && straight <= 1) {
          steps = 0;
          stopCell = { q: fromCoord.q, r: fromCoord.r };
        } else {
          for (var d = 0; d < NEIGHBORS.length; d++) {
            var nq = a.q + NEIGHBORS[d][0];
            var nr = a.r + NEIGHBORS[d][1];
            var nk = hexKey(nq, nr);
            var nd = distMap.get(nk);
            if (nd !== undefined && (steps === null || nd < steps)) {
              steps = nd;
              stopCell = { q: nq, r: nr };
            }
          }
        }
      } else {
        steps = exactSteps;
        if (steps !== null) stopCell = { q: a.q, r: a.r };
      }

      var reachable = steps !== null;
      var effSteps = reachable ? steps : straight;
      var travel = estimateTravel(effSteps, stepReserve);
      var savedByCliff = stopAdjacent && reachable && exactSteps !== null ? Math.max(0, exactSteps - steps - 1) : 0;
      var entry = {
        activity: a,
        reachable: reachable,
        steps: effSteps,
        minutes: effSteps * MINUTES_PER_HEX,
        waitMinutes: travel.waitMinutes,
        instantSteps: travel.instantSteps,
        noWait: reachable && travel.noWait,
        stopCell: stopCell,
        stoppedAdjacent: stopAdjacent,
        alreadyAdjacent: stopAdjacent && reachable && steps === 0,
        savedByCliff: savedByCliff,
        straightDistance: straight
      };
      all.push(entry);
    }

    all.sort(function (x, y) {
      if (x.reachable !== y.reachable) return x.reachable ? -1 : 1;
      if (x.steps !== y.steps) return x.steps - y.steps;
      return x.straightDistance - y.straightDistance;
    });

    for (var j = 0; j < all.length; j++) {
      var kind = all[j].activity.kind;
      if (!byKind[kind]) byKind[kind] = all[j];
    }

    return { all: all, byKind: byKind, distMap: distMap };
  }

  function buildPathStats(path) {
    var gain = 0;
    var drop = 0;
    for (var p = 1; p < path.length; p++) {
      var dh = path[p].heightLevel - path[p - 1].heightLevel;
      if (dh > 0) gain += dh;
      else if (dh < 0) drop += -dh;
    }
    return { gain: gain, drop: drop };
  }

  /* Поиск кратчайшего пути до ближайшего соседнего гекса (G === 1) как в Ri клиента игры */
  function findAdjacentRouteSegment(fromCoord, toCoord, tilesByKey) {
    var straight = hexDistance(fromCoord, toCoord);
    var fromKey = hexKey(fromCoord.q, fromCoord.r);
    var toKey = hexKey(toCoord.q, toCoord.r);
    var start = tilesByKey.get(fromKey);
    var goal = tilesByKey.get(toKey);

    if (!start || !goal) {
      return {
        from: fromCoord,
        to: toCoord,
        targetCell: toCoord,
        stopCell: null,
        stoppedAdjacent: true,
        reachable: false,
        reason: "missing_tile",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }
    if (start.blocked === true) {
      return {
        from: fromCoord,
        to: toCoord,
        targetCell: toCoord,
        stopCell: null,
        stoppedAdjacent: true,
        reachable: false,
        reason: "start_blocked",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }
    if (start.isolated === true) {
      return {
        from: fromCoord,
        to: toCoord,
        targetCell: toCoord,
        stopCell: null,
        stoppedAdjacent: true,
        reachable: false,
        reason: "start_isolated",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }

    /* Уже на самой клетке или рядом (G <= 1) - без переходов */
    if (straight <= 1) {
      var exactCheck =
        fromKey === toKey ? { reachable: true, steps: 0 } : findRouteSegment(fromCoord, toCoord, tilesByKey);
      var cliffSaved = exactCheck.reachable ? Math.max(0, exactCheck.steps - 1) : 0;
      return {
        from: fromCoord,
        to: { q: start.q, r: start.r },
        targetCell: { q: goal.q, r: goal.r },
        stopCell: { q: start.q, r: start.r },
        stoppedAdjacent: true,
        alreadyAdjacent: true,
        savedSteps: exactCheck.reachable ? exactCheck.steps : 0,
        cliffSavedSteps: cliffSaved,
        reachable: true,
        path: [{ q: start.q, r: start.r, heightLevel: start.heightLevel, terrain: start.terrain }],
        steps: 0,
        minutes: 0,
        straightDistance: 0,
        elevationGain: 0,
        elevationDrop: 0
      };
    }

    /* BFS (как Li в клиенте игры): останавливается на первом достижимом соседе с G(cell, goal) === 1 */
    var parents = new Map([[fromKey, null]]);
    var queue = [start];
    var head = 0;
    var stopTile = null;

    while (head < queue.length) {
      var cur = queue[head++];
      if (hexDistance(cur, goal) === 1) {
        stopTile = cur;
        break;
      }
      for (var d = 0; d < NEIGHBORS.length; d++) {
        var nq = cur.q + NEIGHBORS[d][0];
        var nr = cur.r + NEIGHBORS[d][1];
        var nk = hexKey(nq, nr);
        if (parents.has(nk)) continue;
        var nb = tilesByKey.get(nk);
        if (!canStep(cur, nb)) continue;
        parents.set(nk, hexKey(cur.q, cur.r));
        queue.push(nb);
      }
    }

    if (!stopTile) {
      return {
        from: fromCoord,
        to: toCoord,
        targetCell: { q: goal.q, r: goal.r },
        stopCell: null,
        stoppedAdjacent: true,
        reachable: false,
        reason: "no_adjacent_path",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: Math.max(0, straight - 1)
      };
    }

    var rev = [];
    var cursor = hexKey(stopTile.q, stopTile.r);
    while (cursor !== null && cursor !== undefined) {
      var st = tilesByKey.get(cursor);
      if (!st) break;
      rev.push({ q: st.q, r: st.r, heightLevel: st.heightLevel, terrain: st.terrain });
      cursor = parents.get(cursor);
    }
    var path = rev.reverse();
    var stats = buildPathStats(path);
    var steps = path.length - 1;
    var exactSeg = !goal.blocked && !goal.isolated ? findRouteSegment(fromCoord, toCoord, tilesByKey) : null;
    var saved = exactSeg && exactSeg.reachable ? Math.max(0, exactSeg.steps - steps) : 0;
    var cliffSavedSteps = saved > 1 ? saved - 1 : 0;

    return {
      from: fromCoord,
      to: { q: stopTile.q, r: stopTile.r },
      targetCell: { q: goal.q, r: goal.r },
      stopCell: { q: stopTile.q, r: stopTile.r },
      stoppedAdjacent: true,
      alreadyAdjacent: false,
      savedSteps: saved,
      cliffSavedSteps: cliffSavedSteps,
      reachable: true,
      path: path,
      steps: steps,
      minutes: steps * MINUTES_PER_HEX,
      straightDistance: hexDistance(fromCoord, stopTile),
      elevationGain: stats.gain,
      elevationDrop: stats.drop
    };
  }

  function findRouteSegment(fromCoord, toCoord, tilesByKey, opts) {
    if (opts && opts.stopAdjacent === true) {
      return findAdjacentRouteSegment(fromCoord, toCoord, tilesByKey);
    }
    var straight = hexDistance(fromCoord, toCoord);
    var fromKey = hexKey(fromCoord.q, fromCoord.r);
    var toKey = hexKey(toCoord.q, toCoord.r);
    var start = tilesByKey.get(fromKey);
    var goal = tilesByKey.get(toKey);

    if (!start || !goal) {
      return {
        from: fromCoord,
        to: toCoord,
        reachable: false,
        reason: "missing_tile",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }
    if (start.blocked === true) {
      return {
        from: fromCoord,
        to: toCoord,
        reachable: false,
        reason: "start_blocked",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }
    if (start.isolated === true) {
      return {
        from: fromCoord,
        to: toCoord,
        reachable: false,
        reason: "start_isolated",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }
    if (goal.blocked === true) {
      return {
        from: fromCoord,
        to: toCoord,
        reachable: false,
        reason: "destination_blocked",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }
    if (goal.isolated === true) {
      return {
        from: fromCoord,
        to: toCoord,
        reachable: false,
        reason: "destination_isolated",
        path: [],
        steps: 0,
        minutes: 0,
        straightDistance: straight
      };
    }
    if (fromKey === toKey) {
      return {
        from: fromCoord,
        to: toCoord,
        targetCell: { q: goal.q, r: goal.r },
        stopCell: { q: start.q, r: start.r },
        stoppedAdjacent: false,
        reachable: true,
        path: [{ q: start.q, r: start.r, heightLevel: start.heightLevel, terrain: start.terrain }],
        steps: 0,
        minutes: 0,
        straightDistance: 0,
        elevationGain: 0,
        elevationDrop: 0
      };
    }

    var gScore = new Map([[fromKey, 0]]);
    var cameFrom = new Map();
    var closed = new Set();
    var dx = toCoord.q + toCoord.r - (fromCoord.q + fromCoord.r);
    var dy = toCoord.r - toCoord.q - (fromCoord.r - fromCoord.q);
    var open = [{ key: fromKey, tile: start, g: 0, f: straight }];

    while (open.length > 0) {
      var bestIdx = 0;
      for (var i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      var cur = open[bestIdx];
      open[bestIdx] = open[open.length - 1];
      open.pop();

      if (closed.has(cur.key)) continue;
      closed.add(cur.key);

      if (cur.key === toKey) {
        var rev = [];
        var stepKey = toKey;
        while (stepKey !== undefined) {
          var st = tilesByKey.get(stepKey);
          if (!st) break;
          rev.push({ q: st.q, r: st.r, heightLevel: st.heightLevel, terrain: st.terrain });
          stepKey = cameFrom.get(stepKey);
        }
        var path = rev.reverse();
        var stats = buildPathStats(path);
        var steps = path.length - 1;
        return {
          from: fromCoord,
          to: toCoord,
          targetCell: { q: goal.q, r: goal.r },
          stopCell: { q: goal.q, r: goal.r },
          stoppedAdjacent: false,
          reachable: true,
          path: path,
          steps: steps,
          minutes: steps * MINUTES_PER_HEX,
          straightDistance: straight,
          elevationGain: stats.gain,
          elevationDrop: stats.drop
        };
      }

      for (var d = 0; d < NEIGHBORS.length; d++) {
        var nq = cur.tile.q + NEIGHBORS[d][0];
        var nr = cur.tile.r + NEIGHBORS[d][1];
        var nKey = hexKey(nq, nr);
        if (closed.has(nKey)) continue;
        var nextTile = tilesByKey.get(nKey);
        if (!canStep(cur.tile, nextTile)) continue;
        var tentativeG = cur.g + 1;
        var prevG = gScore.get(nKey);
        if (prevG !== undefined && tentativeG >= prevG) continue;
        gScore.set(nKey, tentativeG);
        cameFrom.set(nKey, cur.key);
        var hDist = hexDistance({ q: nq, r: nr }, toCoord);
        var ux = nq + nr - (fromCoord.q + fromCoord.r);
        var uy = nr - nq - (fromCoord.r - fromCoord.q);
        var cross = Math.abs(ux * dy - dx * uy);
        var f = tentativeG + hDist + Math.min(cross * 1e-5, 0.01);
        open.push({ key: nKey, tile: nextTile, g: tentativeG, f: f });
      }
    }

    return {
      from: fromCoord,
      to: toCoord,
      reachable: false,
      reason: "no_path",
      path: [],
      steps: 0,
      minutes: 0,
      straightDistance: straight
    };
  }

  function computeRoute(waypoints, tilesByKey, opts) {
    var o = opts || {};
    var reserve = clampStepReserve(o.stepReserve || 0);
    var stopAdjacentToActivity = o.stopAdjacentToActivity === true;
    var activitiesByKey = o.activitiesByKey || null;

    if (!waypoints || waypoints.length === 0) {
      return {
        waypoints: [],
        legs: [],
        combinedPath: [],
        totalSteps: 0,
        totalMinutes: 0,
        travel: estimateTravel(0, reserve),
        straightDistance: 0,
        detourSteps: 0,
        elevationGain: 0,
        elevationDrop: 0,
        allReachable: false,
        firstFailureReason: null
      };
    }
    if (waypoints.length === 1) {
      return {
        waypoints: waypoints.slice(),
        legs: [],
        combinedPath: [waypoints[0]],
        totalSteps: 0,
        totalMinutes: 0,
        travel: estimateTravel(0, reserve),
        straightDistance: 0,
        detourSteps: 0,
        elevationGain: 0,
        elevationDrop: 0,
        allReachable: true,
        firstFailureReason: null
      };
    }

    var legs = [];
    var combined = [];
    var totalSteps = 0;
    var totalMinutes = 0;
    var straightSum = 0;
    var gain = 0;
    var drop = 0;
    var allReachable = true;
    var firstFail = null;
    var curOrigin = waypoints[0];

    for (var i = 0; i < waypoints.length - 1; i++) {
      var target = waypoints[i + 1];
      var isActTarget = Boolean(
        stopAdjacentToActivity && activitiesByKey && activitiesByKey.has(hexKey(target.q, target.r))
      );
      var seg = findRouteSegment(curOrigin, target, tilesByKey, { stopAdjacent: isActTarget });
      legs.push(seg);
      straightSum += seg.straightDistance;
      if (seg.reachable) {
        totalSteps += seg.steps;
        totalMinutes += seg.minutes;
        gain += seg.elevationGain || 0;
        drop += seg.elevationDrop || 0;
        curOrigin = seg.stopCell || target;
        if (allReachable) {
          if (combined.length === 0) combined = combined.concat(seg.path);
          else combined = combined.concat(seg.path.slice(1));
        }
      } else {
        if (allReachable) firstFail = seg.reason;
        allReachable = false;
        curOrigin = target;
      }
    }

    return {
      waypoints: waypoints.slice(),
      legs: legs,
      combinedPath: combined,
      totalSteps: totalSteps,
      totalMinutes: totalMinutes,
      travel: estimateTravel(totalSteps, reserve),
      straightDistance: straightSum,
      detourSteps: allReachable ? Math.max(0, totalSteps - straightSum) : 0,
      elevationGain: gain,
      elevationDrop: drop,
      allReachable: allReachable,
      firstFailureReason: firstFail
    };
  }

  function routeFailureText(reason) {
    switch (reason) {
      case "start_blocked":
        return "Стартовая клетка непроходима.";
      case "start_isolated":
        return "Стартовая клетка изолирована обрывами |Δh| > 1.";
      case "destination_blocked":
        return "Конечная клетка непроходима.";
      case "destination_isolated":
        return "Конечная клетка изолирована обрывами |Δh| > 1.";
      case "no_adjacent_path":
        return "Нет пути к соседним клеткам выбранной активности.";
      case "missing_tile":
        return "Одна из точек находится за пределами карты.";
      case "no_path":
      default:
        return "Нет проходимого пути: мешают препятствия или перепад рельефа > 1 уровня за шаг.";
    }
  }

  function filterActivities(activities, opts) {
    var o = opts || {};
    if (o.showActivities === false) return [];
    var kinds = o.kinds;
    var q = String(o.query || "")
      .trim()
      .toLowerCase();
    var coordQuery = parseCoordInput(q);
    return (activities || []).filter(function (a) {
      if (kinds && kinds[a.kind] === false) return false;
      if (o.hideChecked && o.checkedSet && o.checkedSet.has(hexKey(a.q, a.r))) return false;
      if (!q) return true;
      if (coordQuery && a.q === coordQuery.q && a.r === coordQuery.r) return true;
      var meta = ACTIVITY_META[a.kind];
      var lbl = meta ? meta.label.toLowerCase() : "";
      var ot = a.objectType ? objectTypeLabel(a.objectType).toLowerCase() : "";
      var lm = (a.nearestLandmark || "").toLowerCase();
      var coordStr = a.q + ", " + a.r;
      var coordCompact = a.q + "," + a.r;
      return (
        lbl.indexOf(q) >= 0 ||
        ot.indexOf(q) >= 0 ||
        lm.indexOf(q) >= 0 ||
        coordStr.indexOf(q) >= 0 ||
        coordCompact.indexOf(q) >= 0
      );
    });
  }

  function parseMapHash(hash) {
    var raw = String(hash || "")
      .replace(/^#/, "")
      .trim();
    if (!raw || (raw.indexOf("hex=") < 0 && raw.indexOf("route=") < 0 && raw.indexOf("steps=") < 0)) return null;
    var out = { hex: null, route: [], stepReserve: null };
    var parts = raw.split("&");
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      if (eq < 0) continue;
      var key = parts[i].slice(0, eq);
      var val = decodeURIComponent(parts[i].slice(eq + 1));
      if (key === "hex") {
        var c = parseCoordInput(val);
        if (c) out.hex = c;
      } else if (key === "route") {
        var stops = val.split(";");
        for (var j = 0; j < stops.length && out.route.length < WAYPOINT_LETTERS.length; j++) {
          var wp = parseCoordInput(stops[j]);
          if (wp) out.route.push(wp);
        }
      } else if (key === "steps") {
        var n = Number(val);
        if (Number.isInteger(n) && n >= 0 && n <= MAX_STEP_RESERVE) out.stepReserve = n;
      }
    }
    return out.hex || out.route.length || out.stepReserve !== null ? out : null;
  }

  function formatMapHash(opts) {
    var o = opts || {};
    var parts = [];
    if (o.hex && Number.isInteger(o.hex.q) && Number.isInteger(o.hex.r)) {
      parts.push("hex=" + o.hex.q + "," + o.hex.r);
    }
    if (o.route && o.route.length) {
      var list = o.route
        .filter(function (p) {
          return p && Number.isInteger(p.q) && Number.isInteger(p.r);
        })
        .slice(0, WAYPOINT_LETTERS.length)
        .map(function (p) {
          return p.q + "," + p.r;
        });
      if (list.length) parts.push("route=" + list.join(";"));
    }
    if (Number.isInteger(o.stepReserve) && o.stepReserve > 0 && o.stepReserve <= MAX_STEP_RESERVE) {
      parts.push("steps=" + o.stepReserve);
    }
    return parts.length ? "#" + parts.join("&") : "";
  }

  var api = {
    MAP_WIDTH: MAP_WIDTH,
    MAP_HEIGHT: MAP_HEIGHT,
    MAP_CROP_TOP: MAP_CROP_TOP,
    MAP_CROP_TOP_IMG_RATIO: MAP_CROP_TOP_IMG_RATIO,
    MINUTES_PER_HEX: MINUTES_PER_HEX,
    MAX_STEP_RESERVE: MAX_STEP_RESERVE,
    CAL: CAL,
    WAYPOINT_LETTERS: WAYPOINT_LETTERS,
    TERRAIN_LABELS: TERRAIN_LABELS,
    TERRAIN_COLORS: TERRAIN_COLORS,
    OBJECT_TYPE_LABELS: OBJECT_TYPE_LABELS,
    ACTIVITY_META: ACTIVITY_META,
    STALKER_HELP_META: STALKER_HELP_META,
    FUTURE_ZONES: FUTURE_ZONES,
    ACTIVITY_KINDS: ACTIVITY_KINDS,
    OUTSKIRTS_NETWORK: OUTSKIRTS_NETWORK,
    EXTRA_POIS: EXTRA_POIS,
    hexKey: hexKey,
    hexDistance: hexDistance,
    parseCoordInput: parseCoordInput,
    formatMinutes: formatMinutes,
    formatWaitMinutes: formatWaitMinutes,
    clampStepReserve: clampStepReserve,
    estimateTravel: estimateTravel,
    formatArrivalTime: formatArrivalTime,
    pluralHexes: pluralHexes,
    terrainLabel: terrainLabel,
    terrainColor: terrainColor,
    objectTypeLabel: objectTypeLabel,
    waypointLetter: waypointLetter,
    hexToPixel: hexToPixel,
    hexPolygon: hexPolygon,
    pickHexAtPixel: pickHexAtPixel,
    findNearestLandmark: findNearestLandmark,
    buildCliffEdges: buildCliffEdges,
    countPassableNeighbors: countPassableNeighbors,
    getInteractionNeighbors: getInteractionNeighbors,
    buildReachableZoneBoundary: buildReachableZoneBoundary,
    unpackData: unpackData,
    canStep: canStep,
    computeDistanceField: computeDistanceField,
    findNearestActivities: findNearestActivities,
    findRouteSegment: findRouteSegment,
    computeRoute: computeRoute,
    routeFailureText: routeFailureText,
    filterActivities: filterActivities,
    parseMapHash: parseMapHash,
    formatMapHash: formatMapHash
  };

  root.ZoneMapCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
