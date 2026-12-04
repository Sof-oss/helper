import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

const ny = require("../season-ny.js");

test("SEASON_NY: окно с 1 декабря по 15 января в режиме auto", () => {
  assert.equal(ny.SEASON_NY.mode, "auto");
  assert.equal(ny.SEASON_NY.from, "12-01");
  assert.equal(ny.SEASON_NY.to, "01-15");

  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2026-12-01T12:00:00")), true);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2026-12-31T23:59:00")), true);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2027-01-15T12:00:00")), true);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2027-01-16T12:00:00")), false);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2026-11-30T12:00:00")), false);
  assert.equal(ny.inSeasonWindow({ mode: "off", from: "12-01", to: "01-15" }, new Date("2026-12-25T12:00:00")), false);
  assert.equal(ny.inSeasonWindow({ mode: "on", from: "12-01", to: "01-15" }, new Date("2026-07-10T12:00:00")), true);

  const src = read("season-ny.js");
  for (const v of ["--ny-hero", "--ny-hero-800"]) assert.ok(src.includes(v), v);
});

test("normalizePref: только вкл/выкл без уровней интенсивности", () => {
  assert.equal(ny.normalizePref(undefined), "on");
  assert.equal(ny.normalizePref(null), "on");
  assert.equal(ny.normalizePref(""), "on");
  assert.equal(ny.normalizePref("on"), "on");
  assert.equal(ny.normalizePref("blizzard"), "on");
  assert.equal(ny.normalizePref("off"), "off");
});

test("normalizeEggPage и sanitizeFoundPages: приведение URL разделов и защита от дублей", () => {
  assert.equal(ny.normalizeEggPage("/"), "/");
  assert.equal(ny.normalizeEggPage("/index.html"), "/");
  assert.equal(ny.normalizeEggPage("/info-bosses.html"), "/info");
  assert.equal(ny.normalizeEggPage("/guide/vylazki/"), "/guides");
  assert.equal(ny.normalizeEggPage("/build"), "/calculator");
  assert.equal(ny.normalizeEggPage("/factions"), null);

  assert.deepEqual(ny.sanitizeFoundPages(["/", "/", "/unknown", "/top100"]), ["/", "/top100"]);
  assert.deepEqual(ny.sanitizeFoundPages("bad"), []);
});

test("computeEggToast: подсчёт тайников, подсказки и открытие звания «Снежный сталкер»", () => {
  const first = ny.computeEggToast([], "/", false);
  assert.equal(first.fresh, true);
  assert.equal(first.unlocked, false);
  assert.equal(first.countText, "Тайник найден: 1 из 6");
  assert.equal(first.hintText, "");

  const five = ny.computeEggToast(["/", "/info", "/top100", "/compare", "/calculator"], "/", true);
  assert.equal(five.fresh, false);
  assert.equal(five.countText, "Этот уже найден: 5 из 6");
  assert.match(five.hintText, /Гайды/);

  const sixNoMe = ny.computeEggToast(["/", "/info", "/top100", "/compare", "/calculator"], "/guides", false);
  assert.equal(sixNoMe.fresh, true);
  assert.equal(sixNoMe.unlocked, true);
  assert.match(sixNoMe.countText, /6 из 6/);
  assert.match(sixNoMe.hintText, /Это я/);

  const sixMe = ny.computeEggToast(["/", "/info", "/top100", "/compare", "/calculator"], "/guides", true);
  assert.match(sixMe.hintText, /Снежный сталкер/);
});

test("isHomePage и rollSnowmanHit: Сидорович на главной и урон по снеговику", () => {
  assert.equal(ny.isHomePage("/"), true);
  assert.equal(ny.isHomePage("/index.html"), true);
  assert.equal(ny.isHomePage("/index"), true);
  assert.equal(ny.isHomePage("/calculator"), false);
  assert.equal(ny.isHomePage("/top100"), false);

  const head = ny.rollSnowmanHit(0.2, 1, 0.5);
  assert.equal(head.headshot, true);
  assert.equal(head.crit, true);
  assert.match(head.label, /^ГОЛОВА! -\d+$/);

  const body = ny.rollSnowmanHit(0.7, 2, 0.8);
  assert.equal(body.headshot, false);
  assert.equal(body.crit, false);
  assert.match(body.label, /^-\d+$/);

  const comboCrit = ny.rollSnowmanHit(0.7, 5, 0.9);
  assert.equal(comboCrit.crit, true);
  assert.match(comboCrit.label, /^КРИТ! -\d+$/);
});

