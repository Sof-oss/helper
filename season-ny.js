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

  var WEAPON_ORDER = ["gauss", "gl", "grenade", "auto", "pistol", "knife"];
  var DEFAULT_CALC = {
    weapons: {
      gauss: { name: "Гаусс", damage: 367, critChance: 0, critBonus: 100, kind: "paid" },
      gl: { name: "Гранатомёт", damage: 115, critChance: 0, critBonus: 40, kind: "paid" },
      grenade: { name: "Граната", damage: 56, critChance: 0, critBonus: 20, kind: "paid" },
      auto: { name: "Автомат", damage: 55, firstBonus: 0, kind: "free" },
      pistol: { name: "Пистолет", damage: 49, firstBonus: 0, kind: "free" },
      knife: { name: "Нож", damage: 47, firstBonus: 0, kind: "free" }
    }
  };

  function fmtNumRu(n) {
    var s = String(Math.max(0, Math.round(Number(n) || 0)));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function rollSnowmanShot(calcSnapshot, weaponKey, shotIndex, randVal) {
    var weapons = (calcSnapshot && calcSnapshot.weapons) || DEFAULT_CALC.weapons;
    var order = WEAPON_ORDER.filter(function (k) {
      return weapons[k] && typeof weapons[k].damage === "number";
    });
    if (!order.length) order = WEAPON_ORDER;
    var idx = typeof shotIndex === "number" && shotIndex > 0 ? Math.floor(shotIndex) : 1;
    var key = weaponKey && weapons[weaponKey] ? weaponKey : order[(idx - 1) % order.length];
    var w = weapons[key] || DEFAULT_CALC.weapons.gauss;
    var base = Math.max(0, Math.round(Number(w.damage) || 0));
    var r = typeof randVal === "number" ? randVal : Math.random();
    var crit = false;
    var ambush = false;
    var damage = base;
    var label;

    if (w.kind === "paid") {
      var chance = Math.max(0, Math.min(1, Number(w.critChance) || 0));
      var critBonus = Math.max(0, Math.round(Number(w.critBonus) || 0));
      if (chance > 0 && r < chance) {
        crit = true;
        damage = base + critBonus;
      }
      label = (crit ? "КРИТ! " : "") + w.name + " -" + fmtNumRu(damage);
    } else {
      var firstBonus = Math.max(0, Number(w.firstBonus) || 0);
      if (idx === 1 && firstBonus > 0) {
        ambush = true;
        damage = Math.round(base * (1 + firstBonus));
      }
      label = (ambush ? "ЗАСАДА! " : "") + w.name + " -" + fmtNumRu(damage);
    }

    return {
      weaponKey: key,
      weaponName: w.name,
      damage: damage,
      crit: crit,
      ambush: ambush,
      streak: idx,
      label: label
    };
  }

  function getSeasonId(date) {
    var now = date instanceof Date ? date : new Date();
    var y = now.getFullYear();
    var m = now.getMonth();
    return m >= 6 ? y + "-" + (y + 1) : y - 1 + "-" + y;
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function getSeasonPhase(date) {
    var now = date instanceof Date ? date : new Date();
    var m = now.getMonth() + 1;
    var d = now.getDate();
    if (m === 12) return d === 31 ? "eve" : "pre-ny";
    if (m === 1) {
      if (d >= 1 && d <= 6) return "ny-week";
      if (d === 7) return "christmas";
      if (d === 13 || d === 14) return "old-ny";
      if (d >= 8 && d <= 12) return "mid-jan";
      if (d === 15) return "finale";
    }
    return "pre-ny";
  }

  function getCountdownToMidnight(date) {
    var now = date instanceof Date ? date : new Date();
    var end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
    var totalSeconds = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
    var hours = Math.floor(totalSeconds / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    var hhmmss = pad2(hours) + ":" + pad2(minutes) + ":" + pad2(seconds);
    return {
      hours: hours,
      minutes: minutes,
      seconds: seconds,
      totalSeconds: totalSeconds,
      hhmmss: hhmmss,
      text: "До курантов: " + hhmmss
    };
  }

  function hasFireworks(date) {
    var phase = getSeasonPhase(date);
    return phase === "ny-week" || phase === "christmas" || phase === "old-ny";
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
    var phase = getSeasonPhase(now);
    var day = now.getDate();
    var curYear = now.getFullYear();
    var nextYear = now.getMonth() === 11 ? curYear + 1 : curYear;

    if (phase === "eve") {
      var cd = getCountdownToMidnight(now);
      return {
        phase: "eve",
        upcoming: true,
        liveCountdown: true,
        fireworks: false,
        targetYear: nextYear,
        badge: "ПДА // КАНУН НОВОГО ГОДА",
        countdown: cd.text,
        title: "Последние часы до Нового " + nextYear + " года!",
        text: "Над бункером уже сгустилась новогодняя ночь, до курантов остались считанные часы. Запасай мандарины, заряжай фонарь и встречай Новый год без аномалий на пути!",
        cta: "Ждём курантов!"
      };
    }

    if (phase === "ny-week") {
      return {
        phase: "ny-week",
        upcoming: false,
        liveCountdown: false,
        fireworks: true,
        targetYear: curYear,
        badge: "ПДА // ЭФИР БУНКЕРА · " + curYear,
        countdown: "1-7 января · Новогодний салют",
        title: "С Новым " + curYear + " годом, сталкер!",
        text: "Куранты пробили, над Зоной гремит праздничный салют! Пусть весь год болты ложатся точно в цель, в схроне всегда лежит редкий артефакт, а рядом будут надёжные товарищи.",
        cta: "С Новым годом!"
      };
    }

    if (phase === "christmas") {
      return {
        phase: "christmas",
        upcoming: false,
        liveCountdown: false,
        fireworks: true,
        christmas: true,
        targetYear: curYear,
        badge: "ПДА // РОЖДЕСТВО В ЗОНЕ",
        countdown: "7 января · Светлого Рождества",
        title: "С Рождеством, сталкер!",
        text: "Даже над суровой Зоной сегодня горит рождественская звезда. Пусть в бункере всегда будет тепло, близкие будут здоровы, а каждый рейд приносит только добрые вести.",
        cta: "С Рождеством!"
      };
    }

    if (phase === "old-ny") {
      return {
        phase: "old-ny",
        upcoming: false,
        liveCountdown: false,
        fireworks: true,
        oldNewYear: true,
        targetYear: curYear,
        badge: "ПДА // СТАРЫЙ НОВЫЙ ГОД",
        countdown: "13-14 января · Старый Новый год",
        title: "Со Старым Новым годом, сталкер!",
        text: "Время поднять кружку горячего чая у костра и красиво проводить зимние праздники в Зоне. Пусть твёрдая рука, верный хабар и удача не покидают тебя весь год!",
        cta: "За удачу!"
      };
    }

    if (phase === "pre-ny") {
      var daysLeft = Math.max(1, 32 - day);
      return {
        phase: "pre-ny",
        upcoming: true,
        liveCountdown: false,
        fireworks: false,
        targetYear: nextYear,
        badge: "ПДА // С НАСТУПАЮЩИМ " + nextYear,
        countdown: "До Нового года: " + pluralDaysRu(daysLeft),
        title: "С наступающим Новым годом, сталкер!",
        text: "Пока над Кордоном кружит снег, загляни на огонёк в бункер: пусть в новом году аномалии обходят стороной, ПДА ловит только добрые вести, а каждый рейд приносит достойный хабар.",
        cta: "С наступающим!"
      };
    }

    return {
      phase: phase,
      upcoming: false,
      liveCountdown: false,
      fireworks: false,
      targetYear: curYear,
      badge: "ПДА // ЗИМА В ЗОНЕ · " + curYear,
      countdown: "С Новым " + curYear + " годом!",
      title: "С Новым годом, сталкер!",
      text: "Зимние рейды в самом разгаре: пусть выброс обходит стороной, в термосе не остывает горячий чай, а каждый выстрел находит свою цель.",
      cta: "В Зону!"
    };
  }

  function greetingToken(date) {
    var seasonId = getSeasonId(date);
    var phase = getSeasonPhase(date);
    if (phase === "mid-jan" || phase === "finale") return seasonId + ":winter";
    return seasonId + ":" + phase;
  }

  function shouldShowGreeting(storedToken, prefMode, date) {
    if (normalizePref(prefMode) === "off") return false;
    var s = String(storedToken || "");
    var seasonId = getSeasonId(date);
    var phase = getSeasonPhase(date);
    var token = greetingToken(date);
    if (s === token) return false;
    if (phase === "pre-ny" && s === seasonId) return false;
    if ((phase === "mid-jan" || phase === "finale") && s.indexOf(seasonId) === 0) return false;
    return true;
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

  var SNOWMAN_MAX_HP = 10000;
  function normalizeSnowmanState(raw, maxHp) {
    var cap = Math.max(1, Math.round(Number(maxHp) || SNOWMAN_MAX_HP));
    var s = raw && typeof raw === "object" ? raw : {};
    var hpNum = typeof s.hp === "number" && isFinite(s.hp) ? Math.round(s.hp) : cap;
    var hp = hpNum <= 0 || hpNum > cap ? cap : hpNum;
    var kills = Math.max(0, Math.round(Number(s.kills) || 0));
    var bestShot = Math.max(0, Math.round(Number(s.bestShot) || 0));
    return { hp: hp, maxHp: cap, kills: kills, bestShot: bestShot };
  }

  function applySnowmanHit(rawState, dmg, maxHp) {
    var st = normalizeSnowmanState(rawState, maxHp);
    var hitDmg = Math.max(0, Math.round(Number(dmg) || 0));
    var rem = Math.max(0, st.hp - hitDmg);
    var defeated = rem <= 0;
    var kills = defeated ? st.kills + 1 : st.kills;
    var bestShot = Math.max(st.bestShot, hitDmg);
    return {
      hp: rem,
      maxHp: st.maxHp,
      kills: kills,
      bestShot: bestShot,
      defeated: defeated,
      nextRespawnHp: defeated ? st.maxHp : rem
    };
  }

  var GARLAND_MODES = ["wave", "fire", "chase", "steady", "off"];
  var GARLAND_MODE_LABELS = {
    wave: "Плавная волна",
    fire: "Тёплый костёр",
    chase: "Бегущие огни",
    steady: "Ровный свет",
    off: "Выкл."
  };
  function normalizeGarlandMode(val) {
    return GARLAND_MODES.indexOf(val) >= 0 ? val : GARLAND_MODES[0];
  }
  function nextGarlandMode(cur) {
    var idx = GARLAND_MODES.indexOf(normalizeGarlandMode(cur));
    return GARLAND_MODES[(idx + 1) % GARLAND_MODES.length];
  }

  function formatMd(date) {
    var now = date instanceof Date ? date : new Date();
    return pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
  }

  function getSidorDateLines(date) {
    var md = formatMd(date);
    if (md === "12-31") {
      return [
        "Последний день уходящего года, бродяга! Оливье уже в холодильнике, счётчик до курантов тикает - не опоздай к столу!",
        "31 декабря торговля почти закрыта, так что бросай рюкзак, бери мандарин и встречай полночь вместе с бункером!"
      ];
    }
    if (md === "01-01") {
      return [
        "Первое января, сталкер... Кто вчера до трёх ночи салют у Кордона запускал? На тебе рассол - и за новым хабаром!",
        "С наступившим первым днём года! Пока Зона отсыпается после фейерверков, все тайники наши!"
      ];
    }
    if (md === "01-07") {
      return [
        "Светлого Рождества, сталкер! Сегодня даже у костров тише, а над бункером горит рождественская звезда.",
        "7 января в бункере особый день: пусть в душе будет мир, а дома тебя всегда ждут живым и здоровым!"
      ];
    }
    if (md === "01-13" || md === "01-14") {
      return [
        "Со Старым Новым годом, бродяга! Кто сказал, что отмечать можно только раз? У нас в Зоне свои традиции!",
        "Старый Новый год на пороге - наливай горячий чай в термос, провожаем зимние праздники красиво!"
      ];
    }
    if (md === "01-15") {
      return ["Последний день зимнего эфира в бункере, сталкер. Завтра ёлку уберём в схрон до следующего декабря!"];
    }
    return [];
  }

  function buildSidorLines(baseLines, date) {
    var base = Array.isArray(baseLines) ? baseLines.slice() : [];
    var rare = getSidorDateLines(date);
    return rare.length ? base.concat(rare) : base;
  }

  function sanitizePostcardData(raw) {
    var s = raw && typeof raw === "object" ? raw : {};
    var nick = String(s.nick != null ? s.nick : s.n != null ? s.n : "Сталкер").trim() || "Сталкер";
    var faction = String(s.faction != null ? s.faction : s.g != null ? s.g : "").trim();
    var lvlRaw = s.level != null ? s.level : s.l;
    var level = Math.max(1, Math.min(999, Math.round(Number(lvlRaw) || 1)));
    var color = typeof s.color === "string" && s.color.trim() ? s.color.trim() : "#5f8ac9";
    return {
      nick: nick,
      faction: faction,
      level: level,
      color: color
    };
  }

  var api = {
    SEASON_NY: SEASON_NY,
    KEY: KEY,
    GREET_KEY: GREET_KEY,
    EGG_PAGES: EGG_PAGES,
    EGG_NAMES: EGG_NAMES,
    WEAPON_ORDER: WEAPON_ORDER,
    DEFAULT_CALC: DEFAULT_CALC,
    SNOWMAN_MAX_HP: SNOWMAN_MAX_HP,
    GARLAND_MODES: GARLAND_MODES,
    GARLAND_MODE_LABELS: GARLAND_MODE_LABELS,
    inSeasonWindow: inSeasonWindow,
    normalizePref: normalizePref,
    isHomePage: isHomePage,
    rollSnowmanShot: rollSnowmanShot,
    normalizeSnowmanState: normalizeSnowmanState,
    applySnowmanHit: applySnowmanHit,
    normalizeGarlandMode: normalizeGarlandMode,
    nextGarlandMode: nextGarlandMode,
    formatMd: formatMd,
    getSidorDateLines: getSidorDateLines,
    buildSidorLines: buildSidorLines,
    sanitizePostcardData: sanitizePostcardData,
    getSeasonId: getSeasonId,
    getSeasonPhase: getSeasonPhase,
    getCountdownToMidnight: getCountdownToMidnight,
    hasFireworks: hasFireworks,
    pluralDaysRu: pluralDaysRu,
    getGreetingContent: getGreetingContent,
    greetingToken: greetingToken,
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
    /* фото стола в бункере для .home-hero и сосульки для гирлянды с хэшем версии */
    docEl.style.setProperty("--ny-hero", 'url("' + asset("bunker-hero") + '")');
    docEl.style.setProperty("--ny-hero-800", 'url("' + asset("bunker-hero-800") + '")');
    docEl.style.setProperty("--ny-icicles", 'url("' + asset("icicles") + '")');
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
