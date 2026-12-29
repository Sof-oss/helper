/* Значок в объёме (src/badge-3d.js): контур медали по картинке с неровно вырезанным фоном. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { medalMask, outline, smoothLoop } from "../src/badge-3d.js";

const N = 256;
/* шестиугольник радиусом 100 точек; bad(x, y) - где картинка испорчена */
function picture(bad = () => false) {
  const px = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = Math.abs(x - 128),
        dy = Math.abs(y - 128);
      if (dx > 86 || dy > 100 - dx / 1.732 || bad(x, y)) continue;
      px.set([150, 90, 190, 255], (y * N + x) * 4);
    }
  return px;
}
const area = pts =>
  pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return s + (p[0] * q[1] - q[0] * p[1]) / 2;
  }, 0);

test("контур: замкнут, обходит медаль против часовой стрелки, площадь совпадает с рисунком", () => {
  const pts = smoothLoop(outline(medalMask(picture())));
  const full = area(pts);
  assert.ok(pts.length > 200);
  /* 1 точка маски = 2 / 232 единиц медали */
  const expected = 2 * 86 * (100 + 100 - 86 / 1.732) * (2 / 232) ** 2;
  assert.ok(Math.abs(full - expected) < expected * 0.03, `${full} вместо ${expected}`);
});

test("контур: съеденный край, дыра и порванная рамка не портят форму", () => {
  const full = area(smoothLoop(outline(medalMask(picture()))));
  const cases = {
    "выемка на краю": (x, y) => Math.hypot(x - 214, y - 128) < 9,
    "дыра в рисунке": (x, y) => Math.hypot(x - 128, y - 140) < 22,
    "рамка порвана на две части": (x, y) => Math.abs(y - 150) < 14
  };
  for (const [name, bad] of Object.entries(cases)) {
    const got = area(smoothLoop(outline(medalMask(picture(bad)))));
    assert.ok(Math.abs(got - full) < full * 0.03, `${name}: ${got} вместо ${full}`);
  }
});
