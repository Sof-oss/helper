/* «Новый год в бункере» - снег, гирлянда, иней, ёлка, Сидорович, снеговик, сталкер-Дед и тайники. */
(function () {
  "use strict";
  var d = document;
  var root = d.documentElement;
  var V = window.HOTZ_NY_V ? "?v=" + window.HOTZ_NY_V : "";
  function img(name) {
    return "/assets/newyear/" + name + ".webp" + V;
  }
  var rm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var narrow = window.matchMedia("(max-width: 760px)");
  var CORE = window.HOTZ_NY_CORE || {};

  var PERCH = ".home-card, .home-news, .home-me, .hc-live, .result-panel, .info-lead, .guide-card, .t100-tools";
  var CLICKABLE =
    "a, button, summary, label, select, input, textarea, [role=button], [role=link], [onclick], [tabindex]";
  function clickable(e) {
    return !!(e && e.closest(CLICKABLE));
  }
  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function el(tag, cls, html) {
    var e = d.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  }

  var timers = [];
  function later(fn, ms) {
    var id = setTimeout(function () {
      var idx = timers.indexOf(id);
      if (idx >= 0) timers.splice(idx, 1);
      if (running) fn();
    }, ms);
    timers.push(id);
    return id;
  }

  var running = false;
  var bgLayer, fxLayer, garland, sidor, walker, target, treeHost, treeSlot, egg;
  var frostCaps = [];
  var ro,
    relayoutRaf = 0;

  /* проверка видимых блоков для инея, пасхалки и ёлки */
  function solid(e) {
    if (!e || !e.isConnected || e.closest("[hidden], dialog, .modal")) return false;
    var r = e.getBoundingClientRect();
    if (r.width < 200 || r.height < 40) return false;
    var s = getComputedStyle(e);
    if (s.visibility === "hidden" || +s.opacity < 0.5 || s.display === "none") return false;
    var bg = s.backgroundColor;
    var hasBg = bg && bg !== "transparent" && !/rgba\([^)]*,\s*0(\.0+)?\)$/.test(bg);
    return parseFloat(s.borderTopWidth) > 0 || hasBg || s.backgroundImage !== "none";
  }
  function perches(selector) {
    var sel = selector || PERCH;
    return [].slice.call(d.querySelectorAll(sel)).filter(function (e) {
      return solid(e) && !(e.parentElement && e.parentElement.closest(sel));
    });
  }
  function intersects(a, b, pad) {
    pad = pad || 0;
    return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
  }

  var occupiedControls = [];
  var fixedChrome = [];
  function refreshObstacles() {
    occupiedControls = [].slice
      .call(d.querySelectorAll("a, button, input, select, textarea, summary, [role=button], [tabindex]"))
      .filter(function (e) {
        if (e.closest(".ny-switch, .ny-garland, .ny-egg, .ny-sidor, .site-header, .tabbar, [hidden]")) return false;
        var style = getComputedStyle(e);
        var hiddenMenu = e.closest(".theme-list");
        return (
          e.getClientRects().length &&
          style.visibility !== "hidden" &&
          style.pointerEvents !== "none" &&
          (!hiddenMenu ||
            (hiddenMenu.closest(".theme-pick") && hiddenMenu.closest(".theme-pick").classList.contains("open")))
        );
      })
      .map(function (e) {
        return { node: e, rect: e.getBoundingClientRect() };
      });
    fixedChrome = [].slice
      .call(d.querySelectorAll(".site-header, .tabbar"))
      .filter(function (e) {
        var style = getComputedStyle(e);
        return (
          (style.position === "fixed" || style.position === "sticky") &&
          style.display !== "none" &&
          e.getClientRects().length
        );
      })
      .map(function (e) {
        return e.getBoundingClientRect();
      })
      .concat(
        occupiedControls
          .filter(function (o) {
            for (var e = o.node; e && e !== d.body; e = e.parentElement) {
              var p = getComputedStyle(e).position;
              if (p === "fixed" || p === "sticky") return (o.fixed = true);
            }
            return false;
          })
          .map(function (o) {
            return o.rect;
          })
      );
  }

  /* 1. Снег в три плана и тёплый отсвет бункера */
  function buildSnow(box) {
    var n = narrow.matches ? 45 : 120;
    if (rm.matches) n = Math.round(n * 0.45);
    for (var i = 0; i < n; i++) {
      var f = el("i");
      var depth = Math.random();
      var size = 1.6 + depth * 4.6;
      f.style.left = rnd(0, 100).toFixed(2) + "%";
      f.style.width = f.style.height = size.toFixed(1) + "px";
      f.style.opacity = (0.4 + depth * 0.55).toFixed(2);
      if (depth < 0.3 && !narrow.matches) f.style.filter = "blur(.8px)";
      if (rm.matches) f.style.top = rnd(0, 100).toFixed(2) + "%";
      else {
        f.style.animationDuration = (8 + (1 - depth) * 16).toFixed(1) + "s, " + rnd(4, 9).toFixed(1) + "s";
        f.style.animationDelay = "-" + rnd(0, 24).toFixed(1) + "s, -" + rnd(0, 6).toFixed(1) + "s";
      }
      box.appendChild(f);
    }
  }

  /* 2. Гирлянда: провод с провисом дугами и тёплые лампочки с патронами */
  function buildGarland() {
    var head = d.querySelector(".site-header");
    if (!head) return null;
    var g = el("div", "ny-garland");
    g.setAttribute("aria-hidden", "true");
    var NS = "http://www.w3.org/2000/svg";
    var sag = 12;
    var arcs = Math.max(3, Math.round(head.clientWidth / 240));
    var svg = d.createElementNS(NS, "svg");
    svg.setAttribute("class", "ny-wire");
    svg.setAttribute("viewBox", "0 0 1000 26");
    svg.setAttribute("preserveAspectRatio", "none");
    var path = d.createElementNS(NS, "path");
    var dpath = "M0 3";
    for (var a = 0; a < arcs; a++) {
      var step = 1000 / arcs;
      dpath += " Q " + (a * step + step / 2) + " " + (3 + sag * 2) + " " + (a + 1) * step + " 3";
    }
    path.setAttribute("d", dpath);
    svg.appendChild(path);
    g.appendChild(svg);
    var kinds = ["b0", "b0", "b0", "b1", "b0", "b2", "b3"];
    var n = Math.max(8, Math.round(head.clientWidth / 62));
    var share = 1 / arcs;
    for (var i = 0; i < n; i++) {
      var f = (i + 0.5) / n;
      var t = (f % share) / share;
      var b = el("i", "ny-bulb " + kinds[i % kinds.length]);
      b.style.left = (f * 100).toFixed(2) + "%";
      b.style.top = (3 + 4 * sag * t * (1 - t)).toFixed(1) + "px";
      b.style.setProperty("--s", (0.9 + ((i * 37) % 10) / 50).toFixed(2));
      if (!rm.matches) b.style.animationDelay = (i * 0.27).toFixed(2) + "s";
      g.appendChild(b);
    }
    head.appendChild(g);
    return g;
  }

  /* 3. Кристаллический иней и сосульки на верхних кромках блоков сайта */
  var FROST_CORNER_SVG =
    '<svg viewBox="0 0 96 20" aria-hidden="true">' +
    '<path d="M0 0h96v2.2c-9 0-13 2.3-17.5 3.6-3.8-2-6.5-2.6-10.5-1.2-3.4 1.2-5 6.8-7.2 6.8-2.4 0-3.5-5.6-6.8-5.6-3.4 0-4.8 9.2-7.2 9.2s-3.6-8.4-7-8.4c-3 0-4.2 5.4-6.8 5.4-2.4 0-3.8-4.5-6.6-4.5-2.5 0-4.4 9.5-6.8 9.5-2.2 0-3.2-7.8-6-7.8-2.4 0-4 4.2-6.6 4.2-2.6 0-4-3.4-7-2.6V0Z" fill="rgba(166,225,255,0.34)"/>' +
    '<path d="M0 0h96v1.6c-10 .2-15 1.9-20 2.5-4.5-.9-8-.9-13 .2-4 .9-6 3.5-8.5 3.5-2.4 0-4-3-7.5-3-3.4 0-5 4.4-7.4 4.4-2.3 0-3.5-3.8-6.6-3.8-3 0-4.4 2.8-7 2.8-2.4 0-4-2.4-6.5-2.4-2.4 0-4.2 4.6-6.8 4.6-2.2 0-3.4-4-6.4-4-2.4 0-4.1 2-6.3 1.4V0Z" fill="rgba(226,247,255,0.52)"/>' +
    '<path d="M2 1.1c10 .4 18 1.5 28 .8 11-.7 22-.8 34-.4 10 .3 18 .6 28 .2" stroke="rgba(255,255,255,0.78)" stroke-width=".95" stroke-linecap="round" fill="none"/>' +
    '<path d="M13 2.5v13.2M26.5 2.4v8.2M39 2.2v11.6M52 2.2v12.8M65.5 2v8" stroke="rgba(235,249,255,0.68)" stroke-width=".9" stroke-linecap="round"/>' +
    '<circle cx="19" cy="4.2" r=".9" fill="rgba(255,255,255,0.9)"/>' +
    '<circle cx="44" cy="3.6" r=".8" fill="rgba(230,247,255,0.85)"/>' +
    '<circle cx="71" cy="3" r=".75" fill="rgba(255,255,255,0.82)"/>' +
    "</svg>";
  var FROST_MID_SVG =
    '<svg viewBox="0 0 78 14" aria-hidden="true">' +
    '<path d="M0 0h78v1.6c-8 .2-12 3.2-16 3.2-3.5 0-5.5-2.2-9.5-1.6-3.6.6-5.2 6.4-7.5 6.4-2.2 0-3.5-5-6.8-5-3.4 0-4.6 7.8-6.8 7.8s-3.6-6.2-7-6.2c-3.2 0-5 3.6-8.4 2.8-3.6-.8-9-2-16-2V0Z" fill="rgba(216,244,255,0.42)"/>' +
    '<path d="M4 1c14 .5 24 .2 36 .5 12 .3 22 .1 34-.4" stroke="rgba(255,255,255,0.62)" stroke-width=".8" stroke-linecap="round" fill="none"/>' +
    '<path d="M29 1.6v8.2M45 1.8v6.6" stroke="rgba(255,255,255,0.6)" stroke-width=".8" stroke-linecap="round"/>' +
    "</svg>";

  function placeFrost() {
    if (!fxLayer) return;
    frostCaps.forEach(function (n) {
      n.remove();
    });
    frostCaps = [];
    var ps = perches().filter(function (p) {
      return !p.classList.contains("site-header");
    });
    ps.forEach(function (p) {
      var r = p.getBoundingClientRect();
      if (r.width < 220 || r.height < 48) return;
      var capRect = { left: r.left, right: r.right, top: r.top, bottom: r.top + 16 };
      if (
        fixedChrome.some(function (f) {
          return intersects(capRect, f, 4);
        })
      )
        return;
      var mid = r.width >= 360 ? '<span class="ny-frost-m">' + FROST_MID_SVG + "</span>" : "";
      var cap = el(
        "div",
        "ny-frost-cap",
        '<span class="ny-frost-l">' +
          FROST_CORNER_SVG +
          "</span>" +
          mid +
          '<span class="ny-frost-r">' +
          FROST_CORNER_SVG +
          "</span>"
      );
      cap.style.left = Math.round(r.left + window.scrollX) + "px";
      cap.style.top = Math.round(r.top + window.scrollY) + "px";
      cap.style.width = Math.round(r.width) + "px";
      fxLayer.appendChild(cap);
      frostCaps.push(cap);
    });
  }

  /* 4. Сидорович в шапке Деда Мороза (слева снизу, по клику поздравляет с Новым годом и остаётся) */
  var SIDOR_LINES = [
    "Ну, здорово, сталкер! С Новым годом тебя! Хабара побольше, да чтоб выброс стороной обходил!",
    "Короче, бродяга, я тебя с Новым годом поздравляю и в благородство играть не буду: заглянешь после курантов - подгоню тушёночки!",
    "В честь праздника консервы сегодня почти без наценки… С Новым годом, меченый!",
    "Пусть аномалии не цепляют, болты не кончаются, а ПДА ловит только добрые вести. С праздником!",
    "В бункере порядок: мандарины свежие, гирлянда не коротит - гуляем, сталкер! С Новым годом!",
    "Запомни: кто в Новый год к Сидоровичу заглянул - тому весь год в вылазках везёт!",
    "С Новым годом, боец! Пусть в следующем году в схроне всегда лежит лишний артефакт!"
  ];
  var sidorIdx = -1;
  var onDocClickForSidor = null;
  var onDocKeyForSidor = null;

  function showSidorGreeting() {
    if (!sidor) return;
    sidorIdx = (sidorIdx + 1) % SIDOR_LINES.length;
    var bubble = sidor.querySelector(".ny-sidor-bubble");
    if (bubble) {
      bubble.innerHTML = "";
      var who = el("span", "ny-sidor-who");
      who.textContent = "Сидорович // Бункер";
      var txt = el("span", "ny-sidor-text");
      txt.textContent = SIDOR_LINES[sidorIdx];
      bubble.appendChild(who);
      bubble.appendChild(txt);
    }
    sidor.classList.remove("greet");
    void sidor.offsetWidth;
    sidor.classList.add("greet", "open");
    clearTimeout(sidor.greetTimer);
    sidor.greetTimer = setTimeout(function () {
      if (sidor) sidor.classList.remove("open");
    }, 7500);
  }

  function spawnSidorovich() {
    if (narrow.matches) return;
    sidor = el(
      "button",
      "ny-sidor" + (/^\/calculator/.test(location.pathname) ? " ny-sidor-r" : ""),
      '<img alt="" src="' +
        img("sidorovich-ded") +
        '"><span class="ny-sidor-bubble" role="status" aria-live="polite"></span>'
    );
    sidor.type = "button";
    sidor.setAttribute("aria-label", "Сидорович в шапке Деда Мороза - поздравить с Новым годом");
    sidor.title = "Нажми, чтобы получить поздравление от Сидоровича";
    sidor.addEventListener("click", function (ev) {
      ev.stopPropagation();
      showSidorGreeting();
    });
    onDocClickForSidor = function (ev) {
      if (sidor && sidor.classList.contains("open") && !sidor.contains(ev.target)) {
        sidor.classList.remove("open");
      }
    };
    onDocKeyForSidor = function (ev) {
      if (ev.key === "Escape" && sidor) sidor.classList.remove("open");
    };
    d.addEventListener("click", onDocClickForSidor);
    d.addEventListener("keydown", onDocKeyForSidor);
    d.body.appendChild(sidor);
    if (rm.matches) sidor.classList.add("up");
    else
      later(function () {
        if (sidor) sidor.classList.add("up");
      }, 450);
  }

  /* 5. Увеличенный снеговик-мишень (калькулятор) и шагающий сталкер-Дед (/top100, /compare) */
  function spawnCharacters() {
    var p = location.pathname;
    if (/^\/calculator/.test(p)) {
      var host = d.querySelector(".result-panel");
      if (!host || narrow.matches) return;
      target = el(
        "div",
        "ny-target",
        '<img alt="" src="' + img("snowman-target") + '"><span>Мишень: аномальный снеговик</span>'
      );
      target.setAttribute("aria-hidden", "true");
      if (getComputedStyle(host).position === "static") host.classList.add("ny-host");
      host.appendChild(target);
      return;
    }
    if (!/^\/(top100|compare)/.test(p) || narrow.matches || rm.matches) return;
    walker = el("div", "ny-walker", '<img alt="" src="' + img("stalker-ded") + '">');
    walker.setAttribute("aria-hidden", "true");
    d.body.appendChild(walker);
    later(walkDed, rnd(6000, 12000));
  }
  function walkDed() {
    if (!walker) return;
    walker.classList.remove("walk");
    void walker.offsetWidth;
    walker.classList.add("walk");
    later(walkDed, rnd(34000, 52000));
  }

  /* 6. Увеличенная ёлка Зоны в подвале (справа от подписи без наезда на кнопку «Наверх», верхние блоки и Сидоровича) */
  function placeTree() {
    var footer = d.querySelector(".site-footer");
    if (!footer) return;
    var w = window.innerWidth;
    var note = footer.querySelector(".site-note");
    var nr = note ? note.getBoundingClientRect() : null;
    var rightSpace = nr ? w - nr.right : w / 2;
    var minSpace = /^\/calculator/.test(location.pathname) ? 330 : 235;
    if (!narrow.matches && w >= 1120 && rightSpace >= minSpace) {
      if (treeSlot) {
        treeSlot.remove();
        treeSlot = null;
      }
      if (!treeHost) {
        treeHost = el("div", "ny-tree", '<img alt="" src="' + img("zone-tree") + '">');
        treeHost.setAttribute("aria-hidden", "true");
      }
      if (getComputedStyle(footer).position === "static") footer.classList.add("ny-host");
      footer.classList.add("ny-footer-tall");
      if (treeHost.parentNode !== footer) footer.appendChild(treeHost);
      return;
    }
    footer.classList.remove("ny-footer-tall");
    if (treeHost) {
      treeHost.remove();
      treeHost = null;
    }
    if (!treeSlot) {
      treeSlot = el("div", "ny-tree-slot", '<div class="ny-tree"><img alt="" src="' + img("zone-tree") + '"></div>');
      treeSlot.setAttribute("aria-hidden", "true");
      footer.appendChild(treeSlot);
    }
  }

  /* 7. Пасхалка «Снежный сталкер»: новогодний тайник в 6 разделах */
  var EGG_PAGES = CORE.EGG_PAGES || ["/", "/info", "/top100", "/compare", "/calculator", "/guides"];
  var EGG_KEY = "hotzNyFound";
  var EGG_SPOTS = PERCH + ", .site-footer, main section, main aside, main article, .panel, .card";
  var EGG_W = 24,
    EGG_H = 22,
    EGG_IN = 10;
  var eggSpot = null;

  function eggPage() {
    if (CORE.normalizeEggPage) return CORE.normalizeEggPage(location.pathname);
    var p = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
    if (p.length > 1) p = p.replace(/\/$/, "");
    if (/^\/guide\//.test(p)) p = "/guides";
    if (/^\/info-/.test(p)) p = "/info";
    if (p === "/build") p = "/calculator";
    return EGG_PAGES.indexOf(p) >= 0 ? p : null;
  }
  function found() {
    try {
      var raw = JSON.parse(localStorage.getItem(EGG_KEY) || "[]");
      if (CORE.sanitizeFoundPages) return CORE.sanitizeFoundPages(raw);
      return Array.isArray(raw)
        ? raw.filter(function (p, i) {
            return EGG_PAGES.indexOf(p) >= 0 && raw.indexOf(p) === i;
          })
        : [];
    } catch (e) {
      return [];
    }
  }
  var SAYS = [
    "С Новым годом в Зоне, бродяга!",
    "Сидорович сказал: одна тушёнка на двоих!",
    "Осторожно - под ёлкой вместо конфет болты!",
    "Артефакт «Снежинка» фонит на счастье!",
    "Бенгальский огонь горит ярче «Вспышки»",
    "Дед Мороз из Бара передал пару бинтов",
    "Монолит загадал тебе побольше хабара",
    "Даже кровосос сегодня в шапке-ушанке",
    "Долг и Свобода замирились у костра до утра",
    "В термосе - горячий чай, а не антирад!",
    "Сидорович припрятал мандарин из Припяти",
    "Снег в Зоне тает, только если кинуть болт",
    "Пусть в новом году обходит любой выброс!",
    "ПДА ловит поздравление даже в Рыжем лесу",
    "Не забудь заглянуть к Бармену за оливье",
    "На Янтаре учёные украсили бункер гирляндой"
  ];
  function ar(e) {
    var r = e.getBoundingClientRect();
    return r.width * r.height;
  }
  function contentRects(a) {
    var out = [];
    var w = d.createTreeWalker(a, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return /\S/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var range = d.createRange();
    for (var n = w.nextNode(); n; n = w.nextNode()) {
      range.selectNodeContents(n);
      [].push.apply(out, [].slice.call(range.getClientRects()));
    }
    a.querySelectorAll("img, svg, video, canvas, picture, iframe, input, select, textarea, button, a").forEach(
      function (e) {
        if (!e.closest(".ny-fx-layer, .ny-tree, .ny-tree-slot, .ny-sidor")) out.push(e.getBoundingClientRect());
      }
    );
    a.querySelectorAll("*").forEach(function (e) {
      if (
        e.closest(".ny-fx-layer, .ny-tree, .ny-tree-slot, .ny-sidor") ||
        getComputedStyle(e).backgroundImage === "none"
      )
        return;
      var r = e.getBoundingClientRect();
      if (r.width * r.height < ar(a) * 0.5) out.push(r);
    });
    return out;
  }
  function eggRect(spot) {
    var r = spot.a.getBoundingClientRect();
    var left = spot.x === 0.5 ? r.left + (r.width - EGG_W) / 2 : spot.x ? r.right - EGG_W - EGG_IN : r.left + EGG_IN;
    var top = spot.y ? r.bottom - EGG_H - EGG_IN : r.top + EGG_IN;
    return { left: left, top: top, right: left + EGG_W, bottom: top + EGG_H };
  }
  function pseudoText(e) {
    return ["::before", "::after"].some(function (ps) {
      var c = getComputedStyle(e, ps).content;
      return c && c !== "none" && c !== "normal" && !/^["']\s*["']$/.test(c);
    });
  }
  function labeledTop(a) {
    return pseudoText(a) || [].slice.call(a.children).some(pseudoText);
  }
  function eggFits(spot, fullCheck) {
    var a = spot.a;
    if (
      !a.isConnected ||
      clickable(a) ||
      a.closest("[hidden], dialog, .modal, .ny-fx-layer, .ny-tree, .ny-tree-slot, .ny-sidor")
    )
      return false;
    var rectA = a.getBoundingClientRect();
    if (rectA.width < 140 || rectA.height < 70) return false;
    var s = getComputedStyle(a);
    if (s.visibility === "hidden" || s.display === "none" || +s.opacity < 0.5) return false;
    if (!a.classList.contains("site-footer") && !solid(a)) return false;
    var r = eggRect(spot);
    if (r.left < 4 || r.right > window.innerWidth - 4) return false;
    var hit = function (b, pad) {
      return b.width !== 0 && intersects(r, b, pad);
    };
    if (!fullCheck) return true;
    if (!spot.y && labeledTop(a)) return false;
    if (
      occupiedControls.some(function (o) {
        return !o.fixed && hit(o.rect, 12);
      })
    )
      return false;
    return !contentRects(a).some(function (b) {
      return hit(b, 6);
    });
  }
  function pickEggSpot() {
    var spots = [];
    [].slice.call(d.querySelectorAll(EGG_SPOTS)).forEach(function (a) {
      [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
        [0.5, 1]
      ].forEach(function (c) {
        var spot = { a: a, x: c[0], y: c[1] };
        if (eggFits(spot, true)) spots.push(spot);
      });
    });
    var inside = spots.filter(function (sp) {
      return !sp.a.classList.contains("site-footer");
    });
    if (inside.length && Math.random() < 0.85) spots = inside;
    return spots.length ? pick(spots) : null;
  }
  function placeEgg() {
    if (!egg || !egg.classList.contains("free")) return;
    if (!eggSpot || !eggFits(eggSpot, false)) eggSpot = pickEggSpot();
    if (!eggSpot) {
      egg.style.visibility = "hidden";
      return;
    }
    var r = eggRect(eggSpot);
    egg.style.left = Math.round(r.left + window.scrollX) + "px";
    egg.style.top = Math.round(r.top + window.scrollY) + "px";
    egg.classList.toggle("bl", eggSpot.x !== 1);
    egg.classList.toggle("br", eggSpot.x === 1);
    egg.style.visibility = fixedChrome.some(function (f) {
      return intersects(r, f, 6);
    })
      ? "hidden"
      : "";
  }
  function spawnEgg() {
    if (!eggPage()) return;
    egg = el("button", "ny-egg", '<img alt="" src="' + img("ny-stash") + '"><span class="ny-bubble"></span>');
    egg.type = "button";
    egg.tabIndex = -1;
    egg.setAttribute("aria-label", "Новогодний тайник");
    egg.addEventListener("click", function () {
      var page = eggPage();
      var list = found();
      var me = null;
      try {
        me = JSON.parse(localStorage.getItem("zoneMyPlayer") || "null");
      } catch (e) {}
      var res = CORE.computeEggToast
        ? CORE.computeEggToast(list, page, !!(me && me.n))
        : (function () {
            var fresh = !!(page && list.indexOf(page) < 0);
            if (fresh) list.push(page);
            return {
              list: list,
              fresh: fresh,
              countText: (fresh ? "Тайник найден: " : "Этот уже найден: ") + list.length + " из " + EGG_PAGES.length,
              hintText: ""
            };
          })();
      if (res.fresh) {
        try {
          localStorage.setItem(EGG_KEY, JSON.stringify(res.list));
        } catch (e) {}
      }
      var bubble = egg.querySelector(".ny-bubble");
      bubble.textContent = "";
      [
        ["ny-say", pick(SAYS)],
        ["ny-count", res.countText],
        ["ny-hint", res.hintText]
      ].forEach(function (part) {
        if (!part[1]) return;
        var line = d.createElement("span");
        line.className = part[0];
        line.textContent = part[1];
        bubble.appendChild(line);
      });
      egg.classList.remove("boo");
      void egg.offsetWidth;
      egg.classList.add("boo");
      clearTimeout(egg.booTimer);
      egg.booTimer = setTimeout(function () {
        if (egg) egg.classList.remove("boo");
      }, 6400);
    });
    eggSpot = pickEggSpot();
    if (eggSpot) {
      egg.classList.add("free");
      fxLayer.appendChild(egg);
      placeEgg();
      return;
    }
    var footer = d.querySelector(".site-footer");
    if (!footer || clickable(footer)) {
      egg = null;
      return;
    }
    var host = el("div", "ny-egg-slot");
    host.classList.add(Math.random() < 0.5 ? "left" : "right");
    footer.appendChild(host);
    host.appendChild(egg);
    egg.classList.add(host.classList.contains("left") ? "bl" : "br");
  }

  /* запуск / остановка */
  function relayout() {
    if (relayoutRaf) return;
    relayoutRaf = requestAnimationFrame(function () {
      relayoutRaf = 0;
      refreshObstacles();
      placeFrost();
      placeTree();
      placeEgg();
    });
  }
  function start() {
    if (running) return;
    running = true;
    root.classList.add("ny");

    bgLayer = el("div", "ny-layer");
    bgLayer.setAttribute("aria-hidden", "true");
    var snow = el("div", "ny-snow");
    buildSnow(snow);
    bgLayer.appendChild(snow);
    bgLayer.appendChild(el("div", "ny-warm"));
    d.body.appendChild(bgLayer);

    garland = buildGarland();

    fxLayer = el("div", "ny-fx-layer");
    fxLayer.setAttribute("aria-hidden", "true");
    d.body.appendChild(fxLayer);

    refreshObstacles();
    placeFrost();
    placeTree();
    spawnEgg();
    spawnSidorovich();
    spawnCharacters();

    window.addEventListener("resize", relayout);
    window.addEventListener("scroll", relayout, { passive: true });
    if (window.ResizeObserver) {
      ro = new ResizeObserver(relayout);
      ro.observe(d.body);
    }
    later(relayout, 800);
    later(relayout, 2400);
    (function watch() {
      if (eggSpot && egg && egg.classList.contains("free") && !eggFits(eggSpot, true)) eggSpot = null;
      relayout();
      later(watch, 1600);
    })();
  }
  function stop() {
    if (!running) return;
    running = false;
    timers.splice(0).forEach(clearTimeout);
    if (sidor && sidor.greetTimer) clearTimeout(sidor.greetTimer);
    if (onDocClickForSidor) d.removeEventListener("click", onDocClickForSidor);
    if (onDocKeyForSidor) d.removeEventListener("keydown", onDocKeyForSidor);
    onDocClickForSidor = onDocKeyForSidor = null;
    [bgLayer, fxLayer, garland, sidor, walker, target, treeHost, treeSlot, egg].forEach(function (n) {
      if (n) n.remove();
    });
    d.querySelectorAll(".ny-egg-slot").forEach(function (n) {
      n.remove();
    });
    var footer = d.querySelector(".site-footer");
    if (footer) footer.classList.remove("ny-footer-tall");
    frostCaps = [];
    bgLayer = fxLayer = garland = sidor = walker = target = treeHost = treeSlot = egg = eggSpot = null;
    window.removeEventListener("resize", relayout);
    window.removeEventListener("scroll", relayout);
    if (relayoutRaf) cancelAnimationFrame(relayoutRaf);
    relayoutRaf = 0;
    if (ro) ro.disconnect();
    ro = null;
  }
  function restart() {
    stop();
    if (root.classList.contains("ny")) start();
  }

  /* поворот телефона или переход порога 760 px: пересобираем декор */
  var wasNarrow = narrow.matches;
  window.addEventListener("resize", function () {
    if (narrow.matches === wasNarrow) return;
    wasNarrow = narrow.matches;
    if (running) restart();
  });

  window.HOTZ_NY = { start: restart, stop: stop };

  if (root.classList.contains("intro"))
    window.addEventListener(
      "zone-intro-done",
      function () {
        if (root.classList.contains("ny")) start();
      },
      { once: true }
    );
  else if (root.classList.contains("ny")) start();
})();
