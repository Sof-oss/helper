#!/usr/bin/env node
/* Проверка «Новостей Зоны» и скилла Маяка: node tools/news-check.mjs
   Смотрит последние выпуски в news.js (по умолчанию 3), размер ядра скилла zone-radio
   и наличие references/. Ошибки дают код 1, предупреждения - только подсказки. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadZoneNews } from "./vk-post.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILL_DIR = path.join(".claude", "skills", "zone-radio");
const SKILL_LIMIT = 15 * 1024;
const REFERENCES = ["journalism.md", "data-and-terms.md", "examples.md"];

const MIN = { title: 35, text: 120, note: 350 };
const MAX = { title: 60, text: 220, note: 900 };

const LONG_DASH = /[\u2014\u2013\u2212]/;
const FORBIDDEN = [
  { re: /(?:уровень|уровня|уровни|уровней|уровнем|уровню)\s+талант/iu, label: "«уровни талантов»" },
  { re: /клик(?:ни|ните|айте)\s+по\s+нику/iu, label: "«кликни по нику»" },
  { re: /подробнее\s+по\s+ссылке\s+в\s+нике/iu, label: "«подробнее по ссылке в нике»" },
  { re: /(?:^|\n)\s*«?слушатель»?\s*:/iu, label: "реплика «Слушатель:»" }
];
/* полные названия группировок и аббревиатуры, которые пишутся капсом по правилам игры */
const CAPS_ALLOW = new Set(["АВТОРИТЕТЫ", "МОНОЛИТ", "МСК", "ПДА"]);
const HEDGE_RE =
  /(по\s+слухам|слух|скорее\s+всего|возможно|может|могут|пока\s+не\s+подтвержд|не\s+подтвержд|не\s+назван|сроков?\s+нет|сроки\s+не|не\s+уточня|пока\s+без|неизвестн|якобы|вероятно|планиру|ожида|часть\s+планов|поменя)/iu;
const JOKE_RE = /(шутк|тушёнк|ха-ха|анекдот|смешн|забавн|весел|весёл|😄|😆|😉|🙃|😂|🤣|😜)/iu;
const BAD_EVENT_RE = /^(?:bad|negative|unpleasant|maintenance|shutdown|rollback|incident|crash)$/i;
const BAD_TITLE_RE = /(сбой|авари|отключ|потер|упал|сломал|блокиров|неприятн|запрет|штраф|ошибк|проблем)/iu;

const NUMBER_RE =
  /(?<![\p{L}\p{N}_])(\d{1,3}(?:[ \u00A0]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?:-(?:й|я|е|го|му|м|ю|ая|ое|ые|ых|ым|ими))?/gu;
const ORDINAL_RE = /-(?:й|я|е|го|му|м|ю|ая|ое|ые|ых|ым|ими)$/u;
const UNIT_RE =
  /^(?:очк\p{L}*|урон\p{L}*|участник\p{L}*|бойц\p{L}*|человек\p{L}*|чел\.?|день|дня|дней|дни|сутки|суток|час|часа|часов|минут\p{L}*|секунд\p{L}*|раз|раза|мест|места|место|уровень|уровня|уровне|уровней|ступень\p{L}*|шаг|шага|шагов|процент\p{L}*|босс\p{L}*|побед\p{L}*|жетон\p{L}*|рубл\p{L}*|монет\p{L}*|балл\p{L}*|игрок\p{L}*|сталкер\p{L}*|отряд\p{L}*|группировк\p{L}*|класс\p{L}*|ранг\p{L}*|версия|патч\p{L}*|колод\p{L}*|карт\p{L}*|парти\p{L}*|попыт\p{L}*|hp|мск|январ\p{L}*|феврал\p{L}*|март\p{L}*|апрел\p{L}*|ма[йя]|июн\p{L}*|июл\p{L}*|август\p{L}*|сентябр\p{L}*|октябр\p{L}*|ноябр\p{L}*|декабр\p{L}*)$/iu;

const noteText = n => (typeof n.note === "string" ? n.note : (n.note && n.note.text) || "");
const cleanWord = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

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

function checkEntry(issues, n) {
  const title = String(n.title || "");
  const text = String(n.text || "");
  const note = noteText(n);
  const noteTitle = n.note && typeof n.note === "object" ? String(n.note.title || "") : "";
  const points = Array.isArray(n.points) ? n.points.map(String) : [];
  const shots = Array.isArray(n.shots) ? n.shots : [];

  const lengths = [
    ["title", title, MIN.title, MAX.title],
    ["text", text, MIN.text, MAX.text],
    ["note.text", note, MIN.note, MAX.note]
  ];
  for (const [field, value, min, max] of lengths) {
    const len = value.length;
    if (!len) addIssue(issues, "error", n, field, "поле пустое");
    else if (len < min || len > max) {
      addIssue(issues, "error", n, field, `длина ${len} знак. - вне ориентира ${min}-${max}`);
    }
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
}

export function checkNews(news, { count = 3 } = {}) {
  const issues = [];
  const recent = (Array.isArray(news) ? news : []).slice(0, Math.max(1, count));
  for (const n of recent) checkEntry(issues, n);

  for (let i = 0; i < recent.length; i++) {
    for (let j = i + 1; j < recent.length; j++) {
      const a = recent[i];
      const b = recent[j];
      if (samePhrase(openingOf(a), openingOf(b))) {
        addIssue(issues, "error", b, "text", `вход дословно повторяет ${labelOf(a)}`);
      }
      if (samePhrase(closingOf(a), closingOf(b))) {
        addIssue(issues, "error", b, "note.text", `финал дословно повторяет ${labelOf(a)}`);
      }
    }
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

Ошибки: длина полей, длинные тире, точка в конце, капс, запрещённые формулировки,
повтор входа или финала у соседних выпусков, слух без оговорки, шутка в неприятной
новости, размер SKILL.md больше 15 КБ и отсутствие references/.
Предупреждения: число без единицы рядом.`;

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
