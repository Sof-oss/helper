/* Безопасность и валидация облачной функции приёма гайдов (yandex/index.js). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { handler } = createRequire(import.meta.url)("../yandex/index.js");

const ORIGIN = "https://heart-of-the-zone.ru";
const makeEvent = (body, overrides = {}) => ({
  httpMethod: "POST",
  headers: { origin: ORIGIN, ...(overrides.headers || {}) },
  queryStringParameters: overrides.query || {},
  requestContext: { identity: { sourceIp: overrides.ip || "198.51.100.10" } },
  isBase64Encoded: false,
  body: typeof body === "string" ? body : JSON.stringify(body),
  ...overrides
});

test("yandex/index.js: не-объектный JSON (null, массив, число) возвращает 400 вместо падения 500", async () => {
  for (const raw of ["null", "[]", "123", '"hello"']) {
    const res = await handler(makeEvent(raw, { ip: "198.51.100.11" }));
    assert.equal(res.statusCode, 400, raw);
    const j = JSON.parse(res.body);
    assert.equal(j.ok, false);
  }
});

test("yandex/index.js: чужой Origin отклоняется с 403", async () => {
  const res = await handler(makeEvent({}, { headers: { origin: "https://evil.example" }, ip: "198.51.100.12" }));
  assert.equal(res.statusCode, 403);
});

test("yandex/index.js: rate-limit ограничивает частые POST с одного IP (429)", async () => {
  const ip = "198.51.100.99";
  let last = null;
  for (let i = 0; i < 6; i++) {
    last = await handler(makeEvent({ website: "bot" }, { ip }));
  }
  assert.equal(last.statusCode, 429);
});

test("yandex/index.js: битый base64 и неверный тип картинки отклоняются до отправки в GitHub", async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true, status: "ok" }) });
  try {
    const base = {
      title: "Тестовый гайд по Зоне",
      author: "Сталкер",
      text: "А".repeat(220),
      token: "ok-token",
      captcha: "turnstile"
    };
    const badB64 = await handler(
      makeEvent({ ...base, images: [{ name: "img-1.png", data: "not!valid!base64!!" }] }, { ip: "198.51.100.21" })
    );
    assert.equal(badB64.statusCode, 400);

    const fakePng = Buffer.from("NOT_A_PNG_FILE_HEADER_12345").toString("base64");
    const badSig = await handler(
      makeEvent({ ...base, images: [{ name: "img-1.png", data: fakePng }] }, { ip: "198.51.100.22" })
    );
    assert.equal(badSig.statusCode, 400);
  } finally {
    globalThis.fetch = origFetch;
  }
});
