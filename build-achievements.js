/* Сборка рейтинга по очкам достижений и глобальной статистики редкости наград.
   Используется из build.js: собирает achievements-data.json и пререндер для achievements.html. */
"use strict";
const fs = require("fs");
const path = require("path");
const ZA = require("./achievements.js");
const { attachAwards } = require("./build-awards-log.js");

const esc = s =>
  String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const fmt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function factionColor(name, factionsMap) {
  if (!name) return "";
  if (factionsMap) {
    if (factionsMap[name]) return factionsMap[name];
    const low = name.trim().toLowerCase();
    for (const k of Object.keys(factionsMap)) if (k.trim().toLowerCase() === low) return factionsMap[k];
  }
  return "";
}

const TITLES = Object.fromEntries(ZA.DEFINITIONS.map(d => [d.id, d.name]));
const POINTS = Object.fromEntries(ZA.DEFINITIONS.map(d => [d.id, d.points]));
const PODIUM = 3;
const PODIUM_AWARDS = 4;
const plural = new Intl.PluralRules("ru");
const pointWord = n => ({ one: "очко", few: "очка" })[plural.select(n)] || "очков";

/* реже всего встречаются у игроков выгрузки; при равенстве - дороже по очкам */
function rarestAwards(ids, counts) {
  return [...ids]
    .sort((a, b) => counts[a] - counts[b] || POINTS[b] - POINTS[a] || a.localeCompare(b, "en"))
    .slice(0, PODIUM_AWARDS);
}

/* чистая функция расчёта: принимает top100-players.json и карту лидеров -> данные рейтинга и статистики */
function computeAchievementsBoard(playersData, leadersMap, topLimit, awards) {
  const limit = Number(topLimit) > 0 ? Number(topLimit) : 100;
  const players = (playersData && playersData.players) || {};
  const metrics = (playersData && playersData.metrics) || [];
  const bosses = (playersData && playersData.bosses) || [];
  const dates = (playersData && playersData.dates) || [];
  const factionsMap = (playersData && playersData.factions) || {};
  const repIdx = metrics.indexOf("reputation");
  const ids = Object.keys(players);

  const counts = {};
  for (const d of ZA.DEFINITIONS) counts[d.id] = 0;

  const rankDistribution = {};
  for (const m of ZA.MILESTONES) rankDistribution[m.title] = 0;

  const rows = [];

  for (const id of ids) {
    const p = players[id];
    if (!p) continue;
    const leaderInfo = leadersMap ? leadersMap[String(id)] || null : null;
    const ev = ZA.evaluate(p, { metrics, bosses, dates, leaderInfo });

    const awards = ev.items.filter(it => it.status === "unlocked").map(it => it.id);
    for (const key of awards) counts[key]++;
    if (rankDistribution[ev.summary.rankTitle] !== undefined) rankDistribution[ev.summary.rankTitle]++;

    const rep = repIdx >= 0 && Array.isArray(p.v) ? Number(p.v[repIdx]) || 0 : 0;
    const g = p.g && p.g !== "-" ? String(p.g).trim() : "";
    rows.push({
      id: String(id),
      n: String(p.n || ""),
      g,
      col: factionColor(g, factionsMap),
      lv: Number(p.l) || 0,
      pts: ev.summary.earnedPoints,
      u: ev.summary.unlocked,
      ip: ev.summary.inProgress,
      rk: ev.summary.rankTitle,
      off: p.off ? 1 : 0,
      _rep: rep,
      awards
    });
  }

  rows.sort(
    (a, b) =>
      b.pts - a.pts || b.u - a.u || b._rep - a._rep || b.lv - a.lv || String(a.id).localeCompare(String(b.id), "en")
  );

  const top = rows.slice(0, limit).map((row, idx) => ({
    r: idx + 1,
    id: row.id,
    n: row.n,
    g: row.g,
    col: row.col,
    lv: row.lv,
    pts: row.pts,
    u: row.u,
    ip: row.ip,
    rk: row.rk,
    off: row.off,
    /* тройке лидеров - самые редкие из их наград: они видны прямо на пьедестале */
    ...(idx < PODIUM && { b: rarestAwards(row.awards, counts) })
  }));

  const ranks = {};
  /* Показываем до пяти лучших владельцев даже за пределами топ-100. Имена
     сохраняем один раз, полный перечень наград каждого игрока не выгружаем. */
  const owners = Object.fromEntries(ZA.DEFINITIONS.map(d => [d.id, []]));
  const ownerNames = {};
  rows.forEach((row, i) => {
    ranks[row.id] = i + 1;
    for (const key of row.awards) {
      if (owners[key].length >= 5) continue;
      owners[key].push(row.id);
      ownerNames[row.id] = row.n;
    }
  });

  const factions = {};
  for (const row of top) {
    if (!row.g) continue;
    factions[row.g] = (factions[row.g] || 0) + 1;
  }

  const totalPlayers = rows.length;

  /* кто получил награду раньше всех: только если день известен */
  const firsts = {};
  for (const [key, f] of Object.entries((awards && awards.first) || {})) {
    const known = f.ids.filter(id => ranks[id]).sort((a, b) => ranks[a] - ranks[b]);
    if (known.length) firsts[key] = { day: f.day, n: f.ids.length, name: String(players[known[0]].n || "") };
  }

  return {
    updated: (playersData && playersData.updated) || "",
    totalPlayers,
    totalAchievements: ZA.DEFINITIONS.length,
    maxPoints: ZA.TOTAL_POINTS,
    stats: counts,
    rankDistribution,
    /* Для «Это я» нужны те же сведения о командирах, что и для общего зачёта. */
    leaders: leadersMap || {},
    owners,
    ownerNames,
    firsts,
    factions,
    ranks,
    top
  };
}

