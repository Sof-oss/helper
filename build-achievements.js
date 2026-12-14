/* Сборка рейтинга по очкам достижений и глобальной статистики редкости наград.
   Используется из build.js: собирает achievements-data.json и пререндер для achievements.html. */
"use strict";
const fs = require("fs");
const path = require("path");
const ZA = require("./achievements.js");

const esc = s =>
  String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const fmt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

const RANK_TIER_CLASS = {
  "Легенда Зоны": "rk-legend",
  "Хранитель Зоны": "rk-keeper",
  "Мастер достижений": "rk-master",
  "Опытный следопыт": "rk-scout",
  "Искатель Зоны": "rk-seeker",
  "Начинающий сталкер": "rk-novice"
};

function factionColor(name, factionsMap) {
  if (!name) return "";
  if (factionsMap) {
    if (factionsMap[name]) return factionsMap[name];
    const low = name.trim().toLowerCase();
    for (const k of Object.keys(factionsMap)) if (k.trim().toLowerCase() === low) return factionsMap[k];
  }
  return "";
}

/* чистая функция расчёта: принимает top100-players.json и карту лидеров -> данные рейтинга и статистики */
function computeAchievementsBoard(playersData, leadersMap, topLimit) {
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
  let maxPoints = 0;

  for (const id of ids) {
    const p = players[id];
    if (!p) continue;
    const leaderInfo = leadersMap ? leadersMap[String(id)] || null : null;
    const ev = ZA.evaluate(p, { metrics, bosses, dates, leaderInfo });
    if (!maxPoints) maxPoints = ev.summary.totalPoints;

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
    off: row.off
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

  /* Самое редкое из уже полученных достижений. */
  const totalPlayers = rows.length;
  const defsWithCount = ZA.DEFINITIONS.map(d => ({
    id: d.id,
    name: d.name,
    rarity: d.rarity,
    points: d.points,
    count: counts[d.id] || 0
  }));
  const rarestPool = defsWithCount.filter(d => d.count > 0);
  rarestPool.sort((a, b) => a.count - b.count || b.points - a.points || a.name.localeCompare(b.name, "ru"));
  const rarestItem = rarestPool[0] || null;
  const rarest = rarestItem
    ? {
        id: rarestItem.id,
        name: rarestItem.name,
        count: rarestItem.count,
        pctText: ZA.formatOwnership(rarestItem.count, totalPlayers).pctText
      }
    : null;

  return {
    updated: (playersData && playersData.updated) || "",
    totalPlayers,
    totalAchievements: ZA.DEFINITIONS.length,
    maxPoints: maxPoints || ZA.DEFINITIONS.reduce((s, d) => s + d.points, 0),
    stats: counts,
    rankDistribution,
    owners,
    ownerNames,
    rarest,
    factions,
    ranks,
    top
  };
}

function renderHeroStats(board) {
  const lastTop = board.top[board.top.length - 1];
  const threshCard = lastTop
    ? '<div class="achp-stat">' +
      '<span class="achp-stat-lbl">Порог Топ-' +
      board.top.length +
      "</span>" +
      '<b class="achp-stat-val">' +
      fmt(lastTop.pts) +
      " <small>очк.</small></b>" +
      '<span class="achp-stat-sub">' +
      lastTop.r +
      "-е место · " +
      lastTop.u +
      "/" +
      board.totalAchievements +
      " наград</span>" +
      "</div>"
    : "";

  const rarestCard = board.rarest
    ? '<div class="achp-stat is-rarest">' +
      '<span class="achp-stat-lbl">Редчайший трофей</span>' +
      '<button type="button" class="achp-stat-link" data-achp-jump="' +
      esc(board.rarest.id) +
      '">' +
      esc(board.rarest.name) +
      "</button>" +
      '<span class="achp-stat-sub">' +
      esc(board.rarest.pctText) +
      " сталкеров (" +
      fmt(board.rarest.count) +
      ")</span>" +
      "</div>"
    : "";

  const rarCounts = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (const d of ZA.DEFINITIONS) {
    if (rarCounts[d.rarity] !== undefined) rarCounts[d.rarity]++;
  }
  const tot = Math.max(1, ZA.DEFINITIONS.length);
  const rarityCard =
    '<div class="achp-stat is-spectrum">' +
    '<span class="achp-stat-lbl">Спектр каталога · ' +
    board.totalAchievements +
    " наград</span>" +
    '<div class="achp-rar-bar" aria-hidden="true">' +
    '<i class="r-common" style="width:' +
    ((rarCounts.common / tot) * 100).toFixed(1) +
    '%"></i>' +
    '<i class="r-rare" style="width:' +
    ((rarCounts.rare / tot) * 100).toFixed(1) +
    '%"></i>' +
    '<i class="r-epic" style="width:' +
    ((rarCounts.epic / tot) * 100).toFixed(1) +
    '%"></i>' +
    '<i class="r-legendary" style="width:' +
    ((rarCounts.legendary / tot) * 100).toFixed(1) +
    '%"></i>' +
    "</div>" +
    '<div class="achp-rar-nums">' +
    '<span class="r-common"><i></i>' +
    rarCounts.common +
    "</span>" +
    '<span class="r-rare"><i></i>' +
    rarCounts.rare +
    "</span>" +
    '<span class="r-epic"><i></i>' +
    rarCounts.epic +
    "</span>" +
    '<span class="r-legendary"><i></i>' +
    rarCounts.legendary +
    "</span>" +
    "</div>" +
    "</div>";

  const places = board.top
    .slice(0, 3)
    .map((r, i) => {
      const pct = board.totalAchievements ? Math.round((r.u / board.totalAchievements) * 100) : 0;
      const fcStyle = r.col ? ' style="--fc:' + esc(r.col) + '"' : "";
      const crown =
        i === 0
          ? '<path d="M15 9l4 4 6-6 6 6 4-4-2 7H17z" fill="currentColor" opacity=".95"/>'
          : '<path d="M16 12h18" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".5"/>';
      return (
        '<button type="button" class="achp-podium is-p' +
        (i + 1) +
        '" data-pc-open="' +
        esc(r.id) +
        '" data-pc-open-tab="achievements"' +
        fcStyle +
        ">" +
        '<span class="achp-podium-crest" aria-hidden="true">' +
        '<svg viewBox="0 0 50 58">' +
        '<path d="M5 7L25 2 45 7V35L25 55 5 35Z" fill="currentColor" opacity=".14"/>' +
        '<path d="M6 8L25 3 44 8V35L25 54 6 35Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>' +
        crown +
        '<text x="25" y="38" text-anchor="middle" font-size="20" fill="currentColor">' +
        (i + 1) +
        "</text>" +
        "</svg></span>" +
        '<span class="achp-podium-info">' +
        "<small>" +
        esc(r.g || "Одиночка") +
        "</small>" +
        "<b>" +
        esc(r.n) +
        "</b>" +
        "<em>" +
        fmt(r.pts) +
        " очк.</em>" +
        '<span class="achp-podium-prog"><i style="width:' +
        pct +
        '%"></i></span>' +
        '<span class="achp-podium-sub">' +
        r.u +
        "/" +
        board.totalAchievements +
        " (" +
        pct +
        "%)</span>" +
        "</span></button>"
      );
    })
    .join("");

  return (
    '<div class="achp-places" aria-label="Тройка лидеров">' +
    places +
    "</div>" +
    '<div class="achp-stat-row">' +
    threshCard +
    rarestCard +
    rarityCard +
    "</div>"
  );
}

function renderTopRows(board) {
  const sleepSvg =
    '<span class="t100-off" title="Не заходил в игру больше 5 дней" aria-hidden="true">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg></span>';
  return board.top
    .map(row => {
      const medal =
        row.r <= 3
          ? '<span class="achp-medal m' + row.r + '" aria-label="' + row.r + ' место">' + row.r + "</span>"
          : '<span class="achp-pos">' + row.r + "</span>";
      const pct = board.totalAchievements ? Math.round((row.u / board.totalAchievements) * 100) : 0;
      const dotStyle = row.col ? ' style="--fc:' + esc(row.col) + '"' : "";
      const facCell = row.g
        ? '<span class="achp-fac"' + dotStyle + "><i></i>" + esc(row.g) + "</span>"
        : '<span class="achp-fac none">Одиночка</span>';
      const rkCls = RANK_TIER_CLASS[row.rk] || "rk-novice";
      return (
        '<tr class="' +
        (row.r <= 3 ? "is-top" + row.r : "") +
        (row.off ? " is-off" : "") +
        '" data-achp-id="' +
        esc(row.id) +
        '">' +
        '<td class="c-rank">' +
        medal +
        "</td>" +
        '<td class="c-name"><div class="achp-name-stack"><div class="achp-name-line"><button type="button" class="achp-player" data-pc-open="' +
        esc(row.id) +
        '" data-pc-open-tab="achievements">' +
        esc(row.n) +
        "</button>" +
        (row.off ? sleepSvg : "") +
        '</div><span class="achp-mob-sub">' +
        esc(row.g || "Одиночка") +
        " · ур. " +
        row.lv +
        "</span></div></td>" +
        '<td class="c-fac">' +
        facCell +
        "</td>" +
        '<td class="c-lvl"><span class="achp-lvl-pill">' +
        row.lv +
        "</span></td>" +
        '<td class="c-cnt"><div class="achp-cnt-top"><span class="achp-cnt-val">' +
        row.u +
        "/" +
        board.totalAchievements +
        '</span><span class="achp-cnt-pct">' +
        pct +
        '%</span></div><span class="achp-cnt-bar" aria-hidden="true"><i style="width:' +
        pct +
        '%"></i></span></td>' +
        '<td class="c-rk"><span class="achp-rk-pill ' +
        rkCls +
        '">' +
        esc(row.rk) +
        "</span></td>" +
        '<td class="c-pts"><b>' +
        fmt(row.pts) +
        "</b></td>" +
        "</tr>"
      );
    })
    .join("");
}

function buildAchievements(rootDir, opts) {
  const playersPath = path.join(rootDir, "top100-players.json");
  const playersData = JSON.parse(fs.readFileSync(playersPath, "utf8"));
  let leadersMap = opts && opts.leaders ? opts.leaders : null;
  if (!leadersMap) {
    try {
      const fx = require("./build-factions.js")(rootDir);
      leadersMap = fx && fx.cards && fx.cards.leaders ? fx.cards.leaders : {};
    } catch (e) {
      leadersMap = {};
    }
  }
  const board = computeAchievementsBoard(playersData, leadersMap, 100);
  const dates = Array.isArray(playersData.dates) ? playersData.dates : [];
  const history = dates.length ? String(dates[dates.length - 1]) : "";
  return {
    data: board,
    history,
    statsHtml: renderHeroStats(board),
    rowsHtml: renderTopRows(board)
  };
}

module.exports = buildAchievements;
module.exports.computeAchievementsBoard = computeAchievementsBoard;
module.exports.renderHeroStats = renderHeroStats;
module.exports.renderTopRows = renderTopRows;
