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
  return { list: root.innerHTML, sheet: opened.body, bar: opened.bar };
}

/* «Новости Зоны»: лист открывается кнопкой .zn-open; sheet - то, что news.js передал в news-sheet.js */
function openZoneNewsSheet(entry) {
  const src = read("news.js");
  const window = {
    ZONE_NEWS: [entry],
    NewsLinks: { render: t => t.replace(/Трифоныч/g, "<a>$&</a>") }
  };
  let click = null,
    sheet = null;
  const root = {
    innerHTML: "",
    querySelector: () => null,
    addEventListener: (type, fn) => {
      if (type === "click") click = fn;
    }
  };
  const li = { getAttribute: () => "0" };
  const btn = { closest: sel => (sel === ".zn-open" ? btn : sel === ".zn-item" ? li : null) };
  window.ZoneNewsSheet = { open: o => (sheet = o), entryId: () => "zn" };
  vm.runInNewContext(src.slice(src.indexOf("(function () {")), {
    window,
    document: { getElementById: id => (id === "zoneNews" ? root : null), createElement: () => ({}) },
    location: { hash: "" }
  });
  click({ target: btn });
  return { list: root.innerHTML, sheet };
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

test("«Новости сайта»: прощание outro стоит после пунктов в ленте и на листе, без поля его нет", () => {
  const base = { date: "2026-12-24", title: "Запись", lead: "Начало", items: [["new", "Пункт"]] };
  const { list, sheet } = openSiteNewsSheet({ ...base, outro: "Спасибо, Трифоныч!" });
  for (const html of [list, sheet])
    assert.match(html, /Пункт<\/span><\/li><\/ul><p class="news-outro">Спасибо, <a>Трифоныч<\/a>!<\/p>/);
  const plain = openSiteNewsSheet(base);
  for (const html of [plain.list, plain.sheet]) assert.ok(!html.includes("news-outro"));
});

test("названия новостей - обычный текст: ник и группировка в них не становятся ссылками", () => {
  const title = "Трифоныч держит вершину";
  const site = openSiteNewsSheet({ date: "2026-12-24", title, lead: "Трифоныч впереди", items: [] });
  assert.ok(site.list.includes('<b title="' + title + '">' + title + "</b>"));
  assert.ok(site.sheet.includes(">" + title + "</h2>"));

  const zone = openZoneNewsSheet({ date: "2026-12-24", title, text: "Трифоныч впереди" });
  assert.ok(zone.list.includes('<b class="zn-title">' + title + "</b>"));
  assert.ok(zone.sheet.body.includes(">" + title + "</h2>"));
  for (const html of [zone.list, zone.sheet.body]) assert.match(html, /<a>Трифоныч<\/a> впереди/);
});

test("лист новости: «Мы в ВК» в шапке есть всегда, внизу - только пост официального сообщества", () => {
  const url = "https://vk.ru/wall-239092289_1";
  const group = /VK_GROUP = "([^"]+)"/.exec(read("news.js"))[1];
  for (const n of [{ url }, {}]) {
    const { sheet } = openZoneNewsSheet({ date: "2026-12-24", title: "Запись", text: "Текст", ...n });
    assert.equal(sheet.actions.split('href="' + group + '"').length - 1, 1);
    assert.match(sheet.actions, /Мы в ВК/);
    assert.ok(!sheet.body.includes(group));
    assert.equal(sheet.body.includes("Читать в официальном сообществе ВК «Сердце Зоны»"), !!n.url);
  }
});

test("портреты и имена Маяка и Линзы открывают карточки, для каждой есть текст и портрет", () => {
  const zone = openZoneNewsSheet({ date: "2026-12-24", title: "Запись", text: "Текст" });
  const site = openSiteNewsSheet({ date: "2026-12-24", title: "Запись", items: [] });
  for (const html of [zone.list, zone.sheet.bar]) assert.match(html, /<button[^>]* data-character="mayak"/);
  for (const html of [site.list, site.bar]) assert.match(html, /<button[^>]* data-character="linza"/);

  let click = null,
    card = null;
  const el = () => ({
    setAttribute() {},
    addEventListener() {},
    showModal() {
      this.shown = true;
    }
  });
  vm.runInNewContext(read("characters.js"), {
    window: { innerWidth: 1000 },
    document: {
      documentElement: { clientWidth: 1000, style: {}, classList: { contains: () => false, add() {} } },
      body: { appendChild() {} },
      createElement: () => (card = el()),
      addEventListener: (type, fn) => (click = fn)
    }
  });
  for (const [id, name] of [
    ["mayak", "Маяк"],
    ["linza", "Линза"]
  ]) {
    const btn = { closest: () => btn, getAttribute: () => id };
    click({ target: btn });
    assert.ok(card.shown);
    assert.ok(card.innerHTML.includes(">" + name + "</h2>"));
    const img = /src="\/(assets\/[^"]+)"/.exec(card.innerHTML)[1];
    assert.ok(fs.existsSync(path.join(ROOT, img)));
  }
  assert.match(read("index.html"), /<script src="characters\.js" defer>/);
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

test("«Информация»: разделы и вкладки «Прогресса» меняются без View Transition - со снимком сцены пропадала строка разделов", () => {
  for (const f of ["info.js", "info-tasks.js"]) assert.doesNotMatch(read(f), /__vt\(/, f);
  assert.doesNotMatch(read("styles.css"), /#lvMain\s*\{[^}]*view-transition-name/);
});

test("новости Зоны: длинный выпуск в списке показан началом с кнопкой, на листе - целиком", () => {
  const long = Array.from({ length: 40 }, (_, i) => "Предложение номер " + i + " про Зону.").join(" ");
  const zone = openZoneNewsSheet({ date: "2026-12-24", title: "Выпуск", text: long });
  assert.match(zone.list, /<div class="zn-clip"><p class="zn-text">/);
  assert.match(zone.list, /class="zn-read"[^>]*>Читать выпуск</);
  assert.ok(zone.sheet.body.includes("Предложение номер 39") && !zone.sheet.body.includes("zn-clip"));
  const short = openZoneNewsSheet({ date: "2026-12-24", title: "Выпуск", text: "Коротко" });
  assert.ok(!short.list.includes("zn-clip"));
});
