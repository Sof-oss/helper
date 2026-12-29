#!/usr/bin/env node
"use strict";
/* Выгрузка игроков из API в CSV */
const fs = require("fs");
const path = require("path");
const readline = require("readline");

const API = "https://korzhik-studio.ru/api";
const PAGE = 100; // больше 100 за раз сервер не отдаёт
const PARALLEL = 3; // одновременных запросов профилей
const PAUSE_MS = 120; // пауза после каждого запроса
const TIMEOUT_MS = 30000; // сервер молчит дольше - запрос повторяем, а не ждём пять минут
const OFFLINE_DAYS = 5; // «Нет сигнала»: не заходил дольше стольких дней
const BOSSES = ["Альфа-пёс", "Болотная тварь", "Боров", "Излом", "Крыса", "Табун", "Упырь"];

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter(a => a.startsWith("--"))
    .map(a => {
      const [k, v] = a.slice(2).split("=");
      return [k, v ?? true];
    })
);
const tokenArg = process.argv.slice(2).find(a => !a.startsWith("--"));
/* Профиль запрашиваем не у всех: кто не заходил в игру после прошлого снимка, у того показатели прежние.
   Токен игры живёт сутки, и без нового входа играть можно не дольше, поэтому запас - двое суток.
   На всякий случай каждый такой игрок раз в RECHECK_DAYS дней всё равно перепроверяется. --full - запросить всех. */
