/* Кнопка «Новости» в шапке: радиовышка с красной точкой, пока есть непрочитанные «Новости Зоны»
   (news.js) или «Новости сайта» (changelog.js). Клик открывает самую свежую непрочитанную новость
   листом «крупнее» (/#news=<id>), а если непрочитанных нет - прокручивает к новостям на главной.
   Последние id и даты новостей подставляет сборка (build.js) в data-* кнопки. Прочитанным считается
   та новость, лист которой открывали: news.js и changelog.js зовут ZoneNewsBell.seen(kind, value). */
(function () {
  const btn = document.getElementById("newsBell");
  /* в сборке (build.js) DOM ненастоящий: там кнопку только рисуем, без getAttribute - выходим */
  if (!btn || !btn.getAttribute || !btn.classList || !document.addEventListener) return;
  const ZN_KEY = "gameHelperZoneNewsSeen";
  const SN_KEY = "gameHelperNewsSeen";
  const attr = name => {
    const v = btn.getAttribute(name) || "";
    return /^(zn|sn)-\d{8}-[a-z0-9]+$/.test(v) || /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
  };
  const znId = attr("data-zn-id"),
    znDate = attr("data-zn-date"),
    snId = attr("data-sn-id"),
    snDate = attr("data-sn-date");
  const read = k => {
    try {
      return localStorage.getItem(k) || "";
    } catch {
      return "";
    }
  };
  const write = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  };
  /* непрочитанные выпуски: свежий первым, при одной дате вперёд идут «Новости Зоны» */
  const unread = () => {
    const list = [];
    if (znId && read(ZN_KEY) !== znId) list.push({ kind: "zn", id: znId, date: znDate });
    if (snId && read(SN_KEY) !== snDate) list.push({ kind: "sn", id: snId, date: snDate });
    return list.sort((a, b) => (a.date === b.date ? (a.kind === "zn" ? -1 : 1) : a.date < b.date ? 1 : -1));
  };
  const onHome = () => {
    const p = location.pathname.replace(/\/index\.html$/, "/");
    return p === "/" || p === "";
  };
  const refresh = () => {
    const has = unread().length > 0;
    btn.classList.toggle("has-new", has);
    const label = has ? "Новости: есть новые" : "Новости";
    btn.setAttribute("aria-label", label);
    btn.title = label;
  };
  /* отметить новость прочитанной: kind - "zn" (id выпуска) или "sn" (дата записи) */
  const seen = (kind, value) => {
    if (!value) return;
    write(kind === "zn" ? ZN_KEY : SN_KEY, value);
    refresh();
  };
  btn.addEventListener("click", () => {
    const next = unread()[0];
    if (next) {
      const hash = "#news=" + encodeURIComponent(next.id);
      if (onHome()) {
        if (location.hash !== hash) location.hash = hash;
      } else location.href = "/" + hash;
      return;
    }
    const sec = document.getElementById("zoneNews");
    if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    else location.href = "/#zoneNews";
  });
  refresh();
  if (window.addEventListener) {
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", refresh);
  }
  window.ZoneNewsBell = { refresh, seen };
})();
