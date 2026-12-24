/* Тесты проверки «Новостей Зоны» и скилла Маяка (tools/news-check.mjs): npm test. */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { checkNews, checkSkill, parseArgs } from "../tools/news-check.mjs";
import { loadZoneNews } from "../tools/vk-post.mjs";
import newsLead from "../tools/news-lead.cjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = args =>
  spawnSync(process.execPath, ["tools/news-check.mjs", ...args], { cwd: ROOT, encoding: "utf8", timeout: 30000 });

/* дата обновления скилла (23.12.2026) - новые правила действуют с 23.12.2026 включительно */
const DATE = "2026-12-24";
const BASE = {
  date: DATE,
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

test("news-check: новые выпуски и скилл zone-radio проходят без ошибок", () => {
  const r = run([]);
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /ошибок 0/i);
  assert.match(r.stdout, /SKILL\.md: \d+ Б из 18432 Б/);
  const skill = checkSkill();
  assert.equal(skill.issues.filter(i => i.level === "error").length, 0);
  assert.ok(skill.bytes <= 18432, "ядро скилла не больше 18 КБ");
});

test("news-check: длины title, text и note держатся в ориентирах", () => {
  const issues = checkNews([entry({ title: "Коротко" })], { count: 1 });
  assert.ok(has(issues, "error", "title", /вне ориентира 35-60/));

  const longText = checkNews(
    [entry({ text: BASE.text + " " + "Очень длинное продолжение для проверки верхней границы. ".repeat(3) })],
    {
      count: 1
    }
  );
  assert.ok(has(longText, "error", "text", /вне ориентира 120-320/));

  const shortNote = checkNews([entry({ note: { title: "Из студии", text: "Слишком коротко." } })], { count: 1 });
  assert.ok(has(shortNote, "error", "note.text", /вне ориентира 350-2000/));
});

test("news-check: format задаёт длину заметки - молния, репортаж, обычный выпуск", () => {
  const flashNoNote = entry({ format: "flash", note: undefined });
  assert.equal(checkNews([flashNoNote], { count: 1 }).length, 0, "молния может быть без note");

  const flashLong = entry({ format: "flash", note: { title: "Коротко", text: "а".repeat(401) } });
  assert.ok(has(checkNews([flashLong], { count: 1 }), "error", "note.text", /вне ориентира 0-400/));

  const reportage = entry({ format: "reportage", note: { title: "Репортаж", text: "а".repeat(1200) } });
  assert.equal(has(checkNews([reportage], { count: 1 }), "error", "note.text", null), false);

  const ordinary = entry({ note: { title: "Обычный", text: "а".repeat(2001) } });
  assert.ok(has(checkNews([ordinary], { count: 1 }), "error", "note.text", /вне ориентира 350-2000/));

  const unknown = entry({ format: "неизвестный" });
  assert.ok(has(checkNews([unknown], { count: 1 }), "warning", "format", /неизвестный формат/));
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
  assert.equal(has(issues, "warning", "", /^(?!голос)/), false, "кроме голоса, предупреждений нет");
});

test("news-check: падежи названий группировок не считаются капсом, промокод тоже", () => {
  const issues = checkNews(
    [
      entry({
        title: "Вышло обновление: АВТОРИТЕТАМИ и промокод QKHBPO",
        promo: "QKHBPO",
        text: "В эфире «Радио Зоны»! Сегодня АВТОРИТЕТАМИ и МОНОЛИТОМ получили новость, а вместе с ней промокод QKHBPO"
      })
    ],
    { count: 1 }
  );
  assert.equal(has(issues, "error", "", /капс/), false);
});

