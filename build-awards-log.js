/* Журнал достижений top100/achievements-log.json: когда игрок получил каждую награду.
   build-top100.js дописывает его после каждой выгрузки, build.js читает и при отставании досчитывает в памяти,
   поэтому сайт показывает верные даты, даже если журнал не успели закоммитить.
   Формулы здесь не дублируются: условия проверяет achievements.js, а этот файл проигрывает снимки
   top100/players по порядку и считает то, чего нет в профиле (player.ax: лучшая неделя, дни в топе и т. п.).

   { since, last, ids, bestiary, p: { "<id игрока>": { r: "день появления в Зоне", a: { "": "...", "2026-12-21": "col-150" } } } }
   ключ "" в a - награда уже была в самом первом снимке, точной даты нет.
   bestiary - боссы, по которым выданы награды «за каждого босса». Появился новый босс - эти награды снимаются
   со всех и выдаются заново тем, кто выполнил условие с полным списком; награды за число наград пересчитываются. */
"use strict";
const fs = require("fs");
const path = require("path");
const ZA = require("./achievements.js");

const DAY = 864e5;
const HOUR = 36e5;
const MSK = 3 * HOUR;
const LOG_FILE = path.join("top100", "achievements-log.json");

/* время снимка в имени файла - московское */
const snapMs = id => {
  const m = /^(\d{4})-(\d\d)-(\d\d)_(\d\d)-(\d\d)-(\d\d)$/.exec(id);
  return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - MSK;
};
/* Выгрузка идёт около 03:00 и закрывает прошедшие сутки: снимок до 04:00 МСК относится к вчерашнему дню. */
const playDay = ms => Math.floor((ms - HOUR) / DAY);
const iso = day => new Date(day * DAY).toISOString().slice(0, 10);
const dayNo = text => Math.floor(Date.parse(text + "T00:00:00Z") / DAY);
/* 0 - воскресенье */
const weekday = day => (day + 4) % 7;

/* Строка «В Зоне» округляется: по истории выгрузок «1 месяц» игра пишет с 16-го дня, «2 месяца» - с 46-го. */
const MONTH = 30.44;
const TIME_MONTHS = {
  "time-30": 1,
  "time-60": 2,
  "time-90": 3,
  "time-180": 6,
  "time-210": 7,
  "time-365": 12,
  "time-540": 18
};
const calendarDay = ms => Math.floor((ms + MSK) / DAY);
function registeredDay(ms, zone) {
  const months = /(\d+)\s*мес/.exec(zone || "");
  const years = /(\d+)\s*(?:год|лет)/.exec(zone || "");
  const total = (months ? +months[1] : 0) + (years ? +years[1] * 12 : 0);
  return calendarDay(ms) - (total ? Math.round(total * MONTH) : ZA.parseZoneDays(zone));
}
/* обратно: что игра показывала на момент прошлого снимка (в снимках этой строки нет) */
function zoneText(registered, ms) {
  const days = Math.max(0, calendarDay(ms) - registered);
  const months = Math.round(days / MONTH);
  if (!months) return days + " дн.";
  return (months >= 12 ? Math.floor(months / 12) + " лет " : "") + (months % 12 ? (months % 12) + " мес." : "");
}

