import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ZA = require("../achievements.js");
const BA = require("../build-achievements.js");

const SAMPLE_METRICS = ["reputation", "bosses", "stashes", "talents", "collections", "expeditions", "defense"];
const SAMPLE_BOSSES = [
  "Псевдогигант",
  "Кровосос",
  "Химера",
  "Контролёр",
  "Бюрер",
  "Полтергейст",
  "Зомбированный",
  "Псевдособака",
  "Снорк",
  "Плоть"
];

test("ZoneAchievements.formatOwnership: корректные проценты и количество в скобках", () => {
  const zero = ZA.formatOwnership(0, 2917);
  assert.equal(zero.pctText, "0%");
  assert.equal(zero.label, "0% игроков (0)");

  const tiny = ZA.formatOwnership(1, 2917);
  assert.equal(tiny.pctText, "<0,1%");
  assert.equal(tiny.label, "<0,1% игроков (1)");

  const rare = ZA.formatOwnership(9, 2917);
  assert.equal(rare.pctText, "0,3%");
  assert.equal(rare.label, "0,3% игроков (9)");

  const mid = ZA.formatOwnership(1406, 2917);
  assert.equal(mid.pctText, "48,2%");
  assert.equal(mid.label, "48,2% игроков (1 406)");

  const full = ZA.formatOwnership(2917, 2917);
  assert.equal(full.pctText, "100%");
  assert.equal(full.label, "100% игроков (2 917)");
  assert.notEqual(ZA.formatOwnership(4155, 4156).pctText, "100%");
});

test("computeAchievementsBoard: сортировка по очкам, статистика владельцев, лидеры и владельцы", () => {
  const now = Date.UTC(2026, 10, 19);
  const d0 = now - 40 * 864e5;
  const playersData = {
    updated: "19.11.2026 12:00:00",
    metrics: SAMPLE_METRICS,
    bosses: SAMPLE_BOSSES,
    dates: [d0, now],
    factions: { Долг: "#e0574f", Свобода: "#5fd08a" },
    players: {
      101: {
        n: "Ветеран",
        g: "Долг",
        l: 30,
        z: "60 дней",
        v: [250000, 1200, 600, 120, 40, 250, 80],
        r: [3, 5, 12, 20, 15, 8, 40],
        b: [120, 110, 90, 80, 70, 60, 50, 40, 30, 20],
        gh: [[0, "Долг"]],
        s: []
      },
      202: {
        n: "Новичок",
        g: "",
        l: 6,
        z: "2 дня",
        v: [500, 2, 1, 0, 0, 1, 0],
        r: [null, null, null, null, null, null, null],
        b: [0, 0, 0, 0, 0, 0, 0, 1, 1, 0],
        gh: [],
        s: []
      },
      303: {
        n: "Охотник",
        g: "Свобода",
        l: 22,
        z: "20 дней",
        v: [45000, 200, 120, 40, 10, 50, 15],
        r: [45, 30, 80, null, null, 70, null],
        b: [20, 20, 20, 20, 20, 20, 20, 20, 20, 20],
        gh: [[0, "Свобода"]],
        s: []
      }
    }
  };

  const leaders = { 101: [1, "Долг"] };
  const board = BA.computeAchievementsBoard(playersData, leaders, 10);

  assert.equal(board.totalPlayers, 3);
  assert.equal(board.totalAchievements, ZA.DEFINITIONS.length);
  assert.equal(board.top.length, 3);

  assert.equal(board.top[0].id, "101");
  assert.equal(board.top[0].r, 1);
  assert.equal(board.top[1].id, "303");
  assert.equal(board.top[1].r, 2);
  assert.equal(board.top[2].id, "202");
  assert.equal(board.top[2].r, 3);
  assert.ok(board.top[0].pts > board.top[1].pts && board.top[1].pts > board.top[2].pts);

  assert.equal(board.ranks["101"], 1);
  assert.equal(board.ranks["303"], 2);
  assert.equal(board.ranks["202"], 3);

  /* лидерство выдано только игроку 101 */
  assert.equal(board.stats["fac-leader-now"], 1);
  const { summary } = ZA.evaluate(playersData.players[101], { ...playersData, leaderInfo: board.leaders[101] });
  assert.equal(summary.earnedPoints, board.top[0].pts);
  assert.equal(summary.rankTitle, board.top[0].rk);
  /* уровень 5 есть у всех троих (6, 22, 30) */
  assert.equal(board.stats["lvl-5"], 3);
  assert.deepEqual(board.owners["lvl-25"], ["101"]);
  assert.equal(board.ownerNames["101"], "Ветеран");

  assert.deepEqual(board.factions, { Долг: 1, Свобода: 1 });

  /* пререндер HTML содержит ссылки на карточку с вкладкой достижений и без длинных тире */
  const rowsHtml = BA.renderTopRows(board);
  assert.match(rowsHtml, /data-pc-open="101" data-pc-open-tab="achievements"/);
  assert.match(rowsHtml, /data-pc-open="303" data-pc-open-tab="achievements"/);
  /* звание видно в каждой строке рейтинга, без захода в карточку */
  const rowList = rowsHtml.split("</li>").filter(x => x.includes("achp-row"));
  assert.equal(rowList.length, 3);
  rowList.forEach((x, i) => assert.ok(x.includes(ZA.rankBadgeHtml(board.top[i].rk))));
  assert.doesNotMatch(rowsHtml, /\u2014/);
});

