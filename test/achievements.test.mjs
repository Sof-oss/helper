/* Тесты системы достижений (achievements.js): каталог, расчёт статусов, очков, группировок и значков. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ZA from "../achievements.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const METRICS = ["talents", "defense", "expeditions", "collections", "stashes", "reputation", "bosses"];
const BOSSES = ["Альфа-пёс", "Болотная тварь", "Боров", "Излом", "Крыса", "Упырь", "Табун"];

test("каталог достижений: уникальные id, картинки, непустые поля и рост очков по сложности", () => {
  assert.ok(ZA.DEFINITIONS.length >= 60, "в каталоге должно быть не меньше 60 достижений");
  const ids = new Set();
  const icons = new Set();
  const bySeries = new Map();

  for (const def of ZA.DEFINITIONS) {
    assert.ok(def.id && !ids.has(def.id), "дублирующийся id: " + def.id);
    ids.add(def.id);
    assert.ok(def.name && def.desc, "нужны название и описание для " + def.id);
    assert.ok(def.points > 0, "очки должны быть положительными для " + def.id);
    assert.ok(ZA.RARITIES[def.rarity], "неизвестная редкость у " + def.id);
    assert.ok(def.icon && !icons.has(def.icon), "у каждого достижения своя картинка/иконка: " + def.id);
    icons.add(def.icon);

    const imgPath = ZA.BADGE_IMAGES[def.id];
    assert.ok(imgPath, "у каждого достижения должен быть путь к изображению значка: " + def.id);
    assert.ok(fs.existsSync(path.join(ROOT, imgPath.slice(1))), "файл значка должен существовать: " + imgPath);
    if (def.bossImg) {
      assert.ok(fs.existsSync(path.join(ROOT, def.bossImg.slice(1))), "файл босса должен существовать: " + def.bossImg);
    }

    if (def.series) {
      if (!bySeries.has(def.series)) bySeries.set(def.series, []);
      bySeries.get(def.series).push(def);
    }
  }

  for (const [series, list] of bySeries) {
    list.sort((a, b) => a.tier - b.tier);
    for (let i = 1; i < list.length; i++) {
      assert.ok(
        list[i].points > list[i - 1].points,
        `серия ${series}: более сложный уровень ${list[i].id} (${list[i].points}) должен давать больше очков, чем ${list[i - 1].id} (${list[i - 1].points})`
      );
    }
  }
});

test("parseZoneDays: корректно разбирает дни, месяцы и годы", () => {
  assert.equal(ZA.parseZoneDays(""), 0);
  assert.equal(ZA.parseZoneDays("0 дней"), 0);
  assert.equal(ZA.parseZoneDays("1 день"), 1);
  assert.equal(ZA.parseZoneDays("14 дней"), 14);
  assert.equal(ZA.parseZoneDays("1 месяц"), 30);
  assert.equal(ZA.parseZoneDays("6 месяцев"), 180);
  assert.equal(ZA.parseZoneDays("1 год"), 365);
  assert.equal(ZA.parseZoneDays("1 год 2 месяца 5 дней"), 430);
});

test("analyzeFactions: вступление, выход, смены, срок в одной группировке и лидерство", () => {
  const day = 864e5;
  const t0 = Date.UTC(2026, 9, 1);
  const dates = [t0, t0 + 10 * day, t0 + 12 * day, t0 + 47 * day];
  const player = {
    g: "Долг",
    gh: [
      [0, "Свобода"],
      [1, ""],
      [2, "Долг"]
    ]
  };
  const f = ZA.analyzeFactions(player, dates, [1, "Долг"]);
  assert.equal(f.inFactionNow, true);
  assert.equal(f.everInFaction, true);
  assert.equal(f.everLeft, true);
  assert.equal(f.factionChanges, 1);
  assert.equal(f.maxStayDays, 35);
  assert.equal(f.isCurrentLeader, true);
  assert.equal(f.everLeader, true);

  const exLeader = ZA.analyzeFactions(
    {
      g: "",
      gh: [
        [0, "Свобода"],
        [1, ""]
      ]
    },
    dates,
    [0, "Свобода"]
  );
  assert.equal(exLeader.isCurrentLeader, false);
  assert.equal(exLeader.everLeader, true);
  assert.equal(exLeader.everLeft, true);

  /* частая смена группировок: 3 смены в пределах 30 дней открывают «Перекати-поле», а разнесённые по времени - нет */
  const rapidDates = [t0, t0 + 5 * day, t0 + 12 * day, t0 + 20 * day];
  const rapidPlayer = {
    g: "Учёные",
    gh: [
      [0, "Долг"],
      [1, "Свобода"],
      [2, "Наёмники"],
      [3, "Учёные"]
    ]
  };
  const rapidFac = ZA.analyzeFactions(rapidPlayer, rapidDates, null);
  assert.equal(rapidFac.factionChanges, 3);
  assert.equal(rapidFac.maxSwitchesIn30d, 3);
  const rapidEval = ZA.evaluate(rapidPlayer, { metrics: METRICS, bosses: BOSSES, dates: rapidDates });
  const rapidById = Object.fromEntries(rapidEval.items.map(x => [x.id, x]));
  assert.equal(rapidById["fac-frequent"].status, "unlocked");

  const slowDates = [t0, t0 + 10 * day, t0 + 50 * day, t0 + 95 * day];
  const slowFac = ZA.analyzeFactions(rapidPlayer, slowDates, null);
  assert.equal(slowFac.factionChanges, 3);
  assert.equal(slowFac.maxSwitchesIn30d, 1);
  const slowEval = ZA.evaluate(rapidPlayer, { metrics: METRICS, bosses: BOSSES, dates: slowDates });
  const slowById = Object.fromEntries(slowEval.items.map(x => [x.id, x]));
  assert.equal(slowById["fac-frequent"].status, "in_progress");
  assert.equal(slowById["fac-frequent"].current, 1);
});