test("getSeasonId, pluralDaysRu, getGreetingContent, shouldShowGreeting: поздравление с ёлкой при первом заходе", () => {
  assert.equal(ny.getSeasonId(new Date("2026-12-04T12:00:00")), "2026-2027");
  assert.equal(ny.getSeasonId(new Date("2027-01-10T12:00:00")), "2026-2027");
  assert.equal(ny.getSeasonId(new Date("2027-12-01T12:00:00")), "2027-2028");

  assert.equal(ny.pluralDaysRu(1), "1 день");
  assert.equal(ny.pluralDaysRu(3), "3 дня");
  assert.equal(ny.pluralDaysRu(11), "11 дней");
  assert.equal(ny.pluralDaysRu(21), "21 день");
  assert.equal(ny.pluralDaysRu(28), "28 дней");

  const dec = ny.getGreetingContent(new Date("2026-12-04T12:00:00"));
  assert.equal(dec.upcoming, true);
  assert.match(dec.title, /С наступающим Новым годом/);
  assert.equal(dec.countdown, "До Нового года: 28 дней");

  const nyEve = ny.getGreetingContent(new Date("2026-12-31T12:00:00"));
  assert.equal(nyEve.countdown, "До Нового года: 1 день");

  const jan = ny.getGreetingContent(new Date("2027-01-05T12:00:00"));
  assert.equal(jan.upcoming, false);
  assert.match(jan.title, /С Новым годом/);
  assert.equal("note" in dec, false);
  assert.equal("note" in jan, false);

  assert.equal(ny.shouldShowGreeting("", "on", new Date("2026-12-04T12:00:00")), true);
  assert.equal(ny.shouldShowGreeting("2025-2026", "on", new Date("2026-12-04T12:00:00")), true);
  assert.equal(ny.shouldShowGreeting("2026-2027", "on", new Date("2026-12-04T12:00:00")), false);
  assert.equal(ny.shouldShowGreeting("2026-2027", "on", new Date("2027-01-10T12:00:00")), false);
  assert.equal(ny.shouldShowGreeting("", "off", new Date("2026-12-04T12:00:00")), false);
});

test("drawSidorLine: случайный порядок без повторов до просмотра всех реплик", () => {
  const lines = ["A", "B", "C", "D", "E", "F", "G"];
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let state = { bag: [], last: -1 };
  const cycle1 = [];
  for (let i = 0; i < lines.length; i++) {
    const res = ny.drawSidorLine(lines, state, rng);
    state = res.state;
    cycle1.push(res.line);
  }
  assert.equal(new Set(cycle1).size, lines.length, "в первом круге показаны все реплики без повторов");
  assert.notDeepEqual(cycle1, lines, "порядок должен быть случайным");

  const nextCycleFirst = ny.drawSidorLine(lines, state, rng);
  assert.notEqual(nextCycleFirst.line, cycle1[cycle1.length - 1], "на стыке кругов не должно быть мгновенного повтора");

  const cycle2 = [nextCycleFirst.line];
  state = nextCycleFirst.state;
  for (let i = 1; i < lines.length; i++) {
    const res = ny.drawSidorLine(lines, state, rng);
    state = res.state;
    cycle2.push(res.line);
  }
  assert.equal(new Set(cycle2).size, lines.length, "во втором круге тоже показаны все реплики без повторов");
});

test("newyear.css / newyear.js: Сидорович только на главной, живой иней, интерактивный снеговик, ёлка только в поздравлении", () => {
  const css = read("newyear.css");
  const js = read("newyear.js");

  assert.match(css, /html\.ny \.home-hero/);
  assert.match(css, /var\(--ny-hero, none\)/);
  assert.match(css, /var\(--ny-hero-800, none\)/);
  assert.match(css, /\.ny-sidor/);
  assert.match(css, /\.ny-hit-burst/);
  assert.match(css, /\.ny-greet-overlay/);
  assert.match(css, /\.ny-greet-tree/);
  assert.doesNotMatch(
    css,
    /ny-tk|ny-tushkan|ny-sidor-r|ny-footer-tall|ny-footer-inline|ny-tree-slot|ny-tree-btn|ny-greet-note/
  );
  assert.doesNotMatch(
    js,
    /nudgeSnow|tushkan-peek|ny-tk|FROST_CORNER_SVG|placeTree|ny-footer-inline|ny-tree-slot|ny-greet-note/
  );
  assert.ok(js.includes("sidorovich-ded"));
  assert.ok(js.includes("drawSidorLine"));
  assert.ok(js.includes("frost-corner"));
  assert.ok(js.includes("frost-edge"));
  assert.ok(js.includes("fireSnowmanHit"));
  assert.ok(js.includes("maybeShowGreeting"));
  assert.ok(js.includes("zone-tree"));
  assert.doesNotMatch(css, /—/);
  assert.doesNotMatch(js, /—/);

  for (const f of [
    "bunker-hero.webp",
    "bunker-hero-800.webp",
    "sidorovich-ded.webp",
    "zone-tree.webp",
    "snowman-target.webp",
    "frost-corner.webp",
    "frost-edge.webp"
  ]) {
    const p = path.join(ROOT, "assets", "newyear", f);
    assert.ok(fs.existsSync(p), "нет файла " + f);
    assert.ok(fs.statSync(p).size > 4000, f + ": файл подозрительно маленький");
  }
});
