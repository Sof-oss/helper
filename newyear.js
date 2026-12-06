/* «Новый год в бункере» - снег, гирлянда с сосульками, иней на блоках и окнах, ёлка в поздравлении, Сидорович, снеговик по реальному билду, сталкер-Дед, сюжет сезона и тайники. */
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
  var frostCaps = [];
  var ro,
    relayoutRaf = 0;
  var GREET_KEY = CORE.GREET_KEY || "hotzNyGreeted";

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

  /* 1. Снег в три плана, тёплый отсвет бункера и салют (1-7 и 13-14 января) */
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

  function startFireworks(immediateSalvo) {
    if (!bgLayer || fwCanvas || rm.matches) return;
    fwCanvas = el("canvas", "ny-fireworks");
    fwCanvas.setAttribute("aria-hidden", "true");
    bgLayer.appendChild(fwCanvas);
    var ctx = fwCanvas.getContext("2d");
    if (!ctx) return;

    var w = 0,
      h = 0,
      dpr = Math.min(2, window.devicePixelRatio || 1);
    function resizeFw() {
      if (!fwCanvas) return;
      w = window.innerWidth;
      h = window.innerHeight;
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
    fwNextBurst = performance.now() + 900;

    function tick(now) {
      if (!running || !fwCanvas) return;
      fwRaf = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (fwCanvas.width !== Math.max(1, Math.round(window.innerWidth * dpr))) resizeFw();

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
    garlandToastTimer = later(function () {
      if (garlandToast) garlandToast.classList.remove("open");
    }, 1850);
  }

  function updateGarlandLabels() {
    if (!garland) return;
    var label = GARLAND_LABELS[garlandMode] || garlandMode;
    garland.querySelectorAll(".ny-bulb").forEach(function (b) {
      b.setAttribute("aria-label", "Гирлянда (" + label + ") - нажмите, чтобы сменить режим");
      b.title = "Гирлянда: " + label + " (нажмите, чтобы сменить режим)";
    });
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

  function makeBulbSvg(NS, idx) {
    var svg = d.createElementNS(NS, "svg");
    svg.setAttribute("class", "ny-bulb-svg");
    svg.setAttribute("viewBox", "0 0 24 34");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML =
      '<path d="M9.5 1.5h5v3.2h-5z" fill="#2c2419" stroke="#0d0a07" stroke-width="0.9"/>' +
      '<rect x="7.8" y="4.2" width="8.4" height="5.2" rx="1.6" fill="#6f5a3c" stroke="#18120c" stroke-width="0.9"/>' +
      '<path d="M8.4 6h7.2M8.4 7.8h7.2" stroke="#b89864" stroke-width="0.7" opacity="0.78"/>' +
      '<path class="ny-bg-glass" d="M12 9.2c4.4 0 7.2 3.8 7.2 8.7 0 5.6-3.6 12.1-7.2 13.8C8.4 30 4.8 23.5 4.8 17.9c0-4.9 2.8-8.7 7.2-8.7z"/>' +
      '<ellipse class="ny-bg-core" cx="12" cy="18.6" rx="3.4" ry="5.5" opacity="0.72"/>' +
      '<path class="ny-bg-fil" d="M10.4 12.6v5.2l1.6-2.4 1.6 2.4v-5.2" fill="none" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M8.5 13.2c-1.1 1.6-1.4 4.2-.8 6.8" fill="none" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.58"/>' +
      '<circle cx="' +
      (idx % 2 === 0 ? "14.6" : "9.4") +
      '" cy="24.2" r="0.9" fill="#ffffff" opacity="0.45"/>';
    return svg;
  }

  function buildGarland() {
    var head = d.querySelector(".site-header");
    if (!head) return null;
    garlandMode = readGarlandMode();
    root.setAttribute("data-ny-garland", garlandMode);

    var g = el("div", "ny-garland");
    var icicles = el("div", "ny-icicles");
    icicles.setAttribute("aria-hidden", "true");
    g.appendChild(icicles);

    var NS = "http://www.w3.org/2000/svg";
    var sag = 12;
    var arcs = Math.max(3, Math.round(head.clientWidth / 240));
    var svg = d.createElementNS(NS, "svg");
    svg.setAttribute("class", "ny-wire");
    svg.setAttribute("viewBox", "0 0 1000 28");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    var dpath = "M0 3";
    for (var a = 0; a < arcs; a++) {
      var step = 1000 / arcs;
      dpath += " Q " + (a * step + step / 2) + " " + (3 + sag * 2) + " " + (a + 1) * step + " 3";
    }
    ["ny-wire-shadow", "ny-wire-cord", "ny-wire-weave"].forEach(function (cls) {
      var p = d.createElementNS(NS, "path");
      p.setAttribute("class", cls);
      p.setAttribute("d", dpath);
      svg.appendChild(p);
    });
    g.appendChild(svg);

    var kinds = ["b0", "b1", "b2", "b3", "b4", "b0", "b1", "b3", "b2", "b4"];
    var n = Math.max(8, Math.round(head.clientWidth / 62));
    var share = 1 / arcs;
    for (var i = 0; i < n; i++) {
      var f = (i + 0.5) / n;
      var t = (f % share) / share;
      var b = el("button", "ny-bulb " + kinds[i % kinds.length]);
      b.type = "button";
      b.style.left = (f * 100).toFixed(2) + "%";
      b.style.top = (3 + 4 * sag * t * (1 - t)).toFixed(1) + "px";
      b.style.setProperty("--s", (0.9 + ((i * 37) % 10) / 50).toFixed(2));
      if (!rm.matches) b.style.animationDelay = (i * 0.22).toFixed(2) + "s";
      var halo = el("span", "ny-bulb-halo");
      halo.setAttribute("aria-hidden", "true");
      b.appendChild(halo);
      b.appendChild(makeBulbSvg(NS, i));
      g.appendChild(b);
    }
    g.addEventListener("click", function (ev) {
      var bulb = ev.target && ev.target.closest ? ev.target.closest(".ny-bulb") : null;
      if (!bulb) return;
      ev.stopPropagation();
      cycleGarlandMode();
    });
    head.appendChild(g);
    updateGarlandLabels();
    return g;
  }

  /* 3. Натуральный кристаллический иней на верхних кромках блоков и модальных окон */
  function placeFrost() {
    if (!fxLayer) return;
    frostCaps.forEach(function (n) {
      n.remove();
    });
    frostCaps = [];
    var cornerSrc = img("frost-corner");
    var edgeSrc = img("frost-edge");
    var ps = perches().filter(function (p) {
      return !p.classList.contains("site-header");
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
      var mid = r.width >= 480 ? '<img class="ny-frost-m" alt="" src="' + edgeSrc + '">' : "";
      var cap = el(
        "div",
        "ny-frost-cap",
        '<img class="ny-frost-l" alt="" src="' +
          cornerSrc +
          '">' +
          mid +
          '<img class="ny-frost-r" alt="" src="' +
          cornerSrc +
          '">'
      );
      cap.style.left = Math.round(r.left + window.scrollX) + "px";
      cap.style.top = Math.round(r.top + window.scrollY) + "px";
      cap.style.width = Math.round(r.width) + "px";
      cap.style.setProperty("--frost-w", cornerW + "px");
      fxLayer.appendChild(cap);
      frostCaps.push(cap);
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

  function decorateBosses() {
    if (!running) return;
    var wrap = d.getElementById("bossesRoot");
    if (!wrap) return;
    var hatSrc = img("santa-hat");
    wrap.querySelectorAll("[data-boss]").forEach(function (card) {
      var host = card.querySelector(".boss-art, .boss-event-sum-art-btn");
      if (!host || host.querySelector(".ny-boss-hat")) return;
      var hat = el("img", "ny-boss-hat");
      hat.alt = "";
      hat.src = hatSrc;
      hat.setAttribute("aria-hidden", "true");
      host.appendChild(hat);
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
      decorateBosses();
    });
  }

  function startModalWatcher() {
    decorateModals();
    decorateBosses();
    decorate404();
    if (!window.MutationObserver || modalObserver) return;
    modalObserver = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var mut = list[i];
        var t = mut.target;
        if (
          t &&
          t.closest &&
          t.closest(".ny-layer, .ny-fx-layer, .ny-modal-frost, .ny-modal-frost-pin, .ny-greet-overlay, .ny-pc-overlay")
        )
          continue;
        if (mut.type === "childList") {
          var onlyNy = true;
          [].forEach.call(mut.addedNodes, function (n) {
            if (
              !n.classList ||
              (!n.classList.contains("ny-modal-frost") &&
                !n.classList.contains("ny-modal-frost-pin") &&
                !n.classList.contains("ny-boss-hat"))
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
    "Короче, бродяга, я тебя с Новым годом поздравляю и в благородство играть не буду: заглянешь после курантов - подгоню тушёночки!",
    "В честь праздника консервы сегодня почти без наценки… С Новым годом, меченый!",
    "Пусть аномалии не цепляют, болты не кончаются, а ПДА ловит только добрые вести. С праздником!",
    "В бункере порядок: мандарины свежие, гирлянда не коротит - гуляем, сталкер! С Новым годом!",
    "Запомни: кто в Новый год к Сидоровичу заглянул - тому весь год в вылазках везёт!",
    "С Новым годом, боец! Пусть в следующем году в схроне всегда лежит лишний артефакт!"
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
    sidor = el(
      "button",
      "ny-sidor",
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
          '<span class="ny-target-body"><img alt="" src="' +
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
    walker.classList.remove("walk");
    void walker.offsetWidth;
    walker.classList.add("walk");
    later(walkDed, rnd(12000, 19000));
  }

  /* 6. Сюжет сезона: счётчик до курантов 31 декабря, салют, 2-е поздравление, Рождество, Старый НГ */
  var onDocKeyForGreet = null;

  function syncChimesHud() {
    var now = new Date();
    var phase = CORE.getSeasonPhase ? CORE.getSeasonPhase(now) : "pre-ny";

    if (phase === "eve") {
      var cd = CORE.getCountdownToMidnight ? CORE.getCountdownToMidnight(now) : { text: "До курантов: 00:00:00" };
      if (!chimesBar && isHome()) {
        var hero = d.querySelector(".home-hero");
        var leadP = hero && hero.querySelector("p");
        if (hero) {
          chimesBar = el("div", "ny-chimes-bar", '<i aria-hidden="true"></i><span class="ny-chimes-val"></span>');
          chimesBar.setAttribute("role", "status");
          chimesBar.setAttribute("aria-live", "off");
          if (leadP && leadP.nextSibling) hero.insertBefore(chimesBar, leadP.nextSibling);
          else hero.appendChild(chimesBar);
        }
      }
      if (chimesBar) {
        var val = chimesBar.querySelector(".ny-chimes-val");
        if (val) val.textContent = "31 декабря · " + cd.text;
      }
      if (greetOverlay && greetOverlay.dataset.phase === "eve") {
        var gCount = greetOverlay.querySelector(".ny-greet-count");
        if (gCount) gCount.textContent = cd.text;
      }
      return;
    }

    if (chimesBar) {
      chimesBar.remove();
      chimesBar = null;
    }
    if (CORE.hasFireworks && CORE.hasFireworks(now)) {
      if (!fwCanvas) startFireworks(true);
      if (!greetOverlay) maybeShowGreeting();
    }
  }

  function startStoryTimeline() {
    var now = new Date();
    var phase = CORE.getSeasonPhase ? CORE.getSeasonPhase(now) : "pre-ny";
    if (CORE.hasFireworks && CORE.hasFireworks(now)) {
      startFireworks(false);
    }
    if (phase === "eve") {
      syncChimesHud();
      if (!chimesTimer) {
        chimesTimer = setInterval(function () {
          if (running) syncChimesHud();
        }, 1000);
      }
    }
  }

  function markGreeted(now) {
    try {
      var tok = CORE.greetingToken ? CORE.greetingToken(now) : "";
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
    var closedPhase = elToRemove.dataset.phase;
    later(function () {
      if (elToRemove.parentNode) elToRemove.remove();
      if (running && closedPhase === "eve" && CORE.getSeasonPhase && CORE.getSeasonPhase(new Date()) !== "eve") {
        maybeShowGreeting();
      }
    }, 220);
    if (restoreFocus && prevFocus && typeof prevFocus.focus === "function" && prevFocus.isConnected) {
      try {
        prevFocus.focus();
      } catch (e) {}
    }
  }

  function maybeShowGreeting() {
    if (!running || greetOverlay) return;
    if (root.classList.contains("tour-on") || d.querySelector("dialog[open], .modal.open")) {
      later(maybeShowGreeting, 1800);
      return;
    }
    var now = new Date();
    var stored = "";
    try {
      stored = localStorage.getItem(GREET_KEY) || "";
    } catch (e) {}
    var prefMode = "on";
    try {
      prefMode = localStorage.getItem(CORE.KEY || "hotzNewYear") || "on";
    } catch (e) {}
    var allowed = CORE.shouldShowGreeting
      ? CORE.shouldShowGreeting(stored, prefMode, now)
      : prefMode !== "off" && !stored;
    if (!allowed) return;

    markGreeted(now);

    var copy = CORE.getGreetingContent
      ? CORE.getGreetingContent(now)
      : {
          phase: "pre-ny",
          badge: "ПДА // С НАСТУПАЮЩИМ",
          countdown: "Скоро Новый год",
          title: "С наступающим Новым годом, сталкер!",
          text: "Пока над Кордоном кружит снег, загляни на огонёк в бункер: пусть в новом году аномалии обходят стороной, а каждый рейд приносит достойный хабар.",
          cta: "С наступающим!"
        };

    var overlay = el("div", "ny-greet-overlay");
    overlay.dataset.phase = copy.phase || "pre-ny";
    var cardCls = "ny-greet-card";
    if (copy.christmas) cardCls += " is-christmas";
    else if (copy.oldNewYear) cardCls += " is-oldny";
    else if (copy.fireworks) cardCls += " is-fireworks";
    else if (copy.liveCountdown) cardCls += " is-eve";

    var card = el("div", cardCls);
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "nyGreetTitle");

    var frostCorner = img("frost-corner");
    card.innerHTML =
      '<div class="ny-greet-frost" aria-hidden="true">' +
      '<img class="ny-greet-fl" alt="" src="' +
      frostCorner +
      '">' +
      '<img class="ny-greet-fr" alt="" src="' +
      frostCorner +
      '">' +
      "</div>" +
      '<button type="button" class="ny-greet-close" aria-label="Закрыть поздравление">&times;</button>' +
      '<div class="ny-greet-stage" aria-hidden="true">' +
      '<span class="ny-greet-aura"></span>' +
      '<img class="ny-greet-tree" alt="" src="' +
      img("zone-tree") +
      '">' +
      '<span class="ny-greet-snow" aria-hidden="true"></span>' +
      "</div>" +
      '<div class="ny-greet-body">' +
      '<div class="ny-greet-meta">' +
      '<span class="ny-greet-badge"></span>' +
      '<span class="ny-greet-count"></span>' +
      "</div>" +
      '<h2 id="nyGreetTitle" class="ny-greet-title"></h2>' +
      '<p class="ny-greet-text"></p>' +
      '<div class="ny-greet-actions">' +
      '<button type="button" class="ny-greet-btn"></button>' +
      "</div>" +
      "</div>";

    card.querySelector(".ny-greet-badge").textContent = copy.badge;
    card.querySelector(".ny-greet-count").textContent = copy.countdown;
    card.querySelector(".ny-greet-title").textContent = copy.title;
    card.querySelector(".ny-greet-text").textContent = copy.text;
    var okBtn = card.querySelector(".ny-greet-btn");
    okBtn.textContent = copy.cta;
    var xBtn = card.querySelector(".ny-greet-close");

    overlay.prevFocus = d.activeElement;
    overlay.appendChild(card);
    d.body.appendChild(overlay);
    greetOverlay = overlay;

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
      if (ev.key === "Escape" && greetOverlay) {
        ev.preventDefault();
        closeGreeting(true);
      }
    };
    d.addEventListener("keydown", onDocKeyForGreet);

    requestAnimationFrame(function () {
      if (!greetOverlay) return;
      greetOverlay.classList.add("open");
      try {
        okBtn.focus({ preventScroll: true });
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

  /* 8. Новогодняя открытка ПДА: ТОЛЬКО шеврон группировки, никнейм, уровень и ёлка Зоны (без статистики) */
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

  function buildPostcardEmblemDataUrl(faction, color) {
    var rawSvg = window.__factionPatch ? window.__factionPatch(faction, color) : "";
    if (!rawSvg) {
      rawSvg =
        '<svg viewBox="0 0 64 72"><path d="M7 3h50a3 3 0 0 1 3 3v34c0 14-12 24-28 30C16 64 4 54 4 40V6a3 3 0 0 1 3-3z" fill="#0b0f14" stroke="#6f8496" stroke-width="3.5" stroke-linejoin="round"/></svg>';
    }
    if (rawSvg.indexOf("xmlns=") < 0) {
      rawSvg = rawSvg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(rawSvg);
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPostcardCanvas(canvas, data, treeImg, embImg) {
    var W = canvas.width;
    var H = canvas.height;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var accent = data.color || "#5f8ac9";
    var now = new Date();
    var copy = CORE.getGreetingContent ? CORE.getGreetingContent(now) : { title: "С Новым годом, сталкер!" };
    var headline = /Рождеств/i.test(copy.title)
      ? "С РОЖДЕСТВОМ!"
      : /Старым/i.test(copy.title)
        ? "СО СТАРЫМ НОВЫМ ГОДОМ!"
        : copy.upcoming
          ? "С НАСТУПАЮЩИМ " + (copy.targetYear || now.getFullYear()) + "!"
          : "С НОВЫМ " + (copy.targetYear || now.getFullYear()) + " ГОДОМ!";

    ctx.clearRect(0, 0, W, H);

    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#07101c");
    bg.addColorStop(0.55, "#0b1a2b");
    bg.addColorStop(1, "#050b13");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    var treeGlow = ctx.createRadialGradient(W * 0.78, H * 0.56, 20, W * 0.78, H * 0.56, 260);
    treeGlow.addColorStop(0, "rgba(255, 198, 108, 0.28)");
    treeGlow.addColorStop(0.5, "rgba(105, 200, 255, 0.14)");
    treeGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = treeGlow;
    ctx.fillRect(0, 0, W, H);

    var embGlow = ctx.createRadialGradient(130, 210, 12, 130, 210, 220);
    embGlow.addColorStop(0, "rgba(120, 205, 255, 0.16)");
    embGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = embGlow;
    ctx.fillRect(0, 0, W, H);

    /* зимний горизонт и снежинки */
    ctx.fillStyle = "rgba(180, 228, 255, 0.08)";
    ctx.beginPath();
    ctx.moveTo(0, H - 72);
    ctx.quadraticCurveTo(W * 0.3, H - 98, W * 0.62, H - 70);
    ctx.quadraticCurveTo(W * 0.85, H - 52, W, H - 78);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    for (var s = 0; s < 78; s++) {
      var sx = ((s * 137 + 41) % (W - 24)) + 12;
      var sy = ((s * 97 + 29) % (H - 24)) + 12;
      var sr = 1 + (s % 4) * 0.7;
      ctx.fillStyle = s % 5 === 0 ? "rgba(255, 224, 150, 0.55)" : "rgba(220, 244, 255, " + (0.2 + (s % 4) * 0.12) + ")";
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    /* внутренняя рамка ПДА с инеем */
    drawRoundRect(ctx, 18, 18, W - 36, H - 36, 14);
    ctx.strokeStyle = "rgba(135, 214, 255, 0.42)";
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRoundRect(ctx, 26, 26, W - 52, H - 52, 10);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    /* верхняя шапка */
    ctx.fillStyle = "#87cdf7";
    ctx.font = '700 14px "ZoneMono", ui-monospace, monospace';
    ctx.textBaseline = "middle";
    ctx.fillText("ПДА-7 // НОВОГОДНЯЯ ОТКРЫТКА", 48, 54);

    /* заголовок праздника */
    ctx.fillStyle = "#ffe09c";
    ctx.font = '700 32px "Oswald", "Rubik", sans-serif';
    ctx.fillText(headline, 48, 102);

    ctx.strokeStyle = "rgba(255, 206, 118, 0.38)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(48, 128);
    ctx.lineTo(540, 128);
    ctx.stroke();

    /* блок профиля: только шеврон группировки, никнейм и уровень */
    drawRoundRect(ctx, 48, 156, 496, 178, 12);
    ctx.fillStyle = "rgba(8, 16, 28, 0.78)";
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (embImg) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
      ctx.shadowBlur = 14;
      ctx.drawImage(embImg, 74, 184, 104, 117);
      ctx.restore();
    }

    var textX = 204;
    var maxTextW = 318;
    var nick = data.nick;
    var nickSize = 36;
    ctx.font = "700 " + nickSize + 'px "Oswald", "Rubik", sans-serif';
    while (nickSize > 20 && ctx.measureText(nick).width > maxTextW) {
      nickSize -= 2;
      ctx.font = "700 " + nickSize + 'px "Oswald", "Rubik", sans-serif';
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillText(nick, textX, 208, maxTextW);

    var factionText = data.faction || "Вольный сталкер";
    ctx.fillStyle = accent;
    ctx.font = '600 18px "Rubik", sans-serif';
    ctx.fillText(factionText, textX, 248, maxTextW);

    /* плашка уровня */
    var lvlLabel = "УРОВЕНЬ " + data.level;
    ctx.font = '700 16px "ZoneMono", ui-monospace, monospace';
    var badgeW = Math.min(maxTextW, ctx.measureText(lvlLabel).width + 28);
    drawRoundRect(ctx, textX, 274, badgeW, 34, 6);
    ctx.fillStyle = "rgba(128, 214, 255, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(128, 214, 255, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#dcf4ff";
    ctx.fillText(lvlLabel, textX + 14, 291);

    /* пожелание снизу слева */
    ctx.fillStyle = "#c4daea";
    ctx.font = '500 16px "Rubik", sans-serif';
    ctx.fillText("Пусть хабар радует, аномалии обходят стороной,", 48, 378);
    ctx.fillText("а в бункере всегда ждёт тёплый огонёк!", 48, 404);

    ctx.fillStyle = "rgba(155, 202, 232, 0.72)";
    ctx.font = '600 12px "ZoneMono", ui-monospace, monospace';
    ctx.fillText("СЕРДЦЕ ЗОНЫ · HEART-OF-THE-ZONE.RU", 48, 440);

    /* ёлка Зоны справа */
    if (treeImg) {
      var aspect = treeImg.naturalWidth && treeImg.naturalHeight ? treeImg.naturalWidth / treeImg.naturalHeight : 0.78;
      var th = 358;
      var tw = Math.round(th * aspect);
      var tx = Math.round(W - 46 - tw);
      var ty = Math.round(H - 46 - th);
      ctx.save();
      ctx.shadowColor = "rgba(255, 198, 108, 0.36)";
      ctx.shadowBlur = 24;
      ctx.drawImage(treeImg, tx, ty, tw, th);
      ctx.restore();
    }
  }

  function closePostcard(restoreFocus) {
    if (onDocKeyForPostcard) {
      d.removeEventListener("keydown", onDocKeyForPostcard);
      onDocKeyForPostcard = null;
    }
    if (!pcOverlay) return;
    var prevFocus = pcOverlay.prevFocus;
    pcOverlay.classList.remove("open");
    var elToRemove = pcOverlay;
    pcOverlay = null;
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

    var overlay = el("div", "ny-pc-overlay");
    var dialog = el("div", "ny-pc-dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "nyPcTitle");
    dialog.innerHTML =
      '<div class="ny-pc-head">' +
      '<h2 id="nyPcTitle">Новогодняя открытка ПДА</h2>' +
      '<button type="button" class="ny-pc-close" aria-label="Закрыть открытку">&times;</button>' +
      "</div>" +
      '<div class="ny-pc-canvas-wrap">' +
      '<canvas class="ny-pc-canvas" width="900" height="480" aria-label="Персональная новогодняя открытка сталкера"></canvas>' +
      "</div>" +
      '<div class="ny-pc-actions">' +
      '<span class="ny-pc-status" aria-live="polite"></span>' +
      '<button type="button" class="mp-btn ghost" data-pc-copy>Копировать</button>' +
      '<button type="button" class="mp-btn" data-pc-dl>Скачать PNG</button>' +
      "</div>";

    overlay.prevFocus = d.activeElement;
    overlay.appendChild(dialog);
    d.body.appendChild(overlay);
    pcOverlay = overlay;

    var canvas = dialog.querySelector(".ny-pc-canvas");
    var statusEl = dialog.querySelector(".ny-pc-status");
    var closeBtn = dialog.querySelector(".ny-pc-close");
    var dlBtn = dialog.querySelector("[data-pc-dl]");
    var copyBtn = dialog.querySelector("[data-pc-copy]");

    Promise.all([
      loadImgPromise(img("zone-tree")),
      loadImgPromise(buildPostcardEmblemDataUrl(data.faction, data.color))
    ]).then(function (imgs) {
      if (!pcOverlay || pcOverlay !== overlay) return;
      drawPostcardCanvas(canvas, data, imgs[0], imgs[1]);
    });

    dlBtn.addEventListener("click", function () {
      try {
        var url = canvas.toDataURL("image/png");
        var a = d.createElement("a");
        var slug = data.nick.replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "stalker";
        a.href = url;
        a.download = "ny-card-" + slug + ".png";
        d.body.appendChild(a);
        a.click();
        a.remove();
        statusEl.textContent = "Открытка сохранена";
      } catch (e) {
        statusEl.textContent = "Не удалось сохранить PNG";
      }
    });

    copyBtn.addEventListener("click", function () {
      var CI = window.ClipboardItem;
      if (!navigator.clipboard || !navigator.clipboard.write || !CI || !canvas.toBlob) {
        statusEl.textContent = "Копирование недоступно - нажмите «Скачать PNG»";
        return;
      }
      canvas.toBlob(function (blob) {
        if (!blob) {
          statusEl.textContent = "Не удалось подготовить PNG";
          return;
        }
        navigator.clipboard
          .write([new CI({ "image/png": blob })])
          .then(function () {
            statusEl.textContent = "Скопировано в буфер обмена";
          })
          .catch(function () {
            statusEl.textContent = "Нет доступа к буферу - нажмите «Скачать PNG»";
          });
      }, "image/png");
    });

    closeBtn.addEventListener("click", function () {
      closePostcard(true);
    });
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closePostcard(true);
    });
    onDocKeyForPostcard = function (ev) {
      if (ev.key === "Escape" && pcOverlay) {
        ev.preventDefault();
        closePostcard(true);
      }
    };
    d.addEventListener("keydown", onDocKeyForPostcard);

    requestAnimationFrame(function () {
      if (!pcOverlay) return;
      pcOverlay.classList.add("open");
      try {
        dlBtn.focus({ preventScroll: true });
      } catch (e) {}
    });
  }

  /* запуск / остановка */
  function relayout() {
    if (relayoutRaf) return;
    relayoutRaf = requestAnimationFrame(function () {
      relayoutRaf = 0;
      refreshObstacles();
      placeFrost();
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
    startModalWatcher();
    spawnEgg();
    spawnSidorovich();
    spawnCharacters();
    startStoryTimeline();
    later(maybeShowGreeting, 420);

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
    if (chimesTimer) clearInterval(chimesTimer);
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
    if (onDocKeyForPostcard) d.removeEventListener("keydown", onDocKeyForPostcard);
    if (onCalcUpdate) window.removeEventListener("hotz-calc-update", onCalcUpdate);
    if (onCardPick) d.removeEventListener("click", onCardPick);
    onDocClickForSidor = onDocKeyForSidor = onDocKeyForGreet = onDocKeyForPostcard = onCalcUpdate = onCardPick = null;
    pickedWeaponKey = null;
    root.removeAttribute("data-ny-garland");
    d.querySelectorAll(".damage-card.ny-picked").forEach(function (n) {
      n.classList.remove("ny-picked");
    });
    d.querySelectorAll(".ny-modal-frost-pin, .ny-modal-frost, .ny-boss-hat").forEach(function (n) {
      n.remove();
    });
    var nfTxt = d.querySelector(".nf-page .nf-text[data-orig-text]");
    if (nfTxt) {
      nfTxt.textContent = nfTxt.dataset.origText;
      delete nfTxt.dataset.origText;
    }
    [bgLayer, fxLayer, garland, garlandToast, sidor, walker, target, greetOverlay, pcOverlay, egg, chimesBar].forEach(
      function (n) {
        if (n) n.remove();
      }
    );
    d.querySelectorAll(".ny-egg-slot").forEach(function (n) {
      n.remove();
    });
    frostCaps = [];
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

  window.HOTZ_NY = { start: restart, stop: stop, openPostcard: openPostcard };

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
