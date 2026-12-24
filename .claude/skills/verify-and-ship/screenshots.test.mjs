/* Проверки утилиты без Chrome: node --test .claude/skills/verify-and-ship/screenshots.test.mjs */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs, resolveFile, startServer } from "./screenshots.mjs";

test("параметры: размеры, localStorage, пустые и неизвестные значения", () => {
  const opt = parseArgs(["--only", "mobile", "--ls", "x=a=b", "--ls", "zonePdaSeen=", "--theme", "dolg"]);
  assert.equal(opt.only, "mobile");
  assert.equal(opt.storage.x, "a=b");
  assert.equal(opt.storage.zonePdaSeen, "");
  assert.equal(opt.storage.zoneTheme, "dolg");
  assert.equal(opt.storage.zoneTourSeen, "1");
  assert.ok(parseArgs([]).pages.includes("/achievements"));
  assert.equal(parseArgs(["--tour"]).storage.zoneTourSeen, undefined);
  for (const args of [
    ["--only", "phone"],
    ["--only", "toString"],
    ["--pages", ","],
    ["--pages", "//example.org"],
    ["--ls", "key"],
    ["--out"],
    ["--unknown"],
    ["--port", "NaN"],
    ["--port", "65536"],
    ["--url", "file:///tmp"],
    ["--url", "https://example.org?q=x"],
    ["--serve", "--url", "https://example.org"]
  ])
    assert.throws(() => parseArgs(args), args.join(" "));
});

test("сервер: адреса без .html, MIME, 404 и граница папки", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-shots-test-"));
  const dist = path.join(root, "dist");
  fs.mkdirSync(dist);
  fs.mkdirSync(path.join(root, "dist-other"));
  fs.writeFileSync(path.join(dist, "index.html"), "главная");
  fs.writeFileSync(path.join(dist, "calculator.html"), "калькулятор");
  fs.writeFileSync(path.join(dist, "module.mjs"), "export {}");
  fs.writeFileSync(path.join(root, "dist-other", "private.txt"), "не отдавать");
  let server;
  try {
    assert.equal(resolveFile(dist, "/%2e%2e%2fdist-other/private.txt"), null);
    assert.equal(resolveFile(dist, "/%ZZ"), null);
    assert.equal(resolveFile(dist, "/calculator/"), null);
    server = await startServer(dist, 0);
    const base = "http://127.0.0.1:" + server.address().port;
    assert.equal(await (await fetch(base + "/")).text(), "главная");
    assert.equal(await (await fetch(base + "/calculator?v=1")).text(), "калькулятор");
    assert.match((await fetch(base + "/module.mjs")).headers.get("content-type"), /javascript/);
    assert.equal((await fetch(base + "/missing")).status, 404);
    fs.writeFileSync(path.join(dist, "404.html"), "страница ошибки");
    const missing = await fetch(base + "/missing");
    assert.equal(missing.status, 404);
    assert.equal(await missing.text(), "страница ошибки");
    assert.equal((await fetch(base + "/")).headers.get("cache-control"), "no-store");
    await assert.rejects(startServer(dist, server.address().port), { code: "EADDRINUSE" });
  } finally {
    if (server) await new Promise(ok => server.close(ok));
    fs.rmSync(root, { recursive: true, force: true });
  }
});
