/* Журнал проверяется на маленьких независимых снимках, без сети и рабочей выгрузки. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ZA = require("../achievements.js");
const { updateLog, writeLog, attachAwards, firstHolders, LOG_FILE } = require("../build-awards-log.js");
const METRICS = ["talents", "defense", "expeditions", "collections", "stashes", "reputation", "bosses"];
const BOSSES = ["Альфа-пёс", "Болотная тварь", "Боров", "Излом", "Крыса", "Упырь"];
const idAt = day => day + "_03-00-00";
const daysOf = entry => ZA.awardDays({ aw: entry.a });

function fixture(t, snapshots) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-awards-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "top100", "players"), { recursive: true });
  const dates = [];
  const players = {};
  for (const [day, entries] of snapshots) {
    dates.push(Date.parse(day + "T00:00:00Z"));
    const p = {};
    for (const [id, spec] of Object.entries(entries)) {
      const n = spec.n || id;
      const g = spec.g || "";
      const l = spec.l ?? 1;
      const v = spec.v || METRICS.map(() => 0);
      const b = spec.b || BOSSES.map(() => 0);
      p[id] = [n, g, 0, l, ...v, ...b];
      const old = players[id];
      players[id] = {
        n,
        g,
        l,
        v,
        b,
        z: spec.z || "100 дней",
        r: METRICS.map(() => null),
        s: [...(old?.s || []), [dates.length - 1, l, ...v]]
      };
    }
    fs.writeFileSync(
      path.join(root, "top100", "players", idAt(day) + ".json"),
      JSON.stringify({
        cols: ["level", ...METRICS, ...BOSSES.map(b => "b:" + b)],
        p
      })
    );
  }
  const data = { metrics: METRICS, bosses: BOSSES, dates, players };
  fs.writeFileSync(path.join(root, "top100-players.json"), JSON.stringify(data));
  return { root, data };
}

test("журнал: первый снимок без даты, новый порог - за прошедшие сутки, повтор не пишет", t => {
  const { root, data } = fixture(t, [
    ["2026-10-05", { 1: { l: 10 } }],
    ["2026-10-06", { 1: { l: 20 } }]
  ]);
  const result = updateLog(root);
  assert.equal(result.changed, true);
  assert.equal(result.log.since, "2026-10-05");
  assert.equal(daysOf(result.log.p[1])["lvl-5"], "");
  assert.equal(daysOf(result.log.p[1])["lvl-20"], "2026-10-05");
  assert.equal(daysOf(result.log.p[1])["lvl-15"], "2026-10-05");
  writeLog(root, result.log);
  const again = updateLog(root);
  assert.equal(again.changed, false);
  assert.deepEqual(again.log, result.log);
  attachAwards(data, again);
  assert.deepEqual(data.players[1].aw, result.log.p[1].a);
  assert.ok(data.players[1].ax);
});

test("журнал догоняет несколько снимков и сохраняет уже полученное", t => {
  const { root } = fixture(t, [
    ["2026-10-05", { 1: { l: 10 } }],
    ["2026-10-06", { 1: { l: 15 } }],
    ["2026-10-07", { 1: { l: 20 } }],
    ["2026-10-08", { 1: { l: 6 } }]
  ]);
  writeLog(root, {
    since: "2026-10-05",
    last: idAt("2026-10-05"),
    ids: ZA.DEFINITIONS.map(d => d.id),
    p: { 1: { r: "2026-07-01", a: { "": "lvl-5 lvl-10 rank-1" } } }
  });
  const result = updateLog(root);
  assert.equal(result.log.last, idAt("2026-10-08"));
  const days = daysOf(result.log.p[1]);
  assert.equal(days["lvl-15"], "2026-10-05");
  assert.equal(days["lvl-20"], "2026-10-06");
  assert.equal(days["rank-1"], "");
  assert.equal(days["lvl-10"], "");
});

test("новая награда каталога считается по прошлому, а зависимая награда получает дату", t => {
  const { root, data } = fixture(t, [
    ["2026-10-05", { 1: { l: 10 } }],
    ["2026-10-06", { 1: { l: 15 } }]
  ]);
  const defs = ZA.DEFINITIONS.filter(
    d => d.series !== "meta" && d.id !== "meta-first" && !d.current && d.id !== "lvl-15"
  );
  const baseline = ZA.evaluate({ ...data.players[1], l: 10, s: [] }, data)
    .items.filter(it => it.status === "unlocked")
    .map(it => it.id);
  const got = new Set(baseline);
  for (const def of defs) if (got.size < 49) got.add(def.id);
  assert.equal(got.size, 49);
  writeLog(root, {
    since: "2026-10-05",
    last: idAt("2026-10-06"),
    ids: ZA.DEFINITIONS.map(d => d.id).filter(id => id !== "lvl-15"),
    p: { 1: { r: "2026-06-28", a: { "": [...got].join(" ") } } }
  });
  const result = updateLog(root);
  const days = daysOf(result.log.p[1]);
  assert.equal(days["lvl-15"], "2026-10-05");
  assert.equal(days["meta-50"], "2026-10-05");
});

/* Табун появился в выгрузке позже остальных: дописывает его колонку последней в снимки за указанные дни.
   Порядок побед: BOSSES + Табун - альфа, тварь, боров, излом, крыса, упырь, табун. */