/* снимки игроков по порядку, с местами в рейтингах и в группировках */
function readSnapshots(rootDir, metrics, bosses) {
  const dir = path.join(rootDir, "top100", "players");
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter(f => /^\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d\.json$/.test(f))
    : [];
  const iRep = metrics.indexOf("reputation");
  return files.sort().map(file => {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    const at = key => raw.cols.indexOf(key) + 3;
    const iLevel = at("level");
    const iMetrics = metrics.map(at);
    const iBosses = bosses.map(b => at("b:" + b));
    const p = {};
    for (const id of Object.keys(raw.p)) {
      const r = raw.p[id];
      p[id] = {
        n: r[0],
        g: r[1] && r[1] !== "-" ? String(r[1]).trim() : "",
        l: +r[iLevel] || 0,
        v: iMetrics.map(i => (i < 3 ? 0 : +r[i] || 0)),
        b: iBosses.map(i => (i < 3 ? null : +r[i] || 0)),
        r: metrics.map(() => null),
        place: 0
      };
    }
    const ids = Object.keys(p);
    metrics.forEach((_, k) => {
      ids
        .filter(id => p[id].v[k] > 0)
        .sort((a, b) => p[b].v[k] - p[a].v[k])
        .forEach((id, i) => {
          p[id].r[k] = i + 1;
        });
    });
    const squads = {};
    for (const id of ids) if (p[id].g) (squads[p[id].g] = squads[p[id].g] || []).push(id);
    for (const squad of Object.values(squads)) {
      if (squad.length < 10) continue;
      squad
        .sort((a, b) => p[b].v[iRep] - p[a].v[iRep])
        .slice(0, 3)
        .forEach((id, i) => {
          p[id].place = i + 1;
        });
    }
    const id = file.replace(".json", "");
    return { id, ms: snapMs(id), day: playDay(snapMs(id)), p };
  });
}

/* командиры: [дата, ..., id командира] по истории группировок; по этой дате и после, до следующей записи */
function readCommanders(rootDir) {
  const out = [];
  try {
    const clans = JSON.parse(fs.readFileSync(path.join(rootDir, "top100", "clans-history.json"), "utf8")).clans || {};
    for (const [name, rows] of Object.entries(clans))
      rows.forEach((row, i) => {
        if (row[3] != null)
          out.push({ from: row[0], to: rows[i + 1] ? rows[i + 1][0] : null, id: String(row[3]), name });
      });
  } catch (e) {
    /* без истории командиров остальные награды считаются как обычно */
  }
  return out;
}
function commanderInfo(commanders, id, ms) {
  const day = new Date(ms + MSK).toISOString().slice(0, 10);
  const info = [0];
  for (const c of commanders) {
    if (c.id !== id || c.from > day) continue;
    if (!c.to || c.to > day) info[0] = 1;
    if (!info.includes(c.name)) info.push(c.name);
  }
  return info.length > 1 ? info : null;
}

/* Проходит историю одного игрока. onSnap(i, профиль на этот день, ax) зовётся для каждого снимка с номером >= from.
   Возвращает ax на последний снимок. */
