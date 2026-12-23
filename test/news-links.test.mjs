/* news-links.js: автоматические ссылки на ники игроков и группировки в новостях; build-news-links.js: данные индекса. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import buildNewsLinks from "../build-news-links.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = {
  players: [
    ["986", "🦅 Трифоныч"],
    ["133", "🦅 Ымгыр"],
    ["523", "🦅Neutral"],
    ["3609", "Игорь Закиров"],
    ["388", "«Cвобода» Чехов"],
    ["1141", "[Вольный сталкер] Фунт"],
    ["1342", "🦅 Леший"],
    ["155", "Максим"],
    ["1624", "Тихий"],
    ["144", "Прогресс"],
    ["11655", "Старый"],
    ["12255", "Монолит"],
    ["12834", "AnLock (Varta)"]
  ],
  factions: [
    ["naemniki", "Наёмники"],
    ["dolg", "Долг"],
    ["svoboda", "Свобода"],
    ["rassvet", "Рассвет"],
    ["voennye-stalkery", "Военные Сталкеры"],
    ["voennye", "Военные"],
    ["volnye-stalkery", "Вольные сталкеры"],
    ["uchenye-2", "Учёные 2"],
    ["monolit", "МОНОЛИТ"],
    ["night-shift", "Night Shift"]
  ]
};
function loadLinks(data = DATA) {
  const ctx = { NEWS_LINKS: data };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "news-links.js"), "utf8"), ctx, { filename: "news-links.js" });
  return ctx.NewsLinks;
}
/* ссылки из готового HTML: текст -> адрес (P:id, F:slug, promo) */
const linksOf = html =>
  [...html.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].map(m => {
    const attrs = m[1];
    const pc = /data-pc-open="(\d+)"/.exec(attrs);
    const fc = /data-fc-open="([^"]+)"/.exec(attrs);
    return m[2] + "→" + (pc ? "P:" + pc[1] : fc ? "F:" + fc[1] : "promo");
  });

test("news-links: ники игроков - эмодзи-префикс, склонение, ядро без префикса, имя с фамилией", () => {
  const NL = loadLinks();
  assert.deepEqual(linksOf(NL.render("У 🦅Трифоныча 136 очков, а 🦅 Ымгыру ещё далеко, и 🦅 Лешему тоже.")), [
    "🦅Трифоныча→P:986",
    "🦅 Ымгыру→P:133",
    "🦅 Лешему→P:1342"
  ]);
  const neutral = NL.render("Рейтинг возглавил «Наёмник» Neutral, а Neutral в одиночку наколотил урон.");
  assert.deepEqual(linksOf(neutral), ["Neutral→P:523"]);
  assert.match(neutral, /<\/a>, а Neutral в одиночку/);
  assert.deepEqual(linksOf(NL.render("Победители: Игорь Закиров и Виталий Шабалин")), ["Игорь Закиров→P:3609"]);
  /* служебные скобки и кавычки входят в ссылку, если это часть ника */
  assert.deepEqual(linksOf(NL.render("Отряд [Вольный сталкер] Фунт и «Cвобода» Чехов на связи")), [
    "[Вольный сталкер] Фунт→P:1141",
    "«Cвобода» Чехов→P:388"
  ]);
  /* закрывающая скобка в конце ника не отрывается от ссылки */
  const paren = NL.render("В логе видно, как AnLock (Varta) бьёт соперника");
  assert.deepEqual(linksOf(paren), ["AnLock (Varta)→P:12834"]);
  assert.match(paren, /<a[^>]*>AnLock \(Varta\)<\/a> бьёт/);
});

test("news-links: обычные слова и названия не превращаются в ссылки", () => {
  const NL = loadLinks();
  for (const text of [
    "Сталкеры идут на рассвете, это долг каждого - свобода выбора.",
    "Старые рекорды. Старый фон. Тихий охотник. Прогресс по уровням.",
    "Победители: Трифоныч Первый, Влад Мельников, Максим Федоренко.",
    "монолит и свобода, играет роль"
  ])
    assert.deepEqual(linksOf(NL.render(text)), [], text);
});

