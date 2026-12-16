/* Поиск игроков и подсказки для полей ввода. */
(function () {
  "use strict";
  if (typeof window.fetch !== "function" || !document.body || window.ZonePlayers) return;

  const ME_KEY = "zoneMyPlayer";
  /* восемь рейтингов: те же ключи, подписи и цвета, что TOP100_TABS в top100.js (data - имя массива в top100-data.js) */
  const TABS = [
    { key: "reputation", label: "Репутация", accent: "#f48fb1", data: "TOP100_REPUTATION" },
    { key: "bosses", label: "Боссы", accent: "#ff8a65", data: "TOP100_BOSSES" },
    { key: "stashes", label: "Тайники", accent: "#26c6da", data: "TOP100_STASHES" },
    { key: "talents", label: "Таланты", accent: "#ffb74d", data: "TOP100_TALENTS" },
    { key: "collections", label: "Коллекции", accent: "#c9a6ff", data: "TOP100_COLLECTIONS" },
    { key: "expeditions", label: "Вылазки", accent: "#9fdc9f", data: "TOP100_EXPEDITIONS" },
    { key: "defense", label: "Защита лагеря", accent: "#54bfff", data: "TOP100_DEFENSE" },
    { key: "training", label: "Характеристики", accent: "#b7e05a", data: "TOP100_TRAINING" }
  ];
  const esc = s =>
    String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmt = n => Math.round(n).toLocaleString("ru-RU");
  const norm = s => String(s).toLowerCase().replace(/ё/g, "е");

  /* «я» */
  function getMe() {
    try {
      const m = JSON.parse(localStorage.getItem(ME_KEY) || "null");
      if (m && typeof m.n === "string" && m.n) return { id: m.id ? String(m.id) : null, n: m.n };
    } catch {}
    return null;
  }
  function setMe(me) {
    try {
      if (me) localStorage.setItem(ME_KEY, JSON.stringify({ id: me.id || null, n: me.n }));
      else localStorage.removeItem(ME_KEY);
    } catch {}
    document.dispatchEvent(new CustomEvent("zone:me", { detail: me }));
  }
  /* отметку поменяли в другой вкладке */
  window.addEventListener("storage", e => {
    if (e.key === ME_KEY) document.dispatchEvent(new CustomEvent("zone:me", { detail: getMe() }));
  });

  /* лёгкий индекс игроков (~50 КБ вместо 1 МБ); полная история грузится шардами по требованию */
  let data = null,
    loading = null;
  const shardCache = {};
  function shardOf(id) {
    const s = String(id || "");
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 16;
  }
  function verQuery() {
    const main = document.getElementById("main");
    const v =
      (window.TOP100_HISTORY && window.TOP100_HISTORY.id) || (main && main.dataset && main.dataset.history) || "";
    return v ? "?v=" + encodeURIComponent(v) : "";
  }
  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) {
      const q = verQuery(),
        opts = q ? {} : { cache: "no-cache" };
      loading = fetch("/top100-index.json" + q, opts)
        .then(r => (r.ok ? r : fetch("/top100-players.json" + q, opts)))
        .then(r => {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(d => {
          const repI = d.metrics.indexOf("reputation");
          d.idByNick = {};
          d.activity = d.activity || {};
          d.list = Object.keys(d.players).map(id => {
            const p = d.players[id];
            d.idByNick[p.n] = id;
            return { id, n: p.n, q: norm(p.n), rep: p.v[repI] || 0 };
          });
          d.list.sort((a, b) => b.rep - a.rep);
          data = d;
          return d;
        })
        .catch(e => {
          loading = null;
          throw e;
        });
    }
    return loading;
  }
  function loadShard(id) {
    if (!id) return Promise.resolve(null);
    return load().then(d => {
      const existing = d.players[id];
      const full = existing && Array.isArray(existing.s) && Array.isArray(d.dates);
      if (full && d.activity && d.activity[id]) return existing;
      const sh = shardOf(id);
      if (!shardCache[sh]) {
        const q = verQuery(),
          opts = q ? {} : { cache: "no-cache" };
        shardCache[sh] = fetch("/top100-shards/" + sh + ".json" + q, opts)
          .then(r => {
            if (!r.ok) throw new Error(r.status);
            return r.json();
          })
          .then(sd => {
            if (sd.dates && !d.dates) d.dates = sd.dates;
            if (sd.activity && sd.updated === d.updated) {
              d.activity = d.activity || {};
              Object.assign(d.activity, sd.activity);
            }
            if (sd.players && (!full || sd.updated === d.updated)) Object.assign(d.players, sd.players);
            return sd;
          })
          .catch(err => {
            delete shardCache[sh];
            throw err;
          });
      }
      const p = shardCache[sh].then(() => d.players[id] || null);
      return full ? p.catch(() => existing) : p;
    });
  }
  function loadPlayer(id) {
    if (!id) return Promise.resolve(null);
    return load().then(d => {
      const existing = d.players[id];
      if (existing && Array.isArray(existing.s) && Array.isArray(d.dates)) return existing;
      return loadShard(id);
    });
  }
  function factionColor(g) {
    if (!g) return "#8196a9";
    if (data && data.factions) {
      if (data.factions[g]) return data.factions[g];
      const low = g.trim().toLowerCase();
      for (const k of Object.keys(data.factions)) if (k.trim().toLowerCase() === low) return data.factions[k];
    }
    let h = 0;
    for (const c of g) h = (h * 31 + c.charCodeAt(0)) % 360;
    return "hsl(" + h + " 55% 62%)";
  }
  /* ники из рейтингов top100-data.js - пока карточки не скачались (или на странице их нет) */
  function topNicks() {
    const seen = new Set();
    TABS.forEach(t => (window[t.data] || []).forEach(r => seen.add(r[0])));
    return [...seen].map(n => ({ id: null, n, q: norm(n), rep: 0 }));
  }

  function search(q, limit) {
    const nq = norm(q).trim();
    if (!nq) return [];
    const list = data ? data.list : topNicks();
    const groups = [[], [], []];
    for (const x of list) {
      if (!x.q.includes(nq)) continue;
      const words = x.q.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const g = x.q === nq || words.includes(nq) ? 0 : words.some(w => w.startsWith(nq)) || x.q.startsWith(nq) ? 1 : 2;
      groups[g].push(x);
    }
    return groups.flat().slice(0, limit || 8);
  }

  /* поле выбора игрока picker(input, onPick): под полем список подсказок (стрелки, Enter, Esc), onPick({id, n}) */
  let uid = 0;
  function picker(input, onPick) {
    const list = document.createElement("ul");
    list.className = "zp-suggest";
    list.id = "zpSuggest" + ++uid;
    list.setAttribute("role", "listbox");
    list.hidden = true;
    input.insertAdjacentElement("afterend", list);
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", list.id);
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("autocomplete", "off");
    let items = [],
      sel = -1;
    const close = () => {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    };
    const mark = () =>
      [...list.children].forEach((li, i) => {
        li.classList.toggle("on", i === sel);
        li.setAttribute("aria-selected", i === sel ? "true" : "false");
        if (i === sel) {
          input.setAttribute("aria-activedescendant", li.id);
          li.scrollIntoView({ block: "nearest" });
        }
      });
    const draw = () => {
      items = search(input.value, 8);
      sel = items.length ? 0 : -1;
      if (!input.value.trim()) {
        close();
        return;
      }
      list.innerHTML = items.length
        ? items
            .map((x, i) => {
              const p = data && x.id ? data.players[x.id] : null;
              const col = factionColor(p && p.g);
              const embHtml = window.__factionPatch ? window.__factionPatch(p && p.g, col, "zp-emb") : "";
              return (
                '<li role="option" id="' +
                list.id +
                "-" +
                i +
                '" data-zp-i="' +
                i +
                '">' +
                embHtml +
                "<span>" +
                esc(x.n) +
                "</span>" +
                (p ? "<small>" + (p.g ? esc(p.g) + " · " : "") + "ур. " + p.l + "</small>" : "") +
                "</li>"
              );
            })
            .join("")
        : '<li class="zp-empty" aria-disabled="true">Никого не нашли</li>';
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      mark();
    };
    const choose = i => {
      const x = items[i];
      if (!x) return;
      close();
      onPick({ id: x.id || (data && data.idByNick[x.n]) || null, n: x.n });
    };
    input.addEventListener("input", draw);
    input.addEventListener("focus", () => {
      load().then(
        () => input.value.trim() && draw(),
        () => {}
      );
    });
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (list.hidden) draw();
        if (!items.length) return;
        e.preventDefault();
        sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        mark();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (sel >= 0) choose(sel);
      } else if (e.key === "Escape" && !list.hidden) {
        e.stopPropagation();
        close();
      }
    });
    /* mousedown, а не click: иначе поле теряет фокус и список закрывается раньше выбора */
    list.addEventListener("mousedown", e => {
      const li = e.target.closest("[data-zp-i]");
      if (!li) return;
      e.preventDefault();
      choose(+li.dataset.zpI);
    });
    input.addEventListener("blur", () => setTimeout(close, 120));
    return { close };
  }

  /* нашивка группировки - как в карточке игрока (player-card.js): эмблема из ui.js или щиток с буквой */
  function patchSvg(g, color, nick) {
    const e = g && window.__factionEmblem && window.__factionEmblem(g);
    if (e && e.svg) return '<svg viewBox="0 0 64 72" aria-hidden="true">' + e.svg + "</svg>";
    const c = esc(color),
      ch = esc(((g || nick || "").replace(/[^\p{L}\p{N}]/gu, "")[0] || "?").toUpperCase());
    return (
      '<svg viewBox="0 0 64 72" aria-hidden="true"><path d="M7 3h50a3 3 0 0 1 3 3v34c0 14-12 24-28 30C16 64 4 54 4 40V6a3 3 0 0 1 3-3z" fill="#0b0f14" stroke="' +
      c +
      '" stroke-width="3.5" stroke-linejoin="round"/><path d="M5.8 4.8h52.4V13H5.8z" fill="' +
      c +
      '"/><text x="32" y="48" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="26" font-weight="600" fill="' +
      c +
      '">' +
      ch +
      "</text></svg>"
    );
  }

  window.ZonePlayers = {
    TABS,
    esc,
    fmt,
    norm,
    getMe,
    setMe,
    load,
    loadPlayer,
    loadShard,
    search,
    picker,
    factionColor,
    patchSvg,
    data: () => data
  };
})();