const LOGIN_GAP_MS = 48 * 36e5;
const RECHECK_DAYS = 14;
const PLAYERS_DIR = path.join(__dirname, "top100", "players");
const REGISTERED = path.join(__dirname, "top100", "registered.json"); // ID -> дата регистрации, в снимках её нет
const OUT = args.out || path.join(__dirname, "top100", "heart-of-the-zone-top100-all.csv");
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function askToken() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const t = await new Promise(ok => rl.question("Вставьте токен (authorization: Bearer ...) и нажмите Enter:\n> ", ok));
  rl.close();
  return t;
}
const cleanToken = t =>
  String(t || "")
    .trim()
    .replace(/^authorization:\s*/i, "")
    .replace(/^bearer\s+/i, "")
    .replace(/^["']|["']$/g, "");

function tokenInfo(t) {
  try {
    const p = JSON.parse(Buffer.from(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
    return p.exp ? new Date(p.exp * 1000) : null;
  } catch (e) {
    return undefined;
  }
}

let TOKEN = "";
async function get(url, tries = 5) {
  for (let i = 1; ; i++) {
    let res;
    try {
      res = await fetch(API + url, {
        headers: { accept: "application/json", authorization: "Bearer " + TOKEN },
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
      if (res.ok) return await res.json();
    } catch (e) {
      if (i >= tries) throw new Error(`Нет связи с сервером игры (${url}): ${e.message}`);
      await sleep(1000 * i);
      continue;
    }
    if (res.status === 401 || res.status === 403)
      throw new Error("Сервер не принял токен (" + res.status + "). Скорее всего, он устарел - возьмите новый.");
    if (i >= tries || (res.status < 500 && res.status !== 429)) throw new Error(`Ошибка ${res.status} на ${url}`);
    await sleep((res.status === 429 ? 5000 : 1000) * i); // сервер просит притормозить - ждём дольше
  }
}

/* «В Зоне»: сколько прошло с регистрации, как в игре - «4 месяца», «12 дней» */
function plural(n, one, few, many) {
  const a = n % 10,
    b = n % 100;
  return n + " " + (a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many);
}
function inZone(createdIso, now) {
  const c = new Date(createdIso);
  if (isNaN(c)) return "";
  const days = Math.max(0, Math.floor((now - c) / 864e5));
  const m = Math.round(days / 30.44); // как в игре: до ближайшего месяца
  if (m >= 1) return plural(m, "месяц", "месяца", "месяцев");
  return plural(days, "день", "дня", "дней");
}
const csvField = v => {
  const s = String(v ?? "");
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/* последний снимок top100/players и даты регистрации; players пуст - опереться не на что, нужны все профили */
function loadSaved() {
  let registered = {};
  try {
    registered = JSON.parse(fs.readFileSync(REGISTERED, "utf8"));
  } catch (e) {}
  const saved = { registered, ms: 0, players: new Map() };
  if (args.full || !fs.existsSync(PLAYERS_DIR)) return saved;
  const file = fs
    .readdirSync(PLAYERS_DIR)
    .filter(f => /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .pop();
  if (!file) return saved;
  const snap = JSON.parse(fs.readFileSync(path.join(PLAYERS_DIR, file), "utf8"));
  /* в снимке нет колонки нового босса - победы над ним знает только профиль */
  if (BOSSES.some(b => !snap.cols.includes("b:" + b))) return saved;
  saved.ms = Date.parse(file.slice(0, 10) + "T" + file.slice(11, 19).replace(/-/g, ":") + "+03:00"); // имя - по Москве
  for (const [id, row] of Object.entries(snap.p))
    saved.players.set(Number(id), Object.fromEntries(snap.cols.map((c, i) => [c, row[i + 3]])));
  return saved;
}
/* профиль из снимка, если игрок с тех пор не заходил; ник и группировка - свежие, из списка игроков */
function savedProfile(u, saved) {
  const v = saved.players.get(u.user_id),
    created = saved.registered[u.user_id];
  if (!v || !created || !(Date.parse(u.last_login) < saved.ms - LOGIN_GAP_MS)) return null;
  if (v.level !== u.level || v.reputation !== u.reputation) return null;
  return {
    user_id: u.user_id,
    name: u.name,
    created_at: created,
    clan: u.clan,
    level: v.level,
    reputation: v.reputation,
    talents: v.talents,
    bosses: v.bosses,
    boss_kills: BOSSES.map(name => ({ name, kills: v["b:" + name] })),
    collections: v.collections,
    explorations: v.expeditions,
    camp_defenses: v.defense,
    stashes: v.stashes
  };
}
/* показатели профиля одной строкой: сверка перепроверенного игрока со снимком */
function statsKey(p) {
  const kills = Object.fromEntries((p.boss_kills || []).map(b => [b.name, b.kills]));
  return [p.talents, p.bosses, p.collections, p.explorations, p.camp_defenses, p.stashes]
    .concat(BOSSES.map(b => kills[b]))
    .map(n => n ?? 0)
    .join();
}
function saveRegistered(registered, profiles) {
  for (const [id, p] of profiles) {
    const d = new Date(p.created_at);
    if (!isNaN(d)) registered[id] = d.toISOString().slice(0, 19) + "Z";
  }
  /* одна строка на игрока, чтобы git-diff читался */
  const lines = Object.entries(registered).map(([id, d]) => JSON.stringify(id) + ":" + JSON.stringify(d));
  fs.writeFileSync(REGISTERED, "{\n" + lines.join(",\n") + "\n}\n");
}

/* список группировок из игры: только то, что API отдаёт всем игрокам (название, уровень, число бойцов, лидер). */
const CLANS_OUT = path.join(__dirname, "top100", "clans.json");
const CLANS_PAGE = 30;
async function fetchClans(now) {
  const items = [];
  for (let offset = 0; offset < 3000; offset += CLANS_PAGE) {
    const page = await get(`/clans/search?search=&limit=${CLANS_PAGE}&offset=${offset}`);
    const part = Array.isArray(page) ? page : page.items || page.clans || [];
    items.push(...part);
    if (!part.length || (Array.isArray(page) ? part.length < CLANS_PAGE : page.has_more === false)) break;
    await sleep(PAUSE_MS);
  }
  if (args.clans) console.log("Ответ сервера (первая группировка):\n" + JSON.stringify(items[0], null, 2));
  if (!items.length) throw new Error("сервер вернул пустой список");
  let old = {};
  try {
    old = Object.fromEntries(JSON.parse(fs.readFileSync(CLANS_OUT, "utf8")).clans.map(c => [c.name, c]));
  } catch (e) {}
  const num = v => (v == null || v === "" || isNaN(v) ? undefined : Number(v));
  const clans = items
    .filter(c => c && c.name)
    .map(c => {
      const prev = old[c.name] || {},
        l = c.leader || c.owner;
      return {
        name: String(c.name).trim(),
        level: num(c.level) ?? prev.level ?? 1,
        members: num(c.members_count ?? c.members) ?? prev.members ?? 0,
        leader:
          l && (l.user_id ?? l.id) != null ? { id: Number(l.user_id ?? l.id), name: String(l.name || "").trim() } : null
      };
    });
  const msk = new Date(now.getTime() + 3 * 3600e3).toISOString().slice(0, 19) + "+03:00";
  fs.writeFileSync(
    CLANS_OUT,
    JSON.stringify({ updated: msk, source: "API игры: /clans/search", clans }, null, 2) + "\n"
  );
  console.log(`Группировки: ${clans.length} -> ${path.relative(process.cwd(), CLANS_OUT)}`);
  recordClansHistory(clans, msk.slice(0, 10));
}

/* история группировок для карточек (уровень, бойцы, лидер): clans.json каждый раз перезаписывается,
   поэтому изменения копятся в clans-history.json - по строке [дата, уровень, бойцов, id лидера], только когда что-то поменялось */
const CLANS_HISTORY = path.join(__dirname, "top100", "clans-history.json");
function recordClansHistory(clans, date) {
  let hist = { clans: {} };
  try {
    hist = JSON.parse(fs.readFileSync(CLANS_HISTORY, "utf8"));
  } catch (e) {}
  hist.clans = hist.clans || {};
  let changed = 0;
  for (const c of clans) {
    const row = [date, c.level, c.members, c.leader ? c.leader.id : null];
    const rows = (hist.clans[c.name] = hist.clans[c.name] || []);
    const last = rows[rows.length - 1];
    if (last && last[0] === date) rows.pop();
    const prev = rows[rows.length - 1];
    if (!prev || prev[1] !== row[1] || prev[2] !== row[2] || prev[3] !== row[3]) {
      rows.push(row);
      changed++;
    }
  }
  hist.updated = date;
  fs.writeFileSync(CLANS_HISTORY, JSON.stringify(hist) + "\n");
  console.log(`История группировок: ${changed} изменений -> ${path.relative(process.cwd(), CLANS_HISTORY)}`);
}

(async () => {
  /* в GitHub Actions спросить токен некого: без ZONE_TOKEN сразу понятная ошибка, а не зависание */
  const given = tokenArg || process.env.ZONE_TOKEN;
  if (!given && !process.stdin.isTTY)
    throw new Error("Токен не указан: задайте переменную окружения ZONE_TOKEN (в GitHub - секрет репозитория)");
  TOKEN = cleanToken(given || (await askToken()));
  if (!TOKEN) throw new Error("Токен не указан");
  const exp = tokenInfo(TOKEN);
  if (exp === undefined)
    throw new Error("Это не похоже на токен: нужна строка из заголовка authorization после слова Bearer");
  if (exp && exp < new Date()) throw new Error("Токен истёк " + exp.toLocaleString("ru-RU") + ". Возьмите новый.");
  if (exp && exp - Date.now() < 3 * 864e5)
    console.warn(
      (process.env.GITHUB_ACTIONS ? "::warning::" : "") +
        "Токен истекает " +
        exp.toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }) +
        " (МСК) - скоро нужен новый"
    );

  if (args.clans) return fetchClans(new Date());

  /* 1. список всех игроков */
  const list = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await get(`/users/search?search=&limit=${PAGE}&offset=${offset}`);
    list.push(...(page.items || []));
    process.stdout.write(`\rСписок игроков: ${list.length} из ${page.total ?? "?"}   `);
    if (!page.has_more || !(page.items || []).length) break;
    await sleep(PAUSE_MS);
  }
  console.log();
  const byId = new Map(list.map(u => [u.user_id, u]));

  /* 2. профили игроков с прогрессом: у сервера берём только тех, кто мог измениться */
  let todo = [...byId.values()]
    .filter(u => (u.reputation || 0) > 0 || (u.level || 1) > 1)
    .sort((a, b) => b.reputation - a.reputation);
  if (args.limit) todo = todo.slice(0, Number(args.limit));
  const profiles = new Map();
  let done = 0,
    failed = 0;
  const saved = loadSaved();
  const today = Math.floor((Date.now() + 3 * 36e5) / 864e5); // день по Москве
  const need = todo.filter(u => {
    const p = savedProfile(u, saved);
    if (p) profiles.set(u.user_id, p);
    return !p || (u.user_id + today) % RECHECK_DAYS === 0;
  });
  const rechecked = need.filter(u => profiles.has(u.user_id)).length;
  console.log(
    `Запрашиваем профилей: ${need.length} из ${todo.length} (в том числе плановая перепроверка: ${rechecked}), остальные не заходили с прошлого снимка`
  );
  const fetched = new Map();
  const queue = need.slice();
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let u; (u = queue.shift());) {
        try {
          fetched.set(u.user_id, await get(`/users/${u.user_id}/profile`));
        } catch (e) {
          if (/токен/.test(e.message)) throw e;
          failed++;
          console.warn("\n  пропущен", u.user_id, e.message);
        }
        done++;
        if (done % 10 === 0 || done === need.length) process.stdout.write(`\rПрофили: ${done} из ${need.length}   `);
        await sleep(PAUSE_MS);
      }
    })
  );
  console.log();
  let stale = 0;
  for (const [id, p] of fetched) {
    if (profiles.has(id) && statsKey(profiles.get(id)) !== statsKey(p)) stale++;
    profiles.set(id, p);
  }
  if (stale)
    console.warn(
      (process.env.GITHUB_ACTIONS ? "::warning::" : "") +
        `Показатели изменились без входа в игру: ${stale} из ${rechecked} перепроверенных. Запустите полную выгрузку (--full)`
    );

  /* 3. CSV: одна строка на игрока, по убыванию репутации */
  const now = new Date();
  const head = [
    "№",
    "ID",
    "Ник",
    "В Зоне",
    "Группировка",
    "Уровень",
    "Репутация",
    "Таланты",
    "Убито боссов",
    ...BOSSES.map(b => "Боссы: " + b),
    "Собрано коллекций",
    "Завершено вылазок",
    "Защищено лагерей",
    "Собрано тайников",
    "Нет сигнала"
  ];
  const rows = todo
    .filter(u => profiles.has(u.user_id))
    .map(u => {
      const p = profiles.get(u.user_id),
        s = byId.get(u.user_id);
      const kills = Object.fromEntries((p.boss_kills || []).map(b => [b.name, b.kills]));
      const last = new Date(s.last_login);
      return {
        rep: p.reputation ?? s.reputation ?? 0,
        cells: [
          p.user_id,
          p.name ?? s.name,
          inZone(p.created_at, now),
          (p.clan && p.clan.name) || (s.clan && s.clan.name) || "-",
          p.level ?? s.level,
          p.reputation ?? s.reputation ?? 0,
          p.talents ?? 0,
          p.bosses ?? 0,
          ...BOSSES.map(b => kills[b] ?? 0),
          p.collections ?? 0,
          p.explorations ?? 0,
          p.camp_defenses ?? 0,
          p.stashes ?? 0,
          !isNaN(last) && now - last > OFFLINE_DAYS * 864e5 ? "да" : ""
        ]
      };
    })
    .sort((a, b) => b.rep - a.rep);
  const text =
    "\uFEFF" +
    [head, ...rows.map((r, i) => [i + 1, ...r.cells])].map(r => r.map(csvField).join(";")).join("\r\n") +
    "\r\n";
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  saveRegistered(saved.registered, fetched);
  console.log(
    `Готово: ${rows.length} игроков с прогрессом (всего в игре ${list.length}) -> ${path.relative(process.cwd(), OUT) || OUT}` +
      (failed ? `, не удалось получить ${failed} профилей` : "")
  );

  /* 4. группировки */
  try {
    await fetchClans(now);
  } catch (e) {
    if (/токен/.test(e.message)) throw e;
    console.warn((process.env.GITHUB_ACTIONS ? "::warning::" : "") + "Группировки не обновлены: " + e.message);
  }
})().catch(e => {
  console.error("\nОшибка:", e.message);
  if (process.env.GITHUB_ACTIONS) console.log("::error title=Выгрузка Топ-100::" + e.message);
  process.exit(1);
});
