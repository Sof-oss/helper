/* Регрессии интерфейса: ссылки в новостях (во вступлении - есть, в названии - нет) и нулевой прирост в Топ-100 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

/* лист открывается кликом по .news-open; возвращает разметку, которую changelog.js передал в news-sheet.js */
function openSiteNewsSheet(entry) {
  const src = read("changelog.js");
  const script = src.slice(src.indexOf("(function(){"));
  let click = null,
    opened = null;
  const classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  const root = {
    innerHTML: "",
    classList,
    querySelector: () => null,
    addEventListener: (type, fn) => {
      if (type === "click") click = fn;
    }
  };
  const row = { getAttribute: () => "0" };
  const target = { classList: { contains: c => c === "news-open" } };
  target.closest = sel => (sel.includes(".news-open") ? target : sel === ".news-entry" ? row : null);
  const window = {
    CHANGELOG: [entry],
    ZoneNewsSheet: { open: o => (opened = o), entryId: () => "sn" },
    /* как NewsLinks.linkHtml: ник становится ссылкой один раз на запись, дальше его держит общий seen */
    NewsLinks: {
      linkHtml: (html, { seen }) =>
        html.replace(/Трифоныч/g, m => {
          if (seen.has(m)) return m;
          seen.add(m);
          return "<a>" + m + "</a>";
        })
    }
  };
  vm.runInNewContext(script, {
    window,
    document: { getElementById: id => (id === "homeNews" ? root : null), querySelector: () => null },
    localStorage: { getItem: () => null, setItem() {} },
    requestAnimationFrame() {},
    location: { hash: "" }
  });
  click({ target, preventDefault() {}, stopPropagation() {} });
  return { list: root.innerHTML, sheet: opened.body };
}

test("«Новости сайта»: на листе ссылка стоит при первом упоминании, во вступлении, как и в ленте", () => {
  const { list, sheet } = openSiteNewsSheet({
    date: "2026-12-24",
    title: "Запись",
    lead: "Спасибо, Трифоныч!",
    items: [["fix", "Трифоныч нашёл ошибку"]]
  });
  for (const html of [list, sheet]) {
    assert.match(html, /Спасибо, <a>Трифоныч<\/a>!/);
    assert.equal(html.split("<a>").length - 1, 1);
  }
});

test("названия новостей - обычный текст: ник и группировка в них не становятся ссылками", () => {
  const title = "Трифоныч держит вершину";
  const site = openSiteNewsSheet({ date: "2026-12-24", title, lead: "Трифоныч впереди", items: [] });
  assert.ok(site.list.includes('<b title="' + title + '">' + title + "</b>"));
  assert.ok(site.sheet.includes(">" + title + "</h2>"));

  /* «Новости Зоны»: links() отдаёт текст в NewsLinks.render, лист открывается кнопкой .zn-open */
  const src = read("news.js");
  const window = {
    ZONE_NEWS: [{ date: "2026-12-24", title, text: "Трифоныч впереди" }],
    NewsLinks: { render: t => t.replace(/Трифоныч/g, "<a>$&</a>") }
  };
  let click = null,
    sheet = "";
  const root = {
    innerHTML: "",
    querySelector: () => null,
    addEventListener: (type, fn) => {
      if (type === "click") click = fn;
    }
  };
  const li = { getAttribute: () => "0" };
  const btn = { closest: sel => (sel === ".zn-open" ? btn : sel === ".zn-item" ? li : null) };
  window.ZoneNewsSheet = { open: o => (sheet = o.body), entryId: () => "zn" };
  vm.runInNewContext(src.slice(src.indexOf("(function () {")), {
    window,
    document: { getElementById: id => (id === "zoneNews" ? root : null), createElement: () => ({}) },
    location: { hash: "" }
  });
  click({ target: btn });
  assert.ok(root.innerHTML.includes('<b class="zn-title">' + title + "</b>"));
  assert.ok(sheet.includes(">" + title + "</h2>"));
  for (const html of [root.innerHTML, sheet]) assert.match(html, /<a>Трифоныч<\/a> впереди/);
});

test("лист новости: ссылка на группу ВК только там, где нет «Читать в ВК»", () => {
  assert.match(read("news.js"), /vkLink\(n\) \+\s*\(n\.url\s*\? ""\s*: vkGroup\("zn-vk-sheet"/);
});

/* top100.js - обычный скрипт страницы: берём из него одну функцию разметки прироста */
function deltaCell(changes, nick) {
  const src = read("top100.js");
  const from = src.indexOf("function metricDeltaMarkup(");
  const fn = src.slice(from, src.indexOf("\n}\n", from) + 2);
  return vm.runInNewContext(fn + `;metricDeltaMarkup(${JSON.stringify(nick)}, "talents")`, {
    periodChanges: () => changes,
    periodPhrase: () => "за сутки",
    escAttr: String,
    fmt: String,
    TREND_UP: "",
    TREND_DOWN: ""
  });
}

test("Топ-100: пропущенный в данных ноль - «Без изменений», а новичок списка - «Нет данных»", () => {
  const changes = { delta: { talents: { Альфа: 50 } }, rank: { talents: { Новичок: null, Гамма: -1 } } };
  assert.match(deltaCell(changes, "Альфа"), /class="t100-delta up".*\+50/);
  assert.match(deltaCell(changes, "Бета"), /class="t100-delta same" title="Без изменений.*>0</);
  assert.match(deltaCell(changes, "Гамма"), /class="t100-delta same"/); // место сменилось, показатель нет
  assert.match(deltaCell(changes, "Новичок"), /class="t100-delta none" title="Нет данных/);
  assert.match(deltaCell({ delta: { talents: { Альфа: 50 } } }, "Бета"), /class="t100-delta none"/); // мест нет - судить не по чему
});