test("news-check: число без единицы рядом даёт предупреждение, а с единицей - нет", () => {
  const covered = checkNews([entry()], { count: 1 });
  assert.equal(has(covered, "warning", "", /без единицы/), false, "в базовом тексте числа с единицами");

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

  /* «не потеряли ни бойца» - не признак неприятной новости */
  const notBad = checkNews(
    [
      entry({
        title: "Захват точек: Наёмники не потеряли ни бойца",
        text: "В эфире «Радио Зоны»! Сегодня на Карте Зоны Наёмники взяли Насыпь, а праздничная тушёнка ждёт героев"
      })
    ],
    { count: 1 }
  );
  assert.equal(has(notBad, "error", "", /шутливый маркер/), false);
});

test("news-check: архив до 23 декабря ошибок не даёт, а выпуск от 23 декабря уже проверяется", () => {
  const archive = entry({
    date: "2026-12-22",
    title: "Коротко",
    text: "ОЧЕНЬ ГРОМКО — и всё.",
    note: { title: "Точка.", text: "Слишком коротко. И вот что интересно." }
  });
  assert.deepEqual(checkNews([archive], { count: 1 }), []);

  const onDay = entry({ date: "2026-12-23", title: "Коротко" });
  const issues = checkNews([onDay], { count: 1 });
  assert.ok(has(issues, "error", "title", /вне ориентира 35-60/));
});

test("news-check: новый выпуск сравнивается с восемью предыдущими", () => {
  const current = entry({ date: DATE });
  const filler = k => ({
    date: `2026-12-${String(23 - k).padStart(2, "0")}`,
    title: "Прошлый выпуск " + k,
    text: "Уникальный прошлый вход номер " + k + " без совпадений",
    note: { text: "Уникальный прошлый финал номер " + k }
  });
  const previous = [
    filler(0),
    filler(1),
    filler(2),
    filler(3),
    filler(4),
    filler(5),
    filler(6),
    { date: "2026-12-01", title: "Давний выпуск", text: current.text, note: current.note }
  ];
  const issues = checkNews([current, ...previous], { count: 1 });
  assert.ok(
    issues.some(i => i.level === "error" && i.field === "text" && /Давний выпуск/.test(i.message)),
    "вход сравнивается с восьмым предыдущим"
  );
  assert.ok(
    issues.some(i => i.level === "error" && i.field === "note.text" && /Давний выпуск/.test(i.message)),
    "финал сравнивается с восьмым предыдущим"
  );
});

test("news-check: одинаковые вход и финал у соседних новых выпусков ловятся", () => {
  const first = entry({ date: "2026-12-25", title: "Первый новый выпуск" });
  const second = entry({ date: DATE, title: "Второй новый выпуск" });
  const issues = checkNews([first, second], { count: 2 });
  assert.ok(issues.some(i => i.entry === first && /вход дословно повторяет/.test(i.message)));
  assert.ok(issues.some(i => i.entry === first && /финал дословно повторяет/.test(i.message)));
});

test("news-check: живой эфирный стиль - приветствие, прощание и «Вы спросите» можно в каждом выпуске", () => {
  const greeting = entry({
    date: DATE,
    text: "Доброго времени суток, дорогие радиослушатели! С вами Маяк, голос из вашего радиоприёмника. Сегодня на Карте Зоны разыграли три точки: Насыпь взяли Наёмники, а на Высоте победили АВТОРИТЕТЫ",
    note: {
      title: "Три точки вечера",
      text:
        BASE.note.text +
        ". Вы спросите: что дальше? Отвечаю: новые точки. До новых встреч, дорогие радиослушатели, с вами был Маяк"
    }
  });
  const prev = {
    date: "2026-12-20",
    title: "Прошлый эфир",
    text: "Уникальный прошлый вход без совпадений",
    note: { title: "Прошлое", text: "Уникальный прошлый финал без совпадений" }
  };
  const issues = checkNews([greeting, prev], { count: 1 });
  assert.equal(has(issues, "error", "", null), false, "приветствие и прощание не ограничиваются по частоте");
});

