#!/usr/bin/env node
/* Проверка «Новостей Зоны» и скилла Маяка: node tools/news-check.mjs
   Смотрит новые выпуски (дата с 23 декабря 2026 включительно), сравнивает их с 8 предыдущими,
   следит за частотой приветствий/прощаний/«Вы спросите», штампами, длиной по format,
   размером ядра zone-radio и наличием references/. Архив служит базой сравнения и ошибок не даёт.
   Ошибки дают код 1, предупреждения - только подсказки. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadZoneNews } from "./vk-post.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILL_DIR = path.join(".claude", "skills", "zone-radio");
const SKILL_LIMIT = 15 * 1024;
const REFERENCES = ["journalism.md", "formats.md", "airlog.md", "data-and-terms.md", "examples.md"];
const RULES_SINCE = "2026-12-23";
const PREV_COMPARE = 8;

const FORMAT_IDS = new Set([
  "flash",
  "reportage",
  "chronicle",
  "portrait",
  "number",
  "rollcall",
  "investigation",
  "muster",
  "digest",
  "night",
  "quiet"
]);

const MIN = { title: 35, text: 120 };
const MAX = { title: 60, text: 220 };
const NOTE_DEFAULT = { min: 350, max: 900, optional: false };
const NOTE_FLASH = { min: 0, max: 300, optional: true };
const NOTE_REPORTAGE = { min: 350, max: 1300, optional: false };

const LONG_DASH = /[\u2014\u2013\u2212]/;
const FORBIDDEN = [
  { re: /(?:уровень|уровня|уровни|уровней|уровнем|уровню)\s+талант/iu, label: "«уровни талантов»" },
  { re: /клик(?:ни|ните|айте)\s+по\s+нику/iu, label: "«кликни по нику»" },
  { re: /подробнее\s+по\s+ссылке\s+в\s+нике/iu, label: "«подробнее по ссылке в нике»" },
  { re: /(?:^|\n)\s*«?слушатель»?\s*:/iu, label: "реплика «Слушатель:»" }
];
/* полные названия группировок и аббревиатуры, которые пишутся капсом по правилам игры; падежи тоже разрешены */
const CAPS_ALLOW = new Set([
  "АВТОРИТЕТЫ",
  "АВТОРИТЕТОВ",
  "АВТОРИТЕТАМ",
  "АВТОРИТЕТАМИ",
  "АВТОРИТЕТАХ",
  "МОНОЛИТ",
  "МОНОЛИТА",
  "МОНОЛИТУ",
  "МОНОЛИТОМ",
  "МОНОЛИТЕ",
  "ТЕНИ",
  "ТЕНЕЙ",
  "ТЕНЯМ",
  "ТЕНЯМИ",
  "ТЕНЯХ",
  "LEGION",
  "МСК",
  "ПДА"
]);
const HEDGE_RE =
  /(по\s+слухам|слух|скорее\s+всего|возможно|может|могут|пока\s+не\s+подтвержд|не\s+подтвержд|не\s+назван|сроков?\s+нет|сроки\s+не|не\s+уточня|пока\s+без|неизвестн|якобы|вероятно|планиру|ожида|часть\s+планов|поменя)/iu;
const JOKE_RE = /(шутк|тушёнк|ха-ха|анекдот|смешн|забавн|весел|весёл|😄|😆|😉|🙃|😂|🤣|😜)/iu;
const BAD_EVENT_RE = /^(?:bad|negative|unpleasant|maintenance|shutdown|rollback|incident|crash)$/i;
const BAD_TITLE_RE =
  /(?:(?<!не\s)потер(?:я|ян|и|ь)|сбой|авари|отключ|сломал|блокиров|неприятн|запрет|штраф|ошибк|проблем)/iu;

