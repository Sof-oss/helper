/* Информация: прогресс по уровням, ПДА, персонажу и мастерству в картах «21». */
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString("ru-RU");

/* режет массив строк на n колонок рядом (последняя может быть короче), чтобы 135 талантов не тянулись одним столбцом */
function chunkRows(rows, n) {
  if (n <= 1) return [rows];
  const size = Math.ceil(rows.length / n),
    chunks = [];
  for (let i = 0; i < n; i++) chunks.push(rows.slice(i * size, (i + 1) * size));
  return chunks;
}
const INFO_MILESTONE_STEP = 10;
/* цвет заметки под ПДА по её тексту: новичок зелёный, ветеран оранжевый, учёный бирюзовый */
function infoNoteColor(note) {
  if (note.includes("ветерана")) return "#ffb74d";
  if (note.includes("ученого") || note.includes("учёного")) return "#26c6da";
  return "#6fcf97";
}
/* reached - уровень игрока из калькулятора: строки до него включительно уже получены, сама строка reached - текущая */
function infoTableMarkup(rows, headers, reached) {
  const r = reached || 0;
  return (
    '<table class="data-table info-table' +
    (r ? " info-has-progress" : "") +
    '"><thead><tr>' +
    headers.map(h => "<th>" + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(([lvl, step, totalSum]) => {
        const cls = [];
        if (lvl % INFO_MILESTONE_STEP === 0) cls.push("info-milestone");
        if (lvl <= r) cls.push("info-done");
        if (lvl === r) cls.push("info-current");
        return (
          '<tr data-lvl="' +
          lvl +
          '"' +
          (cls.length ? ' class="' + cls.join(" ") + '"' : "") +
          (lvl === r ? ' title="Ваш уровень из калькулятора"' : "") +
          '><td><span class="info-lv">' +
          lvl +
          "</span></td><td>" +
          fmt(step) +
          "</td><td>" +
          fmt(totalSum) +
          "</td></tr>"
        );
      })
      .join("") +
    "</tbody></table>"
  );
}

const CALC_STATE_KEY = "gameHelperState";
function readCalcProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(CALC_STATE_KEY) || "null");
    if (!d) return null;
    const level = Math.max(0, Math.min(CHAR_LEVELS.length, Math.floor(Number(d.level) || 0)));
    const talents =
      d.talents && typeof d.talents === "object"
        ? Object.values(d.talents).reduce((a, v) => a + Math.max(0, Math.min(5, Number(v) || 0)), 0)
        : 0;
    return { level: level, talents: Math.min(TALENT_LEVELS.length, talents) };
  } catch {
    return null;
  }
}
/* строка «получено / осталось» над таблицей */
function infoProgressMarkup(rows, reached, unit, doneLabel) {
  if (!reached) return "";
  const last = rows[rows.length - 1],
    cur = rows[reached - 1],
    left = last[2] - cur[2],
    pct = Math.min(100, (cur[2] / last[2]) * 100);
  const pctTxt = pct > 0 && pct < 1 ? "<1" : String(Math.floor(pct));
  return (
    '<div class="info-progress-line">' +
    '<div class="ipl-row"><span class="info-progress-done">' +
    doneLabel +
    "</span>" +
    (left > 0
      ? '<button type="button" class="info-jump" data-info-jump>К текущему уровню</button>'
      : '<span class="info-progress-max">максимум</span>') +
    "</div>" +
    '<div class="info-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    Math.floor(pct) +
    '"><i style="width:' +
    pct.toFixed(2) +
    '%"></i></div>' +
    '<div class="ipl-row ipl-sub"><span>Пройдено <b>' +
    pctTxt +
    "%</b> " +
    unit +
    "</span>" +
    (left > 0 ? "<span>до " + last[0] + " ур.: <b>" + fmt(left) + "</b></span>" : "") +
    "</div>" +
    "</div>"
  );
}
function infoProgressNoteMarkup(p) {
  if (!p || (!p.level && !p.talents))
    return '<span class="info-progress-hint"><i aria-hidden="true"></i><span>Укажите уровень персонажа и вложите таланты в <a href="/calculator">калькуляторе</a> - полученные уровни отметятся в таблицах</span></span>';
  return '<span class="info-progress-hint is-set"><i aria-hidden="true"></i><span>Полученные уровни отмечены по данным <a href="/calculator">калькулятора</a></span></span>';
}

