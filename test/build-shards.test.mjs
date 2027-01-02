import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { SHARD_COUNT, shardOf, buildShards } = require(path.join(ROOT, "build-shards.js"));

test("shardOf распределяет ID детерминированно по 16 шардам", () => {
  assert.equal(SHARD_COUNT, 16);
  for (const id of ["523", "431", "1", "999999", "abc-42"]) {
    const s = shardOf(id);
    assert.ok(Number.isInteger(s) && s >= 0 && s < SHARD_COUNT);
    assert.equal(shardOf(id), s);
  }
});

test("buildShards создаёт лёгкий индекс и 16 полных шардов", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-shards-"));
  try {
    const res = buildShards(ROOT, out);
    assert.ok(res, "top100-players.json должен существовать и шардироваться");
    assert.ok(res.idxKb * 2 < res.origKb, `ожидалось уменьшение индекса >50%: ${res.idxKb} КБ vs ${res.origKb} КБ`);

    const orig = JSON.parse(fs.readFileSync(path.join(ROOT, "top100-players.json"), "utf8"));
    const index = JSON.parse(fs.readFileSync(path.join(out, "top100-index.json"), "utf8"));

    assert.equal(index.dates, undefined, "индекс не должен тащить массив всех дат истории");
    assert.deepEqual(Object.keys(index.players).length, Object.keys(orig.players).length);

    const sampleId = Object.keys(orig.players)[0];
    assert.equal(index.players[sampleId].s, undefined, "в индексе не должно быть истории s");
    assert.equal(index.players[sampleId].n, orig.players[sampleId].n);

    const shardFile = path.join(out, "top100-shards", shardOf(sampleId) + ".json");
    assert.ok(fs.existsSync(shardFile));
    const shard = JSON.parse(fs.readFileSync(shardFile, "utf8"));
    assert.ok(Array.isArray(shard.dates) && shard.dates.length > 0);
    assert.deepEqual(shard.players[sampleId], orig.players[sampleId]);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test("build.js синхронизирует счётчик снаряжения, фильтры Топ-100 и шарды в dist", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-proto-build-"));
  try {
    const r = spawnSync(process.execPath, ["build.js"], {
      cwd: ROOT,
      encoding: "utf8",
      timeout: 180000,
      env: { ...process.env, BUILD_OUT: out }
    });
    assert.equal(r.status, 0, r.stderr || r.stdout);

    const calcHtml = fs.readFileSync(path.join(out, "calculator.html"), "utf8");
    assert.match(calcHtml, /id="equipmentCount">0 \/ 45<\/b>/, "счётчик должен соответствовать реальным 45 вещам");
    assert.match(calcHtml, /id="calcDockGo"/);
    assert.match(calcHtml, /id="calcDockClose"/);

    const top100Html = fs.readFileSync(path.join(out, "top100.html"), "utf8");
    /* фильтр собран без скриптов: кнопка, за ней список - вся сотня и каждая группировка с числом игроков */
    assert.match(top100Html, /id="top100FactionsToggle" aria-expanded="false" aria-controls="top100Factions"/);
    assert.match(top100Html, /id="top100FactionSummary">Все группировки</);
    const chips = [...top100Html.matchAll(/data-t100-faction="([^"]*)"[\s\S]*?<small>(\d+)<\/small>/g)];
    assert.ok(chips.length > 2, "группировки в списке фильтра");
    assert.equal(chips[0][1], "");
    assert.equal(
      chips.slice(1).reduce((sum, c) => sum + Number(c[2]), 0),
      Number(chips[0][2])
    );
    assert.match(top100Html, /data-t100-period="[^"]+" aria-pressed="true"/);

    const swJs = fs.readFileSync(path.join(out, "sw.js"), "utf8");
    assert.match(swJs, /index\\\.json/);
    assert.match(swJs, /top100-shards/);
    assert.ok(fs.existsSync(path.join(out, "top100-index.json")));
    assert.ok(fs.existsSync(path.join(out, "top100-shards", "0.json")));
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test("шарды и полный резервный профиль сохраняют даты, историю и одинаковое звание", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-award-shards-"));
  const out = path.join(dir, "out");
  fs.mkdirSync(out);
  try {
    const source = {
      metrics: ["reputation"],
      bosses: [],
      dates: [1],
      updated: "тест",
      players: { 746: { n: "Тестер", l: 1, v: [1], r: [null], s: [[0, 1, 1]] } }
    };
    fs.writeFileSync(path.join(dir, "top100-players.json"), JSON.stringify(source));
    const awards = {
      log: { p: { 746: { a: { "": "lvl-20", "2026-11-01": "rank-1" } } } },
      extras: { 746: { weekBosses: 200 } }
    };
    buildShards(dir, out, {}, { 746: [1, "Долг"] }, awards);
    const full = JSON.parse(fs.readFileSync(path.join(out, "top100-players.json"), "utf8"));
    const shard = JSON.parse(fs.readFileSync(path.join(out, "top100-shards", shardOf("746") + ".json"), "utf8"));
    const index = JSON.parse(fs.readFileSync(path.join(out, "top100-index.json"), "utf8"));
    assert.deepEqual(shard.players[746], full.players[746]);
    assert.deepEqual(full.players[746].aw, awards.log.p[746].a);
    assert.deepEqual(full.players[746].ax, awards.extras[746]);
    assert.deepEqual(full.players[746].leaderInfo, [1, "Долг"]);
    assert.equal(index.players[746].aw, undefined);
    assert.equal(index.players[746].ax, undefined);
    const ZA = require("../achievements.js");
    const board = require("../build-achievements.js").computeAchievementsBoard(full, { 746: [1, "Долг"] });
    const summary = ZA.evaluate(full.players[746], full).summary;
    assert.equal(summary.earnedPoints, board.top[0].pts);
    assert.equal(summary.rankTitle, board.top[0].rk);
    /* Сравнение и OG вызывают именно evaluate(p, data) с этим полным профилем. */
    for (const file of ["compare.js", "build-previews.js"])
      assert.match(fs.readFileSync(path.join(ROOT, file), "utf8"), /ZA\.evaluate\(p, data\)/, file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
