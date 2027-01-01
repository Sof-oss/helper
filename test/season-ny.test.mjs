import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

const ny = require("../season-ny.js");

test("SEASON_NY: окно с 1 декабря по 23 января в режиме auto", () => {
  assert.equal(ny.SEASON_NY.mode, "auto");
  assert.equal(ny.SEASON_NY.from, "12-01");
  assert.equal(ny.SEASON_NY.to, "01-23");

  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2026-12-01T12:00:00")), true);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2026-12-31T23:59:00")), true);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2027-01-23T23:59:00")), true);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2027-01-24T00:00:00")), false);
  assert.equal(ny.inSeasonWindow(ny.SEASON_NY, new Date("2026-11-30T12:00:00")), false);
  assert.equal(ny.inSeasonWindow({ mode: "off", from: "12-01", to: "01-15" }, new Date("2026-12-25T12:00:00")), false);
  assert.equal(ny.inSeasonWindow({ mode: "on", from: "12-01", to: "01-15" }, new Date("2026-07-10T12:00:00")), true);

  const src = read("season-ny.js");
  for (const v of ["--ny-hero", "--ny-hero-800"]) assert.ok(src.includes(v), v);
});

test("normalizePref: только вкл/выкл без уровней интенсивности", () => {
  assert.equal(ny.normalizePref(undefined), "on");
  assert.equal(ny.normalizePref(null), "on");
  assert.equal(ny.normalizePref(""), "on");
  assert.equal(ny.normalizePref("on"), "on");
  assert.equal(ny.normalizePref("blizzard"), "on");
  assert.equal(ny.normalizePref("off"), "off");
});

test("normalizeEggPage и sanitizeFoundPages: приведение URL разделов и защита от дублей", () => {
  assert.equal(ny.normalizeEggPage("/"), "/");
  assert.equal(ny.normalizeEggPage("/index.html"), "/");
  assert.equal(ny.normalizeEggPage("/info-bosses.html"), "/info");
  assert.equal(ny.normalizeEggPage("/guide/vylazki/"), "/guides");
  assert.equal(ny.normalizeEggPage("/build"), "/calculator");
  assert.equal(ny.normalizeEggPage("/factions"), null);

  assert.deepEqual(ny.sanitizeFoundPages(["/", "/", "/unknown", "/top100"]), ["/", "/top100"]);
  assert.deepEqual(ny.sanitizeFoundPages("bad"), []);
});

test("computeEggToast: подсчёт тайников, подсказки и открытие звания «Снежный сталкер»", () => {
  const first = ny.computeEggToast([], "/", false);
  assert.equal(first.fresh, true);
  assert.equal(first.unlocked, false);
  assert.equal(first.countText, "Тайник найден: 1 из 6");
  assert.equal(first.hintText, "");

  const five = ny.computeEggToast(["/", "/info", "/top100", "/compare", "/calculator"], "/", true);
  assert.equal(five.fresh, false);
  assert.equal(five.countText, "Этот уже найден: 5 из 6");
  assert.match(five.hintText, /Гайды/);

  const sixNoMe = ny.computeEggToast(["/", "/info", "/top100", "/compare", "/calculator"], "/guides", false);
  assert.equal(sixNoMe.fresh, true);
  assert.equal(sixNoMe.unlocked, true);
  assert.match(sixNoMe.countText, /6 из 6/);
  assert.match(sixNoMe.hintText, /Это я/);

  const sixMe = ny.computeEggToast(["/", "/info", "/top100", "/compare", "/calculator"], "/guides", true);
  assert.match(sixMe.hintText, /Снежный сталкер/);
});

