/* Окно тем «Жетоны»: раскладка, физика цепочек, кнопка в шапке и слои относительно новогодней гирлянды. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TAG_H, groupThemes, isCompact, layoutRows } from "../src/theme-tags-layout.js";
import { TagSwarm } from "../src/theme-tags-physics.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

const sides = list => groupThemes(list).map(faces => faces.map(t => t.key));

test("второй состав - оборот жетона первого, а не отдельный жетон", () => {
  const list = [{ key: "a" }, { key: "varta" }, { key: "b" }, { key: "vartaii", pair: "varta" }];
  assert.deepEqual(sides(list), [["a"], ["varta", "vartaii"], ["b"]]);
});

test("второй состав без первого не пропадает из окна", () => {
  assert.deepEqual(sides([{ key: "a" }, { key: "vartaii", pair: "varta" }]), [["a"], ["vartaii"]]);
});

test("у обоих составов «Варты» есть подпись для переключателя", () => {
  const ui = read("ui.js"),
    entry = key => new RegExp(`\\{[^{}]*key: "${key}"[^{}]*\\}`).exec(ui)?.[0] || "";
  assert.match(entry("varta"), /squad: "I состав"/);
  assert.match(entry("vartaii"), /pair: "varta"[^}]*squad: "II состав"/);
});

test("все жетоны помещаются в окно и не заходят друг на друга", () => {
  for (const [w, h] of [
    [1905, 900],
    [1425, 710],
    [1024, 560],
    [768, 860],
    [390, 640],
    [360, 520],
    [844, 270]
  ])
    for (const count of [18, 19, 23]) {
      const at = `${w}×${h}, тем: ${count}`,
        r = layoutRows(count, w, h);
      assert.equal(
        r.counts.reduce((a, b) => a + b, 0),
        count,
        at
      );
      assert.ok(r.tagW >= 30, at + ": жетон слишком мелкий, " + r.tagW);
      assert.ok(r.tagW < r.stepX, at + ": соседи перекрываются");
      assert.ok(r.tagW * TAG_H + r.labelH + r.gap <= r.stepY + 0.01, at + ": ряды перекрываются");
      assert.ok(Math.max(...r.counts) * r.stepX <= w, at + ": ряд шире окна");
    }
  assert.equal(isCompact(390, 700), true);
  assert.equal(isCompact(1440, 800), false);
});

test("жетоны падают, повисают на цепочках и успокаиваются на месте", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const items = [0, 1, 2].map(i => ({ x: i * 150, top: 400, z: 0, row: 0, w: 100, len: 300, seed: i / 3, target: 0 }));
  const swarm = new TagSwarm(items);
  swarm.wind = 0;
  swarm.drop(rnd);
  for (let i = 0; i < 60 * 12; i++) swarm.advance(1 / 60);
  for (const t of items) {
    assert.ok(t.p.every(Number.isFinite), "координаты улетели");
    assert.ok(Math.abs(t.p[18] - t.x) < 12, "жетон не вернулся на место: " + (t.p[18] - t.x));
    assert.ok(Math.abs(t.p[19] - (t.top - t.len)) < 12, "цепочка растянулась: " + t.p[19]);
  }
  /* выбранный поворачивается оборотом: правый угол оказывается слева */
  items[1].target = Math.PI;
  for (let i = 0; i < 60 * 8; i++) swarm.advance(1 / 60);
  assert.ok(items[1].p[24] < items[1].p[21], "выбранный жетон не перевернулся");
  swarm.lifting = true;
  for (let i = 0; i < 60; i++) swarm.advance(1 / 60);
  assert.ok(items[0].p[19] > 400, "при закрытии жетоны не поднялись");
});

test("жетон в шапке: разметка для ui.js и встроенного скрипта на месте", () => {
  const header = read("partials/header.html"),
    ui = read("ui.js");
  for (const part of ['id="themeSwitch"', 'id="themeToggle"', 'class="tp-emblem"', 'class="tp-name"', "tags-b-side"])
    assert.ok(header.includes(part), "нет " + part);
  assert.match(header, /querySelector\("\.tp-emblem"\)/);
  assert.match(ui, /import\("\/theme-tags\.js\?v=__TAGS_V__"\)/);
});

test("жетон в шапке лежит поверх новогодней гирлянды", () => {
  const css = read("styles.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const z = selector => {
    const rule = css.match(new RegExp("(?:^|\\n)" + selector.replace(".", "\\.") + " \\{([^}]*)\\}"));
    return Number(/z-index:\s*(\d+)/.exec(rule?.[1] || "")?.[1]);
  };
  assert.ok(z(".theme-pick") > z(".ny-garland"), `${z(".theme-pick")} против ${z(".ny-garland")}`);
});

test("у каждой темы есть сталкер для «Личного дела»: в броне и в экзоскелете", () => {
  const themes = [...read("ui.js").matchAll(/^ {2,}(?:\{ )?key: "([a-z]+)",(?: label:|$)/gm)].map(m => m[1]);
  assert.equal(themes.length, 19);
  const suits = read("player-card.js")
    .match(/const SUITS =\s+"([^"]+)"/)[1]
    .split(" ");
  assert.deepEqual(suits.toSorted(), themes.toSorted());
  const files = ["rookie", "zone", "zone-x", ...suits.flatMap(k => [k, k + "-x"])];
  for (const f of files) assert.ok(fs.existsSync(path.join(ROOT, `assets/stalkers/${f}.webp`)), f);
  /* площадка в карточке - та же, что у тройки «Топ-100» */
  for (const k of suits)
    for (const size of ["", "-m"])
      assert.ok(fs.existsSync(path.join(ROOT, `assets/top100/${k}${size}.webp`)), k + size);
});