test("evaluate: разделение на unlocked / in_progress / locked, цепочки серий и очки", () => {
  const day = 864e5;
  const t0 = Date.UTC(2026, 9, 1);
  const dates = [t0, t0 + 20 * day];
  const player = {
    n: "Сталкер",
    g: "Долг",
    z: "2 месяца",
    l: 12,
    v: [19, 3, 9, 1, 876, 16280, 395],
    b: [67, 0, 14, 0, 314, 0],
    r: [87, 396, 337, 285, 238, 280, 146],
    gh: [[0, "Долг"]],
    nh: []
  };

  const res = ZA.evaluate(player, { metrics: METRICS, bosses: BOSSES, dates, leaderInfo: null });
  const byId = Object.fromEntries(res.items.map(x => [x.id, x]));

  /* уровень 12: 5 и 10 получены, 15 - ближайшая ступень, 20 и следующие - закрыты */
  assert.equal(byId["lvl-5"].status, "unlocked");
  assert.equal(byId["lvl-10"].status, "unlocked");
  assert.equal(byId["lvl-15"].status, "in_progress");
  assert.equal(byId["lvl-20"].status, "locked");
  assert.equal(byId["lvl-15"].pct, 80);
  assert.equal(byId["lvl-25"].status, "locked");
  assert.equal(byId["lvl-30"].status, "locked");

  /* группировки: вступил, 20 дней -> 7 и 14 получены, 30 - в процессе, 90 и 180 - закрыты, не выходил, не лидер */
  assert.equal(byId["fac-join"].status, "unlocked");
  assert.equal(byId["fac-leave"].status, "locked");
  assert.equal(byId["fac-leader-now"].status, "locked");
  assert.equal(byId["fac-leader-ever"].status, "locked");
  assert.equal(byId["fac-stay-7"].status, "unlocked");
  assert.equal(byId["fac-stay-14"].status, "unlocked");
  assert.equal(byId["fac-stay-30"].status, "in_progress");
  assert.equal(byId["fac-stay-90"].status, "locked");

  /* боссы: Боров 14/15 -> в процессе (93%), Излом 0 -> не получено, Бестиарий 3/6 -> в процессе (50%) */
  assert.equal(byId["boar-15"].status, "in_progress");
  assert.equal(byId["boar-15"].pct, 93);
  assert.equal(byId["izlom-1"].status, "locked");
  assert.equal(byId["boss-all"].status, "in_progress");
  assert.equal(byId["boss-all"].pct, 42); // три босса из семи

  /* рейтинги: лучший #87 -> rank-100 получен, rank-10 в процессе, rank-1 закрыт */
  assert.equal(byId["rank-100"].status, "unlocked");
  assert.equal(byId["rank-10"].status, "in_progress");
  assert.equal(byId["rank-1"].status, "locked");

  /* сводка консистентна */
  assert.equal(res.summary.unlocked + res.summary.inProgress + res.summary.locked, res.summary.total);
  const manualPts = res.items.filter(x => x.status === "unlocked").reduce((s, x) => s + x.points, 0);
  assert.equal(res.summary.earnedPoints, manualPts);
  assert.ok(res.summary.earnedPoints > 0 && res.summary.earnedPoints < res.summary.totalPoints);

  /* Хроника и ближайшие цели используют общий расчёт, без старых UI-фильтров. */
  assert.equal(ZA.byDate(res.items).length, res.summary.unlocked);
  assert.ok(ZA.nearestGoals(res.items, 3).every(it => it.status !== "unlocked" && it.pct > 0));
});

