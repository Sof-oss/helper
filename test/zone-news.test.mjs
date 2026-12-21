/* Тесты проверки «Новостей Зоны» и скилла Маяка (tools/news-check.mjs): npm test. */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkNews, checkSkill, parseArgs } from "../tools/news-check.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = args =>
  spawnSync(process.execPath, ["tools/news-check.mjs", ...args], { cwd: ROOT, encoding: "utf8", timeout: 30000 });

const BASE = {
  date: "2026-12-20",
  title: "Захват точек: Наёмники, Night Shift и АВТОРИТЕТЫ",
  text: "В эфире «Радио Зоны»! Сегодня на Карте Зоны разыграли три точки: Насыпь взяли Наёмники, Старые Фермы - Night Shift, а на Высоте при 110 участниках победили АВТОРИТЕТЫ",
  note: {
    title: "Маяк комментирует",
    text: "Начнём с победителей. Наёмники (4-й уровень, 24 бойца) три захвата подряд не потеряли в боях ни одного человека - стрик без смертей. На Старых Фермах Night Shift (1-й уровень, 17 бойцов) разобрались с Долгом: у Долга 3-й уровень и 24 человека в составе, но на бой пришло всего 11 человек. Похоже, явка на захвате решает не меньше уровня. Поздравляем победителей и ждём новых боёв за посты"
  }
};

function entry(overrides = {}) {
  return { ...BASE, ...overrides };
}

const has = (issues, level, field, re) =>
  issues.some(i => i.level === level && (!field || i.field === field) && (!re || re.test(i.message)));

test("news-check: последние выпуски и скилл zone-radio проходят без ошибок", () => {
  const r = run([]);
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /ошибок 0/i);
  assert.match(r.stdout, /SKILL\.md: \d+ Б из 15360 Б/);
  const skill = checkSkill();
  assert.equal(skill.issues.filter(i => i.level === "error").length, 0);
  assert.ok(skill.bytes <= 15360, "ядро скилла не больше 15 КБ");
});

test("news-check: длины title, text и note держатся в ориентирах", () => {
  const issues = checkNews([entry({ title: "Коротко" })], { count: 1 });
  assert.ok(has(issues, "error", "title", /вне ориентира 35-60/));

  const longText = checkNews(
    [entry({ text: BASE.text + " Дополнительная фраза для проверки верхней границы длины." })],
    {
      count: 1
    }
  );
  assert.ok(has(longText, "error", "text", /вне ориентира 120-220/));

  const shortNote = checkNews([entry({ note: { title: "Из студии", text: "Слишком коротко." } })], { count: 1 });
  assert.ok(has(shortNote, "error", "note.text", /вне ориентира 350-900/));
});

test("news-check: длинные тире, точка в конце, капс и запрещённые формулировки - ошибки", () => {
  const issues = checkNews(
    [
      entry({
        text: "В эфире «Радио Зоны»! ОЧЕНЬ ГРОМКО: сегодня на Карте Зоны разыграли три точки — и всё.",
        note: {
          title: "Маяк комментирует.",
          text: "Начнём с победителей. Наёмники (4-й уровень, 24 бойца) три захвата подряд не потеряли в боях ни одного человека - стрик без смертей. На Старых Фермах Night Shift (1-й уровень, 17 бойцов) разобрались с Долгом: у Долга 3-й уровень и 24 человека в составе, но на бой пришло всего 11 человек. Похоже, явка на захвате решает не меньше уровня. Кликни по нику и проверь уровни талантов"
        },
        points: ["Обычный факт списком с точкой."],
        shots: [{ alt: "КРУТОЙ КАДР" }]
      })
    ],
    { count: 1 }
  );
  assert.ok(has(issues, "error", "text", /длинное тире/));
  assert.ok(has(issues, "error", "text", /точка в конце/));
  assert.ok(has(issues, "error", "text", /капс: ОЧЕНЬ/));
  assert.ok(has(issues, "error", "note.title", /точка в конце/));
  assert.ok(has(issues, "error", "note.text", /«кликни по нику»/));
  assert.ok(has(issues, "error", "note.text", /«уровни талантов»/));
  assert.ok(has(issues, "error", "points[0]", /точка в конце/));
  assert.ok(has(issues, "error", "shots[0].alt", /капс: КРУТОЙ/));
  assert.equal(has(issues, "warning", "", null), false, "на чистой базе предупреждений нет");
});

