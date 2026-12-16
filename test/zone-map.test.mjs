import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = require("../map-data.js");
const Core = require("../zone-map-core.js");

const DATA = Core.unpackData(RAW);

test("map-data: целостность данных карты Окраин зоны", () => {
  assert.equal(DATA.tiles.length, 2294);
  assert.equal(DATA.activities.length, 48);
  assert.equal(DATA.landmarks.length, 12);

  const blocked = DATA.tiles.filter(t => t.blocked);
  assert.equal(blocked.length, 46);

  assert.deepEqual(DATA.activityCounts, {
    boss: 9,
    stash: 20,
    anomaly: 16,
    faction: 3
  });

  const tower = DATA.tilesByKey.get(Core.hexKey(19, -4));
  assert.ok(tower);
  assert.equal(tower.heightLevel, 13);
});

test("zone-map-core: координаты, форматирование времени и расстояния", () => {
  assert.equal(Core.hexDistance({ q: 0, r: 0 }, { q: 3, r: -1 }), 3);
  assert.deepEqual(Core.parseCoordInput("(19, -4)"), { q: 19, r: -4 });
  assert.deepEqual(Core.parseCoordInput(" -2 4 "), { q: -2, r: 4 });
  assert.equal(Core.parseCoordInput("вышка"), null);

  assert.equal(Core.formatMinutes(0), "0 мин");
  assert.equal(Core.formatMinutes(10), "10 мин");
  assert.equal(Core.formatMinutes(60), "1 ч");
  assert.equal(Core.formatMinutes(70), "1 ч 10 мин");

  assert.equal(Core.pluralHexes(1), "1 гекс");
  assert.equal(Core.pluralHexes(3), "3 гекса");
  assert.equal(Core.pluralHexes(11), "11 гексов");
  assert.equal(Core.pluralHexes(22), "22 гекса");
});

test("zone-map-core: калибровка пикселей и обратный выбор гекса с учётом высоты", () => {
  const tower = DATA.tilesByKey.get(Core.hexKey(19, -4));
  const pos = Core.hexToPixel(tower.q, tower.r, DATA.tilesByKey);
  const picked = Core.pickHexAtPixel(pos.x, pos.y, DATA.hitTiles);
  assert.ok(picked);
  assert.equal(picked.tile.q, 19);
  assert.equal(picked.tile.r, -4);

  const flat = DATA.tilesByKey.get(Core.hexKey(14, -17));
  const flatPos = Core.hexToPixel(flat.q, flat.r, DATA.tilesByKey);
  const flatPicked = Core.pickHexAtPixel(flatPos.x, flatPos.y, DATA.hitTiles);
  assert.ok(flatPicked);
  assert.equal(flatPicked.tile.q, 14);
  assert.equal(flatPicked.tile.r, -17);
});