test("isHomePage и rollSnowmanShot: Сидорович на главной и реальный урон билда по снеговику", () => {
  assert.equal(ny.isHomePage("/"), true);
  assert.equal(ny.isHomePage("/index.html"), true);
  assert.equal(ny.isHomePage("/index"), true);
  assert.equal(ny.isHomePage("/calculator"), false);
  assert.equal(ny.isHomePage("/top100"), false);

  const snap = {
    weapons: {
      gauss: { name: "Гаусс", damage: 1250, critChance: 0.25, critBonus: 320, kind: "paid" },
      gl: { name: "Гранатомёт", damage: 410, critChance: 0.1, critBonus: 90, kind: "paid" },
      grenade: { name: "Граната", damage: 180, critChance: 0, critBonus: 20, kind: "paid" },
      auto: { name: "Автомат", damage: 200, firstBonus: 0.5, kind: "free" },
      pistol: { name: "Пистолет", damage: 150, firstBonus: 0.5, kind: "free" },
      knife: { name: "Нож", damage: 140, firstBonus: 0.5, kind: "free" }
    }
  };

  const gaussBase = ny.rollSnowmanShot(snap, "gauss", 1, 0.8);
  assert.equal(gaussBase.weaponKey, "gauss");
  assert.equal(gaussBase.damage, 1250);
  assert.equal(gaussBase.crit, false);
  assert.equal(gaussBase.label, "Гаусс -1 250");

  const gaussCrit = ny.rollSnowmanShot(snap, "gauss", 2, 0.1);
  assert.equal(gaussCrit.crit, true);
  assert.equal(gaussCrit.damage, 1570);
  assert.equal(gaussCrit.label, "КРИТ! Гаусс -1 570");

  const ambush = ny.rollSnowmanShot(snap, "auto", 1, 0.5);
  assert.equal(ambush.ambush, true);
  assert.equal(ambush.damage, 300);
  assert.equal(ambush.label, "ЗАСАДА! Автомат -300");

  const autoRegular = ny.rollSnowmanShot(snap, "auto", 2, 0.5);
  assert.equal(autoRegular.ambush, false);
  assert.equal(autoRegular.damage, 200);
  assert.equal(autoRegular.label, "Автомат -200");

  const cycled2 = ny.rollSnowmanShot(snap, null, 2, 0.9);
  assert.equal(cycled2.weaponKey, "gl");
  assert.equal(cycled2.damage, 410);
});

test("сюжет сезона: отсчёт до 31 декабря, куранты, салют 1-7 января, Рождество, Старый Новый год", () => {
  assert.equal(ny.getSeasonId(new Date("2026-12-04T12:00:00")), "2026-2027");
  assert.equal(ny.getSeasonId(new Date("2027-01-10T12:00:00")), "2026-2027");
  assert.equal(ny.getSeasonId(new Date("2027-12-01T12:00:00")), "2027-2028");

  assert.equal(ny.pluralDaysRu(1), "1 день");
  assert.equal(ny.pluralDaysRu(3), "3 дня");
  assert.equal(ny.pluralDaysRu(11), "11 дней");
  assert.equal(ny.pluralDaysRu(21), "21 день");
  assert.equal(ny.pluralDaysRu(28), "28 дней");

  assert.equal(ny.getSeasonPhase(new Date("2026-12-15T12:00:00")), "pre-ny");
  assert.equal(ny.getSeasonPhase(new Date("2026-12-31T23:55:10")), "eve");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-01T00:00:05")), "ny-week");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-06T23:59:00")), "ny-week");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-07T12:00:00")), "christmas");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-10T12:00:00")), "mid-jan");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-13T18:00:00")), "old-ny");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-14T22:00:00")), "old-ny");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-15T12:00:00")), "mid-jan");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-22T12:00:00")), "mid-jan");
  assert.equal(ny.getSeasonPhase(new Date("2027-01-23T12:00:00")), "finale");
  assert.equal(ny.hasFireworks(new Date("2027-01-15T12:00:00")), false);
  assert.equal(ny.hasFireworks(new Date("2027-01-23T12:00:00")), false);

  const cd = ny.getCountdownToMidnight(new Date("2026-12-31T23:55:10"));
  assert.equal(cd.hhmmss, "00:04:50");
  assert.equal(cd.text, "До курантов: 00:04:50");

  assert.equal(ny.hasFireworks(new Date("2026-12-31T23:59:59")), false);
  assert.equal(ny.hasFireworks(new Date("2027-01-01T00:00:00")), true);
  assert.equal(ny.hasFireworks(new Date("2027-01-07T12:00:00")), true);
  assert.equal(ny.hasFireworks(new Date("2027-01-09T12:00:00")), false);
  assert.equal(ny.hasFireworks(new Date("2027-01-13T12:00:00")), true);
  assert.equal(ny.hasFireworks(new Date("2027-01-14T23:59:59")), true);

  const dec = ny.getGreetingContent(new Date("2026-12-04T12:00:00"));
  assert.equal(dec.upcoming, true);
  assert.match(dec.title, /С наступающим Новым годом/);
  assert.equal(dec.countdown, "До Нового года: 28 дней");

  const nyEve = ny.getGreetingContent(new Date("2026-12-31T23:55:10"));
  assert.equal(nyEve.phase, "eve");
  assert.equal(nyEve.liveCountdown, true);
  assert.equal(nyEve.countdown, "До курантов: 00:04:50");

  const jan = ny.getGreetingContent(new Date("2027-01-05T12:00:00"));
  assert.equal(jan.phase, "ny-week");
  assert.equal(jan.upcoming, false);
  assert.equal(jan.fireworks, true);
  assert.match(jan.title, /С Новым 2027 годом/);

  const xmas = ny.getGreetingContent(new Date("2027-01-07T12:00:00"));
  assert.equal(xmas.christmas, true);
  assert.equal(xmas.fireworks, true);
  assert.match(xmas.title, /С Рождеством/);

  const oldNy = ny.getGreetingContent(new Date("2027-01-13T12:00:00"));
  assert.equal(oldNy.oldNewYear, true);
  assert.equal(oldNy.fireworks, true);
  assert.match(oldNy.title, /Со Старым Новым годом/);

  assert.equal(ny.shouldShowGreeting("", "on", new Date("2026-12-04T12:00:00")), true);
  assert.equal(ny.shouldShowGreeting("2026-2027:pre-ny", "on", new Date("2026-12-20T12:00:00")), false);
  assert.equal(ny.shouldShowGreeting("2026-2027", "on", new Date("2026-12-20T12:00:00")), false);
  assert.equal(ny.shouldShowGreeting("2026-2027:pre-ny", "on", new Date("2026-12-31T18:00:00")), true);
  assert.equal(ny.shouldShowGreeting("2026-2027:eve", "on", new Date("2027-01-01T00:01:00")), true);
  assert.equal(ny.shouldShowGreeting("2026-2027:ny-week", "on", new Date("2027-01-07T10:00:00")), true);
  assert.equal(ny.shouldShowGreeting("2026-2027:christmas", "on", new Date("2027-01-13T10:00:00")), true);
  assert.equal(ny.shouldShowGreeting("2026-2027:old-ny", "on", new Date("2027-01-14T18:00:00")), false);
  assert.equal(ny.shouldShowGreeting("", "off", new Date("2026-12-04T12:00:00")), false);
});