function replay(id, snaps, metrics, bosses, registered, from, onSnap) {
  const iRep = metrics.indexOf("reputation");
  const iBoss = metrics.indexOf("bosses");
  const iStash = metrics.indexOf("stashes");
  const iExp = metrics.indexOf("expeditions");
  const iDef = metrics.indexOf("defense");
  const x = {};
  const best = (key, value) => {
    if (value > (x[key] || 0)) x[key] = value;
  };
  const s = [];
  const gh = [];
  const nh = [];
  const grown = new Set();
  const since = { hold100: null, hold10: null, hold1: null };
  let lastGrown = null;
  let prevRow = "";
  let prev = null;
  let lastSeenDay = null;

  for (let i = 0; i < snaps.length; i++) {
    const c = snaps[i].p[id];
    if (!c) {
      for (const key of Object.keys(since)) since[key] = null;
      continue;
    }
    const { ms, day } = snaps[i];
    /* Опоздавшая или одна пропущенная выгрузка удержание не рвёт: это наш сбой, а место видно до и после него.
       Считаем по календарю: 27 ноября и 2 декабря снимок опоздал, и по игровым суткам там мнимая дыра. */
    const seenDay = calendarDay(ms);
    if (lastSeenDay !== null && seenDay - lastSeenDay > 2) for (const key of Object.keys(since)) since[key] = null;
    lastSeenDay = seenDay;

    /* та же сжатая история, что в top100-players.json */
    const row = [c.l, ...c.v];
    if (row.join() !== prevRow) s.push([i, ...row]);
    prevRow = row.join();
    if (!prev || prev.g !== c.g) gh.push([i, c.g]);
    if (prev && prev.n !== c.n) nh.push([i, prev.n, c.n]);
    prev = c;

    /* прирост за игровые сутки: от последнего вчерашнего снимка */
    let j = i - 1;
    while (j >= 0 && snaps[j].day === day) j--;
    const q = j >= 0 && snaps[j].day === day - 1 ? snaps[j].p[id] : null;
    if (q) {
      const gain = c.v.map((v, k) => v - q.v[k]);
      if (gain.some(g => g > 0)) {
        if (lastGrown !== null && day - lastGrown > 1) best("comeback", day - lastGrown - 1);
        grown.add(day);
        lastGrown = day;
        const date = iso(day).slice(5);
        if ((date === "12-31" || date === "01-01") && (gain[iExp] > 0 || gain[iDef] > 0)) x.newYear = 1;
        if (date === "10-31" && gain[iBoss] > 0) x.halloween = 1;
        if (date.slice(3) === "13" && weekday(day) === 5) best("friday13", gain[iBoss]);
        if (weekday(day) === 0) {
          let weeks = 0;
          for (let w = day; grown.has(w) && grown.has(w - 1); w -= 7) weeks++;
          best("weekends", weeks);
        }
      }
      /* окно длиннее суток раздувает рекорд дня, как и в dailyBursts */
      if (ms - snaps[j].ms >= 23 * HOUR && ms - snaps[j].ms <= 25 * HOUR)
        best(
          "dayTypes",
          bosses.filter(
            (name, k) => ZA.BESTIARY.includes(name) && c.b[k] !== null && q.b[k] !== null && c.b[k] > q.b[k]
          ).length
        );
    }

    /* лучшая неделя: от самого старого снимка не дальше 7 суток */
    let w = i;
    while (w > 0 && ms - snaps[w - 1].ms <= 7 * DAY + HOUR) w--;
    const o = w < i ? snaps[w].p[id] : null;
    if (o) {
      best("weekBosses", c.v[iBoss] - o.v[iBoss]);
      best("weekRep", c.v[iRep] - o.v[iRep]);
      best("weekStashes", c.v[iStash] - o.v[iStash]);
      if (o.r[iRep] && c.r[iRep] && c.r[iRep] <= 500) best("climb", o.r[iRep] - c.r[iRep]);
    }

    /* сколько дней подряд в топе любого рейтинга */
    const place = Math.min(...c.r.map(r => r || Infinity));
    for (const [key, limit] of [
      ["hold100", 100],
      ["hold10", 10],
      ["hold1", 1]
    ]) {
      since[key] = place <= limit ? (since[key] ?? ms) : null;
      x[key + "Now"] = since[key] === null ? 0 : Math.floor((ms - since[key]) / DAY);
      best(key, x[key + "Now"]);
    }
    if (c.l >= 10 && calendarDay(ms) - registered <= 30) x.fast10 = 1;
    x.facPlace = c.place;

    if (i >= from)
      onSnap(i, { n: c.n, g: c.g, l: c.l, v: c.v, b: c.b, r: c.r, s: s.slice(), gh: gh.slice(), nh: nh.slice() }, x);
  }
  for (const key of Object.keys(x)) if (!x[key]) delete x[key];
  return x;
}

/* кто получил награду раньше всех: дата известна и это не праздник, не стаж и не награда за награды */
function firstHolders(log) {
  const first = {};
  for (const id of Object.keys(log.p))
    for (const day of Object.keys(log.p[id].a))
      for (const key of log.p[id].a[day].split(" ")) {
        if (/^(?:date|time|meta)-/.test(key)) continue;
        const f = first[key];
        if (!f || day < f.day) first[key] = { day, ids: [id] };
        else if (day === f.day) f.ids.push(id);
      }
  for (const key of Object.keys(first)) if (!first[key].day) delete first[key];
  return first;
}

