/* Сравнение двух игроков (compare.html): два «Личных дела» рядом по всем семи рейтингам и уровню. */
(function () {
  "use strict";
  const ZP = window.ZonePlayers;
  const ZA = window.ZoneAchievements;
  const root = document.getElementById("vsRoot");
  if (!ZP || !root) return;
  const { TABS, esc, fmt } = ZP;
  const SIDES = ["a", "b"];
  const params = new URLSearchParams(location.search);
  const ids = { a: params.get("a") || null, b: params.get("b") || null };
  let data = null;
  /* демо-сравнение: пока в адресе нет игроков, показываем лидеров рейтинга №1 и №2 с плашкой «Пример» */
  let demo = false,
    demoPair = null;
  const isDemo = () => !!demo && !!demoPair && ids.a === demoPair[0] && ids.b === demoPair[1];

  const ICON = {
    swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14M14.5 4.5 18 8l-3.5 3.5"/><path d="M20 16H6M9.5 12.5 6 16l3.5 3.5"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
    me: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/><path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  /* оболочка: два поля выбора и кнопки */
  root.innerHTML =
    '<div class="vs-pickers">' +
    SIDES.map(
      (s, i) =>
        '<div class="vs-pick vs-pick-' +
        s +
        '"><label for="vsInput' +
        s +
        '">Игрок ' +
        (i + 1) +
        '</label><div class="vs-pick-in"><input id="vsInput' +
        s +
        '" type="search" name="vsPlayer' +
        s +
        '" placeholder="Ник игрока…" autocomplete="off" spellcheck="false"></div></div>' +
        (i === 0
          ? '<button type="button" class="mp-ic vs-swap" id="vsSwap" title="Поменять местами" aria-label="Поменять игроков местами">' +
            ICON.swap +
            "</button>"
          : "")
    ).join("") +
    "</div>" +
    '<div class="vs-tools" id="vsTools"></div>' +
    '<div class="vs-body" id="vsBody"><div class="vs-empty"><i class="vs-spin"></i>Устанавливаем связь с сетью сталкеров…</div></div>';
  SIDES.forEach(s => {
    const inp = document.getElementById("vsInput" + s);
    ZP.picker(inp, m => {
      if (!m.id) return;
      ids[s] = m.id;
      demo = false;
      update();
    });
    inp.addEventListener("focus", () => {
      if (inp.value) inp.select();
    });
  });
  document.getElementById("vsSwap").addEventListener("click", () => {
    [ids.a, ids.b] = [ids.b, ids.a];
    demo = false;
    update();
  });

  function syncUrl() {
    const q = new URLSearchParams();
    SIDES.forEach(s => ids[s] && q.set(s, ids[s]));
    const qs = q.toString();
    /* пример лидеров живёт без параметров: ссылка на /compare всегда открывает его заново */
    const query = isDemo() ? "" : qs ? "?" + qs : "";
    history.replaceState(null, "", location.pathname + query + location.hash);
  }
  /* в поле видно выбранного игрока: по ссылке, после выбора и после обмена местами */
  function syncInputs() {
    if (!data) return;
    SIDES.forEach(s => {
      const inp = document.getElementById("vsInput" + s),
        p = ids[s] && data.players[ids[s]];
      if (inp) inp.value = p ? p.n : "";
    });
  }
  function update() {
    syncUrl();
    syncInputs();
    draw();
  }

  /* расчёты как в карточке игрока (player-card.js) */
  function valueAt(p, mi, di) {
    let v = null;
    for (const pt of p.s) {
      if (pt[0] > di) break;
      const x = pt[2 + mi];
      if (x !== null && x !== undefined) v = x;
    }
    return v;
  }
  /* показатели: семь рейтингов в порядке вкладок Топ-100 и уровень (mi = -1) */
  function rowsMeta() {
    return TABS.filter(t => data.metrics.includes(t.key))
      .map(t => ({ key: t.key, label: t.label, accent: t.accent, mi: data.metrics.indexOf(t.key) }))
      .concat({ key: "level", label: "Уровень", accent: "#e7f0f8", mi: -1 });
  }
  const valOf = (p, mi) => (mi < 0 ? p.l : p.v[mi] || 0);
  /* прирост с прошлого обновления рейтинга */
  function deltaOf(p, mi) {
    const bi = data.dates.length - 2;
    if (bi < 0) return null;
    const was = valueAt(p, mi, bi);
    return was === null ? null : valOf(p, mi) - was;
  }

  /* шапка «Личного дела» (разметка и стили - как в карточке игрока) */
  function headMarkup(id, p, mine) {
    const color = ZP.factionColor(p.g),
      emb = p.g && window.__factionEmblem ? window.__factionEmblem(p.g) : null,
      bgSuffix = window.matchMedia && matchMedia("(max-width: 760px)").matches ? "-m" : "-1280";
    const style = emb
      ? ' style="--f:' + esc(color) + ";--bg:url(/assets/bg-" + emb.key + bgSuffix + '.webp)"'
      : ' style="--f:' + esc(color) + '"';
    const row = (k, v) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>";
    return (
      '<header class="pc-head vs-head' +
      (emb ? " has-bg" : "") +
      '"' +
      style +
      '><div class="pc-head-strip"><span>Личное дело <b><span class="pc-no">№</span>' +
      esc(String(id).padStart(6, "0")) +
      '</b></span><span class="pc-signal' +
      (p.off ? " off" : "") +
      '"><i></i><span>' +
      (p.off ? "Сигнал потерян" : "Сигнал активен") +
      "</span></span></div>" +
      '<div class="pc-head-main"><div class="pc-patch">' +
      ZP.patchSvg(p.g, color, p.n) +
      '</div><div class="pc-head-text"><span class="pc-callsign">Позывной' +
      (mine ? ' <em class="vs-you">вы</em>' : "") +
      '</span><h2><a href="/p/' +
      encodeURIComponent(id) +
      '" title="Открыть карточку игрока">' +
      esc(p.n) +
      '</a></h2><dl class="pc-dossier">' +
      row(
        "Группировка",
        '<span class="pc-faction">' +
          (window.__factionPatch ? window.__factionPatch(p.g, color, "pc-fac-emb") : "") +
          (p.g ? esc(p.g) : "Одиночка") +
          "</span>"
      ) +
      (ZA ? row("Звание", ZA.rankBadgeHtml(ZA.evaluate(p, data).summary.rankTitle)) : "") +
      (p.z ? row("В Зоне", esc(p.z)) : "") +
      "</dl></div></div></header>"
    );
  }
  function topPicks(n) {
    if (!data) return [];
    const mi = data.metrics.indexOf("reputation");
    const rank = p => (p && p.r && p.r[mi] ? p.r[mi] : 1e9);
    return Object.entries(data.players)
      .filter(([, p]) => p && p.v)
      .sort((a, b) => rank(a[1]) - rank(b[1]) || (b[1].v[mi] || 0) - (a[1].v[mi] || 0))
      .slice(0, n)
      .map(([id, p]) => ({ id: id, n: p.n }));
  }
  function emptyCard(side) {
    const me = ZP.getMe(),
      other = ids[side === "a" ? "b" : "a"],
      picks = topPicks(3).filter(x => x.id !== other && x.id !== ids[side]);
    return (
      '<article class="vs-card vs-card-' +
      side +
      ' vs-card-empty"><div class="vs-placeholder"><b>Игрок ' +
      (side === "a" ? 1 : 2) +
      "</b><p>Выберите игрока в поле выше или возьмите из топа</p>" +
      (picks.length
        ? '<div class="vs-quick"><span>Быстрый выбор</span>' +
          picks
            .map(
              x =>
                '<button type="button" data-vs-pick="' +
                side +
                '" data-vs-id="' +
                esc(x.id) +
                '">' +
                esc(x.n) +
                "</button>"
            )
            .join("") +
          "</div>"
        : "") +
      (me && me.id && me.id !== other
        ? '<button type="button" class="mp-btn ghost" data-vs-me="' + side + '">' + ICON.me + "Подставить меня</button>"
        : "") +
      "</div></article>"
    );
  }

  let drawGen = 0;
  function draw() {
    const body = document.getElementById("vsBody"),
      tools = document.getElementById("vsTools");
    if (!data) return;
    SIDES.forEach(s => {
      if (ids[s] && !data.players[ids[s]]) ids[s] = null;
    });
    const needShard = SIDES.filter(
      s => ids[s] && (!Array.isArray(data.players[ids[s]].s) || !Array.isArray(data.dates))
    );
    if (needShard.length && typeof ZP.loadPlayer === "function") {
      const g = ++drawGen;
      body.innerHTML = '<div class="vs-empty"><i class="vs-spin"></i>Загружаем данные выбранных сталкеров…</div>';
      Promise.all(needShard.map(s => ZP.loadPlayer(ids[s])))
        .then(() => {
          if (g === drawGen) draw();
        })
        .catch(() => {
          if (g === drawGen)
            body.innerHTML =
              '<div class="vs-empty">Не удалось загрузить историю игроков. Проверьте соединение и обновите страницу.</div>';
        });
      return;
    }
    const me = ZP.getMe();
    const P = { a: ids.a && data.players[ids.a], b: ids.b && data.players[ids.b] };
    document.title = P.a && P.b ? P.a.n + " vs " + P.b.n + " - Сердце Зоны" : "Сердце Зоны - Сравнение игроков";
    const meta = rowsMeta();
    const score = { a: 0, b: 0 };
    const rows = { a: [], b: [] };
    meta.forEach(m => {
      const v = { a: P.a ? valOf(P.a, m.mi) : null, b: P.b ? valOf(P.b, m.mi) : null };
      const both = P.a && P.b;
      const win = both && v.a !== v.b ? (v.a > v.b ? "a" : "b") : null;
      if (win && m.mi >= 0) score[win]++;
      const max = Math.max(v.a || 0, v.b || 0) || 1;
      SIDES.forEach(s => {
        if (!P[s]) return;
        const o = s === "a" ? "b" : "a",
          rank = m.mi >= 0 ? P[s].r[m.mi] : null,
          d = deltaOf(P[s], m.mi),
          diff = both ? v[s] - v[o] : 0;
        rows[s].push(
          '<li class="vs-row' +
            (win === s ? " win" : win ? " lose" : both ? " tie" : "") +
            '" style="--c:' +
            m.accent +
            ";--w:" +
            ((v[s] / max) * 100).toFixed(1) +
            '%"><span class="vs-lbl">' +
            esc(m.label) +
            "</span>" +
            (rank
              ? '<span class="vs-rank' +
                (rank <= 3 ? " m" + rank : rank <= 100 ? " top" : "") +
                '" title="Место в рейтинге">#' +
                fmt(rank) +
                "</span>"
              : m.mi >= 0
                ? '<span class="vs-rank none" title="Нет в рейтинге">-</span>'
                : "") +
            '<b class="vs-val">' +
            fmt(v[s]) +
            "</b>" +
            '<span class="vs-sub">' +
            (win === s
              ? '<span class="vs-win" title="Лучший результат"><i aria-hidden="true">✓</i> лучше</span>'
              : "") +
            (win === s ? '<span class="vs-diff">+' + fmt(diff) + "</span>" : "") +
            (d
              ? '<span class="vs-delta ' +
                (d > 0 ? "up" : "down") +
                '" title="С прошлого обновления">' +
                (d > 0 ? "▲ " : "▼ ") +
                fmt(Math.abs(d)) +
                "</span>"
              : "") +
            '</span><i class="vs-bar" aria-hidden="true"></i></li>'
        );
      });
    });
    const card = s =>
      P[s]
        ? '<article class="vs-card vs-card-' +
          s +
          '" aria-label="' +
          esc(P[s].n) +
          '">' +
          headMarkup(ids[s], P[s], !!me && me.id === ids[s]) +
          '<ul class="vs-rows">' +
          rows[s].join("") +
          "</ul></article>"
        : emptyCard(s);
    const both = P.a && P.b;
    const total = meta.filter(m => m.mi >= 0).length;
    body.innerHTML =
      (isDemo()
        ? '<div class="vs-demo" role="note"><span class="vs-demo-tag">Пример: лидеры рейтинга</span>' +
          '<span class="vs-demo-text">Так выглядит сравнение двух сталкеров - выберите в полях выше своих.</span>' +
          '<button type="button" class="mp-btn" id="vsOther">' +
          ICON.swap +
          "Сравнить других</button></div>"
        : "") +
      (both
        ? '<div class="vs-score" role="status"><span class="vs-score-n vs-a' +
          (score.a > score.b ? " lead" : "") +
          '">' +
          esc(P.a.n) +
          '</span><b><span class="' +
          (score.a > score.b ? "lead" : "") +
          '">' +
          score.a +
          '</span><i>:</i><span class="' +
          (score.b > score.a ? "lead" : "") +
          '">' +
          score.b +
          '</span></b><span class="vs-score-n vs-b' +
          (score.b > score.a ? " lead" : "") +
          '">' +
          esc(P.b.n) +
          "</span><small>Перевес в рейтингах из " +
          total +
          (total - score.a - score.b ? ", поровну - " + (total - score.a - score.b) : "") +
          "</small></div>"
        : "") +
      '<div class="vs-cards">' +
      card("a") +
      card("b") +
      "</div>" +
      '<p class="vs-note">Место - среди всех игроков, ▲▼ - изменение с прошлого обновления рейтинга (' +
      esc(data.updated || "") +
      " МСК), +N у лучшего - насколько больше, чем у соперника.</p>";
    tools.innerHTML =
      (both
        ? '<button type="button" class="mp-btn" id="vsShare">' + ICON.link + "Скопировать ссылку на сравнение</button>"
        : "") +
      (!isDemo() && (ids.a || ids.b)
        ? '<button type="button" class="mp-btn ghost" id="vsClear">' + ICON.x + "Очистить</button>"
        : "");
  }

  /* кнопки */
  root.addEventListener("click", e => {
    const qp = e.target.closest("[data-vs-pick]");
    if (qp) {
      ids[qp.dataset.vsPick] = qp.dataset.vsId;
      update();
      return;
    }
    const m = e.target.closest("[data-vs-me]");
    if (m) {
      const me = ZP.getMe();
      if (me && me.id) ids[m.dataset.vsMe] = me.id;
      update();
      return;
    }
    if (e.target.closest("#vsClear") || e.target.closest("#vsOther")) {
      demo = false;
      demoPair = null;
      ids.a = ids.b = null;
      update();
      document.getElementById("vsInputa").focus();
      return;
    }
    const sh = e.target.closest("#vsShare");
    if (sh) {
      const url = location.href,
        done = ok => {
          sh.classList.toggle("ok", ok);
          sh.lastChild.textContent = ok ? "Ссылка скопирована" : "Скопируйте адрес из строки браузера";
          setTimeout(() => {
            sh.classList.remove("ok");
            sh.lastChild.textContent = "Скопировать ссылку на сравнение";
          }, 1800);
        };
      if (navigator.share && window.matchMedia && matchMedia("(pointer:coarse)").matches)
        navigator.share({ title: document.title, url }).catch(() => {});
      else if (navigator.clipboard && window.isSecureContext)
        navigator.clipboard.writeText(url).then(
          () => done(true),
          () => done(false)
        );
      else done(false);
    }
  });

  ZP.load()
    .then(d => {
      data = d;
      /* без параметров в адресе - сразу показываем пример: лидеры рейтинга №1 и №2 */
      if (!ids.a && !ids.b) {
        const top = topPicks(2);
        if (top.length === 2) {
          ids.a = top[0].id;
          ids.b = top[1].id;
          demo = true;
          demoPair = [ids.a, ids.b];
        } else {
          const me = ZP.getMe();
          if (me && me.id && d.players[me.id]) ids.a = me.id;
        }
      }
      update();
    })
    .catch(() => {
      document.getElementById("vsBody").innerHTML =
        '<div class="vs-empty">Не удалось загрузить карточки игроков. Проверьте соединение и обновите страницу.</div>';
    });
})();
