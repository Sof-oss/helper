/* «Новый год в бункере» - снег, гирлянда с сосульками, иней на блоках и окнах, зимняя почта, Сидорович, снеговик по реальному билду, сталкер-Дед, сюжет сезона и тайники. */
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
  /* Окно просмотра картинок (.zn-lightbox figure) сюда не входит: иней лёг бы поверх самих картинок -
     скриншотов и баннеров новостей, изображений гайдов */
  var MODAL_SEL =
    ".talent-game-window, .talent-detail-modal, .pc-dialog, .fc-dialog, .fx-rank-dialog, .tour-panel, #guideForm";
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
  function fmtNum(n) {
    return Math.max(0, Math.round(Number(n) || 0)).toLocaleString("ru-RU");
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
  var bgLayer, fxLayer, garland, garlandToast, sidor, walker, target, greetOverlay, pcOverlay, egg, chimesBar;
  var fwCanvas,
    fwRaf = 0,
    fwNextBurst = 0;
  var chimesTimer = 0;
  var garlandToastTimer = 0;
  var GARLAND_KEY = "hotzNyGarland";
  var garlandMode = CORE.normalizeGarlandMode ? CORE.normalizeGarlandMode("wave") : "wave";
  var SNOWMAN_KEY = "hotzNySnowman";
  var SNOWMAN_MAX_HP = CORE.SNOWMAN_MAX_HP || 10000;
  var modalObserver = null;
  var modalRaf = 0;
  var onCalcUpdate = null;
  var onCardPick = null;
  var pickedWeaponKey = null;
  var frostCaps = new Map();
  var ro,
    relayoutRaf = 0;
  var GREET_KEY = CORE.GREET_KEY || "hotzNyGreeted:postcards-v2";

  /* Отметка «декор этой версии уже в кэше»: по ней build.js (winterDecor) ставит его прямо в первый кадр страницы. */
  var WARM_KEY = "hotzNyWarm";
  var warm = false;
  try {
    warm = !!window.HOTZ_NY_V && localStorage.getItem(WARM_KEY) === window.HOTZ_NY_V;
  } catch (e) {}
  function markWarm() {
    if (warm || !window.HOTZ_NY_V) return;
    try {
      localStorage.setItem(WARM_KEY, window.HOTZ_NY_V);
    } catch (e) {}
  }

  /* проверка видимых блоков для инея и пасхалки */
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
        if (e.closest(".ny-switch, .ny-garland, .ny-egg, .ny-sidor, .site-header, .tabbar, .tags-dlg, [hidden]"))
          return false;
        var style = getComputedStyle(e);
        return e.getClientRects().length && style.visibility !== "hidden" && style.pointerEvents !== "none";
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

  /* 1. Снег в три плана, тёплый отсвет бункера и салют (1-7 и 13-14 января) */
  function buildSnow(box) {
    var n = narrow.matches ? 24 : 120;
    if (rm.matches) n = Math.round(n * 0.45);
    CORE.snowFlakes(20261201, n, Date.now() / 1000).forEach(function (flake) {
      var f = el("i");
      var depth = flake.depth;
      var size = 1.6 + depth * 4.6;
      f.style.left = flake.left.toFixed(2) + "%";
      f.style.width = f.style.height = size.toFixed(1) + "px";
      f.style.opacity = (0.4 + depth * 0.55).toFixed(2);
      if (depth < 0.3 && !narrow.matches) f.style.filter = "blur(.8px)";
      if (rm.matches) f.style.top = flake.top.toFixed(2) + "%";
      else {
        f.style.animationDuration = flake.fall + "s, " + flake.sway + "s";
        f.style.animationDelay = "-" + flake.fallAt.toFixed(2) + "s, -" + flake.swayAt.toFixed(2) + "s";
      }
      box.appendChild(f);
    });
  }

  /* На главной салют идёт всё время. На остальных страницах - один залп при входе, чтобы не мешал читать;
     если открыто поздравление или открытка, залп ждёт их закрытия. */
  var salvoDue = false;
  function salute(immediateSalvo) {
    if (isHome()) {
      startFireworks(immediateSalvo);
      return;
    }
    salvoDue = true;
    later(fireSalvo, 900);
  }
  function fireSalvo() {
    if (!running || !salvoDue || greetOverlay || pcOverlay) return;
    salvoDue = false;
    startFireworks(true, true);
  }

  function startFireworks(immediateSalvo, once) {
    if (!bgLayer || fwCanvas || rm.matches) return;
    fwCanvas = el("canvas", "ny-fireworks");
    fwCanvas.setAttribute("aria-hidden", "true");
    bgLayer.appendChild(fwCanvas);
    var ctx = fwCanvas.getContext("2d");
    if (!ctx) return;

    var w = 0,
      h = 0,
      dpr = narrow.matches ? 1 : Math.min(2, window.devicePixelRatio || 1);
    function resizeFw() {
      if (!fwCanvas) return;
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = narrow.matches ? 1 : Math.min(2, window.devicePixelRatio || 1);
      fwCanvas.width = Math.max(1, Math.round(w * dpr));
      fwCanvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeFw();

    var PALETTE = ["#ffd57a", "#ff8e5e", "#7de2ff", "#ff687c", "#95f5b8", "#fff0c2"];
    var rockets = [];
    var sparks = [];

    function burstAt(bx, by) {
      var col = pick(PALETTE);
      var col2 = pick(PALETTE);
      var count = narrow.matches ? 22 : 34;
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + rnd(-0.12, 0.12);
        var spd = rnd(1.1, narrow.matches ? 3.1 : 4.2);
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.35,
          life: 1,
          decay: rnd(0.013, 0.024),
          size: rnd(1.4, 2.7),
          color: i % 3 === 0 ? col2 : col
        });
      }
    }

    function launchRocket(forceSide) {
      var margin = Math.max(40, w * 0.08);
      var x =
        forceSide === "l"
          ? rnd(margin, w * 0.34)
          : forceSide === "r"
            ? rnd(w * 0.66, w - margin)
            : rnd(margin, w - margin);
      rockets.push({
        x: x,
        y: h * 0.72,
        vx: rnd(-0.6, 0.6),
        vy: -rnd(5.2, 7.6),
        targetY: rnd(h * 0.14, h * 0.42),
        color: pick(PALETTE)
      });
    }

    if (immediateSalvo) {
      burstAt(w * 0.22, h * 0.24);
      burstAt(w * 0.78, h * 0.21);
    } else {
      launchRocket("l");
    }
    if (once) {
      launchRocket("l");
      launchRocket("r");
    }
    fwNextBurst = once ? Infinity : performance.now() + 900;

    var fwLast = 0;
    function tick(now) {
      if (!running || !fwCanvas) return;
      fwRaf = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (narrow.matches && now - fwLast < 32) return;
      fwLast = now;
      if (w !== window.innerWidth || h !== window.innerHeight) resizeFw();

      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      if (now >= fwNextBurst) {
        launchRocket();
        if (Math.random() < 0.35) launchRocket();
        fwNextBurst = now + rnd(1300, 2600);
      }

      for (var i = rockets.length - 1; i >= 0; i--) {
        var rk = rockets[i];
        rk.x += rk.vx;
        rk.y += rk.vy;
        rk.vy += 0.045;
        ctx.fillStyle = rk.color;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2, 0, Math.PI * 2);
        ctx.fill();
        if (rk.y <= rk.targetY || rk.vy >= -0.6) {
          burstAt(rk.x, rk.y);
          rockets.splice(i, 1);
        }
      }

      for (var j = sparks.length - 1; j >= 0; j--) {
        var sp = sparks[j];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.982;
        sp.vy = sp.vy * 0.982 + 0.055;
        sp.life -= sp.decay;
        if (sp.life <= 0) {
          sparks.splice(j, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (0.4 + sp.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (once && !rockets.length && !sparks.length) stopFireworks();
    }

    fwRaf = requestAnimationFrame(tick);
  }

  function stopFireworks() {
    if (fwRaf) cancelAnimationFrame(fwRaf);
    fwRaf = 0;
    if (fwCanvas) {
      fwCanvas.remove();
      fwCanvas = null;
    }
  }

  /* 2. Гирлянда: хрустальные сосульки под кромкой шапки, витой провод, SVG-лампочки и переключение режимов */
  var GARLAND_LABELS = CORE.GARLAND_MODE_LABELS || {
    wave: "Плавная волна",
    fire: "Тёплый костёр",
    chase: "Бегущие огни",
    steady: "Ровный свет",
    off: "Выкл."
  };

  function readGarlandMode() {
    var val = "wave";
    try {
      val = localStorage.getItem(GARLAND_KEY) || "wave";
    } catch (e) {}
    return CORE.normalizeGarlandMode ? CORE.normalizeGarlandMode(val) : "wave";
  }

  function showGarlandToast(mode) {
    if (!running) return;
    if (!garlandToast) {
      garlandToast = el("div", "ny-garland-toast");
      garlandToast.setAttribute("role", "status");
      garlandToast.setAttribute("aria-live", "polite");
      d.body.appendChild(garlandToast);
    }
    var label = GARLAND_LABELS[mode] || mode;
    garlandToast.textContent = "Гирлянда: " + label;
    garlandToast.classList.add("open");
    clearTimeout(garlandToastTimer);
    garlandToastTimer = setTimeout(function () {
      if (garlandToast) garlandToast.classList.remove("open");
    }, 1850);
  }

  function updateGarlandLabels() {
    if (!garland) return;
    var label = GARLAND_LABELS[garlandMode] || garlandMode;
    const button = garland.querySelector(".ny-lights");
    button.setAttribute("aria-label", "Гирлянда: " + label + ". Сменить режим");
    button.title = "Гирлянда: " + label + " (нажмите, чтобы сменить режим)";
  }

  function cycleGarlandMode() {
    garlandMode = CORE.nextGarlandMode ? CORE.nextGarlandMode(garlandMode) : "wave";
    try {
      localStorage.setItem(GARLAND_KEY, garlandMode);
    } catch (e) {}
    root.setAttribute("data-ny-garland", garlandMode);
    updateGarlandLabels();
    showGarlandToast(garlandMode);
  }

  /* Разметка и первая раскладка уже есть в partials/header.html. Не меняем узлы при запуске эффектов. */
  function onGarlandClick(ev) {
    ev.stopPropagation();
    cycleGarlandMode();
  }
  function connectGarland() {
    const g = d.querySelector(".site-header .ny-garland");
    if (!g || !g.fitGarland) return null;
    garlandMode = readGarlandMode();
    root.setAttribute("data-ny-garland", garlandMode);
    g.fitGarland();
    const button = g.querySelector(".ny-lights");
    button.disabled = false;
    button.addEventListener("click", onGarlandClick);
    return g;
  }

  /* 3. Натуральный кристаллический иней на верхних кромках блоков и модальных окон */
  function seatFrost(cap, r) {
    cap.style.left = Math.round(r.left + window.scrollX) + "px";
    cap.style.top = Math.round(r.top + window.scrollY) + "px";
    cap.style.width = Math.round(r.width) + "px";
  }
  function placeFrost() {
    if (!fxLayer) return;
    /* При прокрутке не пересоздаём картинки на каждом кадре. */
    var visible = new Set();
    var cornerSrc = img("frost-corner");
    var edgeSrc = img("frost-edge");
    var ps = perches().filter(function (p) {
      /* у разделов и лент главной рамок нет - инею не на чем лежать */
      return !p.classList.contains("site-header") && !p.closest(".home-content");
    });
    ps.forEach(function (p) {
      var r = p.getBoundingClientRect();
      if (r.width < 220 || r.height < 52) return;
      var capRect = { left: r.left, right: r.right, top: r.top, bottom: r.top + 24 };
      if (
        fixedChrome.some(function (f) {
          return intersects(capRect, f, 4);
        })
      )
        return;
      var cornerW = Math.min(250, Math.round(r.width * 0.44));
      visible.add(p);
      var cap = frostCaps.get(p);
      if (!cap) {
        cap = el(
          "div",
          "ny-frost-cap",
          '<img class="ny-frost-l" alt="" decoding="sync" src="' +
            cornerSrc +
            '"><img class="ny-frost-r" alt="" decoding="sync" src="' +
            cornerSrc +
            '">'
        );
        fxLayer.appendChild(cap);
        frostCaps.set(p, cap);
      }
      var mid = cap.querySelector(".ny-frost-m");
      if (r.width >= 480 && !mid) {
        mid = el("img", "ny-frost-m");
        mid.alt = "";
        mid.decoding = "sync";
        mid.src = edgeSrc;
        cap.insertBefore(mid, cap.lastChild);
      } else if (r.width < 480 && mid) mid.remove();
      seatFrost(cap, r);
      cap.style.setProperty("--frost-w", cornerW + "px");
    });
    frostCaps.forEach(function (cap, host) {
      if (!visible.has(host)) {
        cap.remove();
        frostCaps.delete(host);
      }
    });
  }

  function makeModalFrost(wide) {
    var cornerSrc = img("frost-corner");
    var edgeSrc = img("frost-edge");
    return el(
      "div",
      "ny-modal-frost",
      '<img class="ny-mf-l" alt="" src="' +
        cornerSrc +
        '">' +
        (wide ? '<img class="ny-mf-m" alt="" src="' + edgeSrc + '">' : "") +
        '<img class="ny-mf-r" alt="" src="' +
        cornerSrc +
        '">'
    );
  }

  function decorateModals() {
    if (!running) return;
    var cornerWrap = d.querySelectorAll(MODAL_SEL);
    cornerWrap.forEach(function (m) {
      if (!m || !m.isConnected) return;
      var isScrollDialog = m.classList.contains("pc-dialog") || m.classList.contains("fc-dialog");
      var existing = m.querySelector(":scope > .ny-modal-frost, :scope > .ny-modal-frost-pin");
      if (existing) return;
      var frost = makeModalFrost(m.clientWidth >= 460 || m.classList.contains("talent-game-window") || isScrollDialog);
      if (isScrollDialog) {
        var pin = el("div", "ny-modal-frost-pin");
        pin.setAttribute("aria-hidden", "true");
        pin.appendChild(frost);
        m.insertBefore(pin, m.firstChild);
      } else {
        frost.setAttribute("aria-hidden", "true");
        m.appendChild(frost);
      }
    });
  }

  function decorate404() {
    if (!running) return;
    var txt = d.querySelector(".nf-page .nf-text");
    if (!txt) return;
    if (!txt.dataset.origText) txt.dataset.origText = txt.textContent;
    txt.textContent =
      "Сигнал замело пургой: такой тропы в Зоне нет. Возможно, ссылку сдуло метелью или в координатах опечатка.";
  }

  function scheduleDecorateModals() {
    if (!running || modalRaf) return;
    modalRaf = requestAnimationFrame(function () {
      modalRaf = 0;
      decorateModals();
    });
  }

  function startModalWatcher() {
    decorateModals();
    decorate404();
    if (!window.MutationObserver || modalObserver) return;
    modalObserver = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var mut = list[i];
        var t = mut.target;
        if (
          t &&
          t.closest &&
          t.closest(
            ".ny-garland, .ny-layer, .ny-fx-layer, .ny-modal-frost, .ny-modal-frost-pin, .ny-greet-overlay, .ny-pc-overlay"
          )
        )
          continue;
        if (mut.type === "childList") {
          var onlyNy = true;
          [].forEach.call(mut.addedNodes, function (n) {
            if (
              !n.classList ||
              (!n.classList.contains("ny-modal-frost") && !n.classList.contains("ny-modal-frost-pin"))
            )
              onlyNy = false;
          });
          if (onlyNy && mut.addedNodes.length) continue;
        }
        scheduleDecorateModals();
        break;
      }
    });
    modalObserver.observe(d.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "open", "aria-hidden"]
    });
  }

  /* 4. Сидорович в шапке Деда Мороза (на главной на ПК и мобильных; по клику поздравляет без повторов) */
  function isHome() {
    if (CORE.isHomePage) return CORE.isHomePage(location.pathname);
    var p = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
    if (p.length > 1) p = p.replace(/\/$/, "");
    return p === "/";
  }

  var SIDOR_LINES = [
    "Ну, здорово, сталкер! С Новым годом тебя! Хабара побольше, да чтоб выброс стороной обходил!",
    "Короче, бродяга, я тебя с Новым годом поздравляю и в благородство играть не буду: заглянешь на огонёк - подгоню тушёночки!",
    "В честь праздника консервы сегодня почти без наценки… С Новым годом, меченый!",
    "Пусть аномалии не цепляют, болты не кончаются, а ПДА ловит только добрые вести. С праздником!",
    "В бункере порядок: мандарины свежие, гирлянда не коротит - гуляем, сталкер! С Новым годом!",
    "Запомни: кто в Новый год к Сидоровичу заглянул - тому весь год в вылазках везёт!",
    "С Новым годом, боец! Пусть в новом году в схроне всегда лежит лишний артефакт!"
  ];
  var SIDOR_BAG_KEY = "hotzNySidorBag";
  var sidorState = { bag: [], last: -1, day: "" };
  try {
    var savedSidor = JSON.parse(sessionStorage.getItem(SIDOR_BAG_KEY) || "null");
    if (savedSidor && typeof savedSidor === "object") sidorState = savedSidor;
  } catch (e) {}
  var onDocClickForSidor = null;
  var onDocKeyForSidor = null;

  function nextSidorGreeting() {
    var now = new Date();
    var md = CORE.formatMd ? CORE.formatMd(now) : "";
    var activeLines = CORE.buildSidorLines ? CORE.buildSidorLines(SIDOR_LINES, now) : SIDOR_LINES;
    if (sidorState.day !== md) {
      sidorState = { bag: [], last: -1, day: md };
    }
    if (CORE.drawSidorLine) {
      var res = CORE.drawSidorLine(activeLines, sidorState);
      sidorState = { bag: res.state.bag, last: res.state.last, day: md };
      try {
        sessionStorage.setItem(SIDOR_BAG_KEY, JSON.stringify(sidorState));
      } catch (e) {}
      return res.line;
    }
    var n = activeLines.length;
    if (!sidorState.bag || !sidorState.bag.length) {
      var b = [];
      for (var k = 0; k < n; k++) b.push(k);
      for (var i = b.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = b[i];
        b[i] = b[j];
        b[j] = t;
      }
      if (n > 1 && b[b.length - 1] === sidorState.last) {
        var h = b[b.length - 1];
        b[b.length - 1] = b[0];
        b[0] = h;
      }
      sidorState.bag = b;
    }
    var idx = sidorState.bag.pop();
    sidorState.last = idx;
    sidorState.day = md;
    try {
      sessionStorage.setItem(SIDOR_BAG_KEY, JSON.stringify(sidorState));
    } catch (e) {}
    return activeLines[idx];
  }

  function showSidorGreeting() {
    if (!sidor) return;
    var line = nextSidorGreeting();
    var bubble = sidor.querySelector(".ny-sidor-bubble");
    if (bubble) {
      bubble.innerHTML = "";
      var who = el("span", "ny-sidor-who");
      who.textContent = "Сидорович // Бункер";
      var txt = el("span", "ny-sidor-text");
      txt.textContent = line;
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
    if (!isHome()) return;
    /* Сидорович живёт в левом нижнем углу герой-блока: уезжает со скроллом вместе с ним и не перекрывает контент */
    var hero = d.querySelector(".home-hero");
    if (!hero) return;
    sidor = el(
      "button",
      "ny-sidor",
      '<img alt="" decoding="sync" src="' +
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
    /* выглядывает из-за стола один раз, дальше уже сидит на месте */
    var seated = rm.matches || warm;
    sidor.classList.toggle("up", seated);
    hero.appendChild(sidor);
    if (!seated)
      later(function () {
        if (sidor) sidor.classList.add("up");
      }, 450);
  }

  /* 5. Интерактивный снеговик-мишень (реальный урон текущего билда калькулятора) и быстрый сталкер-Дед */
  function readNumFromId(id) {
    var node = d.getElementById(id);
    if (!node) return null;
    var raw = String(node.textContent || "").replace(/[^\d.-]/g, "");
    var val = parseInt(raw, 10);
    return isFinite(val) ? val : null;
  }

  function readCalcSnapshot() {
    if (window.HOTZ_CALC && window.HOTZ_CALC.weapons) return window.HOTZ_CALC;
    var pct = function (id) {
      var n = readNumFromId(id);
      return n !== null ? n / 100 : 0;
    };
    var firstBonus = pct("firstFreeHit");
    return {
      weapons: {
        gauss: {
          name: "Гаусс",
          damage: readNumFromId("resultGauss") ?? 367,
          critChance: pct("critGauss"),
          critBonus: readNumFromId("critDmgGauss") ?? 100,
          kind: "paid"
        },
        gl: {
          name: "Гранатомёт",
          damage: readNumFromId("resultGl") ?? 115,
          critChance: pct("critGl"),
          critBonus: readNumFromId("critDmgGl") ?? 40,
          kind: "paid"
        },
        grenade: {
          name: "Граната",
          damage: readNumFromId("resultGrenade") ?? 56,
          critChance: pct("critGrenade"),
          critBonus: readNumFromId("critDmgGrenade") ?? 20,
          kind: "paid"
        },
        auto: { name: "Автомат", damage: readNumFromId("resultAuto") ?? 55, firstBonus: firstBonus, kind: "free" },
        pistol: { name: "Пистолет", damage: readNumFromId("resultPistol") ?? 49, firstBonus: firstBonus, kind: "free" },
        knife: { name: "Нож", damage: readNumFromId("resultKnife") ?? 47, firstBonus: firstBonus, kind: "free" }
      }
    };
  }

  function readSnowmanState() {
    var raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(SNOWMAN_KEY) || "null");
    } catch (e) {}
    return CORE.normalizeSnowmanState
      ? CORE.normalizeSnowmanState(raw, SNOWMAN_MAX_HP)
      : { hp: SNOWMAN_MAX_HP, maxHp: SNOWMAN_MAX_HP, kills: 0, bestShot: 0 };
  }

  function writeSnowmanState(st) {
    try {
      localStorage.setItem(
        SNOWMAN_KEY,
        JSON.stringify({
          hp: st.hp,
          kills: st.kills || 0,
          bestShot: st.bestShot || 0
        })
      );
    } catch (e) {}
  }

  function syncSnowmanHpBar(hp, maxHp) {
    if (!target) return;
    var fill = target.querySelector(".ny-hp-fill");
    var txt = target.querySelector(".ny-hp-text");
    var cap = Math.max(1, maxHp || SNOWMAN_MAX_HP);
    var cur = Math.max(0, Math.min(cap, Math.round(hp)));
    var pct = Math.max(0, Math.min(100, (cur / cap) * 100));
    if (fill) fill.style.width = pct.toFixed(2) + "%";
    if (txt) txt.textContent = fmtNum(cur) + " / " + fmtNum(cap);
  }

  function updateTargetIdleTag() {
    if (!target || target.hits > 0 || target.respawning) return;
    var tag = target.querySelector(".ny-target-tag");
    if (!tag) return;
    var snap = readCalcSnapshot();
    var wk = pickedWeaponKey || "gauss";
    var w = snap && snap.weapons && snap.weapons[wk];
    var st = target.bossState || readSnowmanState();
    var killsSuffix = st.kills > 0 ? " · Побед: " + st.kills : "";
    if (w) tag.textContent = (pickedWeaponKey ? "Цель · " : "") + w.name + " " + fmtNum(w.damage) + killsSuffix;
    else tag.textContent = "Аномальный снеговик" + killsSuffix;
  }

  function fireSnowmanHit(ev) {
    if (!target || target.respawning) return;
    var body = target.querySelector(".ny-target-body");
    var holesWrap = target.querySelector(".ny-target-holes");
    var tag = target.querySelector(".ny-target-tag");
    if (!body) return;
    var rect = body.getBoundingClientRect();
    var hasPt = ev && ev.detail !== 0 && typeof ev.clientX === "number" && ev.clientY > 0;
    var rx = hasPt
      ? Math.max(8, Math.min(rect.width - 8, ev.clientX - rect.left))
      : rect.width * (0.35 + Math.random() * 0.3);
    var ry = hasPt
      ? Math.max(8, Math.min(rect.height - 8, ev.clientY - rect.top))
      : rect.height * (0.28 + Math.random() * 0.28);

    target.hits = (target.hits || 0) + 1;
    var snap = readCalcSnapshot();
    var hit = CORE.rollSnowmanShot
      ? CORE.rollSnowmanShot(snap, pickedWeaponKey, target.hits, Math.random())
      : { weaponName: "Гаусс", damage: 367, crit: false, ambush: false, streak: target.hits, label: "Гаусс -367" };
    target.totalDamage = (target.totalDamage || 0) + hit.damage;
    target.setAttribute("data-dir", rx < rect.width * 0.5 ? "l" : "r");

    var curState = target.bossState || readSnowmanState();
    var next = CORE.applySnowmanHit
      ? CORE.applySnowmanHit(curState, hit.damage, SNOWMAN_MAX_HP)
      : {
          hp: Math.max(0, curState.hp - hit.damage),
          maxHp: SNOWMAN_MAX_HP,
          kills: curState.hp - hit.damage <= 0 ? (curState.kills || 0) + 1 : curState.kills || 0,
          bestShot: Math.max(curState.bestShot || 0, hit.damage),
          defeated: curState.hp - hit.damage <= 0,
          nextRespawnHp: curState.hp - hit.damage <= 0 ? SNOWMAN_MAX_HP : curState.hp - hit.damage
        };

    target.bossState = {
      hp: next.nextRespawnHp,
      maxHp: next.maxHp,
      kills: next.kills,
      bestShot: next.bestShot
    };
    writeSnowmanState(target.bossState);
    syncSnowmanHpBar(next.hp, next.maxHp);

    target.classList.remove("hit");
    void target.offsetWidth;
    target.classList.add("hit");

    if (next.defeated) {
      target.respawning = true;
      target.classList.add("defeated");
      if (tag) tag.textContent = "Повержен! Побед: " + next.kills;
      clearTimeout(target.tagTimer);
      clearTimeout(target.respawnTimer);
      target.respawnTimer = later(function () {
        if (!target) return;
        target.respawning = false;
        target.hits = 0;
        target.totalDamage = 0;
        target.classList.remove("defeated");
        syncSnowmanHpBar(SNOWMAN_MAX_HP, SNOWMAN_MAX_HP);
        updateTargetIdleTag();
      }, 1350);
    } else if (tag) {
      tag.textContent = "Урон: " + fmtNum(target.totalDamage) + " · Попаданий: " + target.hits;
      clearTimeout(target.tagTimer);
      target.tagTimer = later(function () {
        if (target && !target.respawning) {
          target.hits = 0;
          target.totalDamage = 0;
          updateTargetIdleTag();
        }
      }, 4500);
    }

    if (holesWrap) {
      while (holesWrap.children.length >= 6) holesWrap.firstElementChild.remove();
      var hole = el("span", "ny-hit-hole" + (hit.crit || hit.ambush ? " crit" : ""));
      hole.style.left = Math.round(rx) + "px";
      hole.style.top = Math.round(ry) + "px";
      hole.style.setProperty("--rot", Math.round(rnd(0, 360)) + "deg");
      holesWrap.appendChild(hole);
      later(function () {
        if (hole.parentNode) hole.remove();
      }, 3200);
    }

    if (!rm.matches) {
      var shardCount = next.defeated ? 14 : 6;
      var burst = el("span", "ny-hit-burst" + (hit.crit || hit.ambush || next.defeated ? " crit" : ""));
      burst.style.left = Math.round(rx) + "px";
      burst.style.top = Math.round(ry) + "px";
      for (var i = 0; i < shardCount; i++) {
        var ang = (Math.PI * 2 * i) / shardCount + rnd(-0.32, 0.32);
        var dist = rnd(next.defeated ? 22 : 14, next.defeated ? 54 : 34);
        var sh = el("i", "ny-hit-shard" + (i % 2 === 0 ? " spark" : ""));
        sh.style.setProperty("--dx", Math.round(Math.cos(ang) * dist) + "px");
        sh.style.setProperty("--dy", Math.round(Math.sin(ang) * dist - 4) + "px");
        sh.style.setProperty("--rot", Math.round(rnd(-140, 140)) + "deg");
        burst.appendChild(sh);
      }
      body.appendChild(burst);
      later(function () {
        if (burst.parentNode) burst.remove();
      }, 520);
    }

    var pop = el("span", "ny-hit-dmg" + (hit.ambush ? " head" : hit.crit ? " crit" : ""));
    pop.textContent = hit.label;
    pop.style.left = Math.round(Math.max(18, Math.min(rect.width - 18, rx))) + "px";
    pop.style.top = Math.round(Math.max(12, ry - 4)) + "px";
    body.appendChild(pop);
    later(function () {
      if (pop.parentNode) pop.remove();
    }, 850);
  }

  function spawnCharacters() {
    var p = location.pathname;
    if (/^\/calculator/.test(p)) {
      var host = d.querySelector(".result-panel");
      if (!host) return;
      var st = readSnowmanState();
      target = el(
        "button",
        "ny-target",
        '<span class="ny-target-hud" aria-hidden="true">' +
          '<span class="ny-hp-bar">' +
          '<span class="ny-hp-cap l"></span>' +
          '<span class="ny-hp-collar l"></span>' +
          '<span class="ny-hp-track">' +
          '<span class="ny-hp-rod t"></span>' +
          '<span class="ny-hp-rod b"></span>' +
          '<span class="ny-hp-fill"></span>' +
          '<span class="ny-hp-text"></span>' +
          "</span>" +
          '<span class="ny-hp-collar r"></span>' +
          '<span class="ny-hp-cap r"></span>' +
          "</span>" +
          '<span class="ny-target-tag">Аномальный снеговик</span>' +
          "</span>" +
          '<span class="ny-target-body"><img alt="" decoding="sync" src="' +
          img("snowman-target") +
          '"><span class="ny-target-holes" aria-hidden="true"></span></span>'
      );
      target.type = "button";
      target.hits = 0;
      target.totalDamage = 0;
      target.respawning = false;
      target.bossState = st;
      target.setAttribute("aria-label", "Аномальный снеговик-босс 10 000 HP - нажми, чтобы выстрелить текущим билдом");
      target.title =
        "Нажми или тапни по снеговику, чтобы проверить урон билда (клик по карточке оружия выбирает ствол)";
      target.addEventListener("click", fireSnowmanHit);
      if (getComputedStyle(host).position === "static") host.classList.add("ny-host");
      host.appendChild(target);
      syncSnowmanHpBar(st.hp, st.maxHp);
      updateTargetIdleTag();

      onCalcUpdate = function () {
        updateTargetIdleTag();
      };
      window.addEventListener("hotz-calc-update", onCalcUpdate);

      onCardPick = function (ev) {
        var card = ev.target && ev.target.closest ? ev.target.closest(".damage-card") : null;
        if (!card || ev.target.closest("button, a, .crit-chip, .sec-help-wrap")) return;
        var resEl = card.querySelector("[id^='result']");
        if (!resEl) return;
        var rawK = resEl.id.replace(/^result/, "");
        var wk = rawK.charAt(0).toLowerCase() + rawK.slice(1);
        d.querySelectorAll(".damage-card.ny-picked").forEach(function (n) {
          n.classList.remove("ny-picked");
        });
        if (pickedWeaponKey === wk) {
          pickedWeaponKey = null;
        } else {
          pickedWeaponKey = wk;
          card.classList.add("ny-picked");
        }
        if (target && target.hits === 0) updateTargetIdleTag();
      };
      d.addEventListener("click", onCardPick);
      return;
    }
    if (!/^\/(top100|compare)/.test(p) || narrow.matches || rm.matches) return;
    walker = el("div", "ny-walker", '<img alt="" src="' + img("stalker-ded") + '">');
    walker.setAttribute("aria-hidden", "true");
    d.body.appendChild(walker);
    later(walkDed, rnd(1000, 2000));
  }
  function walkDed() {
    if (!walker) return;
    if (narrow.matches || rm.matches) {
      walker.remove();
      walker = null;
      return;
    }
    walker.classList.remove("walk");
    void walker.offsetWidth;
    walker.classList.add("walk");
    later(walkDed, rnd(12000, 19000));
  }

  /* 6. Сюжет сезона: отсчёт до Нового года, салют, 2-е поздравление, Рождество, Старый НГ */
  var onDocKeyForGreet = null;

  var storyDay = "";
  var greetedHere = "";
  function showCountdown(node, copy, timer) {
    if (!timer) {
      node.textContent = copy.countdown;
      return;
    }
    var value = node.querySelector(".ny-time-left");
    if (!value) {
      value = el("span", "ny-time-left");
      node.replaceChildren(d.createTextNode("До Нового года: "), value);
    }
    value.textContent = timer.label;
  }

  function syncChimesHud(now) {
    var copy = CORE.getGreetingContent(now);
    var timer = copy.upcoming ? CORE.getNewYearCountdown(now) : null;
    if (!chimesBar && isHome()) {
      var hero = d.querySelector(".home-hero");
      /* счётчик - под кнопками: «Играть» и «Радио Зоны» остаются первыми */
      var lead = hero && (hero.querySelector(".home-hero-actions") || hero.querySelector("p"));
      if (hero) {
        chimesBar = el(
          "button",
          "ny-chimes-bar",
          '<i aria-hidden="true"></i><span class="ny-chimes-val"></span><span aria-hidden="true">›</span>'
        );
        chimesBar.type = "button";
        chimesBar.title = "Поздравление и новогодние открытки";
        chimesBar.setAttribute("aria-haspopup", "dialog");
        chimesBar.addEventListener("click", function () {
          maybeShowGreeting(true);
        });
        hero.insertBefore(chimesBar, lead ? lead.nextSibling : null);
      }
    }
    if (chimesBar) {
      chimesBar.classList.toggle("is-eve", copy.liveCountdown);
      showCountdown(chimesBar.querySelector(".ny-chimes-val"), copy, timer);
    }
    if (greetOverlay) showCountdown(greetOverlay.querySelector(".ny-greet-count"), copy, timer);
    if (timer && !d.hidden && (chimesBar || greetOverlay)) {
      chimesTimer = setTimeout(function () {
        chimesTimer = 0;
        syncDay();
      }, timer.delay);
    }
  }

  function syncDay() {
    if (!running) return;
    clearTimeout(chimesTimer);
    chimesTimer = 0;
    var now = new Date();
    var day = now.toDateString();
    if (storyDay !== day) {
      var first = !storyDay;
      storyDay = day;
      if (CORE.hasFireworks(now)) salute(!first);
      else {
        salvoDue = false;
        stopFireworks();
      }
      if (greetOverlay) {
        updateGreeting(greetOverlay, CORE.getGreetingContent(now), now);
        markGreeted(now);
      } else if (!first) maybeShowGreeting();
    }
    syncChimesHud(now);
  }

  function markGreeted(now) {
    try {
      var tok = CORE.greetingToken ? CORE.greetingToken(now) : "";
      greetedHere = tok;
      if (tok) localStorage.setItem(GREET_KEY, tok);
    } catch (e) {}
  }

  function closeGreeting(restoreFocus) {
    if (onDocKeyForGreet) {
      d.removeEventListener("keydown", onDocKeyForGreet);
      onDocKeyForGreet = null;
    }
    if (!greetOverlay) return;
    var prevFocus = greetOverlay.prevFocus;
    greetOverlay.classList.remove("open");
    var elToRemove = greetOverlay;
    greetOverlay = null;
    if (salvoDue) later(fireSalvo, 250);
    elToRemove.inert = true;
    later(function () {
      elToRemove.remove();
    }, 220);
    if (restoreFocus && prevFocus && typeof prevFocus.focus === "function" && prevFocus.isConnected) {
      try {
        prevFocus.focus();
      } catch (e) {}
    }
  }

  function updateGreeting(overlay, copy, now) {
    overlay.dataset.phase = copy.phase;
    var card = overlay.querySelector(".ny-greet-card");
    var art = copy.christmas
      ? "relic"
      : copy.oldNewYear || copy.phase === "mid-jan"
        ? "mail"
        : copy.phase === "ny-week"
          ? "signal"
          : "camp";
    card.dataset.scene = art;
    var cover = card.querySelector(".ny-greet-art");
    cover.src = img("greet-" + art);
    card.querySelector(".ny-greet-badge").textContent = "Зимняя почта  ·  " + copy.targetYear;
    showCountdown(card.querySelector(".ny-greet-count"), copy, copy.upcoming ? CORE.getNewYearCountdown(now) : null);
    card.querySelector(".ny-greet-title").textContent = copy.title;
    card.querySelector(".ny-greet-text").textContent = copy.text;
    card.querySelector(".ny-greet-btn").textContent = "На сайт";
    card.querySelector(".ny-greet-photo").hidden = !CORE.getSeasonPhoto(now);
  }

  /* Не выпускаем Tab на страницу за окном. */
  function cycleFocus(ev, overlay) {
    if (ev.key !== "Tab" || !overlay) return;
    var buttons = overlay.querySelectorAll("button:not(:disabled):not([hidden]),input:not(:disabled):not([hidden])");
    var first = buttons[0],
      last = buttons[buttons.length - 1];
    if (!overlay.contains(d.activeElement) || d.activeElement === (ev.shiftKey ? first : last)) {
      ev.preventDefault();
      (ev.shiftKey ? last : first).focus();
    }
  }

  /* На страницах без «Моего места» загружаем индекс лишь по нажатию и только для отмеченного игрока. */
  async function greetingPlayer() {
    var zp = window.ZonePlayers,
      me;
    try {
      me = zp ? zp.getMe() : JSON.parse(localStorage.getItem("zoneMyPlayer"));
    } catch (e) {}
    if (!me || !me.n) return null;
    try {
      var index = zp
        ? await zp.load()
        : await fetch("/top100-index.json").then(function (r) {
            return r.json();
          });
      var p = me.id
        ? index.players[me.id]
        : Object.values(index.players).find(function (player) {
            return player.n === me.n;
          });
      if (p && p.l) return { nick: p.n, faction: p.g, level: p.l, color: zp ? zp.factionColor(p.g) : "#c9a665" };
    } catch (e) {}
    return { nick: me.n };
  }

  async function openWinterMail(ev) {
    var trigger = ev.currentTarget;
    if (!running || trigger.disabled || pcOverlay) return;
    var fromGreeting = greetOverlay;
    trigger.disabled = true;
    var caption = trigger.querySelector("span") || trigger;
    var timeout;
    caption.textContent = "Открываем…";
    try {
      var info = await Promise.race([
        greetingPlayer(),
        new Promise(function (resolve) {
          timeout = setTimeout(function () {
            resolve(null);
          }, 4000);
        })
      ]);
      if (running && !pcOverlay && greetOverlay === fromGreeting && trigger.isConnected && !trigger.hidden) {
        trigger.disabled = false;
        if (!fromGreeting) trigger.focus({ preventScroll: true });
        openPostcard(info);
      }
    } finally {
      clearTimeout(timeout);
      trigger.disabled = false;
      caption.textContent = "Выбрать открытку";
    }
  }

  function newsButton(show) {
    var button = d.querySelector("#homeNews .ny-news-cards");
    if (!button) return;
    button.hidden = !show;
    if (show) button.addEventListener("click", openWinterMail);
    else button.removeEventListener("click", openWinterMail);
  }

  function maybeShowGreeting(manual) {
    if (!running || greetOverlay || pcOverlay) return;
    var now = new Date();
    var stored = "";
    try {
      stored = localStorage.getItem(GREET_KEY) || "";
    } catch (e) {}
    if (!manual && (greetedHere === CORE.greetingToken(now) || !CORE.shouldShowGreeting(stored, "on", now))) return;
    var busy = [].some.call(d.querySelectorAll('dialog[open], .modal.open, [aria-modal="true"]'), function (modal) {
      return (
        !modal.closest('[hidden], [inert], [aria-hidden="true"]') &&
        modal.getClientRects().length &&
        getComputedStyle(modal).visibility !== "hidden"
      );
    });
    /* окно тем уже вызвано, но ещё грузится: иначе оно откроется под поздравлением и скроет его */
    var themesLoading = d.querySelector('#themeToggle[aria-busy="true"]');
    if (root.classList.contains("tour-on") || busy || themesLoading) {
      later(maybeShowGreeting, 1800);
      return;
    }
    markGreeted(now);
    var copy = CORE.getGreetingContent(now);
    var overlay = el("div", "ny-greet-overlay");
    var card = el("div", "ny-greet-card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "nyGreetTitle");

    card.innerHTML =
      '<button type="button" class="ny-greet-close" aria-label="Закрыть поздравление">&times;</button>' +
      '<div class="ny-greet-stage"><img class="ny-greet-art" alt=""><span class="ny-greet-count"></span></div>' +
      '<div class="ny-greet-body"><span class="ny-greet-badge"></span>' +
      '<h2 id="nyGreetTitle" class="ny-greet-title"></h2>' +
      '<p class="ny-greet-text"></p>' +
      '<p class="ny-greet-post">Выбери одну из четырёх открыток, подпиши её своим позывным и отправь друзьям.</p>' +
      '<div class="ny-greet-actions">' +
      '<button type="button" class="ny-greet-pick" aria-haspopup="dialog"><svg width="19" height="16" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="1" y="1" width="20" height="16" rx="2"/><path d="m2 3 9 7 9-7"/></svg><span>Выбрать открытку</span></button>' +
      '<button type="button" class="ny-greet-photo" hidden><svg width="20" height="17" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="1" y="1" width="20" height="16" rx="2"/><circle cx="7" cy="6.3" r="1.8"/><path d="m2 15 6-5 3.5 3L16 8l5 5"/></svg><span>Общее фото</span></button>' +
      '<button type="button" class="ny-greet-btn"></button>' +
      "</div>" +
      "</div>";

    var pickBtn = card.querySelector(".ny-greet-pick");
    pickBtn.addEventListener("click", openWinterMail);
    var okBtn = card.querySelector(".ny-greet-btn");
    var xBtn = card.querySelector(".ny-greet-close");

    overlay.prevFocus = d.activeElement;
    overlay.appendChild(card);
    d.body.appendChild(overlay);
    greetOverlay = overlay;
    updateGreeting(overlay, copy, now);
    if (copy.upcoming && !chimesTimer) syncChimesHud(now);

    card.querySelector(".ny-greet-photo").addEventListener("click", function () {
      var news = CORE.getSeasonPhoto(new Date());
      closeGreeting(false);
      /* на главной новость открывается по смене хэша, с других страниц - переходом на главную */
      if (news) location.href = "/#news=" + news;
    });
    xBtn.addEventListener("click", function () {
      closeGreeting(true);
    });
    okBtn.addEventListener("click", function () {
      closeGreeting(true);
    });
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closeGreeting(true);
    });
    onDocKeyForGreet = function (ev) {
      cycleFocus(ev, greetOverlay);
      if (ev.key === "Escape" && greetOverlay) {
        ev.preventDefault();
        closeGreeting(true);
      }
    };
    d.addEventListener("keydown", onDocKeyForGreet);

    requestAnimationFrame(function () {
      if (greetOverlay !== overlay) return;
      greetOverlay.classList.add("open");
      try {
        (card.scrollHeight > card.clientHeight ? xBtn : pickBtn).focus({ preventScroll: true });
      } catch (e) {}
    });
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
        if (!e.closest(".ny-fx-layer, .ny-sidor, .ny-greet-overlay")) out.push(e.getBoundingClientRect());
      }
    );
    a.querySelectorAll("*").forEach(function (e) {
      if (e.closest(".ny-fx-layer, .ny-sidor, .ny-greet-overlay") || getComputedStyle(e).backgroundImage === "none")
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
      a.closest("[hidden], dialog, .modal, .ny-fx-layer, .ny-sidor, .ny-greet-overlay")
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
    /* полная проверка: если под тайником после перерисовки страницы (например, на «Сравнении игроков»)
       оказался текст или кнопка - ищем новое свободное место */
    if (!eggSpot || !eggFits(eggSpot, true)) eggSpot = pickEggSpot();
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
    egg = el(
      "button",
      "ny-egg",
      '<img alt="" decoding="sync" src="' + img("ny-stash") + '"><span class="ny-bubble"></span>'
    );
    egg.type = "button";
    egg.querySelector(".ny-bubble").setAttribute("role", "status");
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

  /* 8. Новогодняя открытка: четыре сюжета, личная подпись без игровой статистики */
  var onDocKeyForPostcard = null;

  function loadImgPromise(src) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () {
        resolve(im);
      };
      im.onerror = function () {
        resolve(null);
      };
      im.src = src;
    });
  }

  /* Эмблема для холста. Часть группировок («Варта», Mercs и др.) хранит её файлом: SVG, открытый как картинка,
     внешние файлы не загружает, и шеврон пропадал. Такой файл берём напрямую и кадрируем как в SVG (slice). */
  function loadPostcardEmblem(faction, color) {
    var rawSvg = window.__factionPatch ? window.__factionPatch(faction, color) : "";
    var file = /<image href="([^"]+)"/.exec(rawSvg);
    if (!file) return loadImgPromise(buildPostcardEmblemDataUrl(rawSvg));
    return loadImgPromise(file[1]).then(function (im) {
      if (!im) return null;
      var box = el("canvas");
      box.width = 256;
      box.height = 288;
      var k = Math.max(256 / im.naturalWidth, 288 / im.naturalHeight),
        w = im.naturalWidth * k,
        h = im.naturalHeight * k;
      box.getContext("2d").drawImage(im, (256 - w) / 2, (288 - h) / 2, w, h);
      return box;
    });
  }

  function buildPostcardEmblemDataUrl(rawSvg) {
    if (!rawSvg) {
      rawSvg =
        '<svg viewBox="0 0 64 72"><path d="M7 3h50a3 3 0 0 1 3 3v34c0 14-12 24-28 30C16 64 4 54 4 40V6a3 3 0 0 1 3-3z" fill="#0b0f14" stroke="#6f8496" stroke-width="3.5" stroke-linejoin="round"/></svg>';
    }
    if (rawSvg.indexOf("xmlns=") < 0) {
      rawSvg = rawSvg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    rawSvg = rawSvg.replace("<svg ", '<svg width="256" height="288" ');
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(rawSvg);
  }

  var cards = [
    {
      id: "camp",
      title: "Место у костра",
      w: 1080,
      h: 1620,
      fonts: ["NyHand", "NyCorm", "Oswald", "Rubik", "ZoneMono"]
    },
    { id: "signal", title: "Полночь в Припяти", w: 1080, h: 1920, fonts: ["Oswald", "ZoneMono"] },
    { id: "mail", title: "Почта с Кордона", w: 1536, h: 1024, fonts: ["NyHand", "Oswald", "ZoneMono"] },
    { id: "relic", title: "Сердце Зоны", w: 1200, h: 1500, fonts: ["NyCorm", "Rubik", "ZoneMono"] }
  ];
  var cardKey = "hotzNyCard";
  var postcardSite = "heart-of-the-zone.ru";

  /* Canvas сохраняет каждый пробел, в том числе пустые символы из скопированных ников.
     Чистим только подпись. Не разделяем ZWJ-цепочки, флаги, клавиши и модификаторы тона кожи. */
  function postcardNick(nick) {
    const clean = nick.replace(/[\s\u200b\u2800\u3164\uffa0]+/gu, " ").trim();
    if (!clean) return "Сталкер";
    return (
      clean
        .replace(
          / ?((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]\ufe0f?\u20e3)[\ufe0e\ufe0f]?\p{Emoji_Modifier}?[\u{e0020}-\u{e007f}]*) ?/gu,
          "$1"
        )
        // Знаки вроде щита без указания стиля могут оказаться пустыми в декоративном шрифте.
        .replace(/(\p{Extended_Pictographic})[\ufe0e\ufe0f]?/gu, (part, symbol) =>
          /\p{Emoji}/u.test(symbol) && !/\p{Emoji_Presentation}/u.test(symbol) ? symbol + "\ufe0f" : part
        )
    );
  }

  /* Размер PNG задаётся макетом и не зависит от дисплея. */
  function drawPostcardCanvas(paper, data, choice, art, emblem, wish) {
    const card = cards[choice],
      W = card.w,
      H = card.h,
      year = wish.year,
      name = postcardNick(data.nick),
      fac = data.faction,
      detail = data.level ? (fac ? fac + "  ·  " : "") + "Ур. " + data.level : "Зимняя почта";
    paper.width = W;
    paper.height = H;
    paper.setAttribute("aria-label", card.title + ": " + name + ", " + detail + ", " + year + ", " + postcardSite);
    const c = paper.getContext("2d");
    if (!c) throw new Error("Canvas");
    function patch(x, y, w) {
      if (emblem) c.drawImage(emblem, x - w / 2, y - (w * 9) / 16, w, (w * 9) / 8);
      else star(x, y, w * 0.37, choice === 2 ? "#b43324" : "#ffd693");
    }
    function text(t, x, y, size, font, color, max, align = "center", weight = 500, track = 0) {
      c.save();
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = "alphabetic";
      c.letterSpacing = track + "px";
      function set() {
        c.font = `${weight} ${size}px ${font},sans-serif`;
      }
      set();
      while (c.measureText(t).width > max && size > 23) {
        size--;
        set();
      }
      c.fillText(t, x, y, max);
      c.restore();
    }
    function line(x, y, x2, y2, color, w = 1) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    }
    function fade(y1, y2, color) {
      const g = c.createLinearGradient(0, y1, 0, y2);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + "00");
      c.fillStyle = g;
      c.fillRect(0, Math.min(y1, y2), paper.width, Math.abs(y1 - y2));
    }
    function star(x, y, r, ink) {
      c.save();
      c.translate(x, y);
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        let l = i % 2 ? r * 0.26 : r;
        c.lineTo(l * Math.cos((i * Math.PI) / 4), l * Math.sin((i * Math.PI) / 4));
      }
      c.closePath();
      c.fillStyle = ink;
      c.fill();
      c.restore();
    }
    /* Нижняя дуга оттиска или гравировки. Измеряем буквы с учётом подмены шрифта. */
    function siteArc(radius, width, font, color) {
      c.save();
      c.font = font;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillStyle = color;
      const letters = Array.from(postcardSite);
      const widths = letters.map(ch => c.measureText(ch).width);
      const total = widths.reduce((sum, w) => sum + w, 0);
      const scale = Math.min(1, width / total);
      const gap = (width - total * scale) / (letters.length - 1);
      let x = -width / 2;
      letters.forEach((ch, i) => {
        const advance = widths[i] * scale;
        c.save();
        c.rotate(-(x + advance / 2) / radius);
        c.scale(scale, 1);
        c.fillText(ch, 0, radius);
        c.restore();
        x += advance + gap;
      });
      c.restore();
    }
    const gold = "#ffda98",
      white = "#fff6e3",
      ink = "#15394a";
    c.imageSmoothingQuality = "high";
    if (choice === 0) {
      c.drawImage(art, 0, 0, W, H);
      /* Выжигание по кромке деки. Координаты на исходном рисунке 1024 × 1536. */
      c.save();
      c.scale(W / 1024, W / 1024);
      c.translate(140, 835);
      c.rotate(-0.085);
      c.translate(0, -105);
      siteArc(105.75, 80, "500 11.5px Oswald,sans-serif", "#ffcb8033");
      siteArc(105, 80, "500 11.5px Oswald,sans-serif", "#230d049e");
      c.restore();
      fade(0, 370, "#02152d97");
      fade(H, 1150, "#041021fa");
      line(321, 90, 386, 90, gold);
      line(694, 90, 759, 90, gold);
      star(302, 90, 9, gold);
      star(778, 90, 9, gold);
      text(String(year).split("").join(" "), 540, 104, 39, "NyCorm", gold, 256, "center", 600, 5);
      text(wish.title, 540, 244, 137, "NyHand", white, 916, "center", 600);
      text("Пусть у костра всегда будет место для своих.", 540, 1350, 49, "NyHand", white, 950, "center", 550);
      line(88, 1402, 992, 1402, "#e5cfac80", 1.6);
      patch(133, 1486, 90);
      text(name, 204, 1480, 56, "Oswald", white, 542, "left", 500);
      text(detail, 206, 1528, 26, "Rubik", "#d6e4ef", 540, "left");
      text("СЕРДЦЕ ЗОНЫ", 990, 1505, 23, "ZoneMono", gold, 222, "right", 500, 3);
    }
    if (choice === 1) {
      c.fillStyle = "#031215";
      c.fillRect(0, 0, W, H);
      c.drawImage(art, 0, 158, 1080, 1620);
      /* Выцветшая бирка на кармане рюкзака, между стропами. */
      c.save();
      c.translate(0, 158);
      c.scale(W / 1024, W / 1024);
      c.translate(482, 894);
      c.rotate(-0.036);
      c.fillStyle = "#44433659";
      c.fillRect(-38, -8, 76, 16);
      c.setLineDash([1.6, 1.7]);
      c.lineWidth = 0.7;
      c.strokeStyle = "#bba97c35";
      c.strokeRect(-37, -7, 74, 14);
      const thread = c.createLinearGradient(-32, 0, 33, 0);
      thread.addColorStop(0, "#a49f8750");
      thread.addColorStop(0.34, "#c7c09a60");
      thread.addColorStop(0.58, "#aea88746");
      thread.addColorStop(1, "#cec9ae54");
      text(postcardSite, 0, 3.4, 10.5, "Oswald", thread, 68);
      c.restore();
      fade(158, 290, "#031215");
      fade(1778, 1410, "#031215");
      const mint = "#73f4ce";
      text("ПРИПЯТЬ   /   " + wish.day + "." + year, 540, 185, 27, "ZoneMono", mint, 910, "center", 500, 5);
      text(wish.title.replace("!", "").toUpperCase(), 540, 320, 124, "Oswald", "#eafffa", 926, "center", 600, 1);
      text("00:00", 540, 398, 40, "ZoneMono", white, 300, "center", 500, 9);
      line(324, 383, 415, 383, mint, 2);
      line(665, 383, 756, 383, mint, 2);
      for (let i = 0; i < 56; i++) {
        let h = (4 + Math.sin(i * 0.54) ** 4 * 40 + Math.cos(i * 3.51) ** 2 * 21) * Math.sin((i / 55) * Math.PI) + 3;
        line(74 + i * 6, 1584 - h * 0.5, 74 + i * 6, 1584 + h * 0.5, mint, 3);
      }
      text("НА СВЯЗИ", 465, 1594, 29, "ZoneMono", mint, 457, "left", 500, 5);
      patch(129, 1697, 111);
      text(name, 219, 1695, 72, "Oswald", "#f2fdf8", 770, "left", 600);
      text(detail, 220, 1750, 31, "ZoneMono", "#b0d7d6", 790, "left");
      text("СЕРДЦЕ ЗОНЫ", 1007, 1829, 20, "ZoneMono", "#92bab8", 410, "right", 500, 4);
      line(75, 1821, 725, 1821, "#92bab88c", 1.5);
    }
    if (choice === 2) {
      c.drawImage(art, 0, 0, W, H);
      const red = "#b43324";
      c.save();
      c.translate(66, 114);
      c.rotate(-0.085);
      text(wish.lines[0], 0, 128, 147, "NyHand", red, 525, "left", 700);
      /* короткая вторая строка стоит с отступом, длинной нужна вся ширина до шарфа */
      const indent = wish.lines[1].length > 6 ? 0 : 63;
      text(wish.lines[1], indent, 264, 156, "NyHand", red, 458 - indent, "left", 700);
      c.restore();
      text("Пусть каждая тропа", 81, 531, 50, "NyHand", ink, 442, "left", 600);
      text("ведёт домой.", 80, 589, 50, "NyHand", ink, 391, "left", 600);
      c.save();
      c.translate(179, 814);
      c.rotate(-0.18);
      c.globalAlpha = 0.86;
      for (let r of [99, 91]) {
        c.beginPath();
        c.arc(0, 0, r, 0, 7);
        c.strokeStyle = ink;
        c.lineWidth = r === 99 ? 4 : 2;
        c.stroke();
      }
      text("КОРДОН", 0, -40, 25, "Oswald", ink, 130, "center", 600, 3);
      line(-85, -25, 85, -25, ink, 2);
      text(wish.day + "." + String(year).slice(-2), 0, 12, 31, "ZoneMono", ink, 164, "center", 600);
      line(-85, 25, 85, 25, ink, 2);
      star(0, 46, 12, ink);
      const stamp = c.createLinearGradient(-70, 0, 70, 0);
      stamp.addColorStop(0, "#15394a97");
      stamp.addColorStop(0.35, "#15394acc");
      stamp.addColorStop(0.72, "#15394aaa");
      stamp.addColorStop(1, "#15394ad1");
      siteArc(84, 164, "500 13px ZoneMono,monospace", stamp);
      c.restore();
      patch(355, 790, 66);
      text(name, 406, 807, 62, "NyHand", ink, 314, "left", 700);
      text(detail, 326, 861, 25, "Oswald", ink, 363, "left", 500, 1);
      text("ПОЧТА  •  СЕРДЦЕ ЗОНЫ", 80, 967, 21, "ZoneMono", red, 442, "left", 600, 3);
    }
    if (choice === 3) {
      let serial = Array.from(data.nick + "|" + fac).reduce((n, v) => (n * 31 + v.codePointAt(0)) % 100000, 27);
      const brass = "#e8ba74";
      c.fillStyle = "#0e0606";
      c.fillRect(0, 0, W, H);
      c.drawImage(art, 0, 0, W, W);
      /* Матовое травление по стеклу чуть выше нижнего блика шара. */
      c.save();
      c.scale(W / 1024, W / 1024);
      c.translate(510, 520);
      siteArc(257.9, 141, "500 14px Rubik,sans-serif", "#310b07ac");
      siteArc(257, 141, "500 14px Rubik,sans-serif", "#ffe2a880");
      c.restore();
      fade(1200, 950, "#0e0606");
      c.strokeStyle = "#cc9f628f";
      c.lineWidth = 2;
      c.strokeRect(39, 39, 1122, 1422);
      [39, 1161].forEach(x => [39, 1461].forEach(y => star(x, y, 17, brass)));
      text("АРТЕФАКТ", 86, 110, 23, "ZoneMono", gold, 399, "left", 500, 5);
      text("№ " + String(serial).padStart(5, "0"), 1114, 110, 25, "ZoneMono", gold, 399, "right", 500, 4);
      text("СЕРДЦЕ ЗОНЫ", 600, 1094, 116, "NyCorm", "#ffe3ac", 1059, "center", 600, 4);
      text(wish.short.toUpperCase(), 600, 1170, 31, "Rubik", brass, 920, "center", 400, 8);
      star(600, 1221, 14, brass);
      line(164, 1221, 558, 1221, "#d3a86ba0", 2);
      line(642, 1221, 1036, 1221, "#d3a86ba0", 2);
      patch(600, 1285, 69);
      text(name, 600, 1370, 57, "NyCorm", white, 995, "center", 650, 1);
      text(detail, 600, 1416, 25, "Rubik", brass, 940, "center", 400, 1);
    }
  }

  function closePostcard(restoreFocus) {
    if (onDocKeyForPostcard) {
      d.removeEventListener("keydown", onDocKeyForPostcard, true);
      onDocKeyForPostcard = null;
    }
    if (!pcOverlay) return;
    var prevFocus = pcOverlay.prevFocus;
    pcOverlay.classList.remove("open");
    var elToRemove = pcOverlay;
    pcOverlay = null;
    if (salvoDue) later(fireSalvo, 250);
    elToRemove.inert = true;
    later(function () {
      if (elToRemove.parentNode) elToRemove.remove();
    }, 220);
    if (restoreFocus && prevFocus && typeof prevFocus.focus === "function" && prevFocus.isConnected) {
      try {
        prevFocus.focus();
      } catch (e) {}
    }
  }

  function openPostcard(rawInfo) {
    if (!root.classList.contains("ny")) return;
    if (!running) start();
    var returnFocus = greetOverlay ? greetOverlay.prevFocus : d.activeElement;
    if (!returnFocus || returnFocus === d.body) returnFocus = chimesBar || d.getElementById("nyToggle");
    if (greetOverlay) closeGreeting(false);
    if (pcOverlay) closePostcard(false);

    var data = CORE.sanitizePostcardData
      ? CORE.sanitizePostcardData(rawInfo)
      : {
          nick: String((rawInfo && (rawInfo.nick || rawInfo.n)) || "Сталкер"),
          faction: String((rawInfo && (rawInfo.faction || rawInfo.g)) || ""),
          level: Math.max(1, Math.round(Number((rawInfo && (rawInfo.level || rawInfo.l)) || 1) || 1)),
          color: (rawInfo && rawInfo.color) || "#5f8ac9"
        };

    var guest = !(rawInfo && (rawInfo.level || rawInfo.l));
    if (guest) data.level = null;
    var overlay = el("div", "ny-pc-overlay");
    var dialog = el("div", "ny-pc-dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "nyPcTitle");
    dialog.innerHTML =
      '<div class="ny-pc-head">' +
      '<h2 id="nyPcTitle"></h2>' +
      '<button type="button" class="ny-pc-close" aria-label="Закрыть открытку">&times;</button>' +
      "</div>" +
      '<div class="ny-pc-body"><div class="ny-pc-canvas-wrap">' +
      '<canvas class="ny-pc-canvas" role="img" aria-label="Персональная новогодняя открытка сталкера"></canvas>' +
      "</div>" +
      '<div class="ny-pc-tools"><div class="ny-pc-choices" role="group" aria-label="Сюжет открытки"></div>' +
      '<div class="ny-pc-label" aria-live="polite"><strong></strong><span></span></div>' +
      (guest
        ? '<input class="ny-pc-nick" maxlength="28" autocomplete="off" placeholder="Твой позывной" aria-label="Твой позывной">'
        : "") +
      '<div class="ny-pc-actions">' +
      '<button type="button" class="mp-btn ghost" data-pc-share hidden>Поделиться</button>' +
      '<button type="button" class="mp-btn ghost" data-pc-copy>Копировать</button>' +
      '<button type="button" class="mp-btn" data-pc-dl>Скачать PNG</button>' +
      '</div><div class="ny-pc-status" role="status"></div></div></div>';

    overlay.prevFocus = returnFocus;
    overlay.appendChild(dialog);
    d.body.appendChild(overlay);
    pcOverlay = overlay;

    var canvas = dialog.querySelector(".ny-pc-canvas");
    var statusEl = dialog.querySelector(".ny-pc-status");
    var closeBtn = dialog.querySelector(".ny-pc-close");
    var dlBtn = dialog.querySelector("[data-pc-dl]");
    var copyBtn = dialog.querySelector("[data-pc-copy]");

    var shareBtn = dialog.querySelector("[data-pc-share]");
    var choices = dialog.querySelector(".ny-pc-choices");
    var label = dialog.querySelector(".ny-pc-label");
    var emblem = data.faction ? loadPostcardEmblem(data.faction, data.color) : Promise.resolve(null);
    var selected = -1,
      revision = 0,
      png = null,
      filename = "",
      saved = "";
    var wish = CORE.getPostcardWish(new Date());
    dialog.querySelector("#nyPcTitle").textContent = wish.heading;
    var nickInput = dialog.querySelector(".ny-pc-nick"),
      editTimer;
    if (nickInput) {
      nickInput.value = (rawInfo && rawInfo.nick) || "";
      nickInput.addEventListener("input", function () {
        clearTimeout(editTimer);
        data.nick = nickInput.value.trim() || "Сталкер";
        revision++;
        png = null;
        dlBtn.disabled = copyBtn.disabled = shareBtn.disabled = true;
        editTimer = setTimeout(function () {
          if (pcOverlay === overlay) choose(selected);
        }, 220);
      });
    }
    try {
      saved = localStorage.getItem(cardKey);
    } catch (e) {}
    var canCopy = !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);
    copyBtn.hidden = !canCopy;
    function active(token) {
      return pcOverlay === overlay && revision === token;
    }
    function choose(index) {
      clearTimeout(editTimer);
      if (index === selected && png) return;
      var slug =
        data.nick
          .replace(/[^\p{L}\p{N}_-]+/gu, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 60) || "stalker";

      selected = index;
      var token = ++revision,
        card = cards[index];
      png = null;
      canvas.style.visibility = "hidden";
      dlBtn.disabled = copyBtn.disabled = shareBtn.disabled = true;
      label.querySelector("strong").textContent = card.title;
      label.querySelector("span").textContent = card.w + " × " + card.h;
      Array.from(choices.children).forEach(function (btn, i) {
        btn.setAttribute("aria-pressed", String(i === index));
      });
      statusEl.textContent = "Готовим открытку…";
      var fonts = d.fonts
        ? card.fonts.map(function (font) {
            return d.fonts.load("500 32px " + font, "Зона 01 " + data.nick).catch(function () {
              return [];
            });
          })
        : [];
      /* Поздний ответ предыдущего выбора не может перезаписать ни холст, ни файл. */
      Promise.all([loadImgPromise(img("card-" + card.id)), emblem, Promise.all(fonts)])
        .then(function (result) {
          if (!active(token)) return;
          if (!result[0]) throw new Error("Artwork");
          drawPostcardCanvas(canvas, data, index, result[0], result[1], wish);
          canvas.style.visibility = "visible";
          canvas.toBlob(function (blob) {
            if (!active(token)) return;
            if (!blob) {
              statusEl.textContent = "Не удалось создать PNG. Выберите сюжет ещё раз.";
              return;
            }
            png = blob;
            filename = "ny-" + wish.year + "-" + card.id + "-" + slug + ".png";
            try {
              localStorage.setItem(cardKey, card.id);
            } catch (e) {}
            dlBtn.disabled = copyBtn.disabled = shareBtn.disabled = false;
            var canShare = false;
            try {
              canShare = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file()] }));
            } catch (e) {}
            shareBtn.hidden = !canShare;
            statusEl.textContent = "";
          }, "image/png");
        })
        .catch(function () {
          if (active(token)) statusEl.textContent = "Не удалось загрузить открытку. Нажмите на миниатюру ещё раз.";
        });
    }
    function file() {
      return new File([png], filename, { type: "image/png" });
    }
    cards.forEach(function (card, index) {
      var button = el("button", "ny-pc-choice"),
        thumb = el("img"),
        num = el("span");
      button.type = "button";
      button.title = card.title;
      button.setAttribute("aria-label", card.title);
      thumb.src = img("card-" + card.id + "-sm");
      thumb.alt = "";
      num.textContent = "0" + (index + 1);
      button.appendChild(thumb);
      button.appendChild(num);
      choices.appendChild(button);
      button.addEventListener("click", function () {
        choose(index);
      });
      button.addEventListener("keydown", function (e) {
        var step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        e.stopPropagation();
        var next = (index + step + cards.length) % cards.length;
        choices.children[next].focus();
        choose(next);
      });
    });
    choose(
      Math.max(
        0,
        cards.findIndex(function (card) {
          return card.id === saved;
        })
      )
    );
    dlBtn.addEventListener("click", function () {
      if (!png) return;
      try {
        var url = URL.createObjectURL(png),
          a = d.createElement("a");
        a.href = url;
        a.download = filename;
        d.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 60000);
        statusEl.textContent = "Скачивание началось";
      } catch (e) {
        statusEl.textContent = "Не удалось сохранить PNG";
      }
    });
    shareBtn.addEventListener("click", async function () {
      if (!png) return;
      var token = revision;
      try {
        await navigator.share({ files: [file()] });
      } catch (e) {
        if (active(token) && e.name !== "AbortError") statusEl.textContent = "Скачайте PNG и отправьте его вручную.";
      }
    });
    copyBtn.addEventListener("click", async function () {
      if (!png) return;
      var token = revision;
      try {
        await navigator.clipboard.write([new window.ClipboardItem({ "image/png": png })]);
        if (active(token)) statusEl.textContent = "Скопировано в буфер обмена";
      } catch (e) {
        if (active(token)) statusEl.textContent = "Нет доступа к буферу. Скачайте PNG.";
      }
    });

    closeBtn.addEventListener("click", function () {
      closePostcard(true);
    });
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closePostcard(true);
    });
    onDocKeyForPostcard = function (ev) {
      if (ev.key === "Escape" || ev.key === "Tab" || ev.target === nickInput) ev.stopImmediatePropagation();
      cycleFocus(ev, pcOverlay);
      if (ev.key === "Escape" && pcOverlay) {
        ev.preventDefault();
        closePostcard(true);
      }
    };
    d.addEventListener("keydown", onDocKeyForPostcard, true);

    requestAnimationFrame(function () {
      if (pcOverlay !== overlay) return;
      pcOverlay.classList.add("open");
      try {
        closeBtn.focus({ preventScroll: true });
      } catch (e) {}
    });
  }

  /* запуск / остановка */
  var scrollTimer = 0;
  var lastLayoutSig = "";
  /* На длинных страницах обход всех кнопок и ссылок слишком дорог для каждого кадра. */
  function onScroll() {
    if (scrollTimer) return;
    scrollTimer = setTimeout(
      function () {
        scrollTimer = 0;
        relayout();
      },
      narrow.matches ? 220 : 100
    );
  }
  function relayout() {
    if (relayoutRaf) return;
    relayoutRaf = requestAnimationFrame(function () {
      relayoutRaf = 0;
      if (garland) garland.fitGarland();
      refreshObstacles();
      placeFrost();
      placeEgg();
      lastLayoutSig = d.documentElement.scrollHeight + "x" + window.innerWidth;
    });
  }
  /* Пока страница дорисовывает свои блоки, её высота меняется. Иней сдвигаем в том же кадре, полный пересчёт - следом. */
  function onBodyResize() {
    frostCaps.forEach(function (cap, host) {
      seatFrost(cap, host.getBoundingClientRect());
    });
    relayout();
  }
  /* Декор ставится до скриптов страницы. Всё, что зависит от их разметки, - после них, сразу по готовой странице. */
  function whenPageReady(fn) {
    var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (d.readyState === "complete" || (nav && nav.domContentLoadedEventStart > 0)) fn();
    else
      d.addEventListener(
        "DOMContentLoaded",
        function () {
          if (running) fn();
        },
        { once: true }
      );
  }
  function start() {
    if (running || root.classList.contains("intro")) return;
    running = true;
    root.classList.add("ny");

    bgLayer = el("div", "ny-layer");
    bgLayer.setAttribute("aria-hidden", "true");
    var snow = el("div", "ny-snow");
    buildSnow(snow);
    bgLayer.appendChild(snow);
    bgLayer.appendChild(el("div", "ny-warm"));
    d.body.appendChild(bgLayer);

    garland = connectGarland();
    updateGarlandLabels();

    fxLayer = el("div", "ny-fx-layer");
    d.body.appendChild(fxLayer);

    refreshObstacles();
    placeFrost();
    startModalWatcher();
    spawnSidorovich();
    spawnCharacters();
    syncDay();
    whenPageReady(function () {
      newsButton(true);
      refreshObstacles();
      placeFrost();
      spawnEgg();
    });
    later(maybeShowGreeting, 420);

    window.addEventListener("resize", relayout);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (window.ResizeObserver) {
      ro = new ResizeObserver(onBodyResize);
      ro.observe(d.body);
      if (garland) ro.observe(garland.parentNode);
    }
    if (d.readyState === "complete") markWarm();
    else window.addEventListener("load", markWarm, { once: true });
    later(relayout, 800);
    later(relayout, 2400);
    (function watch() {
      if (!d.hidden) {
        var moved = false;
        if (eggSpot && egg && egg.classList.contains("free") && !eggFits(eggSpot, true)) {
          eggSpot = null;
          moved = true;
        }
        var sig = d.documentElement.scrollHeight + "x" + window.innerWidth;
        if (moved || sig !== lastLayoutSig) relayout();
      }
      later(watch, narrow.matches ? 4800 : 2000);
    })();
  }
  function stop() {
    if (!running) return;
    running = false;
    newsButton(false);
    timers.splice(0).forEach(clearTimeout);
    storyDay = "";
    clearTimeout(chimesTimer);
    if (egg) clearTimeout(egg.booTimer);
    d.querySelectorAll(".ny-greet-overlay, .ny-pc-overlay").forEach(function (overlay) {
      overlay.remove();
    });
    chimesTimer = 0;
    clearTimeout(garlandToastTimer);
    garlandToastTimer = 0;
    stopFireworks();
    if (modalObserver) modalObserver.disconnect();
    modalObserver = null;
    if (modalRaf) cancelAnimationFrame(modalRaf);
    modalRaf = 0;
    if (sidor && sidor.greetTimer) clearTimeout(sidor.greetTimer);
    if (target && target.tagTimer) clearTimeout(target.tagTimer);
    if (target && target.respawnTimer) clearTimeout(target.respawnTimer);
    if (onDocClickForSidor) d.removeEventListener("click", onDocClickForSidor);
    if (onDocKeyForSidor) d.removeEventListener("keydown", onDocKeyForSidor);
    if (onDocKeyForGreet) d.removeEventListener("keydown", onDocKeyForGreet);
    if (onDocKeyForPostcard) d.removeEventListener("keydown", onDocKeyForPostcard, true);
    if (onCalcUpdate) window.removeEventListener("hotz-calc-update", onCalcUpdate);
    if (onCardPick) d.removeEventListener("click", onCardPick);
    onDocClickForSidor = onDocKeyForSidor = onDocKeyForGreet = onDocKeyForPostcard = onCalcUpdate = onCardPick = null;
    pickedWeaponKey = null;
    root.removeAttribute("data-ny-garland");
    d.querySelectorAll(".damage-card.ny-picked").forEach(function (n) {
      n.classList.remove("ny-picked");
    });
    d.querySelectorAll(".ny-modal-frost-pin, .ny-modal-frost").forEach(function (n) {
      n.remove();
    });
    var nfTxt = d.querySelector(".nf-page .nf-text[data-orig-text]");
    if (nfTxt) {
      nfTxt.textContent = nfTxt.dataset.origText;
      delete nfTxt.dataset.origText;
    }
    if (garland) {
      const button = garland.querySelector(".ny-lights");
      button.removeEventListener("click", onGarlandClick);
      button.disabled = true;
    }
    [bgLayer, fxLayer, garlandToast, sidor, walker, target, greetOverlay, pcOverlay, egg, chimesBar].forEach(
      function (n) {
        if (n) n.remove();
      }
    );
    d.querySelectorAll(".ny-egg-slot").forEach(function (n) {
      n.remove();
    });
    frostCaps.clear();
    bgLayer =
      fxLayer =
      garland =
      garlandToast =
      sidor =
      walker =
      target =
      greetOverlay =
      pcOverlay =
      egg =
      eggSpot =
      chimesBar =
        null;
    window.removeEventListener("resize", relayout);
    window.removeEventListener("scroll", onScroll);
    clearTimeout(scrollTimer);
    scrollTimer = 0;
    if (relayoutRaf) cancelAnimationFrame(relayoutRaf);
    relayoutRaf = 0;
    if (ro) ro.disconnect();
    ro = null;
  }
  /* Поворот и системное уменьшение движения не должны закрывать открытые окна. */
  function refreshEffects() {
    if (!running) return;
    var snow = bgLayer.querySelector(".ny-snow");
    snow.replaceChildren();
    buildSnow(snow);
    if (garland) garland.fitGarland();
    if (rm.matches) stopFireworks();
    else if (isHome() && CORE.hasFireworks(new Date())) startFireworks(false);
    if (!walker && /^\/(top100|compare)/.test(location.pathname)) spawnCharacters();
    relayout();
  }
  [narrow, rm].forEach(function (media) {
    if (media.addEventListener) media.addEventListener("change", refreshEffects);
    else media.addListener(refreshEffects);
  });

  window.HOTZ_NY = { start: start, stop: stop, openPostcard: openPostcard, syncDay: syncDay };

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
