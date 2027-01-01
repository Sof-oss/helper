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
const cell = (q, r) => ({ q, r });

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

test("zone-map-core: координаты, время и склонения", () => {
  assert.equal(Core.hexDistance(cell(0, 0), cell(3, -1)), 3);
  assert.deepEqual(Core.parseCoordInput("(19, -4)"), cell(19, -4));
  assert.deepEqual(Core.parseCoordInput(" -2 4 "), cell(-2, 4));
  assert.equal(Core.parseCoordInput("вышка"), null);
  assert.equal(Core.parseCoordInput(null), null);

  assert.equal(Core.formatMinutes(0), "0 мин");
  assert.equal(Core.formatMinutes(60), "1 ч");
  assert.equal(Core.formatMinutes(70), "1 ч 10 мин");
  assert.deepEqual([1, 3, 11, 22, 112].map(Core.pluralCells), [
    "1 клетка",
    "3 клетки",
    "11 клеток",
    "22 клетки",
    "112 клеток"
  ]);

  const now = new Date(2027, 0, 1, 20, 30);
  assert.equal(Core.formatArrival(50, now), "в 21:20");
  assert.equal(Core.formatArrival(5 * 60, now), "завтра в 01:30");
  assert.equal(Core.formatArrival(30 * 60, now), "3 января в 02:30");
});

test("zone-map-core: нажатие попадает в клетку, в том числе по склону террасы", () => {
  for (const [q, r] of [
    [19, -4],
    [14, -17],
    [-26, 25]
  ]) {
    const t = DATA.tilesByKey.get(Core.hexKey(q, r));
    assert.equal(Core.pickHexAtPixel(t.x, t.y, DATA.hitTiles), t);
  }
  /* Вышка стоит на высоте 13: нажатие под её нижней гранью - всё ещё она */
  const tower = DATA.tilesByKey.get("19,-4");
  assert.equal(Core.pickHexAtPixel(tower.x - 24, tower.y + 24, DATA.hitTiles), tower);
  assert.equal(Core.pickHexAtPixel(-5000, -5000, DATA.hitTiles), null);
});

