/* Интерактивный «Зал славы и достижений» (/achievements): рейтинг Топ-100, каталог наград и шкала званий. */
(function () {
  "use strict";
  const main = document.getElementById("main");
  const tbody = document.getElementById("achpTbody");
  if (!main || !tbody) return;

  const ver = (main.dataset && main.dataset.history) || "";
  const $ = id => document.getElementById(id);
  const find = $("achpFind");
  const rare = $("achpRare");
  const rarePillsEl = $("achpRarePills");
  const myPillsEl = $("achpMyPills");
  const problem = $("achpProblem");
  const ZA = window.ZoneAchievements;

  const searchInput = $("achpSearch");
  const activeOnlyBtn = $("achpActiveOnly");
  const activeCntEl = $("achpActiveCnt");
  const factionsBox = $("achpFactions");
  const emptyEl = $("achpEmpty");
  const resultsEl = $("achpResults");
  const panelRank = $("achpPanelRank");
  const panelCatalog = $("achpPanelCatalog");
  const panelGuide = $("achpPanelGuide");
  const tabRank = $("achpTabRank");
  const tabCatalog = $("achpTabCatalog");
  const tabGuide = $("achpTabGuide");
  const totalCntEl = $("achpTotalCnt");
  const catBtnsEl = $("achpCatBtns");
  const catSortEl = $("achpCatSort");
  const catGridEl = $("achpCatGrid");

  const SLEEP_SVG =
    '<span class="t100-off" title="Не заходил в игру больше 5 дней" aria-hidden="true">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg></span>';

  const plural = new Intl.PluralRules("ru");
  const stalkers = n => fmt(n) + " " + ({ one: "сталкер", few: "сталкера" }[plural.select(n)] || "сталкеров");

  const CAT_ICONS = {
    all: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    path: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.3 4.7-4.7 2.3 2.3-4.7Z"/></svg>',
    reputation:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.6 5.4 6 .9-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.3-4.2 6-.9Z"/></svg>',
    factions:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5h14v7.6c0 4.6-3.1 7.7-7 9.4-3.9-1.7-7-4.8-7-9.4Z"/><path d="M5 7.5h14"/></svg>',
    bosses:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="11" r="7"/><path d="M9 17v3h6v-3M9.5 11h.01M14.5 11h.01"/></svg>',
    activities:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9Z"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    rhythm:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>',
    bursts:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-12h-7Z"/></svg>',
    special:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="8 3 16 3 21 8 21 16 16 21 8 21 3 16 3 8"/><path d="m12 8 1.4 2.8 3.1.5-2.2 2.2.5 3.1L12 15l-2.8 1.6.5-3.1-2.2-2.2 3.1-.5Z"/></svg>'
  };

  let board = null;
  let view = "rank";
  let query = "";
  let faction = "";
  let activeOnly = false;
  let sortKey = "pts";
  let sortDir = "desc";
  let catFilter = "all";
  let catSort = "default";
  let myFilter = "all";
  let highlightAchId = null;

  /* Персональный расчёт игрока («Это я»), чтобы подсвечивать его награды прямо в каталоге и званиях */
  let meEval = null;
  let meEvalId = null;
  let meById = null;
  let lastCatalogItems = [];

  const VIEW_TABS = [
    { key: "rank", tab: tabRank, panel: panelRank },
    { key: "catalog", tab: tabCatalog, panel: panelCatalog },
    { key: "guide", tab: tabGuide, panel: panelGuide }
  ];

  function setView(next) {
    const valid = VIEW_TABS.some(t => t.key === next);
    view = valid ? next : "rank";
    for (const t of VIEW_TABS) {
      const active = t.key === view;
      if (t.panel) t.panel.hidden = !active;
      if (t.tab) {
        t.tab.classList.toggle("active", active);
        t.tab.setAttribute("aria-selected", String(active));
        t.tab.tabIndex = active ? 0 : -1;
      }
    }
    if (view === "catalog") renderCatalog();
    else if (view === "guide") renderRankLadder();
  }

  let factionIndex = new Map();
  let factionColors = new Map();

  function ensureEmblems() {
    if (!board || document.getElementById("achpEmblems")) return;
    const names = [];
    const seen = new Set();
    for (const row of board.top || []) {
      if (row.g && !seen.has(row.g)) {
        seen.add(row.g);
        names.push(row.g);
        factionColors.set(row.g, row.col || "#8196a9");
      }
    }
    factionIndex = new Map(names.map((n, i) => [n, i]));
    let svg = document.getElementById("achpEmblems");
    if (!svg) {
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.id = "achpEmblems";
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.setAttribute("style", "position:absolute;pointer-events:none");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      document.body.appendChild(svg);
    }
    svg.innerHTML =
      "<defs>" +
      names
        .map((n, i) => {
          const e = window.__factionEmblem && window.__factionEmblem(n);
          let inner = e && e.svg;
          if (!inner) {
            const c = escAttr(factionColors.get(n) || "#8196a9");
            const ch = esc((n.replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase());
            inner =
              '<path d="M7 3h50a3 3 0 0 1 3 3v34c0 14-12 24-28 30C16 64 4 54 4 40V6a3 3 0 0 1 3-3z" fill="#0b0f14" stroke="' +
              c +
              '" stroke-width="3.5" stroke-linejoin="round"/><path d="M5.8 4.8h52.4V13H5.8z" fill="' +
              c +
              '"/><text x="32" y="50" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="30" font-weight="600" fill="' +
              c +
              '">' +
              ch +
              "</text>";
          }
          return '<symbol id="achpe-' + i + '" viewBox="0 0 64 72">' + inner + "</symbol>";
        })
        .join("") +
      "</defs>";
  }

  function patchMarkup(name, col) {
    const idx = factionIndex.get(name);
    if (idx !== undefined) {
      return '<svg class="achp-emb" viewBox="0 0 64 72" aria-hidden="true"><use href="#achpe-' + idx + '"/></svg>';
    }
    return window.__factionPatch ? window.__factionPatch(name, col, "achp-emb") : "";
  }

  function renderFactions() {
    if (!board || !factionsBox) return;
    ensureEmblems();
    const entries = Object.entries(board.factions || {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ru"));
    if (!entries.length) {
      factionsBox.innerHTML = "";
      return;
    }
    const chips = [
      '<button type="button" class="achp-fchip' +
        (!faction ? " active" : "") +
        '" data-achp-fac="" aria-pressed="' +
        !faction +
        '">Все <b>' +
        board.top.length +
        "</b></button>"
    ];
    for (const [name, cnt] of entries) {
      const active = faction === name;
      const sample = board.top.find(r => r.g === name);
      const col = (sample && sample.col) || "#8196a9";
      const style = ' style="--fc:' + escAttr(col) + '"';
      chips.push(
        '<button type="button" class="achp-fchip' +
          (active ? " active" : "") +
          '" data-achp-fac="' +
          escAttr(name) +
          '" aria-pressed="' +
          active +
          '"' +
          style +
          ">" +
          patchMarkup(name, col) +
          esc(name) +
          " <b>" +
          cnt +
          "</b></button>"
      );
    }
    factionsBox.innerHTML = chips.join("");
  }

  function renderTable() {
    if (!board) return;
    ensureEmblems();
    const activeTotal = board.top.filter(r => !r.off).length;
    if (activeCntEl) activeCntEl.textContent = String(activeTotal);
    if (activeOnlyBtn) {
      activeOnlyBtn.classList.toggle("active", activeOnly);
      activeOnlyBtn.setAttribute("aria-pressed", String(activeOnly));
    }

    const nq = norm(query).trim();
    const list = board.top.filter(row => {
      if (activeOnly && row.off) return false;
      if (faction && row.g !== faction) return false;
      if (nq && !norm(row.n).includes(nq) && !norm(row.g).includes(nq) && !norm(row.rk).includes(nq)) return false;
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const diff = (a[sortKey] - b[sortKey]) * dir;
      return diff || a.r - b.r;
    });

    const totalAch = board.totalAchievements;
    tbody.innerHTML = list
      .map(row => {
        const medal =
          row.r <= 3
            ? '<span class="achp-medal m' + row.r + '" aria-label="' + row.r + ' место">' + row.r + "</span>"
            : '<span class="achp-pos">' + row.r + "</span>";
        const pct = totalAch ? Math.round((row.u / totalAch) * 100) : 0;
        const facCell = row.g
          ? '<span class="achp-fac">' + patchMarkup(row.g, row.col) + esc(row.g) + "</span>"
          : '<span class="achp-fac none">Одиночка</span>';
        return (
          '<tr class="' +
          (row.r <= 3 ? "is-top" + row.r : "") +
          (row.off ? " is-off" : "") +
          '" data-achp-id="' +
          escAttr(row.id) +
          '">' +
          '<td class="c-rank">' +
          medal +
          "</td>" +
          '<td class="c-name"><div class="achp-name-stack"><div class="achp-name-line"><button type="button" class="achp-player" data-pc-open="' +
          escAttr(row.id) +
          '" data-pc-open-tab="achievements">' +
          esc(row.n) +
          "</button>" +
          (row.off ? SLEEP_SVG : "") +
          '</div><span class="achp-mob-sub">' +
          esc(row.g || "Одиночка") +
          " · ур. " +
          row.lv +
          "</span></div></td>" +
          '<td class="c-fac">' +
          facCell +
          "</td>" +
          '<td class="c-lvl"><span class="achp-lvl-pill">' +
          row.lv +
          "</span></td>" +
          '<td class="c-cnt"><div class="achp-cnt-top"><span class="achp-cnt-val">' +
          row.u +
          "/" +
          totalAch +
          '</span><span class="achp-cnt-pct">' +
          pct +
          '%</span></div><span class="achp-cnt-bar" aria-hidden="true"><i style="width:' +
          pct +
          '%"></i></span></td>' +
          '<td class="c-rk">' +
          ZA.rankBadgeHtml(row.rk) +
          "</td>" +
          '<td class="c-pts"><b>' +
          fmt(row.pts) +
          "</b></td>" +
          "</tr>"
        );
      })
      .join("");

    emptyEl.hidden = list.length > 0;
    if (resultsEl) resultsEl.textContent = "Показано: " + list.length + " из " + board.top.length;
    $("achpResetRank").hidden = !query && !faction && !activeOnly && sortKey === "pts" && sortDir === "desc";
    markMe();

    document.querySelectorAll("[data-achp-sort]").forEach(btn => {
      const active = btn.dataset.achpSort === sortKey;
      btn.classList.toggle("active", active);
      btn.classList.toggle("asc", active && sortDir === "asc");
      btn.classList.toggle("desc", active && sortDir === "desc");
      const th = btn.closest("th");
      if (th) th.setAttribute("aria-sort", active ? (sortDir === "asc" ? "ascending" : "descending") : "none");
    });
  }

  function renderCatButtons() {
    if (!ZA || !catBtnsEl) return;
    const counts = {};
    const myCounts = {};
    for (const c of ZA.CATEGORIES) {
      counts[c.key] = 0;
      myCounts[c.key] = 0;
    }
    for (const d of ZA.DEFINITIONS) {
      if (counts[d.category] !== undefined) counts[d.category]++;
      if (meById && meById[d.id] && meById[d.id].status === "unlocked" && myCounts[d.category] !== undefined) {
        myCounts[d.category]++;
      }
    }
    const totalUnlocked = meEval ? meEval.summary.unlocked : 0;
    const html = [
      '<button type="button" class="achp-cat-btn' +
        (catFilter === "all" ? " active" : "") +
        '" data-achp-cat="all" aria-pressed="' +
        (catFilter === "all") +
        '">' +
        (CAT_ICONS.all || "") +
        "<span>Все</span><b>" +
        (meEval ? totalUnlocked + "/" + ZA.DEFINITIONS.length : ZA.DEFINITIONS.length) +
        "</b></button>"
    ];
    for (const c of ZA.CATEGORIES) {
      const act = catFilter === c.key;
      html.push(
        '<button type="button" class="achp-cat-btn' +
          (act ? " active" : "") +
          '" data-achp-cat="' +
          escAttr(c.key) +
          '" aria-pressed="' +
          act +
          '">' +
          (CAT_ICONS[c.key] || "") +
          "<span>" +
          esc(c.label) +
          "</span><b>" +
          (meEval ? myCounts[c.key] + "/" + counts[c.key] : counts[c.key]) +
          "</b></button>"
      );
    }
    catBtnsEl.innerHTML = html.join("");
    /* строка категорий прокручивается вбок: активная всегда на виду, края гаснут по мере прокрутки */
    if (catBtnsEl.scrollWidth > catBtnsEl.clientWidth) {
      const act = catBtnsEl.querySelector(".achp-cat-btn.active"),
        pr = catBtnsEl.getBoundingClientRect();
      if (act && pr.width) {
        const r = act.getBoundingClientRect();
        catBtnsEl.scrollLeft += r.left - pr.left - (pr.width - r.width) / 2;
      }
    }
    updateCatFade();
  }

  /* затухание краёв строки категорий: слева - если пролистано вправо, справа - если есть что листать дальше */
  function updateCatFade() {
    if (!catBtnsEl || typeof catBtnsEl.scrollWidth !== "number") return;
    const max = catBtnsEl.scrollWidth - catBtnsEl.clientWidth;
    catBtnsEl.classList.toggle("fade-l", catBtnsEl.scrollLeft > 2);
    catBtnsEl.classList.toggle("fade-r", max > 2 && catBtnsEl.scrollLeft < max - 2);
  }
  if (catBtnsEl) catBtnsEl.addEventListener("scroll", updateCatFade, { passive: true });
  window.addEventListener("resize", updateCatFade);
  window.addEventListener("load", updateCatFade);

  function renderRarityPills() {
    if (!ZA || !rarePillsEl) return;
    const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (const d of ZA.DEFINITIONS) {
      if (counts[d.rarity] !== undefined) counts[d.rarity]++;
    }
    const cur = rare.value || "all";
    const btns = [
      '<button type="button" class="achp-rpill' +
        (cur === "all" ? " active" : "") +
        '" data-achp-rare="all" aria-pressed="' +
        (cur === "all") +
        '">Любая <b>' +
        ZA.DEFINITIONS.length +
        "</b></button>"
    ];
    for (const r of Object.values(ZA.RARITIES)) {
      const act = cur === r.key;
      btns.push(
        '<button type="button" class="achp-rpill r-' +
          escAttr(r.key) +
          (act ? " active" : "") +
          '" data-achp-rare="' +
          escAttr(r.key) +
          '" style="--rc:' +
          escAttr(r.color) +
          '" aria-pressed="' +
          act +
          '"><i></i>' +
          esc(r.label) +
          " <b>" +
          (counts[r.key] || 0) +
          "</b></button>"
      );
    }
    rarePillsEl.innerHTML = btns.join("");
  }

  function renderMyPills() {
    if (!myPillsEl) return;
    if (!meEval) {
      myPillsEl.hidden = true;
      myPillsEl.innerHTML = "";
      return;
    }
    const s = meEval.summary;
    const defs = [
      { k: "all", lbl: "Все", n: s.total },
      { k: "unlocked", lbl: "Мои ✓", n: s.unlocked },
      { k: "in_progress", lbl: "В процессе", n: s.inProgress },
      { k: "locked", lbl: "Не получены", n: s.locked }
    ];
    myPillsEl.hidden = false;
    myPillsEl.innerHTML = defs
      .map(
        d =>
          '<button type="button" class="achp-mpill' +
          (myFilter === d.k ? " active" : "") +
          '" data-achp-my="' +
          d.k +
          '" aria-pressed="' +
          (myFilter === d.k) +
          '">' +
          d.lbl +
          " <b>" +
          d.n +
          "</b></button>"
      )
      .join("");
  }

  function scarcityTag(cnt, total) {
    if (!total || !cnt) return { text: "Не открыто", cls: "is-zero" };
    const p = (cnt / total) * 100;
    if (p < 0.5) return { text: "Уникальная", cls: "is-ultra" };
    if (p < 3) return { text: "Очень редкая", cls: "is-vrar" };
    if (p < 12) return { text: "Редкая", cls: "is-rar" };
    return { text: "Массовая", cls: "is-mass" };
  }

  function ownerList(it) {
    const ids = board?.owners?.[it.id];
    if (!ids?.length) return "";
    const title = it.ownCount > ids.length ? "Топ-5 владельцев по очкам" : "Все владельцы (" + ids.length + ")";
    return '<details class="achp-owners"><summary>' + title + "</summary></details>";
  }

  /* В закрытом каталоге не создаём сотни скрытых кнопок */
  catGridEl.addEventListener(
    "toggle",
    e => {
      const box = e.target;
      if (!box.matches(".achp-owners[open]") || box.childElementCount > 1) return;
      const key = box.closest("[data-achp-card]").dataset.achpCard;
      const players = board.owners[key]
        .map(
          id =>
            '<button type="button" data-pc-open="' +
            escAttr(id) +
            '" data-pc-open-tab="achievements" data-pc-award="' +
            escAttr(key) +
            '">' +
            "<span>#" +
            fmt(board.ranks[id]) +
            "</span><b>" +
            esc(board.ownerNames[id] || "Сталкер") +
            '</b><i aria-hidden="true">›</i></button>'
        )
        .join("");
      box.insertAdjacentHTML("beforeend", players);
    },
    true
  );

  function renderCardMarkup(it, catLabels, totalPlayers) {
    const isHi = highlightAchId === it.id;
    const w = it.own.pct;
    const myItem = meById ? meById[it.id] : null;
    const myCls = myItem ? " my-" + myItem.status : "";
    const myBadge =
      myItem && myItem.status === "unlocked"
        ? '<span class="achp-my-tag is-done">✓ Открыто</span>'
        : myItem && myItem.status === "in_progress"
          ? '<span class="achp-my-tag is-prog">' + myItem.pct + "%</span>"
          : "";

    const myProgLine =
      myItem && myItem.status === "in_progress" && myItem.kind === "numeric"
        ? '<div class="achp-my-prog"><div class="achp-my-bar" aria-hidden="true"><i style="width:' +
          myItem.pct +
          '%"></i></div><span>Ваш прогресс: ' +
          fmt(myItem.current) +
          " / " +
          fmt(myItem.target) +
          (myItem.unit ? " " + esc(myItem.unit) : "") +
          "</span></div>"
        : "";

    const scTag = totalPlayers > 0 ? scarcityTag(it.ownCount, totalPlayers) : null;
    const ownBlock =
      totalPlayers > 0
        ? !it.ownCount
          ? '<div class="pc-ach-own"><div class="pc-ach-own-row"><span>Пока никто не получил</span><span class="achp-sc-tag is-zero">0%</span></div></div>'
          : '<div class="pc-ach-own has-bar">' +
            '<div class="pc-ach-own-row"><span>Есть у <b>' +
            esc(it.own.label) +
            '</b></span><span class="achp-sc-tag ' +
            scTag.cls +
            '">' +
            scTag.text +
            "</span></div>" +
            '<div class="pc-ach-own-bar" aria-hidden="true"><i style="width:' +
            Math.max(1.2, w).toFixed(2) +
            '%"></i></div>' +
            "</div>"
        : '<div class="pc-ach-own">' +
          (!problem.hidden || board ? "Нет статистики" : "Загружаем статистику...") +
          "</div>";

    return (
      '<li class="pc-ach-card st-unlocked r-' +
      escAttr(it.rarity) +
      myCls +
      (isHi ? " is-highlight" : "") +
      '" style="--ac:' +
      escAttr(it.color) +
      ";--abg:" +
      escAttr(it.bg) +
      '" tabindex="-1" data-achp-card="' +
      escAttr(it.id) +
      '">' +
      '<div class="pc-ach-main">' +
      ZA.badgeHtml(it, { zoomable: true }) +
      '<div class="pc-ach-info">' +
      '<div class="pc-ach-top">' +
      '<h3 class="pc-ach-name">' +
      esc(it.name) +
      "</h3>" +
      '<span class="pc-ach-pts" title="Очки за достижение">+' +
      fmt(it.points) +
      "</span>" +
      "</div>" +
      '<p class="pc-ach-desc">' +
      esc(it.desc) +
      "</p>" +
      myProgLine +
      '<div class="pc-ach-meta">' +
      '<span class="pc-ach-rar">' +
      esc(it.rarityLabel) +
      "</span>" +
      '<span aria-hidden="true">·</span>' +
      "<span>" +
      esc(catLabels[it.category] || it.category) +
      "</span>" +
      myBadge +
      "</div>" +
      "</div>" +
      "</div>" +
      ownBlock +
      ownerList(it) +
      "</li>"
    );
  }

  function renderCatalog() {
    if (!ZA || !catGridEl) return;
    renderCatButtons();
    renderRarityPills();
    renderMyPills();

    const catLabels = Object.fromEntries(ZA.CATEGORIES.map(c => [c.key, c.label]));
    const stats = (board && board.stats) || {};
    const totalPlayers = (board && board.totalPlayers) || 0;

    const rawFind = norm(find.value).trim();
    const words = rawFind ? rawFind.split(/\s+/) : [];
    const items = ZA.DEFINITIONS.filter(d => {
      if (catFilter !== "all" && d.category !== catFilter) return false;
      if (rare.value !== "all" && d.rarity !== rare.value) return false;
      if (meById && myFilter !== "all") {
        const st = meById[d.id] ? meById[d.id].status : "locked";
        if (st !== myFilter) return false;
      }
      if (words.length) {
        const hay = norm(d.name + " " + d.desc + " " + (catLabels[d.category] || "") + " " + d.target);
        if (!words.every(w => hay.includes(w))) return false;
      }
      return true;
    }).map((d, idx) => {
      const r = (ZA.RARITIES && (ZA.RARITIES[d.rarity] || ZA.RARITIES.common)) || {
        color: "#8ea8be",
        bg: "#13202c",
        label: ""
      };
      const cnt = Number(stats[d.id]) || 0;
      const own = ZA.formatOwnership(cnt, totalPlayers);
      return {
        ...d,
        idx,
        status: "unlocked",
        color: r.color,
        bg: r.bg,
        rarityLabel: r.label,
        ownCount: cnt,
        own
      };
    });

    $("achpFound").textContent = "Найдено наград: " + items.length + " из " + ZA.DEFINITIONS.length;
    $("achpNoMatch").hidden = !!items.length;
    $("achpReset").hidden =
      !find.value && rare.value === "all" && catFilter === "all" && myFilter === "all" && catSort === "default";

    if (catSort === "rare" && board) {
      items.sort((a, b) => a.ownCount - b.ownCount || b.points - a.points || a.idx - b.idx);
    } else if (catSort === "common") {
      items.sort((a, b) => b.ownCount - a.ownCount || b.points - a.points || a.idx - b.idx);
    } else if (catSort === "points") {
      items.sort((a, b) => b.points - a.points || a.ownCount - b.ownCount || a.idx - b.idx);
    }

    lastCatalogItems = items.map(it => {
      const myItem = meById ? meById[it.id] : null;
      return myItem
        ? { ...it, status: myItem.status, current: myItem.current, pct: myItem.pct, bestRank: myItem.bestRank }
        : it;
    });

    const useGroupHeaders = catSort === "default" && catFilter === "all" && items.length > 0;
    if (useGroupHeaders) {
      const byCat = new Map();
      for (const it of items) {
        if (!byCat.has(it.category)) byCat.set(it.category, []);
        byCat.get(it.category).push(it);
      }
      const chunks = [];
      for (const c of ZA.CATEGORIES) {
        const list = byCat.get(c.key);
        if (!list || !list.length) continue;
        const ptsSum = list.reduce((s, x) => s + x.points, 0);
        chunks.push(
          '<li class="achp-cat-sep">' +
            '<span class="achp-cat-sep-title">' +
            (CAT_ICONS[c.key] || "") +
            "<span>" +
            esc(c.label) +
            "</span></span>" +
            '<span class="achp-cat-sep-meta">' +
            list.length +
            " наград · " +
            fmt(ptsSum) +
            " очк.</span>" +
            "</li>"
        );
        for (const it of list) chunks.push(renderCardMarkup(it, catLabels, totalPlayers));
      }
      catGridEl.innerHTML = chunks.join("");
    } else {
      catGridEl.innerHTML = items.map(it => renderCardMarkup(it, catLabels, totalPlayers)).join("");
    }
  }

  function renderRankLadder() {
    const box = $("achpRanks");
    if (!box || !ZA) return;
    const dist = (board && board.rankDistribution) || {};
    const total = (board && board.totalPlayers) || 0;
    const mine = meEval?.summary;
    const list = ZA.MILESTONES.slice().reverse();

    box.innerHTML = list
      .map((r, idx) => {
        const cnt = Number(dist[r.title]) || 0;
        const isMine = mine?.rankTitle === r.title;
        const share = total > 0 ? ZA.formatOwnership(cnt, total).pctText : "";
        let description = r.desc;
        if (isMine) {
          const next = mine.nextRank;
          description =
            `У вас ${fmt(mine.earnedPoints)} очк. ` +
            (next ? `До звания «${next.title}» ещё ${fmt(next.remaining)} очк.` : "Вы достигли высшего звания.");
        }
        return (
          '<div class="achp-rank-step ' +
          r.cls +
          (isMine ? " is-mine" : "") +
          '">' +
          '<div class="achp-rank-step-top">' +
          '<span class="achp-rank-num">' +
          (idx + 1) +
          "</span>" +
          '<span class="achp-rank-pts">' +
          (r.points ? "от " + fmt(r.points) + " очк." : "Старт") +
          "</span>" +
          (isMine ? '<span class="achp-rank-you">Ваше звание</span>' : "") +
          "</div>" +
          "<h3>" +
          esc(r.title) +
          "</h3>" +
          "<p>" +
          esc(description) +
          "</p>" +
          (total > 0
            ? '<div class="achp-rank-foot"><span>' +
              (cnt ? stalkers(cnt) : "Пока никто не достиг") +
              "</span><b>" +
              esc(share) +
              "</b></div>"
            : "") +
          "</div>"
        );
      })
      .join("");
  }

  /* события */
  document.addEventListener("click", e => {
    const zBtn = e.target.closest("#achpCatGrid [data-ach-zoom]");
    if (zBtn && ZA && typeof ZA.openBadgeModal === "function") {
      const id = zBtn.dataset.achZoom;
      const item = lastCatalogItems.find(x => x.id === id);
      if (item) {
        const me = window.ZonePlayers?.getMe();
        ZA.openBadgeModal(item, {
          list: lastCatalogItems,
          board,
          playerName: meEval && me ? me.n : "",
          trigger: zBtn
        });
      }
      return;
    }
    const vBtn = e.target.closest("[data-achp-view]");
    if (vBtn) {
      setView(vBtn.dataset.achpView);
      if (vBtn.classList.contains("achp-ghost-btn")) {
        const panel = document.querySelector(".achp-panel");
        if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }
    const jumpBtn = e.target.closest("[data-achp-jump]");
    if (jumpBtn) {
      const id = jumpBtn.dataset.achpJump;
      resetCatalog();
      highlightAchId = id;
      setView("catalog");
      const card = catGridEl && catGridEl.querySelector('[data-achp-card="' + id.replace(/"/g, '\\"') + '"]');
      if (card) {
        card.focus({ preventScroll: true });
        card.scrollIntoView({ block: "center" });
      }
      return;
    }
    const fBtn = e.target.closest("[data-achp-fac]");
    if (fBtn) {
      faction = fBtn.dataset.achpFac || "";
      markFilter(factionsBox, fBtn);
      renderTable();
      return;
    }
    const sBtn = e.target.closest("[data-achp-sort]");
    if (sBtn) {
      const nextKey = sBtn.dataset.achpSort;
      if (sortKey === nextKey) sortDir = sortDir === "desc" ? "asc" : "desc";
      else {
        sortKey = nextKey;
        sortDir = "desc";
      }
      renderTable();
      return;
    }
    const cBtn = e.target.closest("[data-achp-cat]");
    if (cBtn) {
      catFilter = cBtn.dataset.achpCat || "all";
      highlightAchId = null;
      renderCatalog();
      return;
    }
    const rBtn = e.target.closest("[data-achp-rare]");
    if (rBtn) {
      rare.value = rBtn.dataset.achpRare || "all";
      highlightAchId = null;
      renderCatalog();
      return;
    }
    const mBtn = e.target.closest("[data-achp-my]");
    if (mBtn) {
      myFilter = mBtn.dataset.achpMy || "all";
      highlightAchId = null;
      renderCatalog();
      return;
    }
    /* клик по любой ячейке строки открывает карточку на вкладке «Достижения» */
    const tr = e.target.closest("#achpTbody tr");
    if (tr && !e.target.closest("a, button, input")) {
      const sel = window.getSelection && window.getSelection();
      if (sel && String(sel).trim()) return;
      const btn = tr.querySelector("[data-pc-open]");
      if (btn) btn.click();
    }
  });

  if (activeOnlyBtn) {
    activeOnlyBtn.addEventListener("click", () => {
      activeOnly = !activeOnly;
      renderTable();
    });
  }
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      query = searchInput.value;
      renderTable();
    });
  }
  if (catSortEl) {
    catSortEl.addEventListener("change", () => {
      catSort = catSortEl.value || "default";
      renderCatalog();
    });
  }

  function markFilter(box, target) {
    if (!box) return;
    for (const b of box.querySelectorAll("button")) {
      b.classList.toggle("active", b === target);
      b.setAttribute("aria-pressed", String(b === target));
    }
  }
  function resetCatalog() {
    find.value = "";
    rare.value = catFilter = myFilter = "all";
    catSort = catSortEl.value = "default";
    highlightAchId = null;
  }
  $("achpReset").onclick = () => {
    resetCatalog();
    renderCatalog();
    find.focus();
  };
  $("achpResetRank").onclick = () => {
    query = searchInput.value = faction = "";
    activeOnly = false;
    sortKey = "pts";
    sortDir = "desc";
    if (factionsBox && factionsBox.firstElementChild) markFilter(factionsBox, factionsBox.firstElementChild);
    renderTable();
    searchInput.focus();
  };

  for (const r of Object.values(ZA.RARITIES)) rare.add(new Option(r.label, r.key));
  rare.onchange = renderCatalog;
  let task;
  find.oninput = () => {
    cancelAnimationFrame(task);
    task = requestAnimationFrame(renderCatalog);
  };

  tabRank.parentNode.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const order = VIEW_TABS.map(t => t.key);
    const idx = order.indexOf(view);
    const nextIdx =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? order.length - 1
          : e.key === "ArrowRight"
            ? (idx + 1) % order.length
            : (idx - 1 + order.length) % order.length;
    setView(order[nextIdx]);
    VIEW_TABS[nextIdx].tab.focus();
  });

  function loadMeDetails(me) {
    if (!me || !me.id || !window.ZonePlayers || typeof window.ZonePlayers.loadPlayer !== "function") {
      meEval = null;
      meEvalId = null;
      meById = null;
      return;
    }
    if (meEvalId === me.id && meEval) return;
    meEvalId = me.id;
    Promise.all([window.ZonePlayers.load(), window.ZonePlayers.loadPlayer(me.id)])
      .then(([allData, player]) => {
        if (!player || meEvalId !== me.id) return;
        const ev = ZA.evaluate(player, {
          metrics: allData.metrics,
          bosses: allData.bosses,
          dates: allData.dates,
          leaderInfo: board.leaders?.[me.id]
        });
        meEval = ev;
        meById = Object.fromEntries(ev.items.map(it => [it.id, it]));
        markMe();
        if (view === "catalog") renderCatalog();
        else if (view === "guide") renderRankLadder();
      })
      .catch(() => {});
  }

  function markMe() {
    const me = window.ZonePlayers?.getMe();
    const btn = $("achpMe");
    const heroFind = $("achpHeroFind");
    const pos = board?.ranks?.[me?.id];
    btn.hidden = !pos;
    if (heroFind) heroFind.hidden = !!pos;
    for (const row of tbody.rows) row.classList.toggle("achp-mine", !!pos && row.dataset.achpId === me.id);
    if (!pos || meEvalId !== me.id) {
      meEval = null;
      meEvalId = null;
      meById = null;
    }
    if (!pos) return;
    btn.dataset.pcOpen = me.id;
    const extra = meEval
      ? " · " + fmt(meEval.summary.earnedPoints) + " очк. · " + meEval.summary.unlocked + "/" + meEval.summary.total
      : "";
    btn.innerHTML =
      '<span class="achp-me-rank">#' +
      fmt(pos) +
      '</span><span class="achp-me-info"><b>' +
      esc(me.n) +
      "</b><small>" +
      esc((meEval ? meEval.summary.rankTitle : "Ваши награды") + extra) +
      '</small></span><span class="achp-me-go" aria-hidden="true">›</span>';
    loadMeDetails(me);
  }
  document.addEventListener("zone:me", () => {
    markMe();
    if (view === "guide") renderRankLadder();
    else if (view === "catalog") renderCatalog();
  });

  async function load() {
    const retry = $("achpRetry");
    retry.disabled = true;
    try {
      board = await ZA.loadBoard(ver);
      problem.hidden = true;
      totalCntEl.textContent = board.totalAchievements;
      const date = ver ? new Date(+ver).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" }) : "";
      $("achpMeta").textContent =
        stalkers(board.totalPlayers) +
        " · " +
        board.totalAchievements +
        " награды · " +
        fmt(board.maxPoints) +
        " очк. в каталоге" +
        (date ? " · " + date : "");
      renderFactions();
      renderTable();
      renderRankLadder();
    } catch {
      problem.hidden = false;
    }
    retry.disabled = false;
    searchInput.disabled = !board;
    if (activeOnlyBtn) activeOnlyBtn.disabled = !board;
    for (const btn of document.querySelectorAll("[data-achp-sort]")) btn.disabled = !board;
    if (view === "catalog") renderCatalog();
  }
  $("achpRetry").onclick = load;
  renderRankLadder();
  load();
})();
