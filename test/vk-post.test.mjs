/* Тесты скрипта поста в ВК (tools/vk-post.mjs): npm test. */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPost, loadZoneNews, newsId, parseLink } from "../tools/vk-post.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = args =>
  spawnSync(process.execPath, ["tools/vk-post.mjs", ...args], { cwd: ROOT, encoding: "utf8", timeout: 30000 });

test("vk-post: id новости из ссылки - /n/<id>, #news=<id> или просто id", () => {
  assert.equal(parseLink("https://heart-of-the-zone.ru/n/zn-20261220-4qj7be"), "zn-20261220-4qj7be");
  assert.equal(parseLink("https://heart-of-the-zone.ru/#news=zn-20261220-4qj7be"), "zn-20261220-4qj7be");
  assert.equal(parseLink("  /n/zn-20261220-4QJ7BE  "), "zn-20261220-4qj7be");
  assert.equal(parseLink("zn-20261220-4qj7be"), "zn-20261220-4qj7be");
  assert.equal(parseLink("https://heart-of-the-zone.ru/#zoneNews"), null);
  assert.equal(parseLink("привет"), null);
});

test("vk-post: id записи - префикс, дата без дефисов и хэш заголовка", () => {
  const id = newsId("zn", "2026-12-20", "Заголовок");
  assert.match(id, /^zn-20261220-[0-9a-z]+$/);
  assert.notEqual(newsId("zn", "2026-12-20", "Другой заголовок"), id);
  assert.notEqual(newsId("sn", "2026-12-20", "Заголовок"), id);
});

test("vk-post: текст поста - заголовок, text, заметка, пункты, промокод, ссылка и хэштеги", () => {
  const post = buildPost(
    {
      date: "2026-12-20",
      title: "🦅Трифоныч взял вершину",
      text: "В эфире «Радио Зоны»! 🦅Трифоныч первым добрался до вершины. Промокод: ABC123",
      note: { title: "Маяк комментирует", text: "Первая часть.\n\nИ 🦅 Ымгыр тоже рядом, а 🦅Трифоныч уже был" },
      points: ["Пункт первый", "Второй пункт про 🦅 Ымгыр"],
      players: [
        { id: 986, name: "🦅Трифоныч" },
        { id: 133, name: "🦅 Ымгыр" }
      ],
      promo: "ABC123",
      promoUrl: "https://vk.ru/app54612839#promo=ABC123"
    },
    "zn-20261220-test"
  );
  const lines = post.split("\n");
  assert.equal(lines[0], "🦅Трифоныч взял вершину", "ник в заголовке - без ссылки");
  assert.match(post, /В эфире «Радио Зоны»! 🦅Трифоныч первым добрался до вершины\./);
  assert.match(post, /Промокод: ABC123 \(https:\/\/vk\.ru\/app54612839#promo=ABC123\)/);
  assert.match(post, /Маяк комментирует: Первая часть\.\n\nИ 🦅 Ымгыр тоже рядом, а 🦅Трифоныч уже был/);
  assert.match(post, /• Пункт первый\n• Второй пункт про 🦅 Ымгыр\n/, "пункты - маркированным списком");
  assert.doesNotMatch(post, /\/p\/\d+/, "ссылок на карточки игроков в тексте нет");
  assert.equal((post.match(/#promo=ABC123/g) || []).length, 1, "промокод - одной ссылкой");
  assert.ok(
    post.endsWith(
      "Полный выпуск на сайте: https://heart-of-the-zone.ru/n/zn-20261220-test\n\n#РадиоЗоны #СердцеЗоны #STALKER #Сталкер #ЗонаОтчуждения #ИгрыВК\n"
    )
  );
});

test("vk-post: CLI по ссылке на свежую новость из news.js", () => {
  const news = loadZoneNews();
  assert.ok(news.length > 0);
  const id = newsId("zn", news[0].date, news[0].title);
  const r = run(["https://heart-of-the-zone.ru/n/" + id]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.split("\n")[0], news[0].title);
  assert.ok(r.stdout.includes("Полный выпуск на сайте: https://heart-of-the-zone.ru/n/" + id));
  assert.ok(r.stdout.endsWith("#РадиоЗоны #СердцеЗоны #STALKER #Сталкер #ЗонаОтчуждения #ИгрыВК\n"));
  assert.doesNotMatch(r.stdout, /\/p\/\d+/);
  assert.match(r.stderr, /буфер обмена/, "скрипт сам копирует текст в буфер обмена");
});

test("vk-post: понятные ошибки - не ссылка, новость сайта, неизвестный id", () => {
  const bad = run(["привет"]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Не похоже на ссылку на новость/);
  const site = run(["https://heart-of-the-zone.ru/n/sn-20261216-abc123"]);
  assert.equal(site.status, 1);
  assert.match(site.stderr, /новость сайта/);
  const missing = run(["https://heart-of-the-zone.ru/n/zn-20260101-zzzzzz"]);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Не нашёл новость zn-20260101-zzzzzz/);
  assert.equal(missing.stdout, "");
});
