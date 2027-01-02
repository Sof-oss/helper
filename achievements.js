/* Система достижений игроков «Сердца Зоны»: каталог, расчёт прогресса, очков и уникальные значки.
   Работает в браузере (window.ZoneAchievements) и в Node.js (для модульных тестов). */
(function (root) {
  "use strict";

  const DAY_MS = 864e5;

  /* Постоянные боссы, по которым считаются награды «за каждого из 7» и «все 7 видов». Табун входит с 29.12.2026.
     Награды с bestiary: true выдаются только за полный список: сменился он - журнал снимает их и считает заново. */
  const BESTIARY = ["Крыса", "Альфа-пёс", "Боров", "Болотная тварь", "Упырь", "Излом", "Табун"];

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
    common: { key: "common", label: "Обычное", many: "Обычные", color: "#8fb4c9", bg: "#15232e", order: 1 },
    rare: { key: "rare", label: "Редкое", many: "Редкие", color: "#4ec9a0", bg: "#112922", order: 2 },
    epic: { key: "epic", label: "Эпическое", many: "Эпические", color: "#b88cff", bg: "#201733", order: 3 },
    legendary: {
      key: "legendary",
      label: "Легендарное",
      many: "Легендарные",
      color: "#f6c453",
      bg: "#2e220d",
      order: 4
    }
  };

  /* Фиксированные пороги по убыванию. Верхняя ступень достижима и для одиночки,
     и для бойца группировки, хотя получить все награды каталога одновременно нельзя. */
  const MILESTONES = [
    { points: 14500, title: "Легенда Зоны", cls: "rk-legend", desc: "Об этом сталкере рассказывают у каждого костра." },
    { points: 11500, title: "Покоритель Зоны", cls: "rk-conqueror", desc: "За плечами самые трудные испытания Зоны." },
    { points: 9000, title: "Хранитель Зоны", cls: "rk-keeper", desc: "Бережёт секреты Зоны и передаёт их новичкам." },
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
      for (let k = 2; k < metrics.length + 2; k++) {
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
    let stayDays = 0;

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
          if (i + 1 === gh.length && g === curGroup) stayDays = days;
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
      stayDays: Math.floor(stayDays),
      distinctFactions: visitedFactions.size,
      returnedToOldFaction,
      isCurrentLeader,
      everLeader
    };
  }

  /* То, чего нет в самом профиле: считает build-awards-log.js по ежедневным снимкам и кладёт в player.ax
     (только ненулевое). weekBosses/weekRep/weekStashes - лучший прирост за 7 дней, dayTypes - видов боссов за сутки,
     weekends - выходных с ростом подряд, comeback - дней тишины перед возвращением, hold* - дней подряд в топе
     (hold*Now - текущая серия), climb - мест за неделю, facPlace - место по репутации в группировке. */
  const NO_HISTORY = {
    weekBosses: 0,
    weekRep: 0,
    weekStashes: 0,
    dayTypes: 0,
    weekends: 0,
    comeback: 0,
    hold100: 0,
    hold10: 0,
    hold1: 0,
    hold100Now: 0,
    hold10Now: 0,
    hold1Now: 0,
    climb: 0,
    fast10: 0,
    facPlace: 0,
    newYear: 0,
    halloween: 0,
    friday13: 0,
    firsts: 0
  };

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

    const validRanks = ranks.filter(r => typeof r === "number" && r > 0);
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
      ? BESTIARY.filter(name => bossOf(name) > 0).length
      : bossVals.filter(x => x > 0).length;

    const bossMap = {
      rat: bossOf("Крыса"),
      alpha: bossOf("Альфа-пёс"),
      boar: bossOf("Боров"),
      swamp: bossOf("Болотная тварь"),
      ghoul: bossOf("Упырь"),
      izlom: bossOf("Излом"),
      tabun: bossOf("Табун")
    };
    const bossList = BESTIARY.map(bossOf);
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
    const allMetrics = [reputation, bossesTotal, stashes, talents, collections, expeditions, defense];
    const allMetricsActive = allMetrics.filter(x => x > 0).length;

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
      metricsAtLeast25: allMetrics.filter(x => x >= 25).length,
      bosses: bossMap,
      bossesTypesTotal: BESTIARY.length,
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
      factions: fac,
      hist: { ...NO_HISTORY, ...player.ax },
      awardCount: 0 /* заполняет evaluate: награды за награды считаются после остальных */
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
      id: "lvl-15",
      category: "path",
      series: "level",
      tier: 3,
      rarity: "rare",
      points: 30,
      name: "Свой в Зоне",
      desc: "Достичь 15 уровня",
      target: 15,
      unit: "ур.",
      icon: "lvl-15",
      value: s => s.level
    },
    {
      id: "lvl-20",
      category: "path",
      series: "level",
      tier: 4,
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
      tier: 5,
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
      tier: 6,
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
      tier: 7,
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
      id: "fast-10",
      category: "path",
      rarity: "rare",
      points: 35,
      name: "Быстрый старт",
      desc: "Достичь 10 уровня за первые 30 дней в Зоне",
      kind: "boolean",
      target: 1,
      icon: "fast-10",
      value: s => s.hist.fast10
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
      id: "rep-100k",
      category: "reputation",
      series: "rep",
      tier: 4,
      rarity: "epic",
      points: 65,
      name: "Громкое имя",
      desc: "Набрать 100 000 репутации",
      target: 100000,
      icon: "rep-100k",
      value: s => s.reputation
    },
    {
      id: "rep-150k",
      category: "reputation",
      series: "rep",
      tier: 5,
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
      tier: 6,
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
      tier: 7,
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
      id: "hold-100",
      category: "reputation",
      series: "hold",
      tier: 1,
      rarity: "epic",
      points: 70,
      name: "Удержать высоту",
      desc: "Продержаться в Топ-100 любого рейтинга 30 дней подряд",
      target: 30,
      unit: "дн.",
      icon: "hold-100",
      value: s => s.hist.hold100,
      streak: s => s.hist.hold100Now
    },
    {
      id: "hold-10",
      category: "reputation",
      series: "hold",
      tier: 2,
      rarity: "legendary",
      points: 125,
      name: "Прописка в элите",
      desc: "Продержаться в Топ-10 любого рейтинга 30 дней подряд",
      target: 30,
      unit: "дн.",
      icon: "hold-10",
      value: s => s.hist.hold10,
      streak: s => s.hist.hold10Now
    },
    {
      id: "hold-1",
      category: "reputation",
      series: "hold",
      tier: 3,
      rarity: "legendary",
      points: 175,
      name: "Бессменный чемпион",
      desc: "Удерживать 1-е место любого рейтинга 30 дней подряд",
      target: 30,
      unit: "дн.",
      icon: "hold-1",
      value: s => s.hist.hold1,
      streak: s => s.hist.hold1Now
    },
    {
      id: "climb-100",
      category: "reputation",
      rarity: "rare",
      points: 45,
      name: "Стремительный взлёт",
      desc: "Подняться на 100 мест в рейтинге репутации за 7 дней и войти в Топ-500",
      target: 100,
      icon: "climb-100",
      value: s => s.hist.climb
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
      value: s => (s.factions.isCurrentLeader ? 1 : 0),
      current: true /* только пока командует: снял знаки - награда ушла, «бывшая» остаётся в fac-leader-ever */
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
      value: s => s.factions.maxStayDays,
      streak: s => s.factions.stayDays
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
      value: s => s.factions.maxStayDays,
      streak: s => s.factions.stayDays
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
      value: s => s.factions.maxStayDays,
      streak: s => s.factions.stayDays
    },
    {
      id: "fac-stay-60",
      category: "factions",
      series: "fac-stay",
      tier: 4,
      rarity: "epic",
      points: 65,
      name: "Боевое братство",
      desc: "Пробыть 60 дней подряд в одной группировке",
      target: 60,
      unit: "дн.",
      icon: "fac-stay-60",
      value: s => s.factions.maxStayDays,
      streak: s => s.factions.stayDays
    },
    {
      id: "fac-stay-90",
      category: "factions",
      series: "fac-stay",
      tier: 5,
      rarity: "epic",
      points: 85,
      name: "Хранитель знамени",
      desc: "Пробыть 90 дней подряд в одной группировке",
      target: 90,
      unit: "дн.",
      icon: "stay-4",
      value: s => s.factions.maxStayDays,
      streak: s => s.factions.stayDays
    },
    {
      id: "fac-stay-180",
      category: "factions",
      series: "fac-stay",
      tier: 6,
      rarity: "legendary",
      points: 130,
      name: "Несгибаемый ветеран",
      desc: "Пробыть 180 дней подряд в одной группировке",
      target: 180,
      unit: "дн.",
      icon: "stay-5",
      value: s => s.factions.maxStayDays,
      streak: s => s.factions.stayDays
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
      id: "boss-1000",
      category: "bosses",
      series: "boss-total",
      tier: 4,
      rarity: "epic",
      points: 70,
      name: "Тысяча трофеев",
      desc: "Победить 1 000 любых боссов",
      target: 1000,
      icon: "boss-1000",
      value: s => s.bossesTotal
    },
    {
      id: "boss-1500",
      category: "bosses",
      series: "boss-total",
      tier: 5,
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
      tier: 6,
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
      tier: 7,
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
      icon: "boss-izlom-2",
      value: s => s.bosses.izlom
    },
    {
      id: "boss-all",
      category: "bosses",
      rarity: "epic",
      points: 65,
      name: "Полный бестиарий",
      desc: "Победить каждого из 7 боссов хотя бы по разу",
      target: BESTIARY.length,
      bestiary: true,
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
      desc: "Победить каждого из 7 боссов не менее 5 раз",
      target: BESTIARY.length,
      bestiary: true,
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
      desc: "Победить каждого из 7 боссов не менее 10 раз",
      target: BESTIARY.length,
      bestiary: true,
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
      id: "stash-500",
      category: "activities",
      series: "stashes",
      tier: 2,
      rarity: "common",
      points: 20,
      name: "Нюх на схроны",
      desc: "Найти 500 тайников",
      target: 500,
      icon: "stash-500",
      value: s => s.stashes
    },
    {
      id: "stash-1000",
      category: "activities",
      series: "stashes",
      tier: 3,
      rarity: "rare",
      points: 30,
      name: "Мародёр",
      desc: "Найти 1 000 тайников",
      target: 1000,
      icon: "stash-2",
      value: s => s.stashes
    },
    {
      id: "stash-2500",
      category: "activities",
      series: "stashes",
      tier: 4,
      rarity: "epic",
      points: 50,
      name: "Ночной кладовщик",
      desc: "Найти 2 500 тайников",
      target: 2500,
      icon: "stash-2500",
      value: s => s.stashes
    },
    {
      id: "stash-5000",
      category: "activities",
      series: "stashes",
      tier: 5,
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
      id: "tal-25",
      category: "activities",
      series: "talents",
      tier: 2,
      rarity: "rare",
      points: 30,
      name: "Подмастерье",
      desc: "Изучить 25 талантов",
      target: 25,
      icon: "tal-25",
      value: s => s.talents
    },
    {
      id: "tal-40",
      category: "activities",
      series: "talents",
      tier: 3,
      rarity: "rare",
      points: 45,
      name: "Мастер ремесла",
      desc: "Изучить 40 талантов",
      target: 40,
      icon: "tal-2",
      value: s => s.talents
    },
    {
      id: "tal-70",
      category: "activities",
      series: "talents",
      tier: 4,
      rarity: "epic",
      points: 70,
      name: "Рука мастера",
      desc: "Изучить 70 талантов",
      target: 70,
      icon: "tal-70",
      value: s => s.talents
    },
    {
      id: "tal-100",
      category: "activities",
      series: "talents",
      tier: 5,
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
      id: "col-25",
      category: "activities",
      series: "collections",
      tier: 2,
      rarity: "rare",
      points: 30,
      name: "Охотник за редкостями",
      desc: "Собрать 25 коллекций",
      target: 25,
      icon: "col-25",
      value: s => s.collections
    },
    {
      id: "col-50",
      category: "activities",
      series: "collections",
      tier: 3,
      rarity: "rare",
      points: 50,
      name: "Антиквар",
      desc: "Собрать 50 коллекций",
      target: 50,
      icon: "col-2",
      value: s => s.collections
    },
    {
      id: "col-80",
      category: "activities",
      series: "collections",
      tier: 4,
      rarity: "epic",
      points: 75,
      name: "Хозяин витрины",
      desc: "Собрать 80 коллекций",
      target: 80,
      icon: "col-80",
      value: s => s.collections
    },
    {
      id: "col-120",
      category: "activities",
      series: "collections",
      tier: 5,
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
      id: "exp-50",
      category: "activities",
      series: "expeditions",
      tier: 2,
      rarity: "rare",
      points: 30,
      name: "Ходок по маршрутам",
      desc: "Совершить 50 вылазок",
      target: 50,
      icon: "exp-50",
      value: s => s.expeditions
    },
    {
      id: "exp-100",
      category: "activities",
      series: "expeditions",
      tier: 3,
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
      tier: 4,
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
      id: "def-50",
      category: "activities",
      series: "defense",
      tier: 2,
      rarity: "rare",
      points: 30,
      name: "Ночная вахта",
      desc: "Провести 50 защит лагеря",
      target: 50,
      icon: "def-50",
      value: s => s.defense
    },
    {
      id: "def-100",
      category: "activities",
      series: "defense",
      tier: 3,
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
      tier: 4,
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
      tier: 6,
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
      tier: 6,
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
      tier: 6,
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
      tier: 5,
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
      tier: 5,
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
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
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
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
    },
    {
      id: "trail-14",
      category: "rhythm",
      series: "trail",
      tier: 3,
      rarity: "rare",
      points: 40,
      name: "Две недели в деле",
      desc: "Увеличивать хотя бы один показатель 14 дней подряд",
      target: 14,
      unit: "дн.",
      icon: "trail-14",
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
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
      tier: 4,
      icon: "trail-21",
      unit: "дн.",
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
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
      id: "weekend-4",
      category: "rhythm",
      rarity: "rare",
      points: 45,
      name: "Выходные в Зоне",
      desc: "Расти в субботу и воскресенье 4 недели подряд",
      target: 4,
      unit: "нед.",
      icon: "weekend-4",
      value: s => s.hist.weekends
    },
    {
      id: "comeback-14",
      category: "rhythm",
      series: "comeback",
      tier: 1,
      rarity: "common",
      points: 20,
      name: "Из тумана",
      desc: "Вернуться в строй после 14 дней тишины",
      target: 14,
      unit: "дн.",
      icon: "comeback-14",
      value: s => s.hist.comeback
    },
    {
      id: "comeback-30",
      category: "rhythm",
      series: "comeback",
      tier: 2,
      rarity: "rare",
      points: 35,
      name: "Считали пропавшим",
      desc: "Вернуться в строй после 30 дней тишины",
      target: 30,
      unit: "дн.",
      icon: "comeback-30",
      value: s => s.hist.comeback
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
      tier: 5,
      icon: "trail-45",
      unit: "дн.",
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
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
      tier: 6,
      icon: "trail-60",
      unit: "дн.",
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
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
    /* Путь сталкера: будущие потолки уровней (до 100 ур.) и стажа */
    {
      id: "lvl-40",
      category: "path",
      series: "level",
      tier: 8,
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
      tier: 9,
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
      tier: 10,
      rarity: "legendary",
      points: 230,
      name: "Огненное сердце",
      desc: "Достичь 50 уровня",
      target: 50,
      icon: "lvl-9",
      value: s => s.level
    },
    {
      id: "lvl-60",
      category: "path",
      series: "level",
      tier: 11,
      rarity: "legendary",
      points: 260,
      name: "Хозяин Припяти",
      desc: "Достичь 60 уровня",
      target: 60,
      icon: "lvl-10",
      value: s => s.level
    },
    {
      id: "lvl-70",
      category: "path",
      series: "level",
      tier: 12,
      rarity: "legendary",
      points: 290,
      name: "Тень Саркофага",
      desc: "Достичь 70 уровня",
      target: 70,
      icon: "lvl-11",
      value: s => s.level
    },
    {
      id: "lvl-80",
      category: "path",
      series: "level",
      tier: 13,
      rarity: "legendary",
      points: 320,
      name: "Говорящий с Зоной",
      desc: "Достичь 80 уровня",
      target: 80,
      icon: "lvl-12",
      value: s => s.level
    },
    {
      id: "lvl-90",
      category: "path",
      series: "level",
      tier: 14,
      rarity: "legendary",
      points: 350,
      name: "Избранник Монолита",
      desc: "Достичь 90 уровня",
      target: 90,
      icon: "lvl-13",
      value: s => s.level
    },
    {
      id: "lvl-100",
      category: "path",
      series: "level",
      tier: 15,
      rarity: "legendary",
      points: 400,
      name: "Сердце Зоны",
      desc: "Достичь 100 уровня",
      target: 100,
      icon: "lvl-14",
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
      tier: 7,
      rarity: "legendary",
      points: 185,
      name: "Клятва на крови",
      desc: "Провести 365 дней без перерыва в одной группировке",
      target: 365,
      unit: "дн.",
      icon: "fac-365",
      value: s => s.factions.maxStayDays,
      streak: s => s.factions.stayDays
    },
    {
      id: "fac-top-3",
      category: "factions",
      series: "fac-top",
      tier: 1,
      rarity: "rare",
      points: 50,
      name: "Правая рука",
      desc: "Войти в тройку по репутации в группировке от 10 бойцов",
      kind: "boolean",
      target: 1,
      icon: "fac-top-3",
      value: s => (s.hist.facPlace && s.hist.facPlace <= 3 ? 1 : 0)
    },
    {
      id: "fac-top-1",
      category: "factions",
      series: "fac-top",
      tier: 2,
      rarity: "epic",
      points: 80,
      name: "Гордость отряда",
      desc: "Быть первым по репутации в группировке от 10 бойцов",
      kind: "boolean",
      target: 1,
      icon: "fac-top-1",
      value: s => (s.hist.facPlace === 1 ? 1 : 0)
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
      value: s => s.bosses.izlom
    },
    /* Табун: бой открывают три ключа с Излома, поэтому пороги ниже, чем у Излома */
    {
      id: "tabun-1",
      category: "bosses",
      series: "boss-tabun",
      tier: 1,
      rarity: "epic",
      points: 60,
      name: "Объездчик",
      desc: "Победить Табуна хотя бы 1 раз",
      target: 1,
      icon: "boss-tabun-1",
      value: s => s.bosses.tabun
    },
    {
      id: "tabun-5",
      category: "bosses",
      series: "boss-tabun",
      tier: 2,
      rarity: "legendary",
      points: 125,
      name: "Укротитель Табуна",
      desc: "Победить Табуна 5 раз",
      target: 5,
      icon: "boss-tabun-2",
      value: s => s.bosses.tabun
    },
    {
      id: "tabun-10",
      category: "bosses",
      series: "boss-tabun",
      tier: 3,
      rarity: "legendary",
      points: 155,
      name: "Стальная узда",
      desc: "Победить Табуна 10 раз",
      target: 10,
      icon: "boss-tabun-3",
      value: s => s.bosses.tabun
    },
    {
      id: "tabun-25",
      category: "bosses",
      series: "boss-tabun",
      tier: 4,
      rarity: "legendary",
      points: 205,
      name: "Бледный всадник",
      desc: "Победить Табуна 25 раз",
      target: 25,
      icon: "boss-tabun-4",
      value: s => s.bosses.tabun
    },
    {
      id: "boss-all-25",
      category: "bosses",
      series: "bestiary",
      tier: 4,
      rarity: "legendary",
      points: 170,
      name: "Мастер бестиария",
      desc: "Победить каждый из 7 видов боссов не меньше 25 раз",
      target: BESTIARY.length,
      bestiary: true,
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
      desc: "Победить каждый из 7 видов боссов не меньше 50 раз",
      target: BESTIARY.length,
      bestiary: true,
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
      tier: 7,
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
      tier: 8,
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
      tier: 7,
      rarity: "legendary",
      points: 170,
      name: "Предел мастерства",
      desc: "Изучить 135 талантов - всё древо целиком",
      target: 135,
      icon: "tal-5",
      value: s => s.talents
    },
    {
      id: "tal-150",
      category: "activities",
      series: "talents",
      tier: 8,
      rarity: "legendary",
      points: 200,
      name: "За гранью мастерства",
      desc: "Изучить 150 талантов",
      target: 150,
      icon: "tal-6",
      value: s => s.talents
    },
    {
      id: "tal-175",
      category: "activities",
      series: "talents",
      tier: 9,
      rarity: "legendary",
      points: 230,
      name: "Творец легенд",
      desc: "Изучить 175 талантов",
      target: 175,
      icon: "tal-7",
      value: s => s.talents
    },
    {
      id: "tal-200",
      category: "activities",
      series: "talents",
      tier: 10,
      rarity: "legendary",
      points: 260,
      name: "Разум Зоны",
      desc: "Изучить 200 талантов",
      target: 200,
      icon: "tal-8",
      value: s => s.talents
    },
    {
      id: "col-200",
      category: "activities",
      series: "collections",
      tier: 7,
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
      tier: 6,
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
      tier: 7,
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
      tier: 6,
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
      tier: 7,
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
      tier: 7,
      rarity: "legendary",
      points: 155,
      name: "Сезон без сна",
      desc: "90 дней подряд с ростом хотя бы одного показателя",
      target: 90,
      unit: "дн.",
      icon: "trail-90",
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
    },
    {
      id: "trail-180",
      category: "rhythm",
      series: "trail",
      tier: 8,
      rarity: "legendary",
      points: 195,
      name: "Полгода в ритме",
      desc: "180 дней подряд с ростом хотя бы одного показателя",
      target: 180,
      unit: "дн.",
      icon: "trail-180",
      value: s => s.rhythm.best,
      streak: s => s.rhythm.current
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
      id: "week-boss-100",
      category: "bursts",
      rarity: "epic",
      points: 65,
      name: "Неделя охоты",
      desc: "Победить 100 боссов за 7 дней",
      target: 100,
      icon: "week-boss-100",
      value: s => s.hist.weekBosses
    },
    {
      id: "week-rep-10k",
      category: "bursts",
      rarity: "epic",
      points: 70,
      name: "Неделя славы",
      desc: "Набрать 10 000 репутации за 7 дней",
      target: 10000,
      icon: "week-rep-10k",
      value: s => s.hist.weekRep
    },
    {
      id: "week-stash-250",
      category: "bursts",
      rarity: "epic",
      points: 60,
      name: "Неделя кладоискателя",
      desc: "Найти 250 тайников за 7 дней",
      target: 250,
      icon: "week-stash-250",
      value: s => s.hist.weekStashes
    },
    {
      id: "day-types-4",
      category: "bursts",
      series: "day-types",
      tier: 1,
      rarity: "rare",
      points: 40,
      name: "Большой обход",
      desc: "Победить боссов 4 разных видов за одни сутки",
      target: 4,
      icon: "day-types-4",
      value: s => s.hist.dayTypes
    },
    {
      id: "day-types-6",
      category: "bursts",
      series: "day-types",
      tier: 2,
      rarity: "epic",
      points: 85,
      name: "Полная обойма",
      desc: "Победить боссов всех 7 видов за одни сутки",
      target: BESTIARY.length,
      bestiary: true,
      icon: "day-types-6",
      value: s => s.hist.dayTypes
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
      id: "all-25",
      category: "special",
      rarity: "epic",
      points: 75,
      name: "Без слабых мест",
      desc: "Поднять каждый из 7 показателей хотя бы до 25",
      target: 7,
      icon: "all-25",
      value: s => s.metricsAtLeast25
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
    },
    {
      id: "date-ny",
      category: "special",
      rarity: "rare",
      points: 40,
      name: "Новогодний караул",
      desc: "Завершить вылазку или защиту лагеря 31 декабря или 1 января",
      kind: "boolean",
      target: 1,
      icon: "date-ny",
      value: s => s.hist.newYear
    },
    {
      id: "date-hw",
      category: "special",
      rarity: "rare",
      points: 40,
      name: "Ночь всех теней",
      desc: "Победить босса 31 октября",
      kind: "boolean",
      target: 1,
      icon: "date-hw",
      value: s => s.hist.halloween
    },
    {
      id: "date-f13",
      category: "special",
      rarity: "epic",
      points: 65,
      name: "Пятница, 13-е",
      desc: "Победить 13 боссов в пятницу 13-го",
      target: 13,
      icon: "date-f13",
      value: s => s.hist.friday13
    },
    {
      id: "meta-50",
      category: "special",
      series: "meta",
      tier: 1,
      rarity: "rare",
      points: 40,
      name: "Полсотни наград",
      desc: "Собрать 50 достижений",
      target: 50,
      icon: "meta-50",
      value: s => s.awardCount
    },
    {
      id: "meta-100",
      category: "special",
      series: "meta",
      tier: 2,
      rarity: "epic",
      points: 90,
      name: "Сотня наград",
      desc: "Собрать 100 достижений",
      target: 100,
      icon: "meta-100",
      value: s => s.awardCount
    },
    {
      id: "meta-150",
      category: "special",
      series: "meta",
      tier: 3,
      rarity: "legendary",
      points: 165,
      name: "Живой архив",
      desc: "Собрать 150 достижений",
      target: 150,
      icon: "meta-150",
      value: s => s.awardCount
    },
    {
      id: "meta-first",
      category: "special",
      rarity: "legendary",
      points: 150,
      name: "Первопроходец Зоны",
      desc: "Получить любое достижение раньше всех остальных игроков",
      kind: "boolean",
      target: 1,
      icon: "meta-first",
      value: s => (s.hist.firsts > 0 ? 1 : 0)
    }
  ];

  const TOTAL_POINTS = DEFINITIONS.reduce((sum, def) => sum + def.points, 0);

  /* С этого дня сайт хранит ежедневные снимки: даты более ранних наград неизвестны. */
  const HISTORY_START = "2026-10-05";

  /* Лестницы: ступени одной цели от простой к самой трудной. Награды, которых здесь нет, -
     отдельные испытания, их страница показывает списком. */
  const TRACKS = [
    {
      category: "path",
      name: "Уровень",
      ids: [
        "lvl-5",
        "lvl-10",
        "lvl-15",
        "lvl-20",
        "lvl-25",
        "lvl-30",
        "lvl-35",
        "lvl-40",
        "lvl-45",
        "lvl-50",
        "lvl-60",
        "lvl-70",
        "lvl-80",
        "lvl-90",
        "lvl-100"
      ]
    },
    {
      category: "path",
      name: "Дней в Зоне",
      ids: ["time-7", "time-30", "time-60", "time-90", "time-180", "time-210", "time-365", "time-540"]
    },
    {
      category: "reputation",
      name: "Репутация",
      ids: [
        "rep-1k",
        "rep-10k",
        "rep-50k",
        "rep-100k",
        "rep-150k",
        "rep-300k",
        "rep-350k",
        "rep-500k",
        "rep-750k",
        "rep-1m"
      ]
    },
    {
      category: "reputation",
      name: "Лучшее место",
      ids: ["rank-100", "rank-50", "rank-25", "rank-10", "rank-3", "rank-1"]
    },
    { category: "reputation", name: "Рейтингов в Топ-100", ids: ["multi-3", "multi-5", "multi-7"] },
    { category: "reputation", name: "Рейтингов в Топ-10", ids: ["elite-3", "elite-5", "elite-7"] },
    { category: "reputation", name: "30 дней на высоте", ids: ["hold-100", "hold-10", "hold-1"] },
    { category: "reputation", name: "Смена позывного", ids: ["nick-change", "nick-3", "nick-5"] },
    {
      category: "factions",
      name: "Верность отряду",
      ids: ["fac-stay-7", "fac-stay-14", "fac-stay-30", "fac-stay-60", "fac-stay-90", "fac-stay-180", "fac-stay-365"]
    },
    {
      category: "factions",
      name: "Смена отрядов",
      ids: ["fac-leave", "fac-nomad", "fac-frequent", "fac-veteran-5"]
    },
    { category: "factions", name: "Разные отряды", ids: ["fac-join", "fac-tri-flags", "fac-quad-flags"] },
    { category: "factions", name: "Одиночка: уровень", ids: ["fac-lone-15", "fac-lone-20", "fac-lone-30"] },
    { category: "factions", name: "Одиночка: репутация", ids: ["fac-lone-rep", "fac-lone-rep-100k"] },
    { category: "factions", name: "Командование", ids: ["fac-leader-ever", "fac-leader-now"] },
    { category: "factions", name: "Место в отряде", ids: ["fac-top-3", "fac-top-1"] },
    {
      category: "bosses",
      name: "Все боссы",
      ids: [
        "boss-first",
        "boss-10",
        "boss-100",
        "boss-500",
        "boss-1000",
        "boss-1500",
        "boss-2500",
        "boss-3000",
        "boss-5000",
        "boss-10000"
      ]
    },
    { category: "bosses", name: "Крыса", ids: ["rat-50", "rat-500", "rat-1000", "rat-2500"] },
    { category: "bosses", name: "Альфа-пёс", ids: ["alpha-25", "alpha-250", "alpha-750", "alpha-1500"] },
    { category: "bosses", name: "Боров", ids: ["boar-15", "boar-150", "boar-400", "boar-1000"] },
    { category: "bosses", name: "Болотная тварь", ids: ["swamp-10", "swamp-75", "swamp-150", "swamp-500"] },
    { category: "bosses", name: "Упырь", ids: ["ghoul-5", "ghoul-20", "ghoul-50", "ghoul-150"] },
    { category: "bosses", name: "Излом", ids: ["izlom-1", "izlom-10", "izlom-15", "izlom-50"] },
    { category: "bosses", name: "Табун", ids: ["tabun-1", "tabun-5", "tabun-10", "tabun-25"] },
    {
      category: "bosses",
      name: "Каждый из 7 боссов",
      ids: ["boss-all", "boss-all-5", "boss-all-10", "boss-all-25", "boss-all-50"]
    },
    {
      category: "activities",
      name: "Тайники",
      ids: [
        "stash-10",
        "stash-100",
        "stash-500",
        "stash-1000",
        "stash-2500",
        "stash-5000",
        "stash-10000",
        "stash-20000",
        "stash-50000"
      ]
    },
    {
      category: "activities",
      name: "Таланты",
      ids: [
        "tal-first",
        "tal-10",
        "tal-25",
        "tal-40",
        "tal-70",
        "tal-100",
        "tal-120",
        "tal-135",
        "tal-150",
        "tal-175",
        "tal-200"
      ]
    },
    {
      category: "activities",
      name: "Коллекции",
      ids: ["col-first", "col-10", "col-25", "col-50", "col-80", "col-120", "col-150", "col-200"]
    },
    {
      category: "activities",
      name: "Вылазки",
      ids: ["exp-first", "exp-25", "exp-50", "exp-100", "exp-200", "exp-300", "exp-500", "exp-1000"]
    },
    {
      category: "activities",
      name: "Защита лагеря",
      ids: ["def-first", "def-25", "def-50", "def-100", "def-200", "def-300", "def-500", "def-1000"]
    },
    { category: "activities", name: "Вылазки и защиты", ids: ["field-100", "field-500"] },
    {
      category: "rhythm",
      name: "Дней подряд с ростом",
      ids: ["trail-3", "trail-7", "trail-14", "trail-21", "trail-45", "trail-60", "trail-90", "trail-180"]
    },
    { category: "rhythm", name: "Дней с ростом всего", ids: ["active-30", "active-60", "active-120"] },
    { category: "rhythm", name: "Показателей выросло за день", ids: ["pulse-4", "pulse-7"] },
    { category: "rhythm", name: "Возвращение", ids: ["comeback-14", "comeback-30"] },
    { category: "bursts", name: "Репутация за сутки", ids: ["day-rep-2k", "day-rep-5k", "day-rep-10k"] },
    { category: "bursts", name: "Боссы за сутки", ids: ["day-boss-20", "day-boss-35", "day-boss-50"] },
    { category: "bursts", name: "Виды боссов за сутки", ids: ["day-types-4", "day-types-6"] },
    { category: "bursts", name: "Тайники за сутки", ids: ["day-stash-60", "day-stash-90"] },
    { category: "bursts", name: "Вылазки за сутки", ids: ["day-exp-3", "day-exp-4"] },
    { category: "bursts", name: "Защиты за сутки", ids: ["day-def-3", "day-def-4"] },
    { category: "special", name: "Собрано наград", ids: ["meta-50", "meta-100", "meta-150"] },
    { category: "special", name: "Короны рейтингов", ids: ["spec-seven-crowns", "spec-double-crown"] }
  ];
  const TRACK_OF = {};
  for (const t of TRACKS) for (const id of t.ids) TRACK_OF[id] = t;

  /* Журнал игрока: player.aw = { "": "lvl-5 rep-1k", "2026-12-21": "col-150" } -> { id: дата }.
     Пустая дата - награда получена до начала истории. */
  function awardDays(player) {
    const out = {};
    const log = player && player.aw;
    if (!log) return out;
    for (const day of Object.keys(log)) for (const id of String(log[day]).split(" ")) if (id) out[id] = day;
    return out;
  }

  /* Расчёт всех достижений игрока: статусы unlocked / in_progress / locked, очки, дата получения, сводка.
     Полученное не пропадает: запись в журнале держит награду, даже если условие больше не выполняется.
     Награды за каждого босса при новом боссе снимает сам журнал (build-awards-log.js).
     day: "2026-12-21", "" - раньше начала истории, null - журнала нет. */
  function evaluate(player, ctx) {
    const stats = extractStats(player || {}, ctx || {});
    const days = awardDays(player);

    const measure = def => {
      const current = Number(def.value(stats)) || 0;
      const met =
        def.kind === "rank" ? Boolean(def.rankCheck(stats)) : current >= (def.kind === "boolean" ? 1 : def.target);
      const unlocked = met || (days[def.id] !== undefined && !def.current);
      let pct = unlocked ? 100 : 0;
      if (!unlocked && def.kind !== "rank" && def.kind !== "boolean") {
        const base = def.streak ? def.streak(stats) : current;
        pct = Math.min(99, Math.floor((Math.max(0, base) / def.target) * 100));
      }
      return { def, current, unlocked, pct };
    };
    /* «Сотня наград» и другие награды за награды считаются по всем остальным */
    const raw = DEFINITIONS.map(def => (def.series === "meta" ? null : measure(def)));
    stats.awardCount = raw.filter(x => x && x.unlocked).length;
    DEFINITIONS.forEach((def, i) => {
      if (!raw[i]) raw[i] = measure(def);
    });

    /* активная следующая ступень в каждой цепочке (series): «в процессе» только ближайшая цель */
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

    const items = raw.map(item => {
      const { def, current, unlocked, pct } = item;
      const isNext = !def.series || nextInSeries[def.series] === def.tier;
      let status = "locked";

      if (unlocked) {
        status = "unlocked";
        earnedPoints += def.points;
        unlockedCount++;
      } else if (
        isNext &&
        /* рейтинги: если игрок уже в топ-100, следующий шаг (топ-10) в процессе; если в топ-10 - шаг #1 */
        (def.kind === "rank"
          ? stats.bestRank !== null && stats.bestRank <= def.target * 10
          : def.kind !== "boolean" && current > 0)
      ) {
        status = "in_progress";
        inProgressCount++;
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
        points: def.points,
        name: def.name,
        desc: def.desc,
        kind: def.kind || "numeric",
        target: def.target,
        unit: def.unit || "",
        current,
        streak: def.streak ? def.streak(stats) : null,
        bestRank: def.kind === "rank" ? stats.bestRank : null,
        pct,
        status,
        day: unlocked ? (days[def.id] ?? null) : null,
        icon: def.icon,
        img: BADGE_IMAGES[def.id]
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
        locked: items.length - unlockedCount - inProgressCount
      }
    };
  }

  /* Полученные по порядку: свежие сверху, без даты - в конце. В пределах одного дня сначала самые редкие,
     без статистики - самые дорогие. */
  function byDate(items, stats) {
    const own = it => (stats ? Number(stats[it.id]) || 0 : 0);
    return items
      .filter(it => it.status === "unlocked")
      .sort((a, b) => {
        const x = a.day || "",
          y = b.day || "";
        if (x !== y) return x < y ? 1 : -1;
        return own(a) - own(b) || b.points - a.points || a.name.localeCompare(b.name, "ru");
      });
  }

  /* Награды по уровням редкости; внутри уровня сначала те, что есть у меньшего числа игроков, затем самые дорогие.
     commonFirst переворачивает весь порядок. Пустых уровней в ответе нет. */
  function byRarity(items, stats, commonFirst) {
    const own = it => (stats ? Number(stats[it.id]) || 0 : 0);
    const groups = Object.values(RARITIES)
      .sort((a, b) => b.order - a.order)
      .map(r => ({
        key: r.key,
        title: r.many,
        color: r.color,
        items: items
          .filter(it => it.rarity === r.key)
          .sort((a, b) => own(a) - own(b) || b.points - a.points || a.name.localeCompare(b.name, "ru"))
      }))
      .filter(g => g.items.length);
    if (commonFirst) for (const g of groups.reverse()) g.items.reverse();
    return groups;
  }

  /* Не советуем как «ближайшую цель»: здесь решает не усердие, а выбор, удача или прошлое. */
  const NOT_A_GOAL = /^(?:fac-(?:lone|nomad|frequent|veteran|tri|quad)|path-iron|spec-|comeback|nick|climb|date-)/;
  /* До чего игроку ближе всего: по одной ступени с каждой лестницы. */
  function nearestGoals(items, limit) {
    const byId = Object.fromEntries(items.map(it => [it.id, it]));
    const seen = new Set();
    return items
      .filter(it => it.status !== "unlocked" && it.kind === "numeric" && it.pct > 0 && !NOT_A_GOAL.test(it.id))
      .filter(it => {
        const t = TRACK_OF[it.id];
        return !t || t.ids.find(id => byId[id].status !== "unlocked" && byId[id].kind === "numeric") === it.id;
      })
      .sort((a, b) => b.pct - a.pct || a.points - b.points)
      .filter(it => {
        const t = TRACK_OF[it.id] || it.id;
        return !seen.has(t) && seen.add(t);
      })
      .slice(0, limit);
  }

  const BADGE_IMAGES = {
    "lvl-5": "/assets/achievements/lvl-5.webp",
    "lvl-10": "/assets/achievements/lvl-10.webp",
    "lvl-15": "/assets/achievements/lvl-15.webp",
    "lvl-20": "/assets/achievements/lvl-20.webp",
    "lvl-25": "/assets/achievements/lvl-25.webp",
    "lvl-30": "/assets/achievements/lvl-30.webp",
    "lvl-35": "/assets/achievements/lvl-35.webp",
    "path-first-blood": "/assets/achievements/path-first-blood.webp",
    "fast-10": "/assets/achievements/fast-10.webp",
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
    "rep-100k": "/assets/achievements/rep-100k.webp",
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
    "hold-100": "/assets/achievements/hold-100.webp",
    "hold-10": "/assets/achievements/hold-10.webp",
    "hold-1": "/assets/achievements/hold-1.webp",
    "climb-100": "/assets/achievements/climb-100.webp",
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
    "fac-stay-60": "/assets/achievements/fac-stay-60.webp",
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
    "boss-1000": "/assets/achievements/boss-1000.webp",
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
    "stash-500": "/assets/achievements/stash-500.webp",
    "stash-1000": "/assets/achievements/stash-1000.webp",
    "stash-2500": "/assets/achievements/stash-2500.webp",
    "stash-5000": "/assets/achievements/stash-5000.webp",
    "tal-10": "/assets/achievements/tal-10.webp",
    "tal-25": "/assets/achievements/tal-25.webp",
    "tal-40": "/assets/achievements/tal-40.webp",
    "tal-70": "/assets/achievements/tal-70.webp",
    "tal-100": "/assets/achievements/tal-100.webp",
    "col-10": "/assets/achievements/col-10.webp",
    "col-25": "/assets/achievements/col-25.webp",
    "col-50": "/assets/achievements/col-50.webp",
    "col-80": "/assets/achievements/col-80.webp",
    "col-120": "/assets/achievements/col-120.webp",
    "exp-25": "/assets/achievements/exp-25.webp",
    "exp-50": "/assets/achievements/exp-50.webp",
    "exp-100": "/assets/achievements/exp-100.webp",
    "exp-200": "/assets/achievements/exp-200.webp",
    "def-25": "/assets/achievements/def-25.webp",
    "def-50": "/assets/achievements/def-50.webp",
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
    "trail-14": "/assets/achievements/trail-14.webp",
    "trail-21": "/assets/achievements/trail-21.webp",
    "pulse-4": "/assets/achievements/pulse-4.webp",
    "pulse-7": "/assets/achievements/pulse-7.webp",
    "weekend-4": "/assets/achievements/weekend-4.webp",
    "comeback-14": "/assets/achievements/comeback-14.webp",
    "comeback-30": "/assets/achievements/comeback-30.webp",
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
    "lvl-60": "/assets/achievements/lvl-60.webp",
    "lvl-70": "/assets/achievements/lvl-70.webp",
    "lvl-80": "/assets/achievements/lvl-80.webp",
    "lvl-90": "/assets/achievements/lvl-90.webp",
    "lvl-100": "/assets/achievements/lvl-100.webp",
    "time-540": "/assets/achievements/time-540.webp",
    "rep-500k": "/assets/achievements/rep-500k.webp",
    "rep-750k": "/assets/achievements/rep-750k.webp",
    "rep-1m": "/assets/achievements/rep-1m.webp",
    "elite-7": "/assets/achievements/elite-7.webp",
    "fac-stay-365": "/assets/achievements/fac-stay-365.webp",
    "fac-top-3": "/assets/achievements/fac-top-3.webp",
    "fac-top-1": "/assets/achievements/fac-top-1.webp",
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
    "tabun-1": "/assets/achievements/tabun-1.webp",
    "tabun-5": "/assets/achievements/tabun-5.webp",
    "tabun-10": "/assets/achievements/tabun-10.webp",
    "tabun-25": "/assets/achievements/tabun-25.webp",
    "boss-all-25": "/assets/achievements/boss-all-25.webp",
    "boss-all-50": "/assets/achievements/boss-all-50.webp",
    "tal-first": "/assets/achievements/tal-first.webp",
    "col-first": "/assets/achievements/col-first.webp",
    "exp-first": "/assets/achievements/exp-first.webp",
    "def-first": "/assets/achievements/def-first.webp",
    "stash-20000": "/assets/achievements/stash-20000.webp",
    "stash-50000": "/assets/achievements/stash-50000.webp",
    "tal-135": "/assets/achievements/tal-135.webp",
    "tal-150": "/assets/achievements/tal-150.webp",
    "tal-175": "/assets/achievements/tal-175.webp",
    "tal-200": "/assets/achievements/tal-200.webp",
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
    "week-boss-100": "/assets/achievements/week-boss-100.webp",
    "week-rep-10k": "/assets/achievements/week-rep-10k.webp",
    "week-stash-250": "/assets/achievements/week-stash-250.webp",
    "day-types-4": "/assets/achievements/day-types-4.webp",
    "day-types-6": "/assets/achievements/day-types-6.webp",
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
    "all-25": "/assets/achievements/all-25.webp",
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
    "spec-zone-myth": "/assets/achievements/spec-zone-myth.webp",
    "date-ny": "/assets/achievements/date-ny.webp",
    "date-hw": "/assets/achievements/date-hw.webp",
    "date-f13": "/assets/achievements/date-f13.webp",
    "meta-50": "/assets/achievements/meta-50.webp",
    "meta-100": "/assets/achievements/meta-100.webp",
    "meta-150": "/assets/achievements/meta-150.webp",
    "meta-first": "/assets/achievements/meta-first.webp"
  };

  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const escHtml = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC_MAP[c]);
  const fmtInt = v => String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  const plural = (n, one, few, many) => {
    const x = n % 10,
      y = n % 100;
    return x === 1 && y !== 11 ? one : x >= 2 && x <= 4 && (y < 12 || y > 14) ? few : many;
  };
  const awardWord = n => plural(n, "награда", "награды", "наград");
  const UNIT_FORMS = {
    босса: ["босс", "босса", "боссов"],
    боссов: ["босс", "босса", "боссов"],
    видов: ["вид", "вида", "видов"],
    "усл.": ["условие", "условия", "условий"],
    раз: ["раз", "раза", "раз"],
    "напр.": ["показатель", "показателя", "показателей"],
    "показ.": ["показатель", "показателя", "показателей"],
    "рейт.": ["рейтинг", "рейтинга", "рейтингов"],
    "отр.": ["отряд", "отряда", "отрядов"],
    "ур.": ["уровень", "уровня", "уровней"],
    "дн.": ["день", "дня", "дней"],
    "нед.": ["неделя", "недели", "недель"],
    тайник: ["тайник", "тайника", "тайников"],
    талант: ["талант", "таланта", "талантов"],
    коллекция: ["коллекция", "коллекции", "коллекций"],
    вылазка: ["вылазка", "вылазки", "вылазок"],
    защита: ["защита", "защиты", "защит"],
    награда: ["награда", "награды", "наград"]
  };
  const unitOf = (unit, n) => (!unit ? "" : " " + (UNIT_FORMS[unit] ? plural(n, ...UNIT_FORMS[unit]) : unit));

  /* В каталоге у части наград единица пустая: берём её из начала id */
  const UNIT_BY_ID = [
    [/^(?:lvl-|fac-lone-30$)/, "ур."],
    [/^(?:rep-|fac-lone-rep)/, "репутации"],
    [/^(?:boss-(?:first|\d)|rat-|alpha-|boar-|swamp-|ghoul-|izlom-|tabun-)/, "босса"],
    [/^stash-/, "тайник"],
    [/^tal-/, "талант"],
    [/^col-/, "коллекция"],
    [/^exp-/, "вылазка"],
    [/^def-/, "защита"],
    [/^meta-/, "награда"]
  ];
  const unitFor = it => it.unit || (UNIT_BY_ID.find(([re]) => re.test(it.id)) || [])[1] || "";

  /* Сколько осталось до награды. Для рекордов «ещё 7» неверно: нужен новый рывок целиком. */
  const RECORDS = /^(?:week-|day-|pulse-|fac-frequent|climb-|comeback-|weekend-)/;
  function leftText(it) {
    if (it.status === "unlocked" || it.kind === "boolean") return "";
    if (it.kind === "rank") return it.bestRank ? "сейчас " + fmtInt(it.bestRank) + "-е место" : "вне рейтинга";
    if (RECORDS.test(it.id)) return "рекорд " + fmtInt(it.current) + " из " + fmtInt(it.target);
    const rest = Math.max(1, Math.ceil(it.target - (it.streak ?? it.current)));
    return "ещё " + fmtInt(rest) + unitOf(unitFor(it), rest) + (it.series === "trail" ? " подряд" : "");
  }

  /* Подпись под ступенью лестницы: число, к которому идём */
  const STEP_LABELS = {
    "boss-all": "по 1",
    "day-stash-90": "60 + 25 боссов",
    "day-exp-4": "3 + 3 защиты",
    "fac-frequent": "3 за 30 дн.",
    "fac-leader-ever": "был",
    "fac-leader-now": "сейчас",
    "fac-top-1": "1-й",
    "fac-top-3": "тройка",
    "spec-seven-crowns": "7 в Топ-25",
    "spec-double-crown": "два 1-х"
  };
  function stepLabel(def) {
    if (def.target >= 1e6) return fmtInt(def.target / 1e6) + " млн";
    if (STEP_LABELS[def.id]) return STEP_LABELS[def.id];
    if (def.id.startsWith("hold-")) return "Топ-" + def.id.slice(5);
    if (def.id.startsWith("boss-all-")) return "по " + def.id.slice(9);
    if (def.kind === "rank") return "Топ-" + def.target;
    return def.target >= 1e4 ? fmtInt(def.target / 1e3) + " тыс." : fmtInt(def.target);
  }

  const MONTHS_OF = [
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря"
  ];
  /* «21 декабря 2026»; без даты - награда старше истории сайта */
  function dayText(day) {
    const [y, m, d] = (day || HISTORY_START).split("-").map(Number);
    return (day ? "" : "до ") + d + " " + MONTHS_OF[m - 1] + " " + y;
  }
  /* «21 дек», за прошлые годы «21.12.2026» */
  function dayShort(day, year) {
    const [y, m, d] = (day || HISTORY_START).split("-");
    const s = y === String(year) ? Number(d) + " " + MONTHS_OF[m - 1].slice(0, 3) : d + "." + m + "." + y;
    return (day ? "" : "до ") + s;
  }

  /* Значок. В списках хватает копии 160 px (assets/achievements/s), полный размер - в окне награды. */
  const smallImg = src => src.replace("/achievements/", "/achievements/s/");
  function badgeHtml(item, size, off) {
    return (
      '<img class="ach-img' +
      (off ? " is-off" : "") +
      '" src="' +
      escHtml(smallImg(BADGE_IMAGES[item.id])) +
      '" alt="" width="' +
      size +
      '" height="' +
      size +
      '" loading="lazy" decoding="async">'
    );
  }

  const icon = body =>
    '<svg class="ach-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    body +
    "</svg>";
  const CATEGORY_ICONS = {
    path: icon('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.3 4.7-4.7 2.3 2.3-4.7Z"/>'),
    reputation: icon('<path d="m12 3 2.6 5.4 6 .9-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.3-4.2 6-.9Z"/>'),
    factions: icon('<path d="M5 3.5h14v7.6c0 4.6-3.1 7.7-7 9.4-3.9-1.7-7-4.8-7-9.4Z"/><path d="M5 7.5h14"/>'),
    bosses: icon('<circle cx="12" cy="11" r="7"/><path d="M9 17v3h6v-3M9.5 11h.01M14.5 11h.01"/>'),
    activities: icon('<path d="M4 10h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9Z"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
    rhythm: icon('<path d="M3 12h4l3-7 4 14 3-7h4"/>'),
    bursts: icon('<path d="M13 2 4 14h7l-1 8 10-12h-7Z"/>'),
    special: icon(
      '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8Z"/><path d="m12 8 1.4 2.8 3.1.5-2.2 2.2.5 3.1L12 15l-2.8 1.6.5-3.1-2.2-2.2 3.1-.5Z"/>'
    )
  };

  /* ── Окно награды: крупный значок, дата, ступени лестницы, у кого есть ── */
  let modalEl = null;
  let modalState = null;

  function ensureModal() {
    if (typeof document === "undefined" || !document.body) return null;
    if (modalEl && document.body.contains(modalEl)) return modalEl;
    const el = document.createElement("div");
    el.id = "achModal";
    el.className = "achm";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "achmTitle");
    el.innerHTML =
      '<div class="achm-box"><button type="button" class="achm-close" data-achm-close aria-label="Закрыть">×</button>' +
      '<div class="achm-grid"><div class="achm-view"><div class="achm-stage" id="achmStage" role="group" tabindex="0">' +
      '<p class="achm-hint" id="achmHint" aria-hidden="true"></p><p class="achm-cap" id="achmCap" aria-hidden="true"></p>' +
      '<div class="achm-tools"><button type="button" data-achm-flip aria-label="Другая сторона" title="Другая сторона">' +
      icon(
        '<path d="M4 11a8 8 0 0 1 14-4.5L20 9"/><path d="M20 4v5h-5M20 13a8 8 0 0 1-14 4.5L4 15"/><path d="M4 20v-5h5"/>'
      ) +
      '</button><button type="button" data-achm-big>' +
      icon('<path class="achm-ico-in" d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>') +
      icon('<path class="achm-ico-out" d="M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7"/>') +
      "</button></div></div></div>" +
      '<div id="achmBody"></div></div>' +
      '<div class="achm-nav" id="achmNav"><button type="button" data-achm-dir="-1" aria-label="Предыдущая награда">‹</button>' +
      '<span id="achmPos"></span><button type="button" data-achm-dir="1" aria-label="Следующая награда">›</button></div></div>';

    el.addEventListener("click", e => {
      if (e.target.closest("[data-achm-close]")) return isBig() ? setBig(false) : closeBadgeModal();
      if (e.target === el) return closeBadgeModal();
      if (e.target.closest("[data-achm-flip]")) return viewer?.flip();
      if (e.target.closest("[data-achm-big]")) return setBig(!isBig());
      /* без 3D (нет сети или WebGL) нажатие на значок просто увеличивает его */
      if (!viewer && e.target.closest(".achm-stage")) return setBig(!isBig());
      /* владелец из списка: окно закрываем, досье откроет player-card.js */
      if (e.target.closest("[data-pc-open]")) return closeBadgeModal();
      const dir = e.target.closest("[data-achm-dir]");
      if (dir) return moveModal(Number(dir.dataset.achmDir));
      const step = e.target.closest("[data-achm-go]");
      if (!step) return undefined;
      const id = step.dataset.achmGo;
      if (!modalState.list.includes(id)) modalState.list = TRACK_OF[id].ids;
      modalState.id = id;
      renderModal();
      return el.querySelector('[data-achm-go="' + id + '"]')?.focus();
    });
    document.addEventListener(
      "keydown",
      e => {
        if (!modalEl || modalEl.hidden) return;
        const stage = modalEl.querySelector("#achmStage");
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (isBig()) setBig(false);
          else closeBadgeModal();
        } else if ((isBig() || document.activeElement === stage) && viewer?.key(e)) {
          e.preventDefault(); // стрелки, +, - и 0 вертят и приближают значок
        } else if (document.activeElement === stage && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          setBig(!isBig());
        } else if (isBig() && e.key.startsWith("Arrow")) {
          e.preventDefault();
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          moveModal(e.key === "ArrowRight" ? 1 : -1);
        } else if (e.key === "Tab" && window.__trapTab) {
          /* под окном награды может быть открыто досье со своей ловушкой фокуса */
          e.stopImmediatePropagation();
          window.__trapTab(modalEl, e);
        }
      },
      true
    );
    document.body.appendChild(el);
    modalEl = el;
    return el;
  }

  /* Значок в объёме - src/badge-3d.js. Версию файла подставляет build.js; не загрузился - остаётся картинка. */
  let viewer = null;
  let viewerLoad = null;
  function loadViewer() {
    viewerLoad =
      viewerLoad ||
      import("/badge-3d.js?v=__B3D_V__").then(
        m => (viewer = m.mountBadge(modalEl.querySelector("#achmStage"), { onTap: () => setBig(true) })),
        () => (viewerLoad = null)
      );
    return viewerLoad;
  }

  let slowTimer = 0;
  function showBadge(def, rar, got, muted) {
    const stage = modalEl.querySelector("#achmStage");
    const { name, items } = modalState;
    const img = new Image(512, 512);
    img.className = "achm-img" + (muted ? " is-off" : "");
    img.alt = "";
    img.draggable = false;
    img.src = BADGE_IMAGES[def.id];
    const old = stage.querySelector(".achm-img");
    if (old) old.replaceWith(img);
    else stage.prepend(img);
    stage.style.setProperty("--rar", rar.color);
    stage.setAttribute(
      "aria-label",
      "Значок «" + def.name + "» в объёме. Стрелки поворачивают, плюс и минус меняют размер, Enter открывает крупно"
    );
    modalEl.querySelector("#achmCap").innerHTML =
      "<b>" + escHtml(def.name) + "</b><span>" + escHtml(def.desc) + "</span>";
    /* прежнюю медаль держим, пока готовится новая, но не дольше четверти секунды */
    clearTimeout(slowTimer);
    slowTimer = setTimeout(() => stage.classList.remove("is-live"), 250);
    const lines = [rar.label + ", +" + fmtInt(def.points) + " очк."];
    if (got) lines.push(...(name ? [name] : []), dayText(items[def.id].day || ""));
    else lines.push("Сердце Зоны");
    if (got && items[def.id].day === null) lines.pop();
    Promise.resolve(loadViewer())
      .then(v => v && v.show({ img, name: def.name, lines, mute: muted }))
      .catch(() => {}) // картинка не загрузилась: остаётся текст окна
      .finally(() => img.isConnected && clearTimeout(slowTimer));
  }

  /* крупный вид: значок на весь экран */
  const isBig = () => Boolean(modalEl) && modalEl.classList.contains("is-big");
  function setBig(on) {
    const stage = modalEl.querySelector("#achmStage");
    if (on === isBig()) return;
    const from = stage.getBoundingClientRect();
    modalEl.classList.toggle("is-big", on);
    stage.classList.toggle("is-big", on);
    stage.classList.remove("is-touched");
    for (const x of modalEl.querySelectorAll("#achmBody, #achmNav")) x.inert = on;
    stageTexts();
    viewer?.resize(from);
    stage.focus({ preventScroll: true });
  }
  function stageTexts() {
    const big = isBig(),
      touch = window.matchMedia("(pointer: coarse)").matches;
    const label = big ? "Уменьшить" : "Увеличить";
    const btn = modalEl.querySelector("[data-achm-big]");
    btn.setAttribute("aria-label", label);
    btn.title = label;
    modalEl.querySelector("#achmHint").textContent = !big
      ? "Потяните, чтобы повернуть"
      : touch
        ? "Вертите пальцем, приближайте двумя"
        : "Вертите мышью, приближайте колесом";
  }

  function moveModal(dir) {
    const { list, id } = modalState;
    if (list.length < 2) return;
    modalState.id = list[(list.indexOf(id) + dir + list.length) % list.length];
    renderModal();
  }

  function renderModal() {
    const { id, list, items, board, name } = modalState;
    const def = DEFINITIONS.find(d => d.id === id);
    const mine = items && items[id];
    const got = mine && mine.status === "unlocked";
    const rar = RARITIES[def.rarity];
    const track = TRACK_OF[id];
    let html =
      '<div class="achm-top"><h2 id="achmTitle">' +
      escHtml(def.name) +
      "</h2><p>" +
      escHtml(def.desc) +
      '</p><p class="achm-rar" style="color:' +
      rar.color +
      '">' +
      rar.label +
      ", +" +
      fmtInt(def.points) +
      " очк.</p></div>";

    if (mine) {
      const state = got
        ? mine.day === null
          ? "Получено"
          : "Получено " + dayText(mine.day)
        : leftText(mine)
          ? leftText(mine)[0].toUpperCase() + leftText(mine).slice(1)
          : "Ещё не получено";
      html +=
        '<p class="achm-state' +
        (got ? " is-got" : "") +
        '"><span>' +
        escHtml(name || "") +
        "</span><b>" +
        escHtml(state) +
        "</b></p>";
      if (!got && mine.kind === "numeric") html += '<i class="ach-bar"><i style="width:' + mine.pct + '%"></i></i>';
    }
    if (track)
      html +=
        '<div class="achm-steps" role="group" aria-label="' +
        escHtml(track.name) +
        '">' +
        track.ids
          .map(x => {
            const step = DEFINITIONS.find(d => d.id === x);
            return (
              '<button type="button" data-achm-go="' +
              x +
              '"' +
              (x === id ? ' aria-current="true"' : "") +
              ' aria-label="' +
              escHtml(step.name) +
              '" title="' +
              escHtml(step.name) +
              '">' +
              badgeHtml(step, 46, items && items[x].status !== "unlocked") +
              "</button>"
            );
          })
          .join("") +
        "</div>";

    if (board && board.stats && board.totalPlayers) {
      const own = formatOwnership(board.stats[id], board.totalPlayers);
      const first = board.firsts && board.firsts[id];
      html +=
        '<dl class="achm-facts"><div><dt>Есть у игроков</dt><dd>' +
        (own.count ? fmtInt(own.count) + " из " + fmtInt(own.total) + " (" + own.pctText + ")" : "Пока ни у кого") +
        "</dd></div>" +
        (first
          ? "<div><dt>" +
            (first.n > 1 ? "Первыми получили" : "Первым получил") +
            "</dt><dd>" +
            escHtml(first.name) +
            (first.n > 1 ? " и ещё " + (first.n - 1) : "") +
            ", " +
            dayText(first.day) +
            "</dd></div>"
          : "") +
        "</dl>";
      const owners = (board.owners && board.owners[id]) || [];
      if (owners.length)
        html +=
          '<div class="achm-own"><span>' +
          (own.count > owners.length ? "Лучшие по очкам из них" : "У кого есть") +
          "</span>" +
          owners
            .map(
              pid =>
                '<button type="button" data-pc-open="' +
                escHtml(pid) +
                '" data-pc-open-tab="achievements" data-pc-award="' +
                id +
                '">' +
                escHtml(board.ownerNames[pid] || "Сталкер") +
                "</button>"
            )
            .join("") +
          "</div>";
    }
    modalEl.querySelector("#achmBody").innerHTML = html;
    const steps = modalEl.querySelector(".achm-steps"),
      on = steps && steps.querySelector("[aria-current]");
    if (on) steps.scrollLeft = on.offsetLeft - (steps.clientWidth - on.offsetWidth) / 2;
    modalEl.querySelector("#achmNav").hidden = list.length < 2;
    modalEl.querySelector("#achmPos").textContent = list.indexOf(id) + 1 + " из " + list.length;
    if (modalState.drawn !== id) showBadge(def, rar, got, Boolean(mine && !got));
    modalState.drawn = id;
  }

  /* opts: list - id наград для листания, items - {id: награда игрока}, name - чьи награды, board, trigger */
  function openBadgeModal(id, opts) {
    const o = opts || {};
    if (!DEFINITIONS.some(d => d.id === id)) return;
    const el = ensureModal();
    if (!el) return;
    modalState = { ...o, id, list: o.list && o.list.includes(id) ? o.list : [id] };
    el.hidden = false; // раньше отрисовки: значку нужен размер коробки
    stageTexts();
    renderModal();
    el.querySelector("[data-achm-close]").focus({ preventScroll: true });
  }

  function closeBadgeModal() {
    if (!modalEl || modalEl.hidden) return;
    setBig(false);
    clearTimeout(slowTimer);
    viewer?.stop();
    modalEl.hidden = true;
    const tr = modalState && modalState.trigger;
    modalState = null;
    if (tr && document.contains(tr)) tr.focus({ preventScroll: true });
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
    HISTORY_START,
    CATEGORIES,
    RARITIES,
    BESTIARY,
    DEFINITIONS,
    TRACKS,
    TOTAL_POINTS,
    BADGE_IMAGES,
    CATEGORY_ICONS,
    openBadgeModal,
    closeBadgeModal,
    parseZoneDays,
    analyzeFactions,
    extractStats,
    evaluate,
    awardDays,
    byDate,
    byRarity,
    nearestGoals,
    leftText,
    stepLabel,
    dayText,
    dayShort,
    awardWord,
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