test("news-check: стоп-лист штампов даёт предупреждения только новым выпускам", () => {
  const current = entry({
    date: DATE,
    text: "Сегодня на Карте Зоны три точки: Насыпь взяли Наёмники, Старые Фермы - Night Shift, а на Высоте победили АВТОРИТЕТЫ. И вот что интересно: бои продолжатся. Совпадение? Возможно"
  });
  const issues = checkNews([current], { count: 1 });
  assert.ok(has(issues, "warning", "text", /штамп из стоп-листа: «И вот что интересно»/));
  assert.ok(has(issues, "warning", "text", /штамп из стоп-листа: «Совпадение\? Возможно»/));

  const archived = { ...current, date: "2026-12-20" };
  assert.equal(has(checkNews([archived], { count: 1 }), "warning", "text", /штамп/), false);
});

test("news-check: формат не повторяется два раза подряд", () => {
  const prev = entry({ date: "2026-12-20", format: "flash", note: undefined });
  const current = entry({ date: DATE, format: "flash", note: undefined });
  const issues = checkNews([current, prev], { count: 1 });
  assert.ok(has(issues, "error", "format", /формат «flash» повторяется два раза подряд/));
});

test("news-check: захваты точек могут идти подряд в одном формате", () => {
  const prev = entry({ date: "2026-12-20", format: "rollcall" });
  const current = entry({ date: DATE, format: "rollcall" });
  assert.equal(has(checkNews([current, prev], { count: 1 }), "error", "format"), false);
});

test("news-check: подпись Маяка может повторяться, а последняя мысль перед ней - нет", () => {
  const bye = " До новых встреч, дорогие радиослушатели, с вами был Маяк";
  const make = (date, last) =>
    entry({ date, text: BASE.text + " " + last, note: { title: "Итог", text: BASE.note.text + "! " + last + bye } });
  const same = checkNews([make("2026-12-25", "Удачи всем!"), make(DATE, "Ждём сенсаций!")], { count: 1 });
  assert.equal(has(same, "error", "note.text", /финал/), false);
  const copy = checkNews([make("2026-12-25", "Ждём от вас сенсаций!"), make(DATE, "Ждём от вас сенсаций!")], {
    count: 1
  });
  assert.ok(has(copy, "error", "note.text", /финал дословно повторяет/));
});

test("news-check: сухая сводка получает предупреждения о голосе, эталон владельца - нет", () => {
  const voice = n => checkNews([n], { count: 1 }).filter(i => /^голос:/.test(i.message));
  const own = loadZoneNews().find(n => n.date === "2026-12-23" && /Варта/.test(n.title));
  assert.deepEqual(
    voice(own).map(i => i.message),
    []
  );
  assert.ok(voice(entry()).length >= 2);
  assert.equal(voice(entry({ format: "quiet" })).length, 0);
});

test("zone-radio: образцы выпусков сами проходят проверку без ошибок и замечаний к голосу", () => {
  const md = fs.readFileSync(path.join(ROOT, ".claude/skills/zone-radio/references/examples.md"), "utf8");
  const samples = [...md.matchAll(/```js\n([\s\S]*?)```/g)].map(m => vm.runInNewContext("(" + m[1] + ")"));
  assert.equal(samples.length, 6);
  for (const n of samples) {
    const bad = checkNews([{ ...n, date: DATE }], { count: 1 }).filter(
      i => i.level === "error" || /голос:|штамп/.test(i.message)
    );
    assert.deepEqual(
      bad.map(i => i.field + ": " + i.message),
      [],
      n.title
    );
  }
});

test("превью: описание ссылки начинается с новости, а не с приветствия", () => {
  const own = loadZoneNews().find(n => /Варта/.test(n.title));
  assert.match(newsLead.skipHello(own.text), /^Сегодня произошёл очередной захват точек/);
  assert.equal(newsLead.skipHello("Всем привет! Коротко"), "Всем привет! Коротко");
  assert.match(newsLead.skipHello("С вами Маяк. 15 ноября в 18:00 по МСК выходим на рейд, ждём всех"), /^15 ноября/);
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
  assert.match(help.stdout, /8 предыдущих/);
});