test("Ритм: учитывается рост, но не уровень, пропуск, снижение или первое наблюдение", () => {
  const d = 864e5,
    dates = [0, d, 2 * d, 3 * d, 4 * d, 5 * d, 6 * d, 9 * d];
  const row = (i, x) => [i, 10 + i, ...Array(7).fill(x)];
  const p = { s: [row(0, 7), row(1, 8), row(2, 9), row(3, 10), row(5, 11), row(6, 9), row(7, 44)] };
  assert.deepEqual(ZA.rhythm(p, dates, METRICS), { best: 3, current: 0, breadth: 7 });
  assert.equal(ZA.rhythm(p, dates.concat(10 * d), METRICS).current, 0);
  const result = ZA.evaluate(p, { dates, metrics: METRICS });
  const byId = Object.fromEntries(result.items.map(it => [it.id, it]));
  assert.equal(byId["trail-3"].status, "unlocked");
  assert.equal(byId["trail-7"].status, "in_progress");
  assert.equal(byId["trail-21"].status, "locked");
  assert.equal(byId["pulse-7"].status, "unlocked");
  assert.deepEqual(ZA.rhythm({ s: [row(4, 99)] }, dates, METRICS), { best: 0, current: 0, breadth: 0 });
  assert.deepEqual(
    ZA.rhythm(
      {
        s: [
          [0, 1, 0, null],
          [1, 2, 0, 1]
        ]
      },
      dates,
      METRICS
    ),
    { best: 0, current: 0, breadth: 0 }
  );
});

test("Ритм: полночь по Москве, несколько замеров и пропуски неизменных строк", () => {
  const dates = [20, 21, 22, 45, 69, 93].map(h => 3600000 * h);
  const s = [
    [0, 1, 10],
    [1, 1, 11],
    [2, 1, 10],
    [3, 1, 11],
    [5, 1, 12]
  ];
  assert.deepEqual(ZA.rhythm({ s }, dates, METRICS), { best: 1, current: 1, breadth: 1 });
  s.splice(4, 0, [4, 1, 11]);
  assert.equal(ZA.rhythm({ s }, dates, METRICS).best, 1);
  s[4][2] = 12;
  s[5][2] = 13;
  assert.equal(ZA.rhythm({ s }, dates, METRICS).current, 3);
  assert.equal(ZA.rhythm({ s }, [...dates, 117 * 3600000], METRICS).current, 0);
});

