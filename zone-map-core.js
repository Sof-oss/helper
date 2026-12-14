/* Чистая логика карты Зоны: геометрия гексов, рельеф, поиск пути (10 мин/гекс) и фильтр активностей. */
(function (root) {
  "use strict";

  var MAP_WIDTH = 3389;
  var MAP_HEIGHT = 4589;
  var MINUTES_PER_HEX = 10;
  var HEX_BASE_R = 62;
  var G0 = (HEX_BASE_R * Math.sqrt(3)) / 2;
  var KI = G0 * 0.9;
  var CAL = { scale: 0.7, offsetX: 1531.5, offsetY: 2363.7 };
  var HEIGHT_PX_V7 = 15;
  var NEIGHBORS = [
    [1, -1],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1]
  ];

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
      color: "#d4524c",
      coordColor: "#f28781",
      fillRgba: "rgba(212, 82, 76, 0.22)"
    },
    stash: {
      key: "stash",
      label: "Тайник",
      pluralLabel: "Тайники",
      color: "#a66ad4",
      coordColor: "#c69ef0",
      fillRgba: "rgba(166, 106, 212, 0.22)"
    },
    anomaly: {
      key: "anomaly",
      label: "Аномалия",
      pluralLabel: "Аномалии",
      color: "#d4524c",
      coordColor: "#f28781",
      fillRgba: "rgba(212, 82, 76, 0.22)"
    },
    faction: {
      key: "faction",
      label: "Точка группировок",
      pluralLabel: "Точки группировок",
      color: "#76a9c5",
      coordColor: "#92c5e2",
      fillRgba: "rgba(118, 169, 197, 0.22)"
    }
  };

  var ACTIVITY_KINDS = ["boss", "stash", "anomaly", "faction"];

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

  function objectTypeLabel(ot) {
    return OBJECT_TYPE_LABELS[ot] || "";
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

  function pointInHex(px, py, cx, cy) {
    var u = HEX_BASE_R * CAL.scale;
    var n = KI * CAL.scale;
    var dx = Math.abs(px - cx);
    var dy = Math.abs(py - cy);
    if (dy > n || dx > u) return false;
    return n * dx + (u / 2) * dy <= u * n + 1e-6;
  }

  function buildHitList(tiles) {
    var list = tiles.map(function (tile) {
      var pos = heightPixelY(tile.q, tile.r, tile.heightLevel);
      return { tile: tile, x: pos.x, y: pos.y };
    });
    /* верхние по высоте и южные (передний план) проверяются первыми */
    list.sort(function (a, b) {
      var ay = a.tile.r - a.tile.q;
      var by = b.tile.r - b.tile.q;
      return by !== ay ? by - ay : b.tile.heightLevel - a.tile.heightLevel;
    });
    return list;
  }

  function pickHexAtPixel(px, py, hitTiles) {
    if (!hitTiles || !hitTiles.length) return null;
    var u = HEX_BASE_R * CAL.scale;
    var n = KI * CAL.scale;
    for (var i = 0; i < hitTiles.length; i++) {
      var h = hitTiles[i];
      if (Math.abs(px - h.x) <= u && Math.abs(py - h.y) <= n && pointInHex(px, py, h.x, h.y)) {
        return h;
      }
    }
    var best = null;
    var bestD2 = u * 0.92 * (u * 0.92);
    for (var j = 0; j < hitTiles.length; j++) {
      var t = hitTiles[j];
      var dx = px - t.x;
      var dy = py - t.y;
      var d2 = dx * dx + dy * dy;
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

  function unpackData(raw) {
    var terrains = raw.terrains || [];
    var objectTypes = raw.objectTypes || [];
    var tiles = (raw.tiles || []).map(function (row) {
      return {
        q: row[0],
        r: row[1],
        heightLevel: row[2] || 0,
        terrain: terrains[row[3]] || "grass",
        blocked: row[4] === 1
      };
    });
    var tilesByKey = new Map();
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      var p = heightPixelY(t.q, t.r, t.heightLevel);
      t.x = p.x;
      t.y = p.y;
      tilesByKey.set(hexKey(t.q, t.r), t);
    }

    var landmarks = (raw.landmarks || []).map(function (lm) {
      var p = hexToPixel(lm.q, lm.r, tilesByKey);
      return {
        id: lm.id,
        name: lm.name,
        q: lm.q,
        r: lm.r,
        heightLevel: tilesByKey.get(hexKey(lm.q, lm.r)) ? tilesByKey.get(hexKey(lm.q, lm.r)).heightLevel : lm.h || 0,
        dy: lm.dy || -42,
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

    return {
      version: raw.version || 7,
      radius: raw.radius || 35,
      tiles: tiles,
      tilesByKey: tilesByKey,
      hitTiles: buildHitList(tiles),
      activities: activities,
      activitiesByKey: activitiesByKey,
      activityCounts: counts,
      landmarks: landmarks
    };
  }

  function canStep(fromTile, toTile) {
    if (!fromTile || !toTile) return false;
    if (toTile.blocked === true) return false;
    return Math.abs(toTile.heightLevel - fromTile.heightLevel) <= 1;
  }

  function findRouteSegment(fromCoord, toCoord, tilesByKey) {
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
    if (fromKey === toKey) {
      return {
        from: fromCoord,
        to: toCoord,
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
        var gain = 0;
        var drop = 0;
        for (var p = 1; p < path.length; p++) {
          var dh = path[p].heightLevel - path[p - 1].heightLevel;
          if (dh > 0) gain += dh;
          else if (dh < 0) drop += -dh;
        }
        var steps = path.length - 1;
        return {
          from: fromCoord,
          to: toCoord,
          reachable: true,
          path: path,
          steps: steps,
          minutes: steps * MINUTES_PER_HEX,
          straightDistance: straight,
          elevationGain: gain,
          elevationDrop: drop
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

  function computeRoute(waypoints, tilesByKey) {
    if (!waypoints || waypoints.length === 0) {
      return {
        waypoints: [],
        legs: [],
        combinedPath: [],
        totalSteps: 0,
        totalMinutes: 0,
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

    for (var i = 0; i < waypoints.length - 1; i++) {
      var seg = findRouteSegment(waypoints[i], waypoints[i + 1], tilesByKey);
      legs.push(seg);
      straightSum += seg.straightDistance;
      if (seg.reachable) {
        totalSteps += seg.steps;
        totalMinutes += seg.minutes;
        gain += seg.elevationGain || 0;
        drop += seg.elevationDrop || 0;
        if (allReachable) {
          if (combined.length === 0) combined = combined.concat(seg.path);
          else combined = combined.concat(seg.path.slice(1));
        }
      } else {
        if (allReachable) firstFail = seg.reason;
        allReachable = false;
      }
    }

    return {
      waypoints: waypoints.slice(),
      legs: legs,
      combinedPath: combined,
      totalSteps: totalSteps,
      totalMinutes: totalMinutes,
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
      case "destination_blocked":
        return "Конечная клетка непроходима.";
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

  var api = {
    MAP_WIDTH: MAP_WIDTH,
    MAP_HEIGHT: MAP_HEIGHT,
    MINUTES_PER_HEX: MINUTES_PER_HEX,
    CAL: CAL,
    TERRAIN_LABELS: TERRAIN_LABELS,
    OBJECT_TYPE_LABELS: OBJECT_TYPE_LABELS,
    ACTIVITY_META: ACTIVITY_META,
    ACTIVITY_KINDS: ACTIVITY_KINDS,
    hexKey: hexKey,
    hexDistance: hexDistance,
    parseCoordInput: parseCoordInput,
    formatMinutes: formatMinutes,
    pluralHexes: pluralHexes,
    terrainLabel: terrainLabel,
    objectTypeLabel: objectTypeLabel,
    hexToPixel: hexToPixel,
    hexPolygon: hexPolygon,
    pickHexAtPixel: pickHexAtPixel,
    findNearestLandmark: findNearestLandmark,
    unpackData: unpackData,
    canStep: canStep,
    findRouteSegment: findRouteSegment,
    computeRoute: computeRoute,
    routeFailureText: routeFailureText,
    filterActivities: filterActivities
  };

  root.ZoneMapCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
