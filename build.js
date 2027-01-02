#!/usr/bin/env node
"use strict";
/* Сборка: исходники из корня -> ./dist */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

let esbuild = null;
try {
  esbuild = require("esbuild");
} catch (e) {
  console.error("Ошибка: esbuild не установлен. Выполните npm install и запустите сборку ещё раз");
  process.exit(1);
}

const ROOT = __dirname;
/* BUILD_OUT - только для тестов: собрать во временную папку, не трогая рабочий dist */
const OUT = process.env.BUILD_OUT ? path.resolve(process.env.BUILD_OUT) : path.join(ROOT, "dist");

/* модули: файл в dist -> точка входа и все исходники (по ним же считается дата страницы в sitemap). */
const MODULES = {
  "badge-3d.js": ["src/badge-3d.js"],
  "theme-tags.js": [
    "src/theme-tags.js",
    "src/theme-tags-layout.js",
    "src/theme-tags-physics.js",
    "src/theme-tags-scene.js",
    "factions-info.json"
  ],
  "home-3d.js": [
    "src/home-3d.js",
    "src/zone-motion.js",
    "src/zone-bg.js",
    "src/zone-render.js",
    "src/zone-scenes.js",
    "src/zone-theme.js"
  ],
  "calculator.js": [
    "src/calculator.js",
    "src/calc-core.js",
    "src/calc-slots.js",
    "src/calc-talents.js",
    "src/calc-tokens.js",
    "src/calc-compare.js",
    "src/gear-data.js",
    "src/arena-data.js",
    "app.js",
    "talents.js"
  ]
};

/* в dist не попадает служебное и исходники сборки (выгрузка игроков и CSV рейтинга нужны только для build-top100.js) */
const SKIP = new Set([
  ".git",
  ".github",
  ".claude",
  ".qoder",
  ".workbuddy-ai",
  "CLAUDE.md",
  "AGENTS.md",
  ".gitignore",
  "dist",
  "node_modules",
  "top100",
  "partials",
  "src",
  "guides",
  "yandex",
  "README.md",
  "DEVELOPMENT.md",
  "build.js",
  "build-top100.js",
  "build-players.js",
  "build-shards.js",
  "top100-players.json" /* полную копию с данными о командирах пишет build-shards.js */,
  "build-top100.bat",
  "check.bat",
  "dev.js",
  "dev.bat",
  "package.json",
  "package-lock.json",
  "fetch-players.js",
  "update-top100.bat",
  "vk-post.bat",
  "build-previews.js",
  "build-logo.js",
  "build-changelog.js",
  "build-depth.py",
  "site-news.json",
  "build-guide-images.js",
  "build-guide-video.js",
  "build-chrome.js",
  "build-factions.js",
  "build-achievements.js",
  "build-awards-log.js",
  "build-news-links.js",
  "factions-info.json",
  "previews",
  "test",
  "tools",
  "eslint.config.mjs",
  ".prettierrc.json",
  ".prettierignore",
  ...Object.values(MODULES)
    .flat()
    .filter(f => !f.startsWith("src/"))
]);

/* копирование */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const name of fs.readdirSync(ROOT)) {
  if (SKIP.has(name)) continue;
  fs.cpSync(path.join(ROOT, name), path.join(OUT, name), {
    recursive: true,
    filter: src => !/[\\/]assets[\\/]depth-[^\\/]+\.webp$/i.test(src)
  });
}
/* Одни и те же баллы для досье, штаба и графика. Историю отдаём только в шардах. */
const fx = require("./build-factions.js")(ROOT);
const { plainName } = require("./build-factions.js");
/* когда и кто получил награды: журнал top100/achievements-log.json, отставшие снимки досчитываются в памяти */
let awards = null;
try {
  awards = require("./build-awards-log.js").updateLog(ROOT);
} catch (e) {
  /* Сбой журнала не должен лишать сайт свежих профилей и рейтингов. Старый файл не трогаем. */
  console.warn("WARN журнал достижений недоступен, сборка без дат:", e.message);
}
require("./build-shards.js").buildShards(ROOT, OUT, fx.activity, fx.cards.leaders, awards);
/* ники игроков и группировки для автоматических ссылок в новостях (news-links.js) */
const newsLinksData = require("./build-news-links.js")(ROOT, fx);
fs.writeFileSync(path.join(OUT, "news-links-data.js"), "window.NEWS_LINKS=" + JSON.stringify(newsLinksData) + ";\n");

/* гайды guides/<адрес>/index.md + картинки рядом. */
const GuideMD = require("./guide-md.js");
const SITE = "https://heart-of-the-zone.ru";
const GUIDES_DIR = path.join(ROOT, "guides");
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
const ruDate = d => {
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || "");
  return m ? +m[3] + " " + MONTHS[+m[2] - 1] + " " + m[1] : "";
};
/* ник автора -> ID карточки в Топ-100 (если игрок есть в рейтинге, подпись ведёт на его карточку) */
const playerIds = (() => {
  const ids = {};
  try {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, "top100-players.json"), "utf8"));
    for (const id of Object.keys(d.players)) ids[String(d.players[id].n).toLowerCase()] = id;
  } catch (e) {}
  return ids;
})();
/* размеры картинки из заголовка файла (WebP, PNG, JPEG, GIF), без сторонних пакетов; не разобрали - null */
function imageSize(file) {
  const b = fs.readFileSync(file);
  const ascii = (a, n) => b.toString("latin1", a, a + n);
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    const kind = ascii(12, 4);
    if (kind === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") {
      const v = b.readUInt32LE(21);
      return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 };
    }
  }
  if (ascii(1, 3) === "PNG") return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (ascii(0, 3) === "GIF") return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i < b.length - 9;) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1],
        len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
        return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}
/* ширина колонки гайда на компьютере (guides.css, .page-narrow) - для sizes у srcset */
const GUIDE_IMG_SIZES = "(max-width: 900px) 100vw, 860px";
const guides = [];
if (fs.existsSync(GUIDES_DIR)) {
  for (const slug of fs.readdirSync(GUIDES_DIR)) {
    const md = path.join(GUIDES_DIR, slug, "index.md");
    if (!fs.existsSync(md)) continue;
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(slug))
      throw new Error("guides/" + slug + ": в адресе гайда только латиница, цифры и дефис");
    const { meta, body } = GuideMD.parse(fs.readFileSync(md, "utf8"));
    if (!meta.title) throw new Error("guides/" + slug + "/index.md: нет title в шапке");
    if (/^(true|yes|да)$/i.test(meta.draft || "")) continue;
    /* картинки и видео: только файлы из папки гайда, ссылки на них - /guide-img/<адрес>/<файл> */
    const dirFiles = fs.readdirSync(path.join(GUIDES_DIR, slug));
    const imgs = dirFiles.filter(f => /\.(webp|jpe?g|png|gif)$/i.test(f));
    const videos = dirFiles.filter(f => /\.(mp4|webm)$/i.test(f));
    if (imgs.length || videos.length) {
      fs.mkdirSync(path.join(OUT, "guide-img", slug), { recursive: true });
      [...imgs, ...videos].forEach(f =>
        fs.copyFileSync(path.join(GUIDES_DIR, slug, f), path.join(OUT, "guide-img", slug, f))
      );
    }
    /* картинка/видео -> адрес и размеры; уменьшенная копия <файл>-800w.webp (её делает build-guide-images.js) идёт в srcset */
    const image = src => {
      if (/^https?:\/\//i.test(src)) {
        console.warn("Предупреждение: guides/" + slug + ": внешняя картинка " + src + " (заблокируется CSP img-src)");
        return src;
      }
      const f = src.replace(/^\.\//, "");
      if (videos.includes(f)) {
        const stem = f.replace(/\.\w+$/, "");
        const posterFile = [stem + ".webp", stem + ".jpg", stem + ".png"].find(p => imgs.includes(p));
        return {
          src: "/guide-img/" + slug + "/" + f,
          video: true,
          poster: posterFile ? "/guide-img/" + slug + "/" + posterFile : null
        };
      }
      if (!imgs.includes(f)) {
        console.warn("Предупреждение: guides/" + slug + ": нет картинки " + src);
        return null;
      }
      const url = "/guide-img/" + slug + "/" + f;
      const size = imageSize(path.join(GUIDES_DIR, slug, f));
      if (!size) return url;
      const small = f.replace(/\.\w+$/, "") + "-800w.webp";
      const srcset =
        size.width > 800 && imgs.includes(small)
          ? "/guide-img/" + slug + "/" + small + " 800w, " + url + " " + size.width + "w"
          : null;
      return { src: url, width: size.width, height: size.height, srcset, sizes: GUIDE_IMG_SIZES };
    };
    const cover = GuideMD.firstImage(body);
    const coverImg = cover ? image(cover) : null;
    /* оглавление гайда: у каждого h2 свой якорь, текст заголовка без разметки идёт в список разделов */
    const toc = [];
    const bodyHtml = GuideMD.render(body, { image, siteHost: "heart-of-the-zone.ru" }).replace(
      /<h2>([\s\S]*?)<\/h2>/g,
      (m, inner) => {
        const id = "g" + (toc.length + 1);
        toc.push({ id, text: inner.replace(/<[^>]+>/g, "").trim() });
        return '<h2 id="' + id + '">' + inner + "</h2>";
      }
    );
    guides.push({
      slug,
      title: meta.title,
      author: meta.author || "",
      date: meta.date || "",
      description: meta.description || GuideMD.excerpt(body, 160),
      html: bodyHtml,
      toc,
      cover: coverImg && typeof coverImg === "object" ? coverImg.src : coverImg,
      coverSize: coverImg && typeof coverImg === "object" ? coverImg : null,
      /* обложка для соцсетей: og.jpg 1200×630 (build-guide-images.js), VK не показывает превью в WebP */
      ogImage: imgs.includes("og.jpg") ? "/guide-img/" + slug + "/og.jpg" : null,
      authorId: meta.author ? playerIds[meta.author.toLowerCase()] : null
    });
  }
  guides.sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.title.localeCompare(b.title, "ru"));
}
const esc = GuideMD.esc;
const authorMarkup = g =>
  !g.author
    ? ""
    : g.authorId
      ? '<a href="/p/' + g.authorId + '" title="Карточка игрока в Топ-100">' + esc(g.author) + "</a>"
      : "<b>" + esc(g.author) + "</b>";