test("Звания: порог включается ровно на нужном числе очков, даже при одинаковом округлённом проценте", () => {
  assert.equal(ZA.rankProgress(0).rankTitle, "Начинающий сталкер");
  assert.equal(ZA.rankProgress(2895).rankTitle, "Ветеран Зоны");
  assert.deepEqual(ZA.rankProgress(8395).nextRank, { title: "Хранитель Зоны", points: 9000, remaining: 605 });
  assert.deepEqual(ZA.rankProgress(14495).nextRank, { title: "Легенда Зоны", points: 14500, remaining: 5 });
  assert.deepEqual(ZA.rankProgress(14500), { rankTitle: "Легенда Зоны", nextRank: null });
  assert.equal(ZA.rankProgress(ZA.TOTAL_POINTS).nextRank, null);

  for (const { title, points } of ZA.MILESTONES) {
    assert.equal(ZA.rankProgress(points).rankTitle, title);
    assert.equal(ZA.scoreRank((100 * points) / ZA.TOTAL_POINTS), title);
    if (points > 0) assert.deepEqual(ZA.rankProgress(points - 1).nextRank, { title, points, remaining: 1 });
  }
});

test("Легендой Зоны можно стать и в одиночку, и в одном отряде без командования и смены позывного", () => {
  const dates = Array.from({ length: 366 }, (_, i) => i * 864e5);
  const v = [135, 1000, 1000, 200, 50000, 1000000, 10000];
  /* Год ежедневного прироста репутации и один день с рекордами по всем показателям. */
  const s = dates.map((_, i) => [i, 50, 130, 996, 996, 195, 49910, 989000 + i, 9950]);
  s[365] = [365, 50, ...v];
  const player = { l: 50, z: "2 года", v, s, b: [2000, 500, 1200, 50, 6000, 250], r: [3, 4, 5, 6, 7, 8, 9] };
  for (const g of ["", "Долг"]) {
    const { summary } = ZA.evaluate({ ...player, g, gh: [[0, g]] }, { metrics: METRICS, bosses: BOSSES, dates });
    assert.ok(summary.unlocked < summary.total);
    assert.equal(summary.rankTitle, "Легенда Зоны");
    assert.equal(summary.nextRank, null);
  }
});

