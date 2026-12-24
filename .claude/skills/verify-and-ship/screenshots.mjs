/* Скриншоты собранного сайта + ошибки консоли, CSP и запросов. Параметры: --help.
   Проверяет готовую сборку, ничего не пересобирает; service worker в браузере заблокирован. */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const require = createRequire(path.join(ROOT, "package.json"));
const DEFAULT_PAGES =
  "/,/calculator,/top100,/achievements,/compare,/factions,/info,/info-tasks,/info-bosses,/info-map,/guides";
const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};
const HELP = `Готовая сборка: node .claude/skills/verify-and-ship/screenshots.mjs [параметры]
  --pages /,/calculator  Адреса от корня через запятую, можно с query/hash
  --only desktop|mobile Только один размер (по умолчанию оба)
  --viewport            Только первый экран, иначе вся страница
  --out папка           PNG вне репозитория (по умолчанию временная hotz-shots)
  --dist папка          Готовая сборка (по умолчанию dist/ в корне репозитория)
  --url http://...      Уже работающий сайт вместо локальной сборки
  --theme ключ          localStorage.zoneTheme
  --ls ключ=значение    Любой localStorage, можно несколько раз
  --tour                Не ставить zoneTourSeen (сам тур не запускает)
  --serve --port 3000   Только сервер готовой сборки, настоящий service worker
  --help                Эта справка
Коды выхода: 0 - проверка без ошибок; 1 - ошибки страниц; 2 - ошибка запуска.
По умолчанию: ${DEFAULT_PAGES}`;

export function parseArgs(argv) {
  const values = new Set(["pages", "out", "dist", "url", "only", "theme", "ls", "port"]);
  const flags = new Set(["viewport", "tour", "serve", "help"]);
  const opt = { storage: {} };
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].replace(/^--/, "");
    if (!argv[i].startsWith("--") || (!values.has(name) && !flags.has(name)))
      throw new Error("Неизвестный параметр: " + argv[i]);
    if (flags.has(name)) {
      opt[name] = true;
      continue;
    }
    const value = argv[++i];
    if (!value || value.startsWith("--")) throw new Error("Нужно значение --" + name);
    if (name === "ls") {
      const equal = value.indexOf("=");
      if (equal < 1) throw new Error("--ls: нужен ключ=значение");
      Object.defineProperty(opt.storage, value.slice(0, equal), {
        value: value.slice(equal + 1),
        enumerable: true,
        configurable: true
      });
    } else opt[name] = value;
  }
  if (opt.help) return opt;
  if (opt.only && !Object.hasOwn(VIEWS, opt.only)) throw new Error("--only: desktop или mobile");
  if (opt.url) {
    const url = new URL(opt.url);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash)
      throw new Error("--url: нужен http(s)-адрес без логина, query и hash");
  }
  if (opt.serve && opt.url) throw new Error("--serve нельзя сочетать с --url");
  opt.port = Number(opt.port ?? 3000);
  if (!Number.isInteger(opt.port) || opt.port < 0 || opt.port > 65535)
    throw new Error("--port: целое число от 0 до 65535");
  opt.pages = (opt.pages ?? DEFAULT_PAGES).split(",").map(s => s.trim());
  if (opt.pages.some(p => !p || !p.startsWith("/") || p.startsWith("//")))
    throw new Error("--pages: непустые адреса от корня, например /,/calculator");
  opt.dist = path.resolve(opt.dist ?? path.join(ROOT, "dist"));
  opt.out = path.resolve(opt.out ?? path.join(os.tmpdir(), "hotz-shots"));
  opt.storage = {
    zonePdaSeen: "1",
    zoneThemeHintSeen: "1",
    ...(!opt.tour ? { zoneTourSeen: "1" } : {}),
    ...(opt.theme ? { zoneTheme: opt.theme } : {}),
    ...opt.storage
  };
  return opt;
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".webm": "video/webm"
};
/* /calculator -> calculator.html, /guide/x -> guide/x.html; не выпускаем запрос за границы сборки. */
export function resolveFile(dist, pathname) {
  let p;
  try {
    p = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const file = path.normalize(path.join(dist, p));
  if (file !== dist && !file.startsWith(dist + path.sep)) return null;
  const tries = p.endsWith("/")
    ? [path.join(file, "index.html")]
    : [file, file + ".html", path.join(file, "index.html")];
  return tries.find(f => fs.existsSync(f) && fs.statSync(f).isFile()) || null;
}

export function startServer(dist, port) {
  const server = http.createServer((req, res) => {
    let file;
    try {
      file = resolveFile(dist, new URL(req.url, "http://localhost").pathname);
    } catch {
      res.writeHead(400);
      return res.end("Некорректный адрес");
    }
    const status = file ? 200 : 404;
    if (!file) file = path.join(dist, "404.html");
    if (!fs.existsSync(file)) {
      res.writeHead(404, { "content-type": TYPES[".txt"] });
      return res.end("404 - нет такого файла");
    }
    res.writeHead(status, {
      "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store"
    });
    const stream = fs.createReadStream(file);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  });
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(port, "127.0.0.1", () => ok(server));
  });
}

