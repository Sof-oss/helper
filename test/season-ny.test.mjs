/* Сезонное оформление «Новый год в бункере»: окно дат, файлы декора, адрес фото в CSS-переменной. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

test("season-ny.js: окно дат одной строкой, класс ny и переменные с адресами картинок", () => {
  const src = read("season-ny.js");
  /* build.js и правки дат рассчитаны на одну строку без вложенных скобок - как у season.js */
  const m = /var SEASON_NY = (\{[^}]*\});/.exec(src);
  assert.ok(m, "окно дат должно быть одной строкой: var SEASON_NY = { mode, from, to };");
  const season = Function('"use strict";return (' + m[1] + ")")();
  assert.ok(["auto", "on", "off"].includes(season.mode), "mode: auto / on / off");
  for (const k of ["from", "to"]) assert.match(season[k], /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, k + ": ММ-ДД");
  assert.match(src, /classList\.add\("ny"\)/);
  for (const v of ["--ny-hero", "--ny-hero-800"]) assert.ok(src.includes(v), v);
});

test("newyear.css: декор только при html.ny, узкий экран и reduced-motion", () => {
  const css = read("newyear.css");
  assert.match(css, /html\.ny \.home-hero/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  /* фото приходит переменной, а без неё остаются слои развёртки и затемнения */
  assert.match(css, /var\(--ny-hero, none\)/);
  assert.match(css, /var\(--ny-hero-800, none\)/);
  assert.match(css, /background-color: #070d18/);
  assert.doesNotMatch(css, /—/, "в текстах и комментариях только дефис");
});

test("newyear.js: гирлянда, снег и наружу start/stop", () => {
  const src = read("newyear.js");
  assert.match(src, /window\.HOTZ_NY = \{ start: restart, stop: stop \}/);
  for (const cls of ["ny-garland", "ny-wire", "ny-bulb", "ny-snow"]) assert.ok(src.includes(cls), cls);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /zone-intro-done/);
  assert.doesNotMatch(src, /—/, "в текстах и комментариях только дефис");
});

test("assets/newyear: фото стола на месте", () => {
  for (const f of ["bunker-hero.webp", "bunker-hero-800.webp"]) {
    const p = path.join(ROOT, "assets", "newyear", f);
    assert.ok(fs.existsSync(p), "нет файла " + f);
    assert.ok(fs.statSync(p).size > 4000, f + ": файл подозрительно маленький");
  }
});
