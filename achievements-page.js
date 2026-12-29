/* Страница «Достижения» (/achievements), три вкладки: награды (лестницами или по редкости), рейтинг по очкам, звания.
   Строки рейтинга build.js кладёт сразу в HTML (build-achievements.js, renderTopRows), здесь их только фильтруем. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const main = $("main"),
    ladders = $("achpLadders");
  const ZA = window.ZoneAchievements,
    ZP = window.ZonePlayers;
  if (!main || !ladders || !ZA || !ZP) return;

  const ver = main.dataset.history || "";
  const VISIBLE = 20;
  const TITLE = Object.fromEntries(ZA.DEFINITIONS.map(d => [d.id, d]));
  const TRACK_OF = {};
  for (const t of ZA.TRACKS) for (const id of t.ids) TRACK_OF[id] = t;
  const mskYear = ms => new Date(ms).toLocaleDateString("ru-RU", { year: "numeric", timeZone: "Europe/Moscow" });
  const thisYear = mskYear(ver ? Number(ver) : Date.now());
  const awards = n => fmt(n) + " " + ZA.awardWord(n);

  let board = null,
    me = null, // { id, n } - отметка «Это я»
    mine = null, // { sum, items: [], by: { id: награда } }
    cat = "path",
    sort = "goals", // goals - лестницами, rare и common - по редкости
    query = "",
    showAll = false;

  const has = id => Boolean(mine) && mine.by[id].status === "unlocked";

  /* ── Лестницы ── */
  function ownText(id) {
    if (!board) return "";
    const own = ZA.formatOwnership(board.stats[id], board.totalPlayers);
    return !own.count ? "ни у кого" : own.pct < 0.1 ? "у " + fmt(own.count) : own.pctText;
  }
  function gotText(id) {
    const day = mine.by[id].day;
    return day === null ? "есть" : ZA.dayShort(day, thisYear);
  }

  function ladder(track, hits) {
    const next = mine && track.ids.find(id => !has(id));
    const nextIt = next && mine.by[next];
    let about = "";
    if (mine) {
      const left = next && ZA.leftText(nextIt).replace(/ (?=\d)/g, "\u00a0");
      about =
        `<span>${track.ids.filter(has).length} из ${track.ids.length}</span>` +
        `<span>${next ? `Дальше «${esc(TITLE[next].name)}»${left ? ": " + esc(left) : ""}` : "Лестница пройдена"}</span>`;
    }
    const steps = track.ids
      .map((id, i) => {
        const got = has(id),
          isNext = id === next;
        const note = !mine ? ownText(id) : got ? gotText(id) : isNext && nextIt.pct ? nextIt.pct + "%" : "";
        const cls = ["achp-step"];
        if (got) cls.push("is-got");
        if (isNext) cls.push("is-next");
        if (mine && !got && !isNext) cls.push("is-far");
        if (hits && hits.has(id) && !track.ids.every(x => hits.has(x))) cls.push("is-hit");
        return (
          (i
            ? `<i class="achp-link" aria-hidden="true"><i style="width:${got ? 100 : isNext ? nextIt.pct : 0}%"></i></i>`
            : "") +
          `<button type="button" class="${cls.join(" ")}" data-achp-id="${id}" title="${esc(TITLE[id].name + ": " + TITLE[id].desc)}" aria-label="${esc(TITLE[id].name + ". " + TITLE[id].desc + (note ? ". " + note : ""))}">` +
          `${ZA.badgeHtml(TITLE[id], 70, mine && !got)}<b>${esc(ZA.stepLabel(TITLE[id]))}</b><small>${esc(note)}</small></button>`
        );
      })
      .join("");
    return `<div class="achp-ladder"><div class="achp-about"><h3>${esc(track.name)}</h3>${about}</div><div class="achp-steps">${steps}</div></div>`;
  }

  function single(def) {
    const it = mine && mine.by[def.id],
      got = has(def.id);
    const note = got
      ? gotText(def.id)
      : it && it.current > 0 && ZA.leftText(it)
        ? ZA.leftText(it)
        : !board
          ? ""
          : board.stats[def.id]
            ? (mine ? "нет, есть у " : "есть у ") + ownText(def.id).replace(/^у /, "")
            : "ни у кого";
    return (
      `<button type="button" class="${got ? "achp-one is-got" : "achp-one"}" data-achp-id="${def.id}">` +
      `${ZA.badgeHtml(def, 62, mine && !got)}<span><b>${esc(def.name)}</b><small>${esc(def.desc)}</small></span><span class="achp-note">${esc(note)}</span></button>`
    );
  }

  /* ── По редкости ── */
  const SHORT = 10; // в общем списке показываем начало каждого уровня, остальное по кнопке
  const opened = new Set();
  function rareOne(def) {
    const got = has(def.id);
    return (
      `<button type="button" class="${got ? "achp-one is-got" : "achp-one"}" data-achp-id="${def.id}">` +
      `${ZA.badgeHtml(def, 62, mine && !got)}<span><b>${esc(def.name)}</b><small>${esc(def.desc)}</small></span>` +
      `<span class="achp-note"><b>${esc(ownText(def.id))}</b>${got ? esc(gotText(def.id)) : ""}</span></button>`
    );
  }
  function rarityList(defs) {
    return ZA.byRarity(defs, board && board.stats, sort === "common")
      .map(g => {
        const cut = cat === "all" && !query && !opened.has(g.key) && g.items.length > SHORT + 2;
        return (
          `<h3 class="achp-h achp-rar" style="--rar:${g.color}">${g.title}<span>${awards(g.items.length)}${mine ? ", у вас " + g.items.filter(d => has(d.id)).length : ""}</span></h3>` +
          `<div class="achp-ones">${(cut ? g.items.slice(0, SHORT) : g.items).map(rareOne).join("")}</div>` +
          (cut
            ? `<button type="button" class="achp-more" data-achp-open="${g.key}">Показать все ${g.items.length}</button>`
            : "")
        );
      })
      .join("");
  }

  const singles = (list, title) =>
    list.length ? `<h3 class="achp-h">${title}</h3><div class="achp-ones">${list.map(single).join("")}</div>` : "";

  function drawTabs() {
    const box = $("achpTabs"),
      x = box.scrollLeft;
    const tab = (key, label) =>
      `<button type="button" role="tab" data-achp-cat="${key}" aria-controls="achpLadders" aria-selected="${!query && cat === key}" tabindex="${cat === key ? 0 : -1}">${ZA.CATEGORY_ICONS[key] || ""}${label}</button>`;
    box.innerHTML =
      (sort !== "goals" ? tab("all", "Все") : mine ? tab("near", "Ближе всего") : "") +
      ZA.CATEGORIES.map(c => tab(c.key, esc(c.label))).join("");
    box.scrollLeft = x;
  }

  function drawLadders() {
    let html = "";
    if (query) {
      const words = query.split(/\s+/);
      const found = new Set(
        ZA.DEFINITIONS.filter(d => {
          const text = ZP.norm([d.name, d.desc, TRACK_OF[d.id] ? TRACK_OF[d.id].name : ""].join(" "));
          return words.every(w => text.includes(w));
        }).map(d => d.id)
      );
      if (sort !== "goals") html = rarityList(ZA.DEFINITIONS.filter(d => found.has(d.id)));
      else
        html =
          ZA.TRACKS.filter(t => t.ids.some(id => found.has(id)))
            .map(t => ladder(t, found))
            .join("") +
          singles(
            ZA.DEFINITIONS.filter(d => found.has(d.id) && !TRACK_OF[d.id]),
            "Отдельные испытания"
          );
      if (!html) html = '<p class="achp-empty">Такой награды нет. Попробуйте часть названия или имя босса.</p>';
    } else if (sort !== "goals") {
      html = rarityList(ZA.DEFINITIONS.filter(d => cat === "all" || d.category === cat));
    } else if (cat === "near") {
      const goals = ZA.nearestGoals(mine.items, 8);
      html =
        goals
          .filter(it => TRACK_OF[it.id])
          .map(it => ladder(TRACK_OF[it.id]))
          .join("") +
        singles(
          goals.filter(it => !TRACK_OF[it.id]).map(it => TITLE[it.id]),
          "Отдельные испытания"
        );
      if (!html) html = '<p class="achp-empty">Начатых наград сейчас нет. Выберите направление выше.</p>';
    } else
      html =
        ZA.TRACKS.filter(t => t.category === cat)
          .map(t => ladder(t))
          .join("") +
        singles(
          ZA.DEFINITIONS.filter(d => d.category === cat && !TRACK_OF[d.id]),
          "Отдельные испытания"
        );
    ladders.innerHTML = html;
    /* длинная лестница на узком экране: сразу к следующей ступени или к найденной */
    for (const box of ladders.querySelectorAll(".achp-steps")) {
      const at = box.querySelector(".is-hit, .is-next");
      if (at) box.scrollLeft = at.offsetLeft - (box.clientWidth - at.offsetWidth) / 2;
    }
  }

  function setCat(key, focus) {
    cat = key;
    query = $("achpFind").value = "";
    drawTabs();
    drawLadders();
    const tab = $("achpTabs").querySelector('[aria-selected="true"]');
    const box = $("achpTabs");
    if (tab.offsetLeft < box.scrollLeft || tab.offsetLeft + tab.offsetWidth > box.scrollLeft + box.clientWidth)
      box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
    if (focus) tab.focus({ preventScroll: true });
  }

  $("achpTabs").addEventListener("click", e => {
    const b = e.target.closest("[data-achp-cat]");
    if (b) setCat(b.dataset.achpCat, true);
  });
  $("achpTabs").addEventListener("keydown", e => {
    const keys = [...$("achpTabs").children].map(b => b.dataset.achpCat),
      i = keys.indexOf(cat);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setCat(keys[(to + keys.length) % keys.length], true);
  });
  $("achpFind").addEventListener("input", e => {
    query = ZP.norm(e.target.value).trim();
    drawTabs();
    drawLadders();
  });
  $("achpSort").addEventListener("change", e => {
    sort = e.target.value;
    opened.clear();
    /* «Все» есть только в списке по редкости, «Ближе всего» - только в лестницах */
    if (sort !== "goals" && cat === "near") cat = "all";
    if (sort === "goals" && cat === "all") cat = mine ? "near" : "path";
    drawHint();
    drawTabs();
    drawLadders();
  });
  ladders.addEventListener("click", e => {
    const more = e.target.closest("[data-achp-open]");
    if (more) {
      const box = more.previousElementSibling,
        at = box.children.length;
      const head = [...ladders.querySelectorAll(".achp-ones")].indexOf(box);
      opened.add(more.dataset.achpOpen);
      drawLadders();
      ladders.querySelectorAll(".achp-ones")[head].children[at].focus({ preventScroll: true });
      return;
    }
    const b = e.target.closest("[data-achp-id]");
    if (!b) return;
    const box = b.closest(".achp-steps, .achp-ones");
    ZA.openBadgeModal(b.dataset.achpId, {
      list: Array.from(box.querySelectorAll("[data-achp-id]"), x => x.dataset.achpId),
      items: mine && mine.by,
      name: me && me.n,
      board,
      trigger: b
    });
  });

  /* ── Рейтинг ── */
  const rows = [...$("achpTop").querySelectorAll(".achp-row")].map(row => ({
    li: row.parentElement,
    id: row.dataset.pcOpen,
    nick: ZP.norm(row.querySelector(".achp-who b").textContent),
    faction: row.querySelector(".achp-who small").textContent
  }));
  const factions = {};
  for (const r of rows) factions[r.faction] = (factions[r.faction] || 0) + 1;
  for (const f of Object.keys(factions).sort((a, b) => factions[b] - factions[a] || a.localeCompare(b, "ru")))
    $("achpFaction").add(new Option(`${f} (${factions[f]})`, f));

  /* эмблемы: на группировку один <symbol>, в строках - <use>. Одиночке ничего не рисуем */
  const emblems = new Map();
  function emblem(box, faction, color) {
    if (!box || !window.__factionPatch || !faction || faction === "Одиночка") return;
    if (!emblems.has(faction)) {
      const id = "achpEmb" + emblems.size;
      emblems.set(faction, id);
      $("achpEmblems").insertAdjacentHTML(
        "beforeend",
        window
          .__factionPatch(faction, color)
          .replace("<svg", `<symbol id="${id}"`)
          .replace(/<\/svg>$/, "</symbol>")
      );
    }
    box.innerHTML = `<svg viewBox="0 0 64 72"><use href="#${emblems.get(faction)}"/></svg>`;
  }
  for (const r of rows)
    emblem(r.li.querySelector(".achp-emb"), r.faction, r.li.firstElementChild.style.getPropertyValue("--fc"));

  function drawTop() {
    const nick = ZP.norm($("achpNick").value).trim(),
      faction = $("achpFaction").value;
    const filtered = Boolean(nick || faction);
    let shown = 0,
      myRow = false;
    rows.forEach((r, i) => {
      const on =
        (!nick || r.nick.includes(nick)) && (!faction || r.faction === faction) && (filtered || showAll || i < VISIBLE);
      const my = Boolean(me) && r.id === me.id;
      r.li.hidden = !on;
      r.li.classList.toggle("is-me", my);
      if (on) shown++;
      if (on && my) myRow = true;
    });
    /* при поиске пьедестала нет: все найденные идут одинаковыми строками */
    $("achpTop").classList.toggle("is-list", filtered);
    $("achpTop").hidden = !shown;
    const none = $("achpNoTop");
    none.hidden = shown > 0;
    if (!shown)
      none.innerHTML =
        'В первой сотне никого не нашлось. <button type="button" data-pc-open="" data-pc-open-tab="achievements">Искать среди всех игроков</button>';
    $("achpMore").hidden = filtered || rows.length <= VISIBLE;
    $("achpMore").textContent = showAll ? "Свернуть до " + VISIBLE : "Показать первые " + rows.length;

    /* своё место, если его строка сейчас не видна */
    const place = me && board && board.ranks[me.id];
    const box = $("achpMine");
    box.hidden = !place || !mine || myRow || filtered;
    if (box.hidden) return;
    box.dataset.pcOpen = me.id;
    const { sum } = mine,
      next = sum.nextRank;
    box.innerHTML =
      `<b class="achp-place">${fmt(place)}</b><span class="achp-emb" aria-hidden="true"></span><span class="achp-who"><b>${esc(me.n)}</b><small>Ваше место</small></span>` +
      `<span class="achp-rank">${ZA.rankBadgeHtml(sum.rankTitle)}${next ? `<small>ещё ${fmt(next.remaining)} ${pointWord(next.remaining)} до «${esc(next.title)}»</small>` : ""}</span>` +
      `<span class="achp-cnt">${sum.unlocked} <small>${ZA.awardWord(sum.unlocked)}</small></span><span class="achp-pts">${fmt(sum.earnedPoints)} <small>${pointWord(sum.earnedPoints)}</small></span>`;
    emblem(box.querySelector(".achp-emb"), mine.g, mine.col);
  }
  $("achpNick").addEventListener("input", drawTop);
  $("achpFaction").addEventListener("change", drawTop);
  $("achpMore").addEventListener("click", () => {
    showAll = !showAll;
    drawTop();
    if (!showAll) $("achpViews").scrollIntoView({ block: "start" });
  });

  /* ── Звания ── */
  function drawRanks() {
    $("achpRanks").innerHTML = ZA.MILESTONES.map(m => {
      const n = board && board.rankDistribution[m.title];
      const my = mine && mine.sum.rankTitle === m.title;
      return (
        `<li${my ? ' class="is-me"' : ""}><b class="achp-from">${fmt(m.points)}</b><span>${ZA.rankBadgeHtml(m.title)}<small>${esc(m.desc)}</small></span>` +
        `<span class="achp-cnt">${board ? fmt(n) : ""}<small>${board ? (my ? "и вы здесь" : playerWord(n)) : ""}</small></span></li>`
      );
    }).join("");
  }
  const plural = new Intl.PluralRules("ru");
  const playerWord = n => ({ one: "игрок", few: "игрока" })[plural.select(n)] || "игроков";
  const pointWord = n => ({ one: "очко", few: "очка" })[plural.select(n)] || "очков";

  /* ── «Это я» ── */
  function drawMe() {
    const box = $("achpMe");
    if (!me) {
      box.innerHTML =
        '<label for="achpMeNick">Покажем ваши награды и что получить дальше</label><div class="achp-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.6 3.4-5.6 7-5.6s6.4 2 7 5.6"/></svg><input id="achpMeNick" type="search" placeholder="Ваш ник в игре"></div>';
      ZP.picker($("achpMeNick"), x => x.id && ZP.setMe({ id: x.id, n: x.n }));
      return;
    }
    const place = board && board.ranks[me.id];
    box.innerHTML =
      `<p><b>${esc(me.n)}</b>${mine ? ZA.rankBadgeHtml(mine.sum.rankTitle) : ""}<span>${mine ? awards(mine.sum.unlocked) + " · " + fmt(mine.sum.earnedPoints) + " очк." : "Загружаем награды…"}${mine && place ? " · " + fmt(place) + "-е место" : ""}</span></p>` +
      `<div><button type="button" class="achp-open" data-pc-open="${esc(me.id || "")}" data-pc-open-tab="achievements">Моя хроника</button><button type="button" class="achp-quiet" id="achpNotMe">Это не я</button></div>`;
    $("achpNotMe").onclick = () => {
      ZP.setMe(null);
      $("achpMeNick").focus();
    };
  }

  function drawHint() {
    $("achpHint").textContent =
      sort === "goals"
        ? "Ступени каждой цели идут от простой к трудной. " +
          (mine
            ? "Под полученными - дата, под следующей - сколько уже пройдено."
            : "Под значком видно, у скольких игроков он есть.")
        : "Справа видно, у скольких игроков есть награда. " +
          (sort === "rare"
            ? "Внутри каждого уровня первыми идут самые редкие."
            : "Внутри каждого уровня первыми идут самые частые.");
  }

  function drawAll() {
    drawHint();
    if (cat === "near" && !mine) cat = "path";
    drawMe();
    drawTabs();
    drawLadders();
    drawTop();
    drawRanks();
  }

  let meSeq = 0;
  async function loadMe() {
    const seq = ++meSeq;
    me = ZP.getMe();
    mine = null;
    drawAll();
    if (!me) return;
    try {
      const all = await ZP.load();
      const id = me.id || all.idByNick[me.n];
      const p = id && (await ZP.loadPlayer(id));
      /* сведения о командирах лежат в общей статистике */
      await boardReady;
      if (seq !== meSeq) return;
      if (!p) throw new Error("нет в выгрузке");
      me = { id: String(id), n: p.n || me.n };
      const ev = ZA.evaluate(p, {
        metrics: all.metrics,
        bosses: all.bosses,
        dates: all.dates,
        leaderInfo: p.leaderInfo ?? board?.leaders?.[me.id]
      });
      const g = p.g && p.g !== "-" ? String(p.g).trim() : "";
      mine = {
        g,
        col: all.factions?.[g],
        sum: ev.summary,
        items: ev.items,
        by: Object.fromEntries(ev.items.map(it => [it.id, it]))
      };
      if (sort === "goals") cat = "near";
      drawAll();
      $("achpTabs").scrollLeft = 0;
    } catch {
      if (seq !== meSeq) return;
      const text = $("achpMe").querySelector("p span");
      if (text) text.textContent = "Наград этого игрока сейчас не видно";
    }
  }
  document.addEventListener("zone:me", loadMe);

  /* ── Вкладки страницы: адреса /achievements, #rating, #ranks ── */
  const views = [...$("achpViews").children];
  function showView(name, focus) {
    for (const b of views) {
      const on = b.dataset.achpView === name;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      $(b.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) b.focus({ preventScroll: true });
    }
    if (name === "awards") drawLadders(); // в скрытой вкладке лестницу не прокрутить к следующей ступени
  }
  function viewFromHash() {
    const name = location.hash.slice(1);
    if (/^[pf]=/.test(name)) return; // открывают карточку игрока или группировки, вкладку не трогаем
    showView(views.some(b => b.dataset.achpView === name) ? name : "awards");
  }
  function pickView(b) {
    const name = b.dataset.achpView;
    if (b.getAttribute("aria-selected") === "true") return;
    history.pushState(null, "", location.pathname + location.search + (name === "awards" ? "" : "#" + name));
    showView(name, true);
  }
  $("achpViews").addEventListener("click", e => {
    const b = e.target.closest("[data-achp-view]");
    if (b) pickView(b);
  });
  $("achpViews").addEventListener("keydown", e => {
    const i = views.indexOf(e.target);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: views.length - 1 }[e.key];
    if (to === undefined || i < 0) return;
    e.preventDefault();
    pickView(views[(to + views.length) % views.length]);
  });
  window.addEventListener("popstate", viewFromHash);
  viewFromHash();

  /* ── Статистика всех игроков ── */
  let boardReady;
  function loadBoard() {
    $("achpRetry").disabled = true;
    boardReady = ZA.loadBoard(ver)
      .then(
        d => {
          board = d;
          $("achpProblem").hidden = true;
          drawAll();
        },
        () => {
          $("achpProblem").hidden = false;
        }
      )
      .finally(() => {
        $("achpRetry").disabled = false;
      });
  }
  $("achpRetry").onclick = loadBoard;
  loadBoard();
  loadMe();
})();