function findBrowser(pw) {
  const fromRepo = require("./build-chrome.js").findChrome();
  if (fromRepo) return fromRepo;
  try {
    const exe = pw.chromium.executablePath();
    if (exe && fs.existsSync(exe)) return exe;
  } catch {}
  return null;
}

async function shoot(opt) {
  const pw = require("playwright-core");
  const exe = findBrowser(pw);
  if (!exe) throw new Error("Не найден Chrome/Chromium: укажите CHROME_PATH или npx playwright-core install chromium");
  let server, browser;
  let problems = 0;
  try {
    let base = opt.url;
    if (!base) {
      server = await startServer(opt.dist, 0);
      base = "http://127.0.0.1:" + server.address().port;
    }
    base = base.replace(/\/$/, "");
    fs.mkdirSync(opt.out, { recursive: true });
    if (opt.out === ROOT || opt.out.startsWith(ROOT + path.sep))
      console.warn("Внимание: скриншоты внутри репозитория - не включайте их в изменения");
    browser = await pw.chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
    for (const [view, conf] of Object.entries(VIEWS)) {
      if (opt.only && opt.only !== view) continue;
      const context = await browser.newContext({ ...conf, serviceWorkers: "block", locale: "ru-RU" });
      try {
        await context.addInitScript(storage => {
          try {
            for (const k of Object.keys(storage)) localStorage.setItem(k, storage[k]);
          } catch {}
          window.__csp = [];
          document.addEventListener("securitypolicyviolation", e =>
            window.__csp.push(e.violatedDirective + " " + (e.blockedURI || "inline") + " (" + e.sourceFile + ")")
          );
        }, opt.storage);
        for (const p of opt.pages) {
          const page = await context.newPage();
          const errors = [];
          page.on("console", m => {
            if (m.type() === "error") errors.push("console: " + m.text());
          });
          page.on("pageerror", e => errors.push("исключение: " + e.message));
          page.on("requestfailed", r => {
            const why = r.failure()?.errorText || "";
            if (!/ERR_ABORTED/.test(why)) errors.push("запрос не прошёл: " + r.url() + " " + why);
          });
          page.on("response", r => {
            if (r.status() >= 400) errors.push("HTTP " + r.status() + ": " + r.url());
          });
          const route = new URL(p, base);
          const stem = route.pathname.replace(/^\/|\/$/g, "").replace(/[^\w-]+/g, "_") || "home";
          const suffix = route.search || route.hash ? "-" + createHash("sha1").update(p).digest("hex").slice(0, 8) : "";
          const target = path.join(opt.out, stem + suffix + "-" + view + ".png");
          try {
            await page.goto(base + p, { waitUntil: "load", timeout: 30000 });
            await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
            await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(ok => setTimeout(ok, 5000))]));
            await page.waitForTimeout(700);
            await page.screenshot({ path: target, fullPage: !opt.viewport, timeout: 30000 });
            for (const v of (await page.evaluate(() => window.__csp)) || []) errors.push("CSP: " + v);
          } catch (e) {
            errors.push("не удалось снять: " + e.message.split("\n")[0]);
          } finally {
            await page.close();
          }
          problems += errors.length;
          console.log((errors.length ? "!! " : "ok ") + target);
          for (const e of [...new Set(errors)]) console.log("     " + e);
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    try {
      if (browser) await browser.close();
    } finally {
      if (server) await new Promise(ok => server.close(ok));
    }
  }
  console.log(problems ? "Есть ошибки: " + problems : "Ошибок консоли, CSP и запросов нет");
  process.exitCode = problems ? 1 : 0;
}

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  if (opt.help) return console.log(HELP);
  if (!opt.url && !fs.existsSync(path.join(opt.dist, "index.html")))
    throw new Error("Нет " + path.join(opt.dist, "index.html") + " - сначала node build.js");
  if (opt.serve) {
    const server = await startServer(opt.dist, opt.port);
    console.log(
      opt.dist + " на http://127.0.0.1:" + server.address().port + "/ (настоящий service worker; без него - dev.js)"
    );
  } else await shoot(opt);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => {
    console.error(e.message);
    process.exitCode = 2;
  });
}
