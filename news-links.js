/* Автоматические ссылки в новостях: ники игроков ведут в карточку (/p/<id>), названия группировок - в штаб (/f/<slug>).
   Данные - window.NEWS_LINKS (news-links-data.js, собирает build-news-links.js из top100-players.json и build-factions.js).
   NewsLinks.render(text, opts) - экранирует обычный текст и вставляет ссылки (плюс промокод и явные players из записи);
   NewsLinks.linkHtml(html, opts) - то же для готового HTML «Новостей сайта»: трогает только текст вне тегов и вне <a>/<button>.
   Ники ищутся с учётом эмодзи-префиксов и падежей однословных ников, группировки - по формам склонения.
   Каждый ник и каждая группировка выделяются в выпуске один раз: повторные упоминания остаются текстом;
   общий Set в opts.seen позволяет делить это правило между абзацами одного выпуска. */
(function () {
  "use strict";
  const WORD_RE = /[\p{L}\p{N}]+(?:[._'’-][\p{L}\p{N}]+)*/gu;
  const EMOJI_END = /([\p{Extended_Pictographic}\uFE0F\u200D]+)\s*$/u;
  const CYR = /[а-яё]/i;
  const LAT = /[a-z]/i;
  const OPEN_CLOSE = { "[": "]", "(": ")", "«": "»", '"': '"', "“": "”" };
  const esc = s =>
    String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const norm = s => String(s).toLowerCase().replace(/ё/g, "е");
  const fold = s => String(s).replace(/ё/g, "е").replace(/Ё/g, "Е");
  const normPref = s => String(s || "").replace(/[\uFE0F\u200D\s]/g, "");

  function tokenize(text) {
    const out = [];
    WORD_RE.lastIndex = 0;
    let m;
    while ((m = WORD_RE.exec(text))) out.push({ raw: m[0], start: m.index, end: m.index + m[0].length });
    return out;
  }
  function prefOf(gap) {
    const m = EMOJI_END.exec(gap || "");
    return m ? normPref(m[1]) : "";
  }

  /* формы склонения однословных ников (кириллица) */
  function wordForms(w) {
    const out = [w];
    if (!CYR.test(w) || LAT.test(w)) return out;
    const low = w.toLowerCase();
    const add = suf => {
      const f = w + suf;
      if (!out.includes(f)) out.push(f);
    };
    if (/[ая]$/.test(low)) {
      const base = w.slice(0, -1);
      const end = /а$/.test(low) ? ["ы", "и", "е", "у", "ой", "ою"] : ["и", "е", "ю", "ей", "ею"];
      for (const e of end) out.push(base + e);
    } else if (/[й]$/.test(low)) {
      /* прилагательные ники (Старый, Тихий, Леший): только мужские косвенные формы, без множественного числа -
         иначе «Старые» ловит обычные слова вроде «Старые рекорды» */
      if (/[ыо]й$/i.test(low)) {
        const st = w.slice(0, -2);
        for (const e of ["ого", "ому", "ым", "ом"]) out.push(st + e);
      } else if (/ий$/i.test(low)) {
        const st = w.slice(0, -2);
        for (const e of ["его", "ему", "им", "ем", "ого", "ому", "ым", "ом"]) out.push(st + e);
      } else {
        const b1 = w.slice(0, -1);
        for (const e of ["я", "ю", "ем", "е"]) out.push(b1 + e);
      }
    } else if (/[ь]$/.test(low)) {
      const base = w.slice(0, -1);
      for (const e of ["я", "ю", "ем", "е"]) out.push(base + e);
    } else if (/[бвгджзклмнпрстфхцчшщ]$/.test(low)) {
      for (const e of ["а", "у", "ом", "ем", "е"]) add(e);
    }
    return out;
  }
  const adjPl = w => {
    if (/ые$/i.test(w)) {
      const s = w.slice(0, -2);
      return [w, s + "ых", s + "ым", s + "ыми"];
    }
    if (/ие$/i.test(w)) {
      const s = w.slice(0, -2);
      return [w, s + "их", s + "им", s + "ими"];
    }
    return [w];
  };
  const nounPl = (w, gen) => {
    const s = w.slice(0, -1);
    return [w, gen !== undefined ? gen : s + "ов", s + "ам", s + "ами", s + "ах"];
  };
  const femA = w => {
    const s = w.slice(0, -1);
    return [w, s + "ы", s + "е", s + "у", s + "ой", s + "ою"];
  };
  const mascC = w => [w, w + "а", w + "у", w + "ом", w + "е"];
  const combo = (a, b) => {
    const out = [];
    for (const x of a) for (const y of b) out.push(x + " " + y);
    return out;
  };

  /* курируемые формы названий группировок (новые группировки - genericFactionForms ниже) */
  const FACTION_FORMS = {
    Учёные: adjPl("Учёные"),
    Наёмники: nounPl("Наёмники"),
    Долг: mascC("Долг"),
    "Вольные сталкеры": combo(adjPl("Вольные"), nounPl("сталкеры")),
    Свобода: femA("Свобода"),
    Рассвет: mascC("Рассвет"),
    Торговцы: nounPl("Торговцы", "Торговцев"),
    АВТОРИТЕТЫ: ["АВТОРИТЕТЫ", "АВТОРИТЕТОВ", "АВТОРИТЕТАМ", "АВТОРИТЕТАМИ", "АВТОРИТЕТАХ"],
    Mercs: ["Mercs"],
    "Night Shift": ["Night Shift"],
    Варта: femA("Варта"),
    "Военные Сталкеры": combo(adjPl("Военные"), nounPl("Сталкеры")),
    МОНОЛИТ: ["МОНОЛИТ", "МОНОЛИТА", "МОНОЛИТУ", "МОНОЛИТОМ", "МОНОЛИТЕ"],
    "Чистое небо": ["Чистое небо", "Чистого неба", "Чистому небу", "Чистым небом", "Чистом небе"],
    "Last Way": ["Last Way"],
    ИИГ: ["ИИГ"],
    Бандиты: nounPl("Бандиты"),
    Военные: adjPl("Военные"),
    "Учёные 2": adjPl("Учёные").map(x => x + " 2"),
    Бродяги: nounPl("Бродяги", "Бродяг"),
    Ассасины: nounPl("Ассасины"),
    "Призраки Зоны": nounPl("Призраки").map(x => x + " Зоны"),
    "L E G I O N": ["L E G I O N", "LEGION"],
    ТЕНИ: ["ТЕНИ", "ТЕНЕЙ", "ТЕНЯМ", "ТЕНЯМИ", "ТЕНЯХ"],
    "Стражи пустоши": nounPl("Стражи", "Стражей").map(x => x + " пустоши"),
    "Злая Кровь": ["Злая Кровь", "Злой Крови", "Злую Кровь", "Злой Кровью"],
    Искра: femA("Искра"),
    RavenWood: ["RavenWood"],
    Легионеры: nounPl("Легионеры"),
    Скитальцы: nounPl("Скитальцы", "Скитальцев"),
    Играет: ["Играет"],
    Воля: ["Воля", "Воли", "Воле", "Волю", "Волей"],
    777: ["777"],
    "the warriors": ["the warriors"]
  };
  function genericFactionForms(name) {
    const words = name.trim().split(/\s+/);
    const last = words[words.length - 1];
    let forms;
    if (/[ые]$/i.test(last) || /[ие]$/i.test(last)) forms = adjPl(last);
    else if (/[ыи]$/.test(last)) forms = nounPl(last);
    else if (/[ая]$/.test(last)) forms = femA(last);
    else if (/[ьй]$/.test(last)) forms = [last];
    else if (CYR.test(last)) forms = mascC(last);
    else forms = [last];
    return forms.map(f => words.slice(0, -1).concat(f).join(" "));
  }

  /* ник без служебного префикса: «Наёмник» / [ВС] / (Свобода) / Д.О.Л.Г / эмодзи */
  function splitCore(raw) {
    let s = String(raw || "")
      .replace(/\s+/g, " ")
      .trim();
    for (let i = 0; i < 8; i++) {
      const t = /^(?:«[^»]{1,24}»|"[^"]{1,24}"|“[^”]{1,24}”|\([^)]{1,24}\)|\[[^\]]{1,24}\])\s*/u.exec(s);
      if (t) {
        s = s.slice(t[0].length);
        continue;
      }
      const d = /^(?:[А-ЯЁA-Z]\.\s*){2,}\s*/u.exec(s);
      if (d) {
        s = s.slice(d[0].length);
        continue;
      }
      const p = /^[^\p{L}\p{N}]+/u.exec(s);
      if (p) {
        s = s.slice(p[0].length);
        continue;
      }
      break;
    }
    return s.trim();
  }

  /* индекс: ключ из нормализованных слов -> кандидаты (ник или группировка) */
  let index = null;
  const SIMPLE_TOKEN = /^[\p{L}\p{N}]+$/u;
  function buildIndex() {
    const idx = { map: new Map(), maxW: 1 };
    const raw = window.NEWS_LINKS;
    if (!raw) return idx;
    const addCandToks = (cand, toks) => {
      if (!toks.length) return;
      idx.maxW = Math.max(idx.maxW, toks.length);
      const key = toks.map(norm).join(" ");
      let list = idx.map.get(key);
      if (!list) idx.map.set(key, (list = []));
      if (!list.some(c => c.cand === cand && c.toks.join(" ") === toks.join(" "))) list.push({ cand, toks });
    };
    const addCand = (cand, forms) => {
      for (const f of forms) addCandToks(cand, SIMPLE_TOKEN.test(f) ? [f] : tokenize(f).map(t => t.raw));
    };
    const facKeys = new Set();
    for (const f of raw.factions || []) {
      const slug = f[0],
        name = f[1];
      if (!slug || !name) continue;
      const forms = FACTION_FORMS[name] || genericFactionForms(name);
      const first = tokenize(forms[0]).map(t => t.raw);
      const cand = {
        kind: "f",
        slug,
        name,
        prefix: null,
        emoji: "",
        upperFirst: /^[A-ZА-ЯЁ]/.test(first[0] || ""),
        first: first[0] || ""
      };
      addCand(cand, forms);
      for (const x of forms) facKeys.add(norm(x));
    }
    const names = [];
    for (const p of raw.players || []) {
      const id = p[0],
        rawName = String(p[1] || "")
          .replace(/\s+/g, " ")
          .trim();
      if (id == null || !rawName) continue;
      const toks = tokenize(rawName);
      if (!toks.length) continue;
      names.push({
        id: String(id),
        raw: rawName,
        toks: toks.map(t => t.raw),
        prefix: prefOf(rawName.slice(0, toks[0].start)),
        core: splitCore(rawName)
      });
    }
    const CORE_RE = /^[\p{L}\p{N}][\p{L}\p{N}\s._'-]*$/u;
    const coreCount = new Map();
    for (const d of names) {
      if (!d.core || !CORE_RE.test(d.core)) continue;
      const ct = SIMPLE_TOKEN.test(d.core) ? [d.core] : tokenize(d.core).map(t => t.raw);
      if (!ct.length) continue;
      const ck = ct.map(norm).join(" ");
      if (!coreCount.has(ck)) coreCount.set(ck, new Set());
      coreCount.get(ck).add(d.id);
    }
    for (const d of names) {
      /* полное имя: эмодзи/тег-префикс из данных обязателен; однословные ники - со склонением */
      const full = { kind: "p", id: d.id, prefix: d.prefix, emoji: d.prefix };
      if (d.toks.length === 1) addCand(full, wordForms(d.toks[0]));
      else addCandToks(full, d.toks);
      /* ядро ника без префикса: любой префикс в тексте, если ник однозначен и не короче 4 букв */
      if (d.core && CORE_RE.test(d.core)) {
        const ct = SIMPLE_TOKEN.test(d.core) ? [d.core] : tokenize(d.core).map(t => t.raw);
        const ck = ct.map(norm).join(" ");
        const ids = coreCount.get(ck);
        const len = ck.replace(/\s/g, "").length;
        if (ids && ids.size === 1 && len >= 4 && !facKeys.has(ck)) {
          const core = { kind: "p", id: d.id, prefix: null, emoji: d.prefix };
          if (ct.length === 1) addCand(core, wordForms(ct[0]));
          else addCandToks(core, ct);
        }
      }
    }
    return idx;
  }
  function getIndex() {
    if (!index) index = buildIndex();
    return index;
  }

  /* выбор кандидата среди совпадений: группировка важнее одноимённого ника, точный префикс важнее универсального */
  function pick(list, rawTokens, pref, rawFirst) {
    const fac = [],
      pl = [];
    for (const { cand, toks } of list) {
      if (toks.length !== rawTokens.length) continue;
      if (cand.kind === "f") {
        if (cand.upperFirst && !/^[A-ZА-ЯЁ]/.test(rawFirst)) continue;
        fac.push({ cand, wild: true });
      } else {
        let ok = true;
        for (let j = 0; j < toks.length; j++) {
          if (fold(rawTokens[j]) !== fold(toks[j])) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        if (cand.prefix === null) pl.push({ cand, wild: true });
        else if (cand.prefix === pref) pl.push({ cand, wild: false });
      }
    }
    const resolve = hits => {
      if (!hits.length) return null;
      const target = x => x.cand.kind + ":" + (x.cand.kind === "f" ? x.cand.slug : x.cand.id);
      if (new Set(hits.map(target)).size === 1) return hits[0].cand;
      const prefOnly = hits.filter(x => !x.wild);
      if (prefOnly.length && new Set(prefOnly.map(target)).size === 1) return prefOnly[0].cand;
      return null;
    };
    return fac.length ? resolve(fac) : resolve(pl);
  }

  function inQuotes(text, pos) {
    let depth = 0;
    for (let i = 0; i < pos; i++) {
      if (text[i] === "«") depth++;
      else if (text[i] === "»" && depth) depth--;
    }
    if (depth > 0) return true;
    let q = 0;
    for (let i = 0; i < pos; i++) if (text[i] === '"') q++;
    return q % 2 === 1;
  }
  /* открывающая скобка/кавычка перед ником, если парная закрывающая внутри ника: [Вольный сталкер] Фунт, «Cвобода» Чехов */
  function extendOpen(text, start, end) {
    const ch = text[start - 1],
      close = ch && OPEN_CLOSE[ch];
    if (close && text.slice(start, end).includes(close)) return start - 1;
    return start;
  }

  function findMatches(text, opts) {
    const allowPlayers = !opts || opts.players !== false;
    const allowFactions = !opts || opts.factions !== false;
    const idx = getIndex();
    const toks = tokenize(text);
    const out = [];
    if (!idx.map.size) return out;
    for (let i = 0; i < toks.length;) {
      const prevEnd = i ? toks[i - 1].end : 0;
      const gap = text.slice(prevEnd, toks[i].start);
      const pref = prefOf(gap);
      let hit = null,
        hitLen = 0;
      for (let len = Math.min(idx.maxW, toks.length - i); len >= 1; len--) {
        const rawTokens = toks.slice(i, i + len).map(t => t.raw);
        const list = idx.map.get(rawTokens.map(norm).join(" "));
        if (!list) continue;
        const c = pick(list, rawTokens, pref, rawTokens[0]);
        if (c) {
          hit = c;
          hitLen = len;
          break;
        }
      }
      if (!hit) {
        i++;
        continue;
      }
      if ((hit.kind === "f" && !allowFactions) || (hit.kind === "p" && !allowPlayers)) {
        i += hitLen;
        continue;
      }
      const end = toks[i + hitLen - 1].end;
      if (hit.kind === "p" && hitLen === 1) {
        const tok = toks[i].raw;
        const prefixed = !!pref && hit.emoji === pref;
        /* короткие однословные ники без эмодзи-префикса не трогаем: слишком похожи на обычные слова */
        if (!prefixed && [...tok].length < 4) {
          i += hitLen;
          continue;
        }
        /* «Тихий охотник», «Прогресс по уровням», «Максим Федоренко» - это не ник, а название или имя с фамилией */
        if (inQuotes(text, toks[i].start)) {
          i += hitLen;
          continue;
        }
        const next = toks[i + 1];
        if (next && /^\s+$/.test(text.slice(end, next.start)) && /^[A-ZА-ЯЁ]/.test(next.raw)) {
          i += hitLen;
          continue;
        }
        /* в начале предложения обычное слово с маленькой буквы следом («Старый фон», «Старые рекорды») - не ник */
        if (CYR.test(tok) && next && /^[а-яё]/.test(next.raw)) {
          const before = text.slice(0, toks[i].start).replace(/\s+$/, "");
          if (!before || /[.!?…\n]$/.test(before)) {
            i += hitLen;
            continue;
          }
        }
      }
      let start = toks[i].start;
      if (pref && hit.emoji === pref) {
        const m = EMOJI_END.exec(gap);
        if (m) start = prevEnd + m.index;
      }
      if (hit.kind === "p") start = extendOpen(text, start, end);
      let endPos = end;
      if (hit.kind === "p") {
        /* закрывающая скобка/кавычка сразу после ника - часть ника: AnLock (Varta) */
        const ch = text[endPos];
        const open = ch && Object.keys(OPEN_CLOSE).find(k => OPEN_CLOSE[k] === ch);
        if (open) {
          const seg = text.slice(start, endPos);
          const opens = seg.split(open).length - 1;
          const closes = seg.split(ch).length - 1;
          if (opens > closes) endPos++;
        }
      }
      out.push({ start, end: endPos, raw: text.slice(start, endPos), cand: hit });
      i += hitLen;
    }
    return out;
  }

  const DEFAULT_CLS = { player: "zn-player", faction: "zn-faction", promo: "zn-promo" };

  function render(text, opts) {
    opts = opts || {};
    const s = String(text == null ? "" : text);
    const cls = opts.cls || {};
    const cPlayer = cls.player === undefined ? DEFAULT_CLS.player : cls.player;
    const cFaction = cls.faction === undefined ? DEFAULT_CLS.faction : cls.faction;
    const cPromo = cls.promo === undefined ? DEFAULT_CLS.promo : cls.promo;
    const seen =
      opts.seen && typeof opts.seen.has === "function" && typeof opts.seen.add === "function" ? opts.seen : new Set();
    let matches = findMatches(s, opts);
    /* явные players из записи новости: точное вхождение в исходном тексте, приоритет над автоссылками */
    const explicit = Array.isArray(opts.explicit) ? opts.explicit : [];
    if (explicit.length) {
      const extra = [];
      for (const p of explicit) {
        if (!p || p.id == null || !p.name) continue;
        const name = String(p.name);
        if (!name) continue;
        for (let at = 0; (at = s.indexOf(name, at)) >= 0; at += name.length)
          extra.push({ start: at, end: at + name.length, kind: "p", id: String(p.id), name });
      }
      if (extra.length) {
        matches = matches.filter(m => !extra.some(x => m.start < x.end && x.start < m.end)).concat(extra);
      }
    }
    /* промокод в тексте - ссылка, по которой он активируется в игре */
    const promo = opts.promo && opts.promo.code && opts.promo.url ? opts.promo : null;
    if (promo) {
      const code = String(promo.code);
      for (let at = 0; (at = s.indexOf(code, at)) >= 0; at += code.length) {
        const m = { start: at, end: at + code.length, kind: "promo", code, url: String(promo.url) };
        if (!matches.some(x => m.start < x.end && x.start < m.end)) matches.push(m);
      }
    }
    matches.sort((a, b) => a.start - b.start || b.end - a.end);
    let out = "",
      pos = 0;
    for (const m of matches) {
      if (m.start < pos) continue;
      const kind = m.cand ? m.cand.kind : m.kind;
      const key = kind === "p" ? "p:" + (m.cand ? m.cand.id : m.id) : kind === "f" ? "f:" + m.cand.slug : "";
      if (key) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      out += esc(s.slice(pos, m.start));
      const txt = esc(s.slice(m.start, m.end));
      if (kind === "p") {
        const id = esc(m.cand ? m.cand.id : m.id);
        out +=
          "<a" +
          (cPlayer ? ' class="' + cPlayer + '"' : "") +
          ' href="/p/' +
          id +
          '" data-pc-open="' +
          id +
          '" aria-haspopup="dialog" title="Карточка игрока в Топ-100">' +
          txt +
          "</a>";
      } else if (kind === "f") {
        const slug = esc(m.cand.slug),
          name = esc(m.cand.name);
        out +=
          "<a" +
          (cFaction ? ' class="' + cFaction + '"' : "") +
          ' href="/f/' +
          slug +
          '" data-fc-open="' +
          slug +
          '" aria-haspopup="dialog" title="Штаб группировки «' +
          name +
          '»">' +
          txt +
          "</a>";
      } else {
        out +=
          "<a" +
          (cPromo ? ' class="' + cPromo + '"' : "") +
          ' href="' +
          esc(m.url) +
          '" target="_blank" rel="noopener noreferrer" title="Активировать промокод в игре">' +
          txt +
          "</a>";
      }
      pos = m.end;
    }
    out += esc(s.slice(pos));
    return out;
  }

  /* готовый HTML (записи «Новостей сайта»): ссылки только в тексте вне тегов и вне уже готовых <a>/<button> */
  const TAG_RE = /<\/?[a-zA-Z][^>]*>/g;
  const ENT_RE = /(&[a-zA-Z#0-9]+;)/g;
  function linkHtml(html, opts) {
    const src = String(html == null ? "" : html);
    const seen =
      opts && opts.seen && typeof opts.seen.has === "function" && typeof opts.seen.add === "function"
        ? opts.seen
        : new Set();
    const ropts = Object.assign({}, opts || {}, { seen });
    const renderChunk = t => {
      if (!t) return "";
      let res = "",
        p = 0,
        e;
      ENT_RE.lastIndex = 0;
      while ((e = ENT_RE.exec(t))) {
        res += render(t.slice(p, e.index), ropts) + e[0];
        p = e.index + e[0].length;
      }
      return res + render(t.slice(p), ropts);
    };
    let out = "",
      pos = 0,
      skip = 0,
      m;
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(src))) {
      const text = src.slice(pos, m.index);
      out += skip > 0 ? text : renderChunk(text);
      const tag = m[0];
      const nm = /^<\s*(\/?)\s*([a-zA-Z][\w:-]*)/.exec(tag);
      const closing = nm && nm[1] === "/";
      const tagName = nm ? nm[2].toLowerCase() : "";
      if (tagName === "a" || tagName === "button") {
        skip += closing ? -1 : 1;
        if (skip < 0) skip = 0;
      }
      out += tag;
      pos = m.index + tag.length;
    }
    const tail = src.slice(pos);
    out += skip > 0 ? tail : renderChunk(tail);
    return out;
  }

  window.NewsLinks = { render, linkHtml, match: (text, opts) => findMatches(String(text || ""), opts) };
})();
