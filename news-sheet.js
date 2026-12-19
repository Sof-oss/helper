/* Лист «крупнее» для «Новостей сайта» (changelog.js) и «Новостей Зоны» (news.js): одна запись открывается
   поверх страницы, как на отдельном листе. Стили - home.css (.news-sheet, .zn-sheet).
   ZoneNewsSheet.open({ cls, bar, body, from, onClick, onKey, onClose }) - bar: левая часть шапки, body: содержимое;
   крестик, Esc и клик мимо закрывают здесь, фокус возвращается на кнопку from. */
(function () {
  if (!document.createElement || !document.addEventListener) return;
  let sheet = null,
    from = null,
    padBefore = "",
    onClickCb = null,
    onKeyCb = null,
    onCloseCb = null;
  const lock = () => {
    const de = document.documentElement;
    const sb = window.innerWidth - de.clientWidth;
    padBefore = de.style.paddingRight;
    if (sb > 0) de.style.paddingRight = sb + "px";
    de.classList.add("news-sheet-open");
  };
  const unlock = () => {
    const de = document.documentElement;
    de.classList.remove("news-sheet-open");
    de.style.paddingRight = padBefore;
  };
  const make = () => {
    sheet = document.createElement("dialog");
    sheet.className = "news-sheet";
    sheet.setAttribute("aria-labelledby", "newsSheetTitle");
    document.body.appendChild(sheet);
    sheet.addEventListener("click", ev => {
      const t = ev.target;
      if (t === sheet || (t.closest && t.closest(".news-sheet-close"))) {
        sheet.close();
        return;
      }
      if (onClickCb) onClickCb(ev);
    });
    sheet.addEventListener("keydown", ev => {
      if (onKeyCb) onKeyCb(ev);
    });
    sheet.addEventListener("close", () => {
      unlock();
      const cb = onCloseCb;
      onClickCb = onKeyCb = onCloseCb = null;
      if (from && from.isConnected) from.focus({ preventScroll: true });
      from = null;
      if (cb) cb();
    });
  };
  const open = opts => {
    if (!document.body || !opts) return;
    if (!sheet) make();
    sheet.className = "news-sheet" + (opts.cls ? " " + opts.cls : "");
    sheet.innerHTML =
      '<div class="news-sheet-bar">' +
      (opts.bar || "") +
      '<button type="button" class="news-sheet-close" aria-label="Закрыть"><span>Закрыть</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      "</div>" +
      (opts.body || "");
    from = opts.from || null;
    onClickCb = opts.onClick || null;
    onKeyCb = opts.onKey || null;
    onCloseCb = opts.onClose || null;
    if (!sheet.open) {
      lock();
      if (sheet.showModal) sheet.showModal();
      else sheet.setAttribute("open", "");
    }
    sheet.scrollTop = 0;
    const close = sheet.querySelector(".news-sheet-close");
    if (close && close.focus) close.focus();
  };
  const close = () => {
    if (sheet && sheet.open) sheet.close();
  };
  window.ZoneNewsSheet = { open, close };
})();