test("news-links: группировки - падежи и названия тем, игрок-однофамилец уступает группировке", () => {
  const NL = loadLinks();
  assert.deepEqual(
    linksOf(
      NL.render(
        "Рейд Наёмников, Долга и Свободы; темы «Военные Сталкеры», «Учёные 2», Вольные сталкеры и Night Shift, а также Монолит."
      )
    ),
    [
      "Наёмников→F:naemniki",
      "Долга→F:dolg",
      "Свободы→F:svoboda",
      "Военные Сталкеры→F:voennye-stalkery",
      "Учёные 2→F:uchenye-2",
      "Вольные сталкеры→F:volnye-stalkery",
      "Night Shift→F:night-shift",
      "Монолит→F:monolit"
    ]
  );
  assert.match(NL.render("Наёмники"), /href="\/f\/naemniki" data-fc-open="naemniki"/);
  const voen = NL.render("«Военные» и Военные действия");
  assert.deepEqual(linksOf(voen), ["Военные→F:voennye"]);
  assert.match(voen, /и Военные действия$/);
});

test("news-links: каждый ник и каждая группировка выделяются в выпуске один раз", () => {
  const NL = loadLinks();
  const html = NL.render("Наёмники и Наёмники, Долг против Долга, потом снова Наёмники");
  assert.deepEqual(linksOf(html), ["Наёмники→F:naemniki", "Долг→F:dolg"]);
  assert.match(html, /, потом снова Наёмники$/);
  /* общий seen переносит правило на несколько абзацев одного выпуска */
  const seen = new Set();
  const p1 = NL.render("На Старых Фермах Night Shift против Долга", { seen });
  const p2 = NL.render("Наёмники, Night Shift и Долг снова в деле", { seen });
  assert.deepEqual(linksOf(p1), ["Night Shift→F:night-shift", "Долга→F:dolg"]);
  assert.deepEqual(linksOf(p2), ["Наёмники→F:naemniki"]);
  /* linkHtml помнит выделенное между вызовами с общим seen */
  const hseen = new Set();
  const h1 = NL.linkHtml("<b>Свобода</b> и Рассвет, затем Свобода", { seen: hseen });
  const h2 = NL.linkHtml("Рассвет и Свобода", { seen: hseen });
  assert.deepEqual(linksOf(h1), ["Свобода→F:svoboda", "Рассвет→F:rassvet"]);
  assert.deepEqual(linksOf(h2), []);
  /* явный игрок тоже выделяется один раз */
  const ex = NL.render("Неизвестный и снова Неизвестный", { explicit: [{ id: 5, name: "Неизвестный" }] });
  assert.deepEqual(linksOf(ex), ["Неизвестный→P:5"]);
});

test("news-links: явные players, промокод и экранирование", () => {
  const NL = loadLinks();
  const html = NL.render("Игрок Неизвестный и код XYZ9, Наёмники <script>", {
    explicit: [{ id: 5, name: "Неизвестный" }],
    promo: { code: "XYZ9", url: "https://vk.ru/app54612839#promo=XYZ9" }
  });
  assert.deepEqual(linksOf(html), ["Неизвестный→P:5", "XYZ9→promo", "Наёмники→F:naemniki"]);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /class="zn-promo"[^>]*target="_blank"/);
  /* без данных индекса промокод и явные ники всё равно работают */
  const NL0 = loadLinks(null);
  assert.deepEqual(
    linksOf(
      NL0.render("Код XYZ9 от Неизвестный", {
        explicit: [{ id: 5, name: "Неизвестный" }],
        promo: { code: "XYZ9", url: "https://x" }
      })
    ),
    ["XYZ9→promo", "Неизвестный→P:5"]
  );
});

test("news-links: linkHtml трогает только текст вне тегов и вне <a>/<button>", () => {
  const NL = loadLinks();
  const html = NL.linkHtml(
    'Смотри <a href="/factions">Наёмники</a> и <button type="button" class="ny-news-cards" hidden>Долг</button>, а тут Наёмники, Свобода и &laquo;Монолит&raquo;'
  );
  assert.match(html, /<a href="\/factions">Наёмники<\/a>/);
  assert.match(html, /<button type="button" class="ny-news-cards" hidden>Долг<\/button>/);
  assert.equal(linksOf(html).length, 4);
  assert.match(html, /&laquo;<a[^>]*>Монолит<\/a>&raquo;/);
});

test("build-news-links: данные индекса из выгрузки игроков и карточек группировок", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-news-links-"));
  try {
    fs.writeFileSync(
      path.join(tmp, "top100-players.json"),
      JSON.stringify({
        players: {
          1: { n: "  Иван   Петров " },
          2: { n: "🐦‍🔥" },
          3: { n: "" },
          4: { n: "🦅 Трифоныч" }
        }
      })
    );
    const data = buildNewsLinks(tmp, { cards: { factions: [{ s: "dolg", n: "Долг" }] } });
    assert.deepEqual(data.players, [
      ["1", "Иван Петров"],
      ["4", "🦅 Трифоныч"]
    ]);
    assert.deepEqual(data.factions, [["dolg", "Долг"]]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
