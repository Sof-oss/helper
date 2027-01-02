/* вкладка «Задания» на странице «Информация»: лист «Распоряжение», как в игре. */
(function () {
  "use strict";
  const D = window.TASKS_DATA,
    L = D.locations.map(l => l.replace(/"([^"]*)"/g, "«$1»")),
    N = D.stages.length;
  const SEC_KEY = "gameHelperInfoSection";
  /* фотографии локаций: assets/loc-<ключ>.webp, по порядку TASKS_DATA.locations */
  const LOC_IMG = ["outskirts", "swamps", "dump", "north", "bar"];
  /* наклон фотографий, градусы */
  const TILT = [-2.2, 1.4, -1, 2, -1.6];
  /* иконки ресурсов из игры: файл, ширина, высота, название для чтения вслух */
  const ICON = {
    exp: ["xp", 256, 296, "опыта"],
    bullets: ["common_currency-BGqetmZE", 83, 96, "пуль"],
    rep: ["reputation-DqOMMtrl", 96, 92, "репутации"],
    tokens: ["rare_currency-D0tYVDkc", 81, 96, "жетонов"],
    energy: ["energy-5drpfC6V", 52, 96, "энергии"]
  };
  const GAINS = ["exp", "bullets", "rep"],
    GAINS_ALL = GAINS.concat("tokens");
  const DRINK_ENERGY = 100,
    DRINK_PRICE = 15;

  const n0 = v => v.toLocaleString("ru-RU");
  const plural = (n, a, b, c) => {
    const m10 = n % 10,
      m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c;
  };
  const times = n => n0(n) + " " + plural(n, "раз", "раза", "раз");
  const ico = k =>
    `<img class="tq-ico" src="assets/${ICON[k][0]}.webp" alt="${ICON[k][3]}" width="${ICON[k][1]}" height="${ICON[k][2]}" decoding="async">`;
  /* ряд наград: value(ключ) - сколько */
  const gains = (keys, value) => keys.map(k => `<span class="tq-gain">${n0(value(k))}${ico(k)}</span>`).join("");
  const stageName = (s, i) => (s.name && s.name[i]) || "Задание " + s.n;

  /* выбранная локация и энергия; ключи хранения прежние, чтобы у игроков не пропал выбор */
  const CALC_KEY = "gameHelperEnergyCalc",
    OPEN_KEY = "gameHelperTasksLoc";
  const state = { loc: 0, energy: DRINK_ENERGY };
  const isLoc = v => Number.isInteger(v) && v >= 0 && v < L.length;
  try {
    const c = JSON.parse(localStorage.getItem(CALC_KEY) || "null"),
      opened = localStorage.getItem(OPEN_KEY);
    if (c && isLoc(c.loc)) state.loc = c.loc;
    else if (opened !== null && isLoc(Number(opened))) state.loc = Number(opened);
    if (c && Number.isFinite(c.energy) && c.energy >= 0) state.energy = Math.floor(c.energy);
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(CALC_KEY, JSON.stringify(state));
    } catch {}
  };

  /* что даст энергия e на локации i: полные прохождения с бонусом, остаток - по заданиям по порядку */
  function energyYield(i, e) {
    const cost = D.total.energy[i],
      runs = Math.floor(e / cost),
      out = { runs: runs, left: e - runs * cost, tokens: runs * D.reward.tokens[i], done: D.stages.map(() => 0) };
    GAINS.forEach(k => (out[k] = runs * D.total[k][i]));
    for (let j = 0; j < N; j++) {
      const s = D.stages[j],
        k = Math.min(s.reps[i], Math.floor(out.left / s.energy[i]));
      GAINS.forEach(r => (out[r] += k * s[r][i]));
      out.left -= k * s.energy[i];
      out.done[j] = k;
      if (k < s.reps[i]) break;
    }
    /* энергии хватило ровно на прохождение: лист показываем закрытым, а не пустым */
    out.whole = runs > 0 && !out.done[0];
    if (out.whole) out.done = D.stages.map(s => s.reps[i]);
    return out;
  }
  /* задание, на котором закончится энергия */
  const currentStage = y => {
    const j = y.done.findIndex((k, x) => k < D.stages[x].reps[state.loc]);
    return j < 0 ? N - 1 : j;
  };

  /* линии «от руки»: случайные, но одинаковые при каждой отрисовке */
  const jitter = seed => {
    let s = seed;
    return a => {
      s = (s * 16807) % 2147483647;
      return ((s - 1) / 2147483646 - 0.5) * a;
    };
  };
  const pt = (x, y) => x.toFixed(1) + " " + y.toFixed(1);
  /* квадратик повтора: пустой или заштрихованный */
  function box(on, seed) {
    const j = jitter(seed * 97 + 13),
      p = (x, y, a) => pt(x + j(a), y + j(a));
    let frame = "",
      hatch = "";
    for (let k = 0; k < 2; k++) frame += `M${p(2, 2, 1.6)}L${p(22, 2, 1.6)}L${p(22, 16, 1.6)}L${p(2, 16, 1.6)}Z`;
    for (let x = -6.6; on && x < 21; x += 3.4) {
      const x1 = Math.max(2, x),
        x2 = Math.min(22, x + 12.6);
      hatch += `M${p(x1, 16 - (x1 - x) * 1.1, 1)}L${p(x2, 16 - (x2 - x) * 1.1, 1)}`;
    }
    return `<svg viewBox="0 0 24 18" aria-hidden="true"><path d="${frame}"/>${hatch ? `<path class="tq-hatch" d="${hatch}"/>` : ""}</svg>`;
  }
  const OVAL =
    '<svg class="tq-oval" viewBox="0 0 330 150" preserveAspectRatio="none" aria-hidden="true"><path d="M22 84C10 34 92 8 176 9c86 1 146 26 144 66-2 44-82 66-164 65C78 139 14 118 14 74 14 36 84 14 168 15"/><path d="M30 92C24 44 100 14 180 15c78 1 132 26 131 62-1 40-74 58-150 57C92 133 32 116 30 80"/></svg>';

  /* открытое задание (номер по порядку с нуля, -1 - все свёрнуты) и сколько повторов было закрыто на листе */
  let open = currentStage(energyYield(state.loc, state.energy)),
    drawn = null;

  function photosMarkup() {
    return L.map(
      (l, i) =>
        `<button type="button" class="tq-photo" data-tq-loc="${i}" aria-pressed="${i === state.loc}" style="--tilt:${TILT[i % TILT.length]}deg${LOC_IMG[i] ? `;--loc-img:url(assets/loc-${LOC_IMG[i]}.webp)` : ""}"><span class="tq-pic"></span><span class="tq-cap">${l}</span></button>`
    ).join("");
  }
  function stageMarkup(s, j, y) {
    const i = state.loc,
      reps = s.reps[i],
      k = y.done[j],
      full = k === reps,
      on = open === j;
    const cls = [full ? "done" : "", full && drawn && drawn[j] < reps ? "fresh" : "", on ? "on" : ""];
    const boxes = Array.from({ length: reps }, (_, x) => box(x < k, (j + 1) * 20 + x)).join("");
    return `<li class="${cls.filter(Boolean).join(" ")}"><button type="button" data-tq-stage="${j}" aria-expanded="${on}">
<span class="tq-name"><span>${s.n}. ${stageName(s, i)}</span></span>
<span class="tq-boxes" role="img" aria-label="Повторить ${times(reps)}, энергии хватит на ${k}">${boxes}</span>
<span class="tq-cost">-${n0(s.energy[i])}${ico("energy")}</span></button>${
      on
        ? `<div class="tq-more"><span><i>За один раз:</i>${gains(GAINS, r => s[r][i])}</span><span><i>За все ${times(reps)}:</i>${gains(GAINS, r => s[r][i] * reps)}</span></div>`
        : ""
    }</li>`;
  }
  /* сколько энергетиков купить, чтобы потратить столько энергии, и сколько это стоит */
  function drinksMarkup(e) {
    const drinks = Math.ceil(e / DRINK_ENERGY),
      price = drinks * DRINK_PRICE;
    return `<div class="tq-drinks"><img src="assets/energy-drink.webp" alt="" width="103" height="180" decoding="async">
<div><p>Чтобы потратить ${n0(e)} энергии:</p><b>${n0(drinks)} ${plural(drinks, "энергетик", "энергетика", "энергетиков")}</b><span class="tq-gain">${n0(price)}${ico("tokens")}</span></div></div>`;
  }
  function resultMarkup(y) {
    const e = state.energy,
      first = D.stages[0].energy[state.loc];
    if (!e) return '<p class="tq-hint">Впишите свою энергию - и увидите, какие задания успеете закрыть.</p>';
    const few = e < first,
      runs = y.runs ? `<p class="tq-hint">Локация пройдена ${times(y.runs)}.</p>` : "";
    return `${
      few
        ? `<p class="tq-hint">Мало: первое задание стоит <b>${n0(first)}</b> энергии за раз.</p>`
        : `<p class="tq-sub">Получите:</p><div class="tq-gains">${gains(y.tokens ? GAINS_ALL : GAINS, k => y[k])}</div>${runs}`
    }${drinksMarkup(e)}`;
  }
  function totalsMarkup() {
    const i = state.loc,
      total = k => (k === "tokens" ? D.reward.tokens[i] : D.total[k][i]);
    return `<div><b>Бонус, когда закрыты все ${N} ${plural(N, "задание", "задания", "заданий")}</b><span class="tq-gains">${gains(GAINS_ALL, k => D.reward[k][i])}</span></div>
<div><b>Всего за локацию вместе с бонусом</b><span class="tq-gains">${gains(GAINS_ALL, total)}<span class="tq-gain tq-red">-${n0(D.total.energy[i])}${ico("energy")}</span></span></div>`;
  }
  /* ширина колонки квадратиков - по самому длинному заданию локации */
  const maxReps = () => Math.max(...D.stages.map(s => s.reps[state.loc]));
  const titleText = () => "Распоряжение: " + L[state.loc];
  /* число с пробелами между разрядами - для поля ввода (ui.js форматирует его и при наборе) */
  const grp = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  /* поле шириной в число: чернила подчёркивают только его */
  const inputWidth = text => Math.max(3, text.length) * 0.46 + 0.5 + "em";

  const root = document.getElementById("tasksRoot");
  function renderTasks() {
    const y = energyYield(state.loc, state.energy),
      energy = grp(state.energy);
    root.innerHTML = `<div class="tq"><div class="tq-photos" role="group" aria-label="Локация">${photosMarkup()}</div>
<div class="tq-frame"><div class="tq-sheet"><h3 class="tq-title" id="tqTitle">${titleText()}</h3>
<div class="tq-main" id="tqMain" style="--reps:${maxReps()}"><div class="tq-cols"><span>нажмите на задание - <br>увидите награду</span><span aria-hidden="true">сколько раз <br>повторить</span><span aria-hidden="true">энергии <br>за раз</span></div>
<ol id="tqList" aria-labelledby="tqTitle">${D.stages.map((s, j) => stageMarkup(s, j, y)).join("")}</ol></div>
<div class="tq-side"><div class="tq-energy">${OVAL}<label for="tqEnergy">У меня энергии:</label><span><input type="text" id="tqEnergy" inputmode="numeric" autocomplete="off" maxlength="9" data-group-digits style="width:${inputWidth(energy)}" value="${energy}">${ico("energy")}</span></div>
<div id="tqResult" aria-live="polite">${resultMarkup(y)}</div></div>
<div class="tq-totals" id="tqTotals">${totalsMarkup()}</div></div></div></div>`;
    drawn = y.done;
  }
  function update() {
    const y = energyYield(state.loc, state.energy);
    document.getElementById("tqList").innerHTML = D.stages.map((s, j) => stageMarkup(s, j, y)).join("");
    document.getElementById("tqResult").innerHTML = resultMarkup(y);
    drawn = y.done;
  }
  /* на телефоне фотографии листаются вбок: выбранная всегда на виду */
  function showPhoto(smooth) {
    const photo = root.querySelector('.tq-photo[aria-pressed="true"]'),
      row = photo.parentElement;
    row.scrollTo({
      left: photo.offsetLeft - (row.clientWidth - photo.offsetWidth) / 2,
      behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto"
    });
  }
  function setLoc(i) {
    if (i === state.loc) return;
    state.loc = i;
    save();
    root.querySelectorAll("[data-tq-loc]").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.tqLoc) === i));
    document.getElementById("tqTitle").textContent = titleText();
    document.getElementById("tqTotals").innerHTML = totalsMarkup();
    document.getElementById("tqMain").style.setProperty("--reps", maxReps());
    open = currentStage(energyYield(i, state.energy));
    drawn = null;
    update();
    showPhoto(true);
  }
  document.addEventListener("input", e => {
    if (e.target.id !== "tqEnergy") return;
    state.energy = Number(e.target.value.replace(/\D/g, ""));
    e.target.style.width = inputWidth(e.target.value);
    save();
    update();
  });
  document.addEventListener("click", e => {
    const photo = e.target.closest("[data-tq-loc]");
    if (photo) return setLoc(Number(photo.dataset.tqLoc));
    const row = e.target.closest("[data-tq-stage]");
    if (!row) return;
    const j = Number(row.dataset.tqStage);
    open = open === j ? -1 : j;
    update();
    /* список перерисован - возвращаем фокус на нажатое задание */
    root.querySelector('[data-tq-stage="' + j + '"]').focus({ preventScroll: true });
  });

  /* переключатель разделов «Прогресс по уровням» / «Задания» / «Боссы» / «Карта Зоны». */
  const SECTIONS = {
    /* h1 - свой у каждого раздела (те же тексты подставляет build.js в info-tasks.html, info-bosses.html и info-map.html) */
    levels: { url: "/info", title: "Сердце Зоны - Информация", h1: "Прогресс по уровням" },
    tasks: {
      url: "/info-tasks",
      title: "Сердце Зоны - Задания: награды локаций и калькулятор энергии",
      h1: "Задания: награды локаций"
    },
    bosses: {
      url: "/info-bosses",
      title: "Сердце Зоны - Боссы: здоровье, ключи и награды",
      h1: "Боссы: здоровье и награды"
    },
    map: {
      url: "/info-map",
      title: "Сердце Зоны - Карта Зоны: боссы, тайники, аномалии и время в пути",
      h1: "Карта Зоны"
    }
  };
  const hasLoc = typeof location !== "undefined";
  function secFromPath() {
    const p = hasLoc ? location.pathname.replace(/\.html$/, "").replace(/\/+$/, "") : "";
    return p.endsWith("/info-tasks")
      ? "tasks"
      : p.endsWith("/info-bosses")
        ? "bosses"
        : p.endsWith("/info-map")
          ? "map"
          : "levels";
  }
  /* Карта Зоны весит больше остальных разделов вместе: в /info-map её скрипты стоят на странице, в остальных build.js
     их убирает, и они загружаются при первом открытии вкладки. Версии файлов (?v=) тоже подставляет build.js */
  const MAP_SCRIPTS = ["/map-data.js", "/map-scene.js", "/zone-map-core.js", "/info-map.js"];
  function loadMapSection() {
    const root = document.getElementById("mapRoot");
    if (!root || root.dataset.asked || document.querySelector('script[src*="info-map.js"]')) return;
    root.dataset.asked = "1";
    root.textContent = "Загружаю карту";
    MAP_SCRIPTS.forEach(src => {
      const s = document.createElement("script");
      s.src = src;
      /* грузятся вместе, выполняются по порядку */
      s.async = false;
      s.onerror = () => {
        root.textContent = "Карта не загрузилась. Проверьте связь и обновите страницу.";
      };
      document.head.append(s);
    });
  }
  function setSection(k) {
    if (k === "map" && hasLoc) loadMapSection();
    document.querySelectorAll("[data-section]").forEach(b => {
      const on = b.dataset.section === k;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on);
      b.tabIndex = on ? 0 : -1;
    });
    const h1 = document.getElementById("infoTitle");
    if (h1) h1.textContent = SECTIONS[k].h1;
    document.querySelectorAll("[data-section-panel]").forEach(p => {
      p.hidden = p.dataset.sectionPanel !== k;
    });
    if (!hasLoc) return;
    document.title = SECTIONS[k].title;
    /* пункт меню «Информация» ведёт в открытый сейчас раздел (как и после перезагрузки, см. nav.js) */
    document.querySelectorAll(".main-nav a, .tabbar-more a").forEach(a => {
      if (/^\/info(-tasks|-bosses|-map)?$/.test(a.getAttribute("href") || "")) a.setAttribute("href", SECTIONS[k].url);
    });
    const c = document.querySelector('link[rel="canonical"]');
    if (c) c.href = location.origin + SECTIONS[k].url;
    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("zone:info-section", { detail: k }));
    }
  }
  document.addEventListener("click", e => {
    const s = e.target.closest("[data-section]");
    if (!s) return;
    const k = s.dataset.section;
    if (!SECTIONS[k] || k === secFromPath()) return;
    /* смена раздела - сразу, без View Transition: снимок сцены во весь экран закрывал собой строку разделов */
    const swap = () => {
      setSection(k);
      try {
        history.pushState({ infoSection: k }, "", SECTIONS[k].url);
      } catch {}
      try {
        localStorage.setItem(SEC_KEY, k);
      } catch {}
    };
    swap();
  });
  if (hasLoc)
    window.addEventListener("popstate", () => {
      const k = secFromPath();
      try {
        localStorage.setItem(SEC_KEY, k);
      } catch {}
      setSection(k);
    });
  renderTasks();
  if (hasLoc) window.addEventListener("zone:info-section", e => e.detail === "tasks" && showPhoto());
  /* картинки и шрифты закрытых разделов браузер сам не грузит - готовим их заранее, чтобы раздел открывался целиком */
  function warmSections() {
    const net = navigator.connection;
    if (net && net.saveData) return;
    const urls = new Set(),
      fonts = new Set();
    document.querySelectorAll("[data-section-panel][hidden] *").forEach(el => {
      if (el.tagName === "IMG") return void (el.loading !== "lazy" && urls.add(el.src));
      [null, "::before", "::after"].forEach(part => {
        const s = getComputedStyle(el, part);
        (s.backgroundImage + s.maskImage).replace(/url\("?([^")]+)"?\)/g, (m, u) => urls.add(u));
        if (!part) fonts.add(s.fontWeight + " 16px " + s.fontFamily);
      });
    });
    urls.forEach(u => {
      if (!u.startsWith("data:")) new Image().src = u;
    });
    if (document.fonts) fonts.forEach(f => document.fonts.load(f, "Аа1").catch(() => {}));
  }
  if (hasLoc)
    window.addEventListener("load", () =>
      window.requestIdleCallback ? requestIdleCallback(warmSections, { timeout: 3000 }) : setTimeout(warmSections, 1200)
    );
  const sec = secFromPath();
  setSection(sec);
  try {
    localStorage.setItem(SEC_KEY, sec);
  } catch {}
})();
