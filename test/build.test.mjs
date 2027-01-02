import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("build.js: страницы, CSP, sitemap и статическая оболочка SW", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-build-"));
  try {
    const r = spawnSync(process.execPath, ["build.js"], {
      cwd: ROOT,
      encoding: "utf8",
      timeout: 180000,
      env: { ...process.env, BUILD_OUT: out }
    });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const read = f => fs.readFileSync(path.join(out, f), "utf8");

    const index = read("index.html");
    assert.equal(fs.existsSync(path.join(out, "check.bat")), false, "check.bat - служебный файл, в dist ему нельзя");
    assert.equal(
      fs.existsSync(path.join(out, "tools")),
      false,
      "tools - служебная папка с исходниками, в dist её нельзя"
    );
    assert.match(index, /<meta http-equiv="Content-Security-Policy"/);
    /* главная: пять разделов и тройка лидеров сразу в разметке */
    assert.equal(index.split('class="home-card"').length - 1, 5);
    /* плитки идут в том же порядке, что страницы в шапке */
    const nav = index.match(/<nav class="main-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const cards = [...index.matchAll(/class="home-card" href="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(
      ["/", ...cards],
      [...nav.matchAll(/href="([^"]+)"/g)].map(m => m[1])
    );
    assert.match(
      index,
      /id="homeTrio">(<li><a [^>]*><em>[123]<\/em><b>[^<]+<\/b><strong>[\d\u00a0]+<\/strong><i><\/i><\/a><\/li>){3}<\/ol>/
    );
    assert.match(read("top100.html"), /class="t100-ach" href="\/achievements">.*?<small>\d+ наград[аы]? и рейтинг/);
    assert.match(index, /bundle-[\w-]+\.css\?v=/);
    assert.doesNotMatch(index, /<!--\s*@include/);
    assert.doesNotMatch(index, /\u2014/, "длинное тире сборка должна заменять на дефис");
    assert.match(index, /class="zn-raid-report"/);
    assert.match(index, /22\s131\s140/);
    assert.match(index, /4\s567/);
    /* рейд 15 ноября - 30 мест, урон по боссам за 29-30 декабря - 50 */
    assert.equal([...index.matchAll(/class="zn-raid-player"/g)].length, 80);
    assert.match(index, /<details class="zn-raid-ranking"><summary>/);
    /* сводка урона без bosses: урон по дням вместо побед, у ников карточки, в баннере свой кадр */
    assert.match(index, /65\s665\s002<\/strong><span class="zn-raid-label">суммарный урон за два дня/);
    assert.match(index, /class="zn-raid-days"><span>29 декабря <b>39\s250\s276<\/b>/);
    assert.equal([...index.matchAll(/class="zn-raid-bosses"/g)].length, 1);
    assert.match(index, /href="\/p\/2985" data-pc-open="2985"[^>]*><span class="zn-raid-place">1<\/span>/);
    assert.match(index, /event-boss-damage-1200\.webp\?v=/);
    assert.match(index, /href="\/p\/523" data-pc-open="523"/);
    assert.match(index, /href="\/p\/431" data-pc-open="431"/);
    assert.match(index, /src="top100-common\.js\?v=/);
    assert.match(index, /src="awards\.js\?v=/);
    assert.match(index, /src="achievements\.js\?v=/);
    assert.match(index, /src="player-card\.js\?v=/);
    assert.match(index, /event-raid-results-600\.webp\?v=/);
    assert.match(index, /event-raid-results-1200\.webp\?v=/);
    assert.doesNotMatch(index, /2026-11-16-raid-results/);
    assert.doesNotMatch(index, /zn-raid-art/);
    const homeCss = read(/href="\/?(bundle-[\w-]+\.css)\?v=/.exec(index)[1]);
    assert.match(homeCss, /\.zn-raid-summary/);
    assert.match(homeCss, /\.zn-raid-ranking\[open\]/);
    assert.match(homeCss, /\.pc-dialog/);
    assert.match(homeCss, /\.pca-row/);

    const top100 = read("top100.html");
    assert.match(top100, /id="top100Results" role="status"/);
    assert.match(top100, /top100-data\.js\?v=/);
    assert.match(top100, /achievements\.js\?v=/);
    const top100Css = read(/href="\/?(bundle-[\w-]+\.css)\?v=/.exec(top100)[1]);
    assert.match(top100Css, /\.pc-card-tabs/);
    assert.match(top100Css, /\.pca-row/);
    /* тройка лидеров в сцене, порог входа с временем, строки и спрайт эмблем - сразу в HTML; эмблемы из ui.js, а не только щитки с буквой */
    assert.equal([...top100.matchAll(/<li class="t100-lead t100-lead-\d[^"]*" data-t100-lead="[^"]+"/g)].length, 3);
    assert.match(top100, /<dt>Порог входа<\/dt>/);
    assert.match(top100, /<dt>Обновлено<\/dt>/);
    assert.equal([...top100.matchAll(/<tr role="row" data-rank="\d+"/g)].length, 100);
    assert.match(top100, /<tr role="row" data-rank="4" class="t100-row/);
    const sprite = /<svg id="top100Emblems"[^>]*>([\s\S]*?)<\/svg>/.exec(top100);
    assert.ok(sprite && /<symbol id="t100e-0"/.test(sprite[1]), "спрайт эмблем группировок в HTML");
    assert.ok(
      sprite[1]
        .split("<symbol")
        .slice(1)
        .some(x => !x.includes("<text")),
      "в спрайте есть эмблемы ui.js"
    );

    const sw = read("sw.js");
    const m = /PRECACHE=(\[[^\]]*\])/.exec(sw);
    assert.ok(m, "в sw.js должен быть список PRECACHE");
    const precache = JSON.parse(m[1]);
    assert.ok(precache.includes("/offline"), "офлайн-страница входит в оболочку");
    assert.ok(
      precache.some(u => u.startsWith("/bundle-")),
      "css страниц входят в оболочку"
    );
    assert.ok(
      precache.some(u => /^\/ui\.js\?v=/.test(u)),
      "общие js входят в оболочку"
    );
    /* окна калькулятора - отдельные куски calc/*.js: они в оболочке, иначе офлайн окна не откроются */
    const calcChunks = fs.readdirSync(path.join(out, "calc")).filter(f => f.endsWith(".js"));
    assert.deepEqual(
      calcChunks.map(f => f.replace(/-\w+\.js$/, "")).sort(),
      ["calc-compare", "calc-talents", "calc-tokens"],
      "куски окон калькулятора без общего chunk-*.js"
    );
    assert.ok(
      calcChunks.every(f => precache.includes("/calc/" + f)),
      "куски калькулятора входят в оболочку"
    );
    /* 3D-значок: версия подставлена в achievements.js, файл лежит в сборке и в оболочке SW */
    const badge = /"(\/badge-3d\.js\?v=[0-9a-f]{8})"/.exec(read("achievements.js"));
    assert.ok(badge, "в achievements.js должен быть адрес badge-3d.js с версией");
    assert.ok(precache.includes(badge[1]), "badge-3d.js входит в оболочку");
    /* окно тем: адрес с версией в ui.js, three.js - только в отдельном куске, девизы подставлены */
    const tags = /[`"'](\/theme-tags\.js\?v=[0-9a-f]{8})[`"']/.exec(read("ui.js"));
    assert.ok(tags, "в ui.js должен быть адрес theme-tags.js с версией");
    assert.ok(precache.includes(tags[1]), "theme-tags.js входит в оболочку");
    const windowJs = read("theme-tags.js");
    const parts = [...windowJs.matchAll(/from\s*["'`]\.(\/3d\/chunk-\w+\.js)["'`]/g)].map(m => m[1]);
    assert.ok(
      parts.every(f => precache.includes(f)),
      "общие куски окна тем входят в оболочку"
    );
    const early = windowJs + parts.map(read).join("");
    assert.match(early, /Мы платим/, "девизы из factions-info.json");
    assert.doesNotMatch(early, /WebGLRenderer|__THEME_MOTTOS__/);
    const [, sceneFile] = /["'`]\.\/(3d\/theme-tags-scene-\w+\.js)["'`]/.exec(windowJs) || [];
    assert.ok(sceneFile && fs.existsSync(path.join(out, sceneFile)), "кусок со сценой на месте");
    assert.match(read("badge-3d.js"), /export\s*\{[^}]*mountBadge/);
    assert.match(read("calculator.html"), /<script type="module" src="calculator\.js\?v=/);
    /* тур - через загрузчик: tour.js не в <script src>, но в оболочке SW */
    assert.doesNotMatch(index, /<script[^>]*src="[^"]*tour\.js/);
    assert.match(index, /загрузчик тура/);
    assert.ok(
      precache.some(u => /^\/tour\.js\?v=/.test(u)),
      "tour.js входит в оболочку"
    );
    /* Новый год: загрузчик стоит в <head> (иначе поздно просит стили и фото), версия подставлена */
    const seasonNy = read("season-ny.js");
    /* следом - декор первого кадра: после всех стилей страницы, с той же версией, что у загрузчика */
    for (const html of [index, read("info.html"), read("404.html")]) {
      const decor =
        /<script src="\/season-ny\.js\?v=[\w-]+" defer><\/script><script>(\(function[\s\S]*?newyear\.css[\s\S]*?)<\/script><\/head>/.exec(
          html
        );
      assert.ok(decor, "winterDecor в конце <head>");
      const v = /\("([0-9a-f]{10})"\);?$/.exec(decor[1]);
      assert.ok(v && seasonNy.includes('"' + v[1] + '"'), "версия зимнего декора одна");
      assert.match(decor[1], /blocking="render"/);
    }
    assert.doesNotMatch(seasonNy, /__NY_V__/, "версия декора должна быть подставлена");
    /* окно дат берём из исходника, а не из литерала: иначе тест падает каждый раз, когда владелец двигает сроки */
    const nySrc = fs.readFileSync(path.join(ROOT, "season-ny.js"), "utf8");
    const nyWin = /from:\s*"([\d-]+)",\s*to:\s*"([\d-]+)"/.exec(nySrc);
    assert.ok(nyWin, "в season-ny.js должно быть окно from/to");
    assert.ok(seasonNy.includes('from:"' + nyWin[1] + '",to:"' + nyWin[2] + '"'), "окно дат попало в сборку");
    assert.ok(fs.existsSync(path.join(out, "newyear.css")), "стили декора копируются в сборку");
    assert.ok(!precache.includes("/newyear.css"), "стили сезона не входят в статическую оболочку");
    assert.ok(!precache.includes("/"), "страницы не входят в статическую оболочку");
    assert.ok(
      !precache.some(u => /^\/assets\/(road|levels|top100)\//.test(u)),
      "большие картины страниц грузятся, только когда страницу открыли"
    );
    assert.ok(!precache.includes("/top100"), "страница Топ-100 не входит в оболочку");
    assert.ok(!precache.some(u => /^\/top100-data\.js/.test(u)), "данные Топ-100 не входят в оболочку");
    assert.ok(!precache.some(u => /^\/achievements-data\.json/.test(u)), "данные достижений не входят в оболочку");

    const achHtml = read("achievements.html");
    assert.match(achHtml, /id="achpLadders"/);
    assert.match(achHtml, /id="achpTop"/);
    assert.match(achHtml, /data-pc-open="\d+" data-pc-open-tab="achievements"/);
    assert.match(achHtml, /achievements-page\.js\?v=/);
    const achCss = read(/href="\/?(bundle-[\w-]+\.css)\?v=/.exec(achHtml)[1]);
    assert.match(achCss, /\.achp-step/);
    assert.match(achCss, /\.achm-box/);
    assert.match(top100Css, /\.achm-box/);
    const achData = JSON.parse(read("achievements-data.json"));
    assert.equal(achData.top.length, 100);
    assert.ok(achData.totalPlayers > 100);
    assert.equal(achData.totalAchievements, 232);
    assert.ok(achData.firsts && Object.keys(achData.firsts).length > 0, "первые получатели считаются по журналу дат");
    assert.ok(achData.rankDistribution && typeof achData.rankDistribution["Легенда Зоны"] === "number");
    /* три вкладки: открыты награды, рейтинг и звания скрыты до выбора */
    for (const view of ["awards", "rating", "ranks"]) assert.ok(achHtml.includes(`data-achp-view="${view}"`));
    assert.match(achHtml, /<section id="achpAwards"(?![^>]* hidden)/);
    assert.match(achHtml, /<section id="achpRating"[^>]* hidden>/);
    assert.match(achHtml, /<section id="achpGuide"[^>]* hidden>/);
    assert.match(achHtml, /id="achpRanks"/);
    assert.doesNotMatch(achHtml, /__ACH_COUNT__/);
    assert.equal(Object.keys(achData.ranks).length, achData.totalPlayers);
    assert.ok(achData.stats["trail-3"] > 0);
    assert.ok(achData.stats && typeof achData.stats["lvl-5"] === "number");
    assert.ok(typeof achData.stats["fac-frequent"] === "number");

    /* «Прогресс по уровням» готов в HTML без скриптов: все клетки первой вкладки и итог; в чужих разделах его нет */
    const levels = read("info.html");
    assert.equal([...levels.matchAll(/class="lv-cell[^"]*" data-l="\d+"/g)].length, 200);
    assert.match(levels, /id="lvSum"[^>]*><small>[^<]+<\/small><strong>31\s250\s000<\/strong>/);
    /* дорога: столбы через десять очков и обе отметки уже на ней, строка над таблицей заполнена */
    assert.equal([...levels.matchAll(/class="lv-post[^"]*" data-l="\d+"/g)].length, 20);
    assert.match(levels, /class="lv-mark lv-mark-goal[^>]*>.*?цель 200/);
    assert.match(levels, /data-pick="to"[^>]*>Цель <b>200<\/b>/);

    const bosses = read("info-bosses.html");
    assert.doesNotMatch(bosses, /lv-cell/);
    assert.match(bosses, /data-boss-preview/);
    /* уровень персонажа для нападения - в карточке каждого обычного босса */
    const bossLevels = [...bosses.matchAll(/<article class="boss-card" data-boss="([^"]+)"[\s\S]*?<\/article>/g)].map(
      m => [m[1], Number(/boss-req-level"><b>(\d+)<\/b>/.exec(m[0])?.[1])]
    );
    assert.deepEqual(bossLevels, [
      ["rat", 1],
      ["alpha", 1],
      ["boar", 3],
      ["swamp", 5],
      ["ghoul", 8],
      ["izlom", 12],
      ["tabun", 20]
    ]);
    assert.doesNotMatch(bosses, /boss-event-preview/);
    assert.match(bosses, /src="lightbox\.js\?v=/);
    const bossesCss = read(/href="\/?(bundle-[\w-]+\.css)\?v=/.exec(bosses)[1]);
    assert.match(bossesCss, /\.zn-lightbox/);
    assert.match(bossesCss, /\.boss-event-sum-art-btn/);

    const mapPage = read("info-map.html");
    assert.match(mapPage, /id="mapRoot"/);
    assert.match(mapPage, /class="zm-shell"/);
    assert.match(mapPage, /Тайник у Вышки/, "список точек виден без JavaScript");
    assert.match(mapPage, /rel="preload" as="image" href="\/assets\/map\/overview\.webp\?v=/);
    assert.match(mapPage, /map-data\.js\?v=/);
    assert.match(mapPage, /zone-map-core\.js\?v=/);
    assert.match(mapPage, /info-map\.js\?v=/);
    const mapCss = read(/href="\/?(bundle-[\w-]+\.css)\?v=/.exec(mapPage)[1]);
    assert.match(mapCss, /\.zm-stage/);
    assert.match(mapCss, /\.zm-trip/);
    /* на других вкладках карту догружает info-tasks.js, в офлайн-оболочку её обзорная картинка не идёт */
    for (const name of ["info.html", "info-tasks.html", "info-bosses.html"])
      assert.doesNotMatch(read(name), /(?:info-map|map-data|map-scene|zone-map-core)\.js|overview\.webp/);
    const infoTasks = read("info-tasks.js");
    for (const [src] of mapPage.matchAll(/(?:map-data|map-scene|zone-map-core|info-map)\.js\?v=[0-9a-f]+/g))
      assert.ok(infoTasks.includes("/" + src), "другая версия у " + src);
    assert.doesNotMatch(read("sw.js"), /assets\/map\/overview/);

    const sitemap = read("sitemap.xml");
    assert.match(sitemap, /https:\/\/heart-of-the-zone\.ru\/top100/);
    assert.match(sitemap, /https:\/\/heart-of-the-zone\.ru\/achievements/);
    assert.match(sitemap, /https:\/\/heart-of-the-zone\.ru\/info-map/);
    assert.doesNotMatch(sitemap, /\/build<\/loc>/);
    assert.doesNotMatch(sitemap, /\/p\/\d+<\/loc>/);

    const facHtml = read("factions.html");
    assert.match(facHtml, /<svg id="fxEmblems"/);
    assert.doesNotMatch(facHtml, /id="fxRankHistory"/);
    const facHist = JSON.parse(read("factions-rank-history.json"));
    assert.ok(Array.isArray(facHist.dates) && facHist.dates.length > 0);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