/* стоп-лист штампов: тот же список - в references/journalism.md */
const STOP_PHRASES = [
  { re: /не\s+просто\s+[^.!?\n]{1,60},\s*а\s+/iu, label: "«не просто X, а Y»" },
  { re: /и\s+вот\s+что\s+интересно/iu, label: "«И вот что интересно»" },
  { re: /совпадени[ея][^.\n]{0,15}возможно/iu, label: "«Совпадение? Возможно»" },
  { re: /и\s+это\s+только\s+начало/iu, label: "«и это только начало»" },
  { re: /зона\s+не\s+прощает/iu, label: "«Зона не прощает»" },
  { re: /зона\s+помнит/iu, label: "«Зона помнит»" },
  { re: /у\s+каждого\s+своя\s+история/iu, label: "«у каждого своя история»" },
  { re: /внёс\s+свою\s+лепту/iu, label: "«внёс свою лепту»" },
  { re: /дорога[^.!?\n]{0,40}неблизк/iu, label: "«дорога неблизкая»" },
  { re: /ожесточённ(?:ый|ая|ое|ые)?\s+бой/iu, label: "«ожесточённый бой»" },
  { re: /без\s+особого\s+сопротивления/iu, label: "«без особого сопротивления»" },
  { re: /время\s+покажет/iu, label: "«время покажет»" },
  { re: /(?:^|[.!?]\s+)так\s+держать/iu, label: "мораль в финале" }
];

const GREETING_RE =
  /(?:в\s+эфире\s+«?радио\s+зоны»?|«?радио\s+зоны»?\s+(?:в\s+эфире|на\s+волне|у\s+микрофона)|на\s+связи\s+маяк|маяк\s+у\s+микрофона)/iu;
const FAREWELL_RE = /(?:оставайтесь\s+на\s+волне|на\s+связи\s+был\s+маяк|до\s+связи|до\s+встречи\s+в\s+эфире)/iu;
const QUESTION_RE = /вы\s+спросите/iu;

