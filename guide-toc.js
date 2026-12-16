/* Гайд: тонкая полоса прогресса чтения под шапкой, липкое оглавление с активным разделом и сворачиваемый блок «Содержание» на телефоне. */
(function () {
  "use strict";
  var d = document;
  var fill = d.querySelector(".guide-progress i");
  var links = [].slice.call(d.querySelectorAll(".guide-toc-list a[data-toc]"));
  var heads = links.length ? [].slice.call(d.querySelectorAll(".guide-body h2[id]")) : [];
  if (!fill && !links.length) return;
  var side = d.querySelector(".guide-toc-side");
  var mob = d.querySelector(".guide-toc-mob");

  /* на телефоне после перехода по разделу «Содержание» сворачивается, чтобы не закрывать текст */
  if (mob) {
    mob.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[data-toc]");
      if (a) mob.open = false;
    });
  }

  var hdrH = function () {
    var v = parseFloat(getComputedStyle(d.documentElement).getPropertyValue("--hdr-h"));
    return isFinite(v) && v > 0 ? v : 76;
  };
  var raf = 0;
  function update() {
    raf = 0;
    var doc = d.documentElement;
    var y = window.scrollY || doc.scrollTop || 0;
    var max = doc.scrollHeight - window.innerHeight;
    if (fill) {
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      fill.style.transform = "scaleX(" + p.toFixed(4) + ")";
    }
    if (!links.length) return;
    /* активный раздел: последний заголовок, который уже ушёл под шапку (с запасом на высоту строки) */
    var line = hdrH() + 90;
    var cur = -1;
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].getBoundingClientRect().top <= line) cur = i;
      else break;
    }
    /* в самом низу страницы дочитываем последний раздел, даже если его заголовок не дошёл до линии */
    if (cur < heads.length - 1 && max > 0 && y >= max - 2) cur = heads.length - 1;
    for (var j = 0; j < links.length; j++) {
      var on = j === cur;
      links[j].classList.toggle("active", on);
      if (on) links[j].setAttribute("aria-current", "location");
      else links[j].removeAttribute("aria-current");
    }
    /* активный пункт всегда на виду в липкой колонке */
    if (side && cur >= 0) {
      var act = side.querySelector("a.active");
      if (act) {
        var sr = side.getBoundingClientRect();
        var ar = act.getBoundingClientRect();
        if (ar.top < sr.top + 30) side.scrollTop += ar.top - sr.top - 34;
        else if (ar.bottom > sr.bottom - 8) side.scrollTop += ar.bottom - sr.bottom + 10;
      }
    }
  }
  function onScroll() {
    if (!raf) raf = requestAnimationFrame(update);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("load", onScroll);
  update();
})();
