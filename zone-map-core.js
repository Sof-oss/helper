/* Чистая логика карты Зоны: геометрия гексов, рельеф, обрывы, поиск пути (10 мин/гекс) и фильтр активностей. */
(function (root) {
  "use strict";

  var MAP_WIDTH = 3389;
  var MAP_HEIGHT = 4589;
  var MAP_CROP_TOP_IMG_RATIO = 92 / 2979;
  var MAP_CROP_TOP = Math.round(MAP_HEIGHT * MAP_CROP_TOP_IMG_RATIO);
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
      fillRgba: "rgba(226, 85, 78, 0.24)"
    },
    stash: {
      key: "stash",
      label: "Тайник",
      pluralLabel: "Тайники",
      shortLabel: "Тайники",
      color: "#b474eb",
      coordColor: "#d3aaf7",
      fillRgba: "rgba(180, 116, 235, 0.24)"
    },
    anomaly: {
      key: "anomaly",
      label: "Аномалия",
      pluralLabel: "Аномалии",
      shortLabel: "Аномалии",
      color: "#f0a236",
      coordColor: "#ffd085",
      fillRgba: "rgba(240, 162, 54, 0.24)"
    },
    faction: {
      key: "faction",
      label: "Точка группировок",
      pluralLabel: "Точки группировок",
      shortLabel: "Точки групп",
      color: "#5bc2e7",
      coordColor: "#99dff8",
      fillRgba: "rgba(91, 194, 231, 0.24)"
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
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    var minH = Infinity;
    var maxH = -Infinity;

    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      var p = heightPixelY(t.q, t.r, t.heightLevel);
      t.x = p.x;
      t.y = p.y;
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
      if (t.heightLevel < minH) minH = t.heightLevel;
      if (t.heightLevel > maxH) maxH = t.heightLevel;
      tilesByKey.set(hexKey(t.q, t.r), t);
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
      hitTiles: buildHitList(tiles),
      cliffEdges: buildCliffEdges(tiles, tilesByKey),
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
      landmarks: landmarks
    };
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

  function findNearestActivities(fromCoord, activities, tilesByKey, opts) {
    var o = opts || {};
    var distMap = o.distMap || computeDistanceField(fromCoord, tilesByKey);
    var excludeSelf = o.excludeSelf === true;
    var byKind = {};
    var all = [];

    for (var i = 0; i < (activities || []).length; i++) {
      var a = activities[i];
      if (excludeSelf && fromCoord && a.q === fromCoord.q && a.r === fromCoord.r) continue;
      if (o.kinds && o.kinds[a.kind] === false) continue;
      if (o.skipChecked && o.checkedSet && o.checkedSet.has(hexKey(a.q, a.r))) continue;
      var k = hexKey(a.q, a.r);
      var steps = distMap.has(k) ? distMap.get(k) : null;
      var straight = fromCoord ? hexDistance(fromCoord, a) : 0;
      var entry = {
        activity: a,
        reachable: steps !== null,
        steps: steps !== null ? steps : straight,
        minutes: steps !== null ? steps * MINUTES_PER_HEX : straight * MINUTES_PER_HEX,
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
    if (!raw || (raw.indexOf("hex=") < 0 && raw.indexOf("route=") < 0)) return null;
    var out = { hex: null, route: [] };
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
      }
    }
    return out.hex || out.route.length ? out : null;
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
    return parts.length ? "#" + parts.join("&") : "";
  }

  var api = {
    MAP_WIDTH: MAP_WIDTH,
    MAP_HEIGHT: MAP_HEIGHT,
    MAP_CROP_TOP: MAP_CROP_TOP,
    MAP_CROP_TOP_IMG_RATIO: MAP_CROP_TOP_IMG_RATIO,
    MINUTES_PER_HEX: MINUTES_PER_HEX,
    CAL: CAL,
    WAYPOINT_LETTERS: WAYPOINT_LETTERS,
    TERRAIN_LABELS: TERRAIN_LABELS,
    TERRAIN_COLORS: TERRAIN_COLORS,
    OBJECT_TYPE_LABELS: OBJECT_TYPE_LABELS,
    ACTIVITY_META: ACTIVITY_META,
    ACTIVITY_KINDS: ACTIVITY_KINDS,
    hexKey: hexKey,
    hexDistance: hexDistance,
    parseCoordInput: parseCoordInput,
    formatMinutes: formatMinutes,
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