function infoGroupMarkup(title, ledColor, body, notes, modClass) {
  return (
    '<div class="info-group' +
    (modClass ? " info-group-" + modClass : "") +
    '"' +
    (modClass ? ' data-info-group="' + modClass + '"' : "") +
    '><div class="info-group-title"><i class="info-led" style="--led:' +
    ledColor +
    '"></i><b>' +
    title +
    "</b></div>" +
    body +
    (notes && notes.length
      ? '<ul class="info-notes">' +
        notes.map(n => '<li style="color:' + infoNoteColor(n) + '">' + n + "</li>").join("") +
        "</ul>"
      : "") +
    "</div>"
  );
}

/* вкладки для мобильной версии (#infoTabs, styles.css), на десктопе скрыты. */
const INFO_TAB_KEY = "gameHelperInfoTab";
const INFO_TABS = [
  { key: "talents", label: "Таланты", accent: "#ffb74d" },
  { key: "pda", label: "ПДА", accent: "#9fdc9f" },
  { key: "char", label: "Персонаж", accent: "#54bfff" },
  { key: "t21", label: "Карты «21»", accent: "#c792ea" }
];
let currentInfoTab = "talents";
try {
  const saved = localStorage.getItem(INFO_TAB_KEY);
  if (INFO_TABS.some(t => t.key === saved)) currentInfoTab = saved;
} catch {}
/* вкладку можно открыть ссылкой: /info#pda, /info#char, /info#talents, /info#t21 - метка важнее запомненной вкладки */
const INFO_HASH = typeof location !== "undefined" ? location.hash.slice(1) : "";
if (INFO_TABS.some(t => t.key === INFO_HASH)) currentInfoTab = INFO_HASH;

function renderInfoTabs() {
  $("infoTabs").innerHTML = INFO_TABS.map(
    t =>
      '<button type="button" class="top100-tab' +
      (t.key === currentInfoTab ? " active" : "") +
      '" data-info-tab="' +
      t.key +
      '" style="--accent:' +
      t.accent +
      '">' +
      t.label +
      "</button>"
  ).join("");
}
function applyInfoActiveTab() {
  $("infoGroups").dataset.active = currentInfoTab;
}

/* вид блока: «chart» - график + расчёт «с уровня - до уровня» (по умолчанию), «table» - прежние полные таблицы */
const INFO_VIEW_KEY = "gameHelperInfoView";
let currentInfoView = "chart";
try {
  if (localStorage.getItem(INFO_VIEW_KEY) === "table") currentInfoView = "table";
} catch {}

/* описание блоков: данные, подписи и сколько уровней уже получено по калькулятору */
function infoGroupsData(p) {
  return [
    {
      key: "talents",
      title: "Таланты",
      color: "#ffb74d",
      rows: TALENT_LEVELS,
      reached: p.talents,
      step: "Урон",
      need: "Нужно нанести урона",
      gen: "урона"
    },
    {
      key: "pda",
      title: "Опыт ПДА",
      color: "#9fdc9f",
      rows: PDA_LEVELS,
      /* уровня ПДА нет в калькуляторе - берём тот, что посетитель ввёл в «С уровня» на этой вкладке */
      reached: readPlanFrom("pda", PDA_LEVELS.length),
      step: "Опыт",
      need: "Нужно опыта",
      gen: "опыта",
      notes: PDA_LEVEL_NOTES
    },
    {
      key: "char",
      title: "Опыт персонажа",
      color: "#54bfff",
      rows: CHAR_LEVELS,
      reached: p.level,
      step: "Опыт",
      need: "Нужно опыта",
      gen: "опыта"
    },
    {
      key: "t21",
      title: "Мастерство «21»",
      color: "#c792ea",
      rows: T21_LEVELS,
      /* мастерства тоже нет в калькуляторе - как у ПДА, берём «С уровня» с этой вкладки */
      reached: readPlanFrom("t21", T21_LEVELS.length),
      step: "Мастерство",
      need: "Нужно мастерства",
      gen: "мастерства"
    }
  ];
}

