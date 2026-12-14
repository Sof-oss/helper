/* Yandex Cloud Functions: приём гайдов из формы «Отправить свой гайд» (guide-submit.js на сайте). */
"use strict";

/* у Яндекса запрос целиком - до 3,5 МБ, картинки приходят в base64 (+33 %), поэтому такие лимиты */
const LIM = {
  title: [5, 100],
  author: [2, 40],
  description: [0, 200],
  text: [200, 30000],
  images: 5,
  imgBytes: 1024 * 1024,
  total: 2.4 * 1024 * 1024
};
const IMG_NAME = /^img-[1-9]\.(webp|jpg|png)$/;

/* Защита проверки «дошёл ли гайд» (GET ?check=…) и отправки (POST). */
const CHECK_CACHE_MS = 5000,
  CHECK_PER_IP = 20,
  CHECK_WINDOW_MS = 10 * 60 * 1000,
  POST_PER_IP = 5,
  POST_WINDOW_MS = 10 * 60 * 1000,
  MAX_OPEN_GUIDES = 20,
  FETCH_TIMEOUT_MS = 12000;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
let refsCache = null; /* { at, refs: Promise<[...]> } */
const checkHits = new Map(); /* ip -> { from, n } */
const postHits = new Map(); /* ip -> { from, n } */
function rateAllowed(hits, ip, max, windowMs) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.from > windowMs) hits.delete(k);
  const h = hits.get(ip);
  if (!h || now - h.from > windowMs) {
    hits.set(ip, { from: now, n: 1 });
    return true;
  }
  return ++h.n <= max;
}
const escMd = s => String(s || "").replace(/[\\`*_{}[\]()#+\-.!|<>@]/g, "\\$&");

module.exports.handler = async function (event) {
  const env = process.env;
  const hdr = {};
  for (const k of Object.keys(event.headers || {})) hdr[k.toLowerCase()] = event.headers[k];
  const method = String(event.httpMethod || "GET").toUpperCase();
  const query = event.queryStringParameters || {};
  const ip = (event.requestContext && event.requestContext.identity && event.requestContext.identity.sourceIp) || "";
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : String(event.body || "");

  const origins = String(env.ALLOWED_ORIGINS || "https://heart-of-the-zone.ru")
    .split(",")
    .map(s => s.trim());
  const origin = hdr.origin || "";
  const cors = {
    "Access-Control-Allow-Origin": origins.includes(origin) ? origin : origins[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
  const reply = (status, body) => ({
    statusCode: status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body)
  });
  const bad = (msg, status = 400) => reply(status, { ok: false, error: msg });

  if (method === "OPTIONS") return { statusCode: 204, headers: cors, body: "" };
  /* GET ?check=<номер черновика>: дошёл ли гайд. */
  const check = query.check;
  if (method === "GET" && check) {
    if (!/^[a-z0-9]{8,20}$/.test(check)) return bad("Неправильный номер");
    if (!rateAllowed(checkHits, ip || "?", CHECK_PER_IP, CHECK_WINDOW_MS))
      return bad("Слишком много проверок, попробуйте через несколько минут", 429);
    try {
      return reply(200, { ok: true, slug: await findGuideBranch(env, check.slice(0, 6), true) });
    } catch (e) {
      return bad("GitHub не ответил", 502);
    }
  }
  if (method !== "POST") return bad("Нужен POST", 405);
  if (!origins.includes(origin)) return bad("Отправка возможна только с сайта", 403);
  if (!rateAllowed(postHits, ip || "?", POST_PER_IP, POST_WINDOW_MS))
    return bad("Слишком много отправок, попробуйте через несколько минут", 429);

  let d;
  try {
    d = JSON.parse(raw);
  } catch (e) {
    return bad("Не получилось прочитать данные формы");
  }
  if (!d || typeof d !== "object" || Array.isArray(d)) return bad("Неправильный формат данных формы");
  if (d.website) return reply(200, { ok: true }); /* скрытое поле заполняют только боты */

  /* защита от ботов: форма сообщает, какая капча стояла на странице (captcha: "yandex" | "turnstile"). */
  const token = String(d.token || "");
  const useYandex = d.captcha === "yandex" ? !!env.SMARTCAPTCHA_SERVER_KEY : !env.TURNSTILE_SECRET;
  let human = false;
  if (!token) human = false;
  else if (useYandex) {
    const q = new URLSearchParams({ secret: env.SMARTCAPTCHA_SERVER_KEY || "", token, ip });
    const sc = await fetch("https://smartcaptcha.yandexcloud.net/validate?" + q, {
      method: "GET",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
      .then(r => r.json())
      .catch(() => ({}));
    human = sc.status === "ok";
  } else {
    const ts = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET || "", response: token, remoteip: ip }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
      .then(r => r.json())
      .catch(() => ({}));
    human = !!ts.success;
  }
  if (!human) return bad("Проверка «я не робот» не прошла, попробуйте ещё раз", 403);

  /* данные */
  const line = s =>
    String(s || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const title = line(d.title),
    author = line(d.author),
    description = line(d.description);
  const text = String(d.text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
  const len = (s, [a, b], what) =>
    s.length < a
      ? what + ": слишком коротко (нужно от " + a + " символов)"
      : s.length > b
        ? what + ": слишком длинно (до " + b + " символов)"
        : "";
  const err =
    len(title, LIM.title, "Заголовок") ||
    len(author, LIM.author, "Ник") ||
    len(description, LIM.description, "Описание") ||
    len(text, LIM.text, "Текст");
  if (err) return bad(err);

  const imgs = Array.isArray(d.images) ? d.images : [];
  if (imgs.length > LIM.images) return bad("Не больше " + LIM.images + " картинок");
  let total = 0;
  const names = new Set();
  for (const im of imgs) {
    if (!im || !IMG_NAME.test(im.name) || names.has(im.name) || typeof im.data !== "string")
      return bad("Неправильная картинка");
    names.add(im.name);
    const clean = im.data.replace(/\s+/g, "");
    if (!clean || clean.length % 4 !== 0 || !BASE64_RE.test(clean)) return bad(im.name + ": повреждённый файл");
    const estSize = Math.floor((clean.length * 3) / 4);
    if (estSize > LIM.imgBytes + 4) return bad(im.name + ": картинка больше 1 МБ");
    const buf = Buffer.from(clean, "base64");
    if (buf.length < 12 || buf.length > LIM.imgBytes) return bad(im.name + ": картинка больше 1 МБ");
    total += buf.length;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isWebp = buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP";
    const kind = isPng ? "png" : isJpg ? "jpg" : isWebp ? "webp" : "";
    if (kind !== im.name.split(".").pop()) return bad(im.name + ": это не картинка PNG, JPG или WebP");
    im.data = clean;
  }
  if (total > LIM.total) return bad("Картинки вместе больше 2,4 МБ");

  /* адрес гайда: транслит заголовка + хвост из номера черновика (форма присылает его в id). */
  const sid = /^[a-z0-9]{8,20}$/.test(d.id || "") ? d.id : Math.random().toString(36).slice(2, 12).padEnd(8, "0");
  const slug = translit(title).slice(0, 60).replace(/-+$/, "") + "-" + sid.slice(0, 6);
  const date = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); /* по Москве */
  const yaml = s => (/^[\s"'#|>&*!%@`{[-]|:\s|\s#/.test(s) ? '"' + s.replace(/"/g, "'") + '"' : s);
  const md =
    "---\ntitle: " +
    yaml(title) +
    "\nauthor: " +
    yaml(author) +
    (description ? "\ndescription: " + yaml(description) : "") +
    "\ndate: " +
    date +
    "\n---\n\n" +
    text +
    "\n";

  try {
    const refs = await getGuideRefs(env, false);
    const hit = refs.find(r => r.ref.endsWith("-" + sid.slice(0, 6)));
    if (hit) return reply(200, { ok: true, slug: hit.ref.replace("refs/heads/guide/", ""), duplicate: true });
    if (refs.length >= MAX_OPEN_GUIDES) return bad("Очередь проверки гайдов сейчас заполнена, попробуйте позже", 503);
    const pr = await openPullRequest(env, slug, title, author, md, imgs);
    refsCache = null; /* новая ветка: следующая проверка спросит GitHub заново */
    return reply(200, { ok: true, slug, pr: pr.number });
  } catch (e) {
    console.log("github error", e && e.message);
    return bad("Не получилось сохранить гайд, попробуйте позже", 502);
  }
};

function github(env) {
  const repo = env.GITHUB_REPO || "Sof-oss/helper";
  return async (method, url, body) => {
    const r = await fetch("https://api.github.com/repos/" + repo + url, {
      method,
      headers: {
        Authorization: "Bearer " + env.GITHUB_TOKEN,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "heart-of-the-zone-guides",
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(method + " " + url + " -> " + r.status + " " + (j.message || ""));
    return j;
  };
}

async function getGuideRefs(env, cached) {
  const now = Date.now();
  if (!cached || !refsCache || now - refsCache.at > CHECK_CACHE_MS) {
    const refs = github(env)("GET", "/git/matching-refs/heads/guide/");
    refsCache = { at: now, refs };
    refs.catch(() => {
      if (refsCache && refsCache.refs === refs) refsCache = null;
    }); /* ошибку не кэшируем */
  }
  const refs = await refsCache.refs;
  return Array.isArray(refs) ? refs : [];
}

/* проверяет, есть ли уже ветка гайда; cached - брать список веток из кэша */
async function findGuideBranch(env, tail, cached) {
  const refs = await getGuideRefs(env, cached);
  const hit = refs.find(r => r.ref.endsWith("-" + tail));
  return hit ? hit.ref.replace("refs/heads/guide/", "") : null;
}

async function openPullRequest(env, slug, title, author, md, imgs) {
  const base = env.GITHUB_BRANCH || "main";
  const gh = github(env);
  const dir = "guides/" + slug + "/";
  const ref = await gh("GET", "/git/ref/heads/" + base);
  const head = await gh("GET", "/git/commits/" + ref.object.sha);
  const tree = [{ path: dir + "index.md", mode: "100644", type: "blob", content: md }];
  for (const im of imgs) {
    const blob = await gh("POST", "/git/blobs", { content: im.data, encoding: "base64" });
    tree.push({ path: dir + im.name, mode: "100644", type: "blob", sha: blob.sha });
  }
  const t = await gh("POST", "/git/trees", { base_tree: head.tree.sha, tree });
  const commit = await gh("POST", "/git/commits", {
    message: "Гайд: " + title + " - " + author,
    tree: t.sha,
    parents: [ref.object.sha]
  });
  const branch = "guide/" + slug;
  await gh("POST", "/git/refs", { ref: "refs/heads/" + branch, sha: commit.sha });
  const pr = await gh("POST", "/pulls", {
    title: "Гайд: " + title + " - " + author,
    head: branch,
    base,
    body: [
      "Новый гайд из формы на сайте.",
      "",
      "**Автор:** " + escMd(author) + "  ",
      "**Заголовок:** " + escMd(title) + "  ",
      "**Адрес после публикации:** https://heart-of-the-zone.ru/guide/" + slug,
      "",
      "### Как проверить и опубликовать",
      "1. **Files changed** → файл `" + dir + "index.md` → «⋯» → **View file** - текст гайда с картинками.",
      "2. Поправить текст или подпись: в том же меню **Edit file** (карандаш). Подпись автора - строка `author:` в шапке файла, заголовок - `title:`. Сохранить - **Commit changes** (в эту же ветку).",
      "3. Опубликовать: **Merge pull request**. Через пару минут после сборки гайд появится на сайте.",
      "4. Отклонить: **Close pull request**, ветку можно удалить.",
      "",
      "Картинки: " + (imgs.length ? imgs.map(i => "`" + i.name + "`").join(", ") : "нет") + "."
    ].join("\n")
  });
  /* метка - для удобства, без неё тоже работает */
  try {
    await gh("POST", "/issues/" + pr.number + "/labels", { labels: ["гайд"] });
  } catch (e) {}
  return pr;
}

function translit(s) {
  const map = {
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    е: "e",
    ё: "e",
    ж: "zh",
    з: "z",
    и: "i",
    й: "y",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ф: "f",
    х: "h",
    ц: "ts",
    ч: "ch",
    ш: "sh",
    щ: "sch",
    ъ: "",
    ы: "y",
    ь: "",
    э: "e",
    ю: "yu",
    я: "ya"
  };
  const out = String(s)
    .toLowerCase()
    .split("")
    .map(c => (map[c] !== undefined ? map[c] : c))
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return out || "guide";
}