test("Место и первые пять владельцев по общему зачёту, в том числе вне топа", () => {
  const players = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, { n: `<${i}>`, l: 6 + i }]));
  const board = BA.computeAchievementsBoard({ players }, {}, 2);
  assert.equal(board.top.length, 2);
  assert.equal(
    Object.values(board.rankDistribution).reduce((sum, n) => sum + n, 0),
    8
  );
  assert.equal(board.rankDistribution["Легенда Зоны"], 0);
  assert.equal(board.ranks["1"], 8);
  assert.deepEqual(board.owners["lvl-5"], ["8", "7", "6", "5", "4"]);
  assert.equal(board.stats["lvl-5"], 8);
  assert.equal(board.ownerNames["4"], "<3>");
  assert.doesNotMatch(BA.renderTopRows(board), /<7>/);
  const blank = BA.computeAchievementsBoard({ players: { 1: { l: 0 } } }, {}, 1);
  assert.deepEqual(blank.firsts, {});
  assert.deepEqual(blank.owners["lvl-5"], []);
});

test("доска: даты первопроходцев, сохранённые награды и скрытие строк после 20-й", () => {
  const players = Object.fromEntries(
    Array.from({ length: 22 }, (_, i) => [
      String(i + 1),
      { n: `<Игрок ${i + 1}>`, l: 1, aw: { "2026-10-07": "lvl-20" } }
    ])
  );
  const board = BA.computeAchievementsBoard({ players }, {}, 100, {
    first: {
      "lvl-20": { day: "2026-10-07", ids: ["1", "2", "999"] },
      "lvl-30": { day: "2026-10-08", ids: ["999"] }
    }
  });
  assert.equal(board.stats["lvl-20"], 22);
  assert.deepEqual(board.firsts["lvl-20"], { day: "2026-10-07", n: 3, name: "<Игрок 1>" });
  assert.equal(board.firsts["lvl-30"], undefined);
  assert.equal(board.top.length, 22);
  assert.equal(board.ranks["1"], 1);
  assert.equal(board.ranks["10"], 2, "при полном равенстве порядок по строковому ID стабилен");
  const html = BA.renderTopRows(board);
  assert.equal((html.match(/<li hidden>/g) || []).length, 2);
  assert.match(html, /&lt;Игрок 1&gt;/);
  assert.doesNotMatch(html, /<Игрок/);
});

test("пьедестал: у тройки лидеров самые редкие награды, заголовки столбцов после третьего места", () => {
  const day = "2026-10-07";
  const players = {
    1: { n: "Первый", l: 40, aw: { [day]: "lvl-45 lvl-50" } },
    2: { n: "Второй", l: 30 },
    3: { n: "Третий", l: 20 },
    4: { n: "Четвёртый", l: 10 }
  };
  const board = BA.computeAchievementsBoard({ players }, {}, 100);
  assert.equal(board.top[0].n, "Первый");
  assert.equal(board.top[0].b.length, 4);
  /* порядок - от самой редкой; каждая награда у игрока действительно есть */
  assert.deepEqual(board.top[0].b.slice(0, 2), ["lvl-50", "lvl-45"]);
  const seen = board.top[0].b.map(id => board.stats[id]);
  assert.deepEqual(
    seen,
    [...seen].sort((a, b) => a - b)
  );
  assert.equal(board.top[3].b, undefined);
  const items = BA.renderTopRows(board).split("</li>");
  assert.match(items[0], /class="achp-pod"/);
  assert.match(items[0], /achievements\/s\/lvl-50\.webp/);
  assert.match(items[3], /achp-cap/);
  assert.doesNotMatch(items[4], /achp-pod|achp-best/);
});
