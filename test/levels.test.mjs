/* «Прогресс по уровням»: таблицы без пропусков, суммы сходятся, подписи совпадают с разделами, откуда взяты */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = f => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const box = {};
box.window = box;
vm.runInNewContext(read("info-data.js"), box);

test("таблицы уровней идут подряд, сумма равна цене шагов", () => {
  for (const [name, max] of [
    ["TALENT_LEVELS", 200],
    ["CHAR_LEVELS", 100],
    ["PDA_LEVELS", 50],
    ["T21_LEVELS", 50]
  ]) {
    const rows = box[name];
    assert.equal(rows.length, max, name);
    rows.forEach((r, i) => {
      assert.equal(r[0], i + 1, name);
      assert.equal(r[2], (i ? rows[i - 1][2] : 0) + r[1], name + " " + r[0]);
    });
  }
});

test("новые строки талантов и персонажа продолжают ту же формулу, что и начало таблиц", () => {
  for (const [n, step] of box.TALENT_LEVELS) assert.equal(step, 7000 + 1500 * (n - 1), "таланты " + n);
  for (const [n, step] of box.CHAR_LEVELS.slice(1)) assert.equal(step, 25 * n * n + 50 * n + 125, "персонаж " + n);
});

test("боссы в «Откроется по пути» - те же и с тех же уровней, что в разделе «Боссы»", () => {
  const src = read("info-bosses.js");
  const bosses = [...src.matchAll(/^ {6}name: "([^"]+)",\n {6}level: (\d+),/gm)].filter(m => +m[2] > 1);
  const want = Object.fromEntries(bosses.map(m => [m[2], "босс " + m[1]]));
  assert.ok(bosses.length >= 5);
  assert.deepEqual({ ...box.LEVEL_UNLOCKS.char }, want);
});

test("опыт за взлом и уровни с усилением - как в гайде «Взлом ПДА»", () => {
  const guide = read("guides/vzlom-pda/index.md");
  for (const [name, xp] of box.PDA_GAIN) assert.ok(guide.includes("- ПДА " + name + " - " + xp + " опыта"), name);
  for (const n of Object.keys(box.LEVEL_UNLOCKS.pda)) assert.ok(guide.includes("**" + n + " уровень**"), n);
});
