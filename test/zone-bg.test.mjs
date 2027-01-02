/* Живой фон: сцены анимации объектов для всех тем без карт глубины и параллакса (src/zone-scenes.js, src/zone-motion.js). */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SCENES, getScene, packSceneUniforms } from "../src/zone-scenes.js";
import { MOBILE_BG_QUERY, backgroundProfile, shouldEnableLiveBackground } from "../src/zone-motion.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const css = fs.readFileSync(path.join(ROOT, "zone3d.css"), "utf8");
const renderSrc = fs.readFileSync(path.join(ROOT, "src", "zone-render.js"), "utf8");
const bgSrc = fs.readFileSync(path.join(ROOT, "src", "zone-bg.js"), "utf8");

test("живой фон работает без карт глубины и параллакса", () => {
  assert.doesNotMatch(css, /--depth-img|depth-.*webp|zone-drift|scale\(1\.055\)/);
  assert.doesNotMatch(renderSrc, /uDepth|uCam|soften\(/);
  assert.doesNotMatch(bgSrc, /deviceorientation|pointermove|touchmove|theme\.depth/);
});

test("у каждой темы с фото есть сцена анимации объектов", () => {
  const styles = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  const photos = new Set([...styles.matchAll(/assets\/bg-([a-z]+)\.webp/g)].map(m => m[1]));
  assert.ok(photos.size >= 19);
  for (const t of photos) {
    assert.ok(SCENES[t], "нет сцены анимаций в src/zone-scenes.js для темы " + t);
  }
});

/* ширина и высота webp из заголовка VP8 (картины без прозрачности) */
function webpSize(file) {
  const b = fs.readFileSync(path.join(ROOT, file));
  assert.equal(b.toString("latin1", 12, 16), "VP8 ", "не обычный webp: " + file);
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test("у каждой темы своя дорога для «Информации» и своя площадка для «Топ-100», лежачие и стоячие", () => {
  const styles = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  const themes = new Set([...styles.matchAll(/assets\/bg-([a-z]+)\.webp/g)].map(m => m[1]));
  for (const [css, name, dir] of [
    ["road.css", "--road", "road"],
    ["podium.css", "--podium", "top100"]
  ]) {
    const text = fs.readFileSync(path.join(ROOT, css), "utf8");
    for (const key of themes)
      for (const [size, wh] of [
        ["", [1536, 1024]],
        ["-m", [820, 1230]]
      ]) {
        const file = `assets/${dir}/${key}${size}.webp`;
        assert.ok(fs.existsSync(path.join(ROOT, file)), "нет " + file);
        /* по размеру картины стоят отметки дороги и горизонт площадки */
        assert.deepEqual(webpSize(file), wh, file);
        assert.match(
          text,
          new RegExp(`\\[data-theme="${key}"\\] \\{\\s*${name}: url\\("${file}"\\)`),
          `нет в ${css}: ${file}`
        );
      }
  }
});

test("у каждой группировки из ui.js на месте картинки, в меню - темы сайта, второй состав - в паре с первым", () => {
  const ui = fs.readFileSync(path.join(ROOT, "ui.js"), "utf8");
  const styles = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  const from = ui.indexOf("var THEMES = [");
  const list = ui.slice(from, ui.indexOf("];", from));
  const themes = [...list.matchAll(/\{\s*key:\s*"([a-z]+)",[^}]*\}/g)].map(m => ({
    key: m[1],
    menu: !/menu:\s*false/.test(m[0]),
    pair: /pair:\s*"([a-z]+)"/.exec(m[0])?.[1]
  }));
  assert.equal(themes.length, 19);
  assert.deepEqual(
    themes.filter(t => !t.menu).map(t => t.key),
    []
  );
  assert.deepEqual(
    themes.filter(t => t.pair).map(t => [t.key, t.pair]),
    [["vartaii", "varta"]]
  );
  for (const { pair } of themes.filter(t => t.pair))
    assert.ok(
      themes.some(t => t.key === pair && t.menu && !t.pair),
      "нет первого состава " + pair
    );
  for (const { key, menu } of themes) {
    for (const size of menu ? ["", "-1280", "-m", "-card", "-thumb"] : ["-1280", "-m", "-card"])
      assert.ok(fs.existsSync(path.join(ROOT, "assets", `bg-${key}${size}.webp`)), `нет assets/bg-${key}${size}.webp`);
    assert.equal(styles.includes(`:root[data-theme="${key}"]`), menu, key + ": палитра в styles.css");
  }
  for (const [, file] of ui.matchAll(/href="\/(assets\/emblem-[a-z]+\.webp)"/g))
    assert.ok(fs.existsSync(path.join(ROOT, file)), "нет " + file);
});

test("zone-scenes.js: все координаты и параметры 19 тем в допустимых пределах", () => {
  for (const [key, s] of Object.entries(SCENES)) {
    assert.ok(s.mobileCropX >= 0 && s.mobileCropX <= 0.6, key + ": mobileCropX");
    assert.ok(s.fires.length <= 3, key + ": fires <= 3");
    assert.ok(s.flags.length <= 2, key + ": flags <= 2");
    assert.ok(s.beams.length <= 3, key + ": beams <= 3");
    assert.ok(s.lights.length <= 4, key + ": lights <= 4");
    for (const f of s.fires) {
      assert.ok(f.x >= 0 && f.x <= 1 && f.y >= 0 && f.y <= 1, key + ": fire coords");
    }
    for (const fl of s.flags) {
      assert.ok(fl.x >= 0 && fl.x <= 1 && fl.y >= 0 && fl.y <= 1, key + ": flag coords");
    }
    const desk = packSceneUniforms(key, false);
    const mob = packSceneUniforms(key, true);
    assert.deepEqual([...desk.crop], [0, 1]);
    assert.equal(mob.crop[0], Math.fround(s.mobileCropX));
    assert.ok(mob.crop[1] > 0.4 && mob.crop[1] < 0.5);
    assert.equal(desk.fires.length, 12);
    assert.equal(desk.flags.length, 8);
    assert.equal(desk.beams.length, 12);
    assert.equal(desk.lights.length, 16);
  }
  assert.equal(getScene("unknown_theme"), SCENES.merc);
});

test("zone-motion.js: по умолчанию живой фон отключён на мобильных, но включается вручную", () => {
  assert.match(MOBILE_BG_QUERY, /max-width:\s*760px/);
  assert.equal(shouldEnableLiveBackground({ isMobile: false }), true);
  assert.equal(shouldEnableLiveBackground({ isMobile: true }), false);
  assert.equal(shouldEnableLiveBackground({ isMobile: true, storedPref: "on" }), true);
  assert.equal(shouldEnableLiveBackground({ isMobile: false, storedPref: "off" }), false);
  assert.equal(shouldEnableLiveBackground({ isMobile: false, saveData: true }), false);
  assert.equal(shouldEnableLiveBackground({ isMobile: true, storedPref: "on", reducedMotion: true }), false);
  assert.equal(shouldEnableLiveBackground({ isMobile: false, deviceMemory: 2 }), false);
  assert.equal(shouldEnableLiveBackground({ isMobile: false, hardwareConcurrency: 2 }), false);

  const mob = backgroundProfile({ compact: true, full: true, loaded: true });
  const desk = backgroundProfile({ compact: false, full: true, loaded: true });
  assert.ok(mob.budget < desk.budget);
  assert.ok(mob.fps <= desk.fps);
});