/* единица оси Y по максимуму графика: подписи - числа (5, 10, 14,5), единица («млн», «тыс.») - одна, над осью */
function axisUnit(max) {
  if (max >= 1e6) return { div: 1e6, name: "млн" };
  if (max >= 1e4) return { div: 1e3, name: "тыс." };
  return { div: 1, name: "" };
}
function fmtAxis(v, u) {
  return (Math.round((v / u.div) * 10) / 10).toLocaleString("ru-RU");
}
/* «красивый» шаг сетки: 1, 2, 2,5 или 5 × 10^n, примерно 4-5 линий */
function niceStep(max) {
  const raw = max / 4.5,
    p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw);
}
/* уровень, который показывает подсказка графика сразу: следующий после полученного, иначе 10-й */
function chartDefaultLevel(g) {
  const n = g.rows.length;
  return g.reached ? Math.min(n, g.reached + 1) : Math.min(n, 10);
}
/* координаты точки уровня в процентах от области графика */
function chartPos(g, lvl) {
  const n = g.rows.length,
    max = g.rows[n - 1][2];
  return { x: ((lvl - 1) / (n - 1)) * 100, y: 100 - (g.rows[lvl - 1][2] / max) * 100 };
}
function chartTipMarkup(g, lvl) {
  const r = g.rows[lvl - 1],
    from = g.reached ? g.rows[g.reached - 1][2] : 0;
  return (
    "<b>" +
    lvl +
    " уровень</b><span>" +
    g.step +
    ": <em>" +
    fmt(r[1]) +
    "</em></span><span>Всего: <em>" +
    fmt(r[2]) +
    "</em></span>" +
    (g.reached && lvl > g.reached ? '<span>От вас: <em class="ich-plus">+' + fmt(r[2] - from) + "</em></span>" : "")
  );
}
/* график «всего с начала»: линии в SVG растягиваются по ширине, подписи и точки - HTML поверх, поэтому текст не искажается */
function chartMarkup(g) {
  const rows = g.rows,
    n = rows.length,
    max = rows[n - 1][2],
    st = niceStep(max);
  const pt = r => ((r[0] - 1) / (n - 1)) * 1000 + "," + (1000 - (r[2] / max) * 1000);
  let grid = "",
    ylab = "",
    xlab = "";
  const unit = axisUnit(max);
  let lastV = 0;
  for (let v = 0; v <= max; v += st) {
    const y = 100 - (v / max) * 100;
    grid += '<line x1="0" x2="1000" y1="' + y * 10 + '" y2="' + y * 10 + '"/>';
    /* ноль не подписываем, если есть единица: на его месте, в углу под осью, стоит «млн» / «тыс.» */
    if (v || !unit.name) ylab += '<span style="top:' + y + '%">' + fmtAxis(v, unit) + "</span>";
    lastV = v;
  }
  /* верх кривой выше последней линии сетки - подписываем и его, иначе непонятно, до скольких растёт график */
  if ((max - lastV) / max > 0.12) {
    grid += '<line class="ich-grid-top" x1="0" x2="1000" y1="0" y2="0"/>';
    ylab += '<span class="ich-y-top" style="top:0%">' + fmtAxis(max, unit) + "</span>";
  }
  if (unit.name) ylab += '<span class="ich-unit">' + unit.name + "</span>";
  const xs = n > 60 ? 20 : 10;
  for (let l = xs; l <= n; l += xs) xlab += '<span style="left:' + ((l - 1) / (n - 1)) * 100 + '%">' + l + "</span>";
  const done = g.reached ? rows.slice(0, g.reached) : [];
  const me = g.reached ? chartPos(g, g.reached) : null;
  const sel = chartDefaultLevel(g),
    sp = chartPos(g, sel);
  return (
    '<div class="ich" data-ich="' +
    g.key +
    '"><div class="ich-plot"><div class="ich-y">' +
    ylab +
    '</div><div class="ich-area"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><g class="ich-grid">' +
    grid +
    "</g>" +
    (done.length > 1
      ? '<polygon class="ich-fill" points="0,1000 ' +
        done.map(pt).join(" ") +
        " " +
        pt(done[done.length - 1]).split(",")[0] +
        ',1000"/>'
      : "") +
    '<polyline class="ich-line" points="' +
    rows.map(pt).join(" ") +
    '"/>' +
    (done.length > 1 ? '<polyline class="ich-done" points="' + done.map(pt).join(" ") + '"/>' : "") +
    "</svg>" +
    (me
      ? '<i class="ich-me" style="left:' +
        me.x +
        "%;top:" +
        me.y +
        /* точка у нижнего края (начало кривой) - подпись наверху графика, иначе внизу; пунктир от точки к подписи */
        (me.y > 75
          ? '%"></i><i class="ich-me-line" style="left:' + me.x + "%;top:0;bottom:" + (100 - me.y) + "%"
          : '%"></i><i class="ich-me-line" style="left:' + me.x + "%;top:" + me.y + "%") +
        '"></i><span class="ich-me-lbl' +
        (me.y > 75 ? " ich-me-lbl-top" : "") +
        (me.x > 92 ? " ich-me-lbl-left" : me.x < 6 ? " ich-me-lbl-right" : "") +
        '" style="left:' +
        me.x +
        '%">вы: ' +
        g.reached +
        " ур.</span>"
      : "") +
    '<i class="ich-cursor" style="left:' +
    sp.x +
    '%"></i><i class="ich-dot" style="left:' +
    sp.x +
    "%;top:" +
    sp.y +
    '%"></i><div class="ich-tip' +
    (sp.x > 60 ? " ich-tip-left" : "") +
    (sp.y < 35 ? " ich-tip-low" : "") +
    '" style="left:' +
    sp.x +
    "%;top:" +
    sp.y +
    '%">' +
    chartTipMarkup(g, sel) +
    '</div></div><div class="ich-x">' +
    xlab +
    '</div></div><input type="range" class="ich-range" min="1" max="' +
    n +
    '" value="' +
    sel +
    '" aria-label="Уровень на графике"></div>'
  );
}
/* карточки с ключевыми цифрами под графиком */
function chartCardsMarkup(g) {
  const rows = g.rows,
    n = rows.length,
    last = rows[n - 1][2],
    r = g.reached;
  const card = (label, val) => '<div class="ich-card"><span>' + label + "</span><b>" + val + "</b></div>";
  if (!r)
    return (
      '<div class="ich-cards">' +
      card("Уровней", n) +
      card("Всего " + g.gen + " до " + n + " ур.", fmt(last)) +
      "</div>"
    );
  const cur = rows[r - 1][2],
    goal = Math.min(n, (Math.floor(r / 10) + 1) * 10);
  return (
    '<div class="ich-cards">' +
    card(g.key === "talents" ? "Получено" : "Ваш уровень", g.key === "talents" ? r + " / " + n : r) +
    card("Следующий уровень", r < n ? fmt(rows[r][1]) : "максимум") +
    (goal < n && goal > r ? card("До " + goal + " ур.", fmt(rows[goal - 1][2] - cur)) : "") +
    card("До максимума", r < n ? fmt(last - cur) : "-") +
    "</div>"
  );
}
/* расчёт «с уровня - до уровня»: сколько нужно, чтобы с уровня a (уже есть) подняться до уровня b. */
function planSum(g, a, b) {
  return g.rows[b - 1][2] - g.rows[a - 1][2];
}
/* уровней ПДА и мастерства «21» нет в калькуляторе, поэтому «С уровня» на их вкладках запоминается на этом устройстве */
const PLAN_FROM_KEYS = { pda: "gameHelperInfoPdaFrom", t21: "gameHelperInfoT21From" };
function readPlanFrom(key, n) {
  try {
    const v = Math.round(Number(localStorage.getItem(PLAN_FROM_KEYS[key])));
    return v >= 1 && v <= n ? v : 0;
  } catch {
    return 0;
  }
}
function planMarkup(g) {
  const n = g.rows.length,
    a = g.reached || 1,
    b = n;
  return (
    '<div class="ich-plan" data-plan="' +
    g.key +
    '"><label>С уровня<input type="number" inputmode="numeric" min="1" max="' +
    n +
    '" value="' +
    a +
    '" data-plan-from></label><label>До уровня<input type="number" inputmode="numeric" min="1" max="' +
    n +
    '" value="' +
    b +
    '" data-plan-to></label><div class="ich-plan-res"><span>' +
    g.need +
    "</span><b data-plan-res>" +
    fmt(planSum(g, Math.min(a, b), Math.max(a, b))) +
    "</b></div></div>"
  );
}
function renderInfo() {
  const p = readCalcProgress() || { level: 0, talents: 0 };
  const groups = infoGroupsData(p);
  if (currentInfoView === "table") {
    /* уровни ПДА и мастерства «21» отмечаются по «С уровня» с вкладки «График» - так же, как в графике */
    const pdaReached = readPlanFrom("pda", PDA_LEVELS.length);
    const t21Reached = readPlanFrom("t21", T21_LEVELS.length);
    const talentChunks = chunkRows(TALENT_LEVELS, 3)
      .map(rows => infoTableMarkup(rows, ["Уровень", "Урон", "Всего"], p.talents))
      .join("");
    $("infoGroups").innerHTML =
      infoGroupMarkup(
        "Таланты",
        "#ffb74d",
        infoProgressMarkup(
          TALENT_LEVELS,
          p.talents,
          "урона",
          "Получено: <b>" + p.talents + "</b> из " + TALENT_LEVELS.length
        ) +
          '<div class="info-subcols">' +
          talentChunks +
          "</div>",
        null,
        "talents"
      ) +
      infoGroupMarkup(
        "Опыт ПДА",
        "#9fdc9f",
        infoProgressMarkup(
          PDA_LEVELS,
          pdaReached,
          "опыта",
          "Отмечено: <b>" + pdaReached + "</b> из " + PDA_LEVELS.length
        ) + infoTableMarkup(PDA_LEVELS, ["Уровень", "Опыт", "Всего"], pdaReached),
        PDA_LEVEL_NOTES,
        "pda"
      ) +
      infoGroupMarkup(
        "Опыт персонажа",
        "#54bfff",
        infoProgressMarkup(CHAR_LEVELS, p.level, "опыта", "Ваш уровень: <b>" + p.level + "</b>") +
          infoTableMarkup(CHAR_LEVELS, ["Уровень", "Опыт", "Всего"], p.level),
        null,
        "char"
      ) +
      infoGroupMarkup(
        "Мастерство «21»",
        "#c792ea",
        infoProgressMarkup(
          T21_LEVELS,
          t21Reached,
          "мастерства",
          "Отмечено: <b>" + t21Reached + "</b> из " + T21_LEVELS.length
        ) + infoTableMarkup(T21_LEVELS, ["Уровень", "Очки", "Всего"], t21Reached),
        null,
        "t21"
      );
  } else {
    $("infoGroups").innerHTML = groups
      .map(g => infoGroupMarkup(g.title, g.color, chartMarkup(g) + chartCardsMarkup(g) + planMarkup(g), g.notes, g.key))
      .join("");
  }
  $("infoGroups").dataset.view = currentInfoView;
  $("infoTabs").dataset.view = currentInfoView;
  const note = $("infoProgress");
  if (note) note.innerHTML = infoProgressNoteMarkup(p);
  renderInfoTabs();
  applyInfoActiveTab();
  applyInfoViewButtons();
  const jumpBar = $("infoJumpBar");
  if (jumpBar) jumpBar.hidden = currentInfoView !== "table";
  if (currentInfoView === "table") renderJumpBar();
}
/* «Перейти к уровню» в виде «Таблицы»: блок, номер уровня и кнопка. Талантов 135, у остальных блоков - 50 */
const INFO_JUMP_MAX = {
  talents: TALENT_LEVELS.length,
  pda: PDA_LEVELS.length,
  char: CHAR_LEVELS.length,
  t21: T21_LEVELS.length
};
/* отмеченный уровень блока: у талантов и персонажа - из калькулятора, у ПДА и «21» - из «С уровня» на вкладке «График» */
function infoGroupReached(key, p) {
  if (key === "talents") return p.talents;
  if (key === "char") return p.level;
  return readPlanFrom(key, INFO_JUMP_MAX[key]);
}
function renderJumpBar() {
  const p = readCalcProgress() || { level: 0, talents: 0 };
  const chips = $("infoJumpTabs");
  if (chips)
    chips.innerHTML = INFO_TABS.map(
      t =>
        '<button type="button" class="info-jump-tab' +
        (t.key === currentInfoTab ? " active" : "") +
        '" data-jump-group="' +
        t.key +
        '" style="--accent:' +
        t.accent +
        '" aria-pressed="' +
        (t.key === currentInfoTab) +
        '">' +
        t.label +
        "</button>"
    ).join("");
  const input = $("infoJumpLevel");
  if (input) {
    input.max = INFO_JUMP_MAX[currentInfoTab];
    input.placeholder = currentInfoTab === "talents" ? "73" : "25";
  }
  const hint = $("infoJumpHint");
  if (!hint) return;
  const reached = infoGroupReached(currentInfoTab, p);
  if (reached > 0) {
    const label =
      currentInfoTab === "talents" ? "Получено талантов" : currentInfoTab === "char" ? "Ваш уровень" : "Отмечено";
    hint.innerHTML =
      '<button type="button" class="info-jump-me" data-jump-me="' +
      reached +
      '">' +
      label +
      ": <b>" +
      reached +
      "</b></button>";
  } else {
    hint.innerHTML =
      currentInfoTab === "pda" || currentInfoTab === "t21"
        ? '<span class="info-jump-tip">Поставьте «С уровня» на вкладке «График» - пройденные уровни подсветятся в таблице</span>'
        : '<span class="info-jump-tip">Уровень из <a href="/calculator">калькулятора</a> подсветится в таблице как текущий</span>';
  }
}
/* прокрутка к строке уровня в выбранном блоке и короткая вспышка-рамка */
function jumpToLevel(n) {
  const max = INFO_JUMP_MAX[currentInfoTab] || 1;
  const lvl = Math.max(1, Math.min(max, Math.round(Number(n) || 0)));
  const input = $("infoJumpLevel");
  if (input) input.value = lvl;
  const group = document.querySelector('#infoGroups [data-info-group="' + currentInfoTab + '"]');
  const row = group && group.querySelector('tr[data-lvl="' + lvl + '"]');
  if (!row) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  document.querySelectorAll("#infoGroups tr.info-jump-hit").forEach(r => r.classList.remove("info-jump-hit"));
  row.classList.add("info-jump-hit");
  clearTimeout(jumpToLevel._t);
  jumpToLevel._t = setTimeout(() => row.classList.remove("info-jump-hit"), 2200);
}
/* переключатель вида «График / Таблицы» (кнопки в info.html) */
function applyInfoViewButtons() {
  document.querySelectorAll("[data-info-view]").forEach(b => {
    const on = b.dataset.infoView === currentInfoView;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on);
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-info-view]");
  if (!b || b.dataset.infoView === currentInfoView) return;
  const swap = () => {
    currentInfoView = b.dataset.infoView;
    try {
      localStorage.setItem(INFO_VIEW_KEY, currentInfoView);
    } catch {}
    renderInfo();
  };
  window.__vt ? window.__vt(swap) : swap();
});