function addTabun(root, kills) {
  const dir = path.join(root, "top100", "players");
  for (const [day, byId] of Object.entries(kills)) {
    const file = path.join(dir, idAt(day) + ".json");
    const snap = JSON.parse(fs.readFileSync(file, "utf8"));
    snap.cols.push("b:Табун");
    for (const [id, b] of Object.entries(byId)) snap.p[id].splice(-BOSSES.length, BOSSES.length, ...b);
    fs.writeFileSync(file, JSON.stringify(snap));
  }
  const dataFile = path.join(root, "top100-players.json");
  const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  data.bosses.push("Табун");
  for (const [id, b] of Object.entries(Object.values(kills).at(-1))) data.players[id].b = b;
  fs.writeFileSync(dataFile, JSON.stringify(data));
}

test("Табун: старые снимки без него не ломают счёт, «все 7 видов» - только вместе с ним", t => {
  const { root } = fixture(t, [
    ["2026-10-05", { 1: {}, 2: {}, 3: {} }],
    ["2026-10-06", { 1: {}, 2: {}, 3: {} }],
    ["2026-10-07", { 1: {}, 2: {}, 3: {} }]
  ]);
  addTabun(root, {
    "2026-10-06": { 1: [0, 0, 0, 0, 0, 0, 5], 2: [0, 0, 0, 0, 0, 0, 0], 3: [0, 0, 0, 0, 0, 0, 0] },
    "2026-10-07": { 1: [1, 1, 1, 0, 0, 0, 6], 2: [1, 1, 1, 1, 0, 1, 1], 3: [1, 1, 1, 1, 1, 1, 1] }
  });

  const { log, extras } = updateLog(root);
  assert.deepEqual(
    [1, 2, 3].map(id => extras[id].dayTypes || 0),
    [4, 6, 7]
  );
  assert.equal(daysOf(log.p[1])["day-types-4"], "2026-10-06");
  assert.equal(daysOf(log.p[2])["day-types-6"], undefined);
  assert.equal(daysOf(log.p[2])["boss-all"], undefined);
  assert.equal(daysOf(log.p[3])["day-types-6"], "2026-10-06");
  assert.equal(daysOf(log.p[3])["boss-all"], "2026-10-06");
});

test("новый босс: награды «за каждого» снимаются и возвращаются по факту, остальные не меняются", t => {
  const six = [6, 6, 6, 6, 6, 6];
  const { root } = fixture(t, [
    ["2026-10-05", { 1: { b: six }, 2: { b: six }, 3: { b: six } }],
    ["2026-10-06", { 1: { b: six }, 2: { b: six }, 3: { b: six } }],
    ["2026-10-07", { 1: { b: six }, 2: { b: six } }]
  ]);
  const taken = ["boss-all", "boss-all-5", "day-types-6"];
  const plain = ZA.DEFINITIONS.filter(d => d.series !== "meta" && d.id !== "meta-first" && !d.current && !d.bestiary);
  /* у первого и третьего ровно 50 вместе со снимаемыми, у второго запас */
  const entry = (count, extra) => ({
    r: "2026-10-01",
    a: {
      "": plain
        .slice(0, count)
        .map(d => d.id)
        .join(" "),
      "2026-10-05": extra.join(" ")
    }
  });
  writeLog(root, {
    since: "2026-10-05",
    last: idAt("2026-10-07"),
    ids: ZA.DEFINITIONS.map(d => d.id),
    p: {
      1: entry(47, [...taken, "meta-50"]),
      2: entry(60, [...taken, "meta-50"]),
      3: entry(47, [...taken, "meta-50"])
    }
  });

  /* Табуна в выгрузке ещё нет: по факту награды нет ни у кого, даже у выпавшего из последнего снимка */
  const before = updateLog(root);
  assert.equal(before.changed, true);
  assert.deepEqual(before.log.bestiary, [...ZA.BESTIARY].sort());
  for (const id of [1, 2, 3]) {
    const days = daysOf(before.log.p[id]);
    for (const key of taken) assert.equal(days[key], undefined, id + " " + key);
    for (const d of plain.slice(0, 47)) assert.equal(days[d.id], "", id + " " + d.id);
  }
  assert.equal(daysOf(before.log.p[1])["meta-50"], undefined);
  assert.equal(daysOf(before.log.p[2])["meta-50"], "");
  assert.equal(daysOf(before.log.p[3])["meta-50"], undefined);

  /* Табун появился: пять побед есть только у второго */
  addTabun(root, { "2026-10-07": { 1: [...six, 0], 2: [...six, 5] } });
  const after = updateLog(root);
  assert.deepEqual(
    [1, 2].map(id => taken.map(key => daysOf(after.log.p[id])[key])),
    [
      [undefined, undefined, undefined],
      ["2026-10-06", "2026-10-06", undefined]
    ]
  );

  /* список боссов тот же - награда снова постоянна, даже если колонка из выгрузки пропала */
  writeLog(root, after.log);
  const dataFile = path.join(root, "top100-players.json");
  const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  data.bosses.pop();
  for (const p of Object.values(data.players)) if (p.b.length > BOSSES.length) p.b.pop();
  fs.writeFileSync(dataFile, JSON.stringify(data));
  const again = updateLog(root);
  assert.equal(again.changed, false);
  assert.equal(daysOf(again.log.p[2])["boss-all"], "2026-10-06");
});