test("drawSidorLine: случайный порядок без повторов до просмотра всех реплик", () => {
  const lines = ["A", "B", "C", "D", "E", "F", "G"];
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let state = { bag: [], last: -1 };
  const cycle1 = [];
  for (let i = 0; i < lines.length; i++) {
    const res = ny.drawSidorLine(lines, state, rng);
    state = res.state;
    cycle1.push(res.line);
  }
  assert.equal(new Set(cycle1).size, lines.length, "в первом круге показаны все реплики без повторов");
  assert.notDeepEqual(cycle1, lines, "порядок должен быть случайным");

  const nextCycleFirst = ny.drawSidorLine(lines, state, rng);
  assert.notEqual(nextCycleFirst.line, cycle1[cycle1.length - 1], "на стыке кругов не должно быть мгновенного повтора");

  const cycle2 = [nextCycleFirst.line];
  state = nextCycleFirst.state;
  for (let i = 1; i < lines.length; i++) {
    const res = ny.drawSidorLine(lines, state, rng);
    state = res.state;
    cycle2.push(res.line);
  }
  assert.equal(new Set(cycle2).size, lines.length, "во втором круге тоже показаны все реплики без повторов");
});

test("снег на следующей странице продолжается с того же места", () => {
  const at = ny.snowFlakes(20261201, 120, 1000);
  const later = ny.snowFlakes(20261201, 120, 1003.5);
  assert.equal(at.length, 120);
  at.forEach((f, i) => {
    const g = later[i];
    assert.equal(g.left, f.left);
    assert.equal(g.fall, f.fall);
    assert.ok(f.left >= 0 && f.left <= 100 && f.fall >= 8 && f.fall <= 24 && f.sway >= 4 && f.sway <= 9);
    assert.ok(f.fallAt >= 0 && f.fallAt < f.fall);
    const step = (((g.fallAt - f.fallAt - 3.5) % f.fall) + f.fall) % f.fall;
    assert.ok(Math.min(step, f.fall - step) < 1e-6);
  });
  assert.ok(new Set(at.map(f => Math.round(f.left))).size > 40, "снежинки разбросаны по ширине");
});