/* график: наведение, касание и ползунок двигают подсказку по уровням */
function infoGroupByKey(key) {
  return infoGroupsData(readCalcProgress() || { level: 0, talents: 0 }).find(g => g.key === key);
}
/* hover - только просмотр: подсказка показывает уровень под курсором, ползунок остаётся на месте */
function chartSelect(box, lvl, hover) {
  const g = infoGroupByKey(box.dataset.ich);
  if (!g) return;
  lvl = Math.max(1, Math.min(g.rows.length, lvl));
  const p = chartPos(g, lvl),
    tip = box.querySelector(".ich-tip");
  box.querySelector(".ich-cursor").style.left = p.x + "%";
  const dot = box.querySelector(".ich-dot");
  dot.style.left = p.x + "%";
  dot.style.top = p.y + "%";
  tip.style.left = p.x + "%";
  tip.style.top = p.y + "%";
  tip.classList.toggle("ich-tip-left", p.x > 60);
  tip.classList.toggle("ich-tip-low", p.y < 35);
  tip.innerHTML = chartTipMarkup(g, lvl);
  if (hover) return;
  const range = box.querySelector(".ich-range");
  if (+range.value !== lvl) range.value = lvl;
}
/* линия на графике не ездит за курсором: её ставят нажатием и перетаскивают с зажатой кнопкой (или пальцем) */
let chartDrag = null;
function chartLevelAt(area, x) {
  const rect = area.getBoundingClientRect(),
    n = +area.closest(".ich").querySelector(".ich-range").max;
  return Math.round(1 + ((x - rect.left) / rect.width) * (n - 1));
}
document.addEventListener("pointerdown", e => {
  const area = e.target.closest && e.target.closest(".ich-area");
  if (!area || e.button > 0) return;
  chartDrag = area;
  if (area.setPointerCapture) area.setPointerCapture(e.pointerId);
  chartSelect(area.closest(".ich"), chartLevelAt(area, e.clientX));
});