/* Рейтинг по очкам: тройка лидеров на пьедестале, дальше строки с заголовками столбцов. Первые TOP_VISIBLE видны
   сразу, остальные открывает кнопка. Эмблемы группировок ставит achievements-page.js (рисунки лежат в ui.js). */
const TOP_VISIBLE = 20;
const TOP_CAPTION =
  '<li class="achp-cap" aria-hidden="true"><span>Место</span><span>Сталкер</span><span>Звание</span><span>Награды</span><span>Очки</span></li>';

function topRow(row) {
  const best = (row.b || []).map(id => TITLES[id]).join(", ");
  return (
    "<li" +
    (row.r <= PODIUM ? ' class="achp-pod"' : "") +
    (row.r > TOP_VISIBLE ? " hidden" : "") +
    '><button type="button" class="achp-row" data-pc-open="' +
    esc(row.id) +
    '" data-pc-open-tab="achievements" style="--fc:' +
    esc(row.col || "#8196a9") +
    '"><b class="achp-place' +
    (row.r <= PODIUM ? " top100-medal top100-medal-" + row.r : "") +
    '">' +
    row.r +
    '</b><span class="achp-emb" aria-hidden="true"></span><span class="achp-who"><b>' +
    esc(row.n) +
    "</b><small>" +
    esc(row.g || "Одиночка") +
    '</small></span><span class="achp-rank">' +
    ZA.rankBadgeHtml(row.rk) +
    '</span><span class="achp-cnt">' +
    row.u +
    " <small>" +
    ZA.awardWord(row.u) +
    '</small></span><span class="achp-pts">' +
    fmt(row.pts) +
    " <small>" +
    pointWord(row.pts) +
    "</small></span>" +
    (best
      ? '<span class="achp-best"><small>Самые редкие награды</small><span role="img" aria-label="' +
        esc(best) +
        '">' +
        row.b
          .map(
            id =>
              '<img src="' +
              ZA.BADGE_IMAGES[id].replace("/achievements/", "/achievements/s/") +
              '" alt="" title="' +
              esc(TITLES[id]) +
              '" width="52" height="52" loading="lazy" decoding="async">'
          )
          .join("") +
        "</span></span>"
      : "") +
    "</button></li>"
  );
}

function renderTopRows(board) {
  const rows = board.top.map(topRow);
  rows.splice(PODIUM, 0, TOP_CAPTION);
  return rows.join("");
}

function buildAchievements(rootDir, opts) {
  const playersPath = path.join(rootDir, "top100-players.json");
  const awards = (opts && opts.awards) || null;
  const playersData = attachAwards(JSON.parse(fs.readFileSync(playersPath, "utf8")), awards);
  let leadersMap = opts && opts.leaders ? opts.leaders : null;
  if (!leadersMap) {
    try {
      const fx = require("./build-factions.js")(rootDir);
      leadersMap = fx && fx.cards && fx.cards.leaders ? fx.cards.leaders : {};
    } catch (e) {
      leadersMap = {};
    }
  }
  const board = computeAchievementsBoard(playersData, leadersMap, 100, awards);
  const dates = Array.isArray(playersData.dates) ? playersData.dates : [];
  const history = dates.length ? String(dates[dates.length - 1]) : "";
  return {
    data: board,
    history,
    rowsHtml: renderTopRows(board)
  };
}

module.exports = buildAchievements;
module.exports.computeAchievementsBoard = computeAchievementsBoard;
module.exports.renderTopRows = renderTopRows;