function guidesListMarkup() {
  if (!guides.length) return '<p class="guides-empty">Пока здесь нет ни одного гайда, будьте первым!</p>';
  return guides
    .map(
      g =>
        '<a class="guide-card" href="/guide/' +
        g.slug +
        '">' +
        (g.cover
          ? '<span class="guide-card-img"><img src="' +
            esc(g.cover) +
            '"' +
            (g.coverSize && g.coverSize.srcset
              ? ' srcset="' + esc(g.coverSize.srcset) + '" sizes="(max-width: 700px) 100vw, 420px"'
              : "") +
            (g.coverSize ? ' width="' + g.coverSize.width + '" height="' + g.coverSize.height + '"' : "") +
            ' alt="" loading="lazy" decoding="async"></span>'
          : '<span class="guide-card-img guide-card-noimg" aria-hidden="true"></span>') +
        '<span class="guide-card-body"><b>' +
        esc(g.title) +
        "</b>" +
        (g.description ? "<small>" + esc(g.description) + "</small>" : "") +
        '<span class="guide-card-meta">' +
        (g.author ? esc(g.author) : "") +
        (g.author && g.date ? " · " : "") +
        (g.date ? '<time datetime="' + esc(g.date) + '">' + ruDate(g.date) + "</time>" : "") +
        "</span></span></a>"
    )
    .join("");
}

{
  const r = esbuild.buildSync({
    entryPoints: [path.join(ROOT, "src", "home-3d.js")],
    outdir: OUT,
    entryNames: "[name]",
    chunkNames: "3d/[name]-[hash]",
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: "es2020",
    legalComments: "none",
    charset: "utf8",
    metafile: true
  });
  const parts = Object.entries(r.metafile.outputs).map(
    ([f, o]) =>
      path
        .basename(f)
        .replace(/-[A-Z0-9]{8}\.js$/, ".js")
        .replace(/^chunk\.js$/, "общий кусок") +
      " " +
      (o.bytes / 1024).toFixed(0) +
      " КБ"
  );
  console.log("Живой фон: " + parts.join(", "));
}

/* значок награды в объёме: грузит achievements.js через import() при открытии окна награды */
esbuild.buildSync({
  entryPoints: [path.join(ROOT, "src", "badge-3d.js")],
  outfile: path.join(OUT, "badge-3d.js"),
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2020",
  legalComments: "none",
  charset: "utf8"
});

/* окно тем «Жетоны»: ui.js грузит его через import(), а сцену на three.js - само окно, отдельным куском 3d/ */
const themeTagsParts = [];
{
  const info = JSON.parse(fs.readFileSync(path.join(ROOT, "factions-info.json"), "utf8"));
  const mottos = Object.fromEntries(
    Object.entries(info)
      .filter(([, f]) => f && f.motto)
      .map(([name, f]) => [name, f.motto])
  );
  const r = esbuild.buildSync({
    entryPoints: [path.join(ROOT, "src", "theme-tags.js")],
    outdir: OUT,
    entryNames: "[name]",
    chunkNames: "3d/[name]-[hash]",
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: "es2020",
    legalComments: "none",
    charset: "utf8",
    define: { __THEME_MOTTOS__: JSON.stringify(mottos) },
    metafile: true
  });
  /* общий кусок окна и сцены нужен сразу, сама сцена - по import(): в оболочку SW идёт только первый */
  for (const [f, o] of Object.entries(r.metafile.outputs))
    if (path.basename(f) === "theme-tags.js")
      for (const x of o.imports) if (x.kind === "import-statement") themeTagsParts.push("/3d/" + path.basename(x.path));
  console.log(
    "Окно тем: " +
      Object.entries(r.metafile.outputs)
        .map(
          ([f, o]) => path.basename(f).replace(/-[A-Z0-9]{8}\.js$/, ".js") + " " + (o.bytes / 1024).toFixed(0) + " КБ"
        )
        .join(", ")
  );
}

/* калькулятор app.js и talents.js - ES-модули с явными import/export (без общих глобальных имён).
   Окна талантов, жетонов и сравнения (src/calc-talents.js, calc-tokens.js, calc-compare.js) app.js подключает через
   import(): они уходят в отдельные файлы calc/*-<хэш>.js и грузятся, когда нужны. Общих import у них нет, поэтому
   третьего «общего куска» не бывает - если он появился, сборка предупредит. */
{
  const r = esbuild.buildSync({
    entryPoints: [path.join(ROOT, "src", "calculator.js")],
    outdir: OUT,
    entryNames: "[name]",
    chunkNames: "calc/[name]-[hash]",
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: "es2020",
    legalComments: "none",
    charset: "utf8",
    metafile: true
  });
  const outs = Object.entries(r.metafile.outputs);
  if (outs.some(([f]) => /(^|\/)chunk-[\w-]+\.js$/.test(f)))
    console.warn("Предупреждение: у окон калькулятора появился общий кусок calc/chunk-*.js - проверьте их import");
  console.log(
    "Калькулятор: " +
      outs
        .map(
          ([f, o]) => path.basename(f).replace(/-[A-Z0-9]{8}\.js$/, ".js") + " " + (o.bytes / 1024).toFixed(0) + " КБ"
        )
        .join(", ")
  );
}

const INCLUDE = /<!--\s*@include\s+([\w-]+)(?:\s+active="([^"]*)")?\s*-->\n?/g;
const partial = name => {
  const file = path.join(ROOT, "partials", name + ".html");
  if (!fs.existsSync(file)) throw new Error("Нет файла partials/" + name + ".html");
  return fs.readFileSync(file, "utf8");
};

const HW_SEASON = (() => {
  const m = /var SEASON = (\{[^}]*\});/.exec(fs.readFileSync(path.join(ROOT, "season.js"), "utf8"));
  if (!m) throw new Error("season.js: не найдена строка var SEASON = { … } (нужна шапке, см. partials/header.html)");
  return m[1];
})();

/* Последние новости для кнопки в шапке (news-bell.js): id и даты «Новостей Зоны» (news.js) и «Новостей сайта»
   (changelog.js). id считаются так же, как ZoneNewsSheet.entryId (news-sheet.js): по ним кнопка открывает
   непрочитанную новость ссылкой /#news=<id>. */
const NEWS_LATEST = (() => {
  const newsId = (prefix, date, title) => {
    let h = 2166136261;
    const s = String(title || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return prefix + "-" + String(date || "").replace(/-/g, "") + "-" + (h >>> 0).toString(36);
  };
  const load = file => {
    const ctx = { document: { getElementById: () => null } };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), ctx, { filename: file });
    return ctx;
  };
  const zn = (load("news.js").ZONE_NEWS || []).find(n => n && n.title);
  const sn = (load("changelog.js").CHANGELOG || []).find(e => e && e.title);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const parts = [];
  if (zn) {
    parts.push('data-zn-id="' + esc(newsId("zn", zn.date, zn.title)) + '"');
    parts.push('data-zn-date="' + esc(zn.date || "") + '"');
  }
  if (sn) {
    parts.push('data-sn-id="' + esc(newsId("sn", sn.date, sn.title)) + '"');
    parts.push('data-sn-date="' + esc(sn.date || "") + '"');
  }
  return parts.join(" ");
})();
function applyIncludes(html, from) {
  /* «?» тура в шапке есть на каждой странице, чтобы кнопки стояли одинаково; там, где тура нет, место под ним пустое */
  const tour = /<script\b[^>]*\bsrc=["']?[^"'>\s]*\btour\.js/.test(html);
  return html.replace(INCLUDE, (m, name, active) => {
    let part = partial(name).split("__HW_SEASON__").join(HW_SEASON).split("__NEWS_LATEST__").join(NEWS_LATEST);
    if (!tour)
      part = part
        .split('<button type="button" class="tour-help"')
        .join('<button type="button" class="tour-help" data-no-tour');
    if (active !== undefined) {
      const link = '<a href="' + active + '"';
      if (!part.includes(link)) throw new Error(from + ": в partials/" + name + ".html нет пункта меню " + active);
      part = part.split(link).join('<a class="active" href="' + active + '" aria-current="page"');
    }
    return part.endsWith("\n") ? part : part + "\n";
  });
}
/* До очистки CSS и версионирования: тот же фон на страницах разделов и их производных. */
function withBackground(html, name) {
  if (name === "404.html" || name === "offline.html") return html;
  return html
    .replace(/<link rel="stylesheet" href="\/?styles\.css">/, '$&\n<link rel="stylesheet" href="/zone3d.css">')
    .replace("</body>", '<script type="module" src="/home-3d.js"></script></body>');
}
for (const name of fs.readdirSync(OUT).filter(f => f.endsWith(".html"))) {
  const file = path.join(OUT, name);
  fs.writeFileSync(file, withBackground(applyIncludes(fs.readFileSync(file, "utf8"), name), name));
}

/* пререндер */
/* заглушка DOM: скрипты страницы пишут в innerHTML по id, мы забираем то, что они туда положили */
function fakeDom() {
  const els = {};
  const el = id =>
    (els[id] = els[id] || {
      innerHTML: "",
      textContent: "",
      dataset: {},
      hidden: false,
      classList: { toggle() {} },
      setAttribute() {},
      addEventListener() {},
      insertAdjacentHTML() {},
      focus() {},
      querySelector: () => el("_" + id)
    });
  const document = { getElementById: el, querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
  return { els, document };
}

/* ui.js объявляет window.__factionEmblem (эмблемы группировок) только в настоящем браузере. Для пререндера та же
   функция собирается из его исходника - эмблемы в готовом HTML совпадают с тем, что нарисовал бы браузер */
let factionEmblemFn = null;
function factionEmblem(name) {
  if (!factionEmblemFn) {
    const src = fs.readFileSync(path.join(ROOT, "ui.js"), "utf8");
    const part = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
    const glyphs = Object.fromEntries(
      [...part("var GLYPHS = {", "function emblem(").matchAll(/^\s*(\w+):\s*'(<.*)',?\s*$/gm)].map(m => [m[1], m[2]])
    );
    const keys = Object.fromEntries(
      [...part("var THEMES = [", "];").matchAll(/\{\s*key:\s*"(\w+)",\s*label:\s*"([^"]+)"/g)].map(m => [
        m[2].toLowerCase(),
        m[1]
      ])
    );
    if (Object.keys(glyphs).length < 19 || Object.keys(keys).length < 19)
      throw new Error("build: не удалось прочитать эмблемы группировок из ui.js");
    factionEmblemFn = n => {
      const k =
        keys[
          String(n || "")
            .trim()
            .toLowerCase()
        ];
      return k && glyphs[k] ? { key: k, svg: glyphs[k] } : null;
    };
  }
  return factionEmblemFn(name);
}

/* прогоняет скрипты страницы в том же порядке, что в HTML, возвращает заполненные элементы */
function runPageScripts(htmlSrc) {
  const { els, document } = fakeDom();
  const sandbox = { document, console, __factionEmblem: factionEmblem };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const m of htmlSrc.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, m[1]), "utf8"), sandbox, { filename: m[1] });
  }
  return els;
}