test("виды боссов: короткое окно и окно длиннее 25 часов не становятся рекордом суток", t => {
  for (const [hour, expected] of [
    [22, 0],
    [23, 6],
    [24, 6],
    [25, 6],
    [26, 0]
  ]) {
    const { root } = fixture(t, [
      ["2026-10-05", { 1: { b: [0, 0, 0, 0, 0, 0] } }],
      ["2026-10-06", { 1: { b: [1, 1, 1, 1, 1, 1] } }]
    ]);
    const from = path.join(root, "top100", "players", idAt("2026-10-05") + ".json");
    fs.renameSync(
      path.join(root, "top100", "players", idAt("2026-10-06") + ".json"),
      path.join(root, "top100", "players", "2026-10-06_01-00-00.json")
    );
    const start = Date.parse("2026-10-05T22:00:00Z") - hour * 36e5 + 108e5;
    const name = new Date(start).toISOString().slice(0, 19).replace("T", "_").replaceAll(":", "-");
    fs.renameSync(from, path.join(root, "top100", "players", name + ".json"));
    const result = updateLog(root);
    assert.equal(result.extras[1].dayTypes || 0, expected, `окно ${hour} ч`);
  }
});

test("удержание топа: долгий провал выгрузок или снимок без игрока разрывает текущую серию", t => {
  for (const snapshots of [
    [
      ["2026-10-05", { 1: { v: [1, 0, 0, 0, 0, 0, 0] } }],
      ["2026-11-06", { 1: { v: [2, 0, 0, 0, 0, 0, 0] } }]
    ],
    [
      ["2026-10-05", { 1: { v: [1, 0, 0, 0, 0, 0, 0] } }],
      ["2026-10-06", {}],
      ["2026-10-07", { 1: { v: [2, 0, 0, 0, 0, 0, 0] } }]
    ]
  ]) {
    const { root } = fixture(t, snapshots);
    const result = updateLog(root);
    assert.equal(result.extras[1].hold100Now || 0, 0);
    assert.equal(result.extras[1].hold1Now || 0, 0);
    assert.equal(daysOf(result.log.p[1])["hold-100"], undefined);
  }
});

test("удержание топа: опоздавшая и одна пропущенная выгрузка серию не рвут", t => {
  const top = n => ({ 1: { v: [n, 0, 0, 0, 0, 0, 0] } });
  const { root } = fixture(t, [
    ["2026-11-25", top(1)],
    ["2026-11-26", top(2)],
    ["2026-11-28", top(3)],
    ["2026-11-29", top(4)]
  ]);
  /* 26 ноября снимок опоздал на несколько часов и по игровым суткам попал в следующий день */
  const dir = path.join(root, "top100", "players");
  fs.renameSync(path.join(dir, idAt("2026-11-26") + ".json"), path.join(dir, "2026-11-26_11-00-00.json"));
  assert.equal(updateLog(root).extras[1].hold1Now, 4);
});

test("праздники относятся к закрытым суткам, а не дате утренней выгрузки", t => {
  const { root } = fixture(t, [
    ["2026-10-31", { 1: { v: [0, 0, 0, 0, 0, 0, 1] } }],
    ["2026-11-01", { 1: { v: [0, 0, 0, 0, 0, 0, 2] } }]
  ]);
  const result = updateLog(root);
  assert.equal(daysOf(result.log.p[1])["date-hw"], "2026-10-31");
});