document.addEventListener("pointermove", e => {
  if (chartDrag) {
    chartSelect(chartDrag.closest(".ich"), chartLevelAt(chartDrag, e.clientX));
    return;
  }
  const area = e.pointerType !== "touch" && e.target.closest && e.target.closest(".ich-area");
  if (area) chartSelect(area.closest(".ich"), chartLevelAt(area, e.clientX), true);
});
document.addEventListener("pointerout", e => {
  const area = !chartDrag && e.target.closest && e.target.closest(".ich-area");
  if (!area || (e.relatedTarget && area.contains(e.relatedTarget))) return;
  const box = area.closest(".ich");
  chartSelect(box, +box.querySelector(".ich-range").value);
});
["pointerup", "pointercancel"].forEach(t =>
  document.addEventListener(t, () => {
    chartDrag = null;
  })
);
document.addEventListener("input", e => {
  if (e.target.classList.contains("ich-range")) {
    chartSelect(e.target.closest(".ich"), +e.target.value);
    return;
  }
  const plan = e.target.closest && e.target.closest("[data-plan]");
  if (!plan) return;
  const g = infoGroupByKey(plan.dataset.plan),
    n = g.rows.length;
  const val = s => Math.max(1, Math.min(n, Math.round(Number(plan.querySelector(s).value) || 1)));
  const a = val("[data-plan-from]"),
    b = val("[data-plan-to]");
  if (PLAN_FROM_KEYS[g.key] && e.target.matches("[data-plan-from]") && e.target.value !== "") {
    try {
      localStorage.setItem(PLAN_FROM_KEYS[g.key], a);
    } catch {}
    /* график и карточки сразу перерисовываются под введённый уровень; поля ввода не трогаем, чтобы не сбить набор */
    const box = plan.closest(".info-group"),
      pg = infoGroupByKey(g.key);
    box.querySelector(".ich").outerHTML = chartMarkup(pg);
    box.querySelector(".ich-cards").outerHTML = chartCardsMarkup(pg);
  }
  plan.querySelector("[data-plan-res]").textContent = fmt(planSum(g, Math.min(a, b), Math.max(a, b)));
});

