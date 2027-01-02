/* Карточки игроков на странице «Топ-100» (и на других страницах - например, в составах «Группировок»). */
(function () {
  "use strict";
  /* пререндер в build.js гоняет скрипты без браузера - там карточкам делать нечего */
  if (typeof window.fetch !== "function" || !document.body) return;

  /* версия выгрузки: на «Топ-100» - из top100-data.js, на «Группировках» - из data-history у #main (как в faction-card.js).
     Без ?v= браузер мог отдать вчерашний файл из кэша, и карточка игрока расходилась с историей группировки. */
  const main = document.getElementById("main");
  const ver =
    (window.TOP100_HISTORY && window.TOP100_HISTORY.id) || (main && main.dataset && main.dataset.history) || "";
  const VER_QS = ver ? "?v=" + encodeURIComponent(ver) : "";
  const URL_INDEX = "/top100-index.json" + VER_QS;
  const URL_FALLBACK = "/top100-players.json" + VER_QS;
  const URL_FACTIONS = "/factions-cards.json" + VER_QS;
  const DAY = 864e5;
  const PERIODS = [
    { key: "last", label: "С прошлого обновления" },
    { key: "d1", label: "За сутки", ms: DAY },
    { key: "d7", label: "За неделю", ms: 7 * DAY },
    { key: "d30", label: "За месяц", ms: 30 * DAY },
    { key: "all", label: "За всё время" }
  ];
  const TAB = Object.fromEntries(TOP100_TABS.map(t => [t.key, t]));
  /* Сталкер на площадке: снаряжение растёт с уровнем. До 10 - куртка новичка, дальше броня своей группировки,
     с 25 - она же в экзоскелете. Картинки: assets/stalkers/<тема>.webp и <тема>-x.webp; zone - одиночки
     и группировки без своей темы. Промпты - tools/theme-bg-prompts.md. */
  const GEAR = [
    { level: 10, text: "броня" },
    { level: 25, text: "экзоскелет" }
  ];
  const SUITS =
    "merc dolg svoboda science monolith rassvet loners traders renegades clearsky bandits military varta mercs mstalkers authority iig karateli vartaii".split(
      " "
    );
  function stalkerImg(level, key) {
    if (level < GEAR[0].level) return "/assets/stalkers/rookie.webp";
    return "/assets/stalkers/" + (SUITS.includes(key) ? key : "zone") + (level < GEAR[1].level ? "" : "-x") + ".webp";
  }
  /* площадка «Топ-100» в теме группировки игрока; у остальных - в теме сайта */
  function sceneOf(key) {
    const t = SUITS.includes(key) ? key : document.documentElement.dataset.theme;
    return "/assets/top100/" + (SUITS.includes(t) ? t : "merc");
  }
  /* нашивка группировки: каноничная эмблема из ui.js, для остальных - щиток в цвете группировки с буквой */
  function patchSvg(g, color, nick) {
    const e = g && window.__factionEmblem && window.__factionEmblem(g);
    if (e && e.svg) return '<svg viewBox="0 0 64 72" aria-hidden="true">' + e.svg + "</svg>";
    const c = escAttr(color),
      ch = esc(((g || nick || "").normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase());
    return (
      '<svg viewBox="0 0 64 72" aria-hidden="true"><path d="M7 3h50a3 3 0 0 1 3 3v34c0 14-12 24-28 30C16 64 4 54 4 40V6a3 3 0 0 1 3-3z" fill="#0b0f14" stroke="' +
      c +
      '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M5.8 4.8h52.4V13H5.8z" fill="' +
      c +
      '"/><path d="M10 18h44v21c0 11-9 18-22 23C19 57 10 50 10 39z" fill="none" stroke="' +
      c +
      '" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="3 2.5"/>' +
      '<text x="32" y="48" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="26" font-weight="600" fill="' +
      c +
      '">' +
      ch +
      "</text></svg>"
    );
  }

  let data = null,
    loading = null,
    idByNick = null,
    searchList = null;
  const shardCache = {};
  const activity = {};
  function shardOf(id) {
    const s = String(id || "");
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 16;
  }
  let cur = null,
    metric = null,
    period = null,
    cardTab = "stats",
    lastFocus = null;

  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) {
      const zp = window.ZonePlayers;
      const req =
        zp && typeof zp.load === "function"
          ? zp.load()
          : fetch(URL_INDEX)
              .then(r => (r.ok ? r : fetch(URL_FALLBACK)))
              .then(r => {
                if (!r.ok) throw new Error(r.status);
                return r.json();
              });
      loading = req
        .then(d => {
          data = d;
          if (d.activity) Object.assign(activity, d.activity);
          if (d.idByNick && Array.isArray(d.list)) {
            idByNick = d.idByNick;
            searchList = d.list;
          } else {
            idByNick = {};
            searchList = [];
            for (const id of Object.keys(d.players)) {
              const p = d.players[id];
              idByNick[p.n] = id;
              searchList.push({ id: id, n: p.n, q: norm(p.n), rep: p.v[d.metrics.indexOf("reputation")] || 0 });
            }
            searchList.sort((a, b) => b.rep - a.rep);
          }
          return d;
        })
        .catch(e => {
          loading = null;
          throw e;
        });
    }
    return loading;
  }
  function loadShard(id) {
    if (!id || !data) return Promise.resolve();
    const p = data.players[id];
    const full = p && Array.isArray(p.s) && Array.isArray(data.dates);
    if (full && activity[id]) return Promise.resolve();
    const zp = window.ZonePlayers;
    if (zp && typeof zp.loadShard === "function") {
      return zp.loadShard(id).then(() => {
        /* zone-players.js подключается после player-card.js: если карточка открыта сразу по ссылке #p=ID,
           свой индекс успел загрузиться без истории, а шард лёг в данные ZonePlayers - переносим его сюда */
        const zd = typeof zp.data === "function" ? zp.data() : null;
        if (zd) {
          if (zd.dates && !Array.isArray(data.dates)) data.dates = zd.dates;
          if (zd.players && zd.players[id]) data.players[id] = zd.players[id];
          if (zd.activity) Object.assign(activity, zd.activity);
        }
        if (data.activity) Object.assign(activity, data.activity);
      });
    }
    const sh = shardOf(id);
    if (!shardCache[sh]) {
      shardCache[sh] = fetch("/top100-shards/" + sh + ".json" + VER_QS)
        .then(r => {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(sd => {
          if (sd.dates && !data.dates) data.dates = sd.dates;
          if (sd.activity && sd.updated === data.updated) Object.assign(activity, sd.activity);
          if (sd.players && (!full || sd.updated === data.updated)) Object.assign(data.players, sd.players);
        })
        .catch(e => {
          delete shardCache[sh];
          throw e;
        });
    }
    /* Полный резервный JSON не содержит истории баллов. Если шард недоступен,
       не блокируем из-за него остальные показатели игрока. */
    return full ? shardCache[sh].catch(() => {}) : shardCache[sh];
  }

  /* активность за неделю - та же, что в штабе группировки: build-factions.js считает её для всех игроков
     выгрузки и кладёт в factions-cards.json (players). Грузим лениво и без блокировки: карточка откроется,
     строка дорисуется, когда файл дойдёт; не дошёл - карточка просто без строки. */
  let actData = null,
    actLoading = null;
  function loadAct() {
    if (actData) return Promise.resolve(actData);
    if (!actLoading)
      actLoading = fetch(URL_FACTIONS)
        .then(r => {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(d => {
          actData = d;
          return d;
        })
        .catch(e => {
          actLoading = null;
          throw e;
        });
    return actLoading;
  }

  /* Последняя выгрузка московского дня. Баллы сжаты по изменениям, а не по дням:
     неизменный балл повторяем на каждом снимке, пропущенный день оставляем пустым. */
  function activityDays(id) {
    const series = activity[id];
    if (!series?.length || series.at(-1) !== actData.players[id][0]) return [];
    const days = [];
    const moscow = 3 * 3600000;
    for (let i = series[0], k = 0; i < data.dates.length; i++) {
      if (series[k + 2] === i) k += 2;
      const day = Math.floor((data.dates[i] + moscow) / DAY) * DAY;
      if (days.at(-1)?.day === day) days.pop();
      if (days.length) for (let t = days.at(-1).day + DAY; t < day; t += DAY) days.push({ day: t, score: null });
      days.push({ day, score: series[k + 1] });
    }
    return days;
  }

  function drawActivity(box, all, limit) {
    const days = limit ? all.slice(-limit) : all;
    const last = days.length - 1;
    const plot = box.querySelector(".pc-act-plot");
    const label = box.querySelector(".pc-act-read");
    for (const b of box.querySelectorAll("[data-days]"))
      b.setAttribute("aria-pressed", String(+b.dataset.days === limit));
    /* Время по горизонтали линейно, шкала 0..100 неизменна при смене периода. */
    const x = i => (last ? (i * 1000) / last : 500);
    const y = value => 100 - value;
    let path = "",
      dots = "";
    days.forEach(({ score }, i) => {
      if (score == null) return;
      path += (days[i - 1]?.score == null ? "M" : "L") + x(i).toFixed(2) + " " + y(score);
      if (days.length <= 31 || (days[i - 1]?.score == null && days[i + 1]?.score == null))
        dots += `<i style="left:${x(i) / 10}%;top:${y(score)}%"></i>`;
    });
    plot.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
      ${dots}<span class="pc-act-marker"><i></i></span>
      <input type="range" min="0" max="${last}" value="${last}" aria-label="Дата и балл активности">`;
    box.querySelector(".pc-act-axis").innerHTML = [0, Math.floor(last / 2), last]
      .filter((i, k) => k !== 1 || last > 1)
      .map(i => `<span>${dateShort(days[i].day)}</span>`)
      .join("");
    const range = plot.querySelector("input"),
      marker = plot.querySelector(".pc-act-marker");
    const prev = box.querySelector('[data-step="-1"]'),
      next = box.querySelector('[data-step="1"]');
    function select(i) {
      i = Math.max(0, Math.min(last, i));
      const { day, score } = days[i],
        before = all[all.length - days.length + i - 1]?.score;
      const delta = score != null && before != null ? score - before : null;
      range.value = i;
      const value = score == null ? "Нет данных" : score + " / 100";
      label.innerHTML =
        `<span>${dateFmt(day)}</span> <b>${value}</b>` +
        (delta != null ? ` <small title="Изменение за сутки">${signed(delta)}</small>` : "");
      range.setAttribute("aria-valuetext", dateFmt(day) + ": " + value);
      marker.style.left = x(i) / 10 + "%";
      marker.firstElementChild.hidden = score == null;
      marker.firstElementChild.style.top = y(score) + "%";
      prev.disabled = i === 0;
      next.disabled = i === last;
    }
    range.oninput = () => select(+range.value);
    range.onpointermove = e => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      const r = plot.getBoundingClientRect();
      const i = Math.round((last * (e.clientX - r.left)) / r.width);
      if (i !== +range.value) select(i);
    };
    prev.onclick = () => select(+range.value - 1);
    next.onclick = () => select(+range.value + 1);
    select(last);
  }

  function toggleActivity(button) {
    const panel = root.querySelector("#pcActivity");
    const show = panel.hidden;
    panel.hidden = !show;
    button.setAttribute("aria-expanded", String(show));
    if (!show) {
      button.focus({ preventScroll: true });
      return;
    }
    const chart = panel.querySelector(".pc-act-chart");
    if (!chart.firstElementChild) initActivityChart(chart, activityDays(cur));
    panel.scrollIntoView({ block: "nearest" });
  }

  function initActivityChart(chart, days) {
    if (days.length > 1) {
      chart.innerHTML = `<div class="pc-act-periods" role="group" aria-label="Период графика">
          ${days.length > 7 ? '<button type="button" class="pc-pbtn" data-days="7">За неделю</button>' : ""}
          ${days.length > 30 ? '<button type="button" class="pc-pbtn" data-days="30">За месяц</button>' : ""}
          <button type="button" class="pc-pbtn" data-days="0">За всё время</button></div>
          <div class="pc-act-scrub"><button type="button" data-step="-1" aria-label="Предыдущий день">‹</button>
          <div class="pc-act-read" aria-live="polite"></div><button type="button" data-step="1" aria-label="Следующий день">›</button></div>
          <div class="pc-act-scale"><span>100</span><span>50</span><span>0</span><div class="pc-act-plot"></div></div>
          <div class="pc-act-axis"></div>
          <p>Каждая точка — недельный балл на выбранную дату (МСК). Рядом — изменение за сутки.</p>`;
      for (const b of chart.querySelectorAll("[data-days]"))
        b.onclick = () => drawActivity(chart, days, +b.dataset.days);
      drawActivity(chart, days, 0);
    } else
      chart.textContent = days.length
        ? "Пока известен балл только за " + dateFmt(days[0].day) + ". График появится после следующей дневной выгрузки."
        : "История активности пока недоступна.";
  }

  /* На странице рейтинга используем уже загруженную сводку. На других страницах
     запрашиваем её только при открытии вкладки. Ошибка не мешает личному прогрессу. */
  let achGlobalData = null;
  function requestBoard(seq) {
    if (achGlobalData || !window.ZoneAchievements) return;
    window.ZoneAchievements.loadBoard(ver).then(
      d => {
        achGlobalData = d;
        if (seq === openSeq && cur && cardTab === "achievements") refreshAchievements();
      },
      () => {}
    );
  }

  /* цвет группировки: из выгрузки, иначе стабильный оттенок по названию */
  function factionColor(g) {
    if (!g) return "#8196a9";
    if (data && data.factions) {
      if (data.factions[g]) return data.factions[g];
      const low = g.trim().toLowerCase();
      for (const k of Object.keys(data.factions)) if (k.trim().toLowerCase() === low) return data.factions[k];
    }
    let h = 0;
    for (const c of g) h = (h * 31 + c.charCodeAt(0)) % 360;
    return "hsl(" + h + " 55% 62%)";
  }
  const dateFmt = ms =>
    new Date(ms).toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Europe/Moscow"
    });
  const stamp = ms =>
    new Date(ms)
      .toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Moscow"
      })
      .replace(",", "");
  const dateShort = ms =>
    new Date(ms).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", timeZone: "Europe/Moscow" });
  const signed = v => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v));

  /* значение показателя mi (индекс в metrics, -1 = уровень) на дату di: последняя известная точка не позже di */
  function valueAt(p, mi, di) {
    let v = null;
    for (const pt of p.s) {
      if (pt[0] > di) break;
      const x = pt[2 + mi];
      if (x !== null && x !== undefined) v = x;
    }
    return v;
  }

  function baseIndex(per) {
    const d = data.dates,
      last = d.length - 1;
    if (last < 1) return null;
    if (per.key === "last") return last - 1;
    if (per.key === "all") return 0;
    const target = d[last] - per.ms + Math.min(per.ms * 0.25, 12 * 36e5);
    let b = null;
    for (let i = 0; i < last; i++) if (d[i] <= target) b = i;
    return b;
  }

  function availablePeriods() {
    const timed = new Set(PERIODS.filter(p => p.ms).map(baseIndex));
    const seen = new Set();
    return PERIODS.filter(per => {
      const b = baseIndex(per);
      if (b === null || seen.has(b)) return false;
      if (per.key === "last" && timed.has(b)) return false;
      seen.add(b);
      return true;
    });
  }

  /* окно */
  let root = null;
  function ensureRoot() {
    if (root) return root;
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div class="pc-overlay" id="pcOverlay" hidden><div class="pc-dialog" role="dialog" aria-modal="true" aria-labelledby="pcTitle" tabindex="-1">' +
        '<div class="pc-bar"><label class="pc-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="pcSearch" type="search" placeholder="Найти игрока" autocomplete="off" aria-label="Найти игрока по нику" aria-controls="pcSuggest"></label>' +
        '<b class="pc-bar-name" id="pcBarName" aria-hidden="true"></b>' +
        '<button type="button" class="pc-icon-btn" id="pcShare" title="Скопировать ссылку на карточку" aria-label="Скопировать ссылку на карточку" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg></button>' +
        '<button type="button" class="pc-icon-btn" id="pcClose" title="Закрыть" aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
        '<ul class="pc-suggest" id="pcSuggest" role="listbox" hidden></ul></div>' +
        '<div class="pc-body" id="pcBody"></div></div></div>'
    );
    root = document.getElementById("pcOverlay");
    root.addEventListener("click", e => {
      if (e.target.closest(".pc-act-num, .pc-act-hide")) {
        toggleActivity(root.querySelector(".pc-act-num"));
        return;
      }
      if (e.target === root) {
        close();
        return;
      }
      if (e.target.closest("#pcClose")) {
        close();
        return;
      }
      if (e.target.closest("#pcShare")) {
        share();
        return;
      }
      const s = e.target.closest("[data-pc-id]");
      if (s) {
        open(s.dataset.pcId);
        return;
      }
      const m = e.target.closest("[data-pc-metric]");
      if (m) {
        metric = m.dataset.pcMetric;
        renderTab();
        root.querySelector(`[data-pc-metric="${metric}"]`).focus({ preventScroll: true });
        return;
      }
      const per = e.target.closest("[data-pc-period]");
      if (per) {
        period = per.dataset.pcPeriod;
        renderTab();
        root.querySelector(`[data-pc-period="${period}"]`).focus({ preventScroll: true });
        return;
      }
      const tabBtn = e.target.closest("[data-pc-tab]");
      if (tabBtn) {
        cardTab = tabBtn.dataset.pcTab === "achievements" ? "achievements" : "stats";
        renderTab();
        root.querySelector(`.pc-card-tab[data-pc-tab="${cardTab}"]`)?.focus({ preventScroll: true });
        if (cardTab === "achievements") requestBoard(openSeq);
        return;
      }
      const order = e.target.closest("[data-pca-sort]");
      if (order) {
        awardSort = order.dataset.pcaSort;
        refreshAchievements();
        return;
      }
      const month = e.target.closest("[data-pca-month]");
      if (month) {
        goToMonth(month.dataset.pcaMonth);
        return;
      }
      const award = e.target.closest("[data-pca-id]");
      if (!award || !currentAwards) return;
      const ZA = window.ZoneAchievements;
      const box = award.closest("[data-pca-list]");
      ZA.openBadgeModal(award.dataset.pcaId, {
        list: Array.from(box.querySelectorAll("[data-pca-id]"), x => x.dataset.pcaId),
        items: Object.fromEntries(currentAwards.items.map(it => [it.id, it])),
        name: data.players[cur].n,
        board: achGlobalData,
        trigger: award
      });
    });
    const dialog = root.querySelector(".pc-dialog");
    dialog.addEventListener("scrollend", unlockMonth);
    let tick = 0;
    dialog.addEventListener(
      "scroll",
      () => {
        stick();
        cancelAnimationFrame(tick);
        tick = requestAnimationFrame(markMonth);
      },
      { passive: true }
    );
    /* сцена чуть отзывается на мышь: сталкер ближе, площадка дальше */
    if (matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches)
      dialog.addEventListener("pointermove", e => {
        root.querySelector(".pc-head")?.style.setProperty("--mx", ((e.clientX / innerWidth) * 2 - 1).toFixed(2));
      });
    const inp = document.getElementById("pcSearch");
    inp.addEventListener("input", () => suggest(inp.value));
    inp.addEventListener("keydown", e => {
      const list = document.getElementById("pcSuggest"),
        items = [...list.querySelectorAll("[data-pc-id]")];
      if (!items.length) return;
      const i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[0].focus();
      }
      if (e.key === "Enter") {
        e.preventDefault();
        open(items[0].dataset.pcId);
      }
      if (i < 0) return;
    });
    document.getElementById("pcSuggest").addEventListener("keydown", e => {
      const items = [...e.currentTarget.querySelectorAll("[data-pc-id]")],
        i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown" && i < items.length - 1) {
        e.preventDefault();
        items[i + 1].focus();
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        (i > 0 ? items[i - 1] : document.getElementById("pcSearch")).focus();
      }
    });
    return root;
  }
  /* сцена ушла вверх: под кнопками окна встаёт полоса с ником */
  function stick() {
    const dialog = root.querySelector(".pc-dialog");
    const name = root.querySelector("#pcTitle");
    const top = dialog.getBoundingClientRect().top + root.querySelector(".pc-bar").offsetHeight;
    dialog.classList.toggle("pc-stuck", !!name && name.getBoundingClientRect().bottom < top);
  }
  function suggest(q) {
    const list = document.getElementById("pcSuggest"),
      nq = norm(q).trim();
    if (!nq || !searchList) {
      list.hidden = true;
      list.innerHTML = "";
      return;
    }
    const found = searchList.filter(x => x.q.includes(nq)).slice(0, 8);
    list.innerHTML = found.length
      ? found
          .map(x => {
            const p = data.players[x.id];
            const embHtml = window.__factionPatch ? window.__factionPatch(p.g, factionColor(p.g), "pc-sug-emb") : "";
            return (
              '<li><button type="button" role="option" data-pc-id="' +
              escAttr(x.id) +
              '">' +
              embHtml +
              "<span>" +
              esc(x.n) +
              "</span><small>" +
              (p.g ? esc(p.g) + " · " : "") +
              "ур. " +
              p.l +
              "</small></button></li>"
            );
          })
          .join("")
      : '<li class="pc-suggest-empty">Никого не нашли</li>';
    list.hidden = false;
  }

  function show() {
    ensureRoot();
    if (root.hidden) {
      lastFocus = document.activeElement;
      root.hidden = false;
      document.documentElement.classList.add("pc-lock");
    }
  }
  let basePath = /^\/p\//.test(location.pathname) ? "/top100" : location.pathname;
  /* параметры рейтинга запоминаем до перехода на /p/<id>: в адресе карточки они не нужны */
  let baseSearch = /^\/p\//.test(location.pathname) ? "" : location.search;
  function close() {
    if (!root || root.hidden) return;
    root.hidden = true;
    document.documentElement.classList.remove("pc-lock");
    openSeq++;
    currentAwards = null;
    cur = null;
    cardTab = "stats";
    /* адрес страницы рейтинга возвращаем на место (см. open) */
    if (/^\/p\//.test(location.pathname) || /^#p=/.test(location.hash))
      history.replaceState(null, "", basePath + baseSearch);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function share() {
    /* /p/<id> - страница с превью «Личное дело» для соцсетей (build-previews.js), она сразу открывает эту карточку */
    const url = location.origin + "/p/" + encodeURIComponent(cur);
    const btn = document.getElementById("pcShare");
    const done = () => {
      btn.classList.add("ok");
      btn.title = "Ссылка скопирована";
      setTimeout(() => {
        btn.classList.remove("ok");
        btn.title = "Скопировать ссылку на карточку";
      }, 1600);
    };
    if (navigator.share && matchMedia("(pointer:coarse)").matches)
      navigator.share({ title: data.players[cur].n + " - Сердце Зоны", url: url }).catch(() => {});
    else if (navigator.clipboard)
      navigator.clipboard.writeText(url).then(done, () => prompt("Ссылка на карточку:", url));
    else prompt("Ссылка на карточку:", url);
  }

  /* окно красится в цвет группировки; у одиночек - в цвет темы сайта */
  function skin(color) {
    const dialog = root.querySelector(".pc-dialog");
    if (color) dialog.style.setProperty("--c", color);
    else dialog.style.removeProperty("--c");
  }

  let openSeq = 0;
  /* открыть: id игрока, либо null - только поиск */
  function open(id, opts) {
    const seq = ++openSeq;
    show();
    const body = document.getElementById("pcBody");
    if (!data) body.innerHTML = '<div class="pc-loading"><i></i>Устанавливаем связь с сетью сталкеров…</div>';
    load()
      .then(() => {
        if (seq !== openSeq) return null;
        const sl = document.getElementById("pcSuggest");
        sl.hidden = true;
        if (id && !data.players[id]) {
          id = null;
        }
        cur = id;
        if (opts && opts.tab) cardTab = opts.tab === "achievements" ? "achievements" : "stats";
        document.getElementById("pcShare").hidden = !id;
        if (!id) {
          skin(null);
          document.getElementById("pcBarName").textContent = "";
          body.innerHTML =
            '<div class="pc-empty"><b>Карточки игроков</b><p>Найдите любого игрока по нику: показатели, места во всех рейтингах, прирост и история группировок.</p></div>';
          const inp = document.getElementById("pcSearch");
          inp.focus();
          return null;
        }
        document.getElementById("pcSearch").value = "";
        if (!metric) metric = (opts && opts.metric) || "reputation";
        if (!period) {
          const tp = typeof top100Period === "string" ? top100Period : "last";
          period = PERIODS.some(p => p.key === tp) ? tp : "last";
        }
        const p = data.players[id];
        if (!Array.isArray(p.s) || !Array.isArray(data.dates)) {
          body.innerHTML = '<div class="pc-loading"><i></i>Загружаем личное дело сталкера…</div>';
        }
        /* Одновременно с историей запрашиваем командиров, не блокируя загрузку шарда. */
        loadAct().catch(() => {});
        return loadShard(id).then(() => id);
      })
      .then(loadedId => {
        if (!loadedId || seq !== openSeq) return;
        renderCard(true);

        if (cardTab === "achievements") requestBoard(seq);
        if (!actData)
          loadAct().then(
            () => {
              if (seq === openSeq && cur) renderCard();
            },
            () => {}
          );

        if (!/^\/p\//.test(location.pathname)) {
          basePath = location.pathname;
          /* вкладку страницы (/achievements#rating) тоже возвращаем */
          baseSearch = location.search + (/^#[pf]=/.test(location.hash) ? "" : location.hash);
        }
        history.replaceState(null, "", "/p/" + encodeURIComponent(loadedId));
        root.querySelector(".pc-dialog").focus({ preventScroll: true });
        root.querySelector(".pc-dialog").scrollTop = 0;
        stick();
        if (opts?.award && cardTab === "achievements") {
          const jump = () => {
            if (seq === openSeq && cardTab === "achievements") showAward(opts.award);
          };
          jump();
          if (!actData) loadAct().then(jump, () => {});
        }
      })
      .catch(() => {
        if (seq !== openSeq) return;
        body.innerHTML =
          '<div class="pc-empty"><b>Не удалось загрузить карточки</b><p>Проверьте соединение и попробуйте ещё раз.</p></div>';
      });
  }

  /* графики */
  function series(p, mi) {
    const pts = [];
    for (const pt of p.s) {
      const v = pt[2 + mi];
      if (v !== null && v !== undefined) pts.push([data.dates[pt[0]], v]);
    }
    return pts;
  }
  function spark(pts) {
    if (pts.length < 2) return '<svg class="pc-spark" viewBox="0 0 100 28" aria-hidden="true"></svg>';
    const t0 = pts[0][0],
      t1 = pts.at(-1)[0],
      vs = pts.map(p => p[1]),
      mn = Math.min(...vs),
      mx = Math.max(...vs);
    const X = t => ((t - t0) / (t1 - t0 || 1)) * 100,
      Y = v => (mx === mn ? 14 : 26 - ((v - mn) / (mx - mn)) * 24);
    const d = pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("");
    return `<svg class="pc-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
  }
  function bigChart(pts, label) {
    if (pts.length < 2)
      return '<div class="pc-chart-empty">График появится после следующих обновлений рейтинга - пока известна одна точка.</div>';
    const narrow = window.innerWidth < 600,
      W = narrow ? 360 : 600,
      H = narrow ? 200 : 330,
      PL = 2,
      PR = narrow ? 58 : 66,
      PT = 14,
      PB = 24;
    const t0 = pts[0][0],
      t1 = pts[pts.length - 1][0],
      vs = pts.map(p => p[1]),
      mn = Math.min(...vs),
      mx = Math.max(...vs);
    const X = t => PL + ((t - t0) / (t1 - t0 || 1)) * (W - PL - PR),
      Y = v => (mx === mn ? (PT + H - PB) / 2 : H - PB - ((v - mn) / (mx - mn)) * (H - PT - PB));
    const d = pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("");
    /* точки видны, пока их немного; при длинной истории остаётся последняя, остальные - только подсказки */
    const few = pts.length <= 31;
    const dots = pts
      .map(
        (p, i) =>
          `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : few ? 3 : 6}"${few || i === pts.length - 1 ? "" : ' class="pc-hit"'}><title>${dateFmt(p[0])}: ${fmt(p[1])}</title></circle>`
      )
      .join("");
    /* подписи оси времени: полночь по Москве между первой и последней точкой, без наложения на крайние даты */
    const HOUR = 36e5,
      maxTicks = narrow ? 3 : 6,
      gap = narrow ? 44 : 52,
      days = [];
    for (let t = Math.ceil((t0 + 3 * HOUR) / DAY) * DAY - 3 * HOUR; t < t1; t += DAY) days.push(t);
    const step = Math.max(1, Math.ceil(days.length / maxTicks));
    const ticks = days
      .filter((t, i) => i % step === 0)
      .filter(t => X(t) - PL > gap && W - PR - X(t) > gap)
      .filter(t => dateShort(t) !== dateShort(t0) && dateShort(t) !== dateShort(t1))
      .map(
        t =>
          '<line x1="' +
          X(t).toFixed(1) +
          '" x2="' +
          X(t).toFixed(1) +
          '" y1="' +
          (H - PB) +
          '" y2="' +
          (H - PB + 4) +
          '" class="pc-tick"/><text x="' +
          X(t).toFixed(1) +
          '" y="' +
          (H - 6) +
          '" text-anchor="middle" class="pc-date-mid">' +
          dateShort(t) +
          "</text>"
      )
      .join("");
    /* шкала значений - справа от графика: верх, середина, низ */
    const scale = (mx === mn ? [mx] : mx - mn > 2 ? [mx, Math.round((mx + mn) / 2), mn] : [mx, mn])
      .map(v => `<text x="${W - PR + 12}" y="${(Y(v) + 4.5).toFixed(1)}" class="pc-val">${fmt(v)}</text>`)
      .join("");
    return (
      '<svg class="pc-chart" viewBox="0 0 ' +
      W +
      " " +
      H +
      '" role="img" aria-label="' +
      escAttr(label) +
      ": от " +
      fmt(vs[0]) +
      " до " +
      fmt(vs[vs.length - 1]) +
      '">' +
      '<line x1="' +
      PL +
      '" x2="' +
      (W - PR) +
      '" y1="' +
      Y(mx) +
      '" y2="' +
      Y(mx) +
      '" class="pc-grid"/><line x1="' +
      PL +
      '" x2="' +
      (W - PR) +
      '" y1="' +
      Y(mn) +
      '" y2="' +
      Y(mn) +
      '" class="pc-grid"/>' +
      [0.25, 0.5, 0.75]
        .map(
          k =>
            '<line x1="' +
            PL +
            '" x2="' +
            (W - PR) +
            '" y1="' +
            (PT + (H - PT - PB) * k).toFixed(1) +
            '" y2="' +
            (PT + (H - PT - PB) * k).toFixed(1) +
            '" class="pc-grid2"/>'
        )
        .join("") +
      '<path d="' +
      d +
      "L" +
      X(t1).toFixed(1) +
      " " +
      (H - PB) +
      "L" +
      X(t0).toFixed(1) +
      " " +
      (H - PB) +
      'Z" class="pc-area"/><path d="' +
      d +
      '" class="pc-line"/>' +
      dots +
      '<text x="' +
      PL +
      '" y="' +
      (H - 6) +
      '">' +
      dateShort(t0) +
      '</text><text x="' +
      (W - PR) +
      '" y="' +
      (H - 6) +
      '" text-anchor="end">' +
      dateShort(t1) +
      "</text>" +
      ticks +
      scale +
      "</svg>"
    );
  }

  /* карточка */
  /* показатель по ключу: индекс в metrics, у уровня -1 (в ряду он стоит перед показателями); -2 - нет такого */
  const metricIndex = k => (k === "level" ? -1 : data.metrics.indexOf(k) >= 0 ? data.metrics.indexOf(k) : -2);
  const metaOf = k =>
    k === "level" ? { label: "Уровень", accent: "#e7f0f8" } : TAB[k] || { label: k, accent: "#54bfff" };
  const cur_ = (p, mi) => (mi < 0 ? p.l : p.v[mi]);

  /* Достижения: сводка, ближайшие цели и лента наград по дням, свежие сверху.
     Статистика всех игроков приходит позже: меняем только вкладку, а не всю карточку. */
  let currentAwards = null;
  let awardSort = "date"; // date - по дням, rarity - по редкости
  function refreshAchievements() {
    const wrap = root.querySelector(".pca");
    if (!wrap || !currentAwards) return;
    const active = wrap.contains(document.activeElement) ? document.activeElement.dataset : {};
    wrap.outerHTML = renderAchievements(currentAwards);
    const again = active.pcaId
      ? root.querySelector(`.pca [data-pca-id="${active.pcaId}"]`)
      : active.pcaMonth
        ? root.querySelector(`.pca [data-pca-month="${active.pcaMonth}"]`)
        : active.pcaSort && root.querySelector(`.pca [data-pca-sort="${active.pcaSort}"]`);
    again?.focus({ preventScroll: true });
    markMonth();
  }

  /* Прокручивается окно досье, а не страница. Сверху его закрывает панель поиска, на телефоне - ещё и лента месяцев. */
  function feedTop() {
    const rail = root.querySelector(".pca-rail");
    const phone = rail && getComputedStyle(rail).display === "flex";
    return root.querySelector(".pc-bar").offsetHeight + (phone ? rail.offsetHeight : 0) + 12;
  }
  /* пока окно едет к выбранному месяцу, промежуточные не подсвечиваем */
  let monthLock = 0;
  const unlockMonth = () => {
    clearTimeout(monthLock);
    monthLock = 0;
  };
  function setMonth(key) {
    const rail = root.querySelector(".pca-rail");
    for (const b of rail.children) {
      const on = b.dataset.pcaMonth === key;
      if (on === (b.getAttribute("aria-current") === "true")) continue;
      if (!on) b.removeAttribute("aria-current");
      else {
        b.setAttribute("aria-current", "true");
        rail.scrollLeft = b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2;
      }
    }
  }
  function markMonth() {
    const months = root ? [...root.querySelectorAll("[data-pca-sec]")] : [];
    if (!months.length || !root.querySelector(".pca-rail") || monthLock) return;
    const dialog = root.querySelector(".pc-dialog");
    const line = dialog.getBoundingClientRect().top + feedTop() + 24;
    const passed = months.filter(x => x.getBoundingClientRect().top <= line);
    const atEnd = dialog.scrollTop > 0 && dialog.scrollTop + dialog.clientHeight >= dialog.scrollHeight - 4;
    setMonth((atEnd ? months.at(-1) : passed.at(-1) || months[0]).dataset.pcaSec);
  }
  function goToMonth(key) {
    const target = root.querySelector(`[data-pca-sec="${key}"]`);
    const dialog = root.querySelector(".pc-dialog");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    clearTimeout(monthLock);
    monthLock = setTimeout(unlockMonth, calm ? 100 : 2000);
    setMonth(key);
    dialog.scrollTo({
      top: dialog.scrollTop + target.getBoundingClientRect().top - dialog.getBoundingClientRect().top - feedTop(),
      behavior: calm ? "auto" : "smooth"
    });
  }
  function showAward(id) {
    const target = [...root.querySelectorAll(".pca-feed [data-pca-id]")].find(x => x.dataset.pcaId === id);
    if (!target) return;
    const dialog = root.querySelector(".pc-dialog");
    target.classList.add("is-target");
    target.focus({ preventScroll: true });
    const box = target.getBoundingClientRect(),
      view = dialog.getBoundingClientRect();
    dialog.scrollTop += box.top - view.top - (view.height - box.height) / 2;
  }

  const upFirst = s => s[0].toUpperCase() + s.slice(1);
  const dayPart = (day, opts) => new Date(day + "T00:00:00Z").toLocaleDateString("ru-RU", { ...opts, timeZone: "UTC" });

  function awardGoals(achEval) {
    const ZA = window.ZoneAchievements;
    const goals = ZA.nearestGoals(achEval.items, 3);
    /* у новичка почти всё ещё на нуле: дополняем первыми ступенями */
    if (achEval.summary.unlocked < 5)
      for (const id of ["lvl-5", "boss-first", "stash-10", "exp-first"]) {
        const it = achEval.items.find(x => x.id === id);
        if (goals.length < 3 && it.status !== "unlocked" && !goals.includes(it)) goals.push(it);
      }
    if (!goals.length) return "";
    return (
      '<section class="pca-goals"><h3>Ближе всего</h3><div data-pca-list>' +
      goals
        .map(
          it =>
            `<button type="button" class="pca-goal" data-pca-id="${it.id}">${ZA.badgeHtml(it, 60)}<span><b>${esc(it.name)}</b>` +
            `<small>${esc(it.desc)}</small><span class="pca-left"><i class="ach-bar"><i style="width:${it.pct}%"></i></i>${esc(ZA.leftText(it))}</span></span></button>`
        )
        .join("") +
      "</div></section>"
    );
  }

  function renderAchievements(achEval) {
    const ZA = window.ZoneAchievements;
    if (!ZA || !achEval) return "";
    currentAwards = achEval;
    const sum = achEval.summary;
    const list = ZA.byDate(achEval.items, achGlobalData?.stats);
    const place = achGlobalData?.ranks?.[String(cur)];
    const from = ZA.MILESTONES.find(m => sum.earnedPoints >= m.points).points;
    const next = sum.nextRank;
    const done = next ? ((sum.earnedPoints - from) / (next.points - from)) * 100 : 100;
    const nick = data.players[cur].n;
    const thisYear = dayPart(new Date(data.dates.at(-1)).toISOString().slice(0, 10), { year: "numeric" });
    const count = n => fmt(n) + " " + ZA.awardWord(n);

    let html =
      `<div class="pca"><div class="pca-sum"><p class="pca-num"><b>${sum.unlocked}</b> из ${count(sum.total)}</p>` +
      `<div><p class="pca-rank"><b>${esc(sum.rankTitle)}</b><span>${fmt(sum.earnedPoints)} очк.${place ? ` · ${fmt(place)}-е место` : ""}</span></p>` +
      `<i class="ach-bar"><i style="width:${done.toFixed(1)}%"></i></i>` +
      `<p class="pca-next"><span>${next ? `До звания «${esc(next.title)}» ещё ${fmt(next.remaining)} очк.` : "Высшее звание получено"}</span>` +
      '<a href="/achievements">Все награды и рейтинг</a></p></div></div>' +
      awardGoals(achEval);

    if (!list.length)
      return (
        html +
        '<div class="pca-none"><h3>Наград пока нет</h3><p>Первые приходят быстро: за уровень, первого босса и тайники. Сайт проверяет прогресс раз в сутки, и новая награда появится здесь с датой.</p></div></div>'
      );

    const rail = (label, parts) =>
      '<div class="pca-order" role="group" aria-label="Порядок наград">' +
      [
        ["date", "По дате"],
        ["rarity", "По редкости"]
      ]
        .map(
          ([key, text]) =>
            `<button type="button" data-pca-sort="${key}" aria-pressed="${awardSort === key}">${text}</button>`
        )
        .join("") +
      `</div><div class="pca-log"><nav class="pca-rail" aria-label="${label}">` +
      parts
        .map(
          (m, i) =>
            `<button type="button" data-pca-month="${m.key}"${i ? "" : ' aria-current="true"'}><span>${m.rail || m.title}</span> <b>${m.items.length}</b></button>`
        )
        .join("") +
      '</nav><div class="pca-feed" data-pca-list>';
    const awardRow = (it, mark) =>
      `<button type="button" class="pca-row" data-pca-id="${it.id}">${ZA.badgeHtml(it, 68)}` +
      `<span><b>${esc(it.name)}</b><small>${esc(it.desc)}</small>${mark}</span><span class="pca-pts">+${it.points}</span></button>`;

    if (awardSort === "rarity") {
      const levels = ZA.byRarity(list, achGlobalData?.stats);
      const facts = it => {
        const own = achGlobalData && ZA.formatOwnership(achGlobalData.stats[it.id], achGlobalData.totalPlayers);
        const few = own && own.pct < 0.1; // сотые доли процента ничего не говорят, показываем число людей
        const people =
          own && (few ? fmt(own.count) + (/(^|[^1])1$/.test(own.count) ? " игрока" : " игроков") : own.pctText);
        return [people && "есть у " + people, it.day !== null && ZA.dayShort(it.day, thisYear)]
          .filter(Boolean)
          .join(" · ");
      };
      html += rail("Уровни редкости", levels);
      for (const g of levels)
        html +=
          `<section data-pca-sec="${g.key}"><h3 style="color:${g.color}">${g.title}<span>${count(g.items.length)}</span></h3>` +
          `<div class="pca-rows is-two">${g.items.map(it => awardRow(it, `<em>${esc(facts(it))}</em>`)).join("")}</div></section>`;
      return html + "</div></div></div>";
    }

    /* месяц -> день -> награды; в конце то, у чего точной даты нет */
    const months = [];
    /* журнал есть, а даты нет только у «Действующего командира»: он держится, пока игрок командует, и стоит первым */
    const logged = list.some(it => it.day !== null);
    for (const it of logged ? [...list].sort((a, b) => (b.day === null) - (a.day === null)) : list) {
      const key = it.day ? it.day.slice(0, 7) : it.day === "" ? "early" : logged ? "now" : "undated";
      let m = months.find(x => x.key === key);
      if (!m) {
        const year = key.slice(0, 4);
        const title =
          key === "early"
            ? upFirst(ZA.dayText(""))
            : key === "undated"
              ? "Без даты"
              : key === "now"
                ? "Сейчас"
                : upFirst(dayPart(it.day, { month: "long" })) + (year === thisYear ? "" : " " + year);
        months.push((m = { key, title, rail: key === "early" ? "Раньше" : title, items: [], days: new Map() }));
      }
      m.items.push(it);
      if (it.day) m.days.set(it.day, [...(m.days.get(it.day) || []), it]);
    }
    const row = it => {
      const first = achGlobalData?.firsts?.[it.id];
      const mark =
        first && first.day === it.day && first.name === nick
          ? `<em>${first.n > 1 ? "в числе первых" : "первым в Зоне"}</em>`
          : "";
      return awardRow(it, mark);
    };
    html += rail("Месяцы", months);
    for (const m of months) {
      html += `<section data-pca-sec="${m.key}"><h3>${m.title}<span>${count(m.items.length)}</span></h3>`;
      if (m.days.size)
        for (const [day, awards] of m.days)
          html +=
            `<div class="pca-day"><time datetime="${day}"><b>${Number(day.slice(8))}</b><span class="pca-wd">${dayPart(day, { weekday: "long" })}</span><span class="pca-wd-s">${dayPart(day, { weekday: "short" })}</span></time>` +
            `<div class="${awards.length > 1 ? "pca-rows is-two" : "pca-rows"}">${awards.map(row).join("")}</div></div>`;
      else
        html +=
          `<p>${
            m.key === "now"
              ? "Эта награда держится, пока игрок командует группировкой."
              : (m.key === "early"
                  ? "Ежедневная история начинается 5 октября 2026. Эти награды уже были у игрока, точный день неизвестен."
                  : "Для этих наград день получения не записан.") + " Сначала самые редкие."
          }</p><div class="pca-old">` +
          m.items
            .map(
              it =>
                `<button type="button" data-pca-id="${it.id}" title="${escAttr(it.desc)}">${ZA.badgeHtml(it, 64)}<span>${esc(it.name)}</span></button>`
            )
            .join("") +
          "</div>";
      html += "</section>";
    }
    return html + "</div></div></div>";
  }

  const patch = (g, cls) => (window.__factionPatch ? window.__factionPatch(g, factionColor(g), cls) : "");

  function awardsOf(p) {
    const ZA = window.ZoneAchievements;
    const leaderInfo = p.leaderInfo ?? actData?.leaders?.[cur];
    return ZA ? ZA.evaluate(p, { metrics: data.metrics, bosses: data.bosses, dates: data.dates, leaderInfo }) : null;
  }

  /* Лучшее место в первой сотне - крупной цифрой за спиной сталкера, как у тройки «Топ-100» */
  function bestPlace(p) {
    const places = data.metrics
      .map((key, i) => ({ key, r: p.r[i] }))
      .filter(x => x.r && x.r <= 100 && TAB[x.key])
      .sort((a, b) => a.r - b.r || TOP100_TABS.indexOf(TAB[a.key]) - TOP100_TABS.indexOf(TAB[b.key]));
    if (!places.length) return "";
    const same = places.filter(x => x.r === places[0].r);
    return (
      `<p class="pc-place${same[0].r <= 3 ? " is-top" : ""}" style="--n:${String(same[0].r).length}"><small>Лучшее место</small>` +
      `<b>${same[0].r}</b><span>${same
        .slice(0, 2)
        .map(x => esc(TAB[x.key].label))
        .join("<br>")}</span></p>`
    );
  }

  /* нашивки, выданные вручную (awards.js): ID игрока -> список нашивок */
  function specialAwards() {
    const AW = window.ZONE_AWARDS || {};
    const list = ((AW.players && AW.players[cur]) || [])
      .map(k => AW.types && AW.types[k])
      .filter(a => a && a.name && a.icon);
    if (!list.length) return "";
    return (
      '<ul class="pc-awards" aria-label="Особые нашивки">' +
      list
        .map(
          a =>
            `<li><img src="${escAttr(a.icon)}" alt="" width="40" height="45" decoding="async">` +
            `<span><b>${esc(a.name)}</b>${a.desc ? `<small>${esc(a.desc)}</small>` : ""}</span></li>`
        )
        .join("") +
      "</ul>"
    );
  }

  /* активность за неделю - та же, что в штабе группировки (faction-card.js): build-factions.js считает
     её для всех игроков выгрузки и кладёт в factions-cards.json (players). Число появляется, когда
     данные дойдут (loadAct перерисовывает карточку), под ним - график и личный расклад по показателям. */
  function activityParts() {
    const row = actData && actData.players ? actData.players[String(cur)] : null;
    if (!row) return ["", ""];
    const parts = [];
    if (row.length > 1 && Array.isArray(actData.actAnchors))
      actData.actAnchors.forEach((anchor, i) => {
        const gain = row[1 + i];
        if (!(gain > 0 && anchor > 0)) return;
        const t = TAB[actData.actMetrics[i]];
        parts.push([t ? t.label : actData.actMetrics[i], gain, Math.min(100, Math.round((gain / anchor) * 100))]);
      });
    const breakdown = parts.length
      ? `<ul class="pc-act-pop-list">${parts.map(([name, gain, points]) => `<li><span>${esc(name)}</span><b>+${fmt(gain)} (${points})</b></li>`).join("")}</ul>`
      : "<p>За последние 7 дней прироста не было.</p>";
    return [
      `<div><dt>Активность</dt><dd><button type="button" class="pc-act-num" title="График по дням" aria-label="Активность: ${fmt(row[0])} из 100. График по дням" aria-expanded="false" aria-controls="pcActivity">
        ${fmt(row[0])}<svg viewBox="0 0 20 14" aria-hidden="true"><path d="M1 12L7 5L11 9L19 1"/></svg></button></dd><dd class="pc-sub">из 100 за неделю</dd></div>`,
      `<section id="pcActivity" hidden aria-label="Динамика активности">
        <div class="pc-act-top"><h3>Активность по дням</h3><button type="button" class="pc-icon-btn pc-act-hide" aria-label="Свернуть график"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
        <div class="pc-act-chart"></div>
        <details><summary>Разбор текущего балла · ${fmt(row[0])} из 100</summary>${breakdown}</details></section>`
    ];
  }

  const nickHtml = n => esc(n).replace(/\p{Extended_Pictographic}\uFE0F?/gu, emoji => `<i class="pc-emo">${emoji}</i>`);

  /* fresh - карточку только что открыли: сталкер выходит из тумана. Дорисовка активности сцену не повторяет. */
  function renderCard(fresh) {
    const p = data.players[cur];
    if (!p) return;
    const emb = p.g && window.__factionEmblem ? window.__factionEmblem(p.g) : null;
    const key = emb ? emb.key : "";
    const color = p.g ? factionColor(p.g) : "";
    const scene = sceneOf(key);
    /* группировка без своей темы: та же площадка, но в её цвет */
    const tinted = !!p.g && !SUITS.includes(key);
    const nick = [...p.n].length;
    const open = root.querySelector("#pcActivity:not([hidden])");
    const [actFact, actPanel] = activityParts();
    const achEval = awardsOf(p);
    const sum = achEval && achEval.summary;
    const gear = GEAR.find(g => p.l < g.level);
    const fact = (name, value, sub) => `<div><dt>${name}</dt><dd>${value}</dd><dd class="pc-sub">${sub}</dd></div>`;
    const tab = (name, label) =>
      `<button type="button" class="pc-card-tab${cardTab === name ? " active" : ""}" role="tab" aria-selected="${cardTab === name}" aria-controls="pcTab" data-pc-tab="${name}">${label}</button>`;

    skin(color);
    document.getElementById("pcBarName").textContent = p.n;
    document.getElementById("pcBody").innerHTML =
      `<header class="pc-head${fresh ? " is-fresh" : ""}${p.off ? " is-off" : ""}${tinted ? " is-tinted" : ""}" style="--wide:url(${scene}.webp);--tall:url(${scene}-m.webp);--who:url(${stalkerImg(p.l, key)})">` +
      '<div class="pc-stage" aria-hidden="true">' +
      bestPlace(p) +
      (p.g ? `<i class="fx-flag pc-flag" style="--fx:${escAttr(color)}">${patchSvg(p.g, color, p.n)}</i>` : "") +
      '<i class="pc-stalker"></i></div>' +
      '<div class="pc-id">' +
      (p.g
        ? `<a class="pc-faction" href="/factions" data-fc-name="${escAttr(p.g)}" title="Открыть штаб группировки">${patch(p.g, "pc-fac-emb")}${esc(p.g)}</a>`
        : '<span class="pc-faction">Одиночка</span>') +
      `<h2 id="pcTitle"${nick > 22 ? ' class="is-long"' : nick > 13 ? ' class="is-mid"' : ""}>${nickHtml(p.n)}</h2>` +
      '<p class="pc-meta">' +
      (achEval ? window.ZoneAchievements.rankBadgeHtml(sum.rankTitle) : "") +
      (p.z ? `<span>в Зоне ${esc(p.z)}</span>` : "") +
      `<span class="pc-signal${p.off ? " off" : ""}"><i></i>${p.off ? "Сигнал потерян" : "Сигнал активен"}</span></p>` +
      '<dl class="pc-facts">' +
      fact("Уровень", p.l, gear ? `с ${gear.level} - ${gear.text}` : "в экзоскелете") +
      actFact +
      (sum
        ? fact(
            "Достижения",
            `<button type="button" class="pc-dossier-ach" data-pc-tab="achievements" title="Открыть вкладку достижений">${sum.unlocked}</button>`,
            `из ${sum.total}, ${fmt(sum.earnedPoints)} очк.`
          )
        : "") +
      "</dl>" +
      specialAwards() +
      '<div class="pc-acts"></div></div></header>' +
      (achEval
        ? '<div class="pc-card-tabs" role="tablist" aria-label="Разделы личного дела">' +
          tab("stats", "Показатели") +
          tab("achievements", `Достижения <span class="pc-card-tab-num">${sum.unlocked}</span>`) +
          "</div>"
        : "") +
      actPanel +
      '<div id="pcTab"></div><p class="pc-foot"><span>Личное дело №' +
      esc(String(cur).padStart(6, "0")) +
      ", история с " +
      dateFmt(data.dates[0]) +
      "</span><span>Обновлено " +
      esc(data.updated || "") +
      " МСК</span></p>";
    if (open && actPanel) {
      root.querySelector("#pcActivity").replaceWith(open);
      root.querySelector(".pc-act-num").setAttribute("aria-expanded", "true");
    }
    renderTab();
  }

  function renderTab() {
    const p = data.players[cur];
    if (!p) return;
    for (const b of root.querySelectorAll(".pc-card-tab")) {
      const on = b.dataset.pcTab === cardTab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    }
    const achEval = cardTab === "achievements" ? awardsOf(p) : null;
    document.getElementById("pcTab").innerHTML = achEval ? renderAchievements(achEval) : renderStats(p);
  }

  function renderStats(p) {
    const M = data.metrics,
      last = data.dates.length - 1;
    const pers = availablePeriods();
    if (!pers.some(x => x.key === period)) period = pers.length ? pers[0].key : null;
    const per = PERIODS.find(x => x.key === period),
      bi = per ? baseIndex(per) : null;
    const order = TOP100_TABS.map(t => t.key)
      .filter(k => M.includes(k))
      .concat("level");
    if (!order.includes(metric)) metric = "reputation";

    const delta = mi => {
      if (bi === null) return "";
      const was = valueAt(p, mi, bi);
      if (was === null) return '<span class="pc-delta">нет данных</span>'; // в начале периода данных нет
      const dv = cur_(p, mi) - was;
      return `<span class="pc-delta${dv > 0 ? " up" : dv < 0 ? " down" : ""}">${dv ? signed(dv) : "0"}</span>`;
    };

    /* выбранный показатель: график стоит сразу за его строкой (телефон), на компьютере - справа от списка */
    const chart = () => {
      const mi = metricIndex(metric),
        t = metaOf(metric),
        pts = series(p, mi),
        rank = mi >= 0 ? p.r[mi] : null;
      const days = pts.length > 1 ? (pts.at(-1)[0] - pts[0][0]) / DAY : 0;
      const facts = [
        mi < 0 ? "" : rank ? `<span><b>${fmt(rank)}</b>-е место</span>` : "<span>не в рейтинге</span>",
        days >= 1
          ? `<span>в среднем <b>${signed(Math.round((pts.at(-1)[1] - pts[0][1]) / days))}</b> в сутки</span>`
          : ""
      ];
      return (
        `<section class="pc-chart-box" id="pcChart"><h3>${esc(t.label)}</h3><p class="pc-chart-meta">${facts.join("")}</p>` +
        bigChart(pts, t.label) +
        "</section>"
      );
    };
    const tiles = order
      .map(k => {
        const mi = metricIndex(k),
          on = k === metric,
          rank = mi >= 0 ? p.r[mi] : null;
        return (
          `<button type="button" class="pc-tile${on ? " active" : ""}" data-pc-metric="${k}" aria-pressed="${on}">` +
          `<span class="pc-rank${rank && rank <= 100 ? " top" : ""}"${rank ? ' title="Место в рейтинге"' : ""}>${rank ? fmt(rank) : mi < 0 ? "" : "-"}</span>` +
          `<span class="pc-tile-lbl">${esc(metaOf(k).label)}</span>${spark(series(p, mi))}` +
          `<b>${fmt(cur_(p, mi))}</b>${delta(mi)}</button>` +
          (on ? chart() : "")
        );
      })
      .join("");

    /* боссы: черта под строкой - доля от самого частого */
    let bosses = "";
    if (data.bosses && data.bosses.length) {
      const mx = Math.max(1, ...p.b);
      bosses =
        `<section class="pc-section"><h3>Боссы <span>${fmt(p.v[M.indexOf("bosses")])}</span></h3><ul class="pc-bars">` +
        data.bosses
          .map((name, i) => ({ name, v: p.b[i] }))
          .sort((a, b) => b.v - a.v)
          .map(
            x =>
              `<li${x.v ? "" : ' class="zero"'} style="--p:${((x.v / mx) * 100).toFixed(1)}%"><span>${esc(x.name)}</span><b>${fmt(x.v)}</b></li>`
          )
          .join("") +
        "</ul></section>";
    }

    /* группировки и ники */
    const stay = (g, when, now) =>
      `<li${now ? ' class="now"' : ""}>${patch(g, "pc-tl-emb") || `<span class="pc-tl-emb">${patchSvg(g, factionColor(g), p.n)}</span>`}` +
      `<span>${g ? esc(g) : "Без группировки"}</span><small>${when}</small></li>`;
    const gh = (p.gh || []).slice().reverse();
    const service = gh.length
      ? gh
          .map((g, i) => {
            const from = dateFmt(data.dates[g[0]]),
              first = i === gh.length - 1;
            /* когда вступил в первую известную группировку, неизвестно - знаем только, что уже был в ней на эту дату */
            const since = first ? (g[1] ? "как минимум с " : "на ") + from : "с " + from;
            return stay(g[1], since + (i ? " по " + dateFmt(data.dates[gh[i - 1][0]]) : ", сейчас"), !i);
          })
          .join("")
      : stay(p.g, "по последней выгрузке", true);
    const nicks = (p.nh || [])
      .map(
        x =>
          `<li><span>${esc(x[1])} <i aria-label="стал">→</i> ${esc(x[2])}</span><small>${dateFmt(data.dates[x[0]])}</small></li>`
      )
      .join("");

    return (
      '<div class="pc-tools">' +
      (pers.length
        ? '<div class="pc-periods" role="group" aria-label="Прирост за период">' +
          pers
            .map(
              x =>
                `<button type="button" class="pc-pbtn${x.key === period ? " active" : ""}" data-pc-period="${x.key}" aria-pressed="${x.key === period}">${x.label}</button>`
            )
            .join("") +
          "</div>"
        : "") +
      `<p class="pc-period-note">${
        bi === null
          ? "Прирост появится после следующего обновления рейтинга"
          : stamp(data.dates[bi]) + " → " + stamp(data.dates[last]) + " МСК"
      }</p></div>` +
      '<div class="pc-tiles"><div class="pc-th" aria-hidden="true"><span>Место</span><span>Показатель</span><span>Значение</span><span>Прирост</span></div>' +
      tiles +
      '</div><div class="pc-cols">' +
      bosses +
      `<section class="pc-section"><h3>Послужной список</h3><ul class="pc-tl">${service}</ul>` +
      (nicks ? `<h3>Прежние позывные</h3><ul class="pc-tl pc-nicks">${nicks}</ul>` : "") +
      "</section></div>"
    );
  }

  /* входы */
  /* клик по нику в рейтинге: карточка открывается сразу на показателе текущей вкладки */
  /* строка рейтинга кликается целиком (в ник трудно попасть пальцем); выделение текста мышью карточку не открывает */
  const rowPlayer = t => {
    const tr = t.closest(".top100-table tbody tr");
    if (!tr || t.closest("a, button, input")) return null;
    const sel = window.getSelection && window.getSelection();
    if (sel && String(sel).trim()) return null;
    return tr.querySelector("[data-t100-player]");
  };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-t100-player]") || rowPlayer(e.target);
    if (!b) return;
    e.preventDefault();
    const nick = b.dataset.t100Player,
      tab = typeof currentTop100Tab === "string" ? currentTop100Tab : null;
    metric = tab;
    period = null;
    show();
    if (!data)
      document.getElementById("pcBody").innerHTML =
        '<div class="pc-loading"><i></i>Устанавливаем связь с сетью сталкеров…</div>';
    load()
      .then(() => open(idByNick[nick] || null))
      .catch(() => open(null));
  });

  document.addEventListener("click", e => {
    const a = e.target.closest("[data-pc-open]");
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    period = null;
    metric = null;
    const targetTab = a.dataset.pcOpenTab === "achievements" ? "achievements" : "stats";
    open(a.dataset.pcOpen, { tab: targetTab, award: a.dataset.pcAward });
  });
  document.addEventListener("keydown", e => {
    if (!root || root.hidden) return;
    if (e.key === "Escape") {
      const opened = root.querySelector('.pc-act-num[aria-expanded="true"]');
      if (opened) {
        toggleActivity(opened);
        return;
      }
      close();
    } else if (window.__trapTab) window.__trapTab(root, e);
  });
  /* ссылка /top100#p=ID */
  function fromHash() {
    const m = location.hash.match(/^#p=(.+)$/);
    if (m) {
      period = null;
      metric = null;
      /* испорченная ссылка (%E0 и т. п.) не роняет скрипт: просто не открываем карточку */
      let id;
      try {
        id = decodeURIComponent(m[1]);
      } catch {
        return;
      }
      open(id);
    }
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