test("Новые достижения: 232 записи, одиночка, возвращение, суточные рекорды и особые испытания", () => {
  assert.equal(ZA.DEFINITIONS.length, 232);
  const d = 864e5;
  const t0 = Date.UTC(2026, 9, 1);
  const dates = [t0, t0 + d, t0 + 2 * d, t0 + 3 * d];

  /* одиночка без группировки, 22 ур., репутация 55k, полгода в Зоне без смены позывного, в Топ-100 */
  const lone = {
    n: "Волк",
    g: "",
    z: "6 месяцев",
    l: 22,
    v: [10, 50, 60, 12, 500, 55000, 400],
    b: [10, 6, 8, 5, 100, 7, 5],
    r: [80, 90, 95, 120, 88, 64, 72],
    gh: [],
    nh: []
  };
  const loneRes = ZA.evaluate(lone, { metrics: METRICS, bosses: BOSSES, dates });
  const loneById = Object.fromEntries(loneRes.items.map(x => [x.id, x]));
  assert.equal(loneById["fac-lone-15"].status, "unlocked");
  assert.equal(loneById["fac-lone-20"].status, "unlocked");
  assert.equal(loneById["fac-lone-top"].status, "unlocked");
  assert.equal(loneById["fac-lone-rep"].status, "unlocked");
  assert.equal(loneById["path-all-fronts"].status, "unlocked");
  assert.equal(loneById["path-iron-will"].status, "unlocked");
  assert.equal(loneById["boss-all-5"].status, "unlocked");
  assert.equal(loneById["field-100"].status, "unlocked");

  /* возвращение в прежнюю группировку и 3 разных знамени */
  const retPlayer = {
    g: "Долг",
    gh: [
      [0, "Долг"],
      [1, "Свобода"],
      [2, "Наёмники"],
      [3, "Долг"]
    ]
  };
  const retFac = ZA.analyzeFactions(retPlayer, dates, null);
  assert.equal(retFac.distinctFactions, 3);
  assert.equal(retFac.returnedToOldFaction, true);
  const retById = Object.fromEntries(
    ZA.evaluate(retPlayer, { metrics: METRICS, bosses: BOSSES, dates }).items.map(x => [x.id, x])
  );
  assert.equal(retById["fac-boomerang"].status, "unlocked");
  assert.equal(retById["fac-tri-flags"].status, "unlocked");

  /* суточные рекорды по приросту за 1 день (индексы METRICS: 4=stashes, 5=reputation, 6=bosses) */
  const burstPlayer = {
    s: [
      [0, 10, 5, 5, 5, 5, 100, 10000, 50],
      [1, 10, 5, 5, 5, 5, 175, 15500, 90],
      [2, 10, 5, 5, 5, 5, 180, 16000, 95]
    ]
  };
  const br = ZA.dailyBursts(burstPlayer, dates, METRICS);
  assert.equal(br.activeDays, 2);
  assert.equal(br.maxDayRep, 5500);
  assert.equal(br.maxDayBosses, 40);
  assert.equal(br.maxDayStashes, 75);
  const burstById = Object.fromEntries(
    ZA.evaluate(burstPlayer, { metrics: METRICS, bosses: BOSSES, dates }).items.map(x => [x.id, x])
  );
  assert.equal(burstById["day-rep-2k"].status, "unlocked");
  assert.equal(burstById["day-rep-5k"].status, "unlocked");
  assert.equal(burstById["day-boss-20"].status, "unlocked");
  assert.equal(burstById["day-boss-35"].status, "unlocked");
  assert.equal(burstById["day-stash-60"].status, "unlocked");
  assert.equal(burstById["day-stash-90"].status, "unlocked");
  assert.equal(burstById["spec-storm-day"].status, "unlocked");
  assert.equal(burstById["day-exp-4"].status, "locked");

  /* особые многосоставные испытания: Титаноборец, Мастер равновесия, Двойная корона, Миф Зоны */
  const mythPlayer = {
    n: "Легенда",
    g: "Долг",
    z: "1 год",
    l: 42,
    v: [135, 160, 180, 110, 12000, 560000, 5400],
    b: [400, 60, 300, 15, 1000, 30],
    r: [1, 12, 8, 15, 2, 1, 5],
    gh: [[0, "Долг"]],
    nh: [],
    s: [
      [0, 42, 130, 155, 175, 105, 11900, 555000, 5380],
      [1, 42, 135, 158, 178, 110, 11965, 558000, 5395]
    ]
  };
  const mythById = Object.fromEntries(
    ZA.evaluate(mythPlayer, { metrics: METRICS, bosses: BOSSES, dates }).items.map(x => [x.id, x])
  );
  assert.equal(mythById["spec-silent-hunter"].status, "unlocked");
  assert.equal(mythById["spec-clean-record"].status, "unlocked");
  assert.equal(mythById["spec-balance-master"].status, "unlocked");
  assert.equal(mythById["spec-titan-slayer"].status, "unlocked");
  assert.equal(mythById["spec-double-crown"].status, "unlocked");
  assert.equal(mythById["spec-seven-crowns"].status, "unlocked");
  assert.equal(mythById["spec-tri-elements"].status, "unlocked");
  assert.equal(mythById["spec-zone-myth"].status, "unlocked");
  assert.equal(mythById["tal-135"].status, "unlocked");
  assert.equal(mythById["rep-500k"].status, "unlocked");
  assert.equal(mythById["lvl-40"].status, "unlocked");
});

