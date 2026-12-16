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
  /* нашивка группировки: каноничная эмблема из ui.js, для остальных - щиток в цвете группировки с буквой */
  function patchSvg(g, color, nick) {
    const e = g && window.__factionEmblem && window.__factionEmblem(g);
    if (e && e.svg) return '<svg viewBox="0 0 64 72" aria-hidden="true">' + e.svg + "</svg>";
    const c = escAttr(color),
      ch = esc(((g || nick || "").replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase());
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
    achStatus = "all",
    achCat = "all",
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
          ${days.length > 7 ? '<button type="button" data-days="7">7 дней</button>' : ""}
          ${days.length > 30 ? '<button type="button" data-days="30">30 дней</button>' : ""}
          <button type="button" data-days="0">Всё время</button></div>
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
  let lastAchFiltered = [];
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
        '<div class="pc-bar"><label class="pc-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="pcSearch" type="search" placeholder="Найти игрока по нику" autocomplete="off" aria-label="Найти игрока по нику" aria-controls="pcSuggest"></label>' +
        '<button type="button" class="pc-icon-btn" id="pcShare" title="Скопировать ссылку на карточку" aria-label="Скопировать ссылку на карточку" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg></button>' +
        '<button type="button" class="pc-icon-btn" id="pcClose" title="Закрыть" aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
        '<ul class="pc-suggest" id="pcSuggest" role="listbox" hidden></ul></div>' +
        '<div class="pc-body" id="pcBody"></div></div></div>'
    );
    root = document.getElementById("pcOverlay");
    root.addEventListener("click", e => {
      if (e.target.closest(".pc-act-chip, .pc-act-hide")) {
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
        renderCard();
        return;
      }
      const per = e.target.closest("[data-pc-period]");
      if (per) {
        period = per.dataset.pcPeriod;
        renderCard();
        return;
      }
      const tabBtn = e.target.closest("[data-pc-tab]");
      if (tabBtn) {
        cardTab = tabBtn.dataset.pcTab === "achievements" ? "achievements" : "stats";
        const visible = root.querySelector("#pcActivity:not([hidden])");
        renderCard();
        if (visible) {
          root.querySelector("#pcActivity").replaceWith(visible);
          root.querySelector(".pc-act-num").setAttribute("aria-expanded", "true");
        }
        root.querySelector(`.pc-card-tab[data-pc-tab="${cardTab}"]`)?.focus({ preventScroll: true });
        if (cardTab === "achievements") requestBoard(openSeq);
        return;
      }
      const zBtn = e.target.closest("[data-ach-zoom]");
      if (zBtn && window.ZoneAchievements && typeof window.ZoneAchievements.openBadgeModal === "function") {
        const id = zBtn.dataset.achZoom;
        const item = lastAchFiltered.find(x => x.id === id);
        if (item) {
          const p = data && data.players ? data.players[cur] : null;
          window.ZoneAchievements.openBadgeModal(item, {
            list: lastAchFiltered,
            board: achGlobalData,
            playerName: p ? p.n : "",
            trigger: zBtn
          });
        }
        return;
      }
      const filter = e.target.closest("[data-ach-status],[data-ach-cat],[data-ach-reset],[data-ach-go]");
      if (!filter) return;
      const { achStatus: status, achCat: category, achGo: goal } = filter.dataset;
      if (status) achStatus = status;
      else if (category) achCat = category;
      else achStatus = achCat = "all";
      refreshAchievements();
      if (goal) {
        const target = root.querySelector(`[data-ach-item="${goal}"]`);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "center" });
      } else if (!status && !category) root.querySelector('[data-ach-status="all"]')?.focus();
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
    achStatus = "all";
    achCat = "all";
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

  /* цвет и фото базы группировки - фон всего окна (за стеклом), а не только шапки */
  function skin(color, bg) {
    const dlg = root && root.querySelector(".pc-dialog");
    if (!dlg) return;
    if (color) dlg.style.setProperty("--f", color);
    else dlg.style.removeProperty("--f");
    if (bg) dlg.style.setProperty("--bg", bg);
    else dlg.style.removeProperty("--bg");
    dlg.classList.toggle("no-bg", !bg);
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
        if (cur !== id) achStatus = achCat = "all";
        cur = id;
        if (opts && opts.tab) cardTab = opts.tab === "achievements" ? "achievements" : "stats";
        document.getElementById("pcShare").hidden = !id;
        if (!id) {
          skin(null, "");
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
        renderCard();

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
          baseSearch = location.search;
        }
        history.replaceState(null, "", "/p/" + encodeURIComponent(loadedId));
        root.querySelector(".pc-dialog").focus({ preventScroll: true });
        root.querySelector(".pc-dialog").scrollTop = 0;
        if (opts?.award && cardTab === "achievements") {
          const jump = () => {
            if (seq !== openSeq || cardTab !== "achievements") return;
            const target = Array.from(root.querySelectorAll("[data-ach-item]")).find(
              x => x.dataset.achItem === opts.award
            );
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: "center" });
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
  function spark(pts, color) {
    if (pts.length < 2)
      return (
        '<svg class="pc-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24H100" stroke="' +
        color +
        '" stroke-opacity=".35" stroke-dasharray="3 3"/></svg>'
      );
    const t0 = pts[0][0],
      t1 = pts[pts.length - 1][0] || t0 + 1,
      vs = pts.map(p => p[1]),
      mn = Math.min(...vs),
      mx = Math.max(...vs);
    const X = t => ((t - t0) / (t1 - t0 || 1)) * 100,
      Y = v => (mx === mn ? 14 : 26 - ((v - mn) / (mx - mn)) * 22);
    const d = pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("");
    return (
      '<svg class="pc-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="' +
      d +
      'V28H0Z" fill="' +
      color +
      '" fill-opacity=".14"/><path d="' +
      d +
      '" fill="none" stroke="' +
      color +
      '" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>'
    );
  }
  function bigChart(pts, color, label) {
    if (pts.length < 2)
      return '<div class="pc-chart-empty">График появится после следующих обновлений рейтинга - пока известна одна точка.</div>';
    const narrow = window.innerWidth < 600,
      W = narrow ? 360 : 600,
      H = narrow ? 190 : 180,
      PL = 8,
      PR = 8,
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
    const dots = pts
      .map(
        p =>
          '<circle cx="' +
          X(p[0]).toFixed(1) +
          '" cy="' +
          Y(p[1]).toFixed(1) +
          '" r="3"><title>' +
          dateFmt(p[0]) +
          ": " +
          fmt(p[1]) +
          "</title></circle>"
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
    /* середина шкалы значений - третья подпись по вертикали */
    const midVal =
      mx - mn > 2
        ? '<text x="' +
          (W - PR) +
          '" y="' +
          (Y((mx + mn) / 2) - 4).toFixed(1) +
          '" text-anchor="end" class="pc-val pc-val-mid">' +
          fmt(Math.round((mx + mn) / 2)) +
          "</text>"
        : "";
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
      '" style="--c:' +
      color +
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
      pts
        .map(
          q =>
            '<line x1="' +
            X(q[0]).toFixed(1) +
            '" x2="' +
            X(q[0]).toFixed(1) +
            '" y1="' +
            PT +
            '" y2="' +
            (H - PB) +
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
      midVal +
      '<text x="' +
      (W - PR) +
      '" y="' +
      (Y(mx) - 4) +
      '" text-anchor="end" class="pc-val">' +
      fmt(mx) +
      "</text>" +
      (mx !== mn
        ? '<text x="' + (W - PR) + '" y="' + (Y(mn) - 4) + '" text-anchor="end" class="pc-val">' + fmt(mn) + "</text>"
        : "") +
      "</svg>"
    );
  }

  /* карточка */
  /* показатель по ключу: индекс в metrics, у уровня -1 (в ряду он стоит перед показателями); -2 - нет такого */
  const metricIndex = k => (k === "level" ? -1 : data.metrics.indexOf(k) >= 0 ? data.metrics.indexOf(k) : -2);
  const metaOf = k =>
    k === "level" ? { label: "Уровень", accent: "#e7f0f8" } : TAB[k] || { label: k, accent: "#54bfff" };
  const cur_ = (p, mi) => (mi < 0 ? p.l : p.v[mi]);

  /* Фильтры заменяют только содержимое вкладки, не закрывая график активности
     и не пересчитывая статистику, боссов и графики игрока на каждый клик. */
  let currentAwards = null;
  function refreshAchievements() {
    const wrap = root.querySelector(".pc-ach-root");
    if (!wrap || !currentAwards) return;
    const focus = wrap.contains(document.activeElement) ? document.activeElement.dataset : null;
    wrap.outerHTML = renderAchievements(currentAwards);
    if (focus) {
      for (const key of ["achStatus", "achCat", "achGo", "achItem"]) {
        if (!focus[key]) continue;
        const el = Array.from(root.querySelectorAll(".pc-ach-root [tabindex], .pc-ach-root button")).find(
          x => x.dataset[key] === focus[key]
        );
        el?.focus({ preventScroll: true });
      }
    }
  }
  function goalHint(it) {
    if (it.kind === "rank") return `Сейчас #${fmt(it.bestRank)} · цель #${it.target}`;
    if (it.series === "trail")
      return `Серия сейчас: ${currentAwards.stats.rhythm.current} дн. · рекорд ${it.current}/${it.target}`;
    if (it.id === "boss-all") {
      const p = data.players[cur];
      const left = (data.bosses || []).filter((_, i) => !p.b?.[i]);
      if (left.length) return "Остались: " + left.join(", ");
    }
    if (it.category === "bursts") return `Рекорд за сутки: ${fmt(it.current)} из ${fmt(it.target)}`;
    if (it.series === "pulse" || it.series === "fac-stay" || it.id === "fac-frequent")
      return `Рекорд: ${it.current} из ${it.target}`;
    return `Не хватает: ${fmt(it.target - it.current)}${it.unit ? " " + it.unit : ""}`;
  }
  function spotlight(achEval) {
    const ZA = window.ZoneAchievements;
    const close =
      ZA.filterItems(achEval.items, "in_progress", "all")[0] ||
      ZA.filterItems(achEval.items, "locked", "all").find(it => it.kind === "numeric" && it.tier === 1);
    const stats = achGlobalData?.stats;
    const rare =
      stats &&
      achEval.items
        .filter(x => x.status === "unlocked" && stats[x.id] > 0)
        .sort((a, b) => stats[a.id] - stats[b.id] || b.points - a.points)[0];
    const tile = (
      it,
      label,
      sub
    ) => `<button class="pc-ach-pick" type="button" data-ach-go="${it.id}" style="--ac:${it.color};--abg:${it.bg}">
      ${ZA.badgeHtml(it)}<span><small>${label}</small><b>${esc(it.name)}</b><span>${esc(sub)}</span></span><i aria-hidden="true">›</i></button>`;
    const next = achEval.summary.nextRank;
    const message = next
      ? `До звания «${esc(next.title)}»: <b>${fmt(next.remaining)} очк.</b>`
      : "Высшее звание получено";
    const goals =
      (close ? tile(close, "Ближайшая цель · +" + close.points, goalHint(close)) : "") +
      (rare
        ? tile(rare, "Самая редкая награда", ZA.formatOwnership(stats[rare.id], achGlobalData.totalPlayers).label)
        : "");
    return `<div class="pc-ach-next">${message}</div>` + (goals ? `<div class="pc-ach-picks">${goals}</div>` : "");
  }
  function renderAchievements(achEval) {
    const ZA = window.ZoneAchievements;
    if (!ZA || !achEval) return "";
    currentAwards = achEval;
    const sum = achEval.summary;
    const catLabels = Object.fromEntries(ZA.CATEGORIES.map(c => [c.key, c.label]));
    const statusTabs = [
      { key: "all", label: "Все", count: sum.total },
      { key: "unlocked", label: "Получены", count: sum.unlocked },
      { key: "in_progress", label: "В процессе", count: sum.inProgress },
      { key: "locked", label: "Не получены", count: sum.locked }
    ];
    const catCounts = {};
    for (const c of ZA.CATEGORIES) catCounts[c.key] = { u: 0, t: 0 };
    for (const it of achEval.items) {
      if (!catCounts[it.category]) continue;
      catCounts[it.category].t++;
      if (it.status === "unlocked") catCounts[it.category].u++;
    }
    const filtered = ZA.filterItems(achEval.items, achStatus, achCat);
    lastAchFiltered = filtered;
    const { current, best, breadth } = achEval.stats.rhythm;
    const bursts = achEval.stats.bursts || { activeDays: 0, maxDayRep: 0, maxDayBosses: 0, maxDayStashes: 0 };
    const rhythmNote =
      achCat === "rhythm"
        ? `<div class="pc-ach-rhythm">
      <div><span>Серия сейчас</span><b>${current} дн.</b></div><div><span>Лучшая серия</span><b>${best} дн.</b></div><div><span>Рост за день</span><b>${breadth} из 7</b></div><div><span>Дней с ростом</span><b>${bursts.activeDays} дн.</b></div>
      <p>Считаем дни с ростом хотя бы одного из семи показателей по последним снимкам суток (МСК). Пропуск прерывает серию, но рекорд сохраняется в пределах доступной истории.</p></div>`
        : achCat === "bursts"
          ? `<div class="pc-ach-rhythm">
      <div><span>Репутация / сутки</span><b>+${fmt(bursts.maxDayRep)}</b></div><div><span>Боссы / сутки</span><b>+${fmt(bursts.maxDayBosses)}</b></div><div><span>Тайники / сутки</span><b>+${fmt(bursts.maxDayStashes)}</b></div>
      <p>Личные суточные рекорды считаются по приросту между последними снимками соседних дней (МСК). В зачёт идёт лучший рывок за всю доступную историю.</p></div>`
          : "";

    const statusLine = it => {
      const u = it.unit ? " " + it.unit : "";
      if (it.status === "unlocked") {
        if (it.kind === "rank") return "Получено · лучшее место #" + fmt(it.bestRank);
        if (it.kind === "boolean") return "Получено";
        return "Получено · " + fmt(it.current) + " / " + fmt(it.target) + u;
      }
      if (it.status === "in_progress") {
        if (it.series === "trail" || it.series === "pulse") return goalHint(it) + " · " + it.pct + "%";
        if (it.kind === "rank") return "В процессе · сейчас #" + fmt(it.bestRank) + ", цель Топ-" + fmt(it.target);
        return "В процессе · " + fmt(it.current) + " / " + fmt(it.target) + u + " (" + it.pct + "%)";
      }
      if (it.kind === "rank")
        return it.bestRank ? "Не получено · сейчас #" + fmt(it.bestRank) : "Не получено · вне рейтингов";
      if (it.kind === "boolean") return "Не получено";
      return "Не получено · " + fmt(it.current) + " / " + fmt(it.target) + u;
    };

    const achRank = achGlobalData && achGlobalData.ranks ? achGlobalData.ranks[String(cur)] : null;
    const totalPlayers = achGlobalData && achGlobalData.totalPlayers ? Number(achGlobalData.totalPlayers) : 0;

    const ownHtml = it => {
      if (achGlobalData && achGlobalData.stats && totalPlayers > 0) {
        const cnt = Number(achGlobalData.stats[it.id]) || 0;
        const own = ZA.formatOwnership(cnt, totalPlayers);
        if (!cnt) return '<div class="pc-ach-own">Пока никто не получил</div>';
        return '<div class="pc-ach-own"><span>Есть у <b>' + esc(own.label) + "</b></span></div>";
      }
      return "";
    };

    const cardsHtml = filtered.length
      ? '<ul class="pc-ach-grid">' +
        filtered
          .map(it => {
            const barW = it.pct;
            return (
              `<li tabindex="-1" data-ach-item="${it.id}" class="pc-ach-card st-` +
              it.status +
              " r-" +
              it.rarity +
              '" style="--ac:' +
              escAttr(it.color) +
              ";--abg:" +
              escAttr(it.bg) +
              '">' +
              '<div class="pc-ach-main">' +
              ZA.badgeHtml(it, { zoomable: true }) +
              '<div class="pc-ach-info">' +
              '<div class="pc-ach-top">' +
              '<h4 class="pc-ach-name">' +
              esc(it.name) +
              "</h4>" +
              '<span class="pc-ach-pts" title="Очки за достижение">' +
              (it.status === "unlocked" ? '<span class="pc-ach-check" aria-hidden="true">✓</span> ' : "") +
              "+" +
              fmt(it.points) +
              "</span>" +
              "</div>" +
              '<p class="pc-ach-desc">' +
              esc(it.desc) +
              "</p>" +
              '<div class="pc-ach-prog">' +
              (it.kind === "numeric"
                ? `<div class="pc-ach-bar" aria-hidden="true"><i style="width:${barW}%"></i></div>`
                : "") +
              '<span class="pc-ach-state">' +
              esc(statusLine(it)) +
              (it.status === "in_progress" && !["trail", "pulse"].includes(it.series) && it.kind !== "rank"
                ? `<strong>${esc(goalHint(it))}</strong>`
                : "") +
              "</span>" +
              "</div>" +
              '<div class="pc-ach-meta">' +
              '<span class="pc-ach-rar">' +
              esc(it.rarityLabel) +
              "</span>" +
              '<span aria-hidden="true">·</span>' +
              "<span>" +
              esc(catLabels[it.category] || it.category) +
              "</span>" +
              "</div>" +
              "</div>" +
              "</div>" +
              ownHtml(it) +
              "</li>"
            );
          })
          .join("") +
        "</ul>"
      : '<div class="pc-ach-empty"><p>По выбранным фильтрам достижений не найдено.</p><button type="button" class="pc-ach-reset" data-ach-reset>Показать все достижения</button></div>';

    return (
      '<div class="pc-ach-root">' +
      '<section class="pc-section pc-ach-summary" aria-label="Сводка достижений">' +
      '<div class="pc-ach-sum-head">' +
      '<div class="pc-ach-score">' +
      '<span class="pc-ach-rank-lbl">' +
      esc(sum.rankTitle) +
      (achRank ? " · #" + fmt(achRank) + " в рейтинге" : "") +
      "</span>" +
      '<div class="pc-ach-score-val"><b>' +
      fmt(sum.earnedPoints) +
      "</b><span>из " +
      fmt(sum.totalPoints) +
      " очков</span></div>" +
      "</div>" +
      '<div class="pc-ach-counts">' +
      "<span>Получено: <b>" +
      fmt(sum.unlocked) +
      "</b></span>" +
      '<span aria-hidden="true">·</span>' +
      "<span>В процессе: <b>" +
      fmt(sum.inProgress) +
      "</b></span>" +
      '<span aria-hidden="true">·</span>' +
      "<span>Не получено: <b>" +
      fmt(sum.locked) +
      "</b></span>" +
      "</div>" +
      "</div>" +
      '<div class="pc-ach-meter" aria-hidden="true"><i style="width:' +
      sum.pctPoints +
      '%"></i></div>' +
      '<div class="pc-ach-sum-foot">' +
      '<p class="pc-ach-sum-note">Открыто ' +
      fmt(sum.unlocked) +
      " из " +
      fmt(sum.total) +
      " достижений (" +
      sum.pctCount +
      "%) · " +
      sum.pctPoints +
      "% очков каталога</p>" +
      '<a class="pc-ach-board-link" href="/achievements">Рейтинг по очкам →</a>' +
      "</div>" +
      spotlight(achEval) +
      "</section>" +
      '<div class="pc-ach-controls">' +
      '<div class="pc-ach-filters" role="group" aria-label="Статус достижений">' +
      statusTabs
        .map(
          st =>
            '<button type="button" class="pc-ach-fbtn' +
            (achStatus === st.key ? " active" : "") +
            '" data-ach-status="' +
            st.key +
            '" aria-pressed="' +
            (achStatus === st.key) +
            '">' +
            esc(st.label) +
            " <b>" +
            fmt(st.count) +
            "</b></button>"
        )
        .join("") +
      "</div>" +
      '<div class="pc-ach-cats" role="group" aria-label="Категории достижений">' +
      '<button type="button" class="pc-ach-cbtn' +
      (achCat === "all" ? " active" : "") +
      '" data-ach-cat="all" aria-pressed="' +
      (achCat === "all") +
      '">Все категории</button>' +
      ZA.CATEGORIES.map(
        c =>
          '<button type="button" class="pc-ach-cbtn' +
          (achCat === c.key ? " active" : "") +
          '" data-ach-cat="' +
          c.key +
          '" aria-pressed="' +
          (achCat === c.key) +
          '">' +
          esc(c.label) +
          " <span>" +
          catCounts[c.key].u +
          "/" +
          catCounts[c.key].t +
          "</span></button>"
      ).join("") +
      "</div>" +
      "</div>" +
      rhythmNote +
      `<div class="pc-ach-matches" role="status">Показано: ${filtered.length} из ${sum.total} ${achStatus !== "all" || achCat !== "all" ? '<button type="button" data-ach-reset>Сбросить</button>' : ""}</div>` +
      cardsHtml +
      "</div>"
    );
  }

  function renderCard() {
    const p = data.players[cur];
    if (!p) return;
    const M = data.metrics,
      last = data.dates.length - 1;
    const pers = availablePeriods();
    if (!pers.some(x => x.key === period)) period = pers.length ? pers[0].key : null;
    const per = PERIODS.find(x => x.key === period),
      bi = per ? baseIndex(per) : null;
    const color = factionColor(p.g);

    const delta = mi => {
      if (bi === null) return null;
      const was = valueAt(p, mi, bi);
      if (was === null) return undefined; // в начале периода данных нет
      return cur_(p, mi) - was;
    };
    const deltaMarkup = dv =>
      dv === null
        ? ""
        : dv === undefined
          ? '<span class="pc-delta new">нет данных</span>'
          : dv
            ? '<span class="pc-delta ' +
              (dv > 0 ? "up" : "down") +
              '">' +
              (dv > 0 ? "▲ " : "▼ ") +
              fmt(Math.abs(dv)) +
              "</span>"
            : '<span class="pc-delta same">без изменений</span>';

    const order = TOP100_TABS.map(t => t.key)
      .filter(k => M.includes(k))
      .concat("level");
    const tiles = order
      .map(k => {
        const mi = metricIndex(k),
          t = metaOf(k),
          rank = mi >= 0 ? p.r[mi] : null;
        return (
          '<button type="button" class="pc-tile' +
          (k === metric ? " active" : "") +
          '" data-pc-metric="' +
          k +
          '" aria-pressed="' +
          (k === metric) +
          '" style="--c:' +
          t.accent +
          '">' +
          '<span class="pc-tile-top"><span class="pc-tile-lbl">' +
          esc(t.label) +
          "</span>" +
          (rank
            ? '<span class="pc-rank' +
              (rank <= 3 ? " medal m" + rank : rank <= 100 ? " top" : "") +
              '" title="Место в рейтинге">#' +
              fmt(rank) +
              "</span>"
            : "") +
          "</span>" +
          "<b>" +
          fmt(cur_(p, mi)) +
          "</b>" +
          deltaMarkup(delta(mi)) +
          spark(series(p, mi), t.accent) +
          "</button>"
        );
      })
      .join("");

    /* выбранный показатель крупно */
    if (metricIndex(metric) < -1) metric = "reputation";
    const mi = metricIndex(metric),
      t = metaOf(metric),
      pts = series(p, mi);
    let perDay = "";
    if (pts.length > 1) {
      const days = (pts[pts.length - 1][0] - pts[0][0]) / DAY;
      if (days >= 1)
        perDay =
          "<span>В среднем <b>" +
          signed(Math.round((pts[pts.length - 1][1] - pts[0][1]) / days)) +
          "</b> в сутки</span>";
    }
    const rank = mi >= 0 ? p.r[mi] : null;
    const chart =
      '<section class="pc-section pc-chart-box" style="--c:' +
      t.accent +
      '"><div class="pc-sec-head"><h3><span class="pc-sec-pre">Динамика ·</span> ' +
      esc(t.label) +
      '</h3><div class="pc-chart-meta">' +
      (mi < 0
        ? ""
        : rank
          ? "<span>Место <b>" + fmt(rank) + "</b>" + (rank <= 100 ? " · в топ-100" : "") + "</span>"
          : "<span>Не в рейтинге</span>") +
      perDay +
      '</div></div><div class="pc-screen">' +
      bigChart(pts, t.accent, t.label) +
      "</div></section>";

    /* боссы */
    let bosses = "";
    if (data.bosses && data.bosses.length) {
      const mx = Math.max(1, ...p.b);
      bosses =
        '<section class="pc-section pc-bosses"><div class="pc-sec-head"><h3>Боссы</h3><span class="pc-sub">Уничтожено <b>' +
        fmt(p.v[M.indexOf("bosses")]) +
        '</b></span></div><ul class="pc-bars">' +
        data.bosses
          .map((b, i) => ({ b: b, v: p.b[i] }))
          .sort((a, b) => b.v - a.v)
          .map(
            x =>
              "<li" +
              (x.v ? "" : ' class="zero"') +
              "><span>" +
              esc(x.b) +
              '</span><i style="--w:' +
              ((x.v / mx) * 100).toFixed(1) +
              '%"></i><b>' +
              fmt(x.v) +
              "</b></li>"
          )
          .join("") +
        "</ul></section>";
    }

    /* группировки и ники */
    const gh = p.gh || [];
    let fac;
    const tlPatch = (name, col) =>
      '<span class="pc-tl-emb" aria-hidden="true">' +
      (window.__factionPatch ? window.__factionPatch(name, col) : patchSvg(name, col, p.n)) +
      "</span>";
    if (!gh.length)
      fac =
        '<li class="pc-tl-item now">' +
        tlPatch(p.g, color) +
        "<div><b>" +
        (p.g ? esc(p.g) : "Без группировки") +
        "</b><small>по последней выгрузке</small></div></li>";
    else
      fac = gh
        .slice()
        .reverse()
        .map((g, i, arr) => {
          const from = data.dates[g[0]],
            isFirst = i === arr.length - 1,
            to = i ? data.dates[arr[i - 1][0]] : null;
          /* когда вступил в первую известную группировку, неизвестно - знаем только, что уже был в ней на эту дату */
          const since = isFirst ? (g[1] ? "как минимум с " : "на ") + dateFmt(from) : "с " + dateFmt(from);
          return (
            '<li class="pc-tl-item' +
            (i ? "" : " now") +
            '">' +
            tlPatch(g[1], factionColor(g[1])) +
            "<div><b>" +
            (g[1] ? esc(g[1]) : "Без группировки") +
            "</b><small>" +
            since +
            (to ? " по " + dateFmt(to) : " · сейчас") +
            "</small></div></li>"
          );
        })
        .join("");
    const nicks = (p.nh || []).length
      ? '<p class="pc-nicks">Смена позывного: ' +
        p.nh
          .map(x => esc(x[1]) + " → " + esc(x[2]) + " <small>(" + dateFmt(data.dates[x[0]]) + ")</small>")
          .join("; ") +
        "</p>"
      : "";
    const faction =
      '<section class="pc-section"><div class="pc-sec-head"><h3>Послужной список</h3><span class="pc-sub">группировки</span></div><ul class="pc-tl">' +
      fac +
      "</ul>" +
      nicks +
      "</section>";

    const periodBtns =
      pers.length > 0
        ? '<div class="pc-periods" role="group" aria-label="Прирост за период">' +
          pers
            .map(
              x =>
                '<button type="button" class="top100-tab' +
                (x.key === period ? " active" : "") +
                '" data-pc-period="' +
                x.key +
                '" aria-pressed="' +
                (x.key === period) +
                '">' +
                x.label +
                "</button>"
            )
            .join("") +
          "</div>"
        : "";
    const fromTxt =
      bi !== null
        ? '<p class="pc-period-note">Прирост с ' +
          stamp(data.dates[bi]) +
          " по " +
          stamp(data.dates[last]) +
          " (МСК)</p>"
        : '<p class="pc-period-note">Прирост появится после следующего обновления рейтинга</p>';

    /* нашивки за места в рейтингах: лучшие места первыми */
    const places = M.map((k, i) => ({ k: k, r: p.r[i] }))
      .filter(x => x.r && x.r <= 100 && TAB[x.k])
      .sort((a, b) => a.r - b.r || TOP100_TABS.indexOf(TAB[a.k]) - TOP100_TABS.indexOf(TAB[b.k]));
    const best = places[0];
    const patches = places.length
      ? '<ul class="pc-patches" aria-label="Места в рейтингах">' +
        places
          .map(
            x =>
              '<li class="pc-patch-chip' +
              (x.r <= 3 ? " m" + x.r : x.r <= 10 ? " t10" : "") +
              '" style="--c:' +
              TAB[x.k].accent +
              '"><b>#' +
              x.r +
              "</b>" +
              esc(TAB[x.k].label) +
              "</li>"
          )
          .join("") +
        "</ul>"
      : "";
    /* особые нашивки, выданные вручную (awards.js): ID игрока -> список нашивок */
    const AW = window.ZONE_AWARDS || {};
    const awardList = ((AW.players && AW.players[cur]) || [])
      .map(k => AW.types && AW.types[k])
      .filter(a => a && a.name && a.icon);
    const awards = awardList.length
      ? '<ul class="pc-awards" aria-label="Особые нашивки">' +
        awardList
          .map(
            a =>
              '<li class="pc-award" style="--c:' +
              escAttr(a.color || "#e3b53c") +
              '"' +
              (a.desc ? ' title="' + escAttr(a.desc) + '"' : "") +
              '><img src="' +
              escAttr(a.icon) +
              '" alt="" width="40" height="45" decoding="async"><span><b>' +
              esc(a.name) +
              "</b>" +
              (a.desc ? "<small>" + esc(a.desc) + "</small>" : "") +
              "</span></li>"
          )
          .join("") +
        "</ul>"
      : "";
    const stampTxt = !best
      ? ""
      : best.r === 1
        ? '<span><span class="pc-no">№</span>1</span><small>' + esc(TAB[best.k].label) + "</small>"
        : best.r <= 10
          ? "Топ-10<small>Зоны</small>"
          : "";
    const emb = p.g && window.__factionEmblem ? window.__factionEmblem(p.g) : null;
    const bgSuffix = window.matchMedia && matchMedia("(max-width: 760px)").matches ? "-m" : "-1280";
    const bgUrl = emb ? "/assets/bg-" + emb.key + bgSuffix + ".webp" : "";
    const bg = emb
      ? ' style="--f:' + escAttr(color) + ";--bg:url(" + bgUrl + ')"'
      : ' style="--f:' + escAttr(color) + '"';
    const row = (k, v) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>";
    skin(color, bgUrl ? "url(" + bgUrl + ")" : "");

    /* активность за неделю - та же, что в штабе группировки (faction-card.js): build-factions.js считает
       её для всех игроков выгрузки и кладёт в factions-cards.json (players). Капсула появляется, когда
       данные дойдут (loadAct перерисовывает карточку); подсказка - личный расклад по показателям. */
    const actRow = actData && actData.players ? actData.players[String(cur)] : null;
    let actChip = "",
      actPanel = "";
    if (actRow) {
      let tip = "Активность за неделю";
      const parts = [];
      if (actRow.length > 1 && Array.isArray(actData.actAnchors)) {
        actData.actAnchors.forEach((anchor, mi) => {
          const g = actRow[1 + mi];
          if (!(g > 0 && anchor > 0)) return;
          const t = TAB[actData.actMetrics[mi]];
          parts.push([t ? t.label : actData.actMetrics[mi], g, Math.min(100, Math.round((g / anchor) * 100))]);
        });
        if (parts.length) tip += ": " + parts.map(x => x[0] + " +" + fmt(x[1]) + " (" + x[2] + ")").join(" · ");
      }
      actChip = `<div class="pc-act-chip" title="${escAttr(tip)}"><dt>Активность</dt><dd>
        <button type="button" class="pc-act-num" aria-label="Активность: ${fmt(actRow[0])} из 100. График по дням" aria-expanded="false" aria-controls="pcActivity">
        ${fmt(actRow[0])} <svg viewBox="0 0 20 14" width="18" height="14" aria-hidden="true"><path d="M1 12L7 5L11 9L19 1" stroke="currentColor" stroke-width="2" fill="none"/></svg></button></dd></div>`;
      const breakdown = parts.length
        ? `<ul class="pc-act-pop-list">${parts.map(([name, gain, points]) => `<li><span>${esc(name)}</span><b>+${fmt(gain)} (${points})</b></li>`).join("")}</ul>`
        : "<p>За последние 7 дней прироста не было.</p>";
      actPanel = `<section id="pcActivity" hidden aria-label="Динамика активности">
        <div class="pc-act-top"><strong>Активность по дням</strong><button type="button" class="pc-act-hide" aria-label="Свернуть график">×</button></div>
        <div class="pc-act-chart"></div>
        <details><summary>Разбор текущего балла · ${fmt(actRow[0])} из 100</summary>${breakdown}</details></section>`;
    }

    const ZA = window.ZoneAchievements;
    const leaderInfo = p.leaderInfo ?? actData?.leaders?.[cur];
    const achEval = ZA
      ? ZA.evaluate(p, { metrics: data.metrics, bosses: data.bosses, dates: data.dates, leaderInfo })
      : null;
    const achChip = achEval
      ? row(
          "Достижения",
          '<button type="button" class="pc-dossier-ach" data-pc-tab="achievements" title="Открыть вкладку достижений"><b>' +
            fmt(achEval.summary.earnedPoints) +
            "</b> <small>· " +
            achEval.summary.unlocked +
            "/" +
            achEval.summary.total +
            "</small></button>"
        )
      : "";
    const cardTabs = achEval
      ? '<div class="pc-card-tabs" role="tablist" aria-label="Разделы личного дела">' +
        '<button type="button" class="pc-card-tab' +
        (cardTab === "stats" ? " active" : "") +
        '" role="tab" aria-selected="' +
        (cardTab === "stats") +
        '" data-pc-tab="stats">Показатели</button>' +
        '<button type="button" class="pc-card-tab' +
        (cardTab === "achievements" ? " active" : "") +
        '" role="tab" aria-selected="' +
        (cardTab === "achievements") +
        '" data-pc-tab="achievements">Достижения <span class="pc-card-tab-num">' +
        achEval.summary.unlocked +
        "/" +
        achEval.summary.total +
        "</span></button></div>"
      : "";
    const tabContent =
      achEval && cardTab === "achievements"
        ? renderAchievements(achEval)
        : periodBtns +
          fromTxt +
          '<div class="pc-tiles">' +
          tiles +
          "</div>" +
          chart +
          '<div class="pc-cols">' +
          bosses +
          faction +
          "</div>";

    document.getElementById("pcBody").innerHTML =
      '<header class="pc-head' +
      (emb ? " has-bg" : "") +
      '"' +
      bg +
      ">" +
      '<div class="pc-head-strip"><span>ПДА // Личное дело <b><span class="pc-no">№</span>' +
      esc(String(cur).padStart(6, "0")) +
      "</b></span>" +
      '<span class="pc-signal' +
      (p.off ? " off" : "") +
      '"><i></i><span>' +
      (p.off ? "Сигнал потерян" : "Сигнал активен") +
      "</span></span></div>" +
      '<div class="pc-head-main"><div class="pc-patch">' +
      patchSvg(p.g, color, p.n) +
      '</div><div class="pc-head-text">' +
      '<span class="pc-callsign">Позывной</span><h2 id="pcTitle">' +
      esc(p.n) +
      "</h2>" +
      '<dl class="pc-dossier">' +
      row(
        "Группировка",
        p.g
          ? '<a class="pc-faction" href="/factions" data-fc-name="' +
              escAttr(p.g) +
              '" title="Карточка группировки">' +
              (window.__factionPatch ? window.__factionPatch(p.g, color, "pc-fac-emb") : "") +
              esc(p.g) +
              "</a>"
          : '<span class="pc-faction">' +
              (window.__factionPatch ? window.__factionPatch("", color, "pc-fac-emb") : "") +
              "Одиночка</span>"
      ) +
      (achEval ? row("Звание", ZA.rankBadgeHtml(achEval.summary.rankTitle)) : "") +
      row("Уровень", "<b>" + p.l + "</b>") +
      (p.z ? row("В Зоне", esc(p.z)) : "") +
      actChip +
      achChip +
      "</dl></div>" +
      (stampTxt ? '<div class="pc-stamp" aria-hidden="true">' + stampTxt + "</div>" : "") +
      "</div>" +
      actPanel +
      awards +
      patches +
      "</header>" +
      cardTabs +
      tabContent +
      '<p class="pc-foot"><span>Сеть сталкеров · история с ' +
      dateFmt(data.dates[0]) +
      "</span><span>Синхронизация: " +
      esc(data.updated || "") +
      " МСК</span></p>";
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
      const zm = document.getElementById("achZoomModal");
      if (zm && !zm.hidden) return;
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
