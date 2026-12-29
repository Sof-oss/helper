import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ZA = require("../achievements.js");
const root = new URL("../assets/achievements/", import.meta.url);

function webpInfo(bytes) {
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  const type = bytes.toString("ascii", 12, 16);
  if (type === "VP8X") {
    return {
      width: bytes.readUIntLE(24, 3) + 1,
      height: bytes.readUIntLE(27, 3) + 1,
      alpha: Boolean(bytes[20] & 16)
    };
  }
  if (type === "VP8L") {
    assert.equal(bytes[20], 0x2f);
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 16383) + 1, height: ((bits >>> 14) & 16383) + 1, alpha: Boolean(bits & 0x10000000) };
  }
  assert.fail(`Нет альфа-канала WebP: ${type}`);
}

test("Все достижения имеют полный значок и лёгкую копию с прозрачностью", () => {
  const manifest = JSON.parse(fs.readFileSync(new URL("../tools/achievement-sheets.json", import.meta.url), "utf8"));
  const ids = Object.values(manifest.sheets).flat().filter(Boolean).sort();
  assert.equal(new Set(ids).size, ids.length, "ID листов не повторяются");
  const defs = ZA.DEFINITIONS.map(a => a.id).sort();
  assert.deepEqual(ids, defs, "Листы покрывают весь каталог");
  for (const subdir of ["", "s/"]) {
    const dir = new URL(subdir, root);
    const files = fs
      .readdirSync(dir)
      .filter(name => name.endsWith(".webp"))
      .map(name => name.slice(0, -5))
      .sort();
    assert.deepEqual(files, ids, `Полный набор файлов: ${subdir || "оригиналы"}`);
    for (const id of ids) {
      const bytes = fs.readFileSync(new URL(`${id}.webp`, dir));
      const info = webpInfo(bytes);
      assert.equal(info.alpha, true, `${subdir}${id}: прозрачность`);
      assert.equal(info.width, subdir ? 160 : 512, `${subdir}${id}: ширина`);
      assert.equal(info.height, subdir ? 160 : 512, `${subdir}${id}: высота`);
      if (subdir) assert.ok(bytes.length < 20000, `${id}: лёгкая копия до 20 КБ`);
    }
  }
});
