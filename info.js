/* Информация: «Прогресс по уровням» - таланты, персонаж, взлом ПДА и мастерство в картах «21».
   Прокачка - дорога к станции: вы и цель стоят на ней, отметки через десять уровней, сколько осталось - в небе.
   Картина дороги - в цветах темы (road.css). Ниже та же дорога по десяткам: одна отметка - один уровень. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const fmt = n => Math.round(n).toLocaleString("ru-RU");
  const plural = (n, one, few, many) => {
    const d = n % 10,
      h = n % 100;
    return d === 1 && h !== 11 ? one : d > 1 && d < 5 && (h < 12 || h > 14) ? few : many;
  };
  const LEVELS = ["уровень", "уровня", "уровней"];
  const POINTS = ["очко", "очка", "очков"];

  /* base - что есть у новичка: персонаж, взлом и «21» начинаются с 1 уровня, очков талантов сначала нет */
  const TRACKS = [
    {
      key: "talents",
      label: "Таланты",
      rows: TALENT_LEVELS,
      base: 0,
      units: POINTS,
      need: "Нужно нанести урона",
      gain: "урона",
      cell: "За очко",
      pickFrom: "Нажмите, сколько очков у вас сейчас",
      pickTo: "Нажмите, сколько очков хотите набрать",
      next: "Следующее",
      mark: [135, "Всё древо"], // 27 талантов по 5 рангов, дальше очки копятся в запас
      full: "Набраны все очки талантов",
      pace: 200000,
      store: "gameHelperInfoTalentsFrom"
    },
    {
      key: "char",
      label: "Персонаж",
      rows: CHAR_LEVELS,
      base: 1,
      units: LEVELS,
      need: "Нужно опыта",
      gain: "опыта",
      pace: 3000,
      store: "gameHelperInfoCharFrom"
    },
    {
      key: "pda",
      label: "Взлом ПДА",
      rows: PDA_LEVELS,
      base: 1,
      units: LEVELS,
      need: "Нужно опыта взлома",
      gain: "опыта",
      store: "gameHelperInfoPdaFrom"
    },
    {
      key: "t21",
      label: "Карты «21»",
      rows: T21_LEVELS,
      base: 1,
      units: LEVELS,
      need: "Нужно мастерства",
      gain: "мастерства",
      pace: 30,
      store: "gameHelperInfoT21From"
    }
  ];
  const DEFAULTS = {
    cell: "За уровень",
    pickFrom: "Нажмите на свой уровень",
    pickTo: "Нажмите на уровень, до которого хотите дойти",
    next: "Следующий",
    last: "Максимум",
    full: "Это последний уровень"
  };
  TRACKS.forEach(t => {
    for (const k in DEFAULTS) t[k] = t[k] || DEFAULTS[k];
    t.max = t.rows.length;
  });
  const trackOf = key => TRACKS.find(t => t.key === key);
  const sum = (t, lvl) => (lvl > 0 ? t.rows[lvl - 1][2] : 0);
  const step = (t, lvl) => t.rows[lvl - 1][1];

  /* кромки дороги на картинках: пары «левая x,y,правая x,y» поперёк дороги от ног к станции, feet - дорога ближе первой
     пары. Дорога одна и та же при любом свете, на компьютере картинка лежачая, на телефоне стоячая. Сняты с самих
     картин, по ним же вырезана маска assets/levels/road.webp */
  const ROADS = {
    wide: {
      w: 1536,
      h: 1024,
      feet: "690,1030 -80,1030",
      pts: "-61,885,660,923 74,845,664,885 205,815,682,865 322,794,710,845 404,775,768,822 484,762,823,796 560,748,877,777 628,735,926,760 697,720,977,741 764,707,1023,721 826,689,1065,697 861,656,1044,655 840,644,978,636 814,638,924,628 782,632,870,622 741,627,827,616 698,620,795,612 654,610,762,605 649.3,585.5,750.3,585.7 685,575.1,778.8,577.5 721,569.6,806.1,573.2 752.6,566.1,832.4,570.2 784.8,563.1,861.2,567.4 818.7,560.4,887.2,565.1 852.4,558.2,912.4,562.9 883.4,556.7,935.6,560.9 916.2,555.4,960.2,558.9 943.5,554.3,989.7,557 963.6,552.7,1021.9,555.4 992.3,550.8,1048.5,554.1 1020.1,549.5,1075.5,552.6 1046.8,548.2,1099.2,551 1074.5,546.5,1124.7,548.4 1103.7,542.6,1146.4,543.6 1089.7,535.2,1133.1,535.1 1065.1,533,1111.3,532.8 1043.6,531.3,1090.4,530.8 1018.1,529.3,1071.4,529 996.1,527.3,1049.8,527.1 979.3,525.4,1026.8,525.3 963.8,523.3,1000.7,523.4 957.9,518.1,985.8,518.4 977.3,516.5,1001.8,516.7 998.6,515.1,1017.8,515.2 1017.2,513.6,1035.7,513.7 1033.6,512.1,1052.6,512.2 1051.4,510.5,1069.6,510.7 1068.8,509,1086,509.1 1085.4,507.5,1102.5,507.5 1101.1,505.7,1116.6,505.8 1118.5,503.4,1129.6,503.3 1135.2,498.5,1138.9,498.6"
    },
    tall: {
      w: 1024,
      h: 1536,
      feet: "1030,1424 1030,1540 -10,1540 -10,1340",
      pts: "78,1252,913,1327 161,1174,830,1259 244,1104,752,1192 335,1052,683,1122 397,1021,675,1062 451,1004,716,1027 499,987,760,1008 548,967,805,988 592,951,844,966 637,933,879,938 670,902,873,898 651,882,829,874 630,872,783,860 601,863,739,849 572,854,704,842 542,846,665,834 515,840,629,827 490,835,592,821 457,830,561,816 426,824,532,812 396,817,500,808 371,811,468,804 346,804,438,798 316.9,795.3,409.7,792.6 291.2,786.1,385.1,785.1 274.3,769.3,366.2,770.1 297,755.8,381,756 320.3,748.9,399.1,749.8 343.9,743.7,419.6,744.7 364.8,739.8,438.7,740.7 386.6,736.2,459.2,737.1 407.6,733.1,476.6,734.3 427.1,730.4,494.9,731.7 447.6,727.9,514.4,729.2 466.4,725.8,532.1,727.2 486.4,723.6,550.8,725.1 504.6,721.9,568,723.3 522.9,720.5,584.6,721.6 544.1,719,600.6,719.9 563.4,717.6,615.4,718.5 582.4,716.3,630,717 602.6,714.8,645.6,715.4 621.9,713.4,659.1,713.9 641.4,711.9,674.3,712.3 658.7,710.4,688.8,710.9 674.9,708.9,704,709.3 691.8,706.8,720,707 707.3,704.2,734,704.2 722.4,697.9,739.2,697.4 708.7,694.1,727.8,694.3 694.4,692.5,714.7,692.3 688,692,695.7,690.6"
    }
  };
  /* точки через равные куски пути; вдали куски короче, но не настолько, чтобы отметки слиплись */
  Object.values(ROADS).forEach(road => {
    const p = road.pts.split(" ").map(x => x.split(",").map(Number)),
      fine = [];
    const spline = (a, b, c, d, u) =>
      0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    for (let i = 0; i < p.length - 1; i++)
      for (let u = 0; u < 1; u += 0.1)
        fine.push(
          [0, 1, 2, 3].map(k => spline(...[-1, 0, 1, 2].map(o => p[Math.max(0, Math.min(p.length - 1, i + o))][k]), u))
        );
    fine.push(p[p.length - 1]);
    const mid = q => [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2],
      near = mid(p[0])[1],
      far = mid(p[p.length - 1])[1],
      size = y => Math.max(0, (y - far) / (near - far));
    let way = 0;
    const path = fine.map((q, i) => {
      const [x, y] = mid(q);
      if (i) {
        const [x0, y0] = mid(fine[i - 1]);
        way += Math.hypot(x - x0, y - y0) / (0.3 + Math.pow(size(y), 0.6));
      }
      return [way, ...q];
    });
    /* место на дороге: u от 0 (у ног) до 1 (станция); x, y - середина, l и r - кромки, s - размер */
    road.at = u => {
      const need = Math.max(0, Math.min(1, u)) * way;
      let lo = 1,
        hi = path.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (path[m][0] < need) lo = m + 1;
        else hi = m;
      }
      const a = path[lo - 1],
        b = path[lo],
        k = (need - a[0]) / (b[0] - a[0] || 1),
        [lx, ly, rx, ry] = [1, 2, 3, 4].map(i => a[i] + (b[i] - a[i]) * k),
        y = (ly + ry) / 2;
      return { x: (lx + rx) / 2, y, l: [lx, ly], r: [rx, ry], s: size(y) };
    };
    const dot = q => q.map(v => Math.round(v * 10) / 10).join(" ");
    /* пройденное: от ног по левой кромке до места и назад по правой; неровности края срежет маска */
    road.glow = to => {
      const n = Math.max(2, Math.ceil(to * 260)),
        left = [],
        right = [];
      for (let i = 0; i <= n; i++) {
        const q = road.at((to * i) / n);
        left.push(dot(q.l));
        right.unshift(dot(q.r));
      }
      return "M" + left.concat(right, road.feet.replaceAll(",", " ").match(/\S+ \S+/g)).join("L") + "Z";
    };
    /* полоса поперёк дороги: part - какая доля ширины (1 - от кромки до кромки); толщину сжимает сама перспектива */
    road.band = (from, to, part) => {
      const side = u => {
        const q = road.at(u),
          at = k => dot([q.x + ((q.r[0] - q.l[0]) / 2) * k, q.y + ((q.r[1] - q.l[1]) / 2) * k]);
        return [at(-part), at(part)];
      };
      const [a, b] = [side(from), side(to)];
      return `M${a[0]}L${b[0]}L${b[1]}L${a[1]}Z`;
    };
  });
  const onRoad = (t, n) => (n - t.base) / (t.max - t.base);

  /* память браузера: вкладка, свой уровень и цели */
  const TAB_KEY = "gameHelperInfoTab";
  const GOALS_KEY = "gameHelperInfoGoals";
  const PACE_KEY = "gameHelperInfoPace";
  const CALC_KEY = "gameHelperState";
  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function save(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {}
  }
  const ZP = () => window.ZonePlayers;
  const whole = v => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : 0);

  let tab = "talents",
    mode = "step",
    pick = "to",
    note = "",
    hover = 0,
    asking = false, // открыто поле «ник в игре»
    game = null; // {n, l, t, date} - вы в выгрузке Топ-100

  /* уровень, который сайт знает сам: из выгрузки игры, иначе из калькулятора */
  function known(t) {
    if (t.key !== "talents" && t.key !== "char") return null;
    if (game) {
      const v = t.key === "char" ? game.l : game.t;
      if (v > t.base || t.key === "char") return { v: Math.min(v, t.max), over: Math.max(0, v - t.max), src: "game" };
    }
    try {
      const d = JSON.parse(read(CALC_KEY) || "null");
      const v = !d
        ? 0
        : t.key === "char"
          ? whole(d.level)
          : Object.values(d.talents || {}).reduce((a, r) => a + Math.max(0, Math.min(5, whole(r))), 0);
      if (v > t.base) return { v: Math.min(v, t.max), over: 0, src: "calc" };
    } catch {}
    return null;
  }
  /* своя отметка хранится вместе с тем, что сайт знал в тот момент («40|36»): выгрузка обновилась - верим ей */
  function marked(t, auto) {
    const raw = read(t.store);
    if (raw === null || raw === "") return null;
    const [v, was] = raw.split("|");
    if (was !== undefined && auto && whole(was) !== auto.v) return null;
    const n = whole(v);
    return n >= t.base && n <= t.max ? n : null;
  }
  const MONTHS = "января,февраля,марта,апреля,мая,июня,июля,августа,сентября,октября,ноября,декабря".split(",");
  /* цели и темп: по числу на каждый вид прокачки */
  function memo(key) {
    try {
      return JSON.parse(read(key) || "{}") || {};
    } catch {
      return {};
    }
  }
  const roundGoal = (t, from) => Math.min(t.max, (Math.floor(from / 10) + 1) * 10);
  /* всё, что нужно экрану: откуда, докуда, откуда известно */
  function stateOf(t) {
    const auto = known(t),
      mine = marked(t, auto),
      set = mine !== null || !!auto,
      from = mine !== null ? mine : auto ? auto.v : t.base,
      saved = whole(memo(GOALS_KEY)[t.key]),
      to = saved > from && saved <= t.max ? saved : set ? roundGoal(t, from) : t.max;
    return { auto, mine, set, from, to, over: auto && mine === null ? auto.over : 0, done: from >= t.max };
  }

  /* разметка */
  function tracksMarkup() {
    return TRACKS.map(t => {
      const s = stateOf(t),
        on = t.key === tab,
        part = s.set ? ((s.from - t.base) / (t.max - t.base)) * 100 : 0;
      return (
        '<button type="button" class="lv-track" role="tab" data-info-tab="' +
        t.key +
        '" aria-selected="' +
        on +
        '" tabindex="' +
        (on ? 0 : -1) +
        '"><b>' +
        t.label +
        "</b><span>" +
        (s.set ? "<em>" + s.from + "</em> из " + t.max : t.max + " " + plural(t.max, ...t.units)) +
        '</span><u><u style="width:' +
        part.toFixed(1) +
        '%"></u></u></button>'
      );
    }).join("");
  }
  function endMarkup(t, which, title) {
    return (
      '<div class="lv-end" data-end="' +
      which +
      '"><button type="button" class="lv-end-name" data-pick="' +
      which +
      '">' +
      title +
      '</button><div class="lv-step"><button type="button" data-by="-1" aria-label="' +
      title +
      ': меньше"><i></i></button><input type="number" inputmode="numeric" min="' +
      (which === "from" ? t.base : t.base + 1) +
      '" max="' +
      t.max +
      '" placeholder="?" aria-label="' +
      title +
      ", " +
      t.units[2] +
      '"><button type="button" data-by="1" aria-label="' +
      title +
      ': больше"><i></i></button></div></div>'
    );
  }
  /* место отметки - середина дороги: сразу для обеих картинок, нужное выбирает CSS */
  function spotStyle(t, n) {
    return Object.entries(ROADS)
      .map(([k, road]) => {
        const q = road.at(onRoad(t, n)),
          a = "--" + (k === "wide" ? "w" : "t"),
          pc = v => (v * 100).toFixed(2) + "%";
        return `${a}x:${pc(q.x / road.w)};${a}y:${pc(q.y / road.h)};${a}s:${q.s.toFixed(3)}`;
      })
      .join(";");
  }
  /* отметки через десять уровней: огонёк посреди дороги, число над ним */
  function postsMarkup(t) {
    let html = "";
    for (let n = 10; n <= t.max; n += 10)
      html +=
        '<button type="button" class="lv-post' +
        (n === t.max ? " is-last" : n % (t.max > 100 ? 50 : t.max > 50 ? 20 : 10) ? "" : " is-big") +
        '" data-l="' +
        n +
        '" tabindex="-1" aria-hidden="true" style="' +
        spotStyle(t, n) +
        '"><b>' +
        n +
        "</b></button>";
    return html;
  }
  /* пройденное светится, впереди до цели - штрихи по оси, через каждые десять уровней - черта от кромки до кромки */
  function roadMarkup(t, s, to) {
    return Object.entries(ROADS)
      .map(([k, road]) => {
        const me = s.set ? onRoad(t, s.from) : 0,
          goal = s.done ? 1 : onRoad(t, to);
        let dash = "",
          tens = "";
        for (let u = me + 0.01; u < goal - 0.004; u += 0.014) dash += road.band(u, Math.min(goal, u + 0.007), 0.035);
        for (let n = 10; n < t.max; n += 10) {
          const u = onRoad(t, n);
          tens += road.band(u - 0.0011, u + 0.0011, 0.94);
        }
        return (
          '<svg class="lv-road lv-road-' +
          k +
          '" viewBox="0 0 ' +
          road.w +
          " " +
          road.h +
          '" aria-hidden="true">' +
          (me > 0.002 ? '<path class="lv-road-done" d="' + road.glow(me) + '"/>' : "") +
          '<path class="lv-road-tens" d="' +
          tens +
          '"/>' +
          (dash ? '<path class="lv-road-way" d="' + dash + '"/>' : "") +
          "</svg>"
        );
      })
      .join("");
  }
  /* числа отметок не лезут друг на друга и под «вы» с «целью»: важное остаётся, у соседей виден только огонёк */
  function clearLabels() {
    const box = el => el.getBoundingClientRect(),
      hit = (a, b) => a.left < b.right + 5 && b.left < a.right + 5 && a.top < b.bottom + 1 && b.top < a.bottom + 1,
      busy = [...root.querySelectorAll(".lv-mark b, .lv-mark-me > i, .lv-sum strong, .lv-sum p")].map(box),
      rank = p => (p.classList.contains("is-last") ? 0 : p.classList.contains("is-big") ? 1 : 2),
      posts = [...root.querySelectorAll(".lv-post")].map(p => {
        const { left, right, bottom } = box(p),
          x = (left + right) / 2;
        return [p, box(p.firstElementChild), { left: x, right: x, top: bottom - 4, bottom }];
      });
    posts
      .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].dataset.l - b[0].dataset.l)
      .forEach(row => {
        const [p, b] = row,
          n = +p.dataset.l;
        row.hid = n === shown.from || n === shown.to || busy.some(x => hit(x, b));
        if (!row.hid) busy.push(b);
      });
    /* огонёк, который чужое число закрыло, убираем совсем */
    posts.forEach(row => {
      const [p, , foot] = row,
        under = posts.some(o => o !== row && !o.hid && hit(o[1], foot));
      p.classList.toggle("is-hid", row.hid);
      p.classList.toggle("is-under", under);
    });
  }
  /* вы и цель на дороге: обе отметки можно тянуть мышью или пальцем */
  const isNear = (t, s, to) => !s.done && (to - s.from) / (t.max - t.base) < 0.3;
  /* подписи рядом: у ног встают друг над другом, вдали на телефоне (is-wide) - по сторонам, goal-left - цель левее вас */
  function nearClass(t, s, to) {
    if (!isNear(t, s, to)) return "";
    const me = ROADS.tall.at(onRoad(t, s.from)),
      goal = ROADS.tall.at(onRoad(t, to));
    if (me.s >= 0.4 && me.s - goal.s > 0.15) return ""; // цель намного выше по картине, подписи не встретятся
    return " is-near" + (me.s < 0.4 ? " is-wide" : "") + (goal.x < me.x ? " goal-left" : "");
  }
  function marksMarkup(t, s, to) {
    const near = nearClass(t, s, to);
    return (
      (s.done
        ? ""
        : '<div class="lv-mark lv-mark-goal' +
          near +
          '" data-drag="to" aria-hidden="true" style="' +
          spotStyle(t, to) +
          '"><i></i><b>цель ' +
          to +
          "</b></div>") +
      '<div class="lv-mark lv-mark-me' +
      near +
      (s.set ? "" : " is-unset") +
      '" data-drag="from" aria-hidden="true" style="' +
      spotStyle(t, s.set ? s.from : t.base) +
      '"><i></i><b>' +
      (s.set ? "вы " + s.from : "где вы?") +
      "</b></div>"
    );
  }
  function boardMarkup(t) {
    const un = LEVEL_UNLOCKS[t.key] || {};
    let html = "";
    for (let i = 0; i < t.max; i += 10) {
      html +=
        '<div class="lv-leg" data-leg="' +
        (i + 1) +
        '"><p><b>' +
        (i + 10) +
        "</b><span></span></p><div>" +
        t.rows
          .slice(i, i + 10)
          .map(
            ([n]) =>
              '<button type="button" class="lv-cell' +
              (n % 10 ? "" : " is-ten") +
              (un[n] ? " has-un" : "") +
              '" data-l="' +
              n +
              '" tabindex="-1"' +
              (un[n] ? ' title="' + n + " уровень: " + un[n] + '"' : "") +
              "><b>" +
              n +
              "</b><span></span></button>"
          )
          .join("") +
        "</div></div>";
    }
    return html;
  }
  /* сколько стоит весь десяток: уже пройден, идёте сейчас или впереди */
  function legText(t, s, first) {
    const last = first + 9;
    if (s.set && s.from >= last) return "пройдено";
    if (s.set && s.from >= first) return "осталось " + fmt(sum(t, last) - sum(t, s.from));
    return fmt(sum(t, last) - sum(t, first - 1)) + " " + t.gain;
  }
  const MODES = [
    ["step", t => t.cell, t => "сколько " + t.gain + " стоит " + t.units[0]],
    ["sum", () => "С нуля", t => "сколько " + t.gain + " нужно с самого начала"],
    ["left", () => "От меня", t => "сколько " + t.gain + " осталось вам"]
  ];
  function mainMarkup(t) {
    return (
      '<div class="lv-scene"><div class="lv-stage" id="lvStage"><div id="lvRoad"></div>' +
      postsMarkup(t) +
      '<div id="lvMarks"></div></div><div class="lv-sum" id="lvSum" role="status"></div>' +
      '<div class="lv-ends">' +
      endMarkup(t, "from", "Сейчас") +
      endMarkup(t, "to", "Цель") +
      '<div class="lv-src" id="lvSrc"></div></div></div>' +
      '<div class="lv-camp"><section><h2>Куда идёте</h2><div class="lv-quick" id="lvQuick"></div></section>' +
      (t.key === "pda"
        ? ""
        : '<section class="lv-pace"><h2>Когда дойдёте</h2><label><input type="text" inputmode="numeric" id="lvPace" maxlength="11" placeholder="' +
          fmt(t.pace) +
          '"><span>' +
          t.gain +
          ' в день</span></label><p id="lvDays" role="status"></p></section>') +
      '<div class="lv-more" id="lvMore"></div></div>' +
      '<div class="lv-board"><h2>Вся дорога</h2><div class="lv-head"><div class="lv-mini" id="lvMini"></div><div class="lv-modes" role="group" aria-label="Что показать под уровнями">' +
      MODES.map(
        ([k, name, about]) =>
          '<button type="button" data-mode="' + k + '" title="Под уровнями: ' + about(t) + '">' + name(t) + "</button>"
      ).join("") +
      '</div></div><p class="lv-hint" id="lvHint"></p><div class="lv-grid" id="lvGrid" role="group" aria-label="' +
      t.label +
      ": " +
      t.max +
      " " +
      plural(t.max, ...t.units) +
      '">' +
      boardMarkup(t) +
      "</div></div>"
    );
  }
  /* строка над таблицей: она прилипает, и итог не теряется, когда выбираете уровень внизу */
  function miniMarkup(t, s, to) {
    const side = (which, name, v) =>
      '<button type="button" data-pick="' +
      which +
      '" aria-pressed="' +
      (pick === which) +
      '">' +
      name +
      " <b>" +
      v +
      "</b></button>";
    return (
      side("from", "Сейчас", s.set ? s.from : "?") +
      side("to", "Цель", s.done ? t.max : to) +
      "<strong>" +
      (s.done ? "Всё пройдено" : fmt(sum(t, to) - sum(t, s.from)) + " <small>" + t.gain + "</small>") +
      "</strong>"
    );
  }

  /* содержимое под текущее состояние: эти куски одинаково собираются в браузере и при сборке страницы */
  function sumMarkup(t, s, to) {
    if (s.done)
      return (
        "<small>" +
        t.full +
        "</small><strong>" +
        t.max +
        " из " +
        t.max +
        "</strong><p>" +
        (s.over
          ? "И ещё " + s.over + " " + plural(s.over, ...t.units) + " в запасе"
          : "Всего набрано " + t.gain + ": " + fmt(sum(t, t.max))) +
        "</p>"
      );
    const k = to - s.from;
    return (
      "<small>" +
      t.need +
      "</small><strong>" +
      fmt(sum(t, to) - sum(t, s.from)) +
      "</strong><p>" +
      (s.from ? "С " + s.from : "С нуля") +
      " до " +
      to +
      ", это " +
      k +
      " " +
      plural(k, ...t.units) +
      "</p>"
    );
  }
  function quickMarkup(t, s) {
    if (s.done) return "";
    const list = [[s.from + 1, t.next]],
      ten = roundGoal(t, s.from + 1 === roundGoal(t, s.from) ? s.from + 1 : s.from);
    if (ten > s.from + 1 && ten < t.max) list.push([ten, "Ближайший рубеж"]);
    if (t.mark && t.mark[0] > s.from + 1) list.push(t.mark);
    if (t.max > s.from + 1) list.push([t.max, t.last]);
    return list
      .map(
        ([n, name]) =>
          '<button type="button" data-goal="' +
          n +
          '" aria-pressed="' +
          (n === s.to) +
          '"><b>' +
          n +
          "</b><span>" +
          name +
          "</span><em>" +
          fmt(sum(t, n) - sum(t, s.from)) +
          "</em></button>"
      )
      .join("");
  }
  function moreMarkup(t, s, to) {
    let html = "";
    if (t.key === "pda" && !s.done) {
      const need = sum(t, to) - sum(t, s.from);
      html +=
        '<section><h2>Сколько ПДА взломать, на выбор</h2><ul class="lv-pda">' +
        PDA_GAIN.map(
          ([name, xp, color]) =>
            '<li style="--p:' +
            color +
            '"><b>' +
            fmt(Math.ceil(need / xp)) +
            "</b><span>" +
            name +
            "</span><small>по " +
            xp +
            " опыта</small></li>"
        ).join("") +
        "</ul></section>";
    }
    const un = LEVEL_UNLOCKS[t.key];
    const open = un ? Object.keys(un).filter(n => n > s.from && n <= to) : [];
    if (open.length)
      html +=
        '<section><h2>Откроется по пути</h2><ul class="lv-un">' +
        open.map(n => "<li><b>" + n + "</b><span>" + un[n] + "</span></li>").join("") +
        "</ul></section>";
    return html;
  }
  /* срок при своём темпе: сегодняшний день не считаем, дата - по часам игрока */
  function daysText(t, s, to) {
    const pace = memo(PACE_KEY)[t.key];
    if (s.done) return "Вы уже на вершине";
    if (!pace) return "Впишите свой темп, и появится срок";
    const days = Math.ceil((sum(t, to) - sum(t, s.from)) / pace);
    if (days > 3650) return "Больше десяти лет";
    const d = new Date();
    const year = d.getFullYear();
    d.setDate(d.getDate() + days);
    return (
      "<b>" +
      fmt(days) +
      " " +
      plural(days, "день", "дня", "дней") +
      "</b>, к " +
      d.getDate() +
      " " +
      MONTHS[d.getMonth()] +
      (d.getFullYear() === year ? "" : " " + d.getFullYear() + " года")
    );
  }
  function srcMarkup(t, s) {
    if (t.key !== "talents" && t.key !== "char") return "";
    const esc = ZP() ? ZP().esc : String;
    if (asking)
      return (
        '<div class="lv-nick"><input type="text" id="lvNick" placeholder="Ваш ник в игре" aria-label="Ваш ник в игре" maxlength="60"></div>' +
        (game ? '<button type="button" data-me="forget">Это не я</button>' : "") +
        '<button type="button" data-me="close">Отмена</button>'
      );
    const who = game ? esc(game.n) + ", " : "";
    if (s.auto && s.mine !== null && s.mine !== s.auto.v)
      return (
        "<span>" +
        (s.auto.src === "game" ? who + "в игре " : "В калькуляторе ") +
        (s.auto.v + s.auto.over) +
        '</span><button type="button" data-me="back">Вернуть</button>'
      );
    if (s.auto && s.auto.src === "game")
      return (
        "<span>" + who + "данные игры на " + game.date + '</span><button type="button" data-me="ask">Сменить</button>'
      );
    return (
      (s.auto ? "<span>Взято из калькулятора</span>" : "") +
      (ZP() || typeof location === "undefined"
        ? '<button type="button" data-me="ask">Подставить из игры по нику</button>'
        : "")
    );
  }
  function hintText(t, s) {
    if (note) return note;
    if (pick === "from") return t.pickFrom;
    return s.done ? "Все " + t.max + " " + plural(t.max, ...t.units) + " пройдены" : t.pickTo;
  }
  function cellText(t, s, n) {
    if (mode === "left") return n <= s.from ? "" : fmt(sum(t, n) - sum(t, s.from));
    const v = mode === "sum" ? sum(t, n) : step(t, n);
    return v ? fmt(v) : "старт";
  }

  /* сборка страницы (build.js): готовый HTML первой вкладки без памяти браузера */
  const root = $("levelsRoot");
  if (!root) return;
  const shell = () =>
    '<div class="lv"><div class="lv-tracks" id="lvTracks" role="tablist" aria-label="Что прокачиваем">' +
    tracksMarkup() +
    '</div><div class="lv-main" id="lvMain" data-track="' +
    tab +
    '">' +
    mainMarkup(trackOf(tab)) +
    "</div></div>";
  if (typeof location === "undefined") {
    const t = trackOf(tab),
      s = stateOf(t);
    root.innerHTML = shell()
      .replace('id="lvSrc">', m => m + srcMarkup(t, s))
      .replace('id="lvSum" role="status">', m => m + sumMarkup(t, s, s.to))
      .replace('id="lvRoad">', m => m + roadMarkup(t, s, s.to))
      .replace('id="lvMarks">', m => m + marksMarkup(t, s, s.to))
      .replace('id="lvMini">', m => m + miniMarkup(t, s, s.to))
      .replace(/data-leg="(\d+)"><p><b>\d+<\/b><span>/g, (m, n) => m + legText(t, s, +n))
      .replace('id="lvQuick">', m => m + quickMarkup(t, s))
      .replace('id="lvHint">', m => m + t.pickFrom)
      .replace(/data-l="(\d+)"([^>]*)><b>\d+<\/b><span>/g, (m, n) => m + cellText(t, s, +n));
    return;
  }

  /* браузер */
  {
    const hash = location.hash.slice(1),
      saved = read(TAB_KEY);
    /* ссылка /info#talents, #char, #pda, #t21 важнее запомненной вкладки */
    tab = trackOf(hash) ? hash : trackOf(saved) ? saved : tab;
  }
  let shown = {},
    dragging = null;
  function moveMarks(t, s, to) {
    const me = root.querySelector(".lv-mark-me"),
      goal = root.querySelector(".lv-mark-goal");
    if (me) {
      me.setAttribute("style", spotStyle(t, s.from));
      me.lastChild.textContent = "вы " + s.from;
    }
    if (goal) {
      goal.setAttribute("style", spotStyle(t, to));
      goal.lastChild.textContent = "цель " + to;
    }
    if (me) me.className = "lv-mark lv-mark-me" + nearClass(t, s, to) + (s.set ? "" : " is-unset");
    if (goal) goal.className = "lv-mark lv-mark-goal" + nearClass(t, s, to);
    shown.lvMarks = null;
  }
  /* перерисовываем только то, что изменилось; фокус с клавиатуры остаётся на той же по счёту кнопке */
  function put(id, html) {
    const el = $(id);
    if (shown[id] === html) return;
    shown[id] = html;
    const held = [...el.querySelectorAll("button")].indexOf(document.activeElement);
    el.innerHTML = html;
    const again = held < 0 ? null : el.querySelectorAll("button")[held];
    if (again) again.focus({ preventScroll: true });
  }
  function paint() {
    const t = trackOf(tab),
      s = stateOf(t),
      to = hover > s.from && !s.done ? hover : s.to;
    if (!s.set && mode === "left") mode = "step";
    put("lvTracks", tracksMarkup());
    put("lvSum", sumMarkup(t, s, to));
    put("lvRoad", roadMarkup(t, s, to));
    if (!dragging) put("lvMarks", marksMarkup(t, s, to));
    else moveMarks(t, s, to);
    put("lvMini", miniMarkup(t, s, to));
    root.querySelectorAll(".lv-leg").forEach(leg => {
      const first = +leg.dataset.leg,
        text = legText(t, s, first),
        out = leg.querySelector("p span");
      leg.classList.toggle("is-done", s.set && s.from >= first + 9);
      leg.classList.toggle("is-here", s.set && !s.done && s.from >= first - 1 && s.from < first + 9);
      if (out.textContent !== text) out.textContent = text;
    });
    root.querySelectorAll(".lv-post").forEach(p => {
      const n = +p.dataset.l;
      p.classList.toggle("is-done", s.set && n <= s.from);
      p.classList.toggle("is-way", n > s.from && n <= to);
    });
    shown.from = s.set ? s.from : 0;
    shown.to = s.done ? 0 : to;
    clearLabels();
    put("lvQuick", quickMarkup(t, s));
    put("lvMore", moreMarkup(t, s, to));
    if ($("lvDays")) put("lvDays", daysText(t, s, to));
    put("lvHint", hintText(t, s));
    put("lvSrc", srcMarkup(t, s));
    root.querySelectorAll(".lv-end").forEach(box => {
      const which = box.dataset.end,
        from = which === "from",
        v = from ? (s.set ? s.from : null) : s.done ? t.max : s.to,
        input = box.querySelector("input");
      box.classList.toggle("is-on", which === pick);
      box.querySelector("[data-pick]").setAttribute("aria-pressed", which === pick);
      if (document.activeElement !== input || input.dataset.sync) input.value = v === null ? "" : v;
      delete input.dataset.sync;
      const [less, more] = box.querySelectorAll("[data-by]");
      less.disabled = from ? !s.set || s.from <= t.base : s.done || s.to <= s.from + 1;
      more.disabled = from ? s.from >= t.max : s.done || s.to >= t.max;
    });
    root.querySelectorAll("[data-mode]").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.mode === mode);
      b.hidden = b.dataset.mode === "left" && !s.set;
    });
    $("lvGrid").dataset.mode = mode;
    const focus = s.set ? s.from || 1 : 1,
      held = document.activeElement;
    root.querySelectorAll(".lv-cell").forEach(c => {
      const n = +c.dataset.l,
        me = s.set && n === s.from,
        goal = !s.done && n === to;
      c.classList.toggle("is-done", s.set && n < s.from);
      c.classList.toggle("is-me", me);
      c.classList.toggle("is-way", s.set && n > s.from && n < to);
      c.classList.toggle("is-goal", goal);
      c.tabIndex = held === c || (n === focus && !(held && held.classList.contains("lv-cell"))) ? 0 : -1;
      const text = me ? "вы" : cellText(t, s, n),
        span = c.lastChild;
      if (span.textContent !== text) span.textContent = text;
      c.setAttribute(
        "aria-label",
        n +
          " " +
          plural(n, ...t.units) +
          (me ? ", вы здесь" : n === s.to ? ", цель" : "") +
          ": " +
          fmt(step(t, n)) +
          " " +
          t.gain +
          ", с нуля " +
          fmt(sum(t, n))
      );
    });
  }
  function draw() {
    const t = trackOf(tab);
    hover = 0;
    note = "";
    pick = stateOf(t).set ? "to" : "from";
    if (!$("lvMain")) {
      root.innerHTML = shell();
      shown = {};
    }
    const main = $("lvMain");
    main.dataset.track = tab;
    /* картина, дорога и сталкер - те же узлы на всех вкладках, меняются только отметки и цифры: иначе сцена моргает */
    const next = document.createElement("div");
    next.innerHTML = mainMarkup(t);
    main.querySelectorAll(".lv-post").forEach(p => p.remove());
    $("lvRoad").after(...next.querySelectorAll(".lv-post"));
    [".lv-ends", ".lv-camp", ".lv-board"].forEach(s => main.querySelector(s).replaceWith(next.querySelector(s)));
    shown = { lvTracks: shown.lvTracks, lvSum: shown.lvSum, lvRoad: shown.lvRoad, lvMarks: shown.lvMarks };
    const pace = $("lvPace"),
      mine = memo(PACE_KEY)[tab];
    if (pace && mine) pace.value = fmt(mine);
    paint();
  }

  function setFrom(n, keepPick) {
    const t = trackOf(tab),
      auto = known(t);
    n = Math.max(t.base, Math.min(t.max, n));
    save(t.store, auto && auto.v === n ? null : auto ? n + "|" + auto.v : String(n));
    note = "";
    if (!keepPick) pick = "to";
    paint();
  }
  function setTo(n) {
    const t = trackOf(tab),
      s = stateOf(t),
      g = memo(GOALS_KEY);
    if (n <= s.from) {
      note = "Это уже пройдено. Чтобы изменить свой уровень, нажмите «Сейчас»";
      if (t.key === "talents") note = "Эти очки уже есть. Чтобы изменить своё число, нажмите «Сейчас»";
      paint();
      return;
    }
    g[t.key] = Math.min(t.max, n);
    save(GOALS_KEY, JSON.stringify(g));
    note = "";
    paint();
  }
  function openTab(key) {
    if (!trackOf(key) || key === tab) return;
    const swap = () => {
      const held = document.activeElement.classList.contains("lv-track");
      tab = key;
      asking = false;
      save(TAB_KEY, tab);
      /* вкладка в адресе - чтобы ссылкой можно было поделиться; запись в истории не добавляется */
      try {
        history.replaceState(history.state, "", location.pathname + location.search + "#" + tab);
      } catch {}
      draw();
      if (held) root.querySelector('.lv-track[aria-selected="true"]').focus({ preventScroll: true });
    };
    swap();
  }

  /* ваш персонаж в ночной выгрузке: «Моё место» с главной или ник, указанный здесь */
  let meRun = 0;
  function loadMe() {
    const me = ZP() && ZP().getMe(),
      run = ++meRun;
    if (!me) {
      game = null;
      paint();
      return;
    }
    ZP()
      .load()
      .then(d => {
        if (run !== meRun) return;
        const p = d.players[me.id || (d.idByNick && d.idByNick[me.n])],
          day = /^(\d\d)\.(\d\d)\./.exec(d.updated || "");
        game = p
          ? {
              n: p.n.replace(/\s+/g, " ").trim(),
              l: whole(p.l),
              t: whole(p.v && p.v[d.metrics.indexOf("talents")]),
              date: day ? +day[1] + " " + MONTHS[+day[2] - 1] : "сегодня"
            }
          : null;
        if (pick === "from" && !note && stateOf(trackOf(tab)).set) pick = "to";
        paint();
      })
      .catch(() => {});
  }
  function onMe(what) {
    const t = trackOf(tab);
    if (what === "back") {
      save(t.store, null);
      paint();
      return;
    }
    asking = what === "ask";
    if (what === "forget") ZP().setMe(null);
    paint();
    if (!asking) return;
    const input = $("lvNick");
    ZP().picker(input, me => {
      asking = false;
      save("gameHelperInfoTalentsFrom", null);
      save("gameHelperInfoCharFrom", null);
      ZP().setMe(me);
    });
    input.focus();
  }

  root.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    hover = 0;
    if (d.infoTab) openTab(d.infoTab);
    else if (d.l) pick === "from" ? setFrom(+d.l) : setTo(+d.l);
    else if (d.goal) setTo(+d.goal);
    else if (d.me) onMe(d.me);
    else if (d.pick || d.mode) {
      note = "";
      if (d.pick) pick = d.pick;
      else mode = d.mode;
      paint();
    } else if (d.by) {
      const s = stateOf(trackOf(tab)),
        which = b.closest(".lv-end").dataset.end;
      which === "from" ? setFrom(s.from + +d.by, true) : setTo(s.to + +d.by);
    }
  });
  /* поля «Сейчас» и «Цель»: считаем на каждый ввод, неверное число исправляем, когда из поля вышли */
  root.addEventListener("input", e => {
    if (e.target.id === "lvPace") {
      const all = memo(PACE_KEY);
      all[tab] = whole(e.target.value.replace(/\D/g, ""));
      save(PACE_KEY, JSON.stringify(all));
      paint();
      return;
    }
    const box = e.target.closest(".lv-end");
    if (!box || e.target.value === "") return;
    const n = whole(e.target.value),
      t = trackOf(tab);
    if (box.dataset.end === "from") {
      if (n >= t.base && n <= t.max) setFrom(n, true);
    } else if (n > stateOf(t).from && n <= t.max) setTo(n);
  });
  root.addEventListener("focusin", e => {
    const box = e.target.closest(".lv-end");
    if (!box || e.target.tagName !== "INPUT") return;
    pick = box.dataset.end;
    note = "";
    paint();
    e.target.select();
  });
  root.addEventListener("change", e => {
    if (e.target.id === "lvPace") {
      const v = memo(PACE_KEY)[tab];
      e.target.value = v ? fmt(v) : "";
      return;
    }
    const box = e.target.closest(".lv-end");
    if (!box) return;
    const n = whole(e.target.value),
      t = trackOf(tab);
    e.target.dataset.sync = "1";
    if (e.target.value === "") {
      if (box.dataset.end === "from") save(t.store, null);
      paint();
    } else if (box.dataset.end === "from") setFrom(n, true);
    else setTo(Math.max(stateOf(t).from + 1, Math.min(t.max, n)));
  });
  /* мышь над клеткой: итог показывает её, как будто это цель */
  const canHover = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const look = e => {
    const c = e.type === "pointerover" && e.target.closest(".lv-cell"),
      n = canHover && pick === "to" && c ? +c.dataset.l : 0;
    if (n === hover || (!n && e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".lv-cell")))
      return;
    hover = n;
    paint();
  };
  root.addEventListener("pointerover", look);
  root.addEventListener("pointerout", look);
  /* отметки на дороге: ближайшее к пальцу место пути, считаем по той картинке, что на экране */
  root.addEventListener("pointerdown", e => {
    const mark = e.target.closest("[data-drag]");
    if (!mark || e.button) return;
    e.preventDefault();
    const t = trackOf(tab),
      stage = $("lvStage"),
      road = ROADS[matchMedia("(max-width: 760px)").matches ? "tall" : "wide"],
      from = mark.dataset.drag === "from",
      foot = mark.getBoundingClientRect(),
      dx = foot.left + foot.width / 2 - e.clientX, // взяли за подпись - ведём всё равно от подножия отметки
      dy = foot.bottom - e.clientY,
      typed = document.activeElement;
    /* в поле с курсором число не обновляется, пока из него не выйдут */
    if (typed && typed.closest(".lv-end")) typed.blur();
    hover = 0;
    note = "";
    dragging = mark;
    stage.classList.add("is-drag");
    stage.setPointerCapture(e.pointerId);
    const move = ev => {
      const box = stage.getBoundingClientRect(),
        x = ((ev.clientX + dx - box.left) / box.width) * road.w,
        y = ((ev.clientY + dy - box.top) / box.height) * road.h,
        s = stateOf(t),
        low = from ? t.base : s.from + 1;
      let best = low,
        min = Infinity;
      for (let n = low; n <= t.max; n++) {
        const q = road.at(onRoad(t, n)),
          d = Math.hypot(q.x - x, (q.y - y) * 2);
        if (d < min) {
          min = d;
          best = n;
        }
      }
      if (from) setFrom(best);
      else if (!s.done) setTo(best);
    };
    const stop = () => {
      dragging = null;
      stage.classList.remove("is-drag");
      stage.removeEventListener("pointermove", move);
      paint();
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", stop, { once: true });
    stage.addEventListener("pointercancel", stop, { once: true });
  });
  /* стрелки по клеткам; виды прокачки листает общий обработчик вкладок в nav.js */
  root.addEventListener("keydown", e => {
    const a = document.activeElement,
      key = e.key;
    if (a.id === "lvNick" && key === "Escape") return onMe("close");
    if (!a.classList.contains("lv-cell")) return;
    const cols = getComputedStyle(a.parentElement).gridTemplateColumns.split(" ").length,
      by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[key];
    const cells = root.querySelectorAll(".lv-cell"),
      to = key === "Home" ? 0 : key === "End" ? cells.length - 1 : by ? +a.dataset.l - 1 + by : -1;
    if (!cells[to]) return;
    e.preventDefault();
    a.tabIndex = -1;
    cells[to].tabIndex = 0;
    cells[to].focus();
  });

  let tidy = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(tidy);
    tidy = requestAnimationFrame(clearLabels);
  });
  if (document.fonts) document.fonts.ready.then(clearLabels);
  document.addEventListener("zone:me", loadMe);
  /* калькулятор открыт в соседней вкладке - его уровень подставится сразу; при возврате на страницу тоже */
  window.addEventListener("storage", e => {
    if (e.key === CALC_KEY) paint();
  });
  window.addEventListener("pageshow", e => {
    if (e.persisted) paint();
  });
  draw();
  loadMe();
})();