/* калькулятор открыт в соседней вкладке - таблицы обновляются сразу; при возврате на вкладку тоже */
window.addEventListener &&
  window.addEventListener("storage", e => {
    if (e.key === CALC_STATE_KEY) renderInfo();
  });
window.addEventListener &&
  window.addEventListener("pageshow", e => {
    if (e.persisted) renderInfo();
  });

/* «К текущему уровню»: прокрутка таблицы группы к строке игрока */
document.addEventListener("click", e => {
  const j = e.target.closest("[data-info-jump]");
  if (!j) return;
  const row = j.closest(".info-group") && j.closest(".info-group").querySelector("tr.info-current");
  if (row)
    row.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
});
function setInfoTab(key) {
  if (!INFO_TABS.some(t => t.key === key) || key === currentInfoTab) return;
  currentInfoTab = key;
  try {
    localStorage.setItem(INFO_TAB_KEY, currentInfoTab);
  } catch {}
  /* метка вкладки в адресе - чтобы ссылкой можно было поделиться; запись в истории не добавляется */
  try {
    history.replaceState(history.state, "", location.pathname + location.search + "#" + currentInfoTab);
  } catch {}
  renderInfoTabs();
  applyInfoActiveTab();
  renderJumpBar();
}
document.addEventListener("click", e => {
  const btn = e.target.closest("[data-info-tab]");
  if (!btn) return;
  /* смена вкладки проходит через View Transition, если браузер умеет */
  const swap = () => setInfoTab(btn.dataset.infoTab);
  window.__vt ? window.__vt(swap) : swap();
});
/* переход к уровню: кнопка блока, кнопка «Ваш уровень» и отправка поля */
document.addEventListener("click", e => {
  const grp = e.target.closest("[data-jump-group]");
  if (grp) {
    setInfoTab(grp.dataset.jumpGroup);
    return;
  }
  const me = e.target.closest("[data-jump-me]");
  if (me) {
    const lvl = Number(me.dataset.jumpMe);
    const input = $("infoJumpLevel");
    if (input) input.value = lvl;
    jumpToLevel(lvl);
  }
});
document.addEventListener("submit", e => {
  const form = e.target.closest && e.target.closest("#infoJumpForm");
  if (!form) return;
  e.preventDefault();
  const input = $("infoJumpLevel");
  if (!input) return;
  if (input.value === "" || Number(input.value) < 1) {
    input.focus();
    return;
  }
  jumpToLevel(input.value);
});

renderInfo();

if (INFO_TABS.some(t => t.key === INFO_HASH)) {
  requestAnimationFrame(() => {
    const tabs = $("infoTabs");
    const g = document.querySelector('[data-info-group="' + INFO_HASH + '"]');
    if (g && tabs && !tabs.offsetParent && g.offsetParent) g.scrollIntoView({ block: "start" });
  });
}