const NUMBER_RE =
  /(?<![\p{L}\p{N}_])(\d{1,3}(?:[ \u00A0]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?:-(?:й|я|е|го|му|м|ю|ая|ое|ые|ых|ым|ими))?/gu;
const ORDINAL_RE = /-(?:й|я|е|го|му|м|ю|ая|ое|ые|ых|ым|ими)$/u;
const UNIT_RE =
  /^(?:очк\p{L}*|урон\p{L}*|участник\p{L}*|слушател\p{L}*|подписчик\p{L}*|бойц\p{L}*|человек\p{L}*|чел\.?|день|дня|дней|дни|сутки|суток|час|часа|часов|минут\p{L}*|секунд\p{L}*|раз|раза|мест|места|место|уровень|уровня|уровне|уровней|ступень\p{L}*|шаг|шага|шагов|процент\p{L}*|босс\p{L}*|побед\p{L}*|жетон\p{L}*|рубл\p{L}*|монет\p{L}*|балл\p{L}*|игрок\p{L}*|сталкер\p{L}*|отряд\p{L}*|группировк\p{L}*|класс\p{L}*|ранг\p{L}*|версия|патч\p{L}*|колод\p{L}*|карт\p{L}*|парти\p{L}*|попыт\p{L}*|hp|мск|январ\p{L}*|феврал\p{L}*|март\p{L}*|апрел\p{L}*|ма[йя]|июн\p{L}*|июл\p{L}*|август\p{L}*|сентябр\p{L}*|октябр\p{L}*|ноябр\p{L}*|декабр\p{L}*)$/iu;

const noteText = n => (typeof n.note === "string" ? n.note : (n.note && n.note.text) || "");
const cleanWord = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
const isActive = (n, since) => String((n && n.date) || "") >= since;
const formatOf = n =>
  String((n && n.format) || "")
    .trim()
    .toLowerCase();

function addIssue(issues, level, entry, field, message) {
  issues.push({ level, entry, field, message });
}

function labelOf(n) {
  return `«${n.title || "без заголовка"}» (${n.date || "без даты"})`;
}

/* первое предложение text - эфирный вход; последнее предложение note - финал */
const normPhrase = s =>
  String(s || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function openingOf(n) {
  const text = String(n.text || "").trim();
  const sentences = text.split(/(?<=[.!?…])\s+/u).filter(Boolean);
  return normPhrase(sentences[0] || text);
}

function closingOf(n) {
  const paragraphs = String(noteText(n))
    .split(/\n+/)
    .map(p => p.trim())
    .filter(Boolean);
  const last = paragraphs[paragraphs.length - 1] || "";
  const sentences = last.split(/(?<=[.!?…])\s+/u).filter(Boolean);
  return normPhrase(sentences[sentences.length - 1] || last);
}

function samePhrase(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const min = Math.min(a.length, b.length);
  return min >= 12 && (a.includes(b) || b.includes(a));
}

function markersOf(n) {
  const text = String((n && n.text) || "");
  const note = noteText(n);
  const body = [text, note].join("\n");
  return {
    greeting: GREETING_RE.test(text),
    farewell: FAREWELL_RE.test(body),
    question: QUESTION_RE.test(body)
  };
}

function capsIn(text, promo) {
  let s = String(text || "");
  if (promo) s = s.split(promo).join(" ");
  s = s.replace(/https?:\/\/\S+/g, " ");
  const found = [];
  for (const m of s.matchAll(/(?<![\p{L}])[А-ЯЁA-Z]{4,}(?![\p{L}])/gu)) {
    if (!CAPS_ALLOW.has(m[0]) && !found.includes(m[0])) found.push(m[0]);
  }
  return found;
}

function unitWarnings(issues, n, field, text) {
  const src = String(text || "");
  for (const m of src.matchAll(NUMBER_RE)) {
    const raw = m[0];
    const start = m.index;
    const end = start + raw.length;
    if (ORDINAL_RE.test(raw)) continue;
    if (start >= 1 && src[start - 1] === ":") continue;
    if (start >= 1 && src[start - 1] === "№") continue;
    if (src[end] === ":") continue;
    if (start >= 2 && src[start - 1] === "-" && /\p{L}/u.test(src[start - 2])) continue;
    if (start >= 1 && src[start - 1] === "«" && src[end] === "»") continue;

    const after = src.slice(end);
    const nextWords = /^[.!?;:)\]»"]/.test(after)
      ? []
      : after
          .replace(/^[\s,]+/u, "")
          .split(/\s+/)
          .slice(0, 2)
          .map(cleanWord)
          .filter(Boolean);
    const before = src.slice(0, start);
    const boundary = Math.max(
      before.lastIndexOf("."),
      before.lastIndexOf("!"),
      before.lastIndexOf("?"),
      before.lastIndexOf(";"),
      before.lastIndexOf("\n")
    );
    const prevWords = before
      .slice(boundary + 1)
      .split(/\s+/)
      .map(cleanWord)
      .filter(Boolean)
      .slice(-4);
    const hasUnit = [...nextWords, ...prevWords].some(w => UNIT_RE.test(w));
    if (!hasUnit) {
      addIssue(issues, "warning", n, field, `число «${m[1]}» без единицы рядом`);
    }
  }
}

function noteBounds(n) {
  const fmt = formatOf(n);
  if (fmt === "flash") return NOTE_FLASH;
  if (fmt === "reportage") return NOTE_REPORTAGE;
  return NOTE_DEFAULT;
}

function checkEntry(issues, n, list, index) {
  const title = String(n.title || "");
  const text = String(n.text || "");
  const note = noteText(n);
  const noteTitle = n.note && typeof n.note === "object" ? String(n.note.title || "") : "";
  const points = Array.isArray(n.points) ? n.points.map(String) : [];
  const shots = Array.isArray(n.shots) ? n.shots : [];
  const fmt = formatOf(n);
  const bounds = noteBounds(n);

  if (fmt && !FORMAT_IDS.has(fmt)) {
    addIssue(issues, "warning", n, "format", `неизвестный формат «${String(n.format || "")}»`);
  }

  const lengths = [
    ["title", title, MIN.title, MAX.title],
    ["text", text, MIN.text, MAX.text]
  ];
  for (const [field, value, min, max] of lengths) {
    const len = value.length;
    if (!len) addIssue(issues, "error", n, field, "поле пустое");
    else if (len < min || len > max) {
      addIssue(issues, "error", n, field, `длина ${len} знак. - вне ориентира ${min}-${max}`);
    }
  }
  if (!note) {
    if (!bounds.optional) addIssue(issues, "error", n, "note.text", "поле пустое");
  } else if (note.length < bounds.min || note.length > bounds.max) {
    addIssue(issues, "error", n, "note.text", `длина ${note.length} знак. - вне ориентира ${bounds.min}-${bounds.max}`);
  }

  const fields = [
    ["title", title],
    ["text", text],
    ["note.title", noteTitle],
    ["note.text", note],
    ...points.map((p, i) => [`points[${i}]`, p]),
    ...shots.map((s, i) => [`shots[${i}].alt`, String((s && s.alt) || "")])
  ];

  for (const [field, value] of fields) {
    if (!value) continue;
    if (LONG_DASH.test(value)) addIssue(issues, "error", n, field, "длинное тире - только дефис «-»");
    if (field !== "shots" && !field.startsWith("shots")) {
      if (value.trim().endsWith(".")) addIssue(issues, "error", n, field, "точка в конце");
    }
    const caps = capsIn(value, n.promo);
    if (caps.length) addIssue(issues, "error", n, field, `капс: ${caps.join(", ")}`);
    for (const { re, label } of FORBIDDEN) {
      if (re.test(value)) addIssue(issues, "error", n, field, `запрещённая формулировка: ${label}`);
    }
  }

  unitWarnings(issues, n, "text", text);
  unitWarnings(issues, n, "note.text", note);
  points.forEach((p, i) => unitWarnings(issues, n, `points[${i}]`, p));

  const stopFields = [
    ["title", title],
    ["text", text],
    ["note.title", noteTitle],
    ["note.text", note],
    ...points.map((p, i) => [`points[${i}]`, p])
  ];
  const stopSeen = new Set();
  for (const [field, value] of stopFields) {
    if (!value) continue;
    for (const { re, label } of STOP_PHRASES) {
      if (!stopSeen.has(label) && re.test(value)) {
        stopSeen.add(label);
        addIssue(issues, "warning", n, field, `штамп из стоп-листа: ${label}`);
      }
    }
  }

  const allText = [title, text, noteTitle, note, ...points].join("\n");
  const bodyText = [text, noteTitle, note, ...points].join("\n");
  const isRumor = /^слухи\s*:/iu.test(title) || /^update(?:-|$)/i.test(String(n.event || ""));
  if (isRumor && !HEDGE_RE.test(bodyText)) {
    addIssue(issues, "error", n, "text", "слух без оговорки («по слухам», «пока не подтверждено», «может» и т.п.)");
  }
  const isBad = BAD_EVENT_RE.test(String(n.event || "")) || BAD_TITLE_RE.test(title);
  if (isBad && JOKE_RE.test(allText)) {
    addIssue(issues, "error", n, "text", "шутливый маркер или смайлик в неприятной новости");
  }

  /* сравнение с 8 предыдущими выпусками: вход и финал */
  const previous = list.slice(index + 1, index + 1 + PREV_COMPARE);
  for (const prev of previous) {
    if (samePhrase(openingOf(n), openingOf(prev))) {
      addIssue(issues, "error", n, "text", `вход дословно повторяет ${labelOf(prev)}`);
    }
    if (samePhrase(closingOf(n), closingOf(prev))) {
      addIssue(issues, "error", n, "note.text", `финал дословно повторяет ${labelOf(prev)}`);
    }
  }

  /* формат не повторяется два раза подряд, если поле format заполнено */
  const prevFmt = previous[0] ? formatOf(previous[0]) : "";
  if (fmt && FORMAT_IDS.has(fmt) && prevFmt && fmt === prevFmt) {
    addIssue(issues, "error", n, "format", `формат «${fmt}» повторяется два раза подряд`);
  }

  /* приветствие, прощание и «Вы спросите» - не чаще раза в четырёх выпусках */
  const markers = markersOf(n);
  const prev3 = list.slice(index + 1, index + 4).map(p => ({ entry: p, markers: markersOf(p) }));
  for (const [key, field, label] of [
    ["greeting", "text", "приветствие"],
    ["farewell", "note.text", "прощание"],
    ["question", "note.text", "«Вы спросите»"]
  ]) {
    if (!markers[key]) continue;
    const hit = prev3.find(x => x.markers[key]);
    if (hit) {
      addIssue(
        issues,
        "error",
        n,
        field,
        `${label} чаще одного раза в четырёх выпусках: уже звучало в ${labelOf(hit.entry)}`
      );
    }
  }
}

export function checkNews(news, { count = 3, since = RULES_SINCE } = {}) {
  const issues = [];
  const list = Array.isArray(news) ? news : [];
  const recent = list.slice(0, Math.max(1, count));
  for (let i = 0; i < recent.length; i++) {
    const n = recent[i];
    if (!n || !isActive(n, since)) continue;
    checkEntry(issues, n, list, i);
  }
  return issues;
}

export function checkSkill(root = ROOT) {
  const dir = path.join(root, SKILL_DIR);
  const file = path.join(dir, "SKILL.md");
  const issues = [];
  let bytes = 0;
  if (!fs.existsSync(file)) {
    issues.push({ level: "error", entry: null, field: "skill", message: "нет файла SKILL.md" });
  } else {
    bytes = fs.statSync(file).size;
    if (bytes > SKILL_LIMIT) {
      issues.push({
        level: "error",
        entry: null,
        field: "skill",
        message: `SKILL.md ${bytes} Б - больше лимита ${SKILL_LIMIT} Б`
      });
    }
  }
  for (const ref of REFERENCES) {
    const p = path.join(dir, "references", ref);
    if (!fs.existsSync(p)) {
      issues.push({ level: "error", entry: null, field: "skill", message: `нет файла references/${ref}` });
    }
  }
  return { issues, bytes };
}

export function parseArgs(argv) {
  let count = 3;
  let help = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") help = true;
    else if (arg.startsWith("--count=")) count = Number(arg.slice("--count=".length));
    else if (arg === "--count") count = Number(argv[++i]);
    else throw new Error("Неизвестный аргумент: " + arg);
  }
  if (!Number.isInteger(count) || count < 1) throw new Error("--count должен быть целым числом от 1");
  return { count, help };
}

