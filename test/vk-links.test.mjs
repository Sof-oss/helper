/* Ссылки на группу «Радио Зоны» и на игру: один адрес во всех местах, кнопки на виду. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const GROUP = /VK_GROUP = "([^"]+)"/.exec(read("news.js"))[1];
const tag = (html, cls) => new RegExp('<a class="' + cls + '"[^>]*>').exec(html)?.[0] || "";

test("ссылка на группу ВК одна и та же в новостях, на первом экране и в подвале", () => {
  for (const [file, cls] of [
    ["index.html", "hero-vk"],
    ["partials/footer.html", "foot-vk"]
  ]) {
    const a = tag(read(file), cls);
    assert.ok(a.includes('href="' + GROUP + '"'), file);
    assert.match(a, /target="_blank" rel="noopener"/, file);
  }
});

test("«Играть» стоит первой в кнопках героя и ведёт по реферальной ссылке", () => {
  const actions = read("index.html").split('class="home-hero-actions"')[1];
  assert.ok(tag(actions, "hero-play").includes('href="https://vk.com/app54612839#ref_user_id=672"'));
  assert.ok(actions.indexOf("hero-play") < actions.indexOf("hero-vk"));
  assert.ok(actions.indexOf("hero-vk") < actions.indexOf("tour-start"));
});
