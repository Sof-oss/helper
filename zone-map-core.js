/* Расчёты карты Зоны: клетки, высоты, путь как в игре, запас ходов, поиск и ссылки. Без DOM: проверяется в test/zone-map.test.mjs. */
(function (root) {
  "use strict";

  const MAP_WIDTH = 3389;
  const MAP_HEIGHT = 4589;
  const MINUTES_PER_HEX = 10;
  const MAX_STEP_RESERVE = 15;
  /* старт и до семи точек: больше за один обход в игре не пройти, а в ссылке старых карт было столько же */
  const MAX_WAYPOINTS = 8;
  const HEX_R = 62;
  const HEX_RY = ((HEX_R * Math.sqrt(3)) / 2) * 0.9;
  /* мир игры -> пиксели карты сайта */
  const CAL = { scale: 0.7, offsetX: 1531.5, offsetY: 2363.7 };
  const LEVEL_PX = 15;
  const EDGE_PX = 8;
  /* порядок соседей как в игре: от него зависит, какой из равных путей выберет сталкер */
  const NEIGHBORS = [
    [1, -1],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1]
  ];
  /* южные грани клетки: левая, средняя, правая */
  const SKIRT_DIRS = [
    [-1, 0],
    [-1, 1],
    [0, 1]
  ];

  const TERRAIN_LABELS = {
    grass: "трава",
    earth: "земля",
    scrub: "кустарник",
    asphalt: "асфальт",
    concrete: "бетон",
    ash: "пепелище"
  };

  /* title - одна точка, plural - кнопка фильтра, hint - что важно знать перед дорогой */
  const ACTIVITY_META = {
    boss: {
      title: "Босс",
      plural: "Боссы",
      color: "#d4524c",
      hint: "Одновременно на карте бывает не больше двух боссов, новый появляется примерно через час. Здесь отмечены все места, где они встречаются."
    },
    stash: {
      title: "Тайник",
      plural: "Тайники",
      color: "#9a5fd0",
      hint: "У каждого игрока открыты три тайника из двадцати, у всех разные. Здесь отмечены все двадцать мест."
    },
    anomaly: {
      title: "Аномалия",
      plural: "Аномалии",
      color: "#d98a1f",
      hint: "Аномалии всегда стоят на одном месте."
    },
    faction: {
      title: "Пост",
      plural: "Посты",
      color: "#3f86b4",
      hint: "Бои за посты начинаются раз в три дня в 18:00 по Москве. Записаться можно на посту или с соседней клетки, нужна группировка. После записи ходить по карте нельзя, пока не отмените её или не закончится бой."
    }
  };
  const ACTIVITY_KINDS = ["boss", "stash", "anomaly", "faction"];
  const OBJECT_TITLES = { springboard_anomaly: "Трамплин", vortex_anomaly: "Воронка" };

  /* «у Вышки», «севернее Вышки»: названия мест в родительном падеже */
  const PLACE_GENITIVE = {
    north_checkpoint: "Северного КПП",
    overturned_truck: "Перевёрнутого грузовика",
    farm: "Фермы",
    tower: "Вышки",
    tunnel: "Тоннеля",
    workshops: "Мастерских",
    burnt_homestead: "Сгоревшей усадьбы",
    hunting_cabin: "Охотничьей избушки",
    bus_stop: "Остановки",
    bunker: "Бункера торговца",
    village: "Деревни",
    south_checkpoint: "Южного КПП",
    "poi-rail-bridge": "ж/д переезда",
    "poi-zil": "ЗИЛа",
    "poi-tractor": "Трактора",
    "poi-campfire": "Костра",
    "poi-btr": "БТР"
  };
  const NEAR_CELLS = 3;

  /* мелкие приметы: в поиске и на карте при приближении */
  const EXTRA_POIS = [
    { id: "poi-rail-bridge", name: "Ж/д переезд", q: -2, r: 4 },
    { id: "poi-zil", name: "ЗИЛ", q: 0, r: 3 },
    { id: "poi-tractor", name: "Трактор", q: -18, r: 13 },
    { id: "poi-campfire", name: "Костёр", q: -6, r: 26 },
    { id: "poi-btr", name: "БТР", q: -30, r: 31 }
  ];

  const hexKey = (q, r) => q + "," + r;

  function hexDistance(a, b) {
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }

  /* «19 -4», «(19, -4)», «19;-4» */
  function parseCoordInput(raw) {
    const m = /^[([]?\s*(-?\d{1,3})\s*[,;\s]\s*(-?\d{1,3})\s*[)\]]?$/.exec(String(raw || "").trim());
    return m ? { q: Number(m[1]), r: Number(m[2]) } : null;
  }

  function formatMinutes(minutes) {
    const t = Math.max(0, Math.round(Number(minutes) || 0));
    const h = Math.floor(t / 60);
    const m = t % 60;
    return [h && h + " ч", (m || !h) && m + " мин"].filter(Boolean).join(" ");
  }

  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
  }
  const pluralCells = n => n + " " + plural(n, "клетка", "клетки", "клеток");

  function clampStepReserve(val) {
    return Math.min(MAX_STEP_RESERVE, Math.max(0, Math.round(Number(val) || 0)));
  }

  /* запас ходов тратится сразу, остальное - по 10 минут за клетку */
  function estimateTravel(steps, reserveSteps) {
    const total = Math.max(0, Math.round(Number(steps) || 0));
    const reserve = clampStepReserve(reserveSteps);
    const instant = Math.min(total, reserve);
    return {
      steps: total,
      instantSteps: instant,
      waitMinutes: (total - instant) * MINUTES_PER_HEX,
      reserveLeft: reserve - instant
    };
  }

  /* «в 14:35», «завтра в 01:20», «2 января в 03:00»: самый длинный обход занимает больше суток */
  function formatArrival(waitMinutes, nowDate) {
    const now = nowDate instanceof Date ? nowDate : new Date();
    const at = new Date(now.getTime() + Math.max(0, waitMinutes) * 60000);
    const time = String(at.getHours()).padStart(2, "0") + ":" + String(at.getMinutes()).padStart(2, "0");
    const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((day(at) - day(now)) / 86400000);
    if (days === 0) return "в " + time;
    if (days === 1) return "завтра в " + time;
    return at.toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) + " в " + time;
  }

  /* ---------- геометрия ---------- */

  function cellCenter(q, r, level) {
    return {
      x: CAL.offsetX + 1.5 * HEX_R * (q + r) * CAL.scale,
      y: CAL.offsetY + (HEX_RY * (r - q) - (level || 0) * LEVEL_PX) * CAL.scale
    };
  }

  function hexPolygon(cx, cy, inset) {
    const r = Math.max(0, HEX_R - (inset || 0)) * CAL.scale;
    const ry = (HEX_RY / HEX_R) * r;
    return [
      { x: cx - r / 2, y: cy - ry },
      { x: cx + r / 2, y: cy - ry },
      { x: cx + r, y: cy },
      { x: cx + r / 2, y: cy + ry },
      { x: cx - r / 2, y: cy + ry },
      { x: cx - r, y: cy }
    ];
  }

  /* Клетки для выбора мышью: передние раньше задних, у каждой известна высота видимого склона под ней */
  function buildHitList(tiles, tilesByKey) {
    return tiles
      .map(tile => {
        const h = tile.heightLevel * LEVEL_PX;
        const [left, center, right] = SKIRT_DIRS.map(([dq, dr]) => {
          const nb = tilesByKey.get(hexKey(tile.q + dq, tile.r + dr));
          return (nb ? Math.max(0, h - nb.heightLevel * LEVEL_PX) : EDGE_PX + Math.max(0, h)) * CAL.scale;
        });
        return { tile, x: tile.x, y: tile.y, left, center, right };
      })
      .sort((a, b) => b.tile.r - b.tile.q - (a.tile.r - a.tile.q) || b.tile.heightLevel - a.tile.heightLevel);
  }

  /* Какая клетка под точкой карты. Склон считается частью своей клетки, как в игре */
  function pickHexAtPixel(px, py, hitTiles) {
    const rx = HEX_R * CAL.scale;
    const ry = HEX_RY * CAL.scale;
    for (const h of hitTiles) {
      const dx = Math.abs(px - h.x);
      if (dx > rx) continue;
      const half = ry * Math.min(1, 2 * (1 - dx / rx));
      const side = px < h.x ? h.left : h.right;
      const skirt = dx > rx / 2 ? side : dx === rx / 2 ? Math.max(h.center, side) : h.center;
      if (py >= h.y - half - 1e-6 && py <= h.y + half + skirt + 1e-6) return h.tile;
    }
    return null;
  }

  /* Грани, через которые не пройти: перепад больше одного уровня */
  function buildCliffEdges(tiles, tilesByKey) {
    const edges = [];
    for (const t of tiles) {
      let poly = null;
      NEIGHBORS.forEach(([dq, dr], d) => {
        const nb = tilesByKey.get(hexKey(t.q + dq, t.r + dr));
        if (!nb || t.heightLevel - nb.heightLevel <= 1) return;
        poly ||= hexPolygon(t.x, t.y, 0.5);
        const a = poly[d];
        const b = poly[(d + 1) % 6];
        edges.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, dh: t.heightLevel - nb.heightLevel });
      });
    }
    return edges;
  }

  /* ---------- путь ---------- */

  const canStep = (from, to) => Boolean(from && to) && !to.blocked && Math.abs(to.heightLevel - from.heightLevel) <= 1;

  function* stepsFrom(tile, tilesByKey) {
    for (const [dq, dr] of NEIGHBORS) {
      const nb = tilesByKey.get(hexKey(tile.q + dq, tile.r + dr));
      if (canStep(tile, nb)) yield nb;
    }
  }

  /* сколько клеток до каждой доступной клетки */
  function computeDistanceField(from, tilesByKey) {
    const dist = new Map();
    const start = tilesByKey.get(hexKey(from.q, from.r));
    if (!start || start.blocked) return dist;
    dist.set(hexKey(start.q, start.r), 0);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      const next = dist.get(hexKey(cur.q, cur.r)) + 1;
      for (const nb of stepsFrom(cur, tilesByKey)) {
        const k = hexKey(nb.q, nb.r);
        if (dist.has(k)) continue;
        dist.set(k, next);
        queue.push(nb);
      }
    }
    return dist;
  }

  /* До точки идут на соседнюю клетку: берём ближайшую из шести. null - дороги нет */
  function stepsToActivity(distField, from, target) {
    if (hexDistance(from, target) <= 1) return 0;
    let best = null;
    for (const [dq, dr] of NEIGHBORS) {
      const d = distField.get(hexKey(target.q + dq, target.r + dr));
      if (d !== undefined && (best === null || d < best)) best = d;
    }
    return best;
  }

  /* Путь клетка в клетку как в игре: поиск в ширину с тем же порядком соседей.
     adjacent - остановиться рядом с целью (так ходят ко всем точкам карты) */
  function findPath(from, to, tilesByKey, adjacent) {
    const start = tilesByKey.get(hexKey(from.q, from.r));
    const goal = tilesByKey.get(hexKey(to.q, to.r));
    const fail = reason => ({ target: to, stop: null, path: [], steps: 0, reachable: false, reason });
    if (!start || !goal) return fail("missing");
    if (start.blocked) return fail("start");
    const done = path => ({ target: to, stop: path[path.length - 1], path, steps: path.length - 1, reachable: true });
    if (start === goal || (adjacent && hexDistance(start, goal) <= 1)) return done([start]);
    if (!adjacent && goal.blocked) return fail("blocked");
    const isGoal = adjacent ? t => hexDistance(t, goal) === 1 : t => t === goal;
    const parents = new Map([[start, null]]);
    for (const cur of parents.keys()) {
      if (isGoal(cur)) {
        const path = [];
        for (let t = cur; t; t = parents.get(t)) path.push(t);
        return done(path.reverse());
      }
      for (const nb of stepsFrom(cur, tilesByKey)) if (!parents.has(nb)) parents.set(nb, cur);
    }
    return fail("no_path");
  }

  /* Маршрут через несколько точек: от каждой идём с той клетки, где остановились */
  function computeRoute(waypoints, data, stepReserve) {
    const legs = [];
    const path = [];
    let steps = 0;
    let from = waypoints[0];
    for (const to of waypoints.slice(1)) {
      const leg = findPath(from, to, data.tilesByKey, data.activitiesByKey.has(hexKey(to.q, to.r)));
      legs.push(leg);
      if (!leg.reachable) return { legs, path, steps, travel: null, reachable: false, reason: leg.reason };
      path.push(...(path.length ? leg.path.slice(1) : leg.path));
      steps += leg.steps;
      from = leg.stop;
    }
    return { legs, path, steps, travel: estimateTravel(steps, stepReserve), reachable: true };
  }

  /* Самый короткий порядок обхода. Возвращает новый порядок и сколько клеток он сэкономит; null - уже лучший.
     Сначала перебор по расстояниям между точками, потом честный пересчёт: клетка остановки зависит от подхода */
  function shorterOrder(start, stops, data) {
    if (stops.length < 2) return null;
    const now = computeRoute([start, ...stops], data, 0);
    if (!now.reachable) return null;
    const steps = (field, from, to) =>
      data.activitiesByKey.has(hexKey(to.q, to.r)) ? stepsToActivity(field, from, to) : field.get(hexKey(to.q, to.r));
    /* точка может стоять на клетке, откуда не выйти: тогда считаем от клетки остановки рядом с ней */
    const cells = now.legs.map(l => l.stop);
    const fromStart = computeDistanceField(start, data.tilesByKey);
    const first = stops.map(s => steps(fromStart, start, s) ?? Infinity);
    const between = cells.map(c => {
      const field = computeDistanceField(c, data.tilesByKey);
      return stops.map(s => steps(field, c, s) ?? Infinity);
    });
    let best = Infinity;
    let order = null;
    const walk = (used, last, sum, seq) => {
      if (sum >= best) return;
      if (seq.length === stops.length) {
        best = sum;
        order = seq;
        return;
      }
      for (let i = 0; i < stops.length; i++) {
        if (used & (1 << i)) continue;
        walk(used | (1 << i), i, sum + (last < 0 ? first[i] : between[last][i]), [...seq, i]);
      }
    };
    walk(0, -1, 0, []);
    if (!order) return null;
    const next = order.map(i => stops[i]);
    const route = computeRoute([start, ...next], data, 0);
    return route.reachable && route.steps < now.steps ? { stops: next, saved: now.steps - route.steps } : null;
  }

  /* Граница клеток, до которых хватит запаса ходов */
  function reachOutline(distField, maxSteps, tilesByKey) {
    const edges = [];
    if (!(maxSteps > 0)) return edges;
    for (const [k, d] of distField) {
      if (d > maxSteps) continue;
      const t = tilesByKey.get(k);
      const poly = hexPolygon(t.x, t.y, 0.8);
      NEIGHBORS.forEach(([dq, dr], i) => {
        const nd = distField.get(hexKey(t.q + dq, t.r + dr));
        if (nd !== undefined && nd <= maxSteps) return;
        edges.push([poly[i], poly[(i + 1) % 6]]);
      });
    }
    return edges;
  }

  /* ---------- данные ---------- */

  const nearest = (cell, places) =>
    places.reduce((best, lm) => {
      const distance = hexDistance(cell, lm);
      return !best || distance < best.distance ? { lm, distance } : best;
    }, null);

  /* «у Вышки» до трёх клеток, дальше - сторона света: «южнее Вышки». Мелкие приметы годятся только вплотную */
  function describePlace(cell, landmarks, pois) {
    let near = nearest(cell, landmarks);
    if (near.distance > NEAR_CELLS) {
      const poi = nearest(cell, pois);
      if (poi.distance <= NEAR_CELLS) near = poi;
    }
    const { lm, distance } = near;
    const name = PLACE_GENITIVE[lm.id] || lm.name;
    if (distance <= NEAR_CELLS) return "у " + name;
    const dx = 1.5 * HEX_R * (cell.q + cell.r - lm.q - lm.r);
    const dy = HEX_RY * (cell.r - cell.q - lm.r + lm.q);
    const side = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "восточнее" : "западнее") : dy > 0 ? "южнее" : "севернее";
    return side + " " + name;
  }

  function unpackData(raw) {
    const tiles = raw.tiles.map(([q, r, h, terrain, blocked]) => ({
      q,
      r,
      heightLevel: h || 0,
      terrain: raw.terrains[terrain] || "grass",
      blocked: blocked === 1,
      isolated: false,
      ...cellCenter(q, r, h)
    }));
    const tilesByKey = new Map(tiles.map(t => [hexKey(t.q, t.r), t]));

    /* клетки, отрезанные обрывами от основной части карты */
    let main = new Map();
    const seen = new Set();
    for (const t of tiles) {
      const k = hexKey(t.q, t.r);
      if (t.blocked || seen.has(k)) continue;
      const part = computeDistanceField(t, tilesByKey);
      for (const key of part.keys()) seen.add(key);
      if (part.size > main.size) main = part;
    }
    for (const t of tiles) t.isolated = !t.blocked && !main.has(hexKey(t.q, t.r));

    const place = p => {
      const t = tilesByKey.get(hexKey(p.q, p.r));
      return { id: p.id, name: p.name, q: p.q, r: p.r, x: t.x, y: t.y };
    };
    const landmarks = raw.landmarks.map(place);
    const extraPois = EXTRA_POIS.map(place);
    const counts = Object.fromEntries(ACTIVITY_KINDS.map(k => [k, 0]));
    const activities = raw.activities.map(([kind, q, r, type]) => {
      const t = tilesByKey.get(hexKey(q, r));
      const near = describePlace({ q, r }, landmarks, extraPois);
      const title = OBJECT_TITLES[raw.objectTypes[type]] || ACTIVITY_META[kind].title;
      counts[kind]++;
      return { kind, q, r, x: t.x, y: t.y, title: title + " " + near };
    });

    const xs = tiles.map(t => t.x);
    const ys = tiles.map(t => t.y);
    const pad = HEX_R * CAL.scale;
    return {
      tiles,
      tilesByKey,
      hitTiles: buildHitList(tiles, tilesByKey),
      cliffEdges: buildCliffEdges(tiles, tilesByKey),
      bounds: {
        minX: Math.min(...xs) - pad,
        maxX: Math.max(...xs) + pad,
        minY: Math.min(...ys) - pad,
        maxY: Math.max(...ys) + pad
      },
      activities,
      activitiesByKey: new Map(activities.map(a => [hexKey(a.q, a.r), a])),
      activityCounts: counts,
      landmarks,
      extraPois
    };
  }

  /* ---------- поиск ---------- */

  const norm = s => String(s).toLowerCase().replace(/ё/g, "е").trim();

  /* Клетка по координатам, места по имени, точки по виду и месту: «тайник вышк», «вышка», «19 -4» */
  function searchMap(query, data) {
    const out = { cell: null, places: [], activities: [] };
    const q = norm(query);
    if (!q) return out;
    const coord = parseCoordInput(q);
    if (coord) {
      out.cell = data.tilesByKey.get(hexKey(coord.q, coord.r)) || null;
      return out;
    }
    /* окончания не мешают: «вышка» находит «у Вышки», «боссы» - «Босс» */
    const words = q.split(/[\s,]+/).map(w => (w.length > 4 ? w.slice(0, -1) : w));
    const has = text => words.every(w => text.includes(w));
    out.places = [...data.landmarks, ...data.extraPois].filter(p => has(norm(p.name)));
    out.activities = data.activities.filter(a =>
      has(norm(a.title + " " + ACTIVITY_META[a.kind].title + " " + ACTIVITY_META[a.kind].plural))
    );
    return out;
  }

  /* ---------- ссылка на место или маршрут: #hex=19,-4 и #route=14,-17;19,-4&steps=15 ---------- */

  function parseMapHash(hash) {
    const params = new URLSearchParams(String(hash || "").replace(/^#/, ""));
    const hex = parseCoordInput(params.get("hex"));
    const route = (params.get("route") || "").split(";").map(parseCoordInput).filter(Boolean).slice(0, MAX_WAYPOINTS);
    const steps = params.has("steps") ? clampStepReserve(params.get("steps")) : null;
    return hex || route.length ? { hex, route, steps } : null;
  }

  function formatMapHash({ hex, route, steps }) {
    const cell = c => c.q + "," + c.r;
    const parts = [];
    if (hex) parts.push("hex=" + cell(hex));
    if (route && route.length) parts.push("route=" + route.map(cell).join(";"));
    if (parts.length && steps > 0) parts.push("steps=" + clampStepReserve(steps));
    return parts.length ? "#" + parts.join("&") : "";
  }

  const api = {
    MAP_WIDTH,
    MAP_HEIGHT,
    MAX_STEP_RESERVE,
    MAX_WAYPOINTS,
    HEX_W: HEX_R * CAL.scale,
    CAL,
    TERRAIN_LABELS,
    ACTIVITY_META,
    ACTIVITY_KINDS,
    hexKey,
    hexDistance,
    parseCoordInput,
    formatMinutes,
    plural,
    pluralCells,
    clampStepReserve,
    estimateTravel,
    formatArrival,
    hexPolygon,
    pickHexAtPixel,
    computeDistanceField,
    stepsToActivity,
    findPath,
    computeRoute,
    shorterOrder,
    reachOutline,
    describePlace,
    unpackData,
    searchMap,
    parseMapHash,
    formatMapHash
  };

  root.ZoneMapCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
