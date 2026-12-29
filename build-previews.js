#!/usr/bin/env node
"use strict";
/* Ссылки с превью: карточки игроков (/p/<id>) и новости (/n/<id> - «Новости Зоны» и «Новости сайта»). */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const vm = require("vm");
const ZA = require("./achievements.js");
const { skipHello } = require("./tools/news-lead.cjs");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");
const SITE = "https://heart-of-the-zone.ru";
const GENERIC = "assets/preview-dossier.jpg";
const W = 1200,
  H = 630;

const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = n =>
  Number(n || 0)
    .toLocaleString("ru-RU")
    .replace(/\u202f|\u00a0/g, " ");

/* ── новости: данные те же, что на главной (news.js и changelog.js), id - как у ZoneNewsSheet.entryId ── */
function loadWindowData(file) {
  const ctx = { document: { getElementById: () => null } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), ctx, { filename: file });
  return ctx;
}
function newsId(prefix, date, title) {
  let h = 2166136261;
  const s = String(title || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return prefix + "-" + String(date || "").replace(/-/g, "") + "-" + (h >>> 0).toString(36);
}
const MONTHS = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря"
];
const fmtNewsDate = d => {
  const [y, m, day] = String(d || "")
    .split("-")
    .map(Number);
  return day && m && y ? day + " " + MONTHS[m - 1] + " " + y : String(d || "");
};
const plainText = s =>
  String(s || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&mdash;|&ndash;/g, "-")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
const excerpt = (s, max) => {
  const t = plainText(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:!?-]+$/, "") + "…";
};
/* список новостей для страниц /n/<id>: блок, заголовок, описание и данные картинки-превью */
function newsItems() {
  const zone = (loadWindowData("news.js").ZONE_NEWS || []).filter(n => n && n.title);
  const site = (loadWindowData("changelog.js").CHANGELOG || []).filter(e => e && e.title);
  const items = [];
  for (const n of zone) {
    /* приветствие Маяка в превью не нужно: ссылка в мессенджере начинается сразу с новости */
    const text = skipHello(n.text || (n.note && n.note.text) || n.title);
    items.push({
      id: newsId("zn", n.date, n.title),
      block: "zone",
      title: n.title,
      ogTitle: n.title + " - Радио Зоны",
      desc: excerpt(text, 190),
      card: {
        accent: "#d9a441",
        bg: "../assets/preview-news-zone.jpg",
        avatar: "../assets/avatar-mayak.webp",
        onair: "В эфире",
        who: "Радио Зоны · ведущий <b>Маяк</b>",
        date: fmtNewsDate(n.date),
        title: n.title,
        lead: excerpt(text, 150),
        rubric: "Новости Зоны"
      }
    });
  }
  for (const e of site) {
    const text = e.lead || (e.items && e.items[0] && e.items[0][1]) || e.title;
    items.push({
      id: newsId("sn", e.date, e.title),
      block: "site",
      title: e.title,
      ogTitle: e.title + " - Новости сайта",
      desc: excerpt(text, 190),
      card: {
        accent: "#5f8ac9",
        bg: "../assets/preview-news-site.jpg",
        avatar: "../assets/avatar-linza.webp",
        onair: "В мастерской",
        who: "Сайт «Сердце Зоны» · техник <b>Линза</b>",
        date: fmtNewsDate(e.date),
        title: e.title,
        lead: excerpt(text, 150),
        rubric: "Новости сайта"
      }
    });
  }
  return items;
}

