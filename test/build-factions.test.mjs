/* build-factions.js: экранирование данных из API и проверка ссылок. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import factions from "../build-factions.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { esc, safeUrl, anchor } = factions;

test("esc: HTML из данных игры выводится текстом", () => {
  assert.equal(esc('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(esc("a & b"), "a &amp; b");
});

test("safeUrl: только https, javascript: и data: не проходят", () => {
  assert.equal(safeUrl("https://vk.com/club1"), "https://vk.com/club1");
  for (const bad of ["http://vk.com", "javascript:alert(1)", "data:text/html,x", "//vk.com", 'https://x/"', "", null])
    assert.equal(safeUrl(bad), "", String(bad));
});

test("anchor: стабильный якорь карточки", () => {
  assert.equal(anchor("Наёмники"), "f-naemniki");
  assert.equal(anchor("Winx Club"), "f-winx-club");
  assert.equal(anchor("  Долг  "), "f-dolg");
});

test("рендер: ники, девизы и ссылки из данных не ломают разметку", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, file),
      typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data)
    );
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js")));
    write("top100/factions.json", { Evil: "#ff0000" });
    write("top100/clans.json", {
      clans: [{ name: "Evil", level: 1, members: 1, leader: { id: 1, name: "<script>leader</script>" } }]
    });
    write("top100-players.json", {
      metrics: ["reputation"],
      players: {
        1: { n: '<img src=x onerror="alert(1)">', g: "Evil", l: 1, v: [100] }
      }
    });
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-10-25"};');
    write("factions-info.json", {
      Evil: {
        note: "<i>второй состав</i>",
        motto: "<script>motto</script>",
        recruit: "<b>набор</b>",
        post: "javascript:alert(1)",
        vk: { url: "javascript:alert(1)", name: "<script>vk</script>" },
        contacts: [{ name: "<script>contact</script>", url: "javascript:alert(1)" }]
      }
    });

    const res = factions(tmp);
    assert.equal(res.count, 1);
    assert.equal(res.hiring, 1);
    assert.match(res.stats, /fx-stat/);
    assert.match(res.rank, /data-fx-rank/);
    assert.match(res.list, /data-reputation="100"/);
    assert.match(res.lead, /class="fx-lead fx-lead-1" style="--fx:#ff0000"><a href="\/f\/evil" data-fc-open="evil">/);
    assert.ok(!/<script/i.test(res.lead + res.rank), "в рейтинге не должно быть script");
    assert.match(res.list, /class="fx-card/);
    assert.ok(!/<script/i.test(res.list), "в разметке не должно быть исполняемого script");
    assert.ok(!/javascript:/i.test(res.list), "javascript:-ссылки не должны попадать в HTML");
    assert.ok(!/<img src=x onerror=/i.test(res.list), "атрибуты из ника не должны исполняться");
    assert.match(res.list, /&lt;script&gt;motto&lt;\/script&gt;/);
    assert.match(res.list, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
    assert.match(res.list, /data-pc-open="1"/);
    assert.match(res.stats, /1 группировка ищет бойцов/);
    assert.doesNotMatch(res.stats, /данные от/, "нет даты выгрузки - нет и подписи");
    assert.match(res.list, /class="fx-name" href="\/f\/[^"]+" data-fc-open=/);
    assert.match(res.list, /data-fx-place>1</);
    assert.match(res.list, /data-free="\d+"/);
    assert.match(res.list, /fx-tag">Набор открыт/);
    assert.match(res.list, /class="fx-note">&lt;i&gt;второй состав&lt;\/i&gt;/);
    assert.equal(
      res.cards.factions[0].note,
      "<i>второй состав</i>",
      "в штаб уходит текст, экранирует его faction-card.js"
    );
    assert.equal(res.history, "2026-10-25");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("история периодов: прирост засчитывается только за время в группировке", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-gh-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, file),
      typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data)
    );
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js")));
    write("top100/factions.json", { Evil: "#ff0000" });
    write("top100/clans.json", { clans: [{ name: "Evil", level: 1, members: 2 }] });
    write("factions-info.json", {});
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-10-24"};');
    write("top100-players.json", {
      updated: "2026-10-24 12:00",
      dates: [0, 1, 2, 3].map(d => Date.UTC(2026, 9, 20 + d)),
      metrics: ["reputation"],
      players: {
        /* всё время в Evil: +50 на первой и +50 на последней дате */
        1: {
          n: "Постоянный",
          g: "Evil",
          l: 1,
          v: [200],
          s: [
            [0, 1, 100],
            [1, 1, 150],
            [2, 1, 150],
            [3, 1, 200]
          ]
        },
        /* пришёл в Evil на дату 2: прирост до вступления новой группировке не идёт */
        2: {
          n: "Новичок",
          g: "Evil",
          l: 1,
          v: [1300],
          gh: [
            [0, "Good"],
            [2, "Evil"]
          ],
          s: [
            [0, 1, 1000],
            [1, 1, 1100],
            [2, 1, 1200],
            [3, 1, 1300]
          ]
        },
        /* вышел из Evil на дату 2: прирост за время в группировке остаётся у неё */
        3: {
          n: "Ушедший",
          g: "Good",
          l: 1,
          v: [800],
          gh: [
            [0, "Evil"],
            [2, "Good"]
          ],
          s: [
            [0, 1, 500],
            [1, 1, 600],
            [2, 1, 700],
            [3, 1, 800]
          ]
        }
      }
    });

    const res = factions(tmp);
    assert.ok(!res.rank.includes('id="fxRankHistory"'), "история должна выноситься в отдельный JSON, а не в HTML");
    assert.match(res.lead, /<svg id="fxEmblems"/, "спрайт эмблем должен быть в HTML");
    const hist = res.rankHistory;
    assert.ok(hist, "rankHistory должен возвращаться для записи в factions-rank-history.json");

    assert.deepEqual(hist.factions["f-evil"].reputation, [0, 150, 150, 300]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("места: 20 сначала, 25 / 30 / 40 - необязательные расширения на 2 / 5 / 10 уровне", () => {
  const { slotCap, slugOf } = factions;
  assert.deepEqual(slotCap(1, 15), { cap: 20, sure: true });
  assert.deepEqual(slotCap(4, 25), { cap: 25, sure: true });
  /* 2 уровень и 18 бойцов: расширение могли взять, а могли и нет - лимит неизвестен */
  assert.equal(slotCap(2, 18).sure, false);
  assert.deepEqual(slotCap(5, 26), { cap: 30, sure: true });
  assert.deepEqual(slotCap(12, 31), { cap: 40, sure: true });
  assert.equal(slugOf("Наёмники"), "naemniki");
  assert.match(slugOf("★★★"), /^g[0-9a-z]+$/);
});

test("адреса штабов: имя особыми символами читается буквами, одинаковые разведены, прежний адрес сохранён", () => {
  const { slugMap, plainName } = factions;
  const varta = "\u{1D415}\u{1D41A}\u{1D42B}\u{1D42D}\u{1D41A}",
    karateli = "\u{1D40A}\u{1D41A}\u{1D42B}\u{1D41A}\u{1D413}\u{1D41E}\u{1D40B}\u{1D422}";
  assert.equal(plainName(varta), "Varta");
  const map = slugMap([varta, "Варта", karateli, "Наёмники", "★★★"]);
  assert.deepEqual(map.get("Варта"), { slug: "varta", old: null });
  assert.deepEqual(map.get(varta), { slug: "varta-2", old: "g1bpk424" });
  assert.deepEqual(map.get(karateli), { slug: "karateli", old: "g12uzqyw" });
  assert.deepEqual(map.get("Наёмники"), { slug: "naemniki", old: null });
  assert.match(map.get("★★★").slug, /^g[0-9a-z]+$/);
  /* порядок имён в выгрузке на адреса не влияет */
  assert.deepEqual(slugMap(["Варта", "★★★", "Наёмники", karateli, varta]).get(varta), map.get(varta));
});

test("карточки группировок: вступления, уходы, уровень, места и лидер", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-cards-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), typeof data === "string" ? data : JSON.stringify(data));
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("top100/factions.json", { Evil: "#ff0000" });
    write("top100/clans.json", { clans: [{ name: "Evil", level: 2, members: 22, leader: { id: 2, name: "Второй" } }] });
    write("top100/clans-history.json", {
      clans: {
        Evil: [
          ["2026-10-20", 1, 19, 1],
          ["2026-10-21", 2, 20, 1],
          ["2026-10-22", 2, 22, 2]
        ]
      }
    });
    write("factions-info.json", { Evil: { motto: "Девиз", post: "https://vk.com/wall-1_1" } });
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-10-22"};');
    write("top100-players.json", {
      updated: "2026-10-22 12:00",
      dates: [0, 1, 2].map(d => Date.UTC(2026, 9, 20 + d, 9)),
      metrics: ["reputation", "bosses"],
      players: {
        1: {
          n: "Первый",
          g: "Good",
          l: 5,
          v: [10, 1],
          gh: [
            [0, "Evil"],
            [2, "Good"]
          ]
        },
        2: {
          n: "Второй",
          g: "Evil",
          l: 7,
          v: [50, 3],
          gh: [
            [0, ""],
            [1, "Evil"]
          ]
        }
      }
    });
    const res = factions(tmp);
    const evil = res.cards.factions.find(f => f.n === "Evil");
    assert.equal(evil.s, "evil");
    assert.equal(evil.cap, 25);
    assert.equal(evil.lead.id, "2");
    assert.equal(evil.post, "https://vk.com/wall-1_1");
    assert.deepEqual(
      evil.ev.map(e => e.d + " " + e.t + " " + (e.n || e.x)),
      [
        "2026-10-22 slots 20→25",
        "2026-10-22 leader Второй",
        "2026-10-22 left Первый",
        "2026-10-21 level 1→2",
        "2026-10-21 join Второй"
      ]
    );
    assert.deepEqual(evil.r[0].slice(0, 5), ["2", "Второй", 7, 50, 3]);
    assert.match(res.list, /data-fc-open="evil"/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("активность: карта players для «Личного дела» - все игроки выгрузки, приросты только при росте", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-act-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), typeof data === "string" ? data : JSON.stringify(data));
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("top100/factions.json", { Evil: "#ff0000" });
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-10-22"};');
    write("top100-players.json", {
      updated: "2026-10-22 12:00",
      dates: [0, 1, 2].map(d => Date.UTC(2026, 9, 20 + d, 9)),
      metrics: ["reputation", "bosses"],
      players: {
        1: {
          n: "Первый",
          g: "Evil",
          l: 5,
          v: [30, 2],
          s: [
            [0, 5, 10, 0],
            [2, 5, 30, 2]
          ]
        },
        2: { n: "Второй", g: "Evil", l: 7, v: [50, 3], s: [[0, 7, 50, 3]] },
        3: {
          n: "Одиночка",
          l: 4,
          v: [12, 0],
          s: [
            [0, 4, 2, 0],
            [2, 4, 12, 0]
          ]
        }
      }
    });
    const res = factions(tmp);
    const act = res.cards.players;
    /* за окно активности (все даты внутри недели) Первый набрал +20 репутации и +2 босса;
       пороги - медианы всех недельных приростов (15 и 2), очки 100 и 100, балл 100 */
    assert.deepEqual(act["1"], [100, 20, 2]);
    /* без роста - только балл, без разбивки */
    assert.deepEqual(act["2"], [0]);
    /* одиночка тоже в карте, хотя в составах группировок его нет: +10 репутации при пороге 15 = 67 очков */
    assert.deepEqual(act["3"], [33, 10, 0]);
    /* в составе штаба - как и раньше: балл и разбивка в строках бойцов, одиночки не попадают */
    const evil = res.cards.factions.find(f => f.n === "Evil");
    assert.deepEqual(evil.r.find(row => row[0] === "1").slice(6), [100, [20, 2]]);
    assert.ok(!evil.r.some(row => row[0] === "3"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("МОНОЛИТ: наследует шеврон, фон и цвет старого Монолита без учёта регистра", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-monolith-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), typeof data === "string" ? data : JSON.stringify(data));
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("assets/factions/monolith.webp", "stub");
    write("top100/factions.json", { Монолит: "#d9a52c" });
    write("top100/clans.json", {
      clans: [{ name: "МОНОЛИТ", level: 1, members: 2, leader: { id: 4817, name: "ХАРОН" } }]
    });
    write("factions-info.json", {});
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-11-18"};');
    write("top100-players.json", {
      metrics: ["reputation"],
      players: {
        4817: { n: "ХАРОН", g: "МОНОЛИТ", l: 11, v: [11018] }
      }
    });

    const res = factions(tmp);
    const mono = res.cards.factions.find(f => f.n === "МОНОЛИТ");
    assert.ok(mono);
    assert.equal(mono.k, "monolith");
    assert.equal(mono.c, "#d9a52c");
    assert.doesNotMatch(mono.e, /<text\b/);
    assert.match(mono.e, /#2aa7a3/);
    assert.match(res.list, /assets\/factions\/monolith\.webp/);
    assert.match(res.list, /--fx:#d9a52c/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("новичок в день появления: приход засчитывается, если игрок появился позже стартового среза", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-newcomer-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), typeof data === "string" ? data : JSON.stringify(data));
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("top100/factions.json", { Монолит: "#d9a52c" });
    write("top100/clans.json", {
      clans: [{ name: "МОНОЛИТ", level: 1, members: 2, leader: { id: 1, name: "Лидер" } }]
    });
    write("factions-info.json", {});
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-11-18"};');
    write("top100-players.json", {
      updated: "2026-11-18 03:01",
      dates: [0, 1, 2].map(d => Date.UTC(2026, 10, 16 + d, 9)),
      metrics: ["reputation"],
      players: {
        1: { n: "Старожил", g: "МОНОЛИТ", l: 11, v: [100], gh: [[0, "МОНОЛИТ"]] },
        2: { n: "Новичок", g: "МОНОЛИТ", l: 1, v: [10], gh: [[2, "МОНОЛИТ"]] }
      }
    });
    const res = factions(tmp);
    const mono = res.cards.factions.find(f => f.n === "МОНОЛИТ");
    assert.deepEqual(
      mono.ev.map(e => e.d + " " + e.t + " " + e.n),
      ["2026-11-18 join Новичок"]
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("военные: подхватывает тему military, шеврон, цвет и фон карточки", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-mil-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), typeof data === "string" ? data : JSON.stringify(data));
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("assets/factions/military.webp", fs.readFileSync(path.join(ROOT, "assets/factions/military.webp")));
    write("top100/factions.json", { Военные: "#8be4b0" });
    write("top100/clans.json", {
      clans: [{ name: "Военные", level: 2, members: 2, leader: { id: 1, name: "Командир" } }]
    });
    write("factions-info.json", {});
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-11-18"};');
    write("top100-players.json", {
      metrics: ["reputation"],
      players: { 1: { n: "Командир", g: "Военные", l: 22, v: [500] } }
    });

    const res = factions(tmp);
    const mil = res.cards.factions.find(f => f.n === "Военные");
    assert.ok(mil);
    assert.equal(mil.k, "military");
    assert.equal(mil.c, "#8be4b0");
    assert.doesNotMatch(mil.e, /<text\b/);
    assert.match(mil.e, /#8be4b0/);
    assert.match(mil.e, /#e0a24b/);
    assert.match(res.list, /assets\/factions\/military\.webp/);
    assert.match(res.list, /--fx:#8be4b0/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("активность: провал в серии (склейка тёзок или сброс) не уводит балл в минус и учитывает реальный рост", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-drop-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), typeof data === "string" ? data : JSON.stringify(data));
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("top100/factions.json", { МОНОЛИТ: "#d9a52c" });
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-11-19"};');
    /* 12 дневных точек; окно 7 дней начинается с индекса 4 */
    const dates = Array.from({ length: 12 }, (_, i) => Date.UTC(2026, 10, 8 + i, 3));
    write("top100-players.json", {
      updated: "2026-11-19 03:01",
      dates,
      metrics: ["reputation", "bosses"],
      players: {
        /* обычный активный игрок для задания якоря (+1000 реп, +10 боссов) */
        1: {
          n: "Ориентир",
          g: "МОНОЛИТ",
          l: 20,
          v: [5000, 50],
          s: [
            [4, 19, 4000, 40],
            [11, 20, 5000, 50]
          ]
        },
        /* игрок с приклеенной старой точкой 44233 до окна и реальным ростом 110 -> 792 внутри окна */
        7287: {
          n: "Бродяга",
          g: "МОНОЛИТ",
          l: 3,
          v: [792, 5],
          s: [
            [0, null, 44233, 181],
            [9, 1, 110, 1],
            [11, 3, 792, 5]
          ]
        }
      }
    });
    const res = factions(tmp);
    const act = res.cards.players["7287"];
    assert.ok(act[0] >= 0 && act[0] <= 100, "балл активности должен быть в [0, 100], получено " + act[0]);
    assert.deepEqual(act.slice(1), [682, 4]);
    assert.ok(act[0] > 0, "реальный рост внутри недели должен давать положительную активность");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("leaders в factions-cards.json: включает действующих и бывших лидеров из clans-history.json", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-lead-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, file),
      typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data)
    );
  };
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("top100/factions.json", { Долг: "#d9534f" });
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-11-19"};');
    write("top100/clans.json", {
      clans: [{ name: "Долг", level: 5, members: 10, leader: { id: 202, name: "НовыйЛидер" } }]
    });
    write("top100/clans-history.json", {
      clans: {
        Долг: [
          ["2026-10-10", 4, 8, 101],
          ["2026-11-10", 5, 10, 202]
        ]
      }
    });
    write("top100-players.json", {
      updated: "2026-11-19 03:01",
      dates: [Date.UTC(2026, 10, 19)],
      metrics: ["reputation"],
      players: {
        101: { n: "БывшийЛидер", g: "Долг", l: 20, v: [1000] },
        202: { n: "НовыйЛидер", g: "Долг", l: 25, v: [2000] }
      }
    });
    const res = factions(tmp);
    assert.deepEqual(res.cards.leaders["202"], [1, "Долг"]);
    assert.deepEqual(res.cards.leaders["101"], [0, "Долг"]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Активность по дням: пороги своей даты, выход роста из окна и отсутствие будущих данных", () => {
  const dates = [0, 1, 2, 8, 9].map(i => Date.UTC(2026, 10, 1 + i));
  const players = {
    1: {
      s: [
        [0, 1, 0],
        [1, 1, 10]
      ]
    },
    2: {
      s: [
        [0, 1, 0],
        [1, 1, 10],
        [2, 1, 30]
      ]
    },
    3: {
      s: [
        [2, 1, 10000],
        [3, 1, 10020]
      ]
    }
  };
  const { activity, actPlayers } = factions.playerActivity({ players, dates, metrics: ["reputation"] });
  assert.deepEqual(activity[1], [1, 100, 2, 50, 3, 0]);
  assert.deepEqual(activity[2], [1, 100, 4, 0]);
  assert.deepEqual(activity[3], [2, 0, 3, 100]);
  for (const [id, series] of Object.entries(activity)) assert.equal(series.at(-1), actPlayers[id][0]);
});

test("Активность по дням: цена талантов, пропуск поля и сброс счётчика", () => {
  const players = {
    1: {
      s: [
        [0, 1, 2],
        [1, 1, 3],
        [2, 1, null],
        [3, 1, 1],
        [4, 1, 2]
      ]
    },
    2: {
      s: [
        [0, 1, 0],
        [1, 1, 4]
      ]
    }
  };
  const result = factions.playerActivity({ players, dates: [0, 1, 2, 3, 4], metrics: ["talents"] }, n => n * n);
  assert.deepEqual(result.activity[1], [1, 48, 4, 67]);
  assert.deepEqual(result.actPlayers[1], [67, 8]);
});

test("порядок карточек: по умолчанию активность за 30 дней, старый рост не считается", () => {
  const { recentActivity } = factions;
  assert.deepEqual(recentActivity({ dates: [], metrics: ["reputation"], factions: { "f-a": {} } }, 30), { "f-a": 0 });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-factions-30-"));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), typeof data === "string" ? data : JSON.stringify(data));
  };
  const player = (g, values) => ({ n: g, g, l: 1, v: [values.at(-1)], s: values.map((v, i) => [i, 1, v]) });
  try {
    write("ui.js", fs.readFileSync(path.join(ROOT, "ui.js"), "utf8"));
    write("top100/factions.json", {});
    write("top100/clans.json", { clans: ["Old", "Fresh", "Half"].map(name => ({ name, level: 1, members: 1 })) });
    write("factions-info.json", {});
    write("top100-data.js", 'window.TOP100_HISTORY={"id":"2026-12-25"};');
    write("top100-players.json", {
      /* 25.11 - ровно за 30 дней до последней выгрузки: рост до неё в окно не входит */
      dates: ["2026-10-10", "2026-11-25", "2026-11-26", "2026-12-25"].map(d => Date.parse(d)),
      metrics: ["reputation"],
      players: {
        1: player("Old", [1000, 9000, 9000, 9000]),
        2: player("Fresh", [0, 100, 200, 500]),
        3: player("Half", [0, 1000, 1200, 1200])
      }
    });
    const res = factions(tmp);
    assert.deepEqual(recentActivity(res.rankHistory, 30), { "f-old": 0, "f-fresh": 100, "f-half": 50 });
    const cards = [
      ...res.list.matchAll(
        /id="(f-[^"]+)"[\s\S]*?data-fx-place>(\d+)<[\s\S]*?data-fx-value>(\d+)<[\s\S]*?data-fx-bar style="width:(\d+)%/g
      )
    ].map(m => m.slice(1));
    assert.deepEqual(cards, [
      ["f-fresh", "1", "100", "100"],
      ["f-half", "2", "50", "50"],
      ["f-old", "3", "0", "0"]
    ]);
    assert.deepEqual(
      res.cards.factions.map(f => [f.s, f.rank]).sort(),
      [
        ["fresh", 3],
        ["half", 2],
        ["old", 1]
      ],
      "место за всё время - в штабе"
    );
    const top = [...res.lead.matchAll(/<em>(\d)<\/em><b>([^<]+)<\/b><strong>(\d+)</g)].map(m => m.slice(1));
    assert.deepEqual(
      top,
      [
        ["1", "Fresh", "100"],
        ["2", "Half", "50"],
        ["3", "Old", "0"]
      ],
      "знамёна сразу за месяц, в порядке карточек"
    );
    assert.deepEqual(
      [...res.rank.matchAll(/data-rank-period="(\w+)" aria-pressed="true"/g)].map(m => m[1]),
      ["d30"],
      "период по умолчанию - месяц"
    );
    const html = fs.readFileSync(path.join(ROOT, "factions.html"), "utf8");
    assert.match(html, /<select id="fxSort"[^>]*><option value="rank">/, "список по умолчанию - по рейтингу");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