test("Суточные рекорды: нерегулярные окна снимков и составные условия одного дня", () => {
  const d = 864e5;
  const t0 = Date.UTC(2026, 9, 1);

  /* окно 32 ч между снимками (как 2 декабря 10:59) не считается рекордом за сутки */
  const gapDates = [t0, t0 + 32 * 3600000, t0 + 56 * 3600000];
  const gapPlayer = {
    s: [
      [0, 10, 5, 5, 5, 5, 100, 10000, 50],
      [1, 10, 5, 5, 5, 5, 175, 15500, 90],
      [2, 10, 5, 5, 5, 5, 180, 16000, 95]
    ]
  };
  const gap = ZA.dailyBursts(gapPlayer, gapDates, METRICS);
  assert.equal(gap.activeDays, 1);
  assert.equal(gap.maxDayRep, 500);
  assert.equal(gap.maxDayBosses, 5);
  assert.equal(gap.maxDayStashes, 5);

  /* «Марш без привала»: 3 вылазки и 3 защиты в одни сутки, а не в разные дни */
  const marchRows = [
    [0, 10, 5, 0, 0, 5, 0, 100, 0],
    [1, 10, 5, 3, 0, 5, 0, 100, 0],
    [2, 10, 5, 3, 3, 5, 0, 100, 0],
    [3, 10, 5, 6, 6, 5, 0, 100, 0]
  ];
  const marchDates = marchRows.map((_, i) => t0 + i * d);
  const evalAt = (rows, dates) => {
    const player = { s: rows };
    return Object.fromEntries(
      ZA.evaluate(player, { metrics: METRICS, bosses: BOSSES, dates }).items.map(x => [x.id, x])
    );
  };
  const day2 = evalAt(marchRows.slice(0, 3), marchDates.slice(0, 3));
  assert.equal(day2["day-exp-3"].status, "unlocked");
  assert.equal(day2["day-exp-4"].status, "in_progress");
  assert.equal(day2["day-exp-4"].current, 1);
  assert.equal(day2["day-exp-4"].pct, 50);
  const day3 = evalAt(marchRows, marchDates);
  assert.equal(day3["day-exp-4"].status, "unlocked");
  assert.equal(day3["day-def-4"].status, "in_progress");
  assert.equal(day3["day-def-4"].current, 3);

  /* «Золотая лихорадка»: 60 тайников и 25 боссов в одни сутки */
  const goldRows = [
    [0, 10, 5, 0, 0, 5, 0, 100, 0],
    [1, 10, 5, 0, 0, 5, 60, 100, 0],
    [2, 10, 5, 0, 0, 5, 60, 100, 25],
    [3, 10, 5, 0, 0, 5, 120, 100, 50]
  ];
  const goldDates = goldRows.map((_, i) => t0 + i * d);
  const gold2 = evalAt(goldRows.slice(0, 3), goldDates.slice(0, 3));
  assert.equal(gold2["day-stash-60"].status, "unlocked");
  assert.equal(gold2["day-stash-90"].status, "in_progress");
  assert.equal(gold2["day-stash-90"].current, 1);
  const gold3 = evalAt(goldRows, goldDates);
  assert.equal(gold3["day-stash-90"].status, "unlocked");
});