/* названия, цвета показателей и эмблемы - из тех же файлов, что использует сайт */
const tabsSrc = fs.readFileSync(path.join(ROOT, "top100-common.js"), "utf8");
const TABS = [...tabsSrc.matchAll(/key:\s*"(\w+)",\s*label:\s*"([^"]+)"[^}]*?accent:\s*"(#[0-9a-fA-F]+)"/g)].map(m => ({
  key: m[1],
  label: m[2],
  accent: m[3]
}));
const uiSrc = fs.readFileSync(path.join(ROOT, "ui.js"), "utf8");
const GLYPHS = Object.fromEntries(
  /* картинки эмблем (/assets/…) в превью открываются из previews/dossier.html - путь от неё */
  [
    ...uiSrc.matchAll(
      /^\s*(merc|dolg|svoboda|science|monolith|rassvet|loners|traders|renegades|clearsky|bandits|military|varta|mercs|mstalkers|authority|iig|karateli|vartaii):\s*'(.*)',?\s*$/gm
    )
  ].map(m => [m[1], m[2].replace(/href="\/assets\//g, 'href="../assets/')])
);
const FACTION_KEY = Object.fromEntries(
  [...uiSrc.matchAll(/\{\s*key:\s*"(\w+)",\s*label:\s*"([^"]+)"/g)].map(m => [m[2].toLowerCase(), m[1]])
);
/* защита от тихой поломки: если формат исходников поменялся и разбор ничего не нашёл - сборка падает */
if (!TABS.length || Object.keys(GLYPHS).length < 19 || Object.keys(FACTION_KEY).length < 19)
  throw new Error("build-previews: не удалось прочитать вкладки (top100-common.js) или эмблемы группировок (ui.js)");

function shield(color, ch) {
  const c = esc(color);
  return (
    '<svg viewBox="0 0 64 72"><path d="M7 3h50a3 3 0 0 1 3 3v34c0 14-12 24-28 30C16 64 4 54 4 40V6a3 3 0 0 1 3-3z" fill="#0b0f14" stroke="' +
    c +
    '" stroke-width="3.5" stroke-linejoin="round"/>' +
    '<path d="M5.8 4.8h52.4V13H5.8z" fill="' +
    c +
    '"/><path d="M10 18h44v21c0 11-9 18-22 23C19 57 10 50 10 39z" fill="none" stroke="' +
    c +
    '" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="3 2.5"/>' +
    '<text x="32" y="48" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="26" font-weight="600" fill="' +
    c +
    '">' +
    esc(ch) +
    "</text></svg>"
  );
}
function factionColor(data, g) {
  if (!g) return "#8196a9";
  if (data.factions) {
    if (data.factions[g]) return data.factions[g];
    const low = String(g).trim().toLowerCase();
    for (const k of Object.keys(data.factions)) if (k.trim().toLowerCase() === low) return data.factions[k];
  }
  let h = 0;
  for (const c of g) h = (h * 31 + c.charCodeAt(0)) % 360;
  return "hsl(" + h + " 55% 62%)";
}

/* данные для шаблона */
function cardData(data, id) {
  const p = data.players[id],
    M = data.metrics,
    key =
      FACTION_KEY[
        String(p.g || "")
          .trim()
          .toLowerCase()
      ];
  const color = factionColor(data, p.g);
  const places = M.map((k, i) => ({ k, i, r: p.r[i] }))
    .filter(x => x.r && TABS.some(t => t.key === x.k))
    .sort((a, b) => a.r - b.r || TABS.findIndex(t => t.key === a.k) - TABS.findIndex(t => t.key === b.k));
  const tab = k => TABS.find(t => t.key === k);
  const best = places[0];
  const { rankTitle } = ZA.evaluate(p, data).summary;
  return {
    num: String(id).padStart(6, "0"),
    nick: p.n,
    rankTitle,
    color,
    off: !!p.off,
    bg: key ? "../assets/bg-" + key + "-1280.webp" : null,
    patch:
      key && GLYPHS[key]
        ? '<svg viewBox="0 0 64 72">' + GLYPHS[key] + "</svg>"
        : shield(color, ((p.g || p.n).normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase()),
    rows: [
      ["Группировка", p.g || "Одиночка", true],
      ["Звание", rankTitle],
      ["Уровень", String(p.l)],
      ...(p.z ? [["В Зоне", p.z]] : [])
    ],
    tiles: places
      .slice(0, 4)
      .map(x => ({ label: tab(x.k).label, value: fmt(p.v[x.i]), rank: x.r, accent: tab(x.k).accent })),
    stamp:
      best && best.r === 1
        ? ['<span><span class="no">№</span>1</span>', tab(best.k).label]
        : best && best.r <= 10
          ? ["Топ-10", "Зоны"]
          : null,
    foot: "Данные на " + String(data.updated || "").slice(0, 10),
    places
  };
}

/* Chrome для картинок: общий с build-guide-images.js поиск браузера (build-chrome.js) */
const { openBrowser } = require("./build-chrome.js");
async function newShooter(browser) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto("file://" + path.join(ROOT, "previews", "dossier.html").replace(/\\/g, "/"));
  return async (d, file) => {
    await page.evaluate(x => window.render(x), d);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, type: "jpeg", quality: 80 });
  };
}
async function newNewsShooter(browser) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto("file://" + path.join(ROOT, "previews", "news.html").replace(/\\/g, "/"));
  return async (d, file) => {
    await page.evaluate(x => window.render(x), d);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  };
}

async function generic() {
  const { browser, why } = await openBrowser();
  if (!browser) {
    console.error("Не получилось: " + why);
    process.exit(1);
  }
  const shoot = await newShooter(browser);
  await shoot(
    {
      num: null,
      nick: null,
      title: "Личное дело",
      color: "#d9a52c",
      off: false,
      bg: "../assets/bg-merc-1280.webp",
      patch: shield("#d9a52c", "?"),
      rows: [
        ["Группировка", null],
        ["Звание", null],
        ["Уровень", null]
      ],
      tiles: TABS.slice(0, 4).map(t => ({ label: t.label, value: null, rank: null, accent: t.accent })),
      stamp: ["Секретно", "сеть сталкеров"],
      foot: "Карточки игроков · Топ-100"
    },
    path.join(ROOT, GENERIC)
  );
  await browser.close();
  console.log("Готово: " + GENERIC);
}

async function main() {
  if (!fs.existsSync(OUT)) {
    console.error("Сначала node build.js");
    process.exit(1);
  }
  const profiles = fs.readFileSync(path.join(OUT, "top100-players.json"), "utf8");
  const data = JSON.parse(profiles);
  const ids = Object.keys(data.players);

  const vh = crypto.createHash("sha1").update(profiles);
  for (const f of [
    "build-previews.js",
    "achievements.js",
    "ui.js",
    "top100-common.js",
    "top100/factions.json",
    ...fs.readdirSync(path.join(ROOT, "previews")).map(f => "previews/" + f)
  ]) {
    const fp = path.join(ROOT, f);
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) vh.update(f).update(fs.readFileSync(fp));
  }
  const ver = vh.digest("hex").slice(0, 8);
  const genericVer = crypto
    .createHash("sha1")
    .update(fs.readFileSync(path.join(ROOT, GENERIC)))
    .digest("hex")
    .slice(0, 8);

  /* новости: картинки-превью 1200×630 и страницы-ссылки /n/<id> */
  const news = newsItems();
  const withNewsImg = new Set();
  const nvh = crypto.createHash("sha1");
  for (const f of [
    "previews/news.html",
    "assets/preview-news-zone.jpg",
    "assets/preview-news-site.jpg",
    "assets/avatar-mayak.webp",
    "assets/avatar-linza.webp",
    "news.js",
    "changelog.js"
  ]) {
    const fp = path.join(ROOT, f);
    if (fs.existsSync(fp)) nvh.update(f).update(fs.readFileSync(fp));
  }
  const newsVer = nvh.digest("hex").slice(0, 8);

  /* личные картинки - тем, у кого есть место в топ-100 */
  const withImg = new Set();
  const want = ids.filter(id => data.players[id].r.some(r => r && r <= 100));
  const { browser, why } = await openBrowser();
  if (browser) {
    const t0 = Date.now(),
      queue = want.slice();
    await Promise.all(
      [0, 1, 2, 3].map(async () => {
        const shoot = await newShooter(browser);
        while (queue.length) {
          const id = queue.shift();
          await shoot(cardData(data, id), path.join(OUT, "og", "p", id + ".jpg"));
          withImg.add(id);
        }
      })
    );
    const tNews = Date.now();
    const shootNews = await newNewsShooter(browser);
    for (const it of news) {
      await shootNews(it.card, path.join(OUT, "og", "n", it.id + ".jpg"));
      withNewsImg.add(it.id);
    }
    await browser.close();
    console.log(
      "Превью «Личное дело»: " + withImg.size + " картинок за " + ((Date.now() - t0) / 1000).toFixed(0) + " с"
    );
    console.log(
      "Превью новостей: " + withNewsImg.size + " картинок за " + ((Date.now() - tNews) / 1000).toFixed(0) + " с"
    );
  } else console.log("Превью «Личное дело»: личные картинки пропущены - " + why + ". У всех общая картинка");

  /* страницы-ссылки /p/<id> */
  fs.mkdirSync(path.join(OUT, "p"), { recursive: true });
  for (const id of ids) {
    const p = data.players[id],
      d = cardData(data, id);
    const target = "/top100#p=" + encodeURIComponent(id);
    const title = p.n + " - личное дело сталкера";
    const desc = [
      (p.g || "Одиночка") + " · " + d.rankTitle + ", " + p.l + " ур.",
      ...d.places.slice(0, 3).map(x => TABS.find(t => t.key === x.k).label + " " + fmt(p.v[x.i]) + " (#" + x.r + ")")
    ].join(" · ");
    const img = withImg.has(id) ? SITE + "/og/p/" + id + ".jpg?v=" + ver : SITE + "/" + GENERIC + "?v=" + genericVer;
    const html =
      '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">\n' +
      "<title>" +
      esc(title) +
      " · Сердце Зоны</title>\n" +
      '<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex,follow">\n' +
      '<meta name="description" content="' +
      esc(desc) +
      '">\n<link rel="canonical" href="' +
      SITE +
      "/p/" +
      encodeURIComponent(id) +
      '">\n' +
      '<meta property="og:type" content="profile">\n<meta property="og:site_name" content="Сердце Зоны">\n' +
      '<meta property="og:title" content="' +
      esc(title) +
      '">\n<meta property="og:description" content="' +
      esc(desc) +
      '">\n' +
      '<meta property="og:url" content="' +
      SITE +
      "/p/" +
      encodeURIComponent(id) +
      '">\n' +
      '<meta property="og:image" content="' +
      esc(img) +
      '">\n<meta property="og:image:width" content="' +
      W +
      '">\n<meta property="og:image:height" content="' +
      H +
      '">\n' +
      '<meta property="og:image:alt" content="' +
      esc(title) +
      '">\n<meta property="og:locale" content="ru_RU">\n<meta name="twitter:card" content="summary_large_image">\n' +
      '<meta name="theme-color" content="#070d18">\n' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" +
      crypto
        .createHash("sha256")
        .update("location.replace(" + JSON.stringify(target) + ")", "utf8")
        .digest("base64") +
      "'; base-uri 'none'\">\n" +
      "<script>location.replace(" +
      JSON.stringify(target) +
      ")</script>\n" +
      '</head><body style="background:#07090b;color:#dfe7ee;font:16px system-ui,sans-serif;padding:40px;text-align:center">' +
      '<a href="' +
      target +
      '" style="color:#aec8ec">Открыть карточку игрока ' +
      esc(p.n) +
      "</a></body></html>\n";
    fs.writeFileSync(path.join(OUT, "p", id + ".html"), html);
  }
  console.log("Ссылки на карточки: " + ids.length + " стр. в dist/p");

  /* страницы-ссылки /n/<id> с превью новости: сразу открывают её на главной (/#news=<id>) */
  fs.mkdirSync(path.join(OUT, "n"), { recursive: true });
  for (const it of news) {
    const target = "/#news=" + encodeURIComponent(it.id);
    const url = SITE + "/n/" + it.id;
    const img = withNewsImg.has(it.id)
      ? SITE + "/og/n/" + it.id + ".jpg?v=" + newsVer
      : SITE + "/assets/preview-news-" + it.block + ".jpg?v=" + newsVer;
    const js = "location.replace(" + JSON.stringify(target) + ")";
    const html =
      '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">\n' +
      "<title>" +
      esc(it.ogTitle) +
      " · Сердце Зоны</title>\n" +
      '<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex,follow">\n' +
      '<meta name="description" content="' +
      esc(it.desc) +
      '">\n<link rel="canonical" href="' +
      url +
      '">\n' +
      '<meta property="og:type" content="article">\n<meta property="og:site_name" content="Сердце Зоны">\n' +
      '<meta property="og:title" content="' +
      esc(it.ogTitle) +
      '">\n<meta property="og:description" content="' +
      esc(it.desc) +
      '">\n' +
      '<meta property="og:url" content="' +
      url +
      '">\n' +
      '<meta property="og:image" content="' +
      esc(img) +
      '">\n<meta property="og:image:width" content="' +
      W +
      '">\n<meta property="og:image:height" content="' +
      H +
      '">\n' +
      '<meta property="og:image:alt" content="' +
      esc(it.title) +
      '">\n<meta property="og:locale" content="ru_RU">\n<meta name="twitter:card" content="summary_large_image">\n' +
      '<meta name="theme-color" content="#070d18">\n' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" +
      crypto.createHash("sha256").update(js, "utf8").digest("base64") +
      "'; base-uri 'none'\">\n" +
      "<script>" +
      js +
      "</script>\n" +
      '</head><body style="background:#07090b;color:#dfe7ee;font:16px system-ui,sans-serif;padding:40px;text-align:center">' +
      '<a href="' +
      target +
      '" style="color:#aec8ec">Читать новость «' +
      esc(it.title) +
      "»</a></body></html>\n";
    fs.writeFileSync(path.join(OUT, "n", it.id + ".html"), html);
  }
  console.log("Ссылки на новости: " + news.length + " стр. в dist/n");
}

(process.argv.includes("--generic") ? generic() : main()).catch(e => {
  console.error(e);
  process.exit(1);
});
