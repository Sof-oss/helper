/* Информация: «Прогресс по уровням» - таланты, персонаж, взлом ПДА и мастерство в картах «21».
   Сверху четыре вида прокачки, слева «Сейчас» и «Цель» с итогом, справа поле: одна клетка - один уровень. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const fmt = n => Math.round(n).toLocaleString("ru-RU");
  const plural = (n, one, few, many) => {
    const d = n % 10,
      h = n % 100;
    return d === 1 && h !== 11 ? one : d > 1 && d < 5 && (h < 12 || h > 14) ? few : many;
  };
  const LEVELS = ["уровень", "уровня", "уровней"];
  const POINTS = ["очко", "очка", "очков"];

  /* base - что есть у новичка: персонаж, взлом и «21» начинаются с 1 уровня, очков талантов сначала нет */
  const TRACKS = [
    {
      key: "talents",
      label: "Таланты",
      color: "#ffb74d",
      rows: TALENT_LEVELS,
      base: 0,
      units: POINTS,
      need: "Нужно нанести урона",
      gain: "урона",
      cell: "За очко",
      pickFrom: "Нажмите, сколько очков у вас сейчас",
      pickTo: "Нажмите, сколько очков хотите набрать",
      next: "Следующее",
      mark: [135, "Всё древо"], // 27 талантов по 5 рангов, дальше очки копятся в запас
      full: "Набраны все очки талантов",
      pace: 200000,
      store: "gameHelperInfoTalentsFrom",
      icon: '<path d="M12 2.6 14.7 8l6 .9-4.3 4.2 1 5.9L12 16.2 6.6 19l1-5.9L3.3 8.9l6-.9z"/>'
    },
    {
      key: "char",
      label: "Персонаж",
      color: "#54bfff",
      rows: CHAR_LEVELS,
      base: 1,
      units: LEVELS,
      need: "Нужно опыта",
      gain: "опыта",
      pace: 3000,
      store: "gameHelperInfoCharFrom",
      icon: '<path d="M12 2.5a6 6 0 0 0-6 6V11a6 6 0 0 0 12 0V8.5a6 6 0 0 0-6-6zM8 8.6h8v1.6a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 10.2z" fill-rule="evenodd"/><path d="M4 21.5c.4-3.6 2.6-5.3 5-5.8l3 2.3 3-2.3c2.4.5 4.6 2.2 5 5.8z"/>'
    },
    {
      key: "pda",
      label: "Взлом ПДА",
      color: "#9fdc9f",
      rows: PDA_LEVELS,
      base: 1,
      units: LEVELS,
      need: "Нужно опыта взлома",
      gain: "опыта",
      store: "gameHelperInfoPdaFrom",
      icon: '<path d="M7 2.5h10A1.5 1.5 0 0 1 18.5 4v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5zM8 5v7.5h8V5zm0 10v1.8h2V15zm3 0v1.8h2V15zm3 0v1.8h2V15zm-6 2.9v1.6h2v-1.6zm3 0v1.6h2v-1.6zm3 0v1.6h2v-1.6z" fill-rule="evenodd"/>'
    },
    {
      key: "t21",
      label: "Карты «21»",
      color: "#c792ea",
      rows: T21_LEVELS,
      base: 1,
      units: LEVELS,
      need: "Нужно мастерства",
      gain: "мастерства",
      pace: 30,
      store: "gameHelperInfoT21From",
      icon: '<path d="M3.2 6.3 10.7 4a1.3 1.3 0 0 1 1.6.9l.3 1-2.4.7a2.9 2.9 0 0 0-2 3.6l2.3 7.6-1.9.6a1.3 1.3 0 0 1-1.6-.9L2.3 7.9a1.3 1.3 0 0 1 .9-1.6z" opacity=".55"/><path d="m11 7.8 8.5.9a1.3 1.3 0 0 1 1.2 1.4l-1.1 10.5a1.3 1.3 0 0 1-1.4 1.2l-8.5-.9a1.3 1.3 0 0 1-1.2-1.4L9.6 9a1.3 1.3 0 0 1 1.4-1.2zm4.3 3.8c-1.6 1.3-2.7 2.2-2.8 3.3-.1 1 .6 1.6 1.3 1.7.4 0 .8-.1 1.1-.3l-.5 1.4 1.8.2-.2-1.5c.3.3.6.5 1 .5.8.1 1.5-.4 1.6-1.3.1-1.1-.9-2.3-2.3-3.9z" fill-rule="evenodd"/>'
    }
  ];
  const DEFAULTS = {
    cell: "За уровень",
    pickFrom: "Нажмите на свой уровень",
    pickTo: "Нажмите на уровень, до которого хотите дойти",
    next: "Следующий",
    last: "Максимум",
    full: "Это последний уровень"
  };
  TRACKS.forEach(t => {
    for (const k in DEFAULTS) t[k] = t[k] || DEFAULTS[k];
    t.max = t.rows.length;
  });
  const trackOf = key => TRACKS.find(t => t.key === key);
  const sum = (t, lvl) => (lvl > 0 ? t.rows[lvl - 1][2] : 0);
  const step = (t, lvl) => t.rows[lvl - 1][1];

  /* память браузера: вкладка, свой уровень и цели */
  const TAB_KEY = "gameHelperInfoTab";
  const GOALS_KEY = "gameHelperInfoGoals";
  const PACE_KEY = "gameHelperInfoPace";
  const CALC_KEY = "gameHelperState";
  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function save(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {}
  }
  const ZP = () => window.ZonePlayers;
  const whole = v => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : 0);

  let tab = "talents",
    mode = "step",
    pick = "to",
    note = "",
    hover = 0,
    asking = false, // открыто поле «ник в игре»
    game = null; // {n, l, t, date} - вы в выгрузке Топ-100

  /* уровень, который сайт знает сам: из выгрузки игры, иначе из калькулятора */
  function known(t) {
    if (t.key !== "talents" && t.key !== "char") return null;
    if (game) {
      const v = t.key === "char" ? game.l : game.t;
      if (v > t.base || t.key === "char") return { v: Math.min(v, t.max), over: Math.max(0, v - t.max), src: "game" };
    }
    try {
      const d = JSON.parse(read(CALC_KEY) || "null");
      const v = !d
        ? 0
        : t.key === "char"
          ? whole(d.level)
          : Object.values(d.talents || {}).reduce((a, r) => a + Math.max(0, Math.min(5, whole(r))), 0);
      if (v > t.base) return { v: Math.min(v, t.max), over: 0, src: "calc" };
    } catch {}
    return null;
  }
  /* своя отметка хранится вместе с тем, что сайт знал в тот момент («40|36»): выгрузка обновилась - верим ей */
  function marked(t, auto) {
    const raw = read(t.store);
    if (raw === null || raw === "") return null;
    const [v, was] = raw.split("|");
    if (was !== undefined && auto && whole(was) !== auto.v) return null;
    const n = whole(v);
    return n >= t.base && n <= t.max ? n : null;
  }
  const MONTHS = "января,февраля,марта,апреля,мая,июня,июля,августа,сентября,октября,ноября,декабря".split(",");
  /* цели и темп: по числу на каждый вид прокачки */
  function memo(key) {
    try {
      return JSON.parse(read(key) || "{}") || {};
    } catch {
      return {};
    }
  }
  const roundGoal = (t, from) => Math.min(t.max, (Math.floor(from / 10) + 1) * 10);
  /* всё, что нужно экрану: откуда, докуда, откуда известно */
  function stateOf(t) {
    const auto = known(t),
      mine = marked(t, auto),
      set = mine !== null || !!auto,
      from = mine !== null ? mine : auto ? auto.v : t.base,
      saved = whole(memo(GOALS_KEY)[t.key]),
      to = saved > from && saved <= t.max ? saved : set ? roundGoal(t, from) : t.max;
    return { auto, mine, set, from, to, over: auto && mine === null ? auto.over : 0, done: from >= t.max };
  }

  /* разметка */
  const svg = (body, cls) => '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + body + "</svg>";
  function tracksMarkup() {
    return TRACKS.map(t => {
      const s = stateOf(t),
        on = t.key === tab,
        part = s.set ? ((s.from - t.base) / (t.max - t.base)) * 100 : 0;
      return (
        '<button type="button" class="lv-track" role="tab" data-info-tab="' +
        t.key +
        '" aria-selected="' +
        on +
        '" tabindex="' +
        (on ? 0 : -1) +
        '" style="--c:' +
        t.color +
        '"><i>' +
        svg(t.icon, "lv-ico") +
        "</i><b>" +
        t.label +
        "</b><span>" +
        (s.set ? "<em>" + s.from + "</em> из " + t.max : t.max + " " + plural(t.max, ...t.units)) +
        '</span><u><u style="width:' +
        part.toFixed(1) +
        '%"></u></u></button>'
      );
    }).join("");
  }
  function endMarkup(t, which, title) {
    return (
      '<div class="lv-end" data-end="' +
      which +
      '"><button type="button" class="lv-end-name" data-pick="' +
      which +
      '">' +
      title +
      '</button><div class="lv-step"><button type="button" data-by="-1" aria-label="' +
      title +
      ': меньше"><i></i></button><input type="number" inputmode="numeric" min="' +
      (which === "from" ? t.base : t.base + 1) +
      '" max="' +
      t.max +
      '" placeholder="?" aria-label="' +
      title +
      ", " +
      t.units[2] +
      '"><button type="button" data-by="1" aria-label="' +
      title +
      ': больше"><i></i></button></div></div>'
    );
  }
  function boardMarkup(t) {
    const un = LEVEL_UNLOCKS[t.key] || {};
    return t.rows
      .map(
        ([n]) =>
          '<button type="button" class="lv-cell' +
          (n % 10 ? "" : " is-ten") +
          (un[n] ? " has-un" : "") +
          '" data-l="' +
          n +
          '" tabindex="-1"' +
          (un[n] ? ' title="' + n + " уровень: " + un[n] + '"' : "") +
          "><b>" +
          n +
          "</b><span></span></button>"
      )
      .join("");
  }
  const MODES = [
    ["step", t => t.cell, t => "сколько " + t.gain + " стоит " + t.units[0]],
    ["sum", () => "С нуля", t => "сколько " + t.gain + " нужно с самого начала"],
    ["left", () => "От меня", t => "сколько " + t.gain + " осталось вам"]
  ];
  function mainMarkup(t) {
    return (
      '<div class="lv-side"><div class="lv-ends">' +
      endMarkup(t, "from", "Сейчас") +
      endMarkup(t, "to", "Цель") +
      '<div class="lv-src" id="lvSrc"></div></div>' +
      '<div class="lv-sum" id="lvSum" role="status"></div><div class="lv-quick" id="lvQuick"></div>' +
      (t.key === "pda"
        ? ""
        : '<div class="lv-pace"><h3>Когда дойдёте</h3><label><input type="text" inputmode="numeric" id="lvPace" maxlength="11" placeholder="' +
          fmt(t.pace) +
          '"><span>' +
          t.gain +
          ' в день</span></label><p id="lvDays" role="status"></p></div>') +
      '<div class="lv-more" id="lvMore"></div></div>' +
      '<div class="lv-board"><div class="lv-head"><p id="lvHint"></p><div class="lv-modes" role="group" aria-label="Что показать в клетках">' +
      MODES.map(
        ([k, name, about]) =>
          '<button type="button" data-mode="' + k + '" title="В клетках: ' + about(t) + '">' + name(t) + "</button>"
      ).join("") +
      '</div></div><div class="lv-grid" id="lvGrid" role="group" aria-label="' +
      t.label +
      ": " +
      t.max +
      " " +
      plural(t.max, ...t.units) +
      '">' +
      boardMarkup(t) +
      "</div></div>"
    );
  }

  /* содержимое под текущее состояние: эти куски одинаково собираются в браузере и при сборке страницы */
  function sumMarkup(t, s, to) {
    if (s.done)
      return (
        "<small>" +
        t.full +
        "</small><strong>" +
        t.max +
        " из " +
        t.max +
        "</strong><p>" +
        (s.over
          ? "И ещё " + s.over + " " + plural(s.over, ...t.units) + " в запасе"
          : "Всего набрано " + t.gain + ": " + fmt(sum(t, t.max))) +
        "</p>"
      );
    const k = to - s.from;
    return (
      "<small>" +
      t.need +
      "</small><strong>" +
      fmt(sum(t, to) - sum(t, s.from)) +
      "</strong><p>" +
      (s.from ? "С " + s.from : "С нуля") +
      " до " +
      to +
      ", это " +
      k +
      " " +
      plural(k, ...t.units) +
      "</p>"
    );
  }
  function quickMarkup(t, s) {
    if (s.done) return "";
    const list = [[s.from + 1, t.next]],
      ten = roundGoal(t, s.from + 1 === roundGoal(t, s.from) ? s.from + 1 : s.from);
    if (ten > s.from + 1 && ten < t.max) list.push([ten, "Ближайший рубеж"]);
    if (t.mark && t.mark[0] > s.from + 1) list.push(t.mark);
    if (t.max > s.from + 1) list.push([t.max, t.last]);
    return list
      .map(
        ([n, name]) =>
          '<button type="button" data-goal="' +
          n +
          '" aria-pressed="' +
          (n === s.to) +
          '"><b>' +
          n +
          "</b><span>" +
          name +
          "</span><em>" +
          fmt(sum(t, n) - sum(t, s.from)) +
          "</em></button>"
      )
      .join("");
  }
  function moreMarkup(t, s, to) {
    let html = "";
    if (t.key === "pda" && !s.done) {
      const need = sum(t, to) - sum(t, s.from);
      html +=
        '<h3>Сколько ПДА взломать, на выбор</h3><ul class="lv-pda">' +
        PDA_GAIN.map(
          ([name, xp, color]) =>
            '<li style="--p:' +
            color +
            '"><b>' +
            fmt(Math.ceil(need / xp)) +
            "</b><span>" +
            name +
            "</span><small>по " +
            xp +
            " опыта</small></li>"
        ).join("") +
        "</ul>";
    }
    const un = LEVEL_UNLOCKS[t.key];
    const open = un ? Object.keys(un).filter(n => n > s.from && n <= to) : [];
    if (open.length)
      html +=
        '<h3>Откроется по пути</h3><ul class="lv-un">' +
        open.map(n => "<li><b>" + n + "</b><span>" + un[n] + "</span></li>").join("") +
        "</ul>";
    return html;
  }
  /* срок при своём темпе: сегодняшний день не считаем, дата - по часам игрока */
  function daysText(t, s, to) {
    const pace = memo(PACE_KEY)[t.key];
    if (s.done) return "Вы уже на вершине";
    if (!pace) return "Впишите свой темп, и появится срок";
    const days = Math.ceil((sum(t, to) - sum(t, s.from)) / pace);
    if (days > 3650) return "Больше десяти лет";
    const d = new Date();
    const year = d.getFullYear();
    d.setDate(d.getDate() + days);
    return (
      "<b>" +
      fmt(days) +
      " " +
      plural(days, "день", "дня", "дней") +
      "</b>, к " +
      d.getDate() +
      " " +
      MONTHS[d.getMonth()] +
      (d.getFullYear() === year ? "" : " " + d.getFullYear() + " года")
    );
  }
  function srcMarkup(t, s) {
    if (t.key !== "talents" && t.key !== "char") return "";
    const esc = ZP() ? ZP().esc : String;
    if (asking)
      return (
        '<div class="lv-nick"><input type="text" id="lvNick" placeholder="Ваш ник в игре" aria-label="Ваш ник в игре" maxlength="60"></div>' +
        (game ? '<button type="button" data-me="forget">Это не я</button>' : "") +
        '<button type="button" data-me="close">Отмена</button>'
      );
    const who = game ? esc(game.n) + ", " : "";
    if (s.auto && s.mine !== null && s.mine !== s.auto.v)
      return (
        "<span>" +
        (s.auto.src === "game" ? who + "в игре " : "В калькуляторе ") +
        (s.auto.v + s.auto.over) +
        '</span><button type="button" data-me="back">Вернуть</button>'
      );
    if (s.auto && s.auto.src === "game")
      return (
        "<span>" + who + "данные игры на " + game.date + '</span><button type="button" data-me="ask">Сменить</button>'
      );
    return (
      (s.auto ? "<span>Взято из калькулятора</span>" : "") +
      (ZP() || typeof location === "undefined"
        ? '<button type="button" data-me="ask">Подставить из игры по нику</button>'
        : "")
    );
  }
  function hintText(t, s) {
    if (note) return note;
    if (pick === "from") return t.pickFrom;
    return s.done ? "Все " + t.max + " " + plural(t.max, ...t.units) + " пройдены" : t.pickTo;
  }
  function cellText(t, s, n) {
    if (mode === "left") return n <= s.from ? "" : fmt(sum(t, n) - sum(t, s.from));
    const v = mode === "sum" ? sum(t, n) : step(t, n);
    return v ? fmt(v) : "старт";
  }

  /* сборка страницы (build.js): готовый HTML первой вкладки без памяти браузера */
  const root = $("levelsRoot");
  if (!root) return;
  const shell = () =>
    '<div class="lv"><div class="lv-tracks" id="lvTracks" role="tablist" aria-label="Что прокачиваем">' +
    tracksMarkup() +
    '</div><div class="lv-main" id="lvMain" data-track="' +
    tab +
    '" style="--c:' +
    trackOf(tab).color +
    '">' +
    mainMarkup(trackOf(tab)) +
    "</div></div>";
  if (typeof location === "undefined") {
    const t = trackOf(tab),
      s = stateOf(t);
    root.innerHTML = shell()
      .replace('id="lvSrc">', m => m + srcMarkup(t, s))
      .replace('id="lvSum" role="status">', m => m + sumMarkup(t, s, s.to))
      .replace('id="lvQuick">', m => m + quickMarkup(t, s))
      .replace('id="lvHint">', m => m + t.pickFrom)
      .replace(/data-l="(\d+)"([^>]*)><b>\d+<\/b><span>/g, (m, n) => m + cellText(t, s, +n));
    return;
  }

  /* браузер */
  {
    const hash = location.hash.slice(1),
      saved = read(TAB_KEY);
    /* ссылка /info#talents, #char, #pda, #t21 важнее запомненной вкладки */
    tab = trackOf(hash) ? hash : trackOf(saved) ? saved : tab;
  }
  let shown = {};
  /* перерисовываем только то, что изменилось; фокус с клавиатуры остаётся на той же по счёту кнопке */
  function put(id, html) {
    const el = $(id);
    if (shown[id] === html) return;
    shown[id] = html;
    const held = [...el.querySelectorAll("button")].indexOf(document.activeElement);
    el.innerHTML = html;
    const again = held < 0 ? null : el.querySelectorAll("button")[held];
    if (again) again.focus({ preventScroll: true });
  }
  function paint() {
    const t = trackOf(tab),
      s = stateOf(t),
      to = hover > s.from && !s.done ? hover : s.to;
    if (!s.set && mode === "left") mode = "step";
    put("lvTracks", tracksMarkup());
    put("lvSum", sumMarkup(t, s, to));
    put("lvQuick", quickMarkup(t, s));
    put("lvMore", moreMarkup(t, s, to));
    if ($("lvDays")) put("lvDays", daysText(t, s, to));
    put("lvHint", hintText(t, s));
    put("lvSrc", srcMarkup(t, s));
    root.querySelectorAll(".lv-end").forEach(box => {
      const which = box.dataset.end,
        from = which === "from",
        v = from ? (s.set ? s.from : null) : s.done ? t.max : s.to,
        input = box.querySelector("input");
      box.classList.toggle("is-on", which === pick);
      box.querySelector("[data-pick]").setAttribute("aria-pressed", which === pick);
      if (document.activeElement !== input || input.dataset.sync) input.value = v === null ? "" : v;
      delete input.dataset.sync;
      const [less, more] = box.querySelectorAll("[data-by]");
      less.disabled = from ? !s.set || s.from <= t.base : s.done || s.to <= s.from + 1;
      more.disabled = from ? s.from >= t.max : s.done || s.to >= t.max;
    });
    root.querySelectorAll("[data-mode]").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.mode === mode);
      b.hidden = b.dataset.mode === "left" && !s.set;
    });
    $("lvGrid").dataset.mode = mode;
    const focus = s.set ? s.from || 1 : 1,
      held = document.activeElement;
    root.querySelectorAll(".lv-cell").forEach(c => {
      const n = +c.dataset.l,
        me = s.set && n === s.from,
        goal = !s.done && n === to;
      c.classList.toggle("is-done", s.set && n < s.from);
      c.classList.toggle("is-me", me);
      c.classList.toggle("is-way", s.set && n > s.from && n < to);
      c.classList.toggle("is-goal", goal);
      c.tabIndex = held === c || (n === focus && !(held && held.classList.contains("lv-cell"))) ? 0 : -1;
      const text = me ? "вы" : cellText(t, s, n),
        span = c.lastChild;
      if (span.textContent !== text) span.textContent = text;
      c.setAttribute(
        "aria-label",
        n +
          " " +
          plural(n, ...t.units) +
          (me ? ", вы здесь" : n === s.to ? ", цель" : "") +
          ": " +
          fmt(step(t, n)) +
          " " +
          t.gain +
          ", с нуля " +
          fmt(sum(t, n))
      );
    });
  }
  function draw() {
    const t = trackOf(tab);
    hover = 0;
    note = "";
    pick = stateOf(t).set ? "to" : "from";
    /* сами блоки остаются на месте, меняется их содержимое: по ним наводится тур и переход между вкладками */
    if (!$("lvMain")) root.innerHTML = shell();
    const main = $("lvMain");
    main.dataset.track = tab;
    main.style.setProperty("--c", t.color);
    main.innerHTML = mainMarkup(t);
    shown = {};
    const pace = $("lvPace"),
      mine = memo(PACE_KEY)[tab];
    if (pace && mine) pace.value = fmt(mine);
    paint();
  }

  function setFrom(n, keepPick) {
    const t = trackOf(tab),
      auto = known(t);
    n = Math.max(t.base, Math.min(t.max, n));
    save(t.store, auto && auto.v === n ? null : auto ? n + "|" + auto.v : String(n));
    note = "";
    if (!keepPick) pick = "to";
    paint();
  }
  function setTo(n) {
    const t = trackOf(tab),
      s = stateOf(t),
      g = memo(GOALS_KEY);
    if (n <= s.from) {
      note = "Это уже пройдено. Чтобы изменить свой уровень, нажмите «Сейчас»";
      if (t.key === "talents") note = "Эти очки уже есть. Чтобы изменить своё число, нажмите «Сейчас»";
      paint();
      return;
    }
    g[t.key] = Math.min(t.max, n);
    save(GOALS_KEY, JSON.stringify(g));
    note = "";
    paint();
  }
  function openTab(key) {
    if (!trackOf(key) || key === tab) return;
    const swap = () => {
      const held = document.activeElement.classList.contains("lv-track");
      tab = key;
      asking = false;
      save(TAB_KEY, tab);
      /* вкладка в адресе - чтобы ссылкой можно было поделиться; запись в истории не добавляется */
      try {
        history.replaceState(history.state, "", location.pathname + location.search + "#" + tab);
      } catch {}
      draw();
      if (held) root.querySelector('.lv-track[aria-selected="true"]').focus({ preventScroll: true });
    };
    window.__vt ? window.__vt(swap) : swap();
  }

  /* ваш персонаж в ночной выгрузке: «Моё место» с главной или ник, указанный здесь */
  let meRun = 0;
  function loadMe() {
    const me = ZP() && ZP().getMe(),
      run = ++meRun;
    if (!me) {
      game = null;
      paint();
      return;
    }
    ZP()
      .load()
      .then(d => {
        if (run !== meRun) return;
        const p = d.players[me.id || (d.idByNick && d.idByNick[me.n])],
          day = /^(\d\d)\.(\d\d)\./.exec(d.updated || "");
        game = p
          ? {
              n: p.n.replace(/\s+/g, " ").trim(),
              l: whole(p.l),
              t: whole(p.v && p.v[d.metrics.indexOf("talents")]),
              date: day ? +day[1] + " " + MONTHS[+day[2] - 1] : "сегодня"
            }
          : null;
        if (pick === "from" && !note && stateOf(trackOf(tab)).set) pick = "to";
        paint();
      })
      .catch(() => {});
  }
  function onMe(what) {
    const t = trackOf(tab);
    if (what === "back") {
      save(t.store, null);
      paint();
      return;
    }
    asking = what === "ask";
    if (what === "forget") ZP().setMe(null);
    paint();
    if (!asking) return;
    const input = $("lvNick");
    ZP().picker(input, me => {
      asking = false;
      save("gameHelperInfoTalentsFrom", null);
      save("gameHelperInfoCharFrom", null);
      ZP().setMe(me);
    });
    input.focus();
  }

  root.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    hover = 0;
    if (d.infoTab) openTab(d.infoTab);
    else if (d.l) pick === "from" ? setFrom(+d.l) : setTo(+d.l);
    else if (d.goal) setTo(+d.goal);
    else if (d.me) onMe(d.me);
    else if (d.pick || d.mode) {
      note = "";
      if (d.pick) pick = d.pick;
      else mode = d.mode;
      paint();
    } else if (d.by) {
      const s = stateOf(trackOf(tab)),
        which = b.closest(".lv-end").dataset.end;
      which === "from" ? setFrom(s.from + +d.by, true) : setTo(s.to + +d.by);
    }
  });
  /* поля «Сейчас» и «Цель»: считаем на каждый ввод, неверное число исправляем, когда из поля вышли */
  root.addEventListener("input", e => {
    if (e.target.id === "lvPace") {
      const all = memo(PACE_KEY);
      all[tab] = whole(e.target.value.replace(/\D/g, ""));
      save(PACE_KEY, JSON.stringify(all));
      paint();
      return;
    }
    const box = e.target.closest(".lv-end");
    if (!box || e.target.value === "") return;
    const n = whole(e.target.value),
      t = trackOf(tab);
    if (box.dataset.end === "from") {
      if (n >= t.base && n <= t.max) setFrom(n, true);
    } else if (n > stateOf(t).from && n <= t.max) setTo(n);
  });
  root.addEventListener("focusin", e => {
    const box = e.target.closest(".lv-end");
    if (!box || e.target.tagName !== "INPUT") return;
    pick = box.dataset.end;
    note = "";
    paint();
    e.target.select();
  });
  root.addEventListener("change", e => {
    if (e.target.id === "lvPace") {
      const v = memo(PACE_KEY)[tab];
      e.target.value = v ? fmt(v) : "";
      return;
    }
    const box = e.target.closest(".lv-end");
    if (!box) return;
    const n = whole(e.target.value),
      t = trackOf(tab);
    e.target.dataset.sync = "1";
    if (e.target.value === "") {
      if (box.dataset.end === "from") save(t.store, null);
      paint();
    } else if (box.dataset.end === "from") setFrom(n, true);
    else setTo(Math.max(stateOf(t).from + 1, Math.min(t.max, n)));
  });
  /* мышь над клеткой: итог показывает её, как будто это цель */
  const canHover = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const look = e => {
    const c = e.type === "pointerover" && e.target.closest(".lv-cell"),
      n = canHover && pick === "to" && c ? +c.dataset.l : 0;
    if (n === hover || (!n && e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".lv-cell")))
      return;
    hover = n;
    paint();
  };
  root.addEventListener("pointerover", look);
  root.addEventListener("pointerout", look);
  /* стрелки по клеткам; виды прокачки листает общий обработчик вкладок в nav.js */
  root.addEventListener("keydown", e => {
    const a = document.activeElement,
      key = e.key;
    if (a.id === "lvNick" && key === "Escape") return onMe("close");
    if (!a.classList.contains("lv-cell")) return;
    const cols = getComputedStyle($("lvGrid")).gridTemplateColumns.split(" ").length,
      by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[key];
    const cells = $("lvGrid").children,
      to = key === "Home" ? 0 : key === "End" ? cells.length - 1 : by ? +a.dataset.l - 1 + by : -1;
    if (!cells[to]) return;
    e.preventDefault();
    a.tabIndex = -1;
    cells[to].tabIndex = 0;
    cells[to].focus();
  });

  document.addEventListener("zone:me", loadMe);
  /* калькулятор открыт в соседней вкладке - его уровень подставится сразу; при возврате на страницу тоже */
  window.addEventListener("storage", e => {
    if (e.key === CALC_KEY) paint();
  });
  window.addEventListener("pageshow", e => {
    if (e.persisted) paint();
  });
  draw();
  loadMe();
})();
