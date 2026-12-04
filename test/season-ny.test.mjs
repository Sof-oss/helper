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

test("newyear.css / newyear.js: Сидорович без тряски блоков, иней, увеличенные ёлка и снеговик, фото стола", () => {
  const css = read("newyear.css");
  const js = read("newyear.js");

  assert.match(css, /html\.ny \.home-hero/);
  assert.match(css, /var\(--ny-hero, none\)/);
  assert.match(css, /var\(--ny-hero-800, none\)/);
  assert.match(css, /\.ny-sidor/);
  assert.doesNotMatch(css, /ny-tk|ny-tushkan/);
  assert.doesNotMatch(js, /nudgeSnow|tushkan-peek|ny-tk/);
  assert.ok(js.includes("sidorovich-ded"));
  assert.ok(js.includes("ny-sidor-bubble"));
  assert.doesNotMatch(css, /—/);
  assert.doesNotMatch(js, /—/);

  for (const f of [
    "bunker-hero.webp",
    "bunker-hero-800.webp",
    "sidorovich-ded.webp",
    "zone-tree.webp",
    "snowman-target.webp"
  ]) {
    const p = path.join(ROOT, "assets", "newyear", f);
    assert.ok(fs.existsSync(p), "нет файла " + f);
    assert.ok(fs.statSync(p).size > 4000, f + ": файл подозрительно маленький");
  }
});