test("журнал сохраняет награды, но действующий командир остаётся временным", () => {
  const player = {
    l: 1,
    g: "Долг",
    gh: [[0, "Долг"]],
    leaderInfo: [0, "Долг"],
    aw: { "": "lvl-20 rank-1 fac-lone-20 spec-clean-record fac-leader-now fac-leader-ever" }
  };
  const result = ZA.evaluate(player, { metrics: METRICS, bosses: BOSSES });
  const items = Object.fromEntries(result.items.map(it => [it.id, it]));
  for (const id of ["lvl-20", "rank-1", "fac-lone-20", "spec-clean-record", "fac-leader-ever"]) {
    assert.equal(items[id].status, "unlocked", id);
    assert.equal(items[id].day, "", id);
  }
  assert.equal(items["fac-leader-now"].status, "locked");
  const now = ZA.evaluate({ ...player, leaderInfo: [1, "Долг"] }, {}).items;
  assert.equal(now.find(it => it.id === "fac-leader-now").status, "unlocked");
  assert.equal(ZA.evaluate({ l: 20 }, {}).items.find(it => it.id === "lvl-20").day, null);
});

test("Хроника: сначала новые даты, затем неизвестные, в один день редкие перед обычными", () => {
  const items = [
    { id: "a", name: "А", day: "", points: 100, status: "unlocked" },
    { id: "b", name: "Б", day: "2026-11-01", points: 80, status: "unlocked" },
    { id: "c", name: "В", day: "2026-11-02", points: 10, status: "unlocked" },
    { id: "d", name: "Г", day: "2026-11-01", points: 20, status: "unlocked" },
    { id: "e", name: "Д", day: "2026-12-01", points: 90, status: "locked" }
  ];
  assert.deepEqual(
    ZA.byDate(items, { b: 100, d: 1 }).map(it => it.id),
    ["c", "d", "b", "a"]
  );
  assert.deepEqual(
    ZA.byDate(items).map(it => it.id),
    ["c", "b", "d", "a"]
  );
  assert.equal(items[0].id, "a", "исходный список не переставляется");
});

test("все пороги званий проверяются до, на и после границы", () => {
  for (let i = 0; i < ZA.MILESTONES.length - 1; i++) {
    const rank = ZA.MILESTONES[i];
    assert.equal(ZA.rankProgress(rank.points - 1).rankTitle, ZA.MILESTONES[i + 1].title);
    assert.equal(ZA.rankProgress(rank.points).rankTitle, rank.title);
    assert.equal(ZA.rankProgress(rank.points + 1).rankTitle, rank.title);
  }
  assert.equal(ZA.TOTAL_POINTS, 21435);
});

test("100 уровень и 200 талантов: ступень открывается ровно на пороге", () => {
  const at = (l, talents) =>
    Object.fromEntries(
      ZA.evaluate({ l, v: [talents, 0, 0, 0, 0, 0, 0] }, { metrics: METRICS, bosses: BOSSES }).items.map(x => [x.id, x])
    );
  for (const n of [60, 70, 80, 90, 100]) {
    assert.notEqual(at(n - 1, 0)["lvl-" + n].status, "unlocked", "уровень " + (n - 1));
    assert.equal(at(n, 0)["lvl-" + n].status, "unlocked", "уровень " + n);
  }
  for (const n of [150, 175, 200]) {
    assert.notEqual(at(1, n - 1)["tal-" + n].status, "unlocked", "таланты " + (n - 1));
    assert.equal(at(1, n)["tal-" + n].status, "unlocked", "таланты " + n);
  }
});

