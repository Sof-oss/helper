import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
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

test("zone-map-core: маршрут 10 мин/гекс учитывает обрывы рельефа и препятствия", () => {
  /* Ровный маршрут на севере: по 10 минут на гекс */
  const flatSeg = Core.findRouteSegment({ q: 31, r: -30 }, { q: 28, r: -28 }, DATA.tilesByKey);
  assert.equal(flatSeg.reachable, true);
  assert.ok(flatSeg.steps >= flatSeg.straightDistance);
  assert.equal(flatSeg.minutes, flatSeg.steps * 10);

  /* Подъём на Вышку (19, -4, высота 13) с Фермы (14, -17, высота 0): обход крутых склонов |Δh| > 1 */
  const hillSeg = Core.findRouteSegment({ q: 14, r: -17 }, { q: 19, r: -4 }, DATA.tilesByKey);
  assert.equal(hillSeg.reachable, true);
  assert.ok(hillSeg.steps > hillSeg.straightDistance, "рельеф должен требовать обход длиннее прямой");
  assert.equal(hillSeg.minutes, hillSeg.steps * 10);
  assert.ok(hillSeg.elevationGain >= 13);
  for (let i = 1; i < hillSeg.path.length; i++) {
    const prev = hillSeg.path[i - 1];
    const curr = hillSeg.path[i];
    assert.ok(Math.abs(curr.heightLevel - prev.heightLevel) <= 1, "каждый шаг должен соблюдать |Δh| <= 1");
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
});
