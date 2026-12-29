/* Тесты выгрузки игроков (fetch-players.js) на подставном сервере: npm test. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "fetch-players.js");
const HOUR = 36e5;
const DAY = 24 * HOUR;
const BOSSES = ["Альфа-пёс", "Болотная тварь", "Боров", "Излом", "Крыса", "Табун", "Упырь"];
const COLS = [
  "level",
  "talents",
  "defense",
  "expeditions",
  "collections",
  "stashes",
  "reputation",
  "bosses",
  ...BOSSES.map(b => "b:" + b)
];
const TOKEN = ["x", Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 9e4 })).toString("base64url"), "x"].join(".");
/* ID, до которых сегодня не дошла плановая перепроверка (раз в 14 дней) */
const today = Math.floor((Date.now() + 3 * HOUR) / DAY);
const quietIds = Array.from({ length: 40 }, (_, i) => i + 1).filter(id => (id + today) % 14 > 1);
const recheckId = Array.from({ length: 14 }, (_, i) => i + 101).find(id => (id + today) % 14 === 0);

const player = (id, loginAgo, over = {}) => ({
  id,
  name: "Сталкер " + id,
  login: new Date(Date.now() - loginAgo).toISOString(),
  created: new Date(Date.now() - 100 * DAY).toISOString(),
  clan: null,
  level: 5,
  reputation: 1000 + id,
  talents: 3,
  stashes: 7,
  kills: { Крыса: 4, Табун: 1 },
  ...over
});
const row = p => [
  p.name,
  "",
  0,
  p.level,
  p.talents,
  2,
  9,
  1,
  p.stashes,
  p.reputation,
  5,
  ...BOSSES.map(b => p.kills[b] || 0)
];

/* папка с копией скрипта: вчерашний снимок snap и даты регистрации; players - то, что отдаёт игра сейчас */
async function run(players, { snap = players, cols = COLS, registered = true, flags = [], flaky = 0 } = {}) {
  const asked = [];
  let broken = flaky;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const send = body => res.end(JSON.stringify(body));
    const id = /^\/users\/(\d+)\/profile$/.exec(url.pathname)?.[1];
    if (url.pathname === "/users/search")
      return send({
        total: players.length,
        has_more: false,
        items: players.map(p => ({
          user_id: p.id,
          name: p.name,
          clan: p.clan,
          level: p.level,
          reputation: p.reputation,
          last_login: p.login
        }))
      });
    if (url.pathname === "/clans/search") return send([{ name: "Долг", level: 1, members_count: 1 }]);
    if (broken-- > 0) {
      res.writeHead(200, { "content-length": 100 });
      res.write("{");
      return setTimeout(() => res.destroy(), 20); // обрыв посреди ответа
    }
    asked.push(Number(id));
    const p = players.find(x => x.id === Number(id));
    send({
      user_id: p.id,
      name: p.name,
      created_at: p.created,
      clan: p.clan,
      level: p.level,
      reputation: p.reputation,
      talents: p.talents,
      bosses: 5,
      collections: 1,
      explorations: 9,
      camp_defenses: 2,
      stashes: p.stashes,
      boss_kills: Object.entries(p.kills).map(([name, kills]) => ({ name, kills }))
    });
  });
  await new Promise(ok => server.listen(0, "127.0.0.1", ok));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-players-"));
  const top = path.join(dir, "top100");
  fs.mkdirSync(path.join(top, "players"), { recursive: true });
  const src = fs.readFileSync(SCRIPT, "utf8");
  const api = "https://korzhik-studio.ru/api";
  assert.ok(src.includes(api));
  fs.writeFileSync(path.join(dir, "fetch-players.js"), src.replace(api, "http://127.0.0.1:" + server.address().port));
  const name = new Date(Date.now() - DAY + 3 * HOUR).toISOString().slice(0, 19).replace("T", "_").replace(/:/g, "-");
  fs.writeFileSync(
    path.join(top, "players", name + ".json"),
    JSON.stringify({ cols, p: Object.fromEntries(snap.map(p => [p.id, row(p).slice(0, cols.length + 3)])) })
  );
  if (registered)
    fs.writeFileSync(
      path.join(top, "registered.json"),
      JSON.stringify(Object.fromEntries(snap.map(p => [p.id, p.created.slice(0, 19) + "Z"])))
    );
  const child = spawn(process.execPath, ["fetch-players.js", TOKEN, ...flags], { cwd: dir });
  let log = "";
  child.stdout.on("data", d => (log += d));
  child.stderr.on("data", d => (log += d));
  const code = await new Promise(ok => child.on("close", ok));
  server.closeAllConnections();
  server.close();
  assert.equal(code, 0, log);
  const csv = fs.readFileSync(path.join(top, "heart-of-the-zone-top100-all.csv"), "utf8");
  const dates = JSON.parse(fs.readFileSync(path.join(top, "registered.json"), "utf8"));
  fs.rmSync(dir, { recursive: true, force: true });
  return { asked: asked.sort((a, b) => a - b), csv, log, dates };
}

