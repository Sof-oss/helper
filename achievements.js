/* Система достижений игроков «Сердца Зоны»: каталог, расчёт прогресса, очков и уникальные значки.
   Работает в браузере (window.ZoneAchievements) и в Node.js (для модульных тестов). */
(function (root) {
  "use strict";

  const DAY_MS = 864e5;

  /* Достижения считаются по семи классическим показателям рейтинга: рейтинг «Характеристики» известен только
     по топ-100 игры (у остальных в данных 0), поэтому на достижения и их пороги он не влияет. */
  const ACHIEVEMENT_METRICS = new Set([
    "reputation",
    "bosses",
    "stashes",
    "talents",
    "collections",
    "expeditions",
    "defense"
  ]);

  /* категории достижений */
  const CATEGORIES = [
    { key: "path", label: "Путь сталкера" },
    { key: "reputation", label: "Репутация и слава" },
    { key: "factions", label: "Группировки" },
    { key: "bosses", label: "Боссы" },
    { key: "activities", label: "Активности" },
    { key: "rhythm", label: "Ритм Зоны" },
    { key: "bursts", label: "Рекорды дня" },
    { key: "special", label: "Особые испытания" }
  ];

  /* уровни сложности (редкости): цвет рамки, подпись, порядок */
  const RARITIES = {
    common: { key: "common", label: "Обычное", color: "#8fb4c9", bg: "#15232e", order: 1 },
    rare: { key: "rare", label: "Редкое", color: "#4ec9a0", bg: "#112922", order: 2 },
    epic: { key: "epic", label: "Эпическое", color: "#b88cff", bg: "#201733", order: 3 },
    legendary: { key: "legendary", label: "Легендарное", color: "#f6c453", bg: "#2e220d", order: 4 }
  };

  /* Фиксированные пороги по убыванию. Верхняя ступень достижима и для одиночки,
     и для бойца группировки, хотя получить все награды каталога одновременно нельзя. */
  const MILESTONES = [
    { points: 14500, title: "Легенда Зоны", cls: "rk-legend", desc: "Об этом сталкере рассказывают у каждого костра." },
    { points: 11500, title: "Покоритель Зоны", cls: "rk-conqueror", desc: "За плечами самые трудные испытания Зоны." },
    { points: 9000, title: "Хранитель Зоны", cls: "rk-keeper", desc: "Берегёт секреты Зоны и передаёт их новичкам." },
    { points: 7000, title: "Герой Зоны", cls: "rk-hero", desc: "Его позывной знают по обе стороны периметра." },
    {
      points: 5000,
      title: "Страж периметра",
      cls: "rk-guard",
      desc: "Первым замечает опасность и выводит отряд из беды."
    },
    {
      points: 3500,
      title: "Мастер достижений",
      cls: "rk-master",
      desc: "Собрал внушительную коллекцию редких трофеев."
    },
    { points: 2500, title: "Ветеран Зоны", cls: "rk-veteran", desc: "Не раз возвращался оттуда, где пропадает связь." },
    { points: 1500, title: "Проводник", cls: "rk-guide", desc: "Проведёт отряд по забытой тропе даже в темноте." },
    { points: 750, title: "Опытный следопыт", cls: "rk-scout", desc: "Читает следы и находит обходы аномалий." },
    { points: 300, title: "Искатель Зоны", cls: "rk-seeker", desc: "Заходит всё дальше в поисках редких находок." },
    { points: 100, title: "Ходок", cls: "rk-walker", desc: "Освоил первые маршруты и возвращается с добычей." },
    { points: 0, title: "Начинающий сталкер", cls: "rk-novice", desc: "Делает первые шаги за периметром." }
  ];

  function rankProgress(points) {
    points = Math.max(0, Number(points) || 0);
    const index = MILESTONES.findIndex(x => points >= x.points);
    const next = MILESTONES[index - 1];
    return {
      rankTitle: MILESTONES[index].title,
      nextRank: next ? { title: next.title, points: next.points, remaining: next.points - points } : null
    };
  }

  /* Для вызовов с точной долей каталога. В досье и рейтинге сравниваем сами очки до округления процентов. */
  function scoreRank(pct) {
    return rankProgress(Math.round((pct * TOTAL_POINTS) / 100)).rankTitle;
  }

  function rankBadgeHtml(title) {
    const rank = MILESTONES.find(m => m.title === title);
    return '<span class="achp-rk-pill ' + (rank?.cls || "rk-novice") + '">' + escHtml(title) + "</span>";
  }

  /* В s хранятся только изменения. Сравниваем последние состояния двух соседних
     московских дней. Пустой день, пропуск выгрузки и первая запись не дают прироста. */
  function rhythm(player, dates, metrics) {
    const rows = Array.isArray(player.s) ? player.s : [];
    const day = i => Math.floor((dates[i] + 3 * 3600000) / DAY_MS);
    const slots = [];
    for (let k = 0; k < metrics.length; k++) if (ACHIEVEMENT_METRICS.has(metrics[k])) slots.push(k + 2);
    let best = 0,
      streak = 0,
      breadth = 0,
      priorDay = null;
    for (let j = 1; j < rows.length; j++) {
      const i = rows[j][0];
      if (!Number.isFinite(dates[i])) continue;
      const currentDay = day(i);
      const start = rows[j - 1];
      while (j + 1 < rows.length && day(rows[j + 1][0]) === currentDay) j++;
      const row = rows[j];
      /* Предыдущее состояние в сжатой истории может быть старше вчерашнего дня.
         Но снимок за вчера обязателен, и нельзя брать за базу утро этого же дня. */
      let prev = i - 1;
      while (prev >= 0 && day(prev) === currentDay) prev--;
      if (prev < 0 || day(prev) !== currentDay - 1 || start[0] > prev) continue;
      let gains = 0;
      for (const k of slots) {
        if (Number.isFinite(start[k]) && Number.isFinite(row[k]) && row[k] > start[k]) gains++;
      }
      if (!gains) continue;
      streak = priorDay === currentDay - 1 ? streak + 1 : 1;
      best = Math.max(best, streak);
      breadth = Math.max(breadth, gains);
      priorDay = currentDay;
    }
    const current = priorDay === day(dates.length - 1) ? streak : 0;
    return { best, breadth, current };
  }

  /* Дневные рекорды и число результативных дней по тем же московским суткам, что и rhythm. */
  function dailyBursts(player, dates, metrics) {
    const rows = Array.isArray(player.s) ? player.s : [];
    const day = i => Math.floor((dates[i] + 3 * 3600000) / DAY_MS);
    const idxOf = k => {
      const idx = metrics.indexOf(k);
      return idx >= 0 ? idx + 2 : -1;
    };
    const iRep = idxOf("reputation");
    const iBoss = idxOf("bosses");
    const iStash = idxOf("stashes");
    const iExp = idxOf("expeditions");
    const iDef = idxOf("defense");
    const iTal = idxOf("talents");
    const iCol = idxOf("collections");
    const gainAt = (start, row, idx) =>
      idx >= 0 && Number.isFinite(start[idx]) && Number.isFinite(row[idx]) ? Math.max(0, row[idx] - start[idx]) : 0;

    let activeDays = 0,
      maxDayRep = 0,
      maxDayBosses = 0,
      maxDayStashes = 0,
      maxDayExpeditions = 0,
      maxDayDefense = 0,
      maxDayTalents = 0,
      maxDayCollections = 0,
      maxDayMarch = 0,
      maxDayGoldRush = 0,
      stormDay = false,
      triElementsDay = false;

    for (let j = 1; j < rows.length; j++) {
      const i = rows[j][0];
      if (!Number.isFinite(dates[i])) continue;
      const currentDay = day(i);
      const start = rows[j - 1];
      while (j + 1 < rows.length && day(rows[j + 1][0]) === currentDay) j++;
      const row = rows[j];
      let prev = i - 1;
      while (prev >= 0 && day(prev) === currentDay) prev--;
      if (prev < 0 || day(prev) !== currentDay - 1 || start[0] > prev) continue;
      /* «за одни сутки» считаем только по честному окну ~24 ч между соседними снимками:
         2 декабря снимок был в 10:59 (окно 32 ч), 27 ноября - 27 ч, 1 декабря - 22 ч и т. п.
         В такие окна прирост копился за несколько суток и рекордом дня не является. */
      const windowH = (dates[row[0]] - dates[prev]) / 3600000;
      if (windowH < 23 || windowH > 25) continue;
      let anyGain = false;
      for (let k = 2; k < metrics.length + 2; k++) {
        if (Number.isFinite(start[k]) && Number.isFinite(row[k]) && row[k] > start[k]) {
          anyGain = true;
          break;
        }
      }
      if (!anyGain) continue;
      activeDays++;
      const gr = gainAt(start, row, iRep);
      const gb = gainAt(start, row, iBoss);
      const gs = gainAt(start, row, iStash);
      const ge = gainAt(start, row, iExp);
      const gd = gainAt(start, row, iDef);
      const gt = gainAt(start, row, iTal);
      const gc = gainAt(start, row, iCol);
      if (gr > maxDayRep) maxDayRep = gr;
      if (gb > maxDayBosses) maxDayBosses = gb;
      if (gs > maxDayStashes) maxDayStashes = gs;
      if (ge > maxDayExpeditions) maxDayExpeditions = ge;
      if (gd > maxDayDefense) maxDayDefense = gd;
      if (gt > maxDayTalents) maxDayTalents = gt;
      if (gc > maxDayCollections) maxDayCollections = gc;
      if (gr >= 2000 && gb >= 15 && gs >= 30) stormDay = true;
      if (gb >= 10 && ge >= 2 && gd >= 2) triElementsDay = true;
      /* составные суточные достижения: обе части должны сойтись в одни и те же сутки */
      const march = (ge >= 3 ? 1 : 0) + (gd >= 3 ? 1 : 0);
      if (march > maxDayMarch) maxDayMarch = march;
      const goldRush = (gs >= 60 ? 1 : 0) + (gb >= 25 ? 1 : 0);
      if (goldRush > maxDayGoldRush) maxDayGoldRush = goldRush;
    }

    return {
      activeDays,
      maxDayRep,
      maxDayBosses,
      maxDayStashes,
      maxDayExpeditions,
      maxDayDefense,
      maxDayTalents,
      maxDayCollections,
      maxDayMarch,
      maxDayGoldRush,
      stormDay,
      triElementsDay
    };
  }

  /* разбор строки времени в игре (p.z: «0 дней», «14 дней», «6 месяцев», «1 год» и т. п.) -> дни */
  function parseZoneDays(text) {
    if (!text) return 0;
    const s = String(text).trim().toLowerCase();
    let total = 0;
    const yearMatch = /(\d+)\s*(?:год|года|лет|г\.)/.exec(s);
    const monthMatch = /(\d+)\s*(?:месяц|месяца|месяцев|мес)/.exec(s);
    const weekMatch = /(\d+)\s*(?:недел|нед)/.exec(s);
    const dayMatch = /(\d+)\s*(?:ден|дня|дней|дн|сут)/.exec(s);
    if (yearMatch) total += Number(yearMatch[1]) * 365;
    if (monthMatch) total += Number(monthMatch[1]) * 30;
    if (weekMatch) total += Number(weekMatch[1]) * 7;
    if (dayMatch) total += Number(dayMatch[1]);
    return total;
  }

  /* разбор истории группировок (gh + dates) и текущего состояния */
  function analyzeFactions(player, dates, leaderInfo) {
    const curGroup = player.g && player.g !== "-" ? String(player.g).trim() : "";
    const gh = Array.isArray(player.gh) ? player.gh : [];
    const lastMs = Array.isArray(dates) && dates.length ? dates[dates.length - 1] : 0;

    let everInFaction = Boolean(curGroup);
    let leftCount = 0;
    let switchCount = 0;
    let maxStayDays = 0;

    const cleanName = g => (g && g !== "-" ? String(g).trim() : "");

    for (let i = 0; i < gh.length; i++) {
      const g = cleanName(gh[i][1]);
      if (g) everInFaction = true;
      if (i > 0) {
        const prev = cleanName(gh[i - 1][1]);
        if (prev && g !== prev) {
          leftCount++;
          if (g) switchCount++;
        }
      }
      if (g && Array.isArray(dates) && dates.length) {
        const from = dates[gh[i][0]];
        if (typeof from === "number") {
          const to = i + 1 < gh.length && typeof dates[gh[i + 1][0]] === "number" ? dates[gh[i + 1][0]] : lastMs;
          const days = Math.max(0, (to - from) / DAY_MS);
          if (days > maxStayDays) maxStayDays = days;
        }
      }
    }

    /* переходы вида A -> "" -> B в пределах истории также считаем сменой отряда */
    let prevNonEmpty = "";
    let distinctSwitches = 0;
    const switchTimes = [];
    for (let i = 0; i < gh.length; i++) {
      const g = cleanName(gh[i][1]);
      if (!g) continue;
      if (prevNonEmpty && g !== prevNonEmpty) {
        distinctSwitches++;
        if (Array.isArray(dates) && typeof dates[gh[i][0]] === "number") {
          switchTimes.push(dates[gh[i][0]]);
        }
      }
      prevNonEmpty = g;
    }
    const factionChanges = Math.max(switchCount, distinctSwitches);

    /* максимальное число смен группировки в пределах 30 дней */
    let maxSwitchesIn30d = 0;
    for (let l = 0, r = 0; r < switchTimes.length; r++) {
      while (switchTimes[r] - switchTimes[l] > 30 * DAY_MS) l++;
      if (r - l + 1 > maxSwitchesIn30d) maxSwitchesIn30d = r - l + 1;
    }

    /* число уникальных группировок и возвращение в прежнюю после ухода */
    const visitedFactions = new Set();
    let returnedToOldFaction = false;
    let prevStepGroup = "";
    for (let i = 0; i < gh.length; i++) {
      const g = cleanName(gh[i][1]);
      if (g) {
        if (i > 0 && g !== prevStepGroup && visitedFactions.has(g)) {
          returnedToOldFaction = true;
        }
        visitedFactions.add(g);
      }
      prevStepGroup = g;
    }
    if (curGroup) visitedFactions.add(curGroup);

    /* лидерство: leaderInfo может быть [isCurrent (0|1), ...factions] или объектом { current, ever } */
    let isCurrentLeader = false;
    let everLeader = false;
    if (Array.isArray(leaderInfo)) {
      isCurrentLeader = Boolean(leaderInfo[0]);
      everLeader = isCurrentLeader || leaderInfo.length > 1;
    } else if (leaderInfo && typeof leaderInfo === "object") {
      isCurrentLeader = Boolean(leaderInfo.current);
      everLeader = Boolean(leaderInfo.ever || leaderInfo.current);
    }

    return {
      inFactionNow: Boolean(curGroup),
      everInFaction,
      everLeft: leftCount > 0,
      leftCount,
      factionChanges,
      maxSwitchesIn30d,
      maxStayDays: Math.floor(maxStayDays),
      distinctFactions: visitedFactions.size,
      returnedToOldFaction,
      isCurrentLeader,
      everLeader
    };
  }

  /* извлечение всех показателей игрока в единый снимок */
  function extractStats(player, ctx) {
    const metrics = Array.isArray(ctx?.metrics) ? ctx.metrics : [];
    const bosses = Array.isArray(ctx?.bosses) ? ctx.bosses : [];
    const dates = Array.isArray(ctx?.dates) ? ctx.dates : [];
    const vals = Array.isArray(player.v) ? player.v : [];
    const ranks = Array.isArray(player.r) ? player.r : [];
    const bossVals = Array.isArray(player.b) ? player.b : [];

    const metricOf = k => {
      const i = metrics.indexOf(k);
      return i >= 0 ? Number(vals[i]) || 0 : 0;
    };
    const bossOf = name => {
      const i = bosses.indexOf(name);
      return i >= 0 ? Number(bossVals[i]) || 0 : 0;
    };

    const validRanks = ranks.filter((r, i) => typeof r === "number" && r > 0 && ACHIEVEMENT_METRICS.has(metrics[i]));
    const bestRank = validRanks.length ? Math.min(...validRanks) : null;
    const top100Count = validRanks.filter(r => r <= 100).length;
    const top25Count = validRanks.filter(r => r <= 25).length;
    const top10Count = validRanks.filter(r => r <= 10).length;
    const top3Count = validRanks.filter(r => r <= 3).length;
    const top1Count = validRanks.filter(r => r === 1).length;
    const rankOf = k => {
      const i = metrics.indexOf(k);
      const v = i >= 0 ? ranks[i] : null;
      return typeof v === "number" && v > 0 ? v : null;
    };
    const rankByMetric = {
      reputation: rankOf("reputation"),
      bosses: rankOf("bosses"),
      stashes: rankOf("stashes"),
      talents: rankOf("talents"),
      collections: rankOf("collections"),
      expeditions: rankOf("expeditions"),
      defense: rankOf("defense")
    };
    const bossesTypesDefeated = bosses.length
      ? bosses.reduce((acc, _, i) => acc + ((Number(bossVals[i]) || 0) > 0 ? 1 : 0), 0)
      : bossVals.filter(x => x > 0).length;

    const bossMap = {
      rat: bossOf("Крыса"),
      alpha: bossOf("Альфа-пёс"),
      boar: bossOf("Боров"),
      swamp: bossOf("Болотная тварь"),
      ghoul: bossOf("Упырь"),
      izlom: bossOf("Излом")
    };
    const bossList = [bossMap.rat, bossMap.alpha, bossMap.boar, bossMap.swamp, bossMap.ghoul, bossMap.izlom];
    const bossesAtLeast5 = bossList.filter(x => x >= 5).length;
    const bossesAtLeast10 = bossList.filter(x => x >= 10).length;
    const bossesAtLeast25 = bossList.filter(x => x >= 25).length;
    const bossesAtLeast50 = bossList.filter(x => x >= 50).length;

    const reputation = metricOf("reputation");
    const bossesTotal = metricOf("bosses");
    const stashes = metricOf("stashes");
    const talents = metricOf("talents");
    const collections = metricOf("collections");
    const expeditions = metricOf("expeditions");
    const defense = metricOf("defense");
    const allMetricsActive = [reputation, bossesTotal, stashes, talents, collections, expeditions, defense].filter(
      x => x > 0
    ).length;

    const fac = analyzeFactions(player, dates, ctx?.leaderInfo ?? player.leaderInfo);

    return {
      rhythm: rhythm(player, dates, metrics),
      bursts: dailyBursts(player, dates, metrics),
      level: Number(player.l) || 0,
      zoneDays: parseZoneDays(player.z),
      reputation,
      bossesTotal,
      stashes,
      talents,
      collections,
      expeditions,
      defense,
      fieldOps: expeditions + defense,
      allMetricsActive,
      bosses: bossMap,
      bossesTypesTotal: bosses.length || 6,
      bossesTypesDefeated,
      bossesAtLeast5,
      bossesAtLeast10,
      bossesAtLeast25,
      bossesAtLeast50,
      bestRank,
      rankByMetric,
      top100Count,
      top25Count,
      top10Count,
      top3Count,
      top1Count,
      nickChanges: Array.isArray(player.nh) ? player.nh.length : 0,
      factions: fac
    };
  }

  /* каталог игровых достижений */
  const DEFINITIONS = [
    /* ── Путь сталкера: уровень ── */
    {
      id: "lvl-5",
      category: "path",
      series: "level",
      tier: 1,
      rarity: "common",
      points: 10,
      name: "Первые шаги",
      desc: "Достичь 5 уровня",
      target: 5,
      unit: "ур.",
      icon: "lvl-1",
      value: s => s.level
    },
    {
      id: "lvl-10",
      category: "path",
      series: "level",
      tier: 2,
      rarity: "common",
      points: 20,
      name: "Опытный сталкер",
      desc: "Достичь 10 уровня",
      target: 10,
      unit: "ур.",
      icon: "lvl-2",
      value: s => s.level
    },
    {
      id: "lvl-20",
      category: "path",
      series: "level",
      tier: 3,
      rarity: "rare",
      points: 40,
      name: "Ветеран Зоны",
      desc: "Достичь 20 уровня",
      target: 20,
      unit: "ур.",
      icon: "lvl-3",
      value: s => s.level
    },
    {
      id: "lvl-25",
      category: "path",
      series: "level",
      tier: 4,
      rarity: "epic",
      points: 65,
      name: "Мастер Зоны",
      desc: "Достичь 25 уровня",
      target: 25,
      unit: "ур.",
      icon: "lvl-4",
      value: s => s.level
    },
    {
      id: "lvl-30",
      category: "path",
      series: "level",
      tier: 5,
      rarity: "legendary",
      points: 100,
      name: "Легенда Зоны",
      desc: "Достичь 30 уровня",
      target: 30,
      unit: "ур.",
      icon: "lvl-5",
      value: s => s.level
    },
    {
      id: "lvl-35",
      category: "path",
      series: "level",
      tier: 6,
      rarity: "legendary",
      points: 140,
      name: "Повелитель периметра",
      desc: "Достичь 35 уровня",
      target: 35,
      unit: "ур.",
      icon: "lvl-6",
      value: s => s.level
    },
    {
      id: "path-first-blood",
      category: "path",
      rarity: "common",
      points: 10,
      name: "Пропуск в Зону",
      desc: "Провести хотя бы 1 день в Зоне и достичь 2 уровня",
      kind: "boolean",
      target: 1,
      icon: "zone-pass",
      value: s => (s.zoneDays >= 1 && s.level >= 2 ? 1 : 0)
    },
    {
      id: "time-60",
      category: "path",
      rarity: "rare",
      points: 25,
      name: "Два месяца под выбросами",
      desc: "Провести 2 месяца (60 дней) в Зоне",
      target: 60,
      unit: "дн.",
      icon: "time-60",
      value: s => s.zoneDays
    },
    {
      id: "time-210",
      category: "path",
      rarity: "epic",
      points: 75,
      name: "Семь лун Зоны",
      desc: "Провести 7 месяцев (210 дней) в Зоне",
      target: 210,
      unit: "дн.",
      icon: "time-210",
      value: s => s.zoneDays
    },
    {
      id: "path-all-fronts",
      category: "path",
      rarity: "rare",
      points: 30,
      name: "Сталкер на все руки",
      desc: "Открыть счёт во всех 7 основных показателях Зоны",
      target: 7,
      unit: "напр.",
      icon: "all-fronts",
      value: s => s.allMetricsActive
    },
    {
      id: "path-iron-will",
      category: "path",
      rarity: "epic",
      points: 50,
      name: "Без единой маски",
      desc: "Достичь 20 уровня, ни разу не сменив позывной",
      target: 20,
      unit: "ур.",
      icon: "iron-will",
      value: s => (s.nickChanges === 0 ? s.level : 0)
    },

    /* ── Путь сталкера: время в игре ── */
    {
      id: "time-7",
      category: "path",
      series: "zone-time",
      tier: 1,
      rarity: "common",
      points: 10,
      name: "Первая неделя",
      desc: "Провести 7 дней в Зоне",
      target: 7,
      unit: "дн.",
      icon: "time-1",
      value: s => s.zoneDays
    },
    {
      id: "time-30",
      category: "path",
      series: "zone-time",
      tier: 2,
      rarity: "common",
      points: 20,
      name: "Месяц за периметром",
      desc: "Провести 1 месяц в Зоне",
      target: 30,
      unit: "дн.",
      icon: "time-2",
      value: s => s.zoneDays
    },
    {
      id: "time-90",
      category: "path",
      series: "zone-time",
      tier: 3,
      rarity: "rare",
      points: 35,
      name: "Сезон в аномалиях",
      desc: "Провести 3 месяца в Зоне",
      target: 90,
      unit: "дн.",
      icon: "time-3",
      value: s => s.zoneDays
    },
    {
      id: "time-180",
      category: "path",
      series: "zone-time",
      tier: 4,
      rarity: "epic",
      points: 60,
      name: "Полгода в Зоне",
      desc: "Провести 6 месяцев в Зоне",
      target: 180,
      unit: "дн.",
      icon: "time-4",
      value: s => s.zoneDays
    },
    {
      id: "time-365",
      category: "path",
      series: "zone-time",
      tier: 5,
      rarity: "legendary",
      points: 100,
      name: "Старожил Зоны",
      desc: "Провести 1 год в Зоне",
      target: 365,
      unit: "дн.",
      icon: "time-5",
      value: s => s.zoneDays
    },

    /* ── Репутация и слава ── */
    {
      id: "rep-1k",
      category: "reputation",
      series: "rep",
      tier: 1,
      rarity: "common",
      points: 10,
      name: "Знакомое имя",
      desc: "Набрать 1 000 репутации",
      target: 1000,
      icon: "rep-1",
      value: s => s.reputation
    },
    {
      id: "rep-10k",
      category: "reputation",
      series: "rep",
      tier: 2,
      rarity: "common",
      points: 25,
      name: "Уважаемый боец",
      desc: "Набрать 10 000 репутации",
      target: 10000,
      icon: "rep-2",
      value: s => s.reputation
    },
    {
      id: "rep-50k",
      category: "reputation",
      series: "rep",
      tier: 3,
      rarity: "rare",
      points: 50,
      name: "Авторитет Зоны",
      desc: "Набрать 50 000 репутации",
      target: 50000,
      icon: "rep-3",
      value: s => s.reputation
    },
    {
      id: "rep-150k",
      category: "reputation",
      series: "rep",
      tier: 4,
      rarity: "epic",
      points: 80,
      name: "Имя на слуху",
      desc: "Набрать 150 000 репутации",
      target: 150000,
      icon: "rep-4",
      value: s => s.reputation
    },
    {
      id: "rep-300k",
      category: "reputation",
      series: "rep",
      tier: 5,
      rarity: "legendary",
      points: 120,
      name: "Миф Зоны",
      desc: "Набрать 300 000 репутации",
      target: 300000,
      icon: "rep-5",
      value: s => s.reputation
    },
    {
      id: "rep-350k",
      category: "reputation",
      series: "rep",
      tier: 6,
      rarity: "legendary",
      points: 150,
      name: "Живая легенда",
      desc: "Набрать 350 000 репутации",
      target: 350000,
      icon: "rep-6",
      value: s => s.reputation
    },
    {
      id: "rank-50",
      category: "reputation",
      rarity: "rare",
      points: 35,
      name: "Первая полусотня",
      desc: "Войти в Топ-50 любого рейтинга",
      kind: "rank",
      target: 50,
      icon: "rank-50",
      value: s => (s.bestRank && s.bestRank <= 50 ? 1 : 0),
      rankCheck: s => s.bestRank !== null && s.bestRank <= 50
    },
    {
      id: "rank-25",
      category: "reputation",
      rarity: "rare",
      points: 45,
      name: "Гвардия Зоны",
      desc: "Войти в Топ-25 любого рейтинга",
      kind: "rank",
      target: 25,
      icon: "rank-25",
      value: s => (s.bestRank && s.bestRank <= 25 ? 1 : 0),
      rankCheck: s => s.bestRank !== null && s.bestRank <= 25
    },
    {
      id: "rank-3",
      category: "reputation",
      rarity: "legendary",
      points: 95,
      name: "На пьедестале",
      desc: "Войти в тройку лучших любого рейтинга",
      kind: "rank",
      target: 3,
      icon: "rank-3",
      value: s => (s.bestRank && s.bestRank <= 3 ? 1 : 0),
      rankCheck: s => s.bestRank !== null && s.bestRank <= 3
    },
    {
      id: "rank-100",
      category: "reputation",
      series: "rank-best",
      tier: 1,
      rarity: "rare",
      points: 25,
      name: "В сотне лучших",
      desc: "Попасть в Топ-100 любого рейтинга",
      kind: "rank",
      target: 100,
      icon: "rank-100",
      value: s => (s.bestRank && s.bestRank <= 100 ? 1 : 0),
      rankCheck: s => s.bestRank !== null && s.bestRank <= 100
    },
    {
      id: "rank-10",
      category: "reputation",
      series: "rank-best",
      tier: 2,
      rarity: "epic",
      points: 60,
      name: "Элита Зоны",
      desc: "Войти в Топ-10 любого рейтинга",
      kind: "rank",
      target: 10,
      icon: "rank-10",
      value: s => (s.bestRank && s.bestRank <= 10 ? 1 : 0),
      rankCheck: s => s.bestRank !== null && s.bestRank <= 10
    },
    {
      id: "rank-1",
      category: "reputation",
      series: "rank-best",
      tier: 3,
      rarity: "legendary",
      points: 125,
      name: "Номер один",
      desc: "Занять 1-е место в любом рейтинге",
      kind: "rank",
      target: 1,
      icon: "rank-1",
      value: s => (s.bestRank === 1 ? 1 : 0),
      rankCheck: s => s.bestRank === 1
    },
    {
      id: "multi-3",
      category: "reputation",
      series: "rank-multi",
      tier: 1,
      rarity: "epic",
      points: 55,
      name: "Универсал",
      desc: "Войти в Топ-100 сразу в 3 рейтингах",
      target: 3,
      unit: "рейт.",
      icon: "multi-3",
      value: s => s.top100Count
    },
    {
      id: "multi-7",
      category: "reputation",
      series: "rank-multi",
      tier: 2,
      rarity: "legendary",
      points: 130,
      name: "Повелитель рейтингов",
      desc: "Войти в Топ-100 во всех 7 рейтингах",
      target: 7,
      unit: "рейт.",
      icon: "multi-7",
      value: s => s.top100Count
    },
    {
      id: "nick-change",
      category: "reputation",
      rarity: "common",
      points: 15,
      name: "Новое имя",
      desc: "Сменить позывной в Зоне",
      kind: "boolean",
      target: 1,
      icon: "dogtag",
      value: s => (s.nickChanges > 0 ? 1 : 0)
    },
    {
      id: "multi-5",
      category: "reputation",
      rarity: "epic",
      points: 85,
      name: "Пятикратный мастер",
      desc: "Войти в Топ-100 сразу в 5 рейтингах",
      target: 5,
      unit: "рейт.",
      icon: "multi-5",
      value: s => s.top100Count
    },
    {
      id: "elite-3",
      category: "reputation",
      series: "rank-elite",
      tier: 1,
      rarity: "legendary",
      points: 110,
      name: "Тройная корона",
      desc: "Войти в Топ-10 сразу в 3 рейтингах",
      target: 3,
      unit: "рейт.",
      icon: "elite-3",
      value: s => s.top10Count
    },
    {
      id: "elite-5",
      category: "reputation",
      series: "rank-elite",
      tier: 2,
      rarity: "legendary",
      points: 150,
      name: "Совет Зоны",
      desc: "Войти в Топ-10 сразу в 5 рейтингах",
      target: 5,
      unit: "рейт.",
      icon: "elite-5",
      value: s => s.top10Count
    },
    {
      id: "nick-3",
      category: "reputation",
      series: "nick-master",
      tier: 1,
      rarity: "rare",
      points: 30,
      name: "Многоликий",
      desc: "Сменить позывной 3 раза",
      target: 3,
      unit: "раз",
      icon: "nick-3",
      value: s => s.nickChanges
    },
    {
      id: "nick-5",
      category: "reputation",
      series: "nick-master",
      tier: 2,
      rarity: "epic",
      points: 55,
      name: "Призрак без лица",
      desc: "Сменить позывной 5 раз",
      target: 5,
      unit: "раз",
      icon: "nick-5",
      value: s => s.nickChanges
    },

    /* ── Группировки ── */
    {
      id: "fac-join",
      category: "factions",
      rarity: "common",
      points: 15,
      name: "Под знамёнами",
      desc: "Вступить в группировку",
      kind: "boolean",
      target: 1,
      icon: "fac-join",
      value: s => (s.factions.everInFaction ? 1 : 0)
    },
    {
      id: "fac-leave",
      category: "factions",
      rarity: "common",
      points: 20,
      name: "Вольный ветер",
      desc: "Покинуть группировку или сменить отряд",
      kind: "boolean",
      target: 1,
      icon: "fac-leave",
      value: s => (s.factions.everLeft ? 1 : 0)
    },
    {
      id: "fac-nomad",
      category: "factions",
      rarity: "rare",
      points: 35,
      name: "Кочевник Зоны",
      desc: "Сменить группировку 2 раза",
      target: 2,
      unit: "раз",
      icon: "fac-nomad",
      value: s => s.factions.factionChanges
    },
    {
      id: "fac-frequent",
      category: "factions",
      rarity: "epic",
      points: 65,
      name: "Перекати-поле",
      desc: "Сменить группировку 3 раза за 30 дней",
      target: 3,
      unit: "раз",
      icon: "fac-frequent",
      value: s => s.factions.maxSwitchesIn30d
    },
    {
      id: "fac-leader-now",
      category: "factions",
      rarity: "epic",
      points: 60,
      name: "Действующий командир",
      desc: "Возглавлять группировку в данный момент",
      kind: "boolean",
      target: 1,
      icon: "fac-cmd",
      value: s => (s.factions.isCurrentLeader ? 1 : 0)
    },
    {
      id: "fac-leader-ever",
      category: "factions",
      rarity: "epic",
      points: 75,
      name: "Главенство в отряде",
      desc: "Стать лидером группировки",
      kind: "boolean",
      target: 1,
      icon: "fac-leader",
      value: s => (s.factions.everLeader ? 1 : 0)
    },
    {
      id: "fac-stay-7",
      category: "factions",
      series: "fac-stay",
      tier: 1,
      rarity: "common",
      points: 15,
      name: "Свой среди своих",
      desc: "Пробыть 7 дней подряд в одной группировке",
      target: 7,
      unit: "дн.",
      icon: "stay-1",
      value: s => s.factions.maxStayDays
    },
    {
      id: "fac-stay-14",
      category: "factions",
      series: "fac-stay",
      tier: 2,
      rarity: "common",
      points: 25,
      name: "Плечом к плечу",
      desc: "Пробыть 14 дней подряд в одной группировке",
      target: 14,
      unit: "дн.",
      icon: "stay-2",
      value: s => s.factions.maxStayDays
    },
    {
      id: "fac-stay-30",
      category: "factions",
      series: "fac-stay",
      tier: 3,
      rarity: "rare",
      points: 45,
      name: "Верность отряду",
      desc: "Пробыть 30 дней подряд в одной группировке",
      target: 30,
      unit: "дн.",
      icon: "stay-3",
      value: s => s.factions.maxStayDays
    },
    {
      id: "fac-stay-90",
      category: "factions",
      series: "fac-stay",
      tier: 4,
      rarity: "epic",
      points: 85,
      name: "Хранитель знамени",
      desc: "Пробыть 90 дней подряд в одной группировке",
      target: 90,
      unit: "дн.",
      icon: "stay-4",
      value: s => s.factions.maxStayDays
    },
    {
      id: "fac-stay-180",
      category: "factions",
      series: "fac-stay",
      tier: 5,
      rarity: "legendary",
      points: 130,
      name: "Несгибаемый ветеран",
      desc: "Пробыть 180 дней подряд в одной группировке",
      target: 180,
      unit: "дн.",
      icon: "stay-5",
      value: s => s.factions.maxStayDays
    },
    {
      id: "fac-lone-15",
      category: "factions",
      series: "lone-wolf",
      tier: 1,
      rarity: "rare",
      points: 35,
      name: "Волк-одиночка",
      desc: "Достичь 15 уровня, никогда не вступая в группировку",
      target: 15,
      unit: "ур.",
      icon: "lone-1",
      value: s => (s.factions.everInFaction ? 0 : s.level)
    },
    {
      id: "fac-lone-20",
      category: "factions",
      series: "lone-wolf",
      tier: 2,
      rarity: "epic",
      points: 75,
      name: "Свободный сталкер",
      desc: "Достичь 20 уровня, никогда не вступая в группировку",
      target: 20,
      unit: "ур.",
      icon: "lone-2",
      value: s => (s.factions.everInFaction ? 0 : s.level)
    },
    {
      id: "fac-lone-top",
      category: "factions",
      rarity: "epic",
      points: 80,
      name: "Соло в Топ-100",
      desc: "Войти в Топ-100 без вступления в группировку",
      kind: "boolean",
      target: 1,
      icon: "lone-top",
      value: s => (!s.factions.everInFaction && s.top100Count > 0 ? 1 : 0)
    },
    {
      id: "fac-lone-rep",
      category: "factions",
      rarity: "epic",
      points: 70,
      name: "Авторитет без нашивки",
      desc: "Набрать 50 000 репутации, никогда не состоя в группировке",
      target: 50000,
      series: "lone-rep",
      tier: 1,
      icon: "lone-rep",
      value: s => (s.factions.everInFaction ? 0 : s.reputation)
    },
    {
      id: "fac-boomerang",
      category: "factions",
      rarity: "rare",
      points: 40,
      name: "Возвращение домой",
      desc: "Покинуть группировку и позже вернуться в неё снова",
      kind: "boolean",
      target: 1,
      icon: "fac-return",
      value: s => (s.factions.returnedToOldFaction ? 1 : 0)
    },
    {
      id: "fac-tri-flags",
      category: "factions",
      series: "fac-flags",
      tier: 1,
      rarity: "rare",
      points: 45,
      name: "Под тремя знамёнами",
      desc: "Побывать в 3 разных группировках",
      target: 3,
      unit: "отр.",
      icon: "fac-flags-3",
      value: s => s.factions.distinctFactions
    },
    {
      id: "fac-quad-flags",
      category: "factions",
      series: "fac-flags",
      tier: 2,
      rarity: "epic",
      points: 80,
      name: "Четыре штандарта",
      desc: "Побывать в 4 разных группировках",
      target: 4,
      unit: "отр.",
      icon: "fac-flags-4",
      value: s => s.factions.distinctFactions
    },
    {
      id: "fac-veteran-5",
      category: "factions",
      rarity: "epic",
      points: 70,
      name: "Ветеран переходов",
      desc: "Сменить группировку 5 раз за всё время",
      target: 5,
      unit: "раз",
      icon: "fac-vet-5",
      value: s => s.factions.factionChanges
    },

    /* ── Боссы: общие победы ── */
    {
      id: "boss-10",
      category: "bosses",
      series: "boss-total",
      tier: 1,
      rarity: "common",
      points: 10,
      name: "Первая кровь",
      desc: "Победить 10 любых боссов",
      target: 10,
      icon: "boss-1",
      value: s => s.bossesTotal
    },
    {
      id: "boss-100",
      category: "bosses",
      series: "boss-total",
      tier: 2,
      rarity: "common",
      points: 25,
      name: "Охотник на мутантов",
      desc: "Победить 100 любых боссов",
      target: 100,
      icon: "boss-2",
      value: s => s.bossesTotal
    },
    {
      id: "boss-500",
      category: "bosses",
      series: "boss-total",
      tier: 3,
      rarity: "rare",
      points: 50,
      name: "Зверобой",
      desc: "Победить 500 любых боссов",
      target: 500,
      icon: "boss-3",
      value: s => s.bossesTotal
    },
    {
      id: "boss-1500",
      category: "bosses",
      series: "boss-total",
      tier: 4,
      rarity: "epic",
      points: 85,
      name: "Гроза мутантов",
      desc: "Победить 1 500 любых боссов",
      target: 1500,
      icon: "boss-4",
      value: s => s.bossesTotal
    },
    {
      id: "boss-first",
      category: "bosses",
      rarity: "common",
      points: 5,
      name: "Боевое крещение",
      desc: "Одержать первую победу над любым боссом",
      target: 1,
      icon: "boss-0",
      value: s => s.bossesTotal
    },
    {
      id: "boss-2500",
      category: "bosses",
      series: "boss-total",
      tier: 5,
      rarity: "legendary",
      points: 125,
      name: "Истребитель Зоны",
      desc: "Победить 2 500 любых боссов",
      target: 2500,
      icon: "boss-5",
      value: s => s.bossesTotal
    },
    {
      id: "boss-3000",
      category: "bosses",
      series: "boss-total",
      tier: 6,
      rarity: "legendary",
      points: 150,
      name: "Абсолютный хищник",
      desc: "Победить 3 000 любых боссов",
      target: 3000,
      icon: "boss-6",
      value: s => s.bossesTotal
    },

    /* ── Боссы: конкретные боссы (с уникальными портретами боссов) ── */
    {
      id: "rat-50",
      category: "bosses",
      series: "boss-rat",
      tier: 1,
      rarity: "common",
      points: 15,
      name: "Крысолов",
      desc: "Победить 50 Крыс",
      target: 50,
      bossImg: "/assets/bosses/rat-cut.webp",
      tierMark: "I",
      icon: "boss-rat-1",
      value: s => s.bosses.rat
    },
    {
      id: "rat-500",
      category: "bosses",
      series: "boss-rat",
      tier: 2,
      rarity: "rare",
      points: 45,
      name: "Гроза подземелий",
      desc: "Победить 500 Крыс",
      target: 500,
      bossImg: "/assets/bosses/rat-cut.webp",
      tierMark: "II",
      icon: "boss-rat-2",
      value: s => s.bosses.rat
    },
    {
      id: "alpha-25",
      category: "bosses",
      series: "boss-alpha",
      tier: 1,
      rarity: "common",
      points: 20,
      name: "Волкодав",
      desc: "Победить 25 Альфа-псов",
      target: 25,
      bossImg: "/assets/bosses/alpha-cut.webp",
      tierMark: "I",
      icon: "boss-alpha-1",
      value: s => s.bosses.alpha
    },
    {
      id: "alpha-250",
      category: "bosses",
      series: "boss-alpha",
      tier: 2,
      rarity: "epic",
      points: 55,
      name: "Вожак стаи",
      desc: "Победить 250 Альфа-псов",
      target: 250,
      bossImg: "/assets/bosses/alpha-cut.webp",
      tierMark: "II",
      icon: "boss-alpha-2",
      value: s => s.bosses.alpha
    },
    {
      id: "boar-15",
      category: "bosses",
      series: "boss-boar",
      tier: 1,
      rarity: "common",
      points: 20,
      name: "Загонщик",
      desc: "Победить 15 Боровов",
      target: 15,
      bossImg: "/assets/bosses/boar-cut.webp",
      tierMark: "I",
      icon: "boss-boar-1",
      value: s => s.bosses.boar
    },
    {
      id: "boar-150",
      category: "bosses",
      series: "boss-boar",
      tier: 2,
      rarity: "epic",
      points: 60,
      name: "Король свалки",
      desc: "Победить 150 Боровов",
      target: 150,
      bossImg: "/assets/bosses/boar-cut.webp",
      tierMark: "II",
      icon: "boss-boar-2",
      value: s => s.bosses.boar
    },
    {
      id: "swamp-10",
      category: "bosses",
      series: "boss-swamp",
      tier: 1,
      rarity: "rare",
      points: 30,
      name: "Болотный следопыт",
      desc: "Победить 10 Болотных тварей",
      target: 10,
      bossImg: "/assets/bosses/swamp-cut.webp",
      tierMark: "I",
      icon: "boss-swamp-1",
      value: s => s.bosses.swamp
    },
    {
      id: "swamp-75",
      category: "bosses",
      series: "boss-swamp",
      tier: 2,
      rarity: "epic",
      points: 75,
      name: "Хозяин топей",
      desc: "Победить 75 Болотных тварей",
      target: 75,
      bossImg: "/assets/bosses/swamp-cut.webp",
      tierMark: "II",
      icon: "boss-swamp-2",
      value: s => s.bosses.swamp
    },
    {
      id: "ghoul-5",
      category: "bosses",
      series: "boss-ghoul",
      tier: 1,
      rarity: "rare",
      points: 40,
      name: "Ночной дозор",
      desc: "Победить 5 Упырей",
      target: 5,
      bossImg: "/assets/bosses/ghoul-cut.webp",
      tierMark: "I",
      icon: "boss-ghoul-1",
      value: s => s.bosses.ghoul
    },
    {
      id: "ghoul-20",
      category: "bosses",
      series: "boss-ghoul",
      tier: 2,
      rarity: "epic",
      points: 90,
      name: "Охотник на нежить",
      desc: "Победить 20 Упырей",
      target: 20,
      bossImg: "/assets/bosses/ghoul-cut.webp",
      tierMark: "II",
      icon: "boss-ghoul-2",
      value: s => s.bosses.ghoul
    },
    {
      id: "izlom-1",
      category: "bosses",
      series: "boss-izlom",
      tier: 1,
      rarity: "rare",
      points: 50,
      name: "Разлом",
      desc: "Победить Излома хотя бы 1 раз",
      target: 1,
      bossImg: "/assets/bosses/izlom-cut.webp",
      tierMark: "I",
      icon: "boss-izlom-1",
      value: s => s.bosses.izlom
    },
    {
      id: "izlom-10",
      category: "bosses",
      series: "boss-izlom",
      tier: 2,
      rarity: "legendary",
      points: 115,
      name: "Покоритель Излома",
      desc: "Победить 10 Изломов",
      target: 10,
      bossImg: "/assets/bosses/izlom-cut.webp",
      tierMark: "II",
      icon: "boss-izlom-2",
      value: s => s.bosses.izlom
    },
    {
      id: "boss-all",
      category: "bosses",
      rarity: "epic",
      points: 65,
      name: "Полный бестиарий",
      desc: "Победить каждого из 6 боссов хотя бы по разу",
      target: 6,
      unit: "боссов",
      icon: "bestiary",
      value: s => s.bossesTypesDefeated
    },
    {
      id: "rat-1000",
      category: "bosses",
      series: "boss-rat",
      tier: 3,
      rarity: "epic",
      points: 80,
      name: "Бич подземелий",
      desc: "Победить 1 000 Крыс",
      target: 1000,
      bossImg: "/assets/bosses/rat-cut.webp",
      tierMark: "III",
      icon: "boss-rat-3",
      value: s => s.bosses.rat
    },
    {
      id: "alpha-750",
      category: "bosses",
      series: "boss-alpha",
      tier: 3,
      rarity: "legendary",
      points: 100,
      name: "Альфа-охотник",
      desc: "Победить 750 Альфа-псов",
      target: 750,
      bossImg: "/assets/bosses/alpha-cut.webp",
      tierMark: "III",
      icon: "boss-alpha-3",
      value: s => s.bosses.alpha
    },
    {
      id: "boar-400",
      category: "bosses",
      series: "boss-boar",
      tier: 3,
      rarity: "legendary",
      points: 105,
      name: "Потрошитель свалки",
      desc: "Победить 400 Боровов",
      target: 400,
      bossImg: "/assets/bosses/boar-cut.webp",
      tierMark: "III",
      icon: "boss-boar-3",
      value: s => s.bosses.boar
    },
    {
      id: "swamp-150",
      category: "bosses",
      series: "boss-swamp",
      tier: 3,
      rarity: "legendary",
      points: 115,
      name: "Властитель болот",
      desc: "Победить 150 Болотных тварей",
      target: 150,
      bossImg: "/assets/bosses/swamp-cut.webp",
      tierMark: "III",
      icon: "boss-swamp-3",
      value: s => s.bosses.swamp
    },
    {
      id: "ghoul-50",
      category: "bosses",
      series: "boss-ghoul",
      tier: 3,
      rarity: "legendary",
      points: 130,
      name: "Рассветный страж",
      desc: "Победить 50 Упырей",
      target: 50,
      bossImg: "/assets/bosses/ghoul-cut.webp",
      tierMark: "III",
      icon: "boss-ghoul-3",
      value: s => s.bosses.ghoul
    },
    {
      id: "izlom-15",
      category: "bosses",
      series: "boss-izlom",
      tier: 3,
      rarity: "legendary",
      points: 145,
      name: "Сокрушитель аномалии",
      desc: "Победить 15 Изломов",
      target: 15,
      bossImg: "/assets/bosses/izlom-cut.webp",
      tierMark: "III",
      icon: "boss-izlom-3",
      value: s => s.bosses.izlom
    },
    {
      id: "boss-all-5",
      category: "bosses",
      series: "boss-mastery",
      tier: 1,
      rarity: "epic",
      points: 80,
      name: "Опытный бестиарий",
      desc: "Победить каждого из 6 боссов не менее 5 раз",
      target: 6,
      unit: "боссов",
      icon: "bestiary-5",
      value: s => s.bossesAtLeast5
    },
    {
      id: "boss-all-10",
      category: "bosses",
      series: "boss-mastery",
      tier: 2,
      rarity: "legendary",
      points: 125,
      name: "Энциклопедия мутантов",
      desc: "Победить каждого из 6 боссов не менее 10 раз",
      target: 6,
      unit: "боссов",
      icon: "bestiary-10",
      value: s => s.bossesAtLeast10
    },

    /* ── Активности Зоны ── */
    {
      id: "stash-100",
      category: "activities",
      series: "stashes",
      tier: 1,
      rarity: "common",
      points: 10,
      name: "Кладоискатель",
      desc: "Найти 100 тайников",
      target: 100,
      icon: "stash-1",
      value: s => s.stashes
    },
    {
      id: "stash-1000",
      category: "activities",
      series: "stashes",
      tier: 2,
      rarity: "rare",
      points: 30,
      name: "Мародёр",
      desc: "Найти 1 000 тайников",
      target: 1000,
      icon: "stash-2",
      value: s => s.stashes
    },
    {
      id: "stash-5000",
      category: "activities",
      series: "stashes",
      tier: 3,
      rarity: "epic",
      points: 75,
      name: "Хранитель схронов",
      desc: "Найти 5 000 тайников",
      target: 5000,
      icon: "stash-3",
      value: s => s.stashes
    },
    {
      id: "tal-10",
      category: "activities",
      series: "talents",
      tier: 1,
      rarity: "common",
      points: 15,
      name: "Ученик Зоны",
      desc: "Изучить 10 талантов",
      target: 10,
      icon: "tal-1",
      value: s => s.talents
    },
    {
      id: "tal-40",
      category: "activities",
      series: "talents",
      tier: 2,
      rarity: "rare",
      points: 45,
      name: "Мастер ремесла",
      desc: "Изучить 40 талантов",
      target: 40,
      icon: "tal-2",
      value: s => s.talents
    },
    {
      id: "tal-100",
      category: "activities",
      series: "talents",
      tier: 3,
      rarity: "legendary",
      points: 100,
      name: "Гений Зоны",
      desc: "Изучить 100 талантов",
      target: 100,
      icon: "tal-3",
      value: s => s.talents
    },
    {
      id: "col-10",
      category: "activities",
      series: "collections",
      tier: 1,
      rarity: "common",
      points: 15,
      name: "Собиратель",
      desc: "Собрать 10 коллекций",
      target: 10,
      icon: "col-1",
      value: s => s.collections
    },
    {
      id: "col-50",
      category: "activities",
      series: "collections",
      tier: 2,
      rarity: "rare",
      points: 50,
      name: "Антиквар",
      desc: "Собрать 50 коллекций",
      target: 50,
      icon: "col-2",
      value: s => s.collections
    },
    {
      id: "col-120",
      category: "activities",
      series: "collections",
      tier: 3,
      rarity: "legendary",
      points: 95,
      name: "Хранитель артефактов",
      desc: "Собрать 120 коллекций",
      target: 120,
      icon: "col-3",
      value: s => s.collections
    },
    {
      id: "exp-25",
      category: "activities",
      series: "expeditions",
      tier: 1,
      rarity: "common",
      points: 15,
      name: "Разведчик",
      desc: "Совершить 25 вылазок",
      target: 25,
      icon: "exp-1",
      value: s => s.expeditions
    },
    {
      id: "exp-100",
      category: "activities",
      series: "expeditions",
      tier: 2,
      rarity: "rare",
      points: 45,
      name: "Проводник",
      desc: "Совершить 100 вылазок",
      target: 100,
      icon: "exp-2",
      value: s => s.expeditions
    },
    {
      id: "exp-200",
      category: "activities",
      series: "expeditions",
      tier: 3,
      rarity: "epic",
      points: 85,
      name: "Первопроходец",
      desc: "Совершить 200 вылазок",
      target: 200,
      icon: "exp-3",
      value: s => s.expeditions
    },
    {
      id: "def-25",
      category: "activities",
      series: "defense",
      tier: 1,
      rarity: "common",
      points: 15,
      name: "Часовой",
      desc: "Провести 25 защит лагеря",
      target: 25,
      icon: "def-1",
      value: s => s.defense
    },
    {
      id: "def-100",
      category: "activities",
      series: "defense",
      tier: 2,
      rarity: "rare",
      points: 45,
      name: "Защитник периметра",
      desc: "Провести 100 защит лагеря",
      target: 100,
      icon: "def-2",
      value: s => s.defense
    },
    {
      id: "def-200",
      category: "activities",
      series: "defense",
      tier: 3,
      rarity: "epic",
      points: 85,
      name: "Несокрушимый щит",
      desc: "Провести 200 защит лагеря",
      target: 200,
      icon: "def-3",
      value: s => s.defense
    },
    {
      id: "stash-10",
      category: "activities",
      rarity: "common",
      points: 5,
      name: "Первый схрон",
      desc: "Найти 10 тайников",
      target: 10,
      icon: "stash-0",
      value: s => s.stashes
    },
    {
      id: "stash-10000",
      category: "activities",
      series: "stashes",
      tier: 4,
      rarity: "legendary",
      points: 130,
      name: "Владыка тайников",
      desc: "Найти 10 000 тайников",
      target: 10000,
      icon: "stash-4",
      value: s => s.stashes
    },
    {
      id: "tal-120",
      category: "activities",
      series: "talents",
      tier: 4,
      rarity: "legendary",
      points: 130,
      name: "Архитектор билдов",
      desc: "Изучить 120 талантов",
      target: 120,
      icon: "tal-4",
      value: s => s.talents
    },
    {
      id: "col-150",
      category: "activities",
      series: "collections",
      tier: 4,
      rarity: "legendary",
      points: 130,
      name: "Музей Зоны",
      desc: "Собрать 150 коллекций",
      target: 150,
      icon: "col-4",
      value: s => s.collections
    },
    {
      id: "exp-300",
      category: "activities",
      series: "expeditions",
      tier: 4,
      rarity: "legendary",
      points: 125,
      name: "Легенда рейдов",
      desc: "Совершить 300 вылазок",
      target: 300,
      icon: "exp-4",
      value: s => s.expeditions
    },
    {
      id: "def-300",
      category: "activities",
      series: "defense",
      tier: 4,
      rarity: "legendary",
      points: 125,
      name: "Бастион лагеря",
      desc: "Провести 300 защит лагеря",
      target: 300,
      icon: "def-4",
      value: s => s.defense
    },
    {
      id: "field-100",
      category: "activities",
      series: "field-ops",
      tier: 1,
      rarity: "rare",
      points: 30,
      name: "Полевой оперативник",
      desc: "Провести 100 вылазок и защит лагеря в сумме",
      target: 100,
      icon: "field-1",
      value: s => s.fieldOps
    },
    {
      id: "field-500",
      category: "activities",
      series: "field-ops",
      tier: 2,
      rarity: "legendary",
      points: 110,
      name: "Бессменный караул",
      desc: "Провести 500 вылазок и защит лагеря в сумме",
      target: 500,
      icon: "field-2",
      value: s => s.fieldOps
    },
    {
      id: "trail-3",
      name: "На связи",
      desc: "Увеличить хотя бы один показатель 3 дня подряд",
      category: "rhythm",
      rarity: "common",
      points: 10,
      target: 3,
      series: "trail",
      tier: 1,
      icon: "trail-3",
      unit: "дн.",
      value: s => s.rhythm.best
    },
    {
      id: "trail-7",
      name: "Семь рассветов",
      desc: "Увеличивать хотя бы один показатель 7 дней подряд",
      category: "rhythm",
      rarity: "rare",
      points: 25,
      target: 7,
      series: "trail",
      tier: 2,
      icon: "trail-7",
      unit: "дн.",
      value: s => s.rhythm.best
    },
    {
      id: "trail-21",
      name: "Дальний ход",
      desc: "Увеличивать хотя бы один показатель 21 день подряд",
      category: "rhythm",
      rarity: "epic",
      points: 55,
      target: 21,
      series: "trail",
      tier: 3,
      icon: "trail-21",
      unit: "дн.",
      value: s => s.rhythm.best
    },
    {
      id: "pulse-4",
      name: "Широкий шаг",
      desc: "За день увеличить хотя бы 4 из 7 показателей",
      category: "rhythm",
      rarity: "rare",
      points: 20,
      target: 4,
      series: "pulse",
      tier: 1,
      icon: "pulse-4",
      unit: "показ.",
      value: s => s.rhythm.breadth
    },
    {
      id: "pulse-7",
      name: "Полный спектр",
      desc: "За день увеличить все 7 показателей",
      category: "rhythm",
      rarity: "epic",
      points: 60,
      target: 7,
      series: "pulse",
      tier: 2,
      icon: "pulse-7",
      unit: "показ.",
      value: s => s.rhythm.breadth
    },
    {
      id: "trail-45",
      name: "Железная дисциплина",
      desc: "Увеличивать хотя бы один показатель 45 дней подряд",
      category: "rhythm",
      rarity: "epic",
      points: 85,
      target: 45,
      series: "trail",
      tier: 4,
      icon: "trail-45",
      unit: "дн.",
      value: s => s.rhythm.best
    },
    {
      id: "trail-60",
      name: "Непрерывный дозор",
      desc: "Увеличивать хотя бы один показатель 60 дней подряд",
      category: "rhythm",
      rarity: "legendary",
      points: 120,
      target: 60,
      series: "trail",
      tier: 5,
      icon: "trail-60",
      unit: "дн.",
      value: s => s.rhythm.best
    },
    {
      id: "active-30",
      name: "Месяц на ходу",
      desc: "Отметиться ростом показателей в 30 разных дней по истории",
      category: "rhythm",
      rarity: "rare",
      points: 30,
      target: 30,
      series: "active-days",
      tier: 1,
      icon: "active-30",
      unit: "дн.",
      value: s => s.bursts.activeDays
    },
    {
      id: "active-60",
      name: "Два месяца на ногах",
      desc: "Отметиться ростом показателей в 60 разных дней по истории",
      category: "rhythm",
      rarity: "epic",
      points: 70,
      target: 60,
      series: "active-days",
      tier: 2,
      icon: "active-60",
      unit: "дн.",
      value: s => s.bursts.activeDays
    },

    /* ── Рекорды дня (суточные рывки по снимкам МСК) ── */
    {
      id: "day-rep-2k",
      name: "Ударная смена",
      desc: "Набрать 2 000 репутации за одни сутки",
      category: "bursts",
      rarity: "rare",
      points: 30,
      target: 2000,
      series: "day-rep",
      tier: 1,
      icon: "day-rep-1",
      value: s => s.bursts.maxDayRep
    },
    {
      id: "day-rep-5k",
      name: "Легендарный рейд",
      desc: "Набрать 5 000 репутации за одни сутки",
      category: "bursts",
      rarity: "epic",
      points: 75,
      target: 5000,
      series: "day-rep",
      tier: 2,
      icon: "day-rep-2",
      value: s => s.bursts.maxDayRep
    },
    {
      id: "day-boss-20",
      name: "День охоты",
      desc: "Победить 20 боссов за одни сутки",
      category: "bursts",
      rarity: "rare",
      points: 30,
      target: 20,
      series: "day-boss",
      tier: 1,
      icon: "day-boss-1",
      value: s => s.bursts.maxDayBosses
    },
    {
      id: "day-boss-35",
      name: "Зачистка сектора",
      desc: "Победить 35 боссов за одни сутки",
      category: "bursts",
      rarity: "epic",
      points: 75,
      target: 35,
      series: "day-boss",
      tier: 2,
      icon: "day-boss-2",
      value: s => s.bursts.maxDayBosses
    },
    {
      id: "day-stash-60",
      name: "Лихорадка схронов",
      desc: "Найти 60 тайников за одни сутки",
      category: "bursts",
      rarity: "rare",
      points: 40,
      target: 60,
      series: "day-stash",
      tier: 1,
      icon: "day-stash-1",
      value: s => s.bursts.maxDayStashes
    },

    /* === ЗАДЕЛ НА БУДУЩЕЕ И ПОЛНОЕ ПОКРЫТИЕ ВСЕХ АКТИВНОСТЕЙ (+45) === */
    /* Путь сталкера: будущие потолки уровней (до 50 ур.) и стажа */
    {
      id: "lvl-40",
      category: "path",
      series: "level",
      tier: 7,
      rarity: "legendary",
      points: 165,
      name: "Покоритель Центра",
      desc: "Достичь 40 уровня",
      target: 40,
      icon: "lvl-7",
      value: s => s.level
    },
    {
      id: "lvl-45",
      category: "path",
      series: "level",
      tier: 8,
      rarity: "legendary",
      points: 190,
      name: "Голос Монолита",
      desc: "Достичь 45 уровня",
      target: 45,
      icon: "lvl-8",
      value: s => s.level
    },
    {
      id: "lvl-50",
      category: "path",
      series: "level",
      tier: 9,
      rarity: "legendary",
      points: 230,
      name: "Сердце Зоны",
      desc: "Достичь предельного 50 уровня",
      target: 50,
      icon: "lvl-9",
      value: s => s.level
    },
    {
      id: "time-540",
      category: "path",
      series: "time",
      tier: 6,
      rarity: "legendary",
      points: 160,
      name: "Хранитель эпохи",
      desc: "Провести в Зоне полтора года (540 дней)",
      target: 540,
      unit: "дн.",
      icon: "time-540",
      value: s => s.zoneDays
    },

    /* Репутация и слава: дальние высоты + элита всех 7 рейтингов */
    {
      id: "rep-500k",
      category: "reputation",
      series: "reputation",
      tier: 7,
      rarity: "legendary",
      points: 155,
      name: "Полумиллионник",
      desc: "Набрать 500 000 репутации",
      target: 500000,
      icon: "rep-7",
      value: s => s.reputation
    },
    {
      id: "rep-750k",
      category: "reputation",
      series: "reputation",
      tier: 8,
      rarity: "legendary",
      points: 185,
      name: "Властитель репутации",
      desc: "Набрать 750 000 репутации",
      target: 750000,
      icon: "rep-8",
      value: s => s.reputation
    },
    {
      id: "rep-1m",
      category: "reputation",
      series: "reputation",
      tier: 9,
      rarity: "legendary",
      points: 230,
      name: "Миллионер Зоны",
      desc: "Набрать 1 000 000 репутации",
      target: 1000000,
      icon: "rep-9",
      value: s => s.reputation
    },
    {
      id: "elite-7",
      category: "reputation",
      series: "elite",
      tier: 3,
      rarity: "legendary",
      points: 210,
      name: "Элита без слабых мест",
      desc: "Попасть в Топ-10 одновременно во всех 7 рейтингах",
      target: 7,
      unit: "рейт.",
      icon: "elite-7",
      value: s => s.top10Count
    },

    /* Группировки: годовая верность и легендарный путь одиночки */
    {
      id: "fac-stay-365",
      category: "factions",
      series: "fac-stay",
      tier: 6,
      rarity: "legendary",
      points: 185,
      name: "Клятва на крови",
      desc: "Провести 365 дней без перерыва в одной группировке",
      target: 365,
      unit: "дн.",
      icon: "fac-365",
      value: s => s.factions.maxStayDays
    },
    {
      id: "fac-lone-30",
      category: "factions",
      series: "lone-lvl",
      tier: 3,
      rarity: "legendary",
      points: 140,
      name: "Мифический одиночка",
      desc: "Достичь 30 уровня, ни разу не вступив в группировку",
      target: 30,
      icon: "lone-3",
      value: s => (s.factions.everInFaction ? 0 : s.level)
    },
    {
      id: "fac-lone-rep-100k",
      category: "factions",
      series: "lone-rep",
      tier: 2,
      rarity: "legendary",
      points: 150,
      name: "Свободный авторитет",
      desc: "Набрать 100 000 репутации, никогда не состоя в группировке",
      target: 100000,
      icon: "lone-rep-2",
      value: s => (s.factions.everInFaction ? 0 : s.reputation)
    },

    /* Боссы: дальнобойные пороги, IV ступень по каждому боссу и глубокий бестиарий */
    {
      id: "boss-5000",
      category: "bosses",
      series: "bosses",
      tier: 7,
      rarity: "legendary",
      points: 170,
      name: "Бич Зоны",
      desc: "Победить 5 000 боссов",
      target: 5000,
      icon: "boss-7",
      value: s => s.bossesTotal
    },
    {
      id: "boss-10000",
      category: "bosses",
      series: "bosses",
      tier: 8,
      rarity: "legendary",
      points: 225,
      name: "Ангел истребления",
      desc: "Победить 10 000 боссов",
      target: 10000,
      icon: "boss-8",
      value: s => s.bossesTotal
    },
    {
      id: "rat-2500",
      category: "bosses",
      series: "boss-rat",
      tier: 4,
      rarity: "legendary",
      points: 120,
      name: "Король коллекторов",
      desc: "Победить Крысу 2 500 раз",
      target: 2500,
      icon: "boss-rat-4",
      bossImg: "/assets/bosses/rat-cut.webp",
      tierMark: "IV",
      value: s => s.bosses.rat
    },
    {
      id: "alpha-1500",
      category: "bosses",
      series: "boss-alpha",
      tier: 4,
      rarity: "legendary",
      points: 135,
      name: "Гроза стаи",
      desc: "Победить Альфа-пса 1 500 раз",
      target: 1500,
      icon: "boss-alpha-4",
      bossImg: "/assets/bosses/alpha-cut.webp",
      tierMark: "IV",
      value: s => s.bosses.alpha
    },
    {
      id: "boar-1000",
      category: "bosses",
      series: "boss-boar",
      tier: 4,
      rarity: "legendary",
      points: 150,
      name: "Хозяин Свалки",
      desc: "Победить Борова 1 000 раз",
      target: 1000,
      icon: "boss-boar-4",
      bossImg: "/assets/bosses/boar-cut.webp",
      tierMark: "IV",
      value: s => s.bosses.boar
    },
    {
      id: "swamp-500",
      category: "bosses",
      series: "boss-swamp",
      tier: 4,
      rarity: "legendary",
      points: 160,
      name: "Владыка трясины",
      desc: "Победить Болотную тварь 500 раз",
      target: 500,
      icon: "boss-swamp-4",
      bossImg: "/assets/bosses/swamp-cut.webp",
      tierMark: "IV",
      value: s => s.bosses.swamp
    },
    {
      id: "ghoul-150",
      category: "bosses",
      series: "boss-ghoul",
      tier: 4,
      rarity: "legendary",
      points: 175,
      name: "Истребитель нежити",
      desc: "Победить Упыря 150 раз",
      target: 150,
      icon: "boss-ghoul-4",
      bossImg: "/assets/bosses/ghoul-cut.webp",
      tierMark: "IV",
      value: s => s.bosses.ghoul
    },
    {
      id: "izlom-50",
      category: "bosses",
      series: "boss-izlom",
      tier: 4,
      rarity: "legendary",
      points: 195,
      name: "Повелитель разломов",
      desc: "Победить Излома 50 раз",
      target: 50,
      icon: "boss-izlom-4",
      bossImg: "/assets/bosses/izlom-cut.webp",
      tierMark: "IV",
      value: s => s.bosses.izlom
    },
    {
      id: "boss-all-25",
      category: "bosses",
      series: "bestiary",
      tier: 4,
      rarity: "legendary",
      points: 170,
      name: "Мастер бестиария",
      desc: "Победить каждый из 6 видов боссов не меньше 25 раз",
      target: 6,
      unit: "видов",
      icon: "bestiary-25",
      value: s => s.bossesAtLeast25
    },
    {
      id: "boss-all-50",
      category: "bosses",
      series: "bestiary",
      tier: 5,
      rarity: "legendary",
      points: 215,
      name: "Абсолютный охотник",
      desc: "Победить каждый из 6 видов боссов не меньше 50 раз",
      target: 6,
      unit: "видов",
      icon: "bestiary-50",
      value: s => s.bossesAtLeast50
    },

    /* Активности: первые шаги новичка + будущие потолки по всем 5 направлениям */
    {
      id: "tal-first",
      category: "activities",
      rarity: "common",
      points: 10,
      name: "Первый талант",
      desc: "Открыть хотя бы 1 талант персонажа",
      kind: "boolean",
      target: 1,
      icon: "tal-0",
      value: s => (s.talents >= 1 ? 1 : 0)
    },
    {
      id: "col-first",
      category: "activities",
      rarity: "common",
      points: 10,
      name: "Первая находка",
      desc: "Собрать хотя бы 1 предмет коллекции",
      kind: "boolean",
      target: 1,
      icon: "col-0",
      value: s => (s.collections >= 1 ? 1 : 0)
    },
    {
      id: "exp-first",
      category: "activities",
      rarity: "common",
      points: 10,
      name: "Первая вылазка",
      desc: "Завершить свою первую вылазку в Зону",
      kind: "boolean",
      target: 1,
      icon: "exp-0",
      value: s => (s.expeditions >= 1 ? 1 : 0)
    },
    {
      id: "def-first",
      category: "activities",
      rarity: "common",
      points: 10,
      name: "Первый бой у костра",
      desc: "Принять участие в первой защите лагеря",
      kind: "boolean",
      target: 1,
      icon: "def-0",
      value: s => (s.defense >= 1 ? 1 : 0)
    },
    {
      id: "stash-20000",
      category: "activities",
      series: "stashes",
      tier: 5,
      rarity: "legendary",
      points: 180,
      name: "Империя схронов",
      desc: "Найти 20 000 тайников",
      target: 20000,
      icon: "stash-5",
      value: s => s.stashes
    },
    {
      id: "stash-50000",
      category: "activities",
      series: "stashes",
      tier: 6,
      rarity: "legendary",
      points: 225,
      name: "Бездонный рюкзак",
      desc: "Найти 50 000 тайников",
      target: 50000,
      icon: "stash-6",
      value: s => s.stashes
    },
    {
      id: "tal-135",
      category: "activities",
      series: "talents",
      tier: 5,
      rarity: "legendary",
      points: 170,
      name: "Предел мастерства",
      desc: "Освоить все 135 уровней талантов",
      target: 135,
      icon: "tal-5",
      value: s => s.talents
    },
    {
      id: "col-200",
      category: "activities",
      series: "collections",
      tier: 5,
      rarity: "legendary",
      points: 170,
      name: "Архив артефактов",
      desc: "Собрать 200 коллекций",
      target: 200,
      icon: "col-5",
      value: s => s.collections
    },
    {
      id: "exp-500",
      category: "activities",
      series: "expeditions",
      tier: 5,
      rarity: "legendary",
      points: 165,
      name: "Владыка маршрутов",
      desc: "Завершить 500 вылазок",
      target: 500,
      icon: "exp-5",
      value: s => s.expeditions
    },
    {
      id: "exp-1000",
      category: "activities",
      series: "expeditions",
      tier: 6,
      rarity: "legendary",
      points: 215,
      name: "Тысяча дорог",
      desc: "Завершить 1 000 вылазок",
      target: 1000,
      icon: "exp-6",
      value: s => s.expeditions
    },
    {
      id: "def-500",
      category: "activities",
      series: "defense",
      tier: 5,
      rarity: "legendary",
      points: 165,
      name: "Цитадель Зоны",
      desc: "Провести 500 защит лагеря",
      target: 500,
      icon: "def-5",
      value: s => s.defense
    },
    {
      id: "def-1000",
      category: "activities",
      series: "defense",
      tier: 6,
      rarity: "legendary",
      points: 215,
      name: "Вечный гарнизон",
      desc: "Провести 1 000 защит лагеря",
      target: 1000,
      icon: "def-6",
      value: s => s.defense
    },

    /* Ритм Зоны: длинные сезонные серии на будущее */
    {
      id: "trail-90",
      category: "rhythm",
      series: "trail",
      tier: 6,
      rarity: "legendary",
      points: 155,
      name: "Сезон без сна",
      desc: "90 дней подряд с ростом хотя бы одного показателя",
      target: 90,
      unit: "дн.",
      icon: "trail-90",
      value: s => s.rhythm.best
    },
    {
      id: "trail-180",
      category: "rhythm",
      series: "trail",
      tier: 7,
      rarity: "legendary",
      points: 195,
      name: "Полгода в ритме",
      desc: "180 дней подряд с ростом хотя бы одного показателя",
      target: 180,
      unit: "дн.",
      icon: "trail-180",
      value: s => s.rhythm.best
    },
    {
      id: "active-120",
      category: "rhythm",
      series: "active-days",
      tier: 3,
      rarity: "legendary",
      points: 145,
      name: "Сталкер на каждый день",
      desc: "120 результативных дней с ростом показателей в истории",
      target: 120,
      unit: "дн.",
      icon: "active-120",
      value: s => s.bursts.activeDays
    },

    /* Рекорды дня: полное покрытие всех 7 активностей + экстремальные пики */
    {
      id: "day-rep-10k",
      name: "Триумф суток",
      desc: "Набрать 10 000 репутации за одни сутки",
      category: "bursts",
      rarity: "legendary",
      points: 130,
      target: 10000,
      series: "day-rep",
      tier: 3,
      icon: "day-rep-3",
      value: s => s.bursts.maxDayRep
    },
    {
      id: "day-boss-50",
      name: "Армагеддон мутантов",
      desc: "Победить 50 боссов за одни сутки",
      category: "bursts",
      rarity: "legendary",
      points: 135,
      target: 50,
      series: "day-boss",
      tier: 3,
      icon: "day-boss-3",
      value: s => s.bursts.maxDayBosses
    },
    {
      id: "day-stash-90",
      name: "Золотая лихорадка",
      desc: "Найти 60 тайников и победить 25 боссов за одни сутки",
      category: "bursts",
      rarity: "legendary",
      points: 115,
      target: 2,
      unit: "усл.",
      series: "day-stash",
      tier: 2,
      icon: "day-stash-2",
      value: s => s.bursts.maxDayGoldRush
    },
    {
      id: "day-exp-3",
      name: "Тройной рейд",
      desc: "Завершить 3 вылазки за одни сутки",
      category: "bursts",
      rarity: "rare",
      points: 35,
      target: 3,
      series: "day-exp",
      tier: 1,
      icon: "day-exp-1",
      value: s => s.bursts.maxDayExpeditions
    },
    {
      id: "day-exp-4",
      name: "Марш без привала",
      desc: "Завершить 3 вылазки и провести 3 защиты лагеря за одни сутки",
      category: "bursts",
      rarity: "epic",
      points: 75,
      target: 2,
      unit: "усл.",
      series: "day-exp",
      tier: 2,
      icon: "day-exp-2",
      value: s => s.bursts.maxDayMarch
    },
    {
      id: "day-def-3",
      name: "Три тревоги",
      desc: "Провести 3 защиты лагеря за одни сутки",
      category: "bursts",
      rarity: "rare",
      points: 35,
      target: 3,
      series: "day-def",
      tier: 1,
      icon: "day-def-1",
      value: s => s.bursts.maxDayDefense
    },
    {
      id: "day-def-4",
      name: "Непробиваемая смена",
      desc: "Провести 4 защиты лагеря за одни сутки",
      category: "bursts",
      rarity: "epic",
      points: 75,
      target: 4,
      series: "day-def",
      tier: 2,
      icon: "day-def-2",
      value: s => s.bursts.maxDayDefense
    },
    {
      id: "day-tal-5",
      name: "Вспышка озарения",
      desc: "Открыть 5 уровней талантов за одни сутки",
      category: "bursts",
      rarity: "epic",
      points: 60,
      target: 5,
      icon: "day-tal-1",
      value: s => s.bursts.maxDayTalents
    },
    {
      id: "day-col-5",
      name: "Удачный улов",
      desc: "Собрать 5 предметов коллекций за одни сутки",
      category: "bursts",
      rarity: "epic",
      points: 55,
      target: 5,
      icon: "day-col-1",
      value: s => s.bursts.maxDayCollections
    },

    /* === ОСОБЫЕ ИСПЫТАНИЯ: УНИКАЛЬНЫЕ МНОГОСОСТАВНЫЕ ДОСТИЖЕНИЯ (19) === */
    {
      id: "spec-silent-hunter",
      category: "special",
      rarity: "epic",
      points: 75,
      name: "Тихий охотник",
      desc: "Победить 500 боссов, ни разу не сменив группировку и позывной",
      kind: "boolean",
      target: 1,
      icon: "spec-silent",
      value: s => (s.bossesTotal >= 500 && s.factions.factionChanges === 0 && s.nickChanges === 0 ? 1 : 0)
    },
    {
      id: "spec-clean-record",
      category: "special",
      rarity: "epic",
      points: 85,
      name: "Чистое досье",
      desc: "Набрать 100 000 репутации, ни разу не сменив группировку и позывной",
      kind: "boolean",
      target: 1,
      icon: "spec-clean",
      value: s => (s.reputation >= 100000 && s.factions.factionChanges === 0 && s.nickChanges === 0 ? 1 : 0)
    },
    {
      id: "spec-balance-master",
      category: "special",
      rarity: "epic",
      points: 85,
      name: "Мастер равновесия",
      desc: "Войти в Топ-100 одновременно по боссам, тайникам, вылазкам и защите лагеря",
      target: 4,
      unit: "рейт.",
      icon: "spec-balance",
      value: s =>
        [s.rankByMetric.bosses, s.rankByMetric.stashes, s.rankByMetric.expeditions, s.rankByMetric.defense].filter(
          r => r !== null && r <= 100
        ).length
    },
    {
      id: "spec-order-keeper",
      category: "special",
      rarity: "epic",
      points: 70,
      name: "Хранитель порядка",
      desc: "Провести от 30 дней в одной группировке и выполнить 100 защит лагеря",
      target: 2,
      unit: "усл.",
      icon: "spec-order",
      value: s => (s.factions.maxStayDays >= 30 ? 1 : 0) + (s.defense >= 100 ? 1 : 0)
    },
    {
      id: "spec-shadow-magnate",
      category: "special",
      rarity: "epic",
      points: 85,
      name: "Магнат теней",
      desc: "Достичь 25 уровня, найти 3 000 тайников и собрать 60 коллекций",
      target: 3,
      unit: "усл.",
      icon: "spec-magnate",
      value: s => (s.level >= 25 ? 1 : 0) + (s.stashes >= 3000 ? 1 : 0) + (s.collections >= 60 ? 1 : 0)
    },
    {
      id: "spec-universal",
      category: "special",
      rarity: "legendary",
      points: 125,
      name: "Абсолютный универсал",
      desc: "Одновременно иметь 100 вылазок, 100 защит, 40 талантов, 40 коллекций и 1 000 тайников",
      target: 5,
      unit: "усл.",
      icon: "spec-universal",
      value: s =>
        (s.expeditions >= 100 ? 1 : 0) +
        (s.defense >= 100 ? 1 : 0) +
        (s.talents >= 40 ? 1 : 0) +
        (s.collections >= 40 ? 1 : 0) +
        (s.stashes >= 1000 ? 1 : 0)
    },
    {
      id: "spec-titan-slayer",
      category: "special",
      rarity: "legendary",
      points: 135,
      name: "Убийца титанов",
      desc: "Победить одновременно 10 Изломов, 25 Упырей и 50 Болотных тварей",
      target: 3,
      unit: "босса",
      icon: "spec-titan",
      value: s => (s.bosses.izlom >= 10 ? 1 : 0) + (s.bosses.ghoul >= 25 ? 1 : 0) + (s.bosses.swamp >= 50 ? 1 : 0)
    },
    {
      id: "spec-peoples-hero",
      category: "special",
      rarity: "legendary",
      points: 120,
      name: "Народный герой",
      desc: "Войти в Топ-25 по вылазкам и Топ-25 по защите, состоя в одной группировке от 14 дней",
      target: 3,
      unit: "усл.",
      icon: "spec-hero",
      value: s =>
        (s.rankByMetric.expeditions !== null && s.rankByMetric.expeditions <= 25 ? 1 : 0) +
        (s.rankByMetric.defense !== null && s.rankByMetric.defense <= 25 ? 1 : 0) +
        (s.factions.maxStayDays >= 14 ? 1 : 0)
    },
    {
      id: "spec-faction-legend",
      category: "special",
      rarity: "legendary",
      points: 140,
      name: "Знамя клана",
      desc: "Возглавлять группировку, достичь 25 уровня и 100 000 репутации",
      target: 3,
      unit: "усл.",
      icon: "spec-banner",
      value: s => (s.factions.everLeader ? 1 : 0) + (s.level >= 25 ? 1 : 0) + (s.reputation >= 100000 ? 1 : 0)
    },
    {
      id: "spec-perimeter-shadow",
      category: "special",
      rarity: "legendary",
      points: 135,
      name: "Тень периметра",
      desc: "Достичь 20 уровня, 400 боссов и 800 тайников, ни разу не вступая в группировку",
      kind: "boolean",
      target: 1,
      icon: "spec-shadow",
      value: s => (!s.factions.everInFaction && s.level >= 20 && s.bossesTotal >= 400 && s.stashes >= 800 ? 1 : 0)
    },
    {
      id: "spec-all-roads",
      category: "special",
      rarity: "epic",
      points: 95,
      name: "Ветеран всех дорог",
      desc: "Провести 180 дней в Зоне, удержать серию 30 дней подряд и победить 1 000 боссов",
      target: 3,
      unit: "усл.",
      icon: "spec-roads",
      value: s => (s.zoneDays >= 180 ? 1 : 0) + (s.rhythm.best >= 30 ? 1 : 0) + (s.bossesTotal >= 1000 ? 1 : 0)
    },
    {
      id: "spec-relentless",
      category: "special",
      rarity: "epic",
      points: 75,
      name: "Неутомимый",
      desc: "Выдать серию 30 дней подряд и за один день поднять все 7 показателей",
      target: 2,
      unit: "усл.",
      icon: "spec-relentless",
      value: s => (s.rhythm.best >= 30 ? 1 : 0) + (s.rhythm.breadth >= 7 ? 1 : 0)
    },
    {
      id: "spec-storm-day",
      category: "special",
      rarity: "epic",
      points: 85,
      name: "Штормовой день",
      desc: "За одни сутки набрать от 2 000 репутации, 15 боссов и 30 тайников сразу",
      kind: "boolean",
      target: 1,
      icon: "spec-storm",
      value: s => (s.bursts.stormDay ? 1 : 0)
    },
    {
      id: "spec-tri-elements",
      category: "special",
      rarity: "rare",
      points: 50,
      name: "Три стихии",
      desc: "За одни сутки победить 10 боссов и завершить по 2 вылазки и 2 защиты лагеря",
      kind: "boolean",
      target: 1,
      icon: "spec-tri",
      value: s => (s.bursts.triElementsDay ? 1 : 0)
    },
    {
      id: "spec-archivist",
      category: "special",
      rarity: "legendary",
      points: 155,
      name: "Сталкер-архивариус",
      desc: "Достичь 30 уровня, открыть 80 талантов и собрать 80 коллекций",
      target: 3,
      unit: "усл.",
      icon: "spec-archivist",
      value: s => (s.level >= 30 ? 1 : 0) + (s.talents >= 80 ? 1 : 0) + (s.collections >= 80 ? 1 : 0)
    },
    {
      id: "spec-double-crown",
      category: "special",
      rarity: "legendary",
      points: 185,
      name: "Двойная корона",
      desc: "Занять 1-е место одновременно в двух и более рейтингах Зоны",
      target: 2,
      unit: "рейт.",
      icon: "spec-crown2",
      value: s => s.top1Count
    },
    {
      id: "spec-seven-crowns",
      category: "special",
      rarity: "legendary",
      points: 165,
      name: "Семь корон",
      desc: "Войти в Топ-25 одновременно во всех семи рейтингах Зоны",
      target: 7,
      unit: "рейт.",
      icon: "spec-crown7",
      value: s => s.top25Count
    },
    {
      id: "spec-gold-vein",
      category: "special",
      rarity: "legendary",
      points: 175,
      name: "Золотая жила",
      desc: "Открыть 10 000 тайников и накопить 250 000 репутации",
      target: 2,
      unit: "усл.",
      icon: "spec-gold",
      value: s => (s.stashes >= 10000 ? 1 : 0) + (s.reputation >= 250000 ? 1 : 0)
    },
    {
      id: "spec-zone-myth",
      category: "special",
      rarity: "legendary",
      points: 250,
      name: "Абсолют Зоны",
      desc: "Достичь 40 уровня, 500 000 репутации и 5 000 побед над боссами",
      target: 3,
      unit: "усл.",
      icon: "spec-myth",
      value: s => (s.level >= 40 ? 1 : 0) + (s.reputation >= 500000 ? 1 : 0) + (s.bossesTotal >= 5000 ? 1 : 0)
    }
  ];

  const TOTAL_POINTS = DEFINITIONS.reduce((sum, def) => sum + def.points, 0);

  /* расчёт всех достижений игрока: статусы unlocked / in_progress / locked, очки, сводка */
  function evaluate(player, ctx) {
    const stats = extractStats(player || {}, ctx || {});

    /* сначала вычисляем сырой факт выполнения каждого достижения */
    const raw = DEFINITIONS.map(def => {
      const current = Number(def.value(stats)) || 0;
      let unlocked = false;
      let pct = 0;

      if (def.kind === "rank") {
        unlocked = Boolean(def.rankCheck(stats));
        pct = unlocked ? 100 : 0;
      } else if (def.kind === "boolean") {
        unlocked = current >= 1;
        pct = unlocked ? 100 : 0;
      } else {
        unlocked = current >= def.target;
        pct = unlocked ? 100 : Math.min(99, Math.floor((Math.max(0, current) / def.target) * 100));
      }

      return { def, current, unlocked, pct };
    });

    /* определяем активную следующую ступень в каждой цепочке (series), чтобы «В процессе» показывало
       именно ближайшие достижимые цели, а далёкие будущие ступени оставались в «Не получено» */
    const nextInSeries = {};
    for (const item of raw) {
      const ser = item.def.series;
      if (!ser || item.unlocked) continue;
      if (nextInSeries[ser] === undefined || item.def.tier < nextInSeries[ser]) {
        nextInSeries[ser] = item.def.tier;
      }
    }

    let earnedPoints = 0;
    let unlockedCount = 0;
    let inProgressCount = 0;
    let lockedCount = 0;

    const items = raw.map(item => {
      const { def, current, unlocked, pct } = item;
      let status = "locked";

      if (unlocked) {
        status = "unlocked";
        earnedPoints += def.points;
        unlockedCount++;
      } else if (def.kind === "rank") {
        /* для рейтингов: если игрок уже в топ-100, следующий шаг (топ-10) - в процессе; если в топ-10, шаг #1 - в процессе */
        const isNext = def.series ? nextInSeries[def.series] === def.tier : true;
        if (isNext && stats.bestRank !== null && stats.bestRank <= def.target * 10) {
          status = "in_progress";
          inProgressCount++;
        } else {
          lockedCount++;
        }
      } else if (def.kind === "boolean") {
        lockedCount++;
      } else if (current > 0) {
        const isNext = !def.series || nextInSeries[def.series] === def.tier;
        if (isNext) {
          status = "in_progress";
          inProgressCount++;
        } else {
          lockedCount++;
        }
      } else {
        lockedCount++;
      }

      const rarityMeta = RARITIES[def.rarity] || RARITIES.common;
      return {
        id: def.id,
        category: def.category,
        series: def.series || null,
        tier: def.tier || 1,
        rarity: def.rarity,
        rarityLabel: rarityMeta.label,
        color: rarityMeta.color,
        bg: rarityMeta.bg,
        points: def.points,
        name: def.name,
        desc: def.desc,
        kind: def.kind || "numeric",
        target: def.target,
        unit: def.unit || "",
        current,
        bestRank: def.kind === "rank" ? stats.bestRank : null,
        pct,
        status,
        icon: def.icon,
        img: BADGE_IMAGES[def.id] || def.bossImg || null,
        bossImg: def.bossImg || null,
        tierMark: def.tierMark || ""
      };
    });

    const pctPoints = TOTAL_POINTS ? Math.round((earnedPoints / TOTAL_POINTS) * 100) : 0;
    const pctCount = items.length ? Math.round((unlockedCount / items.length) * 100) : 0;

    return {
      items,
      stats,
      summary: {
        earnedPoints,
        totalPoints: TOTAL_POINTS,
        pctPoints,
        pctCount,
        ...rankProgress(earnedPoints),
        total: items.length,
        unlocked: unlockedCount,
        inProgress: inProgressCount,
        locked: lockedCount
      }
    };
  }

  /* фильтрация и сортировка списка достижений */
  const STATUS_ORDER = { in_progress: 0, unlocked: 1, locked: 2 };
  function filterItems(items, statusFilter, categoryFilter) {
    const out = items.filter(x => {
      if (statusFilter && statusFilter !== "all" && x.status !== statusFilter) return false;
      if (categoryFilter && categoryFilter !== "all" && x.category !== categoryFilter) return false;
      return true;
    });
    return out.sort((a, b) => {
      if (statusFilter === "unlocked") return b.points - a.points || a.name.localeCompare(b.name, "ru");
      if (statusFilter === "in_progress") return b.pct - a.pct || b.points - a.points;
      if (statusFilter === "locked") return a.points - b.points || a.name.localeCompare(b.name, "ru");
      /* «Все»: сначала в процессе (ближайшие сверху), затем полученные (самые ценные сверху), затем закрытые */
      if (a.status !== b.status) return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (a.status === "in_progress") return b.pct - a.pct || b.points - a.points;
      if (a.status === "unlocked") return b.points - a.points || a.name.localeCompare(b.name, "ru");
      return a.points - b.points || a.name.localeCompare(b.name, "ru");
    });
  }

  /* уникальные векторные символы (viewBox 0 0 64 64) для всех не-боссовых достижений */
  const GLYPHS = {
    "trail-3":
      '<path d="M16 39h32M21 32a11 11 0 0122 0M32 14v4M18 20l3 3M46 20l-3 3M25 45h14" fill="none" stroke="currentColor" stroke-width="3.3" stroke-linecap="round"/>',
    "trail-7":
      '<path d="M16 35l8-9 7 8 7-12 10 13M20 40h24M27 45h10" stroke="currentColor" stroke-width="3" fill="none" stroke-linejoin="round"/><circle cx="27" cy="20" r="4" fill="currentColor"/>',
    "trail-21":
      '<path d="M32 14l5 12 11 5-11 4-5 13-5-13-11-4 11-5Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 23v16l5-8zM20 18l5 4-4 3zM44 18l-5 4 4 3z" fill="currentColor"/>',
    "pulse-4":
      '<path d="M18 31v8m9-15v15m10-20v20m9-12v12" stroke="currentColor" stroke-linecap="round" stroke-width="4.5"/>',
    "pulse-7":
      '<g stroke="currentColor" stroke-width="3" fill="none"><path d="M32 14l14 7 3 14-10 11H25L15 35l3-14z"/><path d="M17 31h8l4-7 6 14 4-7h8" stroke-linejoin="round"/></g>',
    /* Уровень: от одного шеврона до легендарного герба с короной */
    "lvl-1":
      '<path d="M18 37l14-12 14 12" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="32" cy="43" r="3" fill="currentColor"/>',
    "lvl-2":
      '<path d="M17 31l15-12 15 12M17 42l15-12 15 12" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    "lvl-3":
      '<path d="M32 14l4.6 9.5 10.4 1.5-7.5 7.3 1.8 10.4L32 37.8l-9.3 4.9 1.8-10.4-7.5-7.3 10.4-1.5z" fill="currentColor" opacity=".92"/><path d="M21 47l11-4 11 4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/>',
    "lvl-4":
      '<polygon points="32,12 48,22 44,44 32,52 20,44 16,22" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.4"/><path d="M32 19l3.6 7.4 8.2 1.2-5.9 5.8 1.4 8.2-7.3-3.8-7.3 3.8 1.4-8.2-5.9-5.8 8.2-1.2z" fill="currentColor"/>',
    "lvl-5":
      '<path d="M15 26l6 15h22l6-15-9 7-8-13-8 13z" fill="currentColor"/><rect x="19" y="44" width="26" height="4.5" rx="2" fill="currentColor"/><circle cx="32" cy="15" r="2.8" fill="#fff"/>',

    /* Время в Зоне */
    "time-1":
      '<circle cx="32" cy="34" r="14" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 26v8l6 4M26 16h12M32 16v4" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/>',
    "time-2":
      '<rect x="16" y="19" width="32" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M16 28h32M24 15v7M40 15v7" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><text x="32" y="42" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="13" font-weight="700" fill="currentColor">30</text>',
    "time-3":
      '<path d="M21 16h22M21 48h22M24 16c0 9 8 11 8 16s-8 7-8 16M40 16c0 9-8 11-8 16s8 7 8 16" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" fill="none"/><path d="M27 44h10l-5-7z" fill="currentColor"/>',
    "time-4":
      '<circle cx="32" cy="32" r="16" fill="none" stroke="currentColor" stroke-width="2.6"/><polygon points="32,19 36,32 32,45 28,32" fill="currentColor" opacity=".88"/><circle cx="32" cy="32" r="3" fill="#0c1218"/><path d="M32 12v4M32 48v4M12 32h4M48 32h4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    "time-5":
      '<circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="4 3"/><circle cx="32" cy="32" r="12" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="2.2"/><path d="M32 23v9l7 4" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M26 12l6-3 6 3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>',

    /* Репутация */
    "rep-1":
      '<path d="M20 38c0-6 5-10 12-10s12 4 12 10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="22" r="6" fill="currentColor"/><path d="M23 45h18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    "rep-2":
      '<path d="M32 15l13 7v11c0 9-5.5 14.5-13 17-7.5-2.5-13-8-13-17V22z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><path d="M25 32l5 5 10-10" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    "rep-3":
      '<path d="M18 42c-3-8-1-17 6-22M46 42c3-8 1-17-6-22" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M32 18l3.5 7 7.8 1.2-5.6 5.5 1.3 7.8L32 35.8l-7 3.7 1.3-7.8-5.6-5.5 7.8-1.2z" fill="currentColor"/>',
    "rep-4":
      '<circle cx="32" cy="32" r="15" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="2.4"/><path d="M32 14l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" fill="currentColor"/>',
    "rep-5":
      '<path d="M32 11l5 11 12 2-8.5 8 2 12L32 38.5 21.5 44l2-12-8.5-8 12-2z" fill="currentColor"/><circle cx="32" cy="30" r="5" fill="#10151c"/><path d="M20 49h24" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',

    /* Рейтинги и позывной */
    "rank-100":
      '<path d="M22 15h20l-4 12H26z" fill="currentColor" opacity=".5"/><circle cx="32" cy="36" r="13" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><text x="32" y="40.5" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="11.5" font-weight="700" fill="currentColor">100</text>',
    "rank-10":
      '<path d="M21 14h22l-5 12H26z" fill="currentColor" opacity=".75"/><circle cx="32" cy="36" r="13" fill="currentColor" opacity=".22" stroke="currentColor" stroke-width="2.8"/><text x="32" y="41" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="14" font-weight="700" fill="currentColor">10</text>',
    "rank-1":
      '<path d="M20 17h24v10c0 7-5 12-12 14-7-2-12-7-12-14z" fill="currentColor"/><path d="M20 20h-5c0 6 2 9 5 10M44 20h5c0 6-2 9-5 10M32 41v7M24 48h16" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" fill="none"/><text x="32" y="31" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="13" font-weight="700" fill="#181205">1</text>',
    "multi-3":
      '<polygon points="32,14 48,44 16,44" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><circle cx="32" cy="24" r="3" fill="currentColor"/><circle cx="24" cy="39" r="3" fill="currentColor"/><circle cx="40" cy="39" r="3" fill="currentColor"/>',
    "multi-7":
      '<polygon points="32,12 45,18 50,32 43,45 32,50 21,45 14,32 19,18" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.4"/><text x="32" y="38" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="20" font-weight="700" fill="currentColor">7</text>',
    dogtag:
      '<rect x="21" y="16" width="22" height="32" rx="6" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.6"/><circle cx="32" cy="22" r="2.2" fill="currentColor"/><path d="M26 31h12M26 37h9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',

    /* Группировки */
    "fac-join":
      '<path d="M22 15v34" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M24 17h20l-4 8 4 8H24z" fill="currentColor"/>',
    "fac-leave":
      '<path d="M20 17h14v30H20z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M31 32h16M41 26l6 6-6 6" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    "fac-nomad":
      '<circle cx="19" cy="42" r="4" fill="currentColor"/><circle cx="32" cy="22" r="4" fill="currentColor"/><circle cx="45" cy="42" r="4" fill="currentColor"/><path d="M22 39l8-14M35 25l8 14M24 42h16" stroke="currentColor" stroke-width="2.4" stroke-dasharray="3 2.5" fill="none"/>',
    "fac-frequent":
      '<path d="M20 26a14 14 0 0 1 22-4" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M40 16l4 7-8 .5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M44 38a14 14 0 0 1-22 4" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M24 48l-4-7 8-.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="32" cy="32" r="5" fill="currentColor"/>',
    "fac-cmd":
      '<rect x="19" y="16" width="26" height="32" rx="4" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><path d="M32 22l2.6 5.2 5.8.8-4.2 4 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4 5.8-.8z" fill="currentColor"/><path d="M23 42h18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    "fac-leader":
      '<path d="M16 39l4-17 12 9 12-9 4 17z" fill="currentColor"/><rect x="17" y="42" width="30" height="5" rx="2" fill="currentColor"/><circle cx="32" cy="18" r="3.2" fill="currentColor"/>',
    "stay-1":
      '<path d="M32 14l14 6v12c0 9.5-6 15.5-14 18.5C24 47.5 18 41.5 18 32V20z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.6"/><text x="32" y="38" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="16" font-weight="700" fill="currentColor">7</text>',
    "stay-2":
      '<path d="M32 14l14 6v12c0 9.5-6 15.5-14 18.5C24 47.5 18 41.5 18 32V20z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><text x="32" y="38" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="15" font-weight="700" fill="currentColor">14</text>',
    "stay-3":
      '<path d="M32 14l15 6v12c0 10-6.5 16-15 19-8.5-3-15-9-15-19V20z" fill="currentColor" opacity=".22" stroke="currentColor" stroke-width="2.8"/><text x="32" y="38" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="15" font-weight="700" fill="currentColor">30</text>',
    "stay-4":
      '<path d="M32 13l15 6v13c0 10-6.5 16-15 19-8.5-3-15-9-15-19V19z" fill="currentColor" opacity=".25" stroke="currentColor" stroke-width="2.8"/><path d="M23 23h18" stroke="currentColor" stroke-width="2"/><text x="32" y="40" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="14" font-weight="700" fill="currentColor">90</text>',
    "stay-5":
      '<path d="M32 12l16 6.5V32c0 10.5-7 16.5-16 20-9-3.5-16-9.5-16-20V18.5z" fill="currentColor" opacity=".28" stroke="currentColor" stroke-width="3"/><text x="32" y="39" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="12.5" font-weight="700" fill="currentColor">180</text>',

    /* Боссы: общие + бестиарий */
    "boss-1": '<path d="M22 18c2 12 6 21 10 28 4-7 8-16 10-28-4 4-7 6-10 6s-6-2-10-6z" fill="currentColor"/>',
    "boss-2":
      '<circle cx="32" cy="32" r="14" fill="none" stroke="currentColor" stroke-width="2.8"/><circle cx="32" cy="32" r="4" fill="currentColor"/><path d="M32 13v7M32 44v7M13 32h7M44 32h7" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    "boss-3":
      '<path d="M18 46L44 18M46 46L20 18M17 40l7 7M47 40l-7 7" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/>',
    "boss-4":
      '<path d="M20 31c0-8 5.2-14 12-14s12 6 12 14c0 5-2.5 8.5-5 10v5H25v-5c-2.5-1.5-5-5-5-10z" fill="currentColor" opacity=".88"/><circle cx="27" cy="31" r="2.7" fill="#0d131a"/><circle cx="37" cy="31" r="2.7" fill="#0d131a"/><path d="M29 42v4M32 42v4M35 42v4" stroke="#0d131a" stroke-width="1.8"/>',
    "boss-5":
      '<path d="M16 20l6 6 10-12 10 12 6-6-4 24H20z" fill="currentColor" opacity=".92"/><circle cx="27" cy="34" r="2.6" fill="#171106"/><circle cx="37" cy="34" r="2.6" fill="#171106"/><path d="M24 47h16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    bestiary:
      '<circle cx="32" cy="32" r="16" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="32" cy="19" r="3" fill="currentColor"/><circle cx="43" cy="25.5" r="3" fill="currentColor"/><circle cx="43" cy="38.5" r="3" fill="currentColor"/><circle cx="32" cy="45" r="3" fill="currentColor"/><circle cx="21" cy="38.5" r="3" fill="currentColor"/><circle cx="21" cy="25.5" r="3" fill="currentColor"/><circle cx="32" cy="32" r="4.5" fill="currentColor"/>',

    /* Тайники */
    "stash-1":
      '<rect x="16" y="25" width="32" height="20" rx="3" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><path d="M16 32h32M29 32v5h6v-5" stroke="currentColor" stroke-width="2.6" fill="none"/>',
    "stash-2":
      '<path d="M15 26l4-7h26l4 7v19a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3z" fill="currentColor" opacity=".22" stroke="currentColor" stroke-width="2.6"/><path d="M15 28h34M32 28v8" stroke="currentColor" stroke-width="2.8"/><circle cx="32" cy="37" r="2.6" fill="currentColor"/>',
    "stash-3":
      '<path d="M14 27l5-9h26l5 9v18a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="currentColor" opacity=".28" stroke="currentColor" stroke-width="2.6"/><path d="M32 22l4 8-4 8-4-8z" fill="currentColor"/><path d="M21 15l3-3M43 15l-3-3M32 13v-3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',

    /* Таланты */
    "tal-1":
      '<circle cx="32" cy="32" r="6" fill="currentColor"/><circle cx="20" cy="22" r="3.5" fill="currentColor" opacity=".75"/><circle cx="44" cy="22" r="3.5" fill="currentColor" opacity=".75"/><path d="M23 24l6 5M41 24l-6 5" stroke="currentColor" stroke-width="2.4"/>',
    "tal-2":
      '<circle cx="32" cy="18" r="4" fill="currentColor"/><circle cx="19" cy="34" r="4" fill="currentColor"/><circle cx="45" cy="34" r="4" fill="currentColor"/><circle cx="32" cy="46" r="4.5" fill="currentColor"/><path d="M32 22v20M22 32l8-11M42 32l-8-11M22 36l7 8M42 36l-7 8" stroke="currentColor" stroke-width="2.2"/>',
    "tal-3":
      '<path d="M32 13l15 9v18l-15 9-15-9V22z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.4"/><path d="M32 19l8 13-8 13-8-13z" fill="currentColor"/><circle cx="32" cy="32" r="3.5" fill="#181205"/>',

    /* Коллекции */
    "col-1":
      '<path d="M32 16l12 16-12 16-12-16z" fill="currentColor" opacity=".25" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><path d="M24 32h16" stroke="currentColor" stroke-width="2"/>',
    "col-2":
      '<rect x="17" y="18" width="13" height="13" rx="2.5" fill="currentColor" opacity=".8"/><rect x="34" y="18" width="13" height="13" rx="2.5" fill="currentColor" opacity=".45"/><rect x="17" y="34" width="13" height="13" rx="2.5" fill="currentColor" opacity=".45"/><rect x="34" y="34" width="13" height="13" rx="2.5" fill="currentColor" opacity=".9"/>',
    "col-3":
      '<circle cx="32" cy="32" r="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="5 3"/><path d="M32 17l9 15-9 15-9-15z" fill="currentColor"/><circle cx="32" cy="32" r="4" fill="#171106"/>',

    /* Вылазки */
    "exp-1":
      '<path d="M16 44l10-22 10 14 12-18" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="48" cy="18" r="3.2" fill="currentColor"/>',
    "exp-2":
      '<circle cx="32" cy="32" r="15" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M22 42l6-14 14-6-6 14z" fill="currentColor"/>',
    "exp-3":
      '<path d="M14 45l11-21 8 11 8-16 9 26z" fill="currentColor" opacity=".25" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M41 19v-7l7 3.5-7 3.5" fill="currentColor"/>',

    /* Защита лагеря */
    "def-1":
      '<path d="M32 15l14 5v12c0 9-6 14.5-14 17-8-2.5-14-8-14-17V20z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.8"/><path d="M32 23v16M24 31h16" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    "def-2":
      '<path d="M18 46V24h6v5h5v-5h6v5h5v-5h6v22z" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M28 46v-9h8v9" stroke="currentColor" stroke-width="2.4"/>',
    "def-3":
      '<path d="M32 12l16 6v14c0 10-6.5 16.5-16 20-9.5-3.5-16-10-16-20V18z" fill="currentColor" opacity=".28" stroke="currentColor" stroke-width="2.8"/><path d="M24 27l8-5 8 5v7c0 5-3.3 8.5-8 10-4.7-1.5-8-5-8-10z" fill="currentColor"/>',

    /* Новые уникальные нашивки (50 новых достижений -> 44 векторных символа + 6 III ступеней боссов) */
    "lvl-6":
      '<path d="M14 25l6 14h24l6-14-9 6-9-14-9 14z" fill="currentColor"/><path d="M18 43h28M22 48h20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><polygon points="32,12 35,17 32,20 29,17" fill="#fff"/>',
    "zone-pass":
      '<rect x="16" y="18" width="32" height="28" rx="4" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.6"/><circle cx="25" cy="30" r="4" fill="currentColor"/><path d="M20 39c1-3 3-4.5 5-4.5s4 1.5 5 4.5M34 27h9M34 33h9M34 39h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
    "time-60":
      '<circle cx="32" cy="32" r="15" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="2.6"/><text x="32" y="37" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="14" font-weight="700" fill="currentColor">60</text><path d="M32 13v4M32 47v4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    "time-210":
      '<path d="M38 17a15 15 0 1 0 0 30 11 11 0 1 1 0-30z" fill="currentColor" opacity=".88"/><circle cx="43" cy="24" r="2.2" fill="currentColor"/><circle cx="46" cy="33" r="1.8" fill="currentColor"/><circle cx="41" cy="41" r="2" fill="currentColor"/>',
    "all-fronts":
      '<polygon points="32,14 45,20 48,34 39,46 25,46 16,34 19,20" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.4"/><path d="M32 14v18M45 20L32 32M48 34l-16-2M39 46l-7-14M25 46l7-14M16 34l16-2M19 20l13 12" stroke="currentColor" stroke-width="1.8" opacity=".75"/><circle cx="32" cy="32" r="4" fill="currentColor"/>',
    "iron-will":
      '<path d="M20 20h24v15c0 8-5.5 13-12 15-6.5-2-12-7-12-15z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><circle cx="27" cy="30" r="2.6" fill="currentColor"/><circle cx="37" cy="30" r="2.6" fill="currentColor"/><path d="M26 39h12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    "rep-6":
      '<circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/><path d="M32 13l4.8 10.5 11.4 1.6-8.3 8 2 11.4L32 39l-9.9 5.5 2-11.4-8.3-8 11.4-1.6z" fill="currentColor"/><circle cx="32" cy="31" r="3.5" fill="#171106"/>',
    "rank-50":
      '<path d="M22 15h20l-4 11H26z" fill="currentColor" opacity=".6"/><circle cx="32" cy="36" r="13" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><text x="32" y="40.5" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="13.5" font-weight="700" fill="currentColor">50</text>',
    "rank-25":
      '<path d="M21 15h22l-4 11H25z" fill="currentColor" opacity=".7"/><circle cx="32" cy="36" r="13" fill="currentColor" opacity=".22" stroke="currentColor" stroke-width="2.7"/><text x="32" y="40.5" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="13.5" font-weight="700" fill="currentColor">25</text>',
    "rank-3":
      '<rect x="15" y="34" width="10" height="14" rx="1.5" fill="currentColor" opacity=".6"/><rect x="27" y="25" width="10" height="23" rx="1.5" fill="currentColor"/><rect x="39" y="38" width="10" height="10" rx="1.5" fill="currentColor" opacity=".5"/><path d="M32 14l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.3-4.5 2.3.9-5-3.6-3.5 5-.7z" fill="currentColor"/>',
    "multi-5":
      '<polygon points="32,13 48,25 42,45 22,45 16,25" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><text x="32" y="37" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="17" font-weight="700" fill="currentColor">5</text>',
    "elite-3":
      '<path d="M16 40l4-16 12 8 12-8 4 16z" fill="currentColor" opacity=".88"/><circle cx="20" cy="20" r="3" fill="currentColor"/><circle cx="32" cy="15" r="3.4" fill="currentColor"/><circle cx="44" cy="20" r="3" fill="currentColor"/><rect x="18" y="43" width="28" height="4" rx="2" fill="currentColor"/>',
    "elite-5":
      '<circle cx="32" cy="32" r="17" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="2.6"/><path d="M32 15l3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="currentColor"/><path d="M18 47h28" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    "nick-3":
      '<rect x="16" y="18" width="18" height="26" rx="4" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.4"/><rect x="30" y="22" width="18" height="26" rx="4" fill="currentColor" opacity=".32" stroke="currentColor" stroke-width="2.4"/><text x="39" y="39" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="12" font-weight="700" fill="currentColor">×3</text>',
    "nick-5":
      '<path d="M20 26c0-7 5-12 12-12s12 5 12 12v18l-4-3-4 3-4-3-4 3-4-3-4 3z" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="27" cy="27" r="2.5" fill="currentColor"/><circle cx="37" cy="27" r="2.5" fill="currentColor"/>',
    "lone-1":
      '<path d="M19 42l4-18 6 7 3-4 3 4 6-7 4 18-13 6z" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="27" cy="34" r="2.2" fill="currentColor"/><circle cx="37" cy="34" r="2.2" fill="currentColor"/>',
    "lone-2":
      '<circle cx="32" cy="23" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M17 44c2-8 8-12 15-12s13 4 15 12" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M24 14l8-4 8 4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    "lone-top":
      '<path d="M32 13l5 10 11 1.5-8 7.5 2 11-10-5.2L22 43l2-11-8-7.5 11-1.5z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><circle cx="32" cy="30" r="4.5" fill="currentColor"/>',
    "lone-rep":
      '<path d="M32 14l15 7v12c0 9-6 14-15 17-9-3-15-8-15-17V21z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="4 3"/><path d="M32 22l3 6 6.5 1-4.7 4.5 1.1 6.5L32 37l-5.9 3 1.1-6.5-4.7-4.5 6.5-1z" fill="currentColor"/>',
    "fac-return":
      '<path d="M22 24a13 13 0 1 1-1 16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M16 20l5 6 6-4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="4" fill="currentColor"/>',
    "fac-flags-3":
      '<path d="M18 18v28M32 16v30M46 18v28" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M18 19h10l-2 5 2 5H18zM32 17h10l-2 5 2 5H32zM46 19h8l-2 4 2 4h-8z" fill="currentColor"/>',
    "fac-flags-4":
      '<rect x="17" y="17" width="13" height="13" rx="2" fill="currentColor" opacity=".88"/><rect x="34" y="17" width="13" height="13" rx="2" fill="currentColor" opacity=".52"/><rect x="17" y="34" width="13" height="13" rx="2" fill="currentColor" opacity=".52"/><rect x="34" y="34" width="13" height="13" rx="2" fill="currentColor" opacity=".88"/><circle cx="32" cy="32" r="4.5" fill="#121820" stroke="currentColor" stroke-width="2"/>',
    "fac-vet-5":
      '<path d="M16 24h26M36 18l6 6-6 6M48 40H22M28 34l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    "boss-0":
      '<path d="M22 44L42 18M34 18h8v8M20 38l6 6" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
    "boss-6":
      '<path d="M18 22l7 6 7-13 7 13 7-6-3 22H21z" fill="currentColor" opacity=".28" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M25 32l4 4-4 4M39 32l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    "bestiary-5":
      '<polygon points="32,14 47,23 47,41 32,50 17,41 17,23" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6"/><text x="32" y="37" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="14" font-weight="700" fill="currentColor">6×5</text>',
    "bestiary-10":
      '<polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill="currentColor" opacity=".28" stroke="currentColor" stroke-width="2.8"/><text x="32" y="37" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-size="12.5" font-weight="700" fill="currentColor">6×10</text>',
    "stash-0":
      '<rect x="20" y="26" width="24" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M26 26v-4a6 6 0 0 1 12 0v4M32 33v4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/>',
    "stash-4":
      '<path d="M14 27l5-9h26l5 9v18a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="currentColor" opacity=".25" stroke="currentColor" stroke-width="2.6"/><path d="M24 23l8-7 8 7-8 14z" fill="currentColor"/>',
    "tal-4":
      '<circle cx="32" cy="32" r="16" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M32 16v32M16 32h32M21 21l22 22M43 21L21 43" stroke="currentColor" stroke-width="2" opacity=".6"/><circle cx="32" cy="32" r="6" fill="currentColor"/>',
    "col-4":
      '<path d="M17 44h30M21 44V26M28 44V26M36 44V26M43 44V26M16 26l16-10 16 10z" fill="currentColor" opacity=".22" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>',
    "exp-4":
      '<circle cx="32" cy="32" r="16" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="2.6"/><path d="M32 16l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" fill="currentColor"/>',
    "def-4":
      '<path d="M16 46V22h7v6h6v-8h6v8h6v-6h7v24z" fill="currentColor" opacity=".3" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M26 46v-10h12v10M32 14v5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    "field-1":
      '<path d="M20 42l12-24 12 24H20z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M32 25v12M26 33h12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    "field-2":
      '<path d="M32 13l15 6v13c0 9-6 15-15 18-9-3-15-9-15-18V19z" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="2.6"/><path d="M23 36l6-11 5 6 7-10" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    "trail-45":
      '<path d="M15 38c6-12 11-12 17 0s11 12 17 0" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="32" cy="20" r="5" fill="currentColor"/><path d="M22 46h20" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    "trail-60":
      '<circle cx="32" cy="32" r="15" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M32 14v6M32 44v6M14 32h6M44 32h6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M25 34l5 5 10-12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    "active-30":
      '<rect x="16" y="18" width="32" height="28" rx="4" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.5"/><path d="M22 26h4v4h-4zM30 26h4v4h-4zM38 26h4v4h-4zM22 34h4v4h-4zM30 34h4v4h-4zM38 34h4v4h-4z" fill="currentColor"/>',
    "active-60":
      '<rect x="15" y="17" width="34" height="30" rx="4" fill="currentColor" opacity=".22" stroke="currentColor" stroke-width="2.6"/><path d="M21 37l6-8 6 5 10-12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    "day-rep-1": '<path d="M35 14L20 34h11l-2 16 15-20H33z" fill="currentColor" opacity=".88"/>',
    "day-rep-2":
      '<circle cx="32" cy="32" r="16" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.4"/><path d="M35 15L22 33h9l-2 15 13-18h-9z" fill="currentColor"/>',
    "day-boss-1":
      '<path d="M18 45L45 18M23 18h22v22" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="39" r="4" fill="currentColor"/>',
    "day-boss-2":
      '<circle cx="32" cy="32" r="15" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M23 23l18 18M41 23L23 41" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="32" cy="32" r="5" fill="currentColor"/>',
    "day-stash-1":
      '<rect x="16" y="27" width="32" height="19" rx="3" fill="currentColor" opacity=".24" stroke="currentColor" stroke-width="2.6"/><path d="M34 15l-7 12h6l-2 11 8-13h-6z" fill="currentColor"/>'
  };

  const BADGE_IMAGES = {
    "lvl-5": "/assets/achievements/lvl-5.webp",
    "lvl-10": "/assets/achievements/lvl-10.webp",
    "lvl-20": "/assets/achievements/lvl-20.webp",
    "lvl-25": "/assets/achievements/lvl-25.webp",
    "lvl-30": "/assets/achievements/lvl-30.webp",
    "lvl-35": "/assets/achievements/lvl-35.webp",
    "path-first-blood": "/assets/achievements/path-first-blood.webp",
    "time-60": "/assets/achievements/time-60.webp",
    "time-210": "/assets/achievements/time-210.webp",
    "path-all-fronts": "/assets/achievements/path-all-fronts.webp",
    "path-iron-will": "/assets/achievements/path-iron-will.webp",
    "time-7": "/assets/achievements/time-7.webp",
    "time-30": "/assets/achievements/time-30.webp",
    "time-90": "/assets/achievements/time-90.webp",
    "time-180": "/assets/achievements/time-180.webp",
    "time-365": "/assets/achievements/time-365.webp",
    "rep-1k": "/assets/achievements/rep-1k.webp",
    "rep-10k": "/assets/achievements/rep-10k.webp",
    "rep-50k": "/assets/achievements/rep-50k.webp",
    "rep-150k": "/assets/achievements/rep-150k.webp",
    "rep-300k": "/assets/achievements/rep-300k.webp",
    "rep-350k": "/assets/achievements/rep-350k.webp",
    "rank-50": "/assets/achievements/rank-50.webp",
    "rank-25": "/assets/achievements/rank-25.webp",
    "rank-3": "/assets/achievements/rank-3.webp",
    "rank-100": "/assets/achievements/rank-100.webp",
    "rank-10": "/assets/achievements/rank-10.webp",
    "rank-1": "/assets/achievements/rank-1.webp",
    "multi-3": "/assets/achievements/multi-3.webp",
    "multi-7": "/assets/achievements/multi-7.webp",
    "nick-change": "/assets/achievements/nick-change.webp",
    "multi-5": "/assets/achievements/multi-5.webp",
    "elite-3": "/assets/achievements/elite-3.webp",
    "elite-5": "/assets/achievements/elite-5.webp",
    "nick-3": "/assets/achievements/nick-3.webp",
    "nick-5": "/assets/achievements/nick-5.webp",
    "fac-join": "/assets/achievements/fac-join.webp",
    "fac-leave": "/assets/achievements/fac-leave.webp",
    "fac-nomad": "/assets/achievements/fac-nomad.webp",
    "fac-frequent": "/assets/achievements/fac-frequent.webp",
    "fac-leader-now": "/assets/achievements/fac-leader-now.webp",
    "fac-leader-ever": "/assets/achievements/fac-leader-ever.webp",
    "fac-stay-7": "/assets/achievements/fac-stay-7.webp",
    "fac-stay-14": "/assets/achievements/fac-stay-14.webp",
    "fac-stay-30": "/assets/achievements/fac-stay-30.webp",
    "fac-stay-90": "/assets/achievements/fac-stay-90.webp",
    "fac-stay-180": "/assets/achievements/fac-stay-180.webp",
    "fac-lone-15": "/assets/achievements/fac-lone-15.webp",
    "fac-lone-20": "/assets/achievements/fac-lone-20.webp",
    "fac-lone-top": "/assets/achievements/fac-lone-top.webp",
    "fac-lone-rep": "/assets/achievements/fac-lone-rep.webp",
    "fac-boomerang": "/assets/achievements/fac-boomerang.webp",
    "fac-tri-flags": "/assets/achievements/fac-tri-flags.webp",
    "fac-quad-flags": "/assets/achievements/fac-quad-flags.webp",
    "fac-veteran-5": "/assets/achievements/fac-veteran-5.webp",
    "boss-10": "/assets/achievements/boss-10.webp",
    "boss-100": "/assets/achievements/boss-100.webp",
    "boss-500": "/assets/achievements/boss-500.webp",
    "boss-1500": "/assets/achievements/boss-1500.webp",
    "boss-first": "/assets/achievements/boss-first.webp",
    "boss-2500": "/assets/achievements/boss-2500.webp",
    "boss-3000": "/assets/achievements/boss-3000.webp",
    "rat-50": "/assets/achievements/rat-50.webp",
    "rat-500": "/assets/achievements/rat-500.webp",
    "alpha-25": "/assets/achievements/alpha-25.webp",
    "alpha-250": "/assets/achievements/alpha-250.webp",
    "boar-15": "/assets/achievements/boar-15.webp",
    "boar-150": "/assets/achievements/boar-150.webp",
    "swamp-10": "/assets/achievements/swamp-10.webp",
    "swamp-75": "/assets/achievements/swamp-75.webp",
    "ghoul-5": "/assets/achievements/ghoul-5.webp",
    "ghoul-20": "/assets/achievements/ghoul-20.webp",
    "izlom-1": "/assets/achievements/izlom-1.webp",
    "izlom-10": "/assets/achievements/izlom-10.webp",
    "boss-all": "/assets/achievements/boss-all.webp",
    "rat-1000": "/assets/achievements/rat-1000.webp",
    "alpha-750": "/assets/achievements/alpha-750.webp",
    "boar-400": "/assets/achievements/boar-400.webp",
    "swamp-150": "/assets/achievements/swamp-150.webp",
    "ghoul-50": "/assets/achievements/ghoul-50.webp",
    "izlom-15": "/assets/achievements/izlom-15.webp",
    "boss-all-5": "/assets/achievements/boss-all-5.webp",
    "boss-all-10": "/assets/achievements/boss-all-10.webp",
    "stash-100": "/assets/achievements/stash-100.webp",
    "stash-1000": "/assets/achievements/stash-1000.webp",
    "stash-5000": "/assets/achievements/stash-5000.webp",
    "tal-10": "/assets/achievements/tal-10.webp",
    "tal-40": "/assets/achievements/tal-40.webp",
    "tal-100": "/assets/achievements/tal-100.webp",
    "col-10": "/assets/achievements/col-10.webp",
    "col-50": "/assets/achievements/col-50.webp",
    "col-120": "/assets/achievements/col-120.webp",
    "exp-25": "/assets/achievements/exp-25.webp",
    "exp-100": "/assets/achievements/exp-100.webp",
    "exp-200": "/assets/achievements/exp-200.webp",
    "def-25": "/assets/achievements/def-25.webp",
    "def-100": "/assets/achievements/def-100.webp",
    "def-200": "/assets/achievements/def-200.webp",
    "stash-10": "/assets/achievements/stash-10.webp",
    "stash-10000": "/assets/achievements/stash-10000.webp",
    "tal-120": "/assets/achievements/tal-120.webp",
    "col-150": "/assets/achievements/col-150.webp",
    "exp-300": "/assets/achievements/exp-300.webp",
    "def-300": "/assets/achievements/def-300.webp",
    "field-100": "/assets/achievements/field-100.webp",
    "field-500": "/assets/achievements/field-500.webp",
    "trail-3": "/assets/achievements/trail-3.webp",
    "trail-7": "/assets/achievements/trail-7.webp",
    "trail-21": "/assets/achievements/trail-21.webp",
    "pulse-4": "/assets/achievements/pulse-4.webp",
    "pulse-7": "/assets/achievements/pulse-7.webp",
    "trail-45": "/assets/achievements/trail-45.webp",
    "trail-60": "/assets/achievements/trail-60.webp",
    "active-30": "/assets/achievements/active-30.webp",
    "active-60": "/assets/achievements/active-60.webp",
    "day-rep-2k": "/assets/achievements/day-rep-2k.webp",
    "day-rep-5k": "/assets/achievements/day-rep-5k.webp",
    "day-boss-20": "/assets/achievements/day-boss-20.webp",
    "day-boss-35": "/assets/achievements/day-boss-35.webp",
    "day-stash-60": "/assets/achievements/day-stash-60.webp",
    "lvl-40": "/assets/achievements/lvl-40.webp",
    "lvl-45": "/assets/achievements/lvl-45.webp",
    "lvl-50": "/assets/achievements/lvl-50.webp",
    "time-540": "/assets/achievements/time-540.webp",
    "rep-500k": "/assets/achievements/rep-500k.webp",
    "rep-750k": "/assets/achievements/rep-750k.webp",
    "rep-1m": "/assets/achievements/rep-1m.webp",
    "elite-7": "/assets/achievements/elite-7.webp",
    "fac-stay-365": "/assets/achievements/fac-stay-365.webp",
    "fac-lone-30": "/assets/achievements/fac-lone-30.webp",
    "fac-lone-rep-100k": "/assets/achievements/fac-lone-rep-100k.webp",
    "boss-5000": "/assets/achievements/boss-5000.webp",
    "boss-10000": "/assets/achievements/boss-10000.webp",
    "rat-2500": "/assets/achievements/rat-2500.webp",
    "alpha-1500": "/assets/achievements/alpha-1500.webp",
    "boar-1000": "/assets/achievements/boar-1000.webp",
    "swamp-500": "/assets/achievements/swamp-500.webp",
    "ghoul-150": "/assets/achievements/ghoul-150.webp",
    "izlom-50": "/assets/achievements/izlom-50.webp",
    "boss-all-25": "/assets/achievements/boss-all-25.webp",
    "boss-all-50": "/assets/achievements/boss-all-50.webp",
    "tal-first": "/assets/achievements/tal-first.webp",
    "col-first": "/assets/achievements/col-first.webp",
    "exp-first": "/assets/achievements/exp-first.webp",
    "def-first": "/assets/achievements/def-first.webp",
    "stash-20000": "/assets/achievements/stash-20000.webp",
    "stash-50000": "/assets/achievements/stash-50000.webp",
    "tal-135": "/assets/achievements/tal-135.webp",
    "col-200": "/assets/achievements/col-200.webp",
    "exp-500": "/assets/achievements/exp-500.webp",
    "exp-1000": "/assets/achievements/exp-1000.webp",
    "def-500": "/assets/achievements/def-500.webp",
    "def-1000": "/assets/achievements/def-1000.webp",
    "trail-90": "/assets/achievements/trail-90.webp",
    "trail-180": "/assets/achievements/trail-180.webp",
    "active-120": "/assets/achievements/active-120.webp",
    "day-rep-10k": "/assets/achievements/day-rep-10k.webp",
    "day-boss-50": "/assets/achievements/day-boss-50.webp",
    "day-stash-90": "/assets/achievements/day-stash-90.webp",
    "day-exp-3": "/assets/achievements/day-exp-3.webp",
    "day-exp-4": "/assets/achievements/day-exp-4.webp",
    "day-def-3": "/assets/achievements/day-def-3.webp",
    "day-def-4": "/assets/achievements/day-def-4.webp",
    "day-tal-5": "/assets/achievements/day-tal-5.webp",
    "day-col-5": "/assets/achievements/day-col-5.webp",
    "spec-silent-hunter": "/assets/achievements/spec-silent-hunter.webp",
    "spec-clean-record": "/assets/achievements/spec-clean-record.webp",
    "spec-balance-master": "/assets/achievements/spec-balance-master.webp",
    "spec-order-keeper": "/assets/achievements/spec-order-keeper.webp",
    "spec-shadow-magnate": "/assets/achievements/spec-shadow-magnate.webp",
    "spec-universal": "/assets/achievements/spec-universal.webp",
    "spec-titan-slayer": "/assets/achievements/spec-titan-slayer.webp",
    "spec-peoples-hero": "/assets/achievements/spec-peoples-hero.webp",
    "spec-faction-legend": "/assets/achievements/spec-faction-legend.webp",
    "spec-perimeter-shadow": "/assets/achievements/spec-perimeter-shadow.webp",
    "spec-all-roads": "/assets/achievements/spec-all-roads.webp",
    "spec-relentless": "/assets/achievements/spec-relentless.webp",
    "spec-storm-day": "/assets/achievements/spec-storm-day.webp",
    "spec-tri-elements": "/assets/achievements/spec-tri-elements.webp",
    "spec-archivist": "/assets/achievements/spec-archivist.webp",
    "spec-double-crown": "/assets/achievements/spec-double-crown.webp",
    "spec-seven-crowns": "/assets/achievements/spec-seven-crowns.webp",
    "spec-gold-vein": "/assets/achievements/spec-gold-vein.webp",
    "spec-zone-myth": "/assets/achievements/spec-zone-myth.webp"
  };

  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const escHtml = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC_MAP[c]);
  const fmtInt = v => String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  const ZOOM_ICON_SVG =
    '<span class="pc-ach-zoom-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6"/><path d="m15.8 15.8 4.2 4.2M11 8.5v5M8.5 11h5"/></svg></span>';

  /* рендер уникальной картинки-значка достижения (HTML-строка) */
  function badgeHtml(item, opts) {
    const cls = "pc-ach-badge pc-ach-badge-img r-" + item.rarity + " st-" + (item.status || "unlocked");
    const srcImg = item.img || BADGE_IMAGES[item.id] || item.bossImg || "";
    const zoomable = Boolean(opts && opts.zoomable);
    if (srcImg) {
      const imgTag =
        '<img src="' +
        escHtml(srcImg) +
        '" alt="" width="64" height="64" loading="lazy" decoding="async" referrerpolicy="no-referrer">';
      if (zoomable) {
        return (
          '<button type="button" class="' +
          cls +
          ' is-zoomable" data-ach-zoom="' +
          escHtml(item.id) +
          '" aria-label="Увеличить значок «' +
          escHtml(item.name || "") +
          '»" title="Нажмите, чтобы рассмотреть значок поближе">' +
          imgTag +
          ZOOM_ICON_SVG +
          "</button>"
        );
      }
      return '<span class="' + cls + '" aria-hidden="true">' + imgTag + "</span>";
    }
    const glyph = GLYPHS[item.icon] || GLYPHS["lvl-1"];
    return (
      '<span class="' +
      cls +
      '" aria-hidden="true"><svg viewBox="0 0 64 64" width="54" height="54" focusable="false"><path class="pc-ach-plate" d="M10 6h44a4 4 0 0 1 4 4v26c0 12-10.5 20-26 25C16.5 56 6 48 6 36V10a4 4 0 0 1 4-4z"/><g class="pc-ach-glyph">' +
      glyph +
      "</g></svg></span>"
    );
  }

  /* ==================== ОКНО ОСМОТРА ЗНАЧКА (ЛАЙТБОКС 448×448) ==================== */
  let zoomModalEl = null;
  let zoomState = null;

  function ensureZoomModal() {
    if (typeof document === "undefined" || !document.body) return null;
    if (zoomModalEl && document.body.contains(zoomModalEl)) return zoomModalEl;
    const el = document.createElement("div");
    el.id = "achZoomModal";
    el.className = "achz-backdrop";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "achzTitle");
    el.innerHTML =
      '<div class="achz-card">' +
      '<button type="button" class="achz-close" data-achz-close aria-label="Закрыть осмотр">×</button>' +
      '<div class="achz-stage">' +
      '<div class="achz-glow" aria-hidden="true"></div>' +
      '<img class="achz-img" id="achzImg" src="" alt="" width="448" height="448" decoding="async">' +
      '<span class="achz-serial" id="achzSerial"></span>' +
      "</div>" +
      '<div class="achz-body">' +
      '<div class="achz-tags" id="achzTags"></div>' +
      '<h2 class="achz-title" id="achzTitle"></h2>' +
      '<p class="achz-desc" id="achzDesc"></p>' +
      '<div class="achz-status" id="achzStatus" hidden></div>' +
      '<div class="achz-own" id="achzOwn" hidden></div>' +
      '<div class="achz-nav" id="achzNav" hidden>' +
      '<button type="button" class="achz-nav-btn" data-achz-dir="-1" aria-label="Предыдущий значок">← Предыдущая</button>' +
      '<span class="achz-pos" id="achzPos"></span>' +
      '<button type="button" class="achz-nav-btn" data-achz-dir="1" aria-label="Следующий значок">Следующая →</button>' +
      "</div>" +
      "</div>" +
      "</div>";

    el.addEventListener("click", e => {
      if (e.target === el || e.target.closest("[data-achz-close]")) {
        closeBadgeModal();
        return;
      }
      const nav = e.target.closest("[data-achz-dir]");
      if (nav && zoomState && zoomState.list.length > 1) {
        const dir = Number(nav.dataset.achzDir) || 0;
        zoomState.idx = (zoomState.idx + dir + zoomState.list.length) % zoomState.list.length;
        renderZoomContent();
      }
    });

    /* Мягкий 3D-наклон медали при наведении мышью (отключается при prefers-reduced-motion) */
    const stage = el.querySelector(".achz-stage");
    const img = el.querySelector("#achzImg");
    stage.addEventListener("pointermove", e => {
      if (e.pointerType === "touch") return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const dy = ((e.clientY - r.top) / r.height - 0.5) * 2;
      img.style.transform =
        "perspective(760px) rotateY(" +
        (dx * 9).toFixed(1) +
        "deg) rotateX(" +
        (-dy * 9).toFixed(1) +
        "deg) scale(1.03)";
    });
    stage.addEventListener("pointerleave", () => {
      img.style.transform = "";
    });

    document.addEventListener("keydown", e => {
      if (!zoomModalEl || zoomModalEl.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeBadgeModal();
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && zoomState && zoomState.list.length > 1) {
        e.preventDefault();
        const dir = e.key === "ArrowRight" ? 1 : -1;
        zoomState.idx = (zoomState.idx + dir + zoomState.list.length) % zoomState.list.length;
        renderZoomContent();
      }
    });

    document.body.appendChild(el);
    zoomModalEl = el;
    return el;
  }

  function renderZoomContent() {
    if (!zoomModalEl || !zoomState) return;
    const raw = zoomState.list[zoomState.idx];
    if (!raw) return;
    const defIdx = DEFINITIONS.findIndex(d => d.id === raw.id);
    const def = defIdx >= 0 ? DEFINITIONS[defIdx] : raw;
    const rar = RARITIES[raw.rarity || def.rarity] || RARITIES.common;
    const cat = CATEGORIES.find(c => c.key === (raw.category || def.category));
    const card = zoomModalEl.querySelector(".achz-card");
    const isSpecial = (raw.category || def.category) === "special";
    card.style.setProperty("--ac", isSpecial ? "#ff9b54" : rar.color);
    card.style.setProperty("--abg", rar.bg);

    const img = zoomModalEl.querySelector("#achzImg");
    img.style.transform = "";
    img.src = raw.img || BADGE_IMAGES[def.id] || def.bossImg || "";
    img.alt = "Значок достижения «" + (raw.name || def.name || "") + "»";
    img.className = "achz-img st-" + (raw.status || "unlocked");

    zoomModalEl.querySelector("#achzSerial").textContent =
      defIdx >= 0 ? "ЗОНА // №" + String(defIdx + 1).padStart(3, "0") + " из " + DEFINITIONS.length : "";

    zoomModalEl.querySelector("#achzTags").innerHTML =
      '<span class="achz-rar">' +
      escHtml(rar.label) +
      "</span>" +
      (cat ? '<span class="achz-cat">' + escHtml(cat.label) + "</span>" : "") +
      '<span class="achz-pts">+' +
      fmtInt(raw.points || def.points) +
      " очк.</span>";

    zoomModalEl.querySelector("#achzTitle").textContent = raw.name || def.name || "";
    zoomModalEl.querySelector("#achzDesc").textContent = raw.desc || def.desc || "";

    const stEl = zoomModalEl.querySelector("#achzStatus");
    const hasPersonal = Boolean(zoomState.playerName) || raw.current !== undefined;
    if (hasPersonal && raw.status) {
      const who = zoomState.playerName ? escHtml(zoomState.playerName) + ": " : "";
      const u = raw.unit ? " " + escHtml(raw.unit) : "";
      let cls = "is-locked",
        txt = who + "ещё не получено";
      if (raw.status === "unlocked") {
        cls = "is-done";
        txt = "✓ " + who + "достижение открыто";
      } else if (raw.status === "in_progress") {
        cls = "is-prog";
        txt =
          who +
          "в процессе" +
          (raw.kind === "numeric" && raw.target
            ? " · " + fmtInt(raw.current) + " / " + fmtInt(raw.target) + u + " (" + (raw.pct || 0) + "%)"
            : "");
      }
      stEl.className = "achz-status " + cls;
      stEl.textContent = txt;
      stEl.hidden = false;
    } else {
      stEl.hidden = true;
    }

    const ownEl = zoomModalEl.querySelector("#achzOwn");
    const board = zoomState.board;
    if (board && board.stats && board.totalPlayers > 0) {
      const cnt = Number(board.stats[def.id]) || 0;
      const own = formatOwnership(cnt, board.totalPlayers);
      ownEl.innerHTML = cnt
        ? '<div class="achz-own-row"><span>Есть у <b>' +
          escHtml(own.label) +
          "</b></span><span>из " +
          fmtInt(board.totalPlayers) +
          '</span></div><div class="achz-own-bar"><i style="width:' +
          Math.max(1.2, own.pct).toFixed(2) +
          '%"></i></div>'
        : '<div class="achz-own-row"><span>Пока никто в Зоне не открыл эту награду</span><span>0%</span></div>';
      ownEl.hidden = false;
    } else {
      ownEl.hidden = true;
    }

    const navEl = zoomModalEl.querySelector("#achzNav");
    if (zoomState.list.length > 1) {
      navEl.hidden = false;
      zoomModalEl.querySelector("#achzPos").textContent = zoomState.idx + 1 + " / " + zoomState.list.length;
    } else {
      navEl.hidden = true;
    }
  }

  function openBadgeModal(itemOrId, opts) {
    const el = ensureZoomModal();
    if (!el) return;
    const o = opts || {};
    const targetId = typeof itemOrId === "string" ? itemOrId : itemOrId && itemOrId.id;
    let list = Array.isArray(o.list) && o.list.length ? o.list : null;
    if (!list) {
      const one = typeof itemOrId === "object" && itemOrId ? itemOrId : DEFINITIONS.find(d => d.id === targetId);
      if (!one) return;
      list = [one];
    }
    let idx = list.findIndex(x => x && x.id === targetId);
    if (idx < 0) idx = 0;
    zoomState = {
      list,
      idx,
      board: o.board || null,
      playerName: o.playerName || "",
      trigger: o.trigger || null
    };
    renderZoomContent();
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add("is-open"));
    const closeBtn = el.querySelector("[data-achz-close]");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeBadgeModal() {
    if (!zoomModalEl || zoomModalEl.hidden) return;
    zoomModalEl.classList.remove("is-open");
    zoomModalEl.hidden = true;
    const tr = zoomState && zoomState.trigger;
    zoomState = null;
    if (tr && typeof tr.focus === "function" && document.contains(tr)) tr.focus({ preventScroll: true });
  }

  /* форматирование распространённости достижения: «4,8% игроков (141)» */
  function formatOwnership(count, total) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    const tot = Math.max(0, Math.floor(Number(total) || 0));
    const fmtNum = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    if (!tot) return { pct: 0, pctText: "0%", count: n, total: 0, label: "0% игроков (" + fmtNum(n) + ")" };
    const pct = Math.min(100, (n / tot) * 100);
    let pctText;
    if (n === 0) pctText = "0%";
    else if (n >= tot) pctText = "100%";
    else if (pct >= 99.95) pctText = ">99,9%";
    else if (pct < 0.1) pctText = "<0,1%";
    else {
      const rounded = Math.round(pct * 10) / 10;
      pctText = (rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1).replace(".", ",")) + "%";
    }
    return {
      pct,
      pctText,
      count: n,
      total: tot,
      label: pctText + " игроков (" + fmtNum(n) + ")"
    };
  }

  /* Пороги могут поменяться между выгрузками при том же числе наград. */
  const rankVersion = MILESTONES.map(m => m.points).join("-");
  let boardPromise;
  function loadBoard(version) {
    if (!boardPromise)
      boardPromise = fetch(
        `/achievements-data.json?v=${encodeURIComponent(version || "")}&catalog=${DEFINITIONS.length}&ranks=${rankVersion}`
      )
        .then(r => {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(board => {
          if (board.totalAchievements !== DEFINITIONS.length || !board.stats || !Array.isArray(board.top))
            throw new Error("Другая версия каталога");
          return board;
        })
        .catch(e => {
          boardPromise = null;
          throw e;
        });
    return boardPromise;
  }
  const api = {
    loadBoard,
    CATEGORIES,
    RARITIES,
    DEFINITIONS,
    TOTAL_POINTS,
    GLYPHS,
    BADGE_IMAGES,
    openBadgeModal,
    closeBadgeModal,
    parseZoneDays,
    analyzeFactions,
    extractStats,
    evaluate,
    filterItems,
    badgeHtml,
    scoreRank,
    rankProgress,
    rankBadgeHtml,
    MILESTONES,
    rhythm,
    dailyBursts,
    formatOwnership
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ZoneAchievements = api;
})(typeof window !== "undefined" ? window : null);
