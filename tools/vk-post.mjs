#!/usr/bin/env node
/* Текст поста в ВК для «Новостей Зоны»: вводишь ссылку на новость на сайте - получаешь готовый текст поста.
   Запуск из корня репозитория:
     node tools/vk-post.mjs
     node tools/vk-post.mjs https://heart-of-the-zone.ru/n/zn-20261220-xxxxxx
     node tools/vk-post.mjs https://heart-of-the-zone.ru/#news=zn-20261220-xxxxxx
     node tools/vk-post.mjs <ссылка> --copy   (ещё и скопировать текст в буфер обмена)
   Можно запустить двойным кликом по vk-post.bat в корне - он спросит ссылку.
   На выходе: заголовок, текст Маяка, заметка, пункты, промокод (со ссылкой), строка со ссылкой
   на выпуск и хэштеги. Ники игроков при первом упоминании получают в скобках ссылку на карточку
   (/p/<id>) - якорных ссылок в постах ВК нет. Ничего не публикует, только печатает текст. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import readline from "node:readline";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://heart-of-the-zone.ru";
const HASHTAGS = "#РадиоЗоны #СердцеЗоны";

/* id записи - как у ZoneNewsSheet.entryId и build-previews.js: префикс + дата + хэш заголовка */
export function newsId(prefix, date, title) {
  let h = 2166136261;
  const s = String(title || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return prefix + "-" + String(date || "").replace(/-/g, "") + "-" + (h >>> 0).toString(36);
}

/* записи «Новостей Зоны» из news.js - тем же способом, что build-previews.js */
export function loadZoneNews(root = ROOT) {
  const ctx = { document: { getElementById: () => null } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "news.js"), "utf8"), ctx, { filename: "news.js" });
  return (ctx.ZONE_NEWS || []).filter(n => n && n.title);
}

/* id новости из ссылки: /n/<id>, /#news=<id> или просто <id> */
export function parseLink(input) {
  const m = String(input || "")
    .trim()
    .match(/\b(zn|sn)-\d{8}-[0-9a-z]+/i);
  return m ? m[0].toLowerCase() : null;
}

const paras = s =>
  String(s || "")
    .split(/\n+/)
    .map(x => x.trim())
    .filter(Boolean);

/* готовый текст поста: заголовок, text, note, points, промокод, ссылка на выпуск, хэштеги */
export function buildPost(n, id) {
  const list = Array.isArray(n.players) ? n.players : n.player ? [n.player] : [];
  const linked = new Set();
  let promoDone = !(n.promo && n.promoUrl);
  /* при первом упоминании ника - ссылка на карточку в скобках, промокода - ссылка на активацию */
  const decorate = src => {
    let out = String(src || "").trim();
    for (const p of list) {
      if (!p || !p.id || !p.name || linked.has(p.name)) continue;
      const at = out.indexOf(p.name);
      if (at < 0) continue;
      linked.add(p.name);
      out = out.slice(0, at + p.name.length) + " (" + SITE + "/p/" + p.id + ")" + out.slice(at + p.name.length);
    }
    if (!promoDone) {
      const at = out.indexOf(n.promo);
      if (at >= 0) {
        promoDone = true;
        out = out.slice(0, at + n.promo.length) + " (" + n.promoUrl + ")" + out.slice(at + n.promo.length);
      }
    }
    return out;
  };

  const blocks = [decorate(n.title)];
  for (const p of paras(n.text)) blocks.push(decorate(p));
  if (n.note && n.note.text) {
    paras(n.note.text).forEach((p, i) => {
      blocks.push(decorate((i === 0 && n.note.title ? n.note.title + ": " : "") + p));
    });
  }
  if (Array.isArray(n.points) && n.points.length) {
    blocks.push(n.points.map(p => "• " + decorate(p)).join("\n"));
  }
  if (!promoDone) {
    promoDone = true;
    blocks.push("Промокод: " + n.promo + " (" + n.promoUrl + ")");
  }
  blocks.push("Полный выпуск на сайте: " + SITE + "/n/" + id);
  blocks.push(HASHTAGS);
  return blocks.join("\n\n") + "\n";
}