test("первопроходцы: неизвестная дата исключает награду, ничья сохраняется, метанаграды исключены", () => {
  assert.deepEqual(
    firstHolders({
      p: {
        1: { a: { "": "lvl-5", "2026-10-06": "lvl-20 meta-50 time-30 date-hw" } },
        2: { a: { "2026-10-07": "lvl-5 lvl-15", "2026-10-06": "lvl-20" } }
      }
    }),
    {
      "lvl-20": { day: "2026-10-06", ids: ["1", "2"] },
      "lvl-15": { day: "2026-10-07", ids: ["2"] }
    }
  );
});

test("повреждённый журнал не перезаписывается, отсутствие снимков безопасно", t => {
  const { root } = fixture(t, []);
  assert.equal(updateLog(root).changed, false);
  fs.writeFileSync(path.join(root, LOG_FILE), "broken");
  assert.throws(() => updateLog(root), SyntaxError);
  assert.equal(fs.readFileSync(path.join(root, LOG_FILE), "utf8"), "broken");
});

test("метанаграда учитывает первопроходца, присвоенного после общего прохода", t => {
  const { root, data } = fixture(t, [
    ["2026-10-05", { 1: { l: 10 } }],
    ["2026-10-06", { 1: { l: 15 } }]
  ]);
  const baseline = ZA.evaluate({ ...data.players[1], l: 10, s: [] }, data)
    .items.filter(it => it.status === "unlocked")
    .map(it => it.id);
  const got = new Set(baseline);
  for (const d of ZA.DEFINITIONS)
    if (got.size < 48 && d.series !== "meta" && d.id !== "meta-first" && !d.current && d.id !== "lvl-15") got.add(d.id);
  assert.equal(got.size, 48);
  writeLog(root, {
    since: "2026-10-05",
    last: idAt("2026-10-06"),
    ids: ZA.DEFINITIONS.map(d => d.id).filter(id => id !== "lvl-15"),
    p: { 1: { r: "2026-06-28", a: { "": [...got].join(" ") } } }
  });
  const result = updateLog(root);
  const days = daysOf(result.log.p[1]);
  assert.equal(days["meta-first"], "2026-10-05");
  assert.equal(days["meta-50"], "2026-10-05");
});

test("даты накопительных наград независимо совпадают с первым подходящим сырым снимком", t => {
  const root = path.dirname(require.resolve("../achievements.js"));
  const log = JSON.parse(fs.readFileSync(path.join(root, LOG_FILE), "utf8"));
  const columns = {
    lvl: "level",
    rep: "reputation",
    stash: "stashes",
    tal: "talents",
    col: "collections",
    exp: "expeditions",
    def: "defense",
    boss: "bosses",
    rat: "b:Крыса",
    alpha: "b:Альфа-пёс",
    boar: "b:Боров",
    swamp: "b:Болотная тварь",
    ghoul: "b:Упырь",
    izlom: "b:Излом"
  };
  const dir = path.join(root, "top100", "players");
  const snapshots = fs
    .readdirSync(dir)
    .filter(f => /^\d{4}-\d\d-\d\d_/.test(f))
    .sort()
    .map(file => {
      const m = /^(\d{4})-(\d\d)-(\d\d)_(\d\d)-(\d\d)-(\d\d)/.exec(file);
      const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - 3 * 36e5;
      return {
        ...JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")),
        day: new Date(Math.floor((ms - 36e5) / 864e5) * 864e5).toISOString().slice(0, 10)
      };
    });
  const defs = ZA.DEFINITIONS.filter(d => {
    const m = /^([a-z]+)-(\d+)(k?)$/.exec(d.id);
    return m && columns[m[1]];
  });
  let checked = 0;
  for (const [id, entry] of Object.entries(log.p)) {
    const received = daysOf(entry);
    for (const def of defs) {
      if (received[def.id] === undefined) continue;
      const col = columns[def.id.split("-")[0]];
      /* Не вызываем evaluate/updateLog: читаем исходный счётчик и находим его первое пересечение порога. */
      const i = snapshots.findIndex(s => {
        const k = s.cols.indexOf(col);
        return s.p[id] && k >= 0 && Number(s.p[id][k + 3]) >= def.target;
      });
      assert.ok(i >= 0, `${id}: ${def.id} - нет подтверждающего снимка`);
      assert.equal(received[def.id], i === 0 ? "" : snapshots[i].day, `${id}: ${def.id}`);
      checked++;
    }
  }
  assert.ok(checked > 0, "сверка не должна проходить на пустом наборе");
  t.diagnostic("Независимо сверено наград: " + checked);
});