function readLog(rootDir) {
  const file = path.join(rootDir, LOG_FILE);
  if (!fs.existsSync(file)) return { since: "", last: "", ids: [], p: {} };
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/* одна строка на игрока: в git видно, кто что получил */
function writeLog(rootDir, log) {
  const { p, ...head } = log;
  const rows = Object.keys(p).map(id => JSON.stringify(id) + ":" + JSON.stringify(p[id]));
  const file = path.join(rootDir, LOG_FILE);
  const tmp = file + ".tmp";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(tmp, JSON.stringify(head).slice(0, -1) + ',"p":{\n' + rows.join(",\n") + "\n}}\n");
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

/* Дописывает в журнал снимки, которых в нём ещё нет, и новые награды каталога - за всю историю.
   Возвращает { log, extras: {id: ax}, first, changed }. */
function updateLog(rootDir) {
  const data = JSON.parse(fs.readFileSync(path.join(rootDir, "top100-players.json"), "utf8"));
  const { metrics = [], bosses = [], players = {} } = data;
  const log = readLog(rootDir);
  const snaps = readSnapshots(rootDir, metrics, bosses);
  const extras = {};
  if (!snaps.length) return { log, extras, first: {}, changed: false };

  const catalog = ZA.DEFINITIONS.map(d => d.id);
  const known = new Set(log.ids);
  const bestiary = [...ZA.BESTIARY].sort();
  /* Сменился список боссов: снимаем награды за полный список, а с ними и награды за число наград - их стало меньше. */
  const revoked = new Set(
    (log.bestiary || []).join() === bestiary.join()
      ? []
      : ZA.DEFINITIONS.filter(d => d.bestiary || d.series === "meta").map(d => d.id)
  );
  const fresh = new Set(catalog.filter(id => !known.has(id) || revoked.has(id)));
  /* Новая награда может задним числом довести коллекцию до 50/100/150. */
  if (fresh.size) for (const def of ZA.DEFINITIONS) if (def.series === "meta") fresh.add(def.id);
  const permanent = new Set(ZA.DEFINITIONS.filter(d => !d.current).map(d => d.id));
  const done = log.last ? snaps.findIndex(s => s.id > log.last) : 0;
  const next = done < 0 ? snaps.length : done;
  const from = fresh.size ? 0 : next;
  const last = snaps.length - 1;
  const changed = from < snaps.length;
  const commanders = changed ? readCommanders(rootDir) : [];
  const dates = snaps.map(s => s.ms);

  const everyone = new Set(Object.keys(players));
  if (changed) for (const s of snaps.slice(from)) for (const id of Object.keys(s.p)) everyone.add(id);
  if (revoked.size) for (const id of Object.keys(log.p)) everyone.add(id);

  for (const id of everyone) {
    let entry = log.p[id];
    if (!entry) {
      /* новичок: день появления считаем от первого снимка, где он есть */
      const seen = snaps.find(s => s.p[id]);
      const zone = players[id] ? players[id].z : "";
      entry = { r: iso(zone ? registeredDay(snaps[last].ms, zone) : seen ? seen.day : snaps[last].day), a: {} };
      if (changed) log.p[id] = entry;
    }
    const registered = dayNo(entry.r);
    /* что было получено к каждому дню: нужно, когда новую награду считаем задним числом */
    const got = new Map();
    for (const day of Object.keys(entry.a))
      for (const key of entry.a[day].split(" ")) if (!revoked.has(key)) got.set(key, day);

    const x = replay(id, snaps, metrics, bosses, registered, from, (i, past, ax) => {
      const today = snaps[i].day;
      const player = i === last && players[id] ? { ...players[id] } : { ...past, z: zoneText(registered, snaps[i].ms) };
      const aw = {};
      for (const [key, at] of got) if (at <= iso(today)) aw[at] = aw[at] ? aw[at] + " " + key : key;
      const leaderInfo = commanderInfo(commanders, id, snaps[i].ms);
      const { items } = ZA.evaluate(
        { ...player, aw, ax },
        { metrics, bosses, dates: dates.slice(0, i + 1), leaderInfo }
      );
      for (const it of items) {
        if (it.status !== "unlocked" || got.has(it.id) || !permanent.has(it.id)) continue;
        /* старый снимок пересматриваем только ради новых наград каталога */
        if (i < next && !fresh.has(it.id)) continue;
        got.set(it.id, stampDay(it.id, i, registered, today));
      }
    });
    if (players[id]) extras[id] = x;
    if (changed) entry.a = groupByDay(got);
  }

  const first = firstHolders(log);
  /* «Первопроходец Зоны» - по всему журналу сразу: награда, которую в этот день получил только он */
  for (const f of Object.values(first)) {
    if (f.ids.length !== 1) continue;
    const id = f.ids[0];
    if (extras[id]) extras[id].firsts = (extras[id].firsts || 0) + 1;
    const has = Object.entries(log.p[id].a).find(([, keys]) => keys.split(" ").includes("meta-first"));
    if (!changed || (has && has[0] <= f.day)) continue;
    const got = new Map();
    for (const day of Object.keys(log.p[id].a)) for (const key of log.p[id].a[day].split(" ")) got.set(key, day);
    got.set("meta-first", f.day);
    log.p[id].a = groupByDay(got);
  }
  if (changed) {
    /* «Первопроходец» назначается после общего прохода и тоже может стать 50-й наградой.
       Восстанавливаем дату зависимой ступени по времени получения постоянных наград. */
    const counted = new Set(ZA.DEFINITIONS.filter(d => d.series !== "meta" && !d.current).map(d => d.id));
    const meta = ZA.DEFINITIONS.filter(d => d.series === "meta");
    for (const entry of Object.values(log.p)) {
      const got = new Map();
      for (const day of Object.keys(entry.a)) for (const key of entry.a[day].split(" ")) got.set(key, day);
      const timeline = [...got]
        .filter(([key]) => counted.has(key))
        .map(([, day]) => day)
        .sort();
      for (const def of meta)
        if (!got.has(def.id) && timeline.length >= def.target) got.set(def.id, timeline[def.target - 1]);
      entry.a = groupByDay(got);
    }
    log.since = log.since || iso(calendarDay(snaps[0].ms));
    log.last = snaps[last].id;
    log.ids = catalog;
    log.bestiary = bestiary;
  }
  return { log, extras, first, changed };
}

/* Дата награды - день, когда выгрузка впервые её увидела. В самом первом снимке точный день известен только
   у стажа: его считаем от появления в Зоне. */
function stampDay(id, i, registered, today) {
  if (i > 0) return iso(today);
  if (!id.startsWith("time-")) return "";
  const days = TIME_MONTHS[id] ? Math.ceil((TIME_MONTHS[id] - 0.5) * MONTH) : Number(id.slice(5));
  return iso(Math.min(registered + days, today));
}

function groupByDay(got) {
  const out = {};
  for (const [key, day] of [...got].sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)))
    out[day] = out[day] ? out[day] + " " + key : key;
  return out;
}

/* Для сборки сайта: добавляет игрокам aw (даты наград) и ax (данные истории). */
function attachAwards(playersData, awards) {
  if (!awards) return playersData;
  for (const id of Object.keys(playersData.players || {})) {
    const p = playersData.players[id];
    if (awards.log.p[id]) p.aw = awards.log.p[id].a;
    if (awards.extras[id]) p.ax = awards.extras[id];
  }
  return playersData;
}

module.exports = { updateLog, writeLog, attachAwards, firstHolders, registeredDay, LOG_FILE };

/* node build-awards-log.js - дописать журнал вручную */
if (require.main === module) {
  const res = updateLog(__dirname);
  if (res.changed) writeLog(__dirname, res.log);
  console.log(
    "Журнал достижений:",
    res.changed ? "дописан до " + res.log.last : "уже свежий",
    "| игроков:",
    Object.keys(res.log.p).length
  );
}
