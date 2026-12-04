/* Сезонное оформление «Новый год в бункере» (снег, гирлянда, стол в блоке героя, иней, ёлка, Сидорович, снеговик, сталкер-Дед). */
(function (root) {
  "use strict";
  var SEASON_NY = { mode: "auto", from: "12-01", to: "01-15" };

  var KEY = "hotzNewYear";
  var GREET_KEY = "hotzNyGreeted";
  var EGG_PAGES = ["/", "/info", "/top100", "/compare", "/calculator", "/guides"];
  var EGG_NAMES = {
    "/": "Главная",
    "/info": "Информация",
    "/top100": "Топ-100",
    "/compare": "Сравнение игроков",
    "/calculator": "Калькулятор урона",
    "/guides": "Гайды"
  };

  function inSeasonWindow(season, date) {
    if (!season) return false;
    if (season.mode === "on") return true;
    if (season.mode !== "auto") return false;
    var now = date instanceof Date ? date : new Date();
    var md = ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
    /* окно может переходить через Новый год (from > to) */
    return season.from <= season.to ? md >= season.from && md <= season.to : md >= season.from || md <= season.to;
  }

  function normalizePref(val) {
    return val === "off" ? "off" : "on";
  }

  function normalizeEggPage(pathname) {
    var p = String(pathname || "/")
      .replace(/\.html$/, "")
      .replace(/\/index$/, "/");
    if (p.length > 1) p = p.replace(/\/$/, "");
    if (/^\/guide\//.test(p)) p = "/guides";
    if (/^\/info-/.test(p)) p = "/info";
    if (p === "/build") p = "/calculator";
    return EGG_PAGES.indexOf(p) >= 0 ? p : null;
  }

  function sanitizeFoundPages(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (p, i) {
      return EGG_PAGES.indexOf(p) >= 0 && list.indexOf(p) === i;
    });
  }

  function computeEggToast(rawList, page, hasMe) {
    var list = sanitizeFoundPages(rawList);
    var fresh = !!(page && EGG_PAGES.indexOf(page) >= 0 && list.indexOf(page) < 0);
    if (fresh) list = list.concat([page]);
    var total = EGG_PAGES.length;
    var left = EGG_PAGES.filter(function (p) {
      return list.indexOf(p) < 0;
    });
    var countText,
      hintText = "";
    if (list.length >= total) {
      countText = fresh
        ? "Все новогодние тайники Зоны найдены! " + total + " из " + total
        : "Все тайники найдены: " + total + " из " + total;
      hintText = hasMe
        ? "В вашем личном деле - звание «Снежный сталкер» ❄️"
        : "Отметьте себя в Топ-100 («Это я») - и в карточке появится звание ❄️";
    } else {
      countText = (fresh ? "Тайник найден: " : "Этот уже найден: ") + list.length + " из " + total;
      if (left.length <= 2) {
        hintText =
          "Ещё спрятан: " +
          left
            .map(function (p) {
              return EGG_NAMES[p];
            })
            .join(", ");
      }
    }
    return {
      list: list,
      fresh: fresh,
      unlocked: list.length >= total,
      countText: countText,
      hintText: hintText
    };
  }

  function isHomePage(pathname) {
    var p = String(pathname || "/")
      .replace(/\.html$/, "")
      .replace(/\/index$/, "/");
    if (p.length > 1) p = p.replace(/\/$/, "");
    return p === "/";
  }

  function rollSnowmanHit(hitRatioY, combo, randVal) {
    var r = typeof randVal === "number" ? randVal : Math.random();
    var y = typeof hitRatioY === "number" ? Math.max(0, Math.min(1, hitRatioY)) : 0.5;
    var streak = typeof combo === "number" && combo > 0 ? Math.floor(combo) : 1;
    var headshot = y <= 0.38;
    var crit = headshot ? r < 0.72 : r < 0.22 || streak % 5 === 0;
    var base = Math.round(115 + r * 52);
    var mult = headshot ? 1.55 : crit ? 1.45 : 1;
    var damage = Math.round(base * mult);
    var label = headshot ? "ГОЛОВА! -" + damage : crit ? "КРИТ! -" + damage : "-" + damage;
    return {
      damage: damage,
      crit: crit,
      headshot: headshot,
      streak: streak,
      label: label
    };
  }

  function getSeasonId(date) {
    var now = date instanceof Date ? date : new Date();
    var y = now.getFullYear();
    var m = now.getMonth();
    return m >= 6 ? y + "-" + (y + 1) : y - 1 + "-" + y;
  }

  function pluralDaysRu(n) {
    var k = Math.abs(n) % 100;
    var k1 = k % 10;
    if (k >= 11 && k <= 19) return n + " дней";
    if (k1 === 1) return n + " день";
    if (k1 >= 2 && k1 <= 4) return n + " дня";
    return n + " дней";
  }

  function getGreetingContent(date) {
    var now = date instanceof Date ? date : new Date();
    var m = now.getMonth();
    var day = now.getDate();
    if (m === 11) {
      var nextYear = now.getFullYear() + 1;
      var daysLeft = Math.max(1, 32 - day);
      return {
        upcoming: true,
        targetYear: nextYear,
        badge: "ПДА // С НАСТУПАЮЩИМ " + nextYear,
        countdown: "До Нового года: " + pluralDaysRu(daysLeft),
        title: "С наступающим Новым годом, сталкер!",
        text: "Пока над Кордоном кружит снег, загляни на огонёк в бункер: пусть в новом году аномалии обходят стороной, ПДА ловит только добрые вести, а каждый рейд приносит достойный хабар.",
        cta: "С наступающим!"
      };
    }
    var curYear = now.getFullYear();
    return {
      upcoming: false,
      targetYear: curYear,
      badge: "ПДА // ЭФИР БУНКЕРА · " + curYear,
      countdown: "С Новым " + curYear + " годом!",
      title: "С Новым годом, сталкер!",
      text: "Куранты пробили над Зоной: пусть весь год болты попадают точно в цель, в схроне не переводится хабар, а рядом всегда будут надёжные товарищи.",
      cta: "В Зону!"
    };
  }

  function shouldShowGreeting(storedSeasonId, prefMode, date) {
    if (normalizePref(prefMode) === "off") return false;
    return String(storedSeasonId || "") !== getSeasonId(date);
  }

  function drawSidorLine(lines, state, randFn) {
    if (!Array.isArray(lines) || !lines.length) {
      return { line: "", index: -1, state: { bag: [], last: -1 } };
    }
    var rng = typeof randFn === "function" ? randFn : Math.random;
    var n = lines.length;
    var s = state && typeof state === "object" ? state : {};
    var last = typeof s.last === "number" && s.last >= 0 && s.last < n ? Math.floor(s.last) : -1;
    var bag = Array.isArray(s.bag)
      ? s.bag.filter(function (idx, pos, arr) {
          return typeof idx === "number" && idx >= 0 && idx < n && Math.floor(idx) === idx && arr.indexOf(idx) === pos;
        })
      : [];

    if (!bag.length) {
      for (var k = 0; k < n; k++) bag.push(k);
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(rng() * (i + 1));
        if (j < 0) j = 0;
        if (j > i) j = i;
        var tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      /* при новом круге не ставим последней (первой к выдаче) ту же реплику, что была только что */
      if (n > 1 && bag[bag.length - 1] === last) {
        var swapIdx = 0;
        var held = bag[bag.length - 1];
        bag[bag.length - 1] = bag[swapIdx];
        bag[swapIdx] = held;
      }
    }

    var nextIdx = bag.pop();
    var nextState = { bag: bag, last: nextIdx };
    return {
      line: lines[nextIdx],
      index: nextIdx,
      state: nextState
    };
  }

  var api = {
    SEASON_NY: SEASON_NY,
    KEY: KEY,
    GREET_KEY: GREET_KEY,
    EGG_PAGES: EGG_PAGES,
    EGG_NAMES: EGG_NAMES,
    inSeasonWindow: inSeasonWindow,
    normalizePref: normalizePref,
    isHomePage: isHomePage,
    rollSnowmanHit: rollSnowmanHit,
    getSeasonId: getSeasonId,
    pluralDaysRu: pluralDaysRu,
    getGreetingContent: getGreetingContent,
    shouldShowGreeting: shouldShowGreeting,
    drawSidorLine: drawSidorLine,
    normalizeEggPage: normalizeEggPage,
    sanitizeFoundPages: sanitizeFoundPages,
    computeEggToast: computeEggToast
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HOTZ_NY_CORE = api;

  if (typeof document === "undefined" || !document.createElement) return;

  var V = "__NY_V__";
  var d = document;
  var docEl = d.documentElement;
  root.HOTZ_NY_V = V.indexOf("__") === 0 ? "" : V;

  if (!inSeasonWindow(SEASON_NY, new Date())) return;

  function pref() {
    var v = "on";
    try {
      v = localStorage.getItem(KEY) || "on";
    } catch (e) {}
    return normalizePref(v);
  }
  function q(u) {
    return root.HOTZ_NY_V ? u + "?v=" + root.HOTZ_NY_V : u;
  }
  function asset(name) {
    return q("/assets/newyear/" + name + ".webp");
  }

  var loaded = false;
  function load() {
    if (loaded) return;
    loaded = true;
    /* фото стола в бункере для .home-hero с хэшем версии */
    docEl.style.setProperty("--ny-hero", 'url("' + asset("bunker-hero") + '")');
    docEl.style.setProperty("--ny-hero-800", 'url("' + asset("bunker-hero-800") + '")');
    var l = d.createElement("link");
    l.rel = "stylesheet";
    l.href = q("/newyear.css");
    d.head.appendChild(l);
    var s = d.createElement("script");
    s.src = q("/newyear.js");
    s.defer = true;
    d.head.appendChild(s);
  }

  function apply(mode) {
    var on = mode !== "off";
    docEl.classList.toggle("ny", on);
    if (on) load();
    if (root.HOTZ_NY) root.HOTZ_NY[on ? "start" : "stop"]();
    var b = d.getElementById("nyToggle");
    if (b) {
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.title = "Новый год в Зоне: " + (on ? "вкл" : "выкл");
    }
  }

  function button() {
    var header = d.querySelector(".header-tools") || d.querySelector(".header-inner");
    if (!header) return;

    var b = d.getElementById("nyToggle"),
      box = b && b.parentNode;
    if (b && b.dataset.ready) return;
    docEl.classList.add("ny-season");
    var fresh = !b;
    if (fresh) {
      box = d.createElement("div");
      box.className = "ny-switch";
      b = d.createElement("button");
      b.type = "button";
      b.id = "nyToggle";
      b.className = "ny-toggle";
      b.setAttribute("aria-label", "Новогоднее оформление в Зоне");
      b.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<path class="ny-t-star" d="M12 2.5v19M3.77 7.25l16.46 9.5M20.23 7.25l-16.46 9.5"/>' +
        '<path class="ny-t-arms" d="M9.6 4.7 12 7l2.4-2.3M9.6 19.3 12 17l2.4 2.3M4.7 10.2 7.8 9.6 7.1 6.5M19.3 13.8l-3.1.6.7 3.1M16.9 6.5l-.7 3.1 3.1.6M7.1 17.5l.7-3.1-3.1-.6"/>' +
        '<circle class="ny-t-core" cx="12" cy="12" r="2.2"/></svg>';
    }
    b.dataset.ready = "1";
    b.addEventListener("click", function () {
      var next = pref() === "on" ? "off" : "on";
      try {
        localStorage.setItem(KEY, next);
      } catch (e) {}
      apply(next);
    });
    if (!fresh) return;
    box.appendChild(b);
    var theme = d.getElementById("themeSwitch");
    if (theme && theme.parentNode === header) header.insertBefore(box, theme);
    else header.appendChild(box);
  }

  function init() {
    button();
    apply(pref());
  }
  if (pref() !== "off") {
    docEl.classList.add("ny");
    load();
  }
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", init);
  else init();
})(typeof window !== "undefined" ? window : globalThis);
