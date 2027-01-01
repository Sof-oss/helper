/* PWA: manifest.webmanifest, иконки и заготовка sw.js (метки, которые заполняет build.js) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(ROOT, f));
/* ширина и высота PNG - из заголовка IHDR */
const pngSize = buf => [buf.readUInt32BE(16), buf.readUInt32BE(20)];

test("manifest: обязательные поля и иконки нужных размеров", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  for (const k of ["name", "short_name", "start_url", "display", "theme_color", "background_color"]) assert.ok(m[k], k);
  for (const icon of m.icons) {
    const buf = read(icon.src.replace(/^\//, ""));
    assert.equal(buf.toString("ascii", 1, 4), "PNG", icon.src);
    const [w, h] = pngSize(buf);
    assert.equal(w + "x" + h, icon.sizes, icon.src);
  }
  assert.ok(m.icons.some(i => i.sizes === "192x192"));
  assert.ok(m.icons.some(i => i.sizes === "512x512"));
});

test("sw.js: метки версии и статической оболочки, страницы/данные - сначала из сети", () => {
  const sw = read("sw.js").toString();
  assert.ok(sw.includes('"__SW_VERSION__"'));
  assert.ok(sw.includes('"__SW_PRECACHE__"'));
  assert.match(sw, /precacheRequest/);
  assert.match(sw, /cachePage/);
  assert.match(sw, /includeUncontrolled/);
  assert.match(sw, /top100-\(\?:data\\\.js\|players\\\.json\|index\\\.json\)/);
  assert.match(sw, /top100-shards/);
  assert.match(sw, /achievements-data\\\.json/);
  assert.match(sw, /factions-\(\?:cards\|rank-history\)\\\.json/);
  assert.match(sw, /news-links-data\\\.js/);
});

test("зимние иконки: 23 января ещё снежные, 24 января сборка возвращает обычные", () => {
  const build = day => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "hotz-icons-"));
    try {
      const r = spawnSync(process.execPath, ["build.js"], {
        cwd: ROOT,
        encoding: "utf8",
        timeout: 180000,
        env: { ...process.env, BUILD_OUT: out, BUILD_DATE: day }
      });
      assert.equal(r.status, 0, r.stderr || r.stdout);
      const m = JSON.parse(fs.readFileSync(path.join(out, "manifest.webmanifest"), "utf8"));
      const links = ["index.html", "info.html", "offline.html"].flatMap(f =>
        [
          ...fs
            .readFileSync(path.join(out, f), "utf8")
            .matchAll(/<link rel="(?:apple-touch-)?icon"[^>]*href="([^"]+)"/g)
        ].map(x => x[1])
      );
      const icons = [...m.icons, ...m.shortcuts.flatMap(s => s.icons)];
      for (const i of icons) {
        const png = fs.readFileSync(path.join(out, i.src.split("?")[0]));
        assert.equal(pngSize(png).join("x"), i.sizes, i.src);
      }
      for (const u of links) assert.ok(fs.existsSync(path.join(out, u.split("?")[0])), u);
      assert.equal(links.length, 9);
      return [...icons.map(i => i.src), ...links];
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  };
  assert.ok(
    build("2027-01-23").every(u => /-winter/.test(u)),
    "в сезон все иконки зимние"
  );
  assert.ok(
    build("2027-01-24").every(u => !/-winter/.test(u)),
    "после сезона все иконки обычные"
  );
});