const [quiet, fresh, edge, grown] = quietIds;

test("профиль не запрашивается, если игрок не заходил с прошлого снимка, а CSV тот же, что при полной выгрузке", async () => {
  const players = [player(quiet, 20 * DAY), player(fresh, HOUR), player(edge, 2.5 * DAY)];
  const part = await run(players);
  const full = await run(players, { flags: ["--full"] });
  assert.deepEqual(part.asked, [fresh, edge]); // 2,5 суток назад - внутри запаса
  assert.deepEqual(full.asked, [quiet, fresh, edge]);
  assert.equal(part.csv, full.csv);
});

test("ник и группировка не заходившего игрока берутся из свежего списка", async () => {
  const before = player(quiet, 20 * DAY);
  const r = await run([{ ...before, name: "Новый ник", clan: { name: "Долг" } }], { snap: [before] });
  assert.deepEqual(r.asked, []);
  assert.match(r.csv, /;Новый ник;3 месяца;Долг;5;/);
});

test("изменилась репутация или игрока нет в снимке - профиль запрашивается", async () => {
  const before = player(grown, 20 * DAY);
  const r = await run([{ ...before, reputation: 5000 }, player(quiet, 20 * DAY)], { snap: [before] });
  assert.deepEqual(r.asked, [quiet, grown]);
});

test("нет колонки босса в снимке или дат регистрации - запрашиваются все, даты сохраняются", async () => {
  const players = [player(quiet, 20 * DAY), player(fresh, 30 * DAY)];
  const noBoss = await run(players, { cols: COLS.slice(0, -1) });
  assert.deepEqual(noBoss.asked, [quiet, fresh]);
  const noDates = await run(players, { registered: false });
  assert.deepEqual(noDates.asked, [quiet, fresh]);
  assert.deepEqual(Object.keys(noDates.dates), [String(quiet), String(fresh)]);
  assert.equal(noDates.dates[quiet], players[0].created.slice(0, 19) + "Z");
});

test("плановая перепроверка берёт свежий профиль и предупреждает, если он разошёлся со снимком", async () => {
  const before = player(recheckId, 20 * DAY);
  const same = await run([before]);
  assert.deepEqual(same.asked, [recheckId]);
  assert.doesNotMatch(same.log, /без входа в игру/);
  const moved = await run([{ ...before, stashes: 70 }], { snap: [before] });
  assert.match(moved.log, /без входа в игру: 1 из 1/);
  assert.match(moved.csv, /;70;/);
});

test("обрыв связи посреди ответа - запрос повторяется", async () => {
  const r = await run([player(fresh, HOUR)], { flaky: 1 });
  assert.deepEqual(r.asked, [fresh]);
  assert.match(r.csv, /Сталкер/);
});
