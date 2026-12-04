/* Сезонное оформление «Новый год в бункере» (гирлянда в шапке, снег, стол в блоке героя).
   Кнопки и уровней нет: в своё окно оформление включается на каждой странице само. */
(function () {
  "use strict";
  var SEASON_NY = { mode: "auto", from: "12-04", to: "01-10" };

  var V = "__NY_V__";
  var d = document;
  var root = d.documentElement;
  window.HOTZ_NY_V = V.indexOf("__") === 0 ? "" : V;

  function inSeason() {
    if (SEASON_NY.mode === "on") return true;
    if (SEASON_NY.mode !== "auto") return false;
    var now = new Date();
    var md = ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
    /* окно может переходить через Новый год (from > to) */
    return SEASON_NY.from <= SEASON_NY.to
      ? md >= SEASON_NY.from && md <= SEASON_NY.to
      : md >= SEASON_NY.from || md <= SEASON_NY.to;
  }
  if (!inSeason()) return;

  /* класс на <html> - сразу: по нему newyear.css показывает декор, а вне сезона стили не грузятся */
  root.classList.add("ny");

  var v = window.HOTZ_NY_V;
  function asset(name) {
    return "/assets/newyear/" + name + ".webp" + (v ? "?v=" + v : "");
  }
  /* Фото стола ставит CSS, но адрес с хэшем знает только этот скрипт: отдаём его переменными.
     Preload для фото пробовали - на медленной сети он отнимает полосу у стилей и шрифтов, поэтому его нет:
     картинку просит сам CSS, когда доедет, а до тех пор видны подложка и затемнение. */
  root.style.setProperty("--ny-hero", 'url("' + asset("bunker-hero") + '")');
  root.style.setProperty("--ny-hero-800", 'url("' + asset("bunker-hero-800") + '")');

  var l = d.createElement("link");
  l.rel = "stylesheet";
  l.href = v ? "/newyear.css?v=" + v : "/newyear.css";
  d.head.appendChild(l);
  var s = d.createElement("script");
  s.src = v ? "/newyear.js?v=" + v : "/newyear.js";
  s.defer = true;
  d.head.appendChild(s);
})();