const HELP = `Проверка «Новостей Зоны» и скилла Маяка.

  node tools/news-check.mjs              последние 3 выпуска и скилл zone-radio
  node tools/news-check.mjs --count=5    последние 5 выпусков
  node tools/news-check.mjs --help       эта справка

Новые правила действуют для выпусков с даты 23 декабря 2026 включительно: более ранний архив служит
базой сравнения и ошибок не даёт.

Ошибки: длина title/text/note (молния flash - без note или до 300 знаков,
репортаж reportage - до 1300, обычный выпуск - 350-900), длинные тире, точка в конце,
капс, запрещённые формулировки, повтор входа или финала у 8 предыдущих выпусков,
приветствие/прощание/«Вы спросите» чаще раза в четырёх выпусках, повтор формата
два раза подряд, слух без оговорки, шутка в неприятной новости, размер SKILL.md
больше 15 КБ и отсутствие обязательных references/.
Предупреждения: число без единицы рядом, штамп из стоп-листа, неизвестный format.`;

function main() {
  const { count, help } = parseArgs(process.argv.slice(2));
  if (help) {
    process.stdout.write(HELP + "\n");
    return 0;
  }
  const news = loadZoneNews();
  const newsIssues = checkNews(news, { count });
  const skill = checkSkill();
  const issues = [...newsIssues, ...skill.issues];
  const errors = issues.filter(i => i.level === "error");
  const warnings = issues.filter(i => i.level === "warning");

  process.stdout.write(`Проверка «Новостей Зоны»: последние ${Math.min(count, news.length)} вып., скилл zone-radio.\n`);
  process.stdout.write(`SKILL.md: ${skill.bytes} Б из ${SKILL_LIMIT} Б.\n`);

  const recent = news.slice(0, count);
  recent.forEach((n, i) => {
    const own = issues.filter(x => x.entry === n);
    if (!own.length) return;
    process.stdout.write(`\n${i + 1}. ${labelOf(n)}\n`);
    for (const issue of own) {
      const mark = issue.level === "error" ? "ошибка" : "предупреждение";
      process.stdout.write(`  [${mark}] ${issue.field}: ${issue.message}\n`);
    }
  });
  const skillIssues = issues.filter(i => !i.entry);
  if (skillIssues.length) {
    process.stdout.write("\nСкилл:\n");
    for (const issue of skillIssues) process.stdout.write(`  [ошибка] ${issue.message}\n`);
  }
  process.stdout.write(`\nИтог: ошибок ${errors.length}, предупреждений ${warnings.length}.\n`);
  return errors.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (e) {
    process.stderr.write("Ошибка: " + (e && e.message ? e.message : e) + "\n");
    process.exitCode = 1;
  }
}