test("map-scene: тайлы, декорации и обзорная подложка «Полевой карты»", () => {
  const fs = require("node:fs");
  const SCENE = require("../map-scene.js");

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

/* Пути, которые на этой карте строит сам клиент игры (функция предпросмотра перехода, сборка ZonePage-DX1lxngD).
   Сталкер идёт ровно по этим клеткам: если тест упал, карта сайта показывает другую дорогу */
const GAME_ROUTES = [
  {
    from: [14, -17],
    to: [19, -4],
    path: "15,-18 16,-19 17,-19 18,-19 19,-19 20,-19 21,-19 22,-19 23,-19 24,-19 25,-19 26,-19 27,-19 28,-19 29,-19 29,-18 29,-17 29,-16 29,-15 29,-14 28,-13 27,-12 26,-11 25,-10 24,-9 23,-8 22,-7 21,-6 20,-5"
  },
  {
    from: [-26, 25],
    to: [30, -28],
    path: "-25,24 -24,23 -23,22 -22,21 -21,20 -20,19 -19,18 -18,17 -17,16 -16,15 -15,14 -14,13 -13,12 -12,11 -11,10 -10,9 -9,8 -8,7 -7,6 -6,5 -5,5 -4,5 -3,5 -2,4 -1,3 0,2 1,1 2,0 3,-1 4,-2 5,-3 6,-4 7,-5 8,-6 9,-7 10,-8 11,-9 12,-10 13,-11 14,-12 15,-13 16,-14 17,-15 18,-16 19,-17 20,-18 21,-19 22,-20 23,-21 24,-22 25,-23 26,-24 27,-25 28,-26 29,-27"
  },
  {
    from: [5, -5],
    to: [-20, 8],
    path: "5,-4 5,-3 4,-2 3,-1 2,0 1,1 0,2 -1,3 -2,4 -3,5 -4,6 -5,7 -6,8 -7,8 -8,8 -9,8 -10,8 -11,8 -12,8 -13,8 -14,8 -15,8 -16,8 -17,8 -18,8 -19,8 -20,8"
  }
];

test("zone-map-core: путь совпадает с игрой клетка в клетку", () => {
  for (const { from, to, path: expected } of GAME_ROUTES) {
    const target = cell(...to);
    const route = Core.computeRoute([cell(...from), target], DATA, 0);
    assert.equal(route.reachable, true);
    const got = route.path.slice(1).map(t => t.q + "," + t.r);
    assert.equal(got.join(" "), expected);
    for (let i = 1; i < route.path.length; i++)
      assert.ok(Math.abs(route.path[i].heightLevel - route.path[i - 1].heightLevel) <= 1, "перепад больше уровня");
  }
  /* к тайнику (12, -5) с соседней клетки идти не нужно, хотя до него самого 13 клеток в обход обрыва */
  assert.equal(Core.computeRoute([cell(13, -5), cell(12, -5)], DATA, 0).steps, 0);
  assert.equal(Core.findPath(cell(13, -5), cell(12, -5), DATA.tilesByKey, false).steps, 13);
});

test("zone-map-core: куда не дойти и почему", () => {
  const farm = cell(14, -17);
  const blocked = DATA.tiles.find(t => t.blocked);
  assert.equal(Core.computeRoute([farm, blocked], DATA, 0).reason, "blocked");
  assert.equal(Core.computeRoute([farm, cell(99, 99)], DATA, 0).reason, "missing");
  /* (18, -4) под Вышкой свободна, но со всех сторон обрывы */
  assert.equal(DATA.tilesByKey.get("18,-4").isolated, true);
  assert.equal(Core.computeRoute([farm, cell(18, -4)], DATA, 0).reason, "no_path");
  assert.equal(DATA.tiles.filter(t => t.isolated).length, 63);
  assert.equal(DATA.cliffEdges.length, 801);
  /* до каждой точки можно дойти хотя бы на соседнюю клетку */
  const field = Core.computeDistanceField(farm, DATA.tilesByKey);
  assert.ok(DATA.activities.every(a => Core.stepsToActivity(field, farm, a) !== null));
});

test("zone-map-core: время в списке то же, что в маршруте", () => {
  const from = cell(-26, 25);
  const field = Core.computeDistanceField(from, DATA.tilesByKey);
  for (const a of DATA.activities)
    assert.equal(Core.stepsToActivity(field, from, a), Core.computeRoute([from, a], DATA, 0).steps, a.title);
});

test("zone-map-core: запас ходов и граница клеток без ожидания", () => {
  assert.deepEqual(Core.estimateTravel(17, 15), { steps: 17, instantSteps: 15, waitMinutes: 20, reserveLeft: 0 });
  assert.deepEqual(Core.estimateTravel(10, 15), { steps: 10, instantSteps: 10, waitMinutes: 0, reserveLeft: 5 });
  assert.equal(Core.clampStepReserve(99), 15);
  assert.equal(Core.clampStepReserve("x"), 0);

  const tower = Core.computeRoute([cell(14, -17), cell(19, -4)], DATA, 15);
  assert.equal(tower.steps, 29);
  assert.equal(tower.travel.waitMinutes, 140);
  assert.equal(Core.hexDistance(tower.legs[0].stop, cell(19, -4)), 1);

  const field = Core.computeDistanceField(cell(-26, 25), DATA.tilesByKey);
  assert.equal(Core.reachOutline(field, 0, DATA.tilesByKey).length, 0);
  assert.ok(Core.reachOutline(field, 15, DATA.tilesByKey).length > 40);
});

test("zone-map-core: маршрут через несколько точек и более короткий порядок", () => {
  const start = cell(14, -17);
  const stops = [cell(-24, 21), cell(22, -5), cell(11, -19)];
  const route = Core.computeRoute([start, ...stops], DATA, 0);
  assert.equal(route.legs.length, 3);
  assert.equal(route.steps, route.path.length - 1);
  assert.equal(
    route.steps,
    route.legs.reduce((n, l) => n + l.steps, 0)
  );

  const better = Core.shorterOrder(start, stops, DATA);
  const next = Core.computeRoute([start, ...better.stops], DATA, 0);
  assert.equal(route.steps - next.steps, better.saved);
  assert.ok(better.saved > 0);
  assert.deepEqual(
    [...better.stops].sort((a, b) => a.q - b.q),
    [...stops].sort((a, b) => a.q - b.q)
  );
  /* лучший порядок второй раз не предлагаем */
  assert.equal(Core.shorterOrder(start, better.stops, DATA), null);
});

test("zone-map-core: названия точек и поиск", () => {
  const title = key => DATA.activitiesByKey.get(key).title;
  assert.equal(title("19,-4"), "Пост у Вышки");
  assert.equal(title("-2,4"), "Пост у ж/д переезда");
  assert.equal(title("11,-19"), "Босс западнее Фермы");
  assert.equal(title("30,-28"), "Воронка у Северного КПП");

  const found = q => Core.searchMap(q, DATA);
  assert.equal(found("19 -4").cell, DATA.tilesByKey.get("19,-4"));
  assert.equal(found("99, 99").cell, null);
  assert.deepEqual(
    found("вышка").places.map(p => p.name),
    ["Вышка"]
  );
  assert.equal(found("боссы").activities.length, 9);
  assert.deepEqual(
    found("тайник у вышки").activities.map(a => Core.hexKey(a.q, a.r)),
    ["22,-5"]
  );
  assert.equal(found("костер").places[0].name, "Костёр");
  assert.deepEqual(found("  "), { cell: null, places: [], activities: [] });
});

test("zone-map-core: ссылки, в том числе от прежней карты", () => {
  const route = [cell(14, -17), cell(19, -4), cell(-2, 4)];
  const old = Core.parseMapHash("#hex=19,-4&route=14,-17;19,-4;-2,4&steps=15");
  assert.deepEqual(old, { hex: cell(19, -4), route, steps: 15 });
  assert.equal(Core.formatMapHash({ route, steps: 15 }), "#route=14,-17;19,-4;-2,4&steps=15");
  assert.equal(Core.formatMapHash({ hex: cell(22, -5) }), "#hex=22,-5");
  assert.equal(Core.formatMapHash({}), "");
  assert.equal(Core.parseMapHash("#tour"), null);
  assert.equal(Core.parseMapHash("#hex=%ZZ"), null);
});