test("map-scene: тайлы, декорации и обзорная подложка «Полевой карты»", () => {
  const fs = require("node:fs");
  const SCENE = require("../map-scene.js");

  assert.equal(Core.MAP_CROP_TOP, 0);
  assert.equal(Core.MAP_CROP_TOP_IMG_RATIO, 0);
  assert.ok(fs.existsSync(path.join(ROOT, "assets", "map", "overview.webp")));

  assert.deepEqual(SCENE.grid, { left: -2110, top: -3077, tileSize: 255, columns: 19, rows: 25 });
  assert.equal(SCENE.tiles.length, 366);
  assert.equal(SCENE.propTypes.length, 39);
  assert.equal(SCENE.objects.length, 823);

  /* Все 366 тайлов и 39 спрайтов декораций на месте, ключи тайлов попадают в сетку 19×25 */
  const tileDir = path.join(ROOT, "assets", "map", "tiles");
  const tileSet = new Set(SCENE.tiles);
  for (const key of SCENE.tiles) {
    const [c, r] = key.split("-").map(Number);
    assert.ok(c >= 0 && c < 19 && r >= 0 && r < 25, "тайл вне сетки: " + key);
    assert.ok(fs.existsSync(path.join(tileDir, key + ".webp")), "нет файла тайла " + key);
  }
  assert.equal(tileSet.size, SCENE.tiles.length);
  const propDir = path.join(ROOT, "assets", "map", "props");
  for (const [name, height] of SCENE.propTypes) {
    assert.ok(height > 0, "высота декорации " + name);
    assert.ok(fs.existsSync(path.join(propDir, name + ".webp")), "нет файла декорации " + name);
  }

  /* Расстановка объектов: мировые координаты игры ложатся в гекс той же высоты, что и уровень объекта */
  const B = 0.9;
  const JT = (62 * Math.sqrt(3)) / 2;
  const V = JT * B;
  const pickGameHex = (x, y) => {
    const n = x / (1.5 * 62);
    const r = y / V;
    const i = (n - r) / 2;
    const a = (n + r) / 2;
    const o = -i - a;
    let q = Math.round(i);
    let rr = Math.round(a);
    const l = Math.round(o);
    if (Math.abs(q - i) > Math.abs(rr - a) && Math.abs(q - i) > Math.abs(l - o)) q = -rr - l;
    else if (Math.abs(rr - a) > Math.abs(l - o)) rr = -q - l;
    return { q: q || 0, r: rr || 0 };
  };
  let matched = 0;
  for (const [ti, x, y, lvl] of SCENE.objects) {
    assert.ok(ti >= 0 && ti < SCENE.propTypes.length);
    assert.ok(lvl >= -8 && lvl <= 13);
    /* y хранится с учётом террасы: базовый центр гекса = y + lvl*15 */
    const hx = pickGameHex(x, y + lvl * 15);
    const tile = DATA.tilesByKey.get(Core.hexKey(hx.q, hx.r));
    assert.ok(tile, "объект вне карты: " + JSON.stringify([ti, x, y, lvl]));
    assert.equal(tile.heightLevel, lvl);
    matched++;
  }
  assert.equal(matched, 823);
});

test("zone-map-core: маршрут 10 мин/гекс учитывает обрывы рельефа и препятствия", () => {
  /* Ровный маршрут на севере: по 10 минут на гекс */
  const flatSeg = Core.findRouteSegment({ q: 31, r: -30 }, { q: 28, r: -28 }, DATA.tilesByKey);
  assert.equal(flatSeg.reachable, true);
  assert.ok(flatSeg.steps >= flatSeg.straightDistance);
  assert.equal(flatSeg.minutes, flatSeg.steps * 10);

  /* Подъём на Вышку (19, -4, высота 13) с Фермы (14, -17, высота 0): обход крутых склонов */
  const hillSeg = Core.findRouteSegment({ q: 14, r: -17 }, { q: 19, r: -4 }, DATA.tilesByKey);
  assert.equal(hillSeg.reachable, true);
  assert.ok(hillSeg.steps > hillSeg.straightDistance, "рельеф должен требовать обход длиннее прямой");
  assert.equal(hillSeg.minutes, hillSeg.steps * 10);
  assert.ok(hillSeg.elevationGain >= 13);
  for (let i = 1; i < hillSeg.path.length; i++) {
    const prev = hillSeg.path[i - 1];
    const curr = hillSeg.path[i];
    assert.ok(
      Math.abs(curr.heightLevel - prev.heightLevel) <= 1,
      "каждый шаг должен идти не более чем на 1 уровень высоты"
    );
  }

  /* Непроходимая клетка (река/препятствие) блокирует маршрут */
  const blockedTile = DATA.tiles.find(t => t.blocked);
  const blockedRes = Core.findRouteSegment({ q: 14, r: -17 }, { q: blockedTile.q, r: blockedTile.r }, DATA.tilesByKey);
  assert.equal(blockedRes.reachable, false);
  assert.equal(blockedRes.reason, "destination_blocked");

  /* Маршрут из нескольких точек */
  const multi = Core.computeRoute(
    [
      { q: 14, r: -17 },
      { q: 19, r: -4 },
      { q: -2, r: 4 }
    ],
    DATA.tilesByKey
  );
  assert.equal(multi.allReachable, true);
  assert.equal(multi.legs.length, 2);
  assert.equal(multi.totalMinutes, multi.totalSteps * 10);
  assert.equal(multi.detourSteps, multi.totalSteps - multi.straightDistance);
});

