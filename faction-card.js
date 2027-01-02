/* Карточки группировок: окно «Штаб» поверх «Группировок» и «Топ-100».
   Данные - factions-cards.json (собирает build-factions.js), адрес карточки - /f/<slug>. */
(function () {
  "use strict";
  if (typeof window.fetch !== "function" || !document.body) return;

  const main = document.getElementById("main");
  /* версия данных: хэш содержимого factions-cards.json из data-fcards (меняется при правке объявлений/составов),
     старые страницы без него - по версии выгрузки Топ-100 */
  const ver =
    (main && main.dataset && main.dataset.fcards) ||
    (window.TOP100_HISTORY && window.TOP100_HISTORY.id) ||
    (main && main.dataset && main.dataset.history) ||
    "";
  const URL_DATA = "/factions-cards.json" + (ver ? "?v=" + encodeURIComponent(ver) : "");
  const SHOW_ROSTER = 10,
    SHOW_EVENTS = 12;

  const esc = s =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const num = n =>
    Number(n || 0)
      .toLocaleString("ru-RU")
      .replace(/\u202f|\u00a0/g, " ");
  function plural(n, one, few, many) {
    const a = n % 10,
      b = n % 100;
    return num(n) + " " + (a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many);
  }
  const fmtD = d => {
    const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || "");
    return m ? m[3] + "." + m[2] : "";
  };

  /* расклад активности на телефоне: плавающая карточка по тапу на баллы.
     Только для сенсорных устройств - на компьютере остаётся подсказка title при наведении.
     Карточка одна на весь экран, висит в body (fixed-позиция от баллов, вне прокручиваемых модалок) */
  const isCoarse = () => matchMedia("(pointer: coarse)").matches;
  let actPop = null,
    actPopAnchor = null;
  function closeActPop() {
    if (actPop) actPop.remove();
    actPop = null;
    actPopAnchor = null;
  }
  function openActPop(span, titleText, parts) {
    closeActPop();
    const pop = document.createElement("div");
    pop.className = "fc-act-pop";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Активность за неделю: расклад по показателям");
    const head = document.createElement("b");
    head.className = "fc-act-pop-h";
    head.textContent = titleText;
    pop.appendChild(head);
    if (parts.length) {
      const ul = document.createElement("ul");
      ul.className = "fc-act-pop-list";
      parts.forEach(x => {
        const li = document.createElement("li");
        const nm = document.createElement("span");
        nm.textContent = x[0];
        const val = document.createElement("b");
        val.textContent = "+" + num(x[1]) + " (" + x[2] + ")";
        li.append(nm, val);
        ul.appendChild(li);
      });
      pop.appendChild(ul);
    } else {
      const p = document.createElement("p");
      p.className = "fc-act-pop-empty";
      p.textContent = "За последние 7 дней прироста по показателям не было.";
      pop.appendChild(p);
    }
    document.body.appendChild(pop);
    const r = span.getBoundingClientRect(),
      w = pop.offsetWidth,
      h = pop.offsetHeight;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), Math.max(8, window.innerWidth - w - 8));
    let top = r.top - h - 8;
    if (top < 8) {
      top = r.bottom + 8;
      pop.classList.add("below");
    }
    top = Math.min(top, Math.max(8, window.innerHeight - h - 8));
    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
    pop.style.setProperty("--ax", Math.round(r.left + r.width / 2 - left) + "px");
    actPop = pop;
    actPopAnchor = span;
  }
  function toggleActPop(span, titleText) {
    if (actPop && actPopAnchor === span) {
      closeActPop();
      return;
    }
    let parts = [];
    try {
      parts = JSON.parse(span.dataset.act || "[]");
    } catch (e) {}
    openActPop(span, titleText, Array.isArray(parts) ? parts : []);
  }
  const CROWN =
    '<svg class="fc-crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-2 11H5z" fill="currentColor"/></svg>';
  const ICON = {
    join: "+",
    left: "−",
    level: "★",
    slots:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="9" y="9" width="6" height="6" fill="currentColor"/></svg>',
    leader: CROWN
  };

  let data = null,
    loading = null,
    root = null,
    cur = null,
    lastFocus = null,
    basePath = location.pathname,
    baseSearch = location.search;

  function load() {
    if (data) return Promise.resolve(data);
    if (!loading)
      loading = fetch(URL_DATA)
        .then(r => {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(d => {
          data = d;
          data.bySlug = {};
          data.byName = {};
          for (const f of d.factions || []) {
            data.bySlug[f.s] = f;
            if (f.old) data.bySlug[f.old] = f;
            data.byName[f.n] = f;
          }
          return d;
        })
        .catch(e => {
          loading = null;
          throw e;
        });
    return loading;
  }

  function ensureRoot() {
    if (root) return root;
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div class="fc-overlay" id="fcOverlay" hidden><div class="fc-dialog" role="dialog" aria-modal="true" aria-labelledby="fcTitle" tabindex="-1"><div class="fc-body" id="fcBody"></div></div></div>'
    );
    root = document.getElementById("fcOverlay");
    const dialog = root.querySelector(".fc-dialog");
    /* сцена ушла вверх - под кнопками появляется полоса с названием */
    dialog.addEventListener(
      "scroll",
      () => {
        const head = dialog.querySelector(".fc-head");
        dialog.classList.toggle("fc-stuck", !!head && dialog.scrollTop > head.offsetHeight - 110);
      },
      { passive: true }
    );
    root.addEventListener("click", e => {
      const actSpan = e.target.closest(".fc-act[data-act]");
      if (actPop && !actSpan) {
        closeActPop();
        if (e.target === root) return; // первый тап по фону только закрывает карточку расклада
      }
      if (actSpan && isCoarse()) {
        const tr = actSpan.closest("tr");
        const nameEl = tr && tr.querySelector("td:nth-child(2)");
        toggleActPop(actSpan, nameEl ? nameEl.textContent.replace(/\s+/g, " ").trim() : "Активность за неделю");
        return;
      }
      if (e.target === root || e.target.closest("[data-fc-close]")) return close();
      if (e.target.closest("[data-fc-share]")) return share(e.target.closest("[data-fc-share]"));
      const more = e.target.closest("[data-fc-more]");
      if (more) {
        closeActPop();
        const box = root.querySelector(more.dataset.fcMore);
        if (box) box.classList.add("fc-all");
        more.remove();
      }
    });
    /* карточка расклада живёт в body: тапы вне штаба и прокрутка её закрывают */
    document.addEventListener("click", e => {
      if (actPop && !e.target.closest(".fc-act-pop") && !e.target.closest(".fc-act[data-act]")) closeActPop();
    });
    document.addEventListener("scroll", closeActPop, true);
    window.addEventListener("resize", closeActPop);
    return root;
  }
  function show() {
    ensureRoot();
    if (root.hidden) {
      lastFocus = document.activeElement;
      root.hidden = false;
      document.documentElement.classList.add("fc-lock");
    }
  }
  function close() {
    if (!root || root.hidden) return;
    closeActPop();
    root.hidden = true;
    document.documentElement.classList.remove("fc-lock");
    cur = null;
    if (/^\/f\//.test(location.pathname) || /^#f=/.test(location.hash))
      history.replaceState(null, "", basePath + baseSearch);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function share(btn) {
    if (!cur) return;
    const url = location.origin + "/f/" + encodeURIComponent(cur.s);
    const done = () => {
      btn.classList.add("ok");
      btn.title = "Ссылка скопирована";
      setTimeout(() => {
        btn.classList.remove("ok");
        btn.title = "Скопировать ссылку на карточку";
      }, 1600);
    };
    if (navigator.share && matchMedia("(pointer:coarse)").matches)
      navigator.share({ title: cur.n + " - Сердце Зоны", url: url }).catch(() => {});
    else if (navigator.clipboard)
      navigator.clipboard.writeText(url).then(done, () => prompt("Ссылка на карточку:", url));
    else prompt("Ссылка на карточку:", url);
  }

  /* игрок: ссылка на его карточку (player-card.js), если он есть в выгрузке */
  const who = (id, n) =>
    id ? '<a href="/p/' + esc(id) + '" data-pc-open="' + esc(id) + '">' + esc(n) + "</a>" : esc(n);

  function eventRow(e) {
    if (e.t === "level" || e.t === "slots" || e.t === "leader") {
      let title, sub;
      const arrow = s => esc(String(s || "").replace("→", "\u00a0→\u00a0"));
      if (e.t === "level") {
        title = "Уровень группировки " + arrow(e.x);
        sub = "Повышение уровня";
      } else if (e.t === "slots") {
        title = "Места расширены: " + arrow(e.x);
        sub = "Расширение штата";
      } else {
        title = "Новый лидер: " + who(e.id, e.n || "?");
        sub = "Смена лидера";
      }
      return (
        '<li class="fc-ev fc-ev-key fc-ev-' +
        e.t +
        '"><span class="fc-ev-ic" aria-hidden="true">' +
        ICON[e.t] +
        "</span><div><b>" +
        title +
        "</b><small>" +
        sub +
        '</small></div><time datetime="' +
        esc(e.d) +
        '">' +
        fmtD(e.d) +
        "</time></li>"
      );
    }
    const badge = e.t === "join" ? "Пришёл" : "Ушёл";
    const ctx = e.x ? (e.t === "join" ? " из «" + esc(e.x) + "»" : " в «" + esc(e.x) + "»") : "";
    return (
      '<li class="fc-ev fc-ev-' +
      e.t +
      '"><span class="fc-ev-bar" aria-hidden="true"></span><div><b>' +
      who(e.id, e.n) +
      "</b><small><em>" +
      badge +
      "</em>" +
      ctx +
      '</small></div><time datetime="' +
      esc(e.d) +
      '">' +
      fmtD(e.d) +
      "</time></li>"
    );
  }

  const VK_ICON =
    '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12.8 17.5C6.6 17.5 3.1 13.3 3 6.3h3.1c.1 5.1 2.4 7.3 4.2 7.8V6.3h2.9v4.4c1.8-.2 3.7-2.2 4.3-4.4h2.9c-.5 2.7-2.5 4.7-3.9 5.5 1.4.7 3.7 2.4 4.5 5.7h-3.2c-.7-2.2-2.4-3.9-4.6-4.1v4.1z"/></svg>';
  const LINK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>';

  function render(f) {
    closeActPop();
    const theme = f.k
      ? ";--fc-bg:url(/assets/bg-" + f.k + "-1280.webp);--fc-bg-m:url(/assets/bg-" + f.k + "-m.webp)"
      : ";--fc-bg:url(/assets/factions/" + (f.z || "zone-1") + ".webp)";
    const leadId = f.lead && f.lead.id;
    const places = f.cap ? f.m + " из " + f.cap + " мест" : plural(f.m, "боец", "бойца", "бойцов");
    const stats = [
      ["репутация", num(f.t.reputation)],
      ["боссы", num(f.t.bosses)],
      ["вылазки", num(f.t.expeditions)],
      ["место по активности за всё время", f.rank]
    ];
    /* связь: ник с иконкой ВК ведёт на личную страницу */
    const contacts = f.contacts.length
      ? '<div class="fc-contacts">' +
        f.contacts
          .map(c => {
            if (!c.url) return '<span class="fc-contact">' + esc(c.n) + "</span>";
            const isVk = /^https:\/\/(m\.)?vk\.(ru|com)\//i.test(c.url);
            return (
              '<a class="fc-contact' +
              (isVk ? " fc-contact-vk" : "") +
              '" href="' +
              esc(c.url) +
              '" target="_blank" rel="noopener" title="' +
              (isVk ? "Написать во ВКонтакте" : "Открыть ссылку") +
              '"><i aria-hidden="true">' +
              (isVk ? VK_ICON : LINK_ICON) +
              "</i><span>" +
              esc(c.n) +
              "</span>" +
              (isVk ? '<span class="fc-sr"> - страница ВКонтакте</span>' : "") +
              "</a>"
            );
          })
          .join("") +
        "</div>"
      : "";
    const vk = f.vk
      ? '<a class="fc-vk" href="' +
        esc(f.vk.url) +
        '" target="_blank" rel="noopener"><i aria-hidden="true">' +
        VK_ICON +
        "</i><span><small>Группа ВКонтакте</small>" +
        esc(f.vk.n) +
        "</span></a>"
      : "";
    /* пост о наборе - отдельной кнопкой; группа ВК уже есть выше */
    const join = f.post
      ? '<a class="fc-join" href="' + esc(f.post) + '" target="_blank" rel="noopener">Пост о наборе</a>'
      : "";
    const actCell = p => {
      const v = p[6];
      if (v == null) return '<span class="fc-zero">—</span>';
      let tip = "Активность за неделю";
      const g = p[7],
        names = {
          talents: "Таланты",
          defense: "Защита лагеря",
          expeditions: "Вылазки",
          collections: "Коллекции",
          stashes: "Тайники",
          reputation: "Репутация",
          bosses: "Боссы"
        };
      const parts = [];
      if (Array.isArray(g) && Array.isArray(data.actAnchors)) {
        data.actAnchors.forEach((a, mi) => {
          if (!(g[mi] > 0 && a > 0)) return;
          const pts = Math.min(100, Math.round((g[mi] / a) * 100));
          parts.push([names[data.actMetrics[mi]], g[mi], pts]);
        });
        if (parts.length) tip += ": " + parts.map(x => x[0] + " +" + num(x[1]) + " (" + x[2] + ")").join(" · ");
      }
      /* data-act - те же данные, что в подсказке: из них на телефоне рисуется плавающая карточка */
      return (
        '<span class="fc-act" data-act="' +
        esc(JSON.stringify(parts)) +
        '" title="' +
        esc(tip) +
        '"><i><b style="width:' +
        v +
        '%"></b></i><b>' +
        v +
        "</b></span>"
      );
    };
    const rowHtml = (p, i) =>
      '<tr class="' +
      (i >= SHOW_ROSTER ? "fc-extra" : "") +
      (p[5] ? " fc-off" : "") +
      '"><td class="fc-mono">' +
      (i + 1) +
      "</td><td>" +
      (p[0] === leadId ? '<span class="fc-leader">' + CROWN + "</span> " : "") +
      who(p[0], p[1]) +
      '</td><td><span class="fc-lvl">' +
      p[2] +
      '</span></td><td class="fc-mono">' +
      num(p[3]) +
      '</td><td class="fc-mono fc-col-b">' +
      num(p[4]) +
      '</td><td class="fc-col-a">' +
      actCell(p) +
      "</td></tr>";
    const rows = f.r.map(rowHtml).join("");
    const actHelp =
      '<div class="fc-act-help" id="fcActHelp" hidden><b>Как считается активность</b>' +
      "<p>Активность - это прирост за последние 7 дней, а не накопленный итог: ветеран, который не заходил месяц, и новичок, который гриндит каждый день, видны сразу.</p>" +
      "<p>По каждому из семи показателей (таланты, защита лагеря, вылазки, коллекции, тайники, репутация, боссы):</p>" +
      "<ol><li>прирост за неделю считается у всех игроков Зоны;</li>" +
      "<li>сотня самых больших приростов выстраивается по убыванию;</li>" +
      "<li>медиана (середина) этой сотни становится порогом показателя.</li></ol>" +
      "<p>Набрал порог или больше - 100 очков по показателю; меньше - пропорционально. Порог 4 босса за неделю: +3 → 75 очков, +2 → 50, +1 → 25. Рекордсмен недели порог не задирает: он лишь один из сотни, а середина остаётся на месте.</p>" +
      "<p>Таланты меряются усилием - суммой цен шагов из «Информации» → «Прогресс по уровням»: шаг №96 стоит 149 500, поэтому 3 таланта на топ-уровне весят как 10 дешёвых на середине. В подсказке таланты показаны этой стоимостью.</p>" +
      "<p>Общий балл - сумма очков всех семи показателей, делённая на 7. Везде по 100: 700/7 = 100. Везде по 25: 175/7 = 25. Один максимум и нули в остальных: 100/7 ≈ 14 - поэтому бар поощряет движение по нескольким фронтам сразу.</p>" +
      "<p>Особые случаи: показатель, который за неделю не тронул никто в Зоне, исключается из среднего; прирост выше порога всё равно даёт 100; у новичка окно считается от его первой выгрузки.</p>" +
      "<p>Личный расклад бойца - в подсказке при наведении на его баллы, а на телефоне - по нажатию на них: «Репутация +812 (45) · Боссы +3 (75)…».</p></div>";
    const roster = f.r.length
      ? '<div class="fc-table" id="fcRoster"><table><thead><tr><th>#</th><th>Боец</th><th>Ур.</th><th>Репутация</th><th class="fc-col-b">Боссы</th><th class="fc-col-a"><span class="fc-th-wrap"><button type="button" class="fc-sort" data-fc-sort aria-pressed="false">Активность</button><button type="button" class="fc-q" id="fcActHelpBtn" data-fc-act-help aria-expanded="false" aria-label="Как считается активность" title="Как считается активность">?</button></span></th></tr></thead><tbody>' +
        rows +
        "</tbody></table></div>" +
        actHelp +
        '<p class="fc-note">Активность - недельный прирост по всем показателям; на телефоне нажмите на баллы - откроется личный расклад бойца, на компьютере он виден при наведении.</p>' +
        (f.r.length > SHOW_ROSTER
          ? '<button type="button" class="fc-more" data-fc-more="#fcRoster">Показать всех ' + f.r.length + "</button>"
          : "") +
        (f.r.length < f.m
          ? '<p class="fc-note">Ещё ' +
            plural(f.m - f.r.length, "боец", "бойца", "бойцов") +
            " пока без прогресса - их нет в ежедневной выгрузке</p>"
          : "")
      : '<p class="fc-note">Бойцов с прогрессом пока нет</p>';
    const events = f.ev.length
      ? '<ol class="fc-evs" id="fcEvents">' +
        f.ev.map(eventRow).join("") +
        "</ol>" +
        (f.ev.length > SHOW_EVENTS
          ? '<button type="button" class="fc-more" data-fc-more="#fcEvents">Вся история · ' +
            f.ev.length +
            " →</button>"
          : "")
      : '<p class="fc-note">Событий пока нет: история копится по ежедневным выгрузкам</p>';

    const sideHtml =
      (f.recruit || join
        ? "<h3>Набор</h3>" + (f.recruit ? '<p class="fc-rec">' + esc(f.recruit) + "</p>" : "") + join
        : "") + (contacts || vk ? "<h3>Связь</h3>" + contacts + vk : "");
    const side = sideHtml ? '<aside class="fc-side">' + sideHtml + "</aside>" : "";

    const dialog = root.querySelector(".fc-dialog");
    dialog.setAttribute("style", "--c:" + f.c + theme);
    dialog.dataset.fcKey = f.k || "";
    dialog.classList.toggle("fc-nobg", !f.k);
    document.getElementById("fcBody").innerHTML =
      '<div class="fc-top"><b aria-hidden="true">' +
      esc(f.n) +
      '</b><button type="button" class="fc-ibtn" data-fc-share title="Скопировать ссылку на карточку" aria-label="Скопировать ссылку на карточку"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg></button>' +
      '<button type="button" class="fc-ibtn" data-fc-close title="Закрыть" aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<header class="fc-head"><i class="fx-flag fc-flag" aria-hidden="true">' +
      f.e +
      '</i><div class="fc-id"><h2 id="fcTitle">' +
      esc(f.n) +
      "</h2>" +
      (f.note ? '<p class="fc-squad">' + esc(f.note) + "</p>" : "") +
      '<p class="fc-ring"><span>уровень ' +
      f.lv +
      "</span><span>" +
      places +
      "</span>" +
      (f.lead ? '<span title="Лидер">' + CROWN + " " + who(leadId, f.lead.n) + "</span>" : "") +
      (f.recruit ? '<span class="fc-tag">Набор открыт</span>' : "") +
      "</p>" +
      (f.motto ? '<p class="fc-motto">«' + esc(f.motto) + "»</p>" : "") +
      '<div class="fc-stats">' +
      stats.map(s => '<div class="fc-st"><b>' + s[1] + "</b><small>" + s[0] + "</small></div>").join("") +
      '</div></div></header><div class="fc-grid' +
      (side ? "" : " fc-grid-2") +
      '">' +
      side +
      '<section class="fc-main"><h3>Состав <span>' +
      f.r.length +
      "</span></h3>" +
      roster +
      '</section><section class="fc-pad fc-hist"><h3>История' +
      (f.ev.length ? " <span>" + f.ev.length + "</span>" : "") +
      "</h3>" +
      events +
      "</section></div>";
    const sortBtn = document.querySelector("#fcRoster [data-fc-sort]");
    if (sortBtn) {
      const tbody = document.querySelector("#fcRoster tbody"),
        sortTh = sortBtn.closest("th");
      let byAct = false;
      sortBtn.addEventListener("click", () => {
        closeActPop();
        byAct = !byAct;
        sortBtn.setAttribute("aria-pressed", String(byAct));
        sortTh.classList.toggle("fc-sorted", byAct);
        const list = byAct ? f.r.slice().sort((a, b) => (b[6] || 0) - (a[6] || 0)) : f.r;
        tbody.innerHTML = list.map(rowHtml).join("");
      });
    }
    const helpBtn = document.getElementById("fcActHelpBtn");
    if (helpBtn) {
      helpBtn.addEventListener("click", () => {
        closeActPop();
        const help = document.getElementById("fcActHelp");
        const open = help.hidden;
        help.hidden = !open;
        helpBtn.setAttribute("aria-expanded", String(open));
        helpBtn.classList.toggle("fc-q-open", open);
      });
    }
    dialog.scrollTop = 0;
  }

  function open(key, byName) {
    /* из карточки игрока: сначала закрываем её, она лежит выше */
    const pc = document.getElementById("pcOverlay");
    if (pc && !pc.hidden) {
      const x = document.getElementById("pcClose");
      if (x) x.click();
    }
    show();
    if (!data) document.getElementById("fcBody").innerHTML = '<div class="fc-loading"><i></i>Связь со штабом…</div>';
    load()
      .then(() => {
        const f = byName ? data.byName[key] : data.bySlug[key];
        if (!f) {
          close();
          if (!/^\/factions/.test(location.pathname)) location.href = "/factions";
          return;
        }
        cur = f;
        render(f);
        if (!/^\/f\//.test(location.pathname)) {
          basePath = location.pathname;
          baseSearch = location.search;
        }
        history.replaceState(null, "", "/f/" + encodeURIComponent(f.s));
        const dialog = root.querySelector(".fc-dialog");
        dialog.scrollTop = 0;
        dialog.focus({ preventScroll: true });
      })
      .catch(() => {
        document.getElementById("fcBody").innerHTML =
          '<div class="fc-loading fc-err"><b>Не удалось загрузить карточку</b>Проверьте соединение и попробуйте ещё раз.<button type="button" class="fc-more" data-fc-close>Закрыть</button></div>';
      });
  }

  document.addEventListener("click", e => {
    const a = e.target.closest("[data-fc-open], [data-fc-name]");
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a.dataset.fcOpen) open(a.dataset.fcOpen);
    else open(a.dataset.fcName, true);
  });
  /* Esc: если сверху открыта карточка игрока - закрывается она, а не штаб */
  document.addEventListener(
    "keydown",
    e => {
      if (!root || root.hidden) return;
      const pc = document.getElementById("pcOverlay");
      if (pc && !pc.hidden) return;
      if (e.key === "Escape") {
        if (actPop) {
          closeActPop();
          return;
        }
        close();
        return;
      }
      if (window.__trapTab) window.__trapTab(root, e);
    },
    true
  );
  function fromHash() {
    const m = location.hash.match(/^#f=(.+)$/);
    if (!m) return;
    let slug;
    try {
      slug = decodeURIComponent(m[1]);
    } catch {
      return;
    }
    open(slug);
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
