/* «Новый год в бункере» - гирлянда в шапке, снег, тёплый отсвет и стол в блоке героя. */
(function () {
  "use strict";
  var d = document;
  var root = d.documentElement;
  var rm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var narrow = window.matchMedia("(max-width: 760px)");

  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }
  function el(tag, cls) {
    var e = d.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  var running = false;
  var layer, garland;

  /* Снег в три плана: дальние мелкие и смазанные, ближние крупные и яркие. Падают (transform) и покачиваются
     (отдельное свойство translate) - так две анимации не мешают друг другу. */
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

  /* Гирлянда: провод провисает дугами, на нём патроны с лампочками - в основном тёплые, изредка цветные.
     Провод - SVG (тянется по ширине шапки), лампочки - обычные узлы: их позиция считается по той же дуге. */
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

  function start() {
    if (running) return;
    running = true;
    root.classList.add("ny");
    layer = el("div", "ny-layer");
    layer.setAttribute("aria-hidden", "true");
    var snow = el("div", "ny-snow");
    buildSnow(snow);
    layer.appendChild(snow);
    layer.appendChild(el("div", "ny-warm"));
    d.body.appendChild(layer);
    garland = buildGarland();
  }

  function stop() {
    if (!running) return;
    running = false;
    if (layer) layer.remove();
    if (garland) garland.remove();
    layer = garland = null;
    root.classList.remove("ny");
  }
  function restart() {
    stop();
    start();
  }

  /* поворот телефона или узкое окно: число снежинок и лампочек зависит от ширины экрана */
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