test("zone-map-core: фильтрация и скрытие активностей", () => {
  assert.equal(Core.filterActivities(DATA.activities, { showActivities: false }).length, 0);

  const onlyBosses = Core.filterActivities(DATA.activities, {
    showActivities: true,
    kinds: { boss: true, stash: false, anomaly: false, faction: false }
  });
  assert.equal(onlyBosses.length, 9);
  assert.ok(onlyBosses.every(a => a.kind === "boss"));

  const byCoord = Core.filterActivities(DATA.activities, {
    showActivities: true,
    query: "19, -4"
  });
  assert.equal(byCoord.length, 1);
  assert.equal(byCoord[0].kind, "faction");

  const hiddenOne = Core.filterActivities(DATA.activities, {
    showActivities: true,
    hideChecked: true,
    checkedSet: new Set(["19,-4"])
  });
  assert.equal(hiddenOne.length, DATA.activities.length - 1);
});

test("zone-map-core: обрывы рельефа, выходы гекса, BFS-поиск ближайших целей и URL-хэш", () => {
  assert.equal(DATA.cliffEdges.length, 801);
  assert.ok(DATA.cliffEdges.every(e => e.dh > 1));
  assert.equal(DATA.heightRange.min, -8);
  assert.equal(DATA.heightRange.max, 13);

  /* У вершины Вышки (19, -4, высота 13) часть соседей отрезана обрывом */
  const tower = DATA.tilesByKey.get(Core.hexKey(19, -4));
  const nb = Core.countPassableNeighbors(tower, DATA.tilesByKey);
  assert.ok(nb.totalNeighbors > 0);
  assert.ok(nb.passable >= 1);

  /* BFS-поле расстояний от Фермы (14, -17) совпадает с A* */
  const near = Core.findNearestActivities({ q: 14, r: -17 }, DATA.activities, DATA.tilesByKey, { excludeSelf: true });
  assert.ok(near.byKind.boss && near.byKind.boss.reachable);
  assert.ok(near.byKind.stash && near.byKind.stash.reachable);
  assert.ok(near.byKind.anomaly && near.byKind.anomaly.reachable);
  assert.ok(near.byKind.faction && near.byKind.faction.reachable);
  const astarCheck = Core.findRouteSegment(
    { q: 14, r: -17 },
    { q: near.byKind.boss.activity.q, r: near.byKind.boss.activity.r },
    DATA.tilesByKey
  );
  assert.equal(near.byKind.boss.steps, astarCheck.steps);
  assert.equal(near.byKind.boss.minutes, astarCheck.minutes);

  /* Кодирование и разбор URL-хэша карты */
  const hash = Core.formatMapHash({
    hex: { q: 19, r: -4 },
    route: [
      { q: 14, r: -17 },
      { q: 19, r: -4 },
      { q: -2, r: 4 }
    ]
  });
  assert.equal(hash, "#hex=19,-4&route=14,-17;19,-4;-2,4");
  const parsed = Core.parseMapHash(hash);
  assert.deepEqual(parsed.hex, { q: 19, r: -4 });
  assert.equal(parsed.route.length, 3);
  assert.equal(Core.parseMapHash("#tour"), null);
});

test("zone-map-core: 63 изолированных обрывами гекса и 3D-клик по склону террасы (Di)", () => {
  assert.equal(DATA.blockedCount, 46);
  assert.equal(DATA.isolatedCount, 63);
  assert.equal(DATA.reachableSet.size, 2185);
  assert.equal(DATA.blockedCount + DATA.isolatedCount + DATA.reachableSet.size, DATA.tiles.length);

  /* (18, -4) под склоном Вышки не blocked, но полностью отрезан обрывами */
  const isoTile = DATA.tilesByKey.get(Core.hexKey(18, -4));
  assert.ok(isoTile);
  assert.equal(isoTile.blocked, false);
  assert.equal(isoTile.isolated, true);
  const isoRoute = Core.findRouteSegment({ q: 14, r: -17 }, { q: 18, r: -4 }, DATA.tilesByKey);
  assert.equal(isoRoute.reachable, false);
  assert.equal(isoRoute.reason, "destination_isolated");

  /* 3D-склон Вышки (19, -4, высота 13): клик чуть ниже нижней грани верхнего гекса всё равно выбирает (19, -4) */
  const towerHit = DATA.hitTiles.find(h => h.tile.q === 19 && h.tile.r === -4);
  assert.ok(towerHit && towerHit.left > 10);
  const skirtPick = Core.pickHexAtPixel(towerHit.x - 24, towerHit.y + 24, DATA.hitTiles);
  assert.ok(skirtPick);
  assert.equal(skirtPick.tile.q, 19);
  assert.equal(skirtPick.tile.r, -4);
});

