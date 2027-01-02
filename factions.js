/* Группировки: рейтинг (знамёна тройки и порядок карточек), поиск, фильтры. */
"use strict";

(function () {
  var main = document.getElementById("main");
  if (main && main.dataset.history && !window.TOP100_HISTORY) window.TOP100_HISTORY = { id: main.dataset.history };
  var input = document.getElementById("fxSearch"),
    list = document.getElementById("factionsList"),
    rank = document.querySelector("[data-fx-rank]");
  if (!input || !list || !rank) return;
  var empty = document.getElementById("fxEmpty"),
    count = document.getElementById("fxCount"),
    sort = document.getElementById("fxSort"),
    leads = document.getElementById("fxLeads"),
    hire = document.querySelector("[data-fx-hire]"),
    hint = rank.querySelector("[data-fx-rank-hint]"),
    custom = rank.querySelector("[data-rank-custom]"),
    from = rank.querySelector("[data-rank-from]"),
    to = rank.querySelector("[data-rank-to]"),
    cards = all(".fx-card", list),
    filters = all("[data-fx-filter]"),
    tabs = all("[data-rank-metric]", rank),
    periods = all("[data-rank-period]", rank),
    /* сборка уже расставила карточки по активности за период из разметки (RANK_PERIOD в build-factions.js) */
    state = { metric: "activity", period: pressed(periods, "rankPeriod") || "all", filter: "all" },
    hist = null,
    loading = null,
    turn = 0;

  function all(sel, root) {
    return [].slice.call((root || document).querySelectorAll(sel));
  }
  function pressed(btns, key) {
    var on = btns.filter(function (b) {
      return b.getAttribute("aria-pressed") === "true";
    })[0];
    return on ? on.dataset[key] : "";
  }
  function press(btns, key, value) {
    btns.forEach(function (b) {
      var on = b.dataset[key] === value;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .trim();
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function fmt(n) {
    return Number(n || 0)
      .toLocaleString("ru-RU")
      .replace(/[\u202f\u00a0]/g, " ");
  }
  function numOf(card, key) {
    return Number(card.dataset[key] || 0);
  }
  function plural(n) {
    var a = n % 10,
      b = n % 100;
    return (
      n +
      " " +
      (a === 1 && b !== 11 ? "группировка" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "группировки" : "группировок")
    );
  }

  /* ---- поиск и фильтры ---- */
  var pass = {
    all: function () {
      return true;
    },
    hiring: function (card) {
      return card.classList.contains("fx-hiring");
    },
    free: function (card) {
      return numOf(card, "free") > 0;
    }
  };
  all("[data-fx-num]").forEach(function (el) {
    el.textContent = cards.filter(pass[el.dataset.fxNum] || pass.all).length;
  });
  function apply() {
    var q = norm(input.value),
      shown = 0;
    cards.forEach(function (card) {
      var byName = !q || norm(card.dataset.name).indexOf(q) >= 0,
        found = [];
      if (q && !byName) {
        var names = [];
        try {
          names = JSON.parse(card.dataset.players || "[]");
        } catch (e) {}
        found = names.filter(function (n) {
          return norm(n).indexOf(q) >= 0;
        });
      }
      var ok = (byName || found.length > 0) && pass[state.filter](card);
      card.hidden = !ok;
      /* нашли по бойцу - подсказываем, кто именно в составе */
      var note = card.querySelector(".fx-found");
      if (note) {
        note.hidden = !found.length;
        note.textContent = found.length
          ? "В составе: " + found.slice(0, 3).join(", ") + (found.length > 3 ? " и ещё " + (found.length - 3) : "")
          : "";
      }
      card.classList.toggle("fx-has-found", found.length > 0);
      if (ok) shown++;
    });
    if (empty) empty.hidden = shown > 0;
    if (count) count.textContent = shown === cards.length ? plural(shown) : shown + " из " + cards.length;
  }
  function setFilter(key) {
    state.filter = pass[key] ? key : "all";
    press(filters, "fxFilter", state.filter);
    apply();
  }

  /* ---- рейтинг ---- */
  function days() {
    return (hist && hist.dates) || [];
  }
  function indexAt(date) {
    var idx = -1,
      dates = days();
    for (var i = 0; i < dates.length && dates[i] <= date; i++) idx = i;
    return idx;
  }
  function addDays(iso, n) {
    var d = new Date(iso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function short(iso) {
    return iso.split("-").reverse().join(".");
  }
  /* границы периода в истории: { a, b, label } или { error } ; null - всё время */
  function range() {
    if (state.period === "all") return null;
    var dates = days(),
      last = dates.length - 1;
    if (last < 0) return { error: "История пока недоступна" };
    if (state.period === "custom") {
      if (!from.value || !to.value) return { error: "Выберите обе даты" };
      if (from.value > to.value) return { error: "Дата начала позже даты конца" };
      var a = Math.max(0, indexAt(from.value)),
        b = Math.max(0, indexAt(to.value));
      return { a: a, b: b, label: "с " + short(dates[a]) + " по " + short(dates[b]) };
    }
    var n = { d1: 1, d7: 7, d30: 30 }[state.period],
      target = addDays(dates[last], -n),
      start = Math.max(0, indexAt(target));
    return {
      a: start,
      b: last,
      label:
        { d1: "за сутки", d7: "за неделю", d30: "за месяц" }[state.period] +
        (target < dates[0] ? " (с " + short(dates[0]) + ")" : "")
    };
  }
  function gain(card, key, r) {
    var series = hist.factions[card.id],
      arr = series && series[key];
    return arr ? Math.max(0, Number(arr[r.b] || 0) - Number(arr[r.a] || 0)) : 0;
  }
  /* балл каждой карточки по выбранному показателю и периоду */
  function values(r) {
    if (!r)
      return cards.map(function (c) {
        return numOf(c, state.metric);
      });
    if (state.metric !== "activity")
      return cards.map(function (c) {
        return gain(c, state.metric, r);
      });
    /* активность за период: среднее по показателям, лучший прирост по каждому - 100 */
    var sums = cards.map(function () {
        return 0;
      }),
      used = 0;
    hist.metrics.forEach(function (m) {
      var col = cards.map(function (c) {
          return gain(c, m, r);
        }),
        max = Math.max.apply(null, col);
      if (!max) return;
      used++;
      col.forEach(function (v, i) {
        sums[i] += (v / max) * 100;
      });
    });
    return sums.map(function (v) {
      return used ? Math.round(v / used) : 0;
    });
  }
  function labelOf(metric) {
    var b = tabs.filter(function (t) {
      return t.dataset.rankMetric === metric;
    })[0];
    return b ? b.textContent.trim() : metric;
  }
  function drawLeads(rows, show) {
    if (!leads) return;
    leads.innerHTML = rows
      .slice(0, 3)
      .map(function (x, i) {
        var name = x.card.querySelector(".fx-name"),
          emblem = x.card.querySelector(".fx-emblem svg");
        return (
          '<li class="fx-lead fx-lead-' +
          (i + 1) +
          '" style="--fx:' +
          esc(x.card.style.getPropertyValue("--fx")) +
          '"><a href="' +
          esc(name.getAttribute("href")) +
          '" data-fc-open="' +
          esc(name.dataset.fcOpen) +
          '"><em>' +
          (i + 1) +
          "</em><b>" +
          esc(name.textContent) +
          "</b><strong>" +
          show(x.v) +
          '</strong><i class="fx-flag" aria-hidden="true">' +
          (emblem ? emblem.outerHTML : "") +
          "</i></a></li>"
        );
      })
      .join("");
  }
  function order() {
    var key = sort ? sort.value : "rank";
    cards
      .slice()
      .sort(function (a, b) {
        var d = key === "rank" ? 0 : numOf(b, key) - numOf(a, key);
        if (!d && key === "level") d = numOf(b, "members") - numOf(a, "members");
        return d || a.fxPlace - b.fxPlace;
      })
      .forEach(function (card) {
        list.appendChild(card);
      });
  }
  function draw() {
    var r = range();
    if (r && r.error) return setHint(r.error);
    var activity = state.metric === "activity",
      label = labelOf(state.metric),
      vals = values(r),
      max = activity ? 100 : Math.max.apply(null, vals.concat(1)),
      show = function (v) {
        return (r && !activity && v > 0 ? "+" : "") + fmt(v);
      };
    var rows = cards
      .map(function (card, i) {
        return { card: card, v: vals[i] };
      })
      .sort(function (x, y) {
        return (
          y.v - x.v ||
          numOf(y.card, "members") - numOf(x.card, "members") ||
          x.card.dataset.name.localeCompare(y.card.dataset.name, "ru")
        );
      });
    rows.forEach(function (x, i) {
      x.card.fxPlace = i + 1;
      x.card.querySelector("[data-fx-place]").textContent = i + 1;
      x.card.querySelector("[data-fx-value]").textContent = show(x.v);
      x.card.querySelector("[data-fx-unit]").textContent = label.toLowerCase();
      x.card.querySelector("[data-fx-bar]").style.width = (x.v > 0 ? Math.max(2, (x.v / max) * 100) : 0) + "%";
    });
    drawLeads(rows, show);
    order();
    var when = r ? r.label : "за всё время";
    setHint(
      activity
        ? "Индекс активности: среднее по " +
            (r ? "приросту показателей " + when : "всем показателям текущего состава") +
            ", лучший результат по каждому - 100"
        : label +
            ": " +
            (r ? "прирост " + when : "суммарно за всё время по текущему составу") +
            /* таланты меряются усилием: поздний шаг весит больше десятка первых */
            (state.metric === "talents" ? ", в цене шагов прокачки" : "")
    );
  }
  function setHint(text) {
    if (hint) hint.textContent = text;
  }
  function load() {
    if (loading) return loading;
    var ver = (main && main.dataset.history) || "";
    loading = fetch("/factions-rank-history.json" + (ver ? "?v=" + encodeURIComponent(ver) : ""))
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (d) {
        hist = d;
      })
      .catch(function (e) {
        loading = null;
        throw e;
      });
    return loading;
  }
  /* за период нужна история: грузим её при первом переключении, стартовый вид уже посчитан сборкой */
  function refresh() {
    var mine = ++turn;
    if (state.period === "all" || hist) return draw();
    setHint("Загружаем историю…");
    load().then(
      function () {
        /* пока история грузилась, могли нажать другую вкладку - рисует последний запрос */
        if (mine === turn) draw();
      },
      function () {
        if (mine === turn) setHint("Не удалось загрузить историю. Проверьте соединение и попробуйте ещё раз");
      }
    );
  }

  /* ---- события ---- */
  input.addEventListener("input", apply);
  filters.forEach(function (b) {
    b.addEventListener("click", function () {
      setFilter(b.dataset.fxFilter);
    });
  });
  all("[data-fx-reset]").forEach(function (b) {
    b.addEventListener("click", function () {
      input.value = "";
      setFilter("all");
      input.focus({ preventScroll: true });
    });
  });
  if (hire)
    hire.addEventListener("click", function () {
      input.value = "";
      setFilter("hiring");
      var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.querySelector(".fx-tools").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    });
  if (sort) sort.addEventListener("change", order);
  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      state.metric = b.dataset.rankMetric;
      press(tabs, "rankMetric", state.metric);
      if (b.scrollIntoView && b.parentNode.scrollWidth > b.parentNode.clientWidth)
        b.parentNode.scrollTo({
          left: b.offsetLeft - (b.parentNode.clientWidth - b.offsetWidth) / 2,
          behavior: "smooth"
        });
      refresh();
    });
  });
  periods.forEach(function (b) {
    b.addEventListener("click", function () {
      state.period = b.dataset.rankPeriod;
      press(periods, "rankPeriod", state.period);
      custom.hidden = state.period !== "custom";
      refresh();
    });
  });
  rank.querySelector("[data-rank-apply]").addEventListener("click", refresh);
  [from, to].forEach(function (el) {
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter") refresh();
    });
  });

  cards.forEach(function (card, i) {
    card.fxPlace = i + 1;
  });
  /* поле поиска и сортировку браузер может восстановить после «Назад» */
  if (sort && sort.value !== "rank") order();
  apply();
})();