/* кладёт inner в пустой элемент с нужным id; если элемента нет, сборка падает, а не молча выпускает пустую страницу */
function fill(html, id, inner, attrs) {
  if (!inner) throw new Error("Пустой рендер для #" + id);
  const re = new RegExp('(<(\\w+)[^>]*\\sid="' + id + '"[^>]*)>[^<]*</\\2>');
  if (!re.test(html)) throw new Error("В HTML нет элемента #" + id);
  return html.replace(re, (_, open, tag) => open + (attrs || "") + ">" + inner + "</" + tag + ">");
}

/* прогоняет только перечисленные скрипты (для страниц, где остальные скрипты в заглушке DOM не нужны);
   extra - дополнительные глобальные переменные песочницы (например, NEWS_LINKS для news-links.js) */
function runScripts(files, extra) {
  const { els, document } = fakeDom();
  const sandbox = Object.assign({ document, console }, extra || {});
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), sandbox, { filename: f });
  return els;
}

/* «живые» строки на плашках разделов главной: считаются из данных сайта при каждой сборке. */
function plural(n, one, few, many) {
  const m10 = n % 10,
    m100 = n % 100;
  return n + " " + (m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many);
}
/* у живых строк есть короткий вариант data-short - его показывает телефон, где плашки в две колонки (home.css) */
function homeLive(html) {
  const bosses = (fs.readFileSync(path.join(ROOT, "info-bosses.js"), "utf8").match(/^ {6}key: "/gm) || []).length;
  if (bosses) {
    html = fill(html, "hcInfo", "Боссы, задания, карта Зоны", ' data-short="Боссы · карта Зоны"');
  }
  const upd = /TOP100_UPDATED="(\d\d)\.(\d\d)\.(\d{4}) (\d\d):(\d\d)/.exec(
    fs.readFileSync(path.join(ROOT, "top100-data.js"), "utf8")
  );
  if (upd)
    html = fill(
      html,
      "hcTop",
      "Обновлён " + upd[1] + "." + upd[2] + " в " + upd[4] + ":" + upd[5],
      ' data-day="' +
        upd[3] +
        "-" +
        upd[2] +
        "-" +
        upd[1] +
        '" data-time="' +
        upd[4] +
        ":" +
        upd[5] +
        '" data-short="' +
        upd[1] +
        "." +
        upd[2] +
        " в " +
        upd[4] +
        ":" +
        upd[5] +
        '"'
    );
  html = homeTrio(html);
  if (guides.length) {
    const g = guides.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    const short = String(g.title).split(":")[0].trim();
    const n = plural(guides.length, "гайд", "гайда", "гайдов");
    html = fill(html, "hcGuides", n + " · новый: «" + esc(short) + "»", ' data-short="' + n + ' от игроков"');
  }
  if (fx.count)
    html = fill(
      html,
      "hcFactions",
      plural(fx.count, "группировка", "группировки", "группировок") + (fx.hiring ? " · набор у " + fx.hiring : "")
    );
  return html;
}

/* рейтинг достижений нужен и своей странице, и кнопке на «Топ-100»: считаем один раз */
let achPage = null;
function achievementsPage() {
  if (!achPage) achPage = require("./build-achievements.js")(ROOT, { leaders: fx.cards.leaders, awards });
  return achPage;
}

/* первые трое по репутации - на площадке под сценой главной (home-scene.css); ссылка открывает личное дело */
function homeTrio(html) {
  const src = fs.readFileSync(path.join(ROOT, "top100-data.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox, { filename: "top100-data.js" });
  const rows = (sandbox.window.TOP100_REPUTATION || []).slice(0, 3);
  if (rows.length < 3) return html;
  const players = JSON.parse(fs.readFileSync(path.join(ROOT, "top100-players.json"), "utf8")).players;
  const idOf = nick => Object.keys(players).find(id => players[id].n === nick);
  const num = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  const li = ([nick, , value], i) => {
    const id = idOf(nick);
    const attrs = id ? ' href="/p/' + id + '" data-pc-open="' + id + '" aria-haspopup="dialog"' : ' href="/top100"';
    return (
      "<li><a" +
      attrs +
      "><em>" +
      (i + 1) +
      "</em><b>" +
      esc(nick) +
      "</b><strong>" +
      num(value) +
      "</strong><i></i></a></li>"
    );
  };
  return fill(html, "homeTrio", rows.map(li).join(""));
}

/* версия factions-cards.json - хэш содержимого: меняется при правке factions-info.json и данных группировок,
   поэтому ссылка в штабе (?v=) всегда новая и браузер/ service worker не отдают старую копию */
function factionCardsVer(cards) {
  return crypto.createHash("sha1").update(JSON.stringify(cards)).digest("hex").slice(0, 8);
}

/* карточки группировок: данные для faction-card.js (factions-cards.json) и страницы-ссылки /f/<slug> с превью
   для мессенджеров - они сразу открывают карточку на «Группировках» (/factions#f=<slug>) */
function writeFactionCards(cards) {
  fs.writeFileSync(path.join(OUT, "factions-cards.json"), JSON.stringify(cards));
  fs.mkdirSync(path.join(OUT, "f"), { recursive: true });
  const ogImg = SITE + "/assets/preview.jpg?v=3";
  for (const c of cards.factions) {
    const target = "/factions#f=" + encodeURIComponent(c.s);
    /* в превью ссылки - обычные буквы: особые символы имён в мессенджерах часто видны пустыми квадратами */
    const name = plainName(c.n);
    const title = name + " - группировка";
    const desc = [
      c.note,
      "Уровень " + c.lv,
      plural(c.m, "боец", "бойца", "бойцов"),
      c.lead ? "лидер " + plainName(c.lead.n) : "",
      c.motto ? "«" + c.motto + "»" : ""
    ]
      .filter(Boolean)
      .join(" · ");
    const url = SITE + "/f/" + encodeURIComponent(c.s);
    const js = "location.replace(" + JSON.stringify(target) + ")";
    const page =
      '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">\n<title>' +
      esc(title) +
      " · Сердце Зоны</title>\n" +
      '<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex,follow">\n' +
      '<meta name="description" content="' +
      esc(desc) +
      '">\n<link rel="canonical" href="' +
      url +
      '">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Сердце Зоны">\n' +
      '<meta property="og:title" content="' +
      esc(title) +
      '">\n<meta property="og:description" content="' +
      esc(desc) +
      '">\n<meta property="og:url" content="' +
      url +
      '">\n<meta property="og:image" content="' +
      ogImg +
      '">\n<meta property="og:locale" content="ru_RU">\n<meta name="twitter:card" content="summary_large_image">\n' +
      '<meta name="theme-color" content="#070d18">\n<script>' +
      js +
      '</script>\n</head><body style="background:#07090b;color:#dfe7ee;font:16px system-ui,sans-serif;padding:40px;text-align:center">' +
      '<a href="' +
      target +
      '" style="color:#aec8ec">Открыть карточку группировки ' +
      esc(name) +
      "</a></body></html>\n";
    /* прежний адрес (код вместо названия) ведёт в тот же штаб */
    for (const s of [c.s, c.old].filter(Boolean)) fs.writeFileSync(path.join(OUT, "f", s + ".html"), page);
  }
}

const PRERENDER = {
  /* список гайдов; пока гайдов нет, страница закрыта от индексации */
  "guides.html": html => {
    html = fill(html, "guidesList", guidesListMarkup());
    return guides.length ? html.replace(/<meta name="robots" content="noindex, follow">\n?/, "") : html;
  },
  /* «Группировки»: карточки, лидеры и составы собирает build-factions.js из выгрузки игроков и factions-info.json */
  "factions.html": html => {
    const f = fx;
    html = html.replace(
      'id="main" data-history=""',
      'id="main" data-history="' + f.history + '" data-fcards="' + factionCardsVer(f.cards) + '"'
    );
    writeFactionCards(f.cards);
    fs.writeFileSync(path.join(OUT, "factions-rank-history.json"), JSON.stringify(f.rankHistory));
    return fill(
      fill(fill(fill(html, "factionsStats", f.stats), "factionsLead", f.lead), "factionsRank", f.rank),
      "factionsList",
      f.list
    );
  },
  /* «Достижения»: рейтинг по очкам и статистика редкости по всем игрокам выгрузки */
  "achievements.html": html => {
    const a = achievementsPage();
    html = html.replaceAll("__ACH_COUNT__", String(a.data.totalAchievements));
    html = html.replace(
      'id="main" data-history=""',
      'id="main" data-history="' + a.history + '" data-fcards="' + factionCardsVer(fx.cards) + '"'
    );
    fs.writeFileSync(path.join(OUT, "achievements-data.json"), JSON.stringify(a.data));
    return fill(html, "achpTop", a.rowsHtml);
  },

  "index.html": html => {
    const els = runScripts(["news-links.js", "changelog.js", "news.js"], { NEWS_LINKS: newsLinksData });
    writeFactionCards(fx.cards);
    html = html.replace(
      '<main class="content home-content" id="main">',
      '<main class="content home-content" id="main" data-fcards="' + factionCardsVer(fx.cards) + '">'
    );
    html = fill(html, "homeNews", els.homeNews.innerHTML);
    html = homeLive(html);
    return els.zoneNews && els.zoneNews.innerHTML ? fill(html, "zoneNews", els.zoneNews.innerHTML) : html;
  },
  "info.html": (html, els) => {
    /* каждый раздел «Информации» размечен метками sec */
    const mark = (k, inner) => "<!--sec:" + k + "-->" + inner + "<!--/sec:" + k + "-->";
    html = fill(html, "levelsRoot", mark("levels", els.levelsRoot.innerHTML));
    html = fill(html, "tasksRoot", mark("tasks", els.tasksRoot.innerHTML));
    html = fill(html, "bossesRoot", mark("bosses", els.bossesRoot.innerHTML));
    return fill(html, "mapRoot", mark("map", els.mapRoot.innerHTML));
  },
  /* у рейтинга в HTML уходит стартовая вкладка; остальные рисует JS по клику */
  "top100.html": (html, els) => {
    /* версия карточек группировок для штаба: своя у каждого содержимого factions-cards.json */
    html = html.replace(
      '<main class="content top100-content" id="main">',
      '<main class="content top100-content" id="main" data-fcards="' + factionCardsVer(fx.cards) + '">'
    );
    html = html.replace(
      "__ACH_COUNT__",
      plural(achievementsPage().data.totalAchievements, "награда", "награды", "наград")
    );
    html = fill(html, "top100Tabs", els.top100Tabs.innerHTML);
    html = fill(html, "top100TableWrap", els.top100TableWrap.innerHTML);
    /* период и отряды тоже сразу в HTML: если их дорисовывать скриптом, таблица под ними сдвигается (CLS) */
    html = fill(html, "top100Factions", els.top100Factions.innerHTML);
    html = fill(html, "top100FactionSummary", els.top100FactionSummary.textContent);
    if (!els.top100Period.hidden) {
      html = fill(html, "top100PeriodBtns", els.top100PeriodBtns.innerHTML);
      html = fill(html, "top100PeriodRange", els.top100PeriodRange.innerHTML);
      html = html.replace(/(id="top100Period"[^>]*?) hidden>/, "$1>");
      if (els.top100PeriodBtns.hidden) html = html.replace('id="top100PeriodBtns"', 'id="top100PeriodBtns" hidden');
    }
    /* сводка в шапке и спрайт эмблем для строк - тоже сразу, иначе эмблемы и плитки появляются с задержкой */
    html = fill(html, "top100Stats", els.top100Stats.innerHTML);
    return fill(html, "top100Emblems", els.top100Emblems.innerHTML);
  },
  "calculator.html": html => {
    try {
      const gearSrc = fs.readFileSync(path.join(ROOT, "src/gear-data.js"), "utf8");
      const count = (gearSrc.match(/\bcode:\s*"(?!SET_)/g) || []).length;
      if (count > 0) html = html.replace(/(id="equipmentCount">)\s*0\s*\/\s*\d+/, "$10 / " + count);
    } catch (e) {}
    return html;
  }
};

let postcss = null,
  selParser = null;
try {
  postcss = require("postcss");
  selParser = require("postcss-selector-parser");
} catch (e) {
  console.warn("Предупреждение: postcss не установлен (npm install) - стили соберутся без очистки");
}
const LOCAL_CSS = /<link rel="stylesheet" href="(\/?)([^":]+\.css)">\n?/g;
/* скрипты, которые догружают другие скрипты, и файлы, которые build.js добавит на страницы позже */
const LAZY_JS = {
  "my-place.js": ["top100-data.js"],
  "season.js": ["halloween.js"],
  "season-ny.js": ["newyear.js"],
  "home-3d.js": [
    "src/zone-motion.js",
    "src/zone-bg.js",
    "src/zone-render.js",
    "src/zone-scenes.js",
    "src/zone-theme.js"
  ],
  "calculator.js": ["src/calc-talents.js", "src/calc-tokens.js", "src/calc-compare.js"],
  "achievements.js": ["src/badge-3d.js"],
  "ui.js": ["src/theme-tags.js"]
};
const EVERY_PAGE_JS = ["season.js", "season-ny.js", "intro.js", "sw-register.js"];
function pageWords(name, html) {
  const srcs = [html],
    seen = new Set();
  const add = f => {
    f = f.replace(/^\//, "");
    if (seen.has(f)) return;
    seen.add(f);
    const file = [path.join(OUT, f), path.join(ROOT, f)].find(x => fs.existsSync(x));
    if (file) srcs.push(fs.readFileSync(file, "utf8"));
    (LAZY_JS[f] || []).forEach(add);
  };
  for (const m of html.matchAll(/<script\b[^>]*\ssrc="([^"?#]+)/g)) add(m[1]);
  EVERY_PAGE_JS.forEach(add);
  /* данные, из которых скрипты берут имена (группировки, новости) */
  fs.readdirSync(ROOT)
    .filter(f => f.endsWith(".json") && !/^(package|top100-players)/.test(f))
    .forEach(add);

  add("build.js");
  if (name === "factions.html") add("build-factions.js");
  if (name === "achievements.html") add("build-achievements.js");
  const text = srcs.join("\n");
  const words = new Set(text.match(/[A-Za-z_][\w-]*/g));
  const glued = [...new Set([...text.matchAll(/["'`\s]([A-Za-z_][\w-]*)(?:["']\s*\+|\$\{)/g)].map(m => m[1]))];

  const prefixes = glued.filter(p => p.endsWith("-"));
  const numbered = new Set(glued.filter(p => !p.endsWith("-")));
  return cls =>
    words.has(cls) ||
    prefixes.some(p => cls.startsWith(p)) ||
    (/\d$/.test(cls) && numbered.has(cls.replace(/\d+$/, "")));
}
function mayMatch(selector, known) {
  let ok = true;
  try {
    selParser(root =>
      root.walk(n => {
        if (!ok || (n.type !== "class" && n.type !== "id")) return;
        for (let p = n.parent; p; p = p.parent) if (p.type === "pseudo") return;
        if (!known(n.value)) ok = false;
      })
    ).processSync(selector);
  } catch (e) {
    return true;
  }
  return ok;
}
function purgeCss(css, known) {
  if (!postcss) return css;
  const root = postcss.parse(css);
  root.walkRules(rule => {
    if (rule.parent && rule.parent.type === "atrule" && /keyframes$/i.test(rule.parent.name)) return;
    const keep = rule.selectors.filter(s => mayMatch(s, known));
    if (!keep.length) rule.remove();
    else if (keep.length < rule.selectors.length) rule.selectors = keep;
  });
  /* опустевшие @media / @supports / @layer тоже убираем */
  for (let again = true; again;) {
    again = false;
    root.walkAtRules(a => {
      if (a.nodes && !a.nodes.length) {
        a.remove();
        again = true;
      }
    });
  }
  return root.toString();
}
const bundledCss = new Set();
let cssBefore = 0,
  cssAfter = 0;
for (const name of fs.readdirSync(OUT).filter(f => f.endsWith(".html"))) {
  const file = path.join(OUT, name);
  const html = fs.readFileSync(file, "utf8");
  const found = [...html.matchAll(LOCAL_CSS)];
  if (!found.length) continue;
  const known = pageWords(name, html);
  const parts = found.map(m => {
    const src = fs.readFileSync(path.join(OUT, m[2]), "utf8");
    const out = purgeCss(src, known);
    cssBefore += src.length;
    cssAfter += out.length;
    bundledCss.add(m[2]);
    return "/* " + m[2] + " */\n" + out;
  });
  const css = parts.join("\n");
  const bundle = "bundle-" + crypto.createHash("sha1").update(css).digest("hex").slice(0, 8) + ".css";
  fs.writeFileSync(path.join(OUT, bundle), css);
  let first = true;
  fs.writeFileSync(
    file,
    html.replace(LOCAL_CSS, (m, slash) => {
      if (!first) return "";
      first = false;
      return '<link rel="stylesheet" href="' + slash + bundle + '">\n';
    })
  );
}
bundledCss.forEach(f => fs.rmSync(path.join(OUT, f)));
if (postcss)
  console.log(
    "Стили: один файл на страницу, лишние для страницы правила убраны: " +
      (cssBefore / 1024).toFixed(0) +
      " -> " +
      (cssAfter / 1024).toFixed(0) +
      " КБ (сумма по страницам, до сжатия)"
  );

if (esbuild) {
  let saved = 0;
  for (const name of fs.readdirSync(OUT).filter(f => /\.(css|js)$/.test(f) && !MODULES[f])) {
    const file = path.join(OUT, name);
    const src = fs.readFileSync(file, "utf8");
    const out = esbuild.transformSync(src, {
      loader: name.endsWith(".css") ? "css" : "js",
      minify: true,
      target: name.endsWith(".css") ? ["chrome100", "safari15", "firefox100"] : "es2020",
      legalComments: "none",
      charset: "utf8"
    }).code;
    saved += src.length - out.length;
    fs.writeFileSync(file, out);
  }
  console.log("Сжатие css и js: −" + (saved / 1024).toFixed(1) + " КБ");
}

/* версии файлов */
const hashCache = new Map();
function fileHash(rel) {
  if (!hashCache.has(rel)) {
    hashCache.set(
      rel,
      crypto
        .createHash("sha1")
        .update(fs.readFileSync(path.join(OUT, rel)))
        .digest("hex")
        .slice(0, 8)
    );
  }
  return hashCache.get(rel);
}

/* "assets/x.webp" или "/styles.css" -> с ?v=. */
function version(url, from) {
  if (/^([a-z]+:)?\/\//i.test(url) || /^(data:|#)/.test(url) || url.includes("?")) return url;
  const rel = url.startsWith("/") ? url.slice(1) : url;
  if (!fs.existsSync(path.join(OUT, rel))) {
    console.warn("Предупреждение: в " + from + " нет файла для ссылки " + url);
    return url;
  }
  return url + "?v=" + fileHash(rel);
}

/* Зимние иконки: пока идёт новогодний сезон (даты - SEASON_NY в season-ny.js, день считается по Москве), приложение
   и вкладка браузера получают снежный знак. Сайт собирается каждую ночь после выгрузки Топ-100, поэтому обычные
   иконки вернутся сами, а на следующую зиму снежные включатся снова. BUILD_DATE=ГГГГ-ММ-ДД - только для тестов */
const ny = require("./season-ny.js");
const WINTER_ICONS = {
  "favicon.svg": "favicon-winter.svg",
  "favicon-32.png": "favicon-winter-32.png",
  "apple-touch-icon.png": "apple-touch-icon-winter.png",
  "icon-192.png": "icon-winter-192.png",
  "icon-512.png": "icon-winter-512.png",
  "icon-maskable-512.png": "icon-winter-maskable-512.png"
};
const buildDay =
  process.env.BUILD_DATE || new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date());
const winterIcons = ny.inSeasonWindow(ny.SEASON_NY, new Date(buildDay + "T12:00:00"));
const seasonIcon = url => {
  const name = url.replace(/^\//, "");
  return winterIcons && WINTER_ICONS[name] ? "/" + WINTER_ICONS[name] : url;
};

/* манифест: иконкам тоже ?v=<хэш>. Установленное приложение (Android) раз в день сверяет манифест: новый адрес
   иконки - сигнал обновить значок и заставку при запуске, а service worker не отдаст старую картинку из кэша.
   Манифест - раньше страниц: в них ссылка на него с ?v=<хэш>, и хэш должен быть уже от нового содержимого */
{
  const file = path.join(OUT, "manifest.webmanifest");
  const m = JSON.parse(fs.readFileSync(file, "utf8"));
  const ver = icons => (icons || []).forEach(i => (i.src = version(seasonIcon(i.src), "manifest.webmanifest")));
  ver(m.icons);
  (m.shortcuts || []).forEach(x => ver(x.icons));
  fs.writeFileSync(file, JSON.stringify(m, null, 2) + "\n");
}

/* сначала css: версии картинок и шрифтов внутри, потом хэш самих css попадёт в HTML уже с ними */
for (const name of fs.readdirSync(OUT).filter(f => f.endsWith(".css"))) {
  const file = path.join(OUT, name);
  const css = fs
    .readFileSync(file, "utf8")
    .replace(/url\((["']?)([^"')]+)\1\)/g, (m, q, u) => "url(" + q + version(u, name) + q + ")");
  fs.writeFileSync(file, css);
}

for (const name of fs.readdirSync(OUT).filter(f => f.endsWith(".js") && !MODULES[f])) {
  const file = path.join(OUT, name);
  const js = fs.readFileSync(file, "utf8");
  const out = js.replace(
    /(["'\s,])(\/assets\/[\w/.-]+\.(?:webp|png|jpe?g|svg|gif))(?=["'\s,])/g,
    (m, pre, u) => pre + (fs.existsSync(path.join(OUT, u.slice(1))) ? version(u, name) : u)
  );
  if (out !== js) fs.writeFileSync(file, out);
}

/* Версия зимнего декора: общая у стилей, скрипта и картинок. Нужна и загрузчику, и встроенным скриптам в <head>. */
const NY_V = (() => {
  if (!fs.existsSync(path.join(OUT, "season-ny.js"))) return "";
  const dir = path.join(OUT, "assets", "newyear");
  const hash = crypto.createHash("sha256");
  ["newyear.css", "newyear.js"]
    .map(f => path.join(OUT, f))
    .concat(
      fs.existsSync(dir)
        ? fs
            .readdirSync(dir)
            .sort()
            .map(f => path.join(dir, f))
        : []
    )
    .filter(f => fs.existsSync(f))
    .forEach(f => hash.update(fs.readFileSync(f)));
  return hash.digest("hex").slice(0, 10);
})();

/* Лёд запрашиваем параллельно с основным CSS и только при включённом оформлении.
   Даты, проверка сезона и допустимые режимы общие с отложенным загрузчиком. */
function initWinterHeader(season, inSeason, key, modes, ice, v) {
  const root = document.documentElement;
  root.style.setProperty("--ny-icicles", `url("${ice}")`);
  if (!inSeason(season)) return;
  root.classList.add("ny-season");
  let mode;
  try {
    if (localStorage.getItem(key) === "off") return;
    mode = localStorage.getItem("hotzNyGarland");
  } catch (e) {}
  root.classList.add("ny");
  root.dataset.nyGarland = modes.includes(mode) ? mode : modes[0];
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = ice;
  link.fetchPriority = "high";
  document.head.appendChild(link);
  const photo = name => `/assets/newyear/${name}.webp?v=${v}`;
  root.style.setProperty("--ny-hero", `url("${photo("bunker-hero")}")`);
  root.style.setProperty("--ny-hero-800", `url("${photo("bunker-hero-800")}")`);
  /* Сами стили подключает winterDecor после стилей страницы, а просим их вместе со всеми. */
  const css = document.createElement("link");
  css.rel = "preload";
  css.as = "style";
  css.href = `/newyear.css?v=${v}`;
  document.head.appendChild(css);
  /* Декор уже в кэше (отметку ставит newyear.js): достаём картинки заранее, чтобы они попали в первый кадр.
     При первом визите не трогаем - там важнее стили и фото страницы. */
  try {
    if (localStorage.getItem("hotzNyWarm") === v) {
      const page = location.pathname;
      const list = ["frost-corner", "frost-edge", "ny-stash"];
      if (/^\/(index(\.html)?)?$/.test(page)) list.push("bunker-hero-800", "sidorovich-ded");
      if (/^\/calculator/.test(page)) list.push("snowman-target");
      window.HOTZ_NY_IMG = list.map(name => {
        const image = new Image();
        image.src = photo(name);
        image.decode().catch(() => {});
        return image;
      });
    }
  } catch (e) {}
  /* При потоковой загрузке не снимаем кадр перехода посередине шапки.
     Ждём только закрывающий тег, а не загрузку скриптов или всего документа. */
  const header = document.createElement("link");
  header.rel = "expect";
  header.href = "#zoneHeader";
  header.setAttribute("blocking", "render");
  document.head.appendChild(header);
}
const iceUrl = version("/assets/newyear/icicles.webp", "шапка");
const winterHeader = esbuild.transformSync(
  `(${initWinterHeader})(${JSON.stringify(ny.SEASON_NY)}, ${ny.inSeasonWindow}, ${JSON.stringify(ny.KEY)},
    ${JSON.stringify(ny.GARLAND_MODES)}, ${JSON.stringify(iceUrl)}, ${JSON.stringify(NY_V)});`,
  { minify: true, target: "es2020" }
).code;

/* Снег, иней и стол в бункере - часть первого кадра, а не догрузка после него. Стили держат отрисовку всегда,
   скрипт (blocking="render") - только когда он уже в кэше: иначе первый визит ждал бы его на медленной сети.
   document.write здесь даёт обычные теги разметки: добавленные через DOM стили и скрипты отрисовку не держат. */
function initWinterDecor(v) {
  if (!document.documentElement.classList.contains("ny")) return;
  let warm = false;
  try {
    warm = localStorage.getItem("hotzNyWarm") === v;
  } catch (e) {}
  document.write(
    `<link rel="stylesheet" href="/newyear.css?v=${v}"><script src="/newyear.js?v=${v}" defer${warm ? ' blocking="render"' : ""}></script>`
  );
}
const winterDecor = esbuild
  .transformSync(`(${initWinterDecor})(${JSON.stringify(NY_V)});`, { minify: true, target: "es2020" })
  .code.trim();

function introPage(name) {
  return name !== "404.html" && name !== "offline.html" && fs.existsSync(path.join(OUT, "intro.js"));
}
const INTRO_FLAG = () =>
  "<script>/* интро ПДА (build.js) */(function(){try{var h=document.documentElement,n=navigator,f=/[?&]intro(=|&|$)/.test(location.search);" +
  'if(!f){if(localStorage.getItem("zonePdaSeen")||localStorage.getItem("zoneIntroSeen")||n.webdriver||window.top!==window.self)return;' +
  'if(/bot|crawl|spider|slurp|google(-|other|web)|mediapartners|yandex|bing|baidu|duckduck|facebookexternalhit|vkshare|whatsapp|telegram|discord|skype|slack|lighthouse|headless|phantom|prerender|preview|pinterest|twitter|embed/i.test(n.userAgent||""))return}' +
  'h.classList.add("intro");document.write(\'<link rel="stylesheet" href="/intro.css?v=' +
  fileHash("intro.css") +
  '">\');setTimeout(function(){if(!document.querySelector(".pda-intro")){h.classList.remove("intro");window.dispatchEvent(new Event("zone-intro-done"))}},6000)}catch(e){}})();</script>\n';

{
  const THEMES = [
    "merc",
    "dolg",
    "svoboda",
    "science",
    "monolith",
    "rassvet",
    "loners",
    "traders",
    "renegades",
    "clearsky",
    "bandits",
    "military",
    "varta",
    "mercs",
    "mstalkers",
    "authority",
    "iig",
    "karateli",
    "vartaii"
  ];
  const map = {};
  for (const t of THEMES)
    map[t] = ["", "-1280", "-m"].map(s => "/" + version("assets/bg-" + t + s + ".webp", "фоны тем"));
  /* на «Информации» вместо фона темы её дорога (road.css), на «Топ-100» - площадка (podium.css) */
  const sceneTag = (dir, what) => {
    const files = {};
    for (const t of THEMES) files[t] = ["", "-m"].map(s => "/" + version(`assets/${dir}/${t}${s}.webp`, what));
    return (
      "<script>/* preload фона темы (build.js) */(function(){try{var M=" +
      JSON.stringify(files) +
      ',s=navigator.serviceWorker;if(s&&s.controller)return;var t=document.documentElement.dataset.theme,m=M[t]||M.merc,l=document.createElement("link");' +
      'l.rel="preload";l.as="image";l.href=matchMedia("(max-width:760px)").matches?m[1]:m[0];l.setAttribute("fetchpriority","high");' +
      "document.head.appendChild(l)}catch(e){}})();</script>\n"
    );
  };
  const roadTag = sceneTag("road", "дороги тем");
  const podiumTag = sceneTag("top100", "площадки тем");
  const tag =
    "<script>/* preload фона темы (build.js) */(function(){try{var M=" +
    JSON.stringify(map) +
    ',s=navigator.serviceWorker;if(s&&s.controller)return;var t=document.documentElement.dataset.theme,m=M[t]||M.merc,l=document.createElement("link");' +
    'l.rel="preload";l.as="image";l.href=matchMedia("(max-width:1024px) and (max-aspect-ratio:1/1)").matches?m[2]:matchMedia("(max-width:1366px)").matches?m[1]:m[0];l.setAttribute("fetchpriority","high");' +
    "document.head.appendChild(l)}catch(e){}})();</script>\n";
  for (const name of fs.readdirSync(OUT).filter(f => f.endsWith(".html"))) {
    const file = path.join(OUT, name);
    const html = fs.readFileSync(file, "utf8");
    if (html.includes("<script>/* preload фона темы")) continue;
    const at = html.search(/<link rel="stylesheet"/);
    if (at < 0) continue;
    fs.writeFileSync(
      file,
      html.slice(0, at) +
        `<script>${winterHeader}</script>\n` +
        (name === "top100.html" ? podiumTag : /^info.*\.html$/.test(name) ? roadTag : tag) +
        (introPage(name) ? INTRO_FLAG() : "") +
        html.slice(at)
    );
  }
}

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasScript = (html, file) => new RegExp("<script\\b[^>]*\\bsrc=[\"']?[^\"'>\\s]*\\b" + escRe(file)).test(html);

function pwaTags(html, from) {
  if (!/<link\b[^>]*\brel=["']?manifest\b/.test(html)) {
    const tag = '<link rel="manifest" href="/manifest.webmanifest">\n';
    const icon = /(<link rel="apple-touch-icon"[^>]*>\n?)/;
    html = icon.test(html) ? html.replace(icon, "$1" + tag) : html.replace("</head>", tag + "</head>");
  }
  if (!hasScript(html, "sw-register.js")) {
    if (!html.includes("</body>")) throw new Error("PWA: в " + from + " нет </body>");
    html = html.replace("</body>", '<script src="/sw-register.js" defer></script></body>');
  }

  if (!/<script>[^<]*addEventListener\("pagereveal"/.test(html)) {
    const vt =
      "<script>(function(){var n=function(){},h=function(e){var t=e.viewTransition;" +
      "if(t){t.ready.catch(n);t.finished.catch(n);t.updateCallbackDone&&t.updateCallbackDone.catch(n)}};" +
      'addEventListener("pagereveal",h);addEventListener("pageswap",h)})();</script>\n' +
      "<style>@view-transition{navigation:auto}</style>\n";
    if (!/<meta charset="UTF-8">\n?/.test(html)) throw new Error("view transitions: в " + from + " нет <meta charset>");
    html = html.replace(/(<meta charset="UTF-8">\n?)/, "$1" + vt);
  }
  /* сезонное оформление (season.js сам решает, включать ли его) - тоже на каждую страницу */
  if (!hasScript(html, "season.js") && fs.existsSync(path.join(OUT, "season.js")))
    html = html.replace("</body>", '<script src="/season.js" defer></script></body>');
  /* Новый год - в <head>: чем раньше скрипт найдут, тем раньше он попросит свои стили и фото. */
  if (!hasScript(html, "season-ny.js") && fs.existsSync(path.join(OUT, "season-ny.js")))
    html = html.replace(
      "</head>",
      () => '<script src="/season-ny.js" defer></script><script>' + winterDecor + "</script></head>"
    );
  /* интро для новичков: стили подключает встроенный скрипт в <head> (INTRO_FLAG), скрипт - в конце */
  if (introPage(from) && !hasScript(html, "intro.js"))
    html = html.replace("</body>", '<script src="/intro.js" defer></script></body>');
  return html;
}

{
  const f = path.join(OUT, "achievements.js"),
    src = fs.readFileSync(f, "utf8");
  if (!src.includes("__B3D_V__")) throw new Error("achievements.js: нет метки __B3D_V__ у badge-3d.js");
  fs.writeFileSync(f, src.replace("__B3D_V__", fileHash("badge-3d.js")));
}
{
  const f = path.join(OUT, "ui.js"),
    src = fs.readFileSync(f, "utf8");
  if (!src.includes("__TAGS_V__")) throw new Error("ui.js: нет метки __TAGS_V__ у theme-tags.js");
  fs.writeFileSync(f, src.replace("__TAGS_V__", fileHash("theme-tags.js")));
}

/* карту Зоны на других вкладках «Информации» догружает info-tasks.js: адреса сразу с версиями */
const MAP_SCRIPTS = ["map-data.js", "map-scene.js", "zone-map-core.js", "info-map.js"];
{
  const f = path.join(OUT, "info-tasks.js");
  let src = fs.readFileSync(f, "utf8");
  for (const name of MAP_SCRIPTS) {
    if (!src.includes('"/' + name + '"')) throw new Error("info-tasks.js: в MAP_SCRIPTS нет /" + name);
    src = src.replace('"/' + name + '"', () => '"/' + name + "?v=" + fileHash(name) + '"');
  }
  fs.writeFileSync(f, src);
}

if (fs.existsSync(path.join(OUT, "season.js"))) {
  const hh = crypto.createHash("sha256");
  const hwDir = path.join(OUT, "assets", "halloween");
  const hwFiles = ["halloween.css", "halloween.js"]
    .map(f => path.join(OUT, f))
    .concat(
      fs.existsSync(hwDir)
        ? fs
            .readdirSync(hwDir)
            .sort()
            .map(f => path.join(hwDir, f))
        : []
    );
  hwFiles.filter(f => fs.existsSync(f)).forEach(f => hh.update(fs.readFileSync(f)));
  const seasonFile = path.join(OUT, "season.js");
  fs.writeFileSync(seasonFile, fs.readFileSync(seasonFile, "utf8").replace("__HW_V__", hh.digest("hex").slice(0, 10)));
}

if (NY_V) {
  const nyFile = path.join(OUT, "season-ny.js");
  fs.writeFileSync(nyFile, fs.readFileSync(nyFile, "utf8").replace("__NY_V__", NY_V));
}

/* Тур (tour.js, ~28 КБ) нужен редко, поэтому вместо <script src="tour.js"> на странице - маленький загрузчик. Он грузит
   тур сразу, только если тур надо продолжить (шаг в sessionStorage) или открыта ссылка #tour; иначе - по нажатию
   кнопки тура на главной (#tourStart) или «?» в шапке, а потом повторяет это нажатие уже для tour.js.
   Подпись «?» ставит сам tour.js, но он теперь грузится позже - поэтому она сразу в HTML. */
const tourLoader = url =>
  "<script>/* загрузчик тура (build.js) */(function(){var d=document,u=" +
  JSON.stringify(url) +
  ',st=0,q=[];function load(cb){if(cb)q.push(cb);if(st)return;st=1;var s=d.createElement("script");s.src=u;' +
  "s.onload=function(){st=2;while(q.length)q.shift()()};s.onerror=function(){st=0;q=[];s.remove()};d.body.appendChild(s)}" +
  'try{if(sessionStorage.getItem("zoneTourStep")!==null||location.hash==="#tour")load()}catch(e){}' +
  'd.addEventListener("click",function(e){if(st===2)return;var b=e.target.closest&&e.target.closest(".tour-help:not([data-no-tour]),#tourStart");' +
  "if(!b)return;e.stopPropagation();load(function(){b.click()})},true)})();</script>";
const TOUR_HELP_LABEL =
  '<button type="button" class="tour-help" aria-label="Подсказки по этой странице" title="Подсказки по этой странице"';
function lazyTour(html, name) {
  const m = /<script src="(\/?tour\.js\?v=[0-9a-f]+)" defer><\/script>/.exec(html);
  if (!m) return html;
  const label = name === "index.html" ? "Короткий тур по сайту" : "Подробный тур по странице";
  return html
    .replace(m[0], tourLoader(m[1].startsWith("/") ? m[1] : "/" + m[1]))
    .split(TOUR_HELP_LABEL)
    .join('<button type="button" class="tour-help" aria-label="' + label + '" title="' + label + '"');
}

/* html */
let pages = 0;
for (const name of fs.readdirSync(OUT).filter(f => f.endsWith(".html"))) {
  let html = fs.readFileSync(path.join(OUT, name), "utf8");
  const before = html.length;
  /* обработчику с одним аргументом скрипты страницы не нужны - он сам решает, что прогнать */
  if (PRERENDER[name])
    html = PRERENDER[name].length > 1 ? PRERENDER[name](html, runPageScripts(html)) : PRERENDER[name](html);
  html = pwaTags(html, name)
    .replace(/(<link rel="(?:apple-touch-)?icon"[^>]*?\shref=")([^"]+)(")/g, (m, a, u, b) => a + seasonIcon(u) + b)
    .replace(/(<link\b[^>]*?\shref=")([^"]+)(")/g, (m, a, u, b) => a + version(u, name) + b)
    .replace(/(<script\b[^>]*?\ssrc=")([^"]+)(")/g, (m, a, u, b) => a + version(u, name) + b)
    .replace(/(<img\b[^>]*?\ssrc=")(\/(?:assets|guide-img)\/[^"]+)(")/g, (m, a, u, b) => a + version(u, name) + b)
    /* картинка превью для соцсетей: ?v=<хэш файла> вместо ручного ?v=3 - после замены картинки превью обновится само */
    .replace(
      /(<meta (?:property="og:image(?::secure_url)?|name="twitter:image|name="vk:image)" content="|<link rel="image_src" href=")([^"?]+)(?:\?[^"]*)?"/g,
      (m, a, u) => {
        const rel = u.startsWith(SITE + "/") ? u.slice(SITE.length + 1) : null;
        return a + (rel && fs.existsSync(path.join(OUT, rel)) ? SITE + "/" + rel + "?v=" + fileHash(rel) : u) + '"';
      }
    )
    .replace(/(<img\b[^>]*?\ssrcset=")([^"]+)(")/g, (m, a, list, b) => {
      const out = list.split(/,\s*/).map(c => {
        const [u, w] = c.trim().split(/\s+/);
        return (u.startsWith("/") ? version(u, name) : u) + (w ? " " + w : "");
      });
      return a + out.join(", ") + b;
    });
  html = lazyTour(html, name);
  fs.writeFileSync(path.join(OUT, name), html);
  pages++;
  console.log(name.padEnd(16), (before / 1024).toFixed(1) + " КБ -> " + (html.length / 1024).toFixed(1) + " КБ");
}

/* разделы «Информации» на своих адресах /info - «Прогресс по уровням», /info-tasks - «Задания», /info-bosses - «Боссы». */
const INFO_SECTIONS = {
  tasks: {
    file: "info-tasks.html",
    name: "Задания",
    h1: "Задания: награды локаций",
    title: "Сердце Зоны - Задания: награды локаций и калькулятор энергии",
    desc: "Задания всех локаций игры «Сердце Зоны»: названия, число повторов, затраты энергии и награда за каждое, бонус за локацию и калькулятор: что вы успеете на свою энергию."
  },
  bosses: {
    file: "info-bosses.html",
    name: "Боссы",
    h1: "Боссы: здоровье и награды",
    title: "Сердце Зоны - Боссы: здоровье, ключи и награды",
    desc: "Все боссы игры «Сердце Зоны»: здоровье, сколько ключей нужно для боя, награды за победу и комплекты вещей, которые могут выпасть."
  },
  map: {
    file: "info-map.html",
    name: "Карта Зоны",
    h1: "Карта Зоны",
    title: "Сердце Зоны - Карта Зоны: боссы, тайники, аномалии и время в пути",
    desc: "Карта «Окраин зоны» в игре «Сердце Зоны»: где боссы, тайники, аномалии и посты группировок, сколько до них идти с вашей клетки и как обойти несколько точек короче."
  }
};
/* в HTML раздела остаётся только его содержимое: три страницы не дублируют друг друга для поисковиков */
const onlySection = (html, key) => {
  html = html.replace(/<!--sec:(\w+)-->([\s\S]*?)<!--\/sec:\1-->/g, (m, k, inner) => (k === key ? inner : ""));
  /* карта - самый тяжёлый раздел: скрипты и обзорная картинка нужны сразу только на её странице */
  if (key === "map") {
    const overview = "/assets/map/overview.webp";
    return html.replace(
      "</head>",
      () => '<link rel="preload" as="image" href="' + version(overview, "info-map.html") + '"></head>'
    );
  }
  for (const name of MAP_SCRIPTS) {
    const cut = html.replace(
      new RegExp('<script src="/?' + name.replace(".", "\\.") + '\\?v=[0-9a-f]+" defer></script>'),
      ""
    );
    if (cut === html) throw new Error("info.html: не нашёлся скрипт карты " + name);
    html = cut;
  }
  return html;
};
{
  const base = fs.readFileSync(path.join(OUT, "info.html"), "utf8");
  fs.writeFileSync(path.join(OUT, "info.html"), onlySection(base, "levels"));
  for (const [key, sec] of Object.entries(INFO_SECTIONS)) {
    const url = SITE + "/" + sec.file.replace(/\.html$/, "");
    const attr = s => esc(s);
    let html = base
      .replace(/<title>[^<]*<\/title>/, "<title>" + attr(sec.title) + "</title>")
      .replace(/(<meta name="description" content=")[^"]*/, "$1" + attr(sec.desc))
      .replace(/(<meta property="og:title" content=")[^"]*/, "$1" + attr(sec.title))
      .replace(/(<meta property="og:description" content=")[^"]*/, "$1" + attr(sec.desc))
      .replace(/(<meta property="og:image:alt" content=")[^"]*/, "$1" + attr(sec.title))
      .replace(/(<meta property="og:url" content=")[^"]*/, "$1" + url)
      .replace(/(<link rel="canonical" href=")[^"]*/, "$1" + url)
      /* хлебные крошки: Главная → Информация → раздел */
      .replace(
        /("item": "https:\/\/heart-of-the-zone\.ru\/info"\})\]/,
        '$1, {"@type": "ListItem", "position": 3, "name": "' + sec.name + '", "item": "' + url + '"}]'
      )
      .replace(/(<h1 id="infoTitle">)[^<]*/, "$1" + attr(sec.h1))
      /* открытый раздел: кнопка и панель */
      .replace(
        /<button type="button" class="top100-tab(?: active)?" data-section="(\w+)" role="tab" aria-selected="(?:true|false)"/g,
        (m, k) =>
          '<button type="button" class="top100-tab' +
          (k === key ? " active" : "") +
          '" data-section="' +
          k +
          '" role="tab" aria-selected="' +
          (k === key) +
          '"'
      )
      .replace(/<div data-section-panel="(\w+)"([^>]*?)(?: hidden)?>/g, (m, k, rest) =>
        k === key
          ? '<div data-section-panel="' + k + '"' + rest + ">"
          : '<div data-section-panel="' + k + '"' + rest + " hidden>"
      );
    html = onlySection(html, key);
    if (!html.includes('data-section="' + key + '" role="tab" aria-selected="true"') || !html.includes(sec.h1))
      throw new Error(sec.file + ": не нашлась кнопка или заголовок раздела " + key);
    fs.writeFileSync(path.join(OUT, sec.file), html);
    pages++;
  }
}

{
  const BUILD_OG = {
    title: "Смотри мой билд - Калькулятор урона «Сердце Зоны»",
    desc: "Урон оружия с учётом уровня, снаряжения и талантов. Открой билд, сравни со своим и попробуй переплюнуть.",
    image: SITE + "/assets/preview-build.jpg?v=" + fileHash("assets/preview-build.jpg"),
    alt: "Я тут самый мощный сталкер! Билд в калькуляторе урона «Сердце Зоны»"
  };
  const html = fs
    .readFileSync(path.join(OUT, "calculator.html"), "utf8")
    .replace(/(<meta (?:property="og|name="twitter):title" content=")[^"]*/g, "$1" + esc(BUILD_OG.title))
    .replace(/(<meta (?:property="og|name="twitter):description" content=")[^"]*/g, "$1" + esc(BUILD_OG.desc))
    .replace(/(<meta (?:property="og|name="twitter):image:alt" content=")[^"]*/g, "$1" + esc(BUILD_OG.alt))
    .replace(
      /(<meta (?:property="og:image(?::secure_url)?|name="twitter:image|name="vk:image)" content="|<link rel="image_src" href=")[^"]*/g,
      "$1" + BUILD_OG.image
    )
    .replace(/(<meta property="og:image:height" content=")[^"]*/, "$1630")
    .replace(/(<meta property="og:url" content=")[^"]*/, "$1" + SITE + "/build")
    /* своя пара title/description, чтобы /build не дублировал калькулятор в выдаче и превью */
    .replace(/<title>[^<]*<\/title>/, "<title>" + esc(BUILD_OG.title) + "</title>")
    .replace(/(<meta name="description" content=")[^"]*/, "$1" + esc(BUILD_OG.desc))
    .replace(/(<meta name="viewport"[^>]*>\n)/, '$1<meta name="robots" content="noindex, follow">\n');
  if (!html.includes(BUILD_OG.title) || !html.includes("noindex"))
    throw new Error("build.html: не удалось подставить превью");
  fs.writeFileSync(path.join(OUT, "build.html"), html);
  pages++;
}

if (guides.length) {
  const tpl = fs
    .readFileSync(path.join(OUT, "guides.html"), "utf8")
    .replace(/<meta name="robots"[^>]*>\n?/, "")
    .replace(/(\s(?:href|src)=")(?![a-z][a-z0-9+.-]*:|\/|#)/gi, "$1/")
    .replace(/<script src="\/(?:guide-md|guides-config|guide-submit)\.js[^"]*"(?: defer)?><\/script>/g, "");
  fs.mkdirSync(path.join(OUT, "guide"), { recursive: true });
  for (const g of guides) {
    const url = SITE + "/guide/" + g.slug;
    const title = g.title + " - гайд «Сердце Зоны»";
    const desc = g.description || "Гайд по игре «Сердце Зоны»" + (g.author ? " от " + g.author : "");
    const img = g.ogImage
      ? SITE + version(g.ogImage, "guide/" + g.slug)
      : g.cover
        ? /^https?:/.test(g.cover)
          ? g.cover
          : SITE + g.cover
        : null;
    const ld = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.title,
      description: desc,
      url,
      inLanguage: "ru",
      author: g.author ? { "@type": "Person", name: g.author } : undefined,
      datePublished: g.date || undefined,
      image: img || undefined,
      publisher: { "@type": "Organization", name: "Сердце Зоны", url: SITE + "/" }
    };
    let html = tpl
      .replace(/<title>[^<]*<\/title>/, "<title>" + esc(title) + "</title>")
      .replace(/(<meta name="description" content=")[^"]*/, "$1" + esc(desc))
      .replace(/(<link rel="canonical" href=")[^"]*/, "$1" + url)
      .replace(/(<meta property="og:type" content=")[^"]*/, "$1article")
      .replace(/(<meta property="og:title" content=")[^"]*/, "$1" + esc(g.title))
      .replace(/(<meta property="og:description" content=")[^"]*/, "$1" + esc(desc))
      .replace(/(<meta property="og:url" content=")[^"]*/, "$1" + url)
      .replace(/(<meta property="og:image:alt" content=")[^"]*/, "$1" + esc(g.title))
      .replace(
        "</head>",
        '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n</head>"
      );
    /* своя обложка: og.jpg 1200×630 - с размерами, у картинки из текста размеры неизвестны */
    if (img) {
      html = html
        .replace(/(<meta property="og:image" content=")[^"]*/, "$1" + esc(img))
        .replace(/<meta property="og:image:(?:width|height)"[^>]*>\n?/g, "");
      if (g.ogImage)
        html = html.replace(
          /(<meta property="og:image" content="[^"]*">\n?)/,
          '$1<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
        );
    }
    /* оглавление: на ПК - липкая колонка справа от статьи, на телефоне - сворачиваемый блок под лидом */
    const tocList =
      g.toc && g.toc.length > 1
        ? '<ol class="guide-toc-list">' +
          g.toc.map(t => '<li><a href="#' + t.id + '" data-toc="' + t.id + '">' + t.text + "</a></li>").join("") +
          "</ol>"
        : "";
    const tocMob = tocList
      ? '<details class="guide-toc guide-toc-mob"><summary>Содержание</summary>' + tocList + "</details>\n"
      : "";
    const tocSide = tocList
      ? '<aside class="guide-toc guide-toc-side" aria-label="Содержание"><b class="guide-toc-title">Содержание</b>' +
        tocList +
        "</aside>\n"
      : "";
    const main =
      '<main class="content info-content guide-page" id="main">\n' +
      '<div class="guide-progress" aria-hidden="true"><i></i></div>\n' +
      '<a class="guide-back" href="/guides"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 4l-8 8 8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Все гайды</a>\n' +
      '<div class="guide-layout">\n' +
      '<article class="result-panel guide-article">\n<h1>' +
      esc(g.title) +
      "</h1>\n" +
      '<p class="guide-meta">' +
      (g.author ? "Автор: " + authorMarkup(g) : "") +
      (g.author && g.date ? '<span aria-hidden="true"> · </span>' : "") +
      (g.date ? '<time datetime="' + esc(g.date) + '">' + ruDate(g.date) + "</time>" : "") +
      "</p>\n" +
      tocMob +
      '<div class="guide-body">\n' +
      g.html.replace(/\/guide-img\/[^"\s,?]+/g, u => version(u, "guide/" + g.slug)) +
      "\n</div>\n</article>\n" +
      tocSide +
      "</div>\n" +
      '<p class="guide-write">Знаете, как пройти что-то лучше? <a href="/guides#send">Отправьте свой гайд</a></p>\n</main>';
    html = html.replace(/<main\b[\s\S]*?<\/main>/, () => main);
    fs.writeFileSync(path.join(OUT, "guide", g.slug + ".html"), html);
    pages++;
  }
  console.log("Гайды: " + guides.length + " стр. в dist/guide");
}

function gitDate(files) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cI", "--", ...files], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
    if (out) return out;
  } catch (e) {}
  return new Date(Math.max(...files.map(f => fs.statSync(path.join(ROOT, f)).mtimeMs))).toISOString();
}
function top100Date() {
  const m = fs
    .readFileSync(path.join(ROOT, "top100-data.js"), "utf8")
    .match(/TOP100_UPDATED="(\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d:\d\d)"/);
  return m ? m[3] + "-" + m[2] + "-" + m[1] + "T" + m[4] + "+03:00" : null;
}
function pageDeps(page) {
  const html = withBackground(fs.readFileSync(path.join(ROOT, page), "utf8"), page);
  /* собранный модуль (home-3d.js, calculator.js) в корне не лежит - вместо него берутся его исходники */
  const deps = [...html.matchAll(/(?:href|src)="\/?([^":?#]+\.(?:css|js))"/g)]
    .flatMap(m => MODULES[m[1]] || [m[1]])
    .filter(f => fs.existsSync(path.join(ROOT, f)));
  /* меню и подвал из partials тоже влияют на дату страницы */
  const parts = [...html.matchAll(/<!--\s*@include\s+([\w-]+)/g)]
    .map(m => "partials/" + m[1] + ".html")
    .filter(f => fs.existsSync(path.join(ROOT, f)));
  return [page, ...new Set([...deps, ...parts])];
}
const smSrc = path.join(ROOT, "sitemap.xml");
if (fs.existsSync(smSrc)) {
  const sm = fs
    .readFileSync(smSrc, "utf8")
    .replace(/<url><loc>([^<]+)<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?<\/url>/g, (m, loc) => {
      /* адреса в sitemap без .html (/calculator), файл страницы - calculator.html */
      const slug = new URL(loc).pathname.replace(/^\//, "");
      let page = !slug ? "index.html" : slug.endsWith(".html") ? slug : slug + ".html";
      /* разделы «Информации» собираются из info.html */
      if (Object.values(INFO_SECTIONS).some(sec => sec.file === page)) page = "info.html";
      if (!fs.existsSync(path.join(ROOT, page))) return m;
      /* у списка гайдов дата - ещё и последний коммит папок гайдов */
      const deps =
        page === "guides.html" ? [...pageDeps(page), ...guides.map(g => "guides/" + g.slug)] : pageDeps(page);
      const date =
        ((page === "top100.html" || page === "factions.html" || page === "achievements.html") && top100Date()) ||
        gitDate(deps);
      return "<url><loc>" + loc + "</loc><lastmod>" + date + "</lastmod></url>";
    });
  /* гайды: страница списка и каждый гайд, дата - последний коммит папки гайда */
  /* /guides может уже стоять в sitemap.xml - тогда второй раз не дописываем */
  const extra = !guides.length
    ? ""
    : [
        ...(sm.includes(SITE + "/guides<")
          ? []
          : [
              "<url><loc>" +
                SITE +
                "/guides</loc><lastmod>" +
                gitDate([...pageDeps("guides.html"), ...guides.map(g => "guides/" + g.slug)]) +
                "</lastmod></url>"
            ]),
        ...guides.map(
          g =>
            "<url><loc>" +
            SITE +
            "/guide/" +
            g.slug +
            "</loc><lastmod>" +
            gitDate(["guides/" + g.slug]) +
            "</lastmod></url>"
        )
      ]
        .map(l => "  " + l + "\n")
        .join("");
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), sm.replace("</urlset>", extra + "</urlset>"));
}

{
  const fix = s => s.replace(/\u2014|&mdash;|&#8212;|&#x2014;/gi, "-");
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (/\.(html|js|mjs|json|css|xml|webmanifest|txt|md)$/i.test(e.name)) {
        const src = fs.readFileSync(f, "utf8");
        const out = fix(src);
        if (out !== src) fs.writeFileSync(f, out);
      }
    }
  };
  walk(OUT);
}
/* Content-Security-Policy GitHub Pages не умеет свои заголовки, поэтому политика - <meta http-equiv> в каждой странице. */
const CAPTCHA_ORIGINS = ["https://smartcaptcha.yandexcloud.net", "https://challenges.cloudflare.com"];
function cspFor(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    m => "'sha256-" + crypto.createHash("sha256").update(m[1], "utf8").digest("base64") + "'"
  );
  const form = /guide-submit\.js/.test(html);
  const cap = form ? CAPTCHA_ORIGINS : [];
  return [
    "default-src 'self'",
    ["script-src 'self'", ...hashes, ...cap].join(" "),
    ["style-src 'self' 'unsafe-inline'", ...cap].join(" "),
    "img-src 'self' data: blob:",
    "font-src 'self'",
    ["connect-src 'self'", ...(form ? ["https://functions.yandexcloud.net", ...cap] : [])].join(" "),
    form ? "frame-src " + cap.join(" ") : "frame-src 'none'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join("; ");
}
function addCsp(file) {
  let html = fs.readFileSync(file, "utf8");
  html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, "");
  const meta = '<meta http-equiv="Content-Security-Policy" content="' + cspFor(html) + '">';
  if (!/<meta charset="utf-8">/i.test(html)) throw new Error("CSP: в " + file + " нет <meta charset>");
  fs.writeFileSync(file, html.replace(/(<meta charset="utf-8">)\n?/i, "$1\n" + meta + "\n"));
}
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (e.name.endsWith(".html")) addCsp(f);
  }
})(OUT);

{
  const SHELL_PAGES = [
    "index.html",
    "info.html",
    "info-tasks.html",
    "info-bosses.html",
    "info-map.html",
    "calculator.html",
    "build.html",
    "top100.html",
    "achievements.html",
    "guides.html",
    "factions.html",
    "compare.html",
    "offline.html"
  ];
  const urls = new Set(),
    h = crypto.createHash("sha1");
  for (const name of SHELL_PAGES) {
    const file = path.join(OUT, name);
    if (!fs.existsSync(file)) throw new Error("service worker: нет страницы " + name);
    const html = fs.readFileSync(file, "utf8");
    /* Сами страницы в оболочку не кладём: они network-first и кэшируются при открытии. */
    if (name === "offline.html") {
      h.update(html);
      urls.add("/offline");
    }
    for (const m of html.matchAll(/<(?:link|script|img)\b[^>]*?\s(?:href|src)="([^"]+\?v=[^"]+)"/g)) {
      if (/^([a-z]+:)?\/\//i.test(m[1])) continue;
      const u = m[1].startsWith("/") ? m[1] : "/" + m[1];
      /* данные Топ-100 и достижений меняются каждый день - их место в DATA-кэше (network-first), а не в версии оболочки */
      if (/^\/(?:top100-(?:data\.js|players\.json)|achievements-data\.json|news-links-data\.js)(?:\?|$)/.test(u))
        continue;
      /* медиаконтент новостей, обложки гайдов и земля карты Зоны кэшируются по мере просмотра (cacheFirst), не грузим их заранее на телефоне */
      if (/^\/(?:guide-img\/|assets\/(?:news\/|event-|map\/overview))/.test(u)) continue;
      urls.add(u);
    }
    /* тур грузит загрузчик (lazyTour) - адреса нет в <script src>, но офлайн тур тоже должен открываться */
    for (const m of html.matchAll(/,u="(\/tour\.js\?v=[0-9a-f]+)"/g)) urls.add(m[1]);
  }
  /* картинки и шрифты из стилей оболочки (иконки оружия, woff2), кроме фонов тем, их карт глубины, картин
     «Прогресса» и Топ-100 (кэшируются, когда страницу открыли) и запасных ttf/woff */
  for (const u of [...urls].filter(x => /\.css\?/.test(x))) {
    const css = fs.readFileSync(path.join(OUT, u.split("?")[0].slice(1)), "utf8");
    for (const m of css.matchAll(/url\((["']?)([^"')]+\?v=[^"')]+)\1\)/g))
      if (
        !/^([a-z]+:)?\/\//i.test(m[2]) &&
        !/(^|\/)assets\/(bg-|depth-|road\/|levels\/|top100\/)|\.(ttf|woff)\?/.test(m[2])
      )
        urls.add(m[2].startsWith("/") ? m[2] : "/" + m[2]);
  }

  for (const name of SHELL_PAGES)
    for (const m of fs
      .readFileSync(path.join(OUT, name), "utf8")
      .matchAll(/\s(?:src|poster)="\/?(assets\/[^"?#]+\.(?:webp|png|jpe?g|svg))"/g))
      if (fs.existsSync(path.join(OUT, m[1]))) urls.add("/" + m[1]);
  /* куски калькулятора (окна талантов, жетонов, сравнения): без них окна не откроются офлайн */
  if (fs.existsSync(path.join(OUT, "calc")))
    for (const f of fs
      .readdirSync(path.join(OUT, "calc"))
      .filter(f => f.endsWith(".js"))
      .sort())
      urls.add("/calc/" + f);
  /* 3D-значок награды: адрес стоит в achievements.js, а не на странице */
  urls.add("/badge-3d.js?v=" + fileHash("badge-3d.js"));
  /* окно тем: адрес стоит в ui.js. Без объёмной сцены (она кэшируется при первом открытии) жетоны плоские */
  urls.add("/theme-tags.js?v=" + fileHash("theme-tags.js"));
  themeTagsParts.forEach(u => urls.add(u));
  for (const f of fs
    .readdirSync(path.join(OUT, "assets", "bosses"))
    .filter(f => /\.webp$/.test(f))
    .sort())
    urls.add("/assets/bosses/" + f);
  const list = [...urls];
  h.update(list.join("\n"));
  /* содержимое картинок без ?v тоже входит в версию: заменили картинку - обновится и кэш */
  list
    .filter(u => !u.includes("?") && /\.\w+$/.test(u))
    .forEach(u => h.update(fs.readFileSync(path.join(OUT, u.slice(1)))));
  const src = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  if (!src.includes('"__SW_VERSION__"') || !src.includes('"__SW_PRECACHE__"'))
    throw new Error("service worker: в sw.js нет меток __SW_VERSION__ / __SW_PRECACHE__");
  /* код самого SW тоже входит в версию: поменялась логика - нужен новый кэш оболочки */
  h.update(src);
  const code = src
    .replace('"__SW_VERSION__"', JSON.stringify(h.digest("hex").slice(0, 10)))
    .replace('"__SW_PRECACHE__"', JSON.stringify(list));
  fs.writeFileSync(
    path.join(OUT, "sw.js"),
    esbuild.transformSync(code, {
      loader: "js",
      minify: true,
      target: "es2020",
      legalComments: "none",
      charset: "utf8"
    }).code
  );
  const kb = list.reduce((a, u) => {
    const f = path.join(OUT, u.split("?")[0] === "/" ? "index.html" : u.split("?")[0].slice(1));
    const real = fs.existsSync(f) ? f : f + ".html";
    return a + (fs.existsSync(real) ? fs.statSync(real).size : 0);
  }, 0);
  console.log(
    "Service worker: статическая оболочка " +
      list.length +
      " файлов, " +
      (kb / 1024).toFixed(0) +
      " КБ (страницы и данные - отдельно)"
  );
}

console.log("Готово: " + pages + " стр. в " + path.relative(process.cwd(), OUT));