test("zone-map-core: запас ходов (Fi), зона без ожидания и подход на соседний гекс (Ri)", () => {
  /* Формула Fi: 17 гексов при запасе 15 = 15 без ожидания + 20 мин */
  const t17 = Core.estimateTravel(17, 15);
  assert.equal(t17.instantSteps, 15);
  assert.equal(t17.waitSteps, 2);
  assert.equal(t17.waitMinutes, 20);
  assert.equal(t17.reserveLeft, 0);
  assert.equal(t17.noWait, false);

  const t10 = Core.estimateTravel(10, 15);
  assert.equal(t10.instantSteps, 10);
  assert.equal(t10.waitMinutes, 0);
  assert.equal(t10.reserveLeft, 5);
  assert.equal(t10.noWait, true);
  assert.equal(Core.formatWaitMinutes(0), "Без ожидания");
  assert.equal(Core.formatArrivalTime(0), "сразу");

  /* Срез у обрыва к тайнику (12, -5): с нижнего соседа (13, -5) в игре 0 шагов вместо 13 */
  const exactStash = Core.findRouteSegment({ q: 13, r: -5 }, { q: 12, r: -5 }, DATA.tilesByKey);
  assert.equal(exactStash.reachable, true);
  assert.equal(exactStash.steps, 13);

  const adjStash = Core.findRouteSegment({ q: 13, r: -5 }, { q: 12, r: -5 }, DATA.tilesByKey, { stopAdjacent: true });
  assert.equal(adjStash.reachable, true);
  assert.equal(adjStash.steps, 0);
  assert.equal(adjStash.alreadyAdjacent, true);
  assert.equal(adjStash.cliffSavedSteps, 12);

  /* Подъём на Вышку (19, -4, точка группировок) с Фермы с остановкой на соседнем гексе и запасом 15 */
  const towerAdj = Core.computeRoute(
    [
      { q: 14, r: -17 },
      { q: 19, r: -4 }
    ],
    DATA.tilesByKey,
    { stopAdjacentToActivity: true, activitiesByKey: DATA.activitiesByKey, stepReserve: 15 }
  );
  assert.equal(towerAdj.allReachable, true);
  assert.equal(towerAdj.totalSteps, 29);
  assert.equal(Core.hexDistance(towerAdj.legs[0].stopCell, { q: 19, r: -4 }), 1);
  assert.equal(towerAdj.travel.instantSteps, 15);
  assert.equal(towerAdj.travel.waitMinutes, 140);

  /* Контур зоны досягаемости («Зона без ожидания») за 15 ходов из Деревни */
  const distVillage = Core.computeDistanceField({ q: -26, r: 25 }, DATA.tilesByKey);
  const zone = Core.buildReachableZoneBoundary(distVillage, 15, DATA.tilesByKey);
  assert.ok(zone.tiles.length > 100);
  assert.ok(zone.edges.length > 40);
  assert.ok(zone.tiles.every(t => !t.blocked && !t.isolated));

  /* Сеть дорог и ж/д из Oi, доп. ориентиры и параметр steps в URL-хэше */
  assert.equal(DATA.network.roads.length, 7);
  assert.equal(DATA.network.railways.length, 1);
  assert.equal(DATA.extraPois.length, 5);
  const hashWithSteps = Core.formatMapHash({ hex: { q: 19, r: -4 }, stepReserve: 15 });
  assert.equal(hashWithSteps, "#hex=19,-4&steps=15");
  assert.equal(Core.parseMapHash(hashWithSteps).stepReserve, 15);
});