test("Табун: ступени лестницы и награды за всех семерых", () => {
  const at = (b, extra) =>
    Object.fromEntries(
      ZA.evaluate({ b, ...extra }, { metrics: METRICS, bosses: BOSSES, dates: [] }).items.map(x => [x.id, x])
    );
  for (const n of [1, 5, 10, 25]) {
    assert.equal(at([0, 0, 0, 0, 0, 0, n - 1])["tabun-" + n].day, null);
    assert.notEqual(at([0, 0, 0, 0, 0, 0, n - 1])["tabun-" + n].status, "unlocked");
    assert.equal(at([0, 0, 0, 0, 0, 0, n])["tabun-" + n].status, "unlocked");
  }
  assert.equal(ZA.leftText(at([0, 0, 0, 0, 0, 0, 3])["tabun-5"]), "ещё 2 босса");
  assert.deepEqual(ZA.TRACKS.find(t => t.name === "Табун").ids, ["tabun-1", "tabun-5", "tabun-10", "tabun-25"]);

  for (const [id, n] of [
    ["boss-all", 1],
    ["boss-all-5", 5],
    ["boss-all-10", 10],
    ["boss-all-25", 25],
    ["boss-all-50", 50]
  ]) {
    const six = at([n, n, n, n, n, n, n - 1])[id];
    assert.equal(six.current, 6);
    assert.notEqual(six.status, "unlocked", id + " без Табуна не выдаётся");
    assert.equal(at([n, n, n, n, n, n, n])[id].status, "unlocked");
  }
  /* расчёт верит журналу; при новом боссе эти награды снимает сам журнал (awards-log.test.mjs) */
  assert.deepEqual(
    ZA.DEFINITIONS.filter(d => d.bestiary).map(d => d.id),
    ["boss-all", "boss-all-5", "boss-all-10", "boss-all-25", "boss-all-50", "day-types-6"]
  );
  const kept = at([10, 10, 10, 10, 10, 10, 0], { aw: { "": "boss-all boss-all-5", "2026-12-20": "day-types-6" } });
  assert.equal(kept["boss-all"].status, "unlocked");
  assert.equal(kept["boss-all-5"].status, "unlocked");
  assert.equal(kept["day-types-6"].day, "2026-12-20");
  assert.notEqual(kept["boss-all-10"].status, "unlocked");
});

test("новые накопительные награды: соседние значения каждого порога", () => {
  const cases = [
    ["lvl-15", "l", 15],
    ["lvl-35", "l", 35],
    ["rep-150k", "reputation", 150000],
    ["rep-300k", "reputation", 300000],
    ["tal-100", "talents", 100],
    ["col-80", "collections", 80],
    ["exp-50", "expeditions", 50],
    ["def-50", "defense", 50]
  ];
  for (const [id, key, target] of cases) {
    for (const value of [target - 1, target, target + 1]) {
      const player = { v: METRICS.map(metric => (metric === key ? value : 0)) };
      if (key === "l") player.l = value;
      const item = ZA.evaluate(player, { metrics: METRICS }).items.find(it => it.id === id);
      assert.ok(item, id);
      assert.equal(item.status === "unlocked", value >= target, `${id}: ${value}`);
    }
  }
});

test("byRarity: уровни от легендарных к обычным, внутри - от редких у игроков к частым", () => {
  const items = [
    { id: "c1", rarity: "common", points: 10, name: "А" },
    { id: "l1", rarity: "legendary", points: 100, name: "Б" },
    { id: "l2", rarity: "legendary", points: 150, name: "В" },
    { id: "l3", rarity: "legendary", points: 120, name: "Г" },
    { id: "r1", rarity: "rare", points: 30, name: "Д" }
  ];
  const stats = { c1: 900, l1: 2, l2: 7, l3: 2, r1: 40 };
  const ids = groups => groups.map(g => [g.key, ...g.items.map(it => it.id)].join(" "));
  assert.deepEqual(ids(ZA.byRarity(items, stats)), ["legendary l3 l1 l2", "rare r1", "common c1"]);
  assert.deepEqual(ids(ZA.byRarity(items, stats, true)), ["common c1", "rare r1", "legendary l2 l1 l3"]);
  /* без статистики - по очкам; исходный список не меняется */
  assert.deepEqual(ids(ZA.byRarity(items))[0], "legendary l2 l3 l1");
  assert.equal(items[0].id, "c1");
  const all = ZA.byRarity(ZA.DEFINITIONS);
  assert.equal(
    all.reduce((n, g) => n + g.items.length, 0),
    ZA.DEFINITIONS.length
  );
  assert.ok(all.every(g => g.title && g.color));
});