/* текст в буфер обмена (флаг --copy): Windows - PowerShell Set-Clipboard, macOS - pbcopy, Linux - xclip */
function copyToClipboard(text) {
  try {
    if (process.platform === "win32") {
      const r = spawnSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "[Console]::InputEncoding = [Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())"
        ],
        /* в буфере обмена Windows переводы строк - CRLF */
        { input: text.replace(/\r?\n/g, "\r\n"), encoding: "utf8", windowsHide: true }
      );
      return r.status === 0;
    }
    const cmd = process.platform === "darwin" ? "pbcopy" : "xclip";
    const args = process.platform === "darwin" ? [] : ["-selection", "clipboard"];
    return spawnSync(cmd, args, { input: text, encoding: "utf8" }).status === 0;
  } catch (e) {
    return false;
  }
}

const HELP = `Текст поста в ВК для «Новостей Зоны».

  node tools/vk-post.mjs <ссылка на новость>   собрать пост по ссылке
  node tools/vk-post.mjs                       спросит ссылку
  vk-post.bat                                  то же двойным кликом (Windows)

Ссылка - любая из сайта: https://heart-of-the-zone.ru/n/<id> (кнопка «Ссылка» в открытой новости)
или https://heart-of-the-zone.ru/#news=<id>.

Флаги:
  --copy   скопировать готовый текст в буфер обмена (печатается всё равно)
  --help   эта справка

В посте: заголовок, текст Маяка, заметка, пункты, промокод со ссылкой, ссылка на выпуск, хэштеги.
Ники игроков при первом упоминании - со ссылкой на карточку (/p/<id>) в скобках.`;

function fail(msg, code = 1) {
  process.stderr.write(msg + "\n");
  process.exit(code);
}

function readLink(argv) {
  const arg = argv.find(a => !a.startsWith("-"));
  if (arg) return Promise.resolve(arg);
  if (!process.stdin.isTTY) {
    return new Promise(resolve => {
      let buf = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", d => (buf += d));
      process.stdin.on("end", () => resolve(buf.trim().split(/\r?\n/)[0] || ""));
    });
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  return new Promise(resolve =>
    rl.question("Вставь ссылку на новость на сайте: ", a => {
      rl.close();
      resolve(a.trim());
    })
  );
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(HELP + "\n");
    return;
  }
  const input = await readLink(argv);
  if (!input) fail("Ссылка пустая: нужна ссылка на новость вида https://heart-of-the-zone.ru/n/zn-...");
  const id = parseLink(input);
  if (!id)
    fail(
      "Не похоже на ссылку на новость.\n" +
        "Открой новость на сайте, нажми «Ссылка» и вставь её: https://heart-of-the-zone.ru/n/zn-...\n" +
        "(подойдёт и адрес с #news=zn-...)"
    );
  if (id.startsWith("sn-"))
    fail("Это новость сайта (sn-...): скрипт делает пост для «Новостей Зоны» - группы ВК «Радио Зоны».");
  const news = loadZoneNews();
  const found = news.find(n => newsId("zn", n.date, n.title) === id);
  if (!found) {
    const last = news
      .slice(0, 3)
      .map(n => "  " + newsId("zn", n.date, n.title) + " - " + n.title)
      .join("\n");
    fail("Не нашёл новость " + id + " в news.js. Последние выпуски:\n" + last);
  }
  const post = buildPost(found, id);
  process.stdout.write(post);
  if (argv.includes("--copy")) {
    if (copyToClipboard(post)) process.stderr.write("\nТекст скопирован в буфер обмена.\n");
    else process.stderr.write("\nНе удалось скопировать в буфер - скопируй текст из окна вручную.\n");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => fail("Ошибка: " + (e && e.message ? e.message : e)));
}
