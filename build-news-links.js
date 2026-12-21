/* Данные для news-links.js: игроки (id + ник) и группировки (slug + название) для автоматических ссылок в новостях.
   Собирается build.js в dist/news-links-data.js (window.NEWS_LINKS) при каждой сборке - новые игроки и группировки
   сразу становятся кликабельными, руками ничего вписывать не нужно. */
"use strict";
const fs = require("fs");
const path = require("path");

module.exports = function buildNewsLinks(root, fx) {
  const playersRaw = JSON.parse(fs.readFileSync(path.join(root, "top100-players.json"), "utf8"));
  const players = [];
  const WORD_RE = /[\p{L}\p{N}]+(?:[._'’-][\p{L}\p{N}]+)*/gu;
  for (const [id, p] of Object.entries(playersRaw.players || {})) {
    const n = String((p && p.n) || "")
      .replace(/\s+/g, " ")
      .trim();
    /* ники без букв и цифр (только эмодзи/символы) в тексте не встречаются как слово - в индекс им не нужно */
    WORD_RE.lastIndex = 0;
    if (n && WORD_RE.test(n)) players.push([String(id), n]);
  }
  const factions = ((fx && fx.cards && fx.cards.factions) || []).map(f => [f.s, f.n]);
  return { players, factions };
};