test("news-check: название группировки капсом и промокод не считаются капсом", () => {
  const issues = checkNews(
    [
      entry({
        title: "Вышло обновление: АВТОРИТЕТЫ и промокод QKHBPO",
        promo: "QKHBPO",
        text: "В эфире «Радио Зоны»! Сегодня АВТОРИТЕТЫ получили новость, а вместе с ней промокод QKHBPO"
      })
    ],
    { count: 1 }
  );
  assert.equal(has(issues, "error", "", /капс/), false);
});

test("news-check: число без единицы рядом даёт предупреждение, а с единицей - нет", () => {
  const covered = checkNews([entry()], { count: 1 });
  assert.equal(covered.length, 0, "в базовом тексте числа с единицами");

  const bare = checkNews(
    [
      entry({
        text: "В эфире «Радио Зоны»! Сегодня на Карте Зоны разыграли три точки: Насыпь взяли Наёмники, Старые Фермы - Night Shift, а на Высоте победили АВТОРИТЕТЫ. Всего пришло 11"
      })
    ],
    { count: 1 }
  );
  assert.ok(has(bare, "warning", "text", /число «11» без единицы рядом/));
  assert.equal(has(bare, "error", "", null), false, "предупреждение не блокирует проверку");
});

test("news-check: слух требует оговорки, а неприятная новость - без шутливых маркеров", () => {
  const rumor = entry({
    title: "Слухи: новая активность и награды на карте Зоны",
    text: "В эфире «Радио Зоны»! Сегодня на Карте Зоны разыграли три точки: Насыпь взяли Наёмники, Старые Фермы - Night Shift, а на Высоте при 110 участниках победили АВТОРИТЕТЫ"
  });
  const noHedge = checkNews([rumor], { count: 1 });
  assert.ok(has(noHedge, "error", "text", /слух без оговорки/));

  const hedged = checkNews(
    [
      entry({ ...rumor, text: "В эфире «Радио Зоны»! По слухам, " + rumor.text.slice("В эфире «Радио Зоны»! ".length) })
    ],
    { count: 1 }
  );
  assert.equal(has(hedged, "error", "", /слух без оговорки/), false);

  const bad = checkNews(
    [
      entry({
        title: "Сбой на карте Зоны: что известно",
        event: "bad",
        text: "В эфире «Радио Зоны»! Сегодня на Карте Зоны случился сбой, а праздничная тушёнка пока подождёт"
      })
    ],
    { count: 1 }
  );
  assert.ok(has(bad, "error", "text", /шутливый маркер/));
});

test("news-check: одинаковые вход и финал у соседних выпусков ловятся", () => {
  const issues = checkNews([entry(), entry({ date: "2026-12-19" })], { count: 2 });
  assert.ok(has(issues, "error", "text", /вход дословно повторяет/));
  assert.ok(has(issues, "error", "note.text", /финал дословно повторяет/));
});

test("news-check: аргументы CLI и справка", () => {
  assert.deepEqual(parseArgs([]), { count: 3, help: false });
  assert.deepEqual(parseArgs(["--count=5"]), { count: 5, help: false });
  assert.deepEqual(parseArgs(["--count", "2"]), { count: 2, help: false });
  assert.throws(() => parseArgs(["--count=0"]), /целым числом/);
  assert.throws(() => parseArgs(["--лишнее"]), /Неизвестный аргумент/);
  const help = run(["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Проверка «Новостей Зоны»/);
});
