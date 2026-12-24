/* Лист «крупнее» для «Новостей сайта» (changelog.js) и «Новостей Зоны» (news.js): одна запись открывается
   поверх страницы, как на отдельном листе. Стили - home.css (.news-sheet, .zn-sheet).
   ZoneNewsSheet.open({ cls, bar, actions, body, from, onClick, onKey, onClose, id, title }) - bar: левая часть шапки,
   actions: дополнительные кнопки перед «Ссылкой»,
   body: содержимое, id: ключ записи для ссылки (#news=<id>) и кнопки «Ссылка»; крестик, Esc и клик мимо
   закрывают здесь, фокус возвращается на кнопку from. entryId(prefix, date, title) - постоянный ключ записи;
   fromHash(cb) - вызывает cb(id), если в адресе есть #news=<id> (при загрузке и смене хэша). */
(function () {
  const hash = s => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  };
  const entryId = (prefix, date, title) =>
    prefix + "-" + String(date || "").replace(/-/g, "") + "-" + hash(String(title || ""));
  const hashId = () => {
    const m = (location.hash || "").match(/^#news=(.+)$/);
    if (!m) return "";
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return "";
    }
  };
  if (!document.createElement || !document.addEventListener) {
    window.ZoneNewsSheet = { entryId };
    return;
  }
  let sheet = null,
    from = null,
    padBefore = "",
    curId = "",
    shareTitle = "",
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
  const newsHash = id => "#news=" + encodeURIComponent(id);
  /* ссылка для «Поделиться»: страница-превью /n/<id> с og-тегами (сразу открывает новость на главной) */
  const shareUrl = () => (curId ? location.origin + "/n/" + encodeURIComponent(curId) : "");
  const share = btn => {
    const url = shareUrl();
    if (!url) return;
    const lab = btn.querySelector("span");
    const was = lab ? lab.textContent : "";
    const oldAria = btn.getAttribute("aria-label");
    const done = () => {
      btn.classList.add("ok");
      if (lab) lab.textContent = "Готово";
      btn.setAttribute("aria-label", "Ссылка скопирована");
      btn.title = "Ссылка скопирована";
      setTimeout(() => {
        btn.classList.remove("ok");
        if (lab) lab.textContent = was;
        if (oldAria) btn.setAttribute("aria-label", oldAria);
        btn.title = "Скопировать ссылку на новость";
      }, 1600);
    };
    const coarse = window.matchMedia && window.matchMedia("(pointer:coarse)").matches;
    if (navigator.share && coarse) navigator.share({ title: shareTitle || document.title, url }).catch(() => {});
    else if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(url).then(done, () => prompt("Ссылка на новость:", url));
    else prompt("Ссылка на новость:", url);
  };
  const make = () => {
    sheet = document.createElement("dialog");
    sheet.className = "news-sheet";
    sheet.setAttribute("aria-labelledby", "newsSheetTitle");
    document.body.appendChild(sheet);
    sheet.addEventListener("click", ev => {
      const t = ev.target;
      const shareBtn = t && t.closest ? t.closest(".news-sheet-share") : null;
      if (shareBtn) {
        share(shareBtn);
        return;
      }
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
      /* ссылку на открытую новость убираем из адреса, только если она там всё ещё наша */
      if (curId && history.replaceState && location.hash === newsHash(curId))
        history.replaceState(null, "", location.pathname + location.search);
      curId = "";
      shareTitle = "";
      if (from && from.isConnected) from.focus({ preventScroll: true });
      from = null;
      if (cb) cb();
    });
  };
  const open = opts => {
    if (!document.body || !opts) return;
    if (!sheet) make();
    sheet.className = "news-sheet" + (opts.cls ? " " + opts.cls : "");
    const shareBtn = opts.id
      ? '<button type="button" class="news-sheet-share" aria-label="Скопировать ссылку на новость" title="Скопировать ссылку на новость"><span>Ссылка</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L11 4.93"/><path d="M14 11a5 5 0 0 0-7.07 0L4.81 13.12a5 5 0 0 0 7.07 7.07L13 19.07"/></svg></button>'
      : "";
    sheet.innerHTML =
      '<div class="news-sheet-bar">' +
      (opts.bar || "") +
      '<div class="news-sheet-actions">' +
      (opts.actions || "") +
      shareBtn +
      '<button type="button" class="news-sheet-close" aria-label="Закрыть"><span>Закрыть</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      "</div></div>" +
      (opts.body || "");
    from = opts.from || null;
    curId = opts.id || "";
    shareTitle = opts.title || "";
    onClickCb = opts.onClick || null;
    onKeyCb = opts.onKey || null;
    onCloseCb = opts.onClose || null;
    /* пока лист открыт, в адресе страницы - ссылка на эту новость: её можно скопировать и из строки браузера */
    if (curId && history.replaceState && location.hash !== newsHash(curId))
      history.replaceState(null, "", location.pathname + location.search + newsHash(curId));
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
  const fromHash = cb => {
    const run = () => {
      const id = hashId();
      if (id) cb(id);
    };
    if (window.addEventListener) window.addEventListener("hashchange", run);
    run();
  };
  window.ZoneNewsSheet = { open, close, entryId, fromHash };
})();