test("Гирлянда и лёд входят в общую шапку до загрузки сезонных эффектов", () => {
  const header = read("partials/header.html").split("</header>")[0];
  const css = read("styles.css");
  assert.equal(header.match(/class="ny-garland"/g)?.length, 1);
  assert.match(header, /class="ny-icicles"/);
  assert.match(header, /id="nyLamp"/);
  assert.match(header, /class="ny-lamp-row"/);
  assert.match(header, /--ny-elapsed/);
  assert.match(css, /html:not\(\.ny\) \.ny-garland/);
  assert.match(css, /\.ny-icicles/);
  assert.match(css, /var\(--ny-icicles, none\)/);
  assert.match(css, /ny-bulb-wave[^;]+var\(--ny-elapsed/);
  assert.doesNotMatch(read("newyear.js"), /class="ny-icicles"|id="nyLamp"/);
});

test("newyear.css / newyear.js / news: модалки в инее, Сидорович на мобильных, быстрый Дед, салют, тайники", () => {
  const css = read("newyear.css");
  const js = read("newyear.js");
  const coreSrc = read("season-ny.js");
  const news = JSON.parse(read("site-news.json"));

  assert.match(css, /html\.ny \.home-hero/);
  assert.match(css, /\.ny-modal-frost/);
  assert.match(css, /\.ny-modal-frost-pin/);
  assert.match(css, /\.ny-fireworks/);
  assert.match(css, /\.ny-chimes-bar/);
  assert.match(css, /\.ny-sidor\s*\{[^}]*position:\s*absolute/);
  assert.doesNotMatch(css, /\.ny-sidor\s*\{[^}]*position:\s*fixed/);
  assert.match(js, /querySelector\("\.home-hero"\)/);
  assert.match(css, /\.ny-egg[\s\S]*opacity:\s*0\.88/);
  assert.match(css, /\.ny-walker\.walk[\s\S]*ny-shamble\s+8s/);
  assert.doesNotMatch(
    css,
    /ny-tk|ny-tushkan|ny-sidor-r|ny-footer-tall|ny-footer-inline|ny-tree-slot|ny-tree-btn|ny-greet-note/
  );
  assert.doesNotMatch(
    js,
    /nudgeSnow|tushkan-peek|ny-tk|FROST_CORNER_SVG|placeTree|ny-footer-inline|ny-tree-slot|ny-greet-note/
  );
  assert.ok(js.includes("decorateModals"));
  assert.ok(js.includes("rollSnowmanShot"));
  assert.ok(js.includes("startFireworks"));
  assert.ok(js.includes("syncChimesHud"));
  assert.doesNotMatch(css, /\u2014/);
  assert.doesNotMatch(js, /\u2014/);
  assert.doesNotMatch(coreSrc, /\u2014/);

  assert.ok(Array.isArray(news.entries) && news.entries.length > 0);
  // Новые записи сдвигают сезонные новости вниз. Проверяем сами анонсы, а не их место в ленте.
  const seasonal = news.entries.filter(entry => /Новогоднее оформление/i.test(entry.title));
  assert.ok(seasonal.length > 0, "нет новости о новогоднем оформлении");
  for (const entry of seasonal) {
    assert.doesNotMatch(JSON.stringify(entry), /тайник|снеговик|Сидорович/i, `Спойлер в новости от ${entry.date}`);
  }

  for (const f of [
    "bunker-hero.webp",
    "bunker-hero-800.webp",
    "icicles.webp",
    "sidorovich-ded.webp",
    "stalker-ded.webp",
    "zone-tree.webp",
    "snowman-target.webp",
    "frost-corner.webp",
    "frost-edge.webp"
  ]) {
    const p = path.join(ROOT, "assets", "newyear", f);
    assert.ok(fs.existsSync(p), "нет файла " + f);
    assert.ok(fs.statSync(p).size > 4000, f + ": файл подозрительно маленький");
  }
});

test("снеговик-босс: 10 000 HP, получение урона, победа и респаун", () => {
  assert.equal(ny.SNOWMAN_MAX_HP, 10000);
  const init = ny.normalizeSnowmanState(null);
  assert.deepEqual(init, { hp: 10000, maxHp: 10000, kills: 0, bestShot: 0 });

  const h1 = ny.applySnowmanHit(init, 1450);
  assert.equal(h1.hp, 8550);
  assert.equal(h1.kills, 0);
  assert.equal(h1.bestShot, 1450);
  assert.equal(h1.defeated, false);

  const h2 = ny.applySnowmanHit(h1, 9000);
  assert.equal(h2.hp, 0);
  assert.equal(h2.kills, 1);
  assert.equal(h2.bestShot, 9000);
  assert.equal(h2.defeated, true);
  assert.equal(h2.nextRespawnHp, 10000);

  const restored = ny.normalizeSnowmanState({ hp: 0, kills: 2, bestShot: 3200 });
  assert.deepEqual(restored, { hp: 10000, maxHp: 10000, kills: 2, bestShot: 3200 });
});

test("гирлянда: переключаемые режимы и SVG-лампочки", () => {
  assert.deepEqual(ny.GARLAND_MODES, ["wave", "fire", "chase", "steady", "off"]);
  assert.equal(ny.normalizeGarlandMode("invalid"), "wave");
  assert.equal(ny.nextGarlandMode("wave"), "fire");
  assert.equal(ny.nextGarlandMode("fire"), "chase");
  assert.equal(ny.nextGarlandMode("chase"), "steady");
  assert.equal(ny.nextGarlandMode("steady"), "off");
  assert.equal(ny.nextGarlandMode("off"), "wave");

  const css = read("newyear.css");
  const js = read("newyear.js");
  const headerCss = read("styles.css");
  assert.match(headerCss, /\.ny-bulb-svg/);
  assert.match(headerCss, /data-ny-garland/);
  assert.match(css, /\.ny-garland-toast/);
  assert.ok(js.includes("nextGarlandMode"));
});

test("Сидорович: редкие фразы при клике в ключевые даты (31 декабря, 1 января, Рождество, Старый НГ)", () => {
  const base = ["B1", "B2"];
  assert.deepEqual(ny.getSidorDateLines(new Date(2026, 11, 15, 12, 0)), []);
  assert.equal(ny.getSidorDateLines(new Date(2026, 11, 31, 18, 0)).length, 2);
  assert.equal(ny.getSidorDateLines(new Date(2027, 0, 1, 10, 0)).length, 2);
  assert.equal(ny.getSidorDateLines(new Date(2027, 0, 7, 12, 0)).length, 2);
  assert.equal(ny.getSidorDateLines(new Date(2027, 0, 13, 20, 0)).length, 2);
  assert.equal(ny.getSidorDateLines(new Date(2027, 0, 14, 10, 0)).length, 2);

  const combined = ny.buildSidorLines(base, new Date(2026, 11, 31, 18, 0));
  assert.equal(combined.length, 4);
  assert.match(combined[2] + " " + combined[3], /курант|31 декабря/i);
});

test("открытка ПДА: только шеврон, никнейм, уровень и без игровой статистики", () => {
  const sanitized = ny.sanitizePostcardData({
    n: "Меченый",
    g: "Наёмники",
    l: 92,
    color: "#5f8ac9",
    r: [1, 2, 3],
    v: [99999, 100],
    b: [10, 20],
    reputation: 50000,
    rank: 1
  });
  assert.deepEqual(Object.keys(sanitized).sort(), ["color", "faction", "level", "nick"]);
  assert.equal(sanitized.nick, "Меченый");
  assert.equal(sanitized.faction, "Наёмники");
  assert.equal(sanitized.level, 92);

  const mp = read("my-place.js");
  const nyJs = read("newyear.js");
  assert.ok(mp.includes("openPostcard"), "my-place.js должен открывать новогоднюю открытку");
  assert.ok(nyJs.includes("openPostcard"), "newyear.js должен рисовать и скачивать новогоднюю открытку");
  /* эмблемы-файлы («Варта», Mercs): SVG-картинка их не загрузит, открытка обязана брать файл напрямую */
  assert.ok(read("ui.js").includes('<image href="/assets/emblem-'), "в ui.js есть эмблемы-файлы");
  assert.match(nyJs, /function loadPostcardEmblem[\s\S]*?<image href="[\s\S]*?loadImgPromise\(file\[1\]\)/);
});

test("открытка поздравляет с тем праздником, который сегодня", () => {
  const wish = (y, m, d) => ny.getPostcardWish(new Date(y, m, d, 12));
  const plain = { title: "С Новым годом!", short: "С Новым 2027 годом", day: "01.01" };
  for (const [y, m, d, want] of [
    [2026, 11, 20, plain],
    [2026, 11, 31, plain],
    [2027, 0, 1, plain],
    [2027, 0, 6, plain],
    [2027, 0, 7, { title: "С Рождеством!", short: "С Рождеством · 2027", day: "07.01" }],
    [2027, 0, 8, plain],
    [2027, 0, 12, plain],
    [2027, 0, 13, { title: "Со Старым Новым годом!", short: "Со Старым Новым годом · 2027", day: "14.01" }],
    [2027, 0, 14, { title: "Со Старым Новым годом!", short: "Со Старым Новым годом · 2027", day: "14.01" }],
    [2027, 0, 15, plain],
    [2027, 0, 23, plain]
  ]) {
    const got = wish(y, m, d);
    assert.equal(got.year, 2027);
    assert.equal(got.lines.length, 2);
    assert.deepEqual({ title: got.title, short: got.short, day: got.day }, want, `${d}.${m + 1}`);
  }
  assert.equal(wish(2027, 0, 7).heading, "Рождественская открытка");
  /* в последние сутки счётчик не показывает «0 дней» */
  assert.equal(ny.getNewYearCountdown(new Date(2026, 11, 31, 23, 59, 48)).label, "00 ч 00 мин 12 с");
  assert.equal(ny.getNewYearCountdown(new Date(2026, 11, 30, 22, 30)).label, "1 день 01 ч 30 мин");
});

test("кнопка «Общее фото» ведёт на существующую новость и не переживает свой сезон", async () => {
  const { loadZoneNews, newsId } = await import("../tools/vk-post.mjs");
  const id = ny.getSeasonPhoto(new Date("2027-01-02T12:00:00"));
  const ids = Array.from(loadZoneNews(), entry => newsId("zn", entry.date, entry.title));
  assert.ok(ids.includes(id), "ссылка зависит от даты и заголовка новости: " + id);
  assert.equal(ny.getSeasonPhoto(new Date("2027-01-23T12:00:00")), id);
  assert.equal(ny.getSeasonPhoto(new Date("2027-12-31T12:00:00")), "");
});

test("боссы без шапок Деда Мороза, зимнее интро ПДА и зимняя 404", () => {
  const nyCss = read("newyear.css");
  const nyJs = read("newyear.js");
  const introJs = read("intro.js");
  const introCss = read("intro.css");

  assert.match(nyCss, /\.ny-hp-bar/);
  /* шапки Деда Мороза на боссов больше не надеваются (просьба владельца 06.12.2026) */
  assert.doesNotMatch(nyCss, /ny-boss-hat/);
  assert.ok(!nyJs.includes("decorateBosses"));
  assert.ok(!nyJs.includes("santa-hat"));
  assert.match(nyCss, /html\.ny \.nf-panel/);
  assert.ok(nyJs.includes("nf-text"));
  assert.ok(introJs.includes("pda-ny"));
  assert.match(introCss, /\.pda-ny/);
  /* зимний логотип: ледяной знак и сердце под снегом; размеры в процентах - значок копируется и в большое интро */
  const css = read("styles.css");
  assert.match(css, /html\.ny \.rad-logo::after \{[^}]*inset: -7%;[^}]*logo-sign\.webp/);
  assert.match(css, /html\.ny \.rad-logo::after \{[^}]*logo-heart\.webp[^}]*animation: heart-beat/);
  assert.doesNotMatch(introCss, /\.rad-logo::(before|after)/);
});

test("поздравление ждёт, пока грузится окно тем", () => {
  assert.match(read("ui.js"), /btn\.setAttribute\("aria-busy", "true"\)/);
  assert.match(read("newyear.js"), /#themeToggle\[aria-busy="true"\]/);
});
