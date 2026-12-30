/* Тур по сайту для новичков. */
(function () {
  "use strict";
  if (typeof location === "undefined" || typeof window === "undefined")
    return; /* пререндер в build.js - тур там не нужен */
  var d = document,
    SEEN = "zoneTourSeen",
    STEP = "zoneTourStep";
  var G = {
    home: { name: "Знакомство", color: "#e0b83a" },
    calc: { name: "Калькулятор урона", color: "#54bfff" },
    top: { name: "Топ-100", color: "#9fdc9f" },
    fx: { name: "Группировки", color: "#e0574f" },
    info: { name: "Информация", color: "#ffb74d" },
    guides: { name: "Гайды", color: "#c9a6ff" },
    end: { name: "Напоследок", color: "#e0b83a" }
  };
  var STEPS = [
    {
      g: "home",
      page: "/",
      title: "Добро пожаловать в Зону",
      text: "Пройдёмся по разделам сайта.",
      list: ["Регистрация не нужна - всё работает сразу", "Данные игроков регулярно обновляются"]
    },
    {
      g: "home",
      page: "/",
      sel: ".home-grid",
      title: "Разделы сайта",
      text: "Справочник, Топ-100, калькулятор урона, гайды и группировки - в этих карточках и в меню сайта. На карточке сразу видно главное: когда обновился рейтинг, сколько гайдов и у кого открыт набор."
    },
    {
      g: "home",
      page: "/",
      sel: "#homeMe",
      title: "Моё место",
      text: "Отметьте себя в Топ-100 - и здесь появятся ваши места во всех семи рейтингах: на сколько вы поднялись или опустились с прошлого обновления и сколько набрали. Нажмите на плитку - откроется ваша строка в рейтинге."
    },
    {
      g: "end",
      page: "/",
      sel: "#themeToggle .tags-b-swing",
      title: "Ваша группировка",
      text: "Перекрасьте сайт в цвета своей группировки. Интерфейс визуально подстроится под выбранную тему, а выбор запомнится на этом устройстве."
    },
    {
      g: "end",
      page: "/",
      title: "Сайт на телефоне и без сети",
      text: "Сайт можно установить как приложение: в меню браузера выберите «Установить приложение» или «На экран „Домой“». После первого захода калькулятор, Топ-100, справочник и гайды открываются и без интернета.",
      list: ["Свежий рейтинг подтянется, как только появится сеть"]
    },
    {
      g: "end",
      page: "/",
      sel: ".home-feeds",
      title: "Новости",
      text: "События игры - в «Новостях Зоны», обновления сайта - в «Новостях сайта». Это конец короткого тура: значок «?» в шапке каждой страницы открывает подробный тур по ней и её окнам."
    },

    {
      g: "info",
      page: "/info",
      prep: infoView("levels"),
      sel: "#infoSections",
      title: "Справочник сталкера",
      text: "Здесь четыре раздела: «Прогресс по уровням» - улучшение талантов, опыт ПДА и персонажа, мастерство в картах «21» (переключатель «График / Таблицы» возвращает полные таблицы), «Задания» - награды за локации и калькулятор энергии, «Боссы» и «Карта Зоны». Начнём с первого."
    },
    {
      g: "info",
      page: "/info",
      prep: infoView("levels", "talents"),
      sel: '[data-info-group="talents"]',
      title: "Улучшение талантов",
      text: "График показывает, сколько урона нужно всего с начала: наведите или двигайте ползунок, чтобы увидеть любой уровень. Очки из калькулятора отмечены. Ниже - расчёт: укажите свой уровень и нужный, и увидите, сколько урона нужно нанести. Графики опыта ПДА, персонажа и мастерства «21» устроены так же - они на соседних вкладках."
    },
    {
      g: "info",
      page: "/info",
      prep: infoView("tasks"),
      sel: "#tasksRoot .tq-photos",
      title: "Локации",
      text: "Нажмите на фотографию локации - под ней появится распоряжение, как в игре: семь заданий по порядку, сколько раз выполнить каждое и сколько энергии оно стоит. Нажмите на задание - увидите награду за него, а внизу листа - бонус и итог за всю локацию."
    },
    {
      g: "info",
      page: "/info",
      prep: infoView("tasks"),
      sel: "#tasksRoot .tq-side",
      title: "На что хватит энергии",
      text: "Впишите, сколько у вас энергии: на листе зачеркнутся задания, которые вы успеете закрыть, а рядом появится, сколько опыта, пуль, репутации и жетонов вы получите, сколько энергетиков на это купить и сколько они стоят."
    },
    {
      g: "info",
      page: "/info",
      prep: infoView("bosses"),
      sel: "#bossesRoot .boss-event",
      title: "Боссы",
      text: "Внизу - карточка новогоднего босса «Клешня под шубой»: здоровье, награды и комплект «Минус тридцать» за шкалу побед. Под ней свёрнут завершённый хэллоуинский босс «Эксперимент №31». Выше - обычные боссы по цепочке: здоровье, ключи, награда за победу и возможный комплект."
    },
    {
      g: "info",
      page: "/info",
      prep: infoView("map"),
      sel: "#mapRoot .zm-shell",
      title: "Карта Зоны",
      text: "Координаты гексов, время перехода с учётом рельефа (10 минут за 1 гекс) и фильтр активностей. Точки активностей могут меняться, у игроков видны 3 случайных тайника, а на карте одновременно не более двух боссов."
    },

    {
      g: "top",
      page: "/top100",
      sel: "#top100Tabs",
      title: "Семь рейтингов",
      text: "Лучшие сталкеры по репутации, боссам, тайникам, талантам, коллекциям, вылазкам и защите лагеря. Переключите вкладку - таблица и сводка перестроятся."
    },
    {
      g: "top",
      page: "/top100",
      sel: "#top100Stats",
      title: "Сводка",
      text: "Главное по выбранному рейтингу: лидер, лучший рост за период, порог входа - сколько нужно для 100-го места - и время обновления. Нажмите на ник - откроется карточка игрока."
    },
    {
      g: "top",
      page: "/top100",
      sel: ".t100-search",
      title: "Поиск по нику",
      text: "Найдите себя или друга в таблице. Нажмите на ник в строке, чтобы открыть личную карточку сталкера."
    },
    {
      g: "top",
      page: "/top100",
      sel: "#top100Period",
      title: "Динамика за период",
      text: "Выберите сутки, неделю или месяц: рядом с местом появится, на сколько мест игрок поднялся или опустился, а в колонке «Прирост» - сколько он набрал."
    },
    {
      g: "top",
      page: "/top100",
      /* на ПК - ряд кнопок с группировками, на телефоне - свёрнутый список «Отряды» */
      sel: ["#top100Factions", "#top100FactionsToggle"],
      title: "Отряды",
      text: "Оставьте в таблице только нужные группировки - например, свою. Число рядом с названием - сколько её бойцов в сотне."
    },
    {
      g: "top",
      page: "/top100",
      sel: "#top100TableWrap thead",
      title: "Таблица рейтинга",
      text: "В строке - место (у тройки лидеров медали), эмблема группировки и ник, уровень, значение и прирост за период. Нажмите в заголовке на «Ур.», название рейтинга или «Прирост» - таблица отсортируется. Приглушены те, кто не заходил в игру больше 5 дней."
    },
    {
      g: "top",
      page: "/top100",
      prep: closeCard,
      sel: ".t100-player",
      title: "Личная карточка",
      text: "Нажмите на ник - откроется карточка игрока. Сейчас покажем, что внутри."
    },
    {
      g: "top",
      page: "/top100",
      prep: openPlayer,
      sel: "#pcOverlay .pc-head",
      title: "Личное дело",
      text: "В шапке - позывной, группировка, звание за очки достижений, уровень и время в Зоне. Штамп отмечает лучшее место в рейтингах, а ниже собраны нашивки за попадание в топ-100. Ссылкой на карточку можно поделиться."
    },
    {
      g: "top",
      page: "/top100",
      prep: openPlayer,
      sel: "#pcOverlay .pc-tiles",
      title: "Показатели и места",
      text: "Семь плиток - все рейтинги игрока: значение, место и изменение за выбранный период. Переключатель периода под шапкой меняет прирост, а клик по плитке показывает график этого показателя."
    },
    {
      g: "top",
      page: "/top100",
      prep: openPlayer,
      sel: "#pcOverlay .pc-chart-box",
      title: "Динамика",
      text: "График выбранного показателя: точки обновлений рейтинга, лучшее место и средний прирост в сутки. Если данных пока мало, вместо графика будет пояснение."
    },
    {
      g: "top",
      page: "/top100",
      prep: openPlayer,
      sel: "#pcOverlay .pc-cols",
      title: "Боссы и послужной список",
      text: "Ниже - победы над боссами и история группировок: в каких состоял игрок, сколько времени провёл в каждой и какие позывные использовал."
    },
    {
      g: "top",
      page: "/top100",
      prep: closeCard,
      sel: "#mpBar",
      title: "Моё место в рейтинге",
      text: "Нажмите «Указать себя» или «Это я» в карточке игрока: ваша строка подсветится во всех рейтингах, «К моему месту» прокрутит к ней, а на главной появится динамика вашего места."
    },
    {
      g: "top",
      page: "/top100",
      sel: ".t100-vs-link",
      title: "Рейтинг по достижениям",
      text: "Отдельный Топ-100 по очкам достижений и каталог всех наград с процентом обладателей. Сравнить двух игроков можно из карточки игрока - кнопкой «Сравнить»."
    },

    {
      g: "fx",
      page: "/factions",
      sel: ".fx-hero",
      title: "Группировки Зоны",
      text: "Сколько группировок в Зоне, сколько в них бойцов и сколько ведут набор. Хотите добавить девиз, объявление о наборе или контакты - оставьте пост в обсуждении по ссылке в описании."
    },
    {
      g: "fx",
      page: "/factions",
      sel: "[data-fx-rank] .fx-rank-compact",
      title: "Рейтинг активности",
      text: "Пятёрка самых активных группировок. «Активность» - среднее по семи показателям, остальные вкладки - репутация, боссы, вылазки и другие рейтинги. Сначала показан последний месяц, но можно выбрать всё время, сутки, неделю или свой диапазон дат, а «Весь рейтинг» откроет полный список."
    },
    {
      g: "fx",
      page: "/factions",
      sel: ".fx-tools",
      title: "Поиск по группировкам",
      text: "Ищите по названию группировки или по нику бойца - покажем, в какой группировке он состоит. «Набор открыт» и «Есть места» оставят тех, кто зовёт к себе, а сортировка выстроит список по активности за 30 дней или за всё время, по уровню или числу бойцов."
    },
    {
      g: "fx",
      page: "/factions",
      prep: closeFaction,
      sel: "#factionsList > .fx-card:not([hidden])",
      title: "Карточка группировки",
      text: "Уровень, место по активности, девиз, заполненность и лидер. Нажмите на карточку - откроется штаб группировки. Сейчас покажем, что внутри."
    },
    {
      g: "fx",
      page: "/factions",
      prep: openFaction,
      sel: "#fcOverlay .fc-side",
      title: "Штаб группировки",
      text: "Паспорт группировки: уровень, место по активности за всё время, девиз, лидер, условия набора и связь с лидерами. Кнопка со ссылкой вверху копирует адрес штаба - им можно поделиться."
    },
    {
      g: "fx",
      page: "/factions",
      prep: openFaction,
      sel: "#fcOverlay .fc-main",
      title: "Состав и показатели",
      text: "Суммарные показатели группировки и её бойцы: уровень, репутация и боссы. Нажмите на бойца - откроется его карточка."
    },
    {
      g: "fx",
      page: "/factions",
      prep: openFaction,
      sel: "#fcOverlay .fc-hist",
      title: "История",
      text: "Кто вступил и кто ушёл, рост уровня, новые места и смена лидера. История копится по ежедневным обновлениям рейтинга."
    },

    {
      g: "calc",
      page: "/calculator",
      sel: "#paidCards",
      title: "Урон каждого оружия",
      text: "Посчитайте, сколько урона даёт каждое оружие при любых параметрах. Цифры пересчитываются сразу, а под уроном видно, из чего он сложился: база, уровень, снаряжение, арена и таланты."
    },
    {
      g: "calc",
      page: "/calculator",
      sel: ["#level", ".level-scale"],
      title: "Уровень персонажа",
      text: "Укажите уровень полем или ползунком - от него зависит прибавка к урону."
    },
    {
      g: "calc",
      page: "/calculator",
      sel: "#openEquipment",
      title: "Карта комплектов",
      text: "Откройте карту и отметьте вещи, которые у вас есть. Каждая вещь даёт свой бонус, а суммарные бонусы снаряжения собраны внизу окна."
    },
    {
      g: "calc",
      page: "/calculator",
      sel: ".arena-field",
      title: "Характеристики арены",
      text: "Укажите, сколько очков характеристик вложено на арене. Калькулятор покажет прибавку к урону каждого оружия и учтёт её в расчёте."
    },
    {
      g: "calc",
      page: "/calculator",
      prep: closeTokens,
      sel: "#openTalents",
      title: "Древо талантов",
      text: "Распределите очки талантов и посмотрите как меняется урон."
    },
    {
      g: "calc",
      page: "/calculator",
      prep: tokensView("tokens"),
      sel: ".tok-tabs",
      title: "Расчёт по жетонам",
      text: "В окне две вкладки. «По жетонам» считает, сколько жетонов нужно на цель и сколько урона они дадут. «Мой арсенал» - итог по уже имеющимся гранатам, гранатомётам и гауссам."
    },
    {
      g: "calc",
      page: "/calculator",
      prep: tokensView("tokens"),
      sel: "#tokPaneTokens",
      title: "По жетонам",
      text: "Впишите количество жетонов и нужный урон - например, запас здоровья босса. Расчёт использует текущий уровень, снаряжение, характеристики арены и таланты из калькулятора."
    },
    {
      g: "calc",
      page: "/calculator",
      prep: tokensView("tokens"),
      sel: "#tokCards",
      title: "Карточки оружия",
      text: "Для каждой гранаты, гранатомёта и гаусса видно цену удара, шанс и бонус крита, урон за жетон, сколько ударов хватит на введённое количество жетонов и сколько жетонов нужно на указанный урон. Лучший вариант подсвечен."
    },
    {
      g: "calc",
      page: "/calculator",
      prep: tokensView("arsenal"),
      sel: "#tokPaneArsenal",
      title: "Мой арсенал",
      text: "Впишите, сколько у вас гранат, гранатомётов и гауссов. По каждой строке видно урон за удар и вклад в общий урон, а справа - суммарный урон и диаграмма арсенала."
    },
    {
      g: "calc",
      page: "/calculator",
      prep: closeTokens,
      sel: ["#shareBuild", "#openCompare"],
      title: "Поделиться и сравнить",
      text: "Скопируйте ссылку на свой билд или сравните его с билдом друга."
    },
    {
      g: "calc",
      page: "/calculator",
      sel: "#calcSlots",
      title: "Мои билды",
      text: "Держите несколько билдов сразу: «Новый» копирует текущий, клик по слоту переключает. Каждая правка сохраняется сама, а «Из ссылки» сохранит чужой билд в отдельный слот.",
      list: ["Карандаш - переименовать билд", "Значок ссылки - поделиться именно этим билдом"]
    },

    { g: "guides", page: "/guides", sel: "#guidesList", title: "Гайды игроков", text: "Советы от опытных игроков." },
    {
      g: "guides",
      page: "/guides",
      sel: "#guideSendOpen",
      title: "Отправить свой гайд",
      text: "Знаете фишку? Напишите и отправьте свой гайд прямо на сайте."
    }
  ];

  /* первые шаги - короткий обзор сайта на главной; дальше начинаются подробные туры по страницам */
  var QUICK_HI = (function () {
    var n = 0;
    while (n + 1 < STEPS.length && STEPS[n + 1].page === "/") n++;
    return n;
  })();

  /* открыть раздел страницы «Информация» (levels / tasks / bosses) и, на телефоне, вкладку группы (talents / pda / char). */
  function infoView(section, tab) {
    return function () {
      var b = d.querySelector('[data-section="' + section + '"]');
      if (b && !b.classList.contains("active")) b.click();
      if (!tab) return;
      /* вкладки блоков видны в виде «График» и на телефоне; если скрыты (таблицы на ПК), все блоки и так на экране */
      var t = d.querySelector('[data-info-tab="' + tab + '"]');
      if (t && t.offsetParent && !t.classList.contains("active")) t.click();
    };
  }
  /* окно «Расчёт по жетонам»: открыть и переключить вкладку так же, как это делает посетитель */
  function tokensView(tab) {
    return function () {
      var b = d.getElementById("openTokens");
      if (b) b.click();
      var t = d.querySelector('[data-tok-tab="' + tab + '"]');
      if (t && !t.classList.contains("on")) t.click();
    };
  }
  function closeTokens() {
    var m = d.getElementById("tokensModal");
    if (!m || !m.classList.contains("show")) return;
    var b = m.querySelector(".talent-icon-button[data-close-tokens]");
    if (b) b.click();
  }
  /* карточка игрока: открываем первого в рейтинге, чтобы показать все блоки на реальных данных */
  function openPlayer() {
    var ov = d.getElementById("pcOverlay");
    if (ov && !ov.hidden) return;
    var tries = 0;
    (function tick() {
      var b = d.querySelector("[data-t100-player]");
      if (b) return b.click();
      if (tries++ < 20) setTimeout(tick, 120);
    })();
  }
  function closeCard() {
    var ov = d.getElementById("pcOverlay");
    if (!ov || ov.hidden) return;
    var b = d.getElementById("pcClose");
    if (b) b.click();
  }
  /* штаб группировки: открываем первую в списке, как это сделал бы посетитель */
  function openFaction() {
    var ov = d.getElementById("fcOverlay");
    if (ov && !ov.hidden) return;
    var tries = 0;
    (function tick() {
      var b = d.querySelector("#factionsList [data-fc-open]");
      if (b) return b.click();
      if (tries++ < 20) setTimeout(tick, 120);
    })();
  }
  function closeFaction() {
    var ov = d.getElementById("fcOverlay");
    if (!ov || ov.hidden) return;
    var b = ov.querySelector("[data-fc-close]");
    if (b) b.click();
  }
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) {}
  }
  function ss(k, v) {
    try {
      if (v === undefined) return sessionStorage.getItem(k);
      if (v === null) sessionStorage.removeItem(k);
      else sessionStorage.setItem(k, v);
    } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  /* страница определяется один раз при загрузке: карточки игрока и группировки меняют адрес на /p/<id> и /f/<slug>,
     но страница под ними та же */
  var PAGE = (function () {
    var p = location.pathname
      .replace(/\.html$/, "")
      .replace(/\/index$/, "/")
      .replace(/\/+$/, "")
      /* разделы «Информации» (/info-tasks, /info-bosses, /info-map) - та же страница, шаги тура переключают их сами */
      .replace(/^\/info-(tasks|bosses|map)$/, "/info")
      /* открытые по прямой ссылке карточки: /p/<id> - на Топ-100, /f/<slug> - на «Группировках» */
      .replace(/^\/p\/[^/]+$/, "/top100")
      .replace(/^\/f\/[^/]+$/, "/factions");
    return p || "/";
  })();
  function here() {
    return PAGE;
  }
  function reduced() {
    return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  var mobile = function () {
    return innerWidth <= 760;
  };

  /* значок «?» в шапке (появляется после первого прохождения) */
  var help = null;
  function makeHelp() {
    if (help) return help;

    help = d.querySelector(".header-tools .tour-help");
    if (!help) {
      var inner = d.querySelector(".header-tools") || d.querySelector(".header-inner");
      if (!inner) return null;
      help = d.createElement("button");
      help.type = "button";
      help.className = "tour-help";
      help.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9.2 9.3a2.9 2.9 0 1 1 4.3 2.5c-.9.5-1.5 1.1-1.5 2.1v.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.2" fill="currentColor"/></svg>';
      inner.appendChild(help);
    }
    help.removeAttribute("data-no-tour");
    d.documentElement.classList.add("tour-seen");
    var helpLabel = here() === "/" ? "Короткий тур по сайту" : "Подробный тур по странице";
    help.setAttribute("aria-label", helpLabel);
    help.title = helpLabel;
    /* на главной - полный тур, на остальных страницах - короткий тур только по этой странице */
    help.addEventListener("click", function () {
      if (here() === "/") start();
      else startPage();
    });
    return help;
  }
  var startBtn = d.getElementById("tourStart");
  function syncEntry() {
    var seen = ls(SEEN) === "1";
    if (startBtn) startBtn.hidden = seen;
    if (seen) makeHelp();
  }

  /* границы текущего тура: весь сайт (lo..hi = все шаги) или одна страница */
  var lo = 0,
    hi = STEPS.length - 1,
    RANGE = "zoneTourRange";
  function setRange(a, b) {
    lo = a;
    hi = b;
    ss(RANGE, a === 0 && b === STEPS.length - 1 ? null : a + "," + b);
  }
  (function restoreRange() {
    var r = /^(\d+),(\d+)$/.exec(ss(RANGE) || "");
    if (r && +r[2] < STEPS.length) {
      lo = +r[1];
      hi = +r[2];
    }
  })();
  function startPage() {
    var p = here(),
      a = -1,
      b = -1;
    STEPS.forEach(function (x, n) {
      if (x.page !== p) return;
      if (a < 0) a = n;
      b = n;
    });
    if (a < 0) return start();
    setRange(a, b);
    show(a);
  }

  /* подсветка и окно шага */
  var spot,
    block,
    panel,
    i = -1,
    targets = [],
    raf = 0,
    closing = false;
  function build() {
    if (panel) return;

    block = d.createElement("div");
    block.className = "tour-block";
    block.setAttribute("aria-hidden", "true");
    block.addEventListener("click", function (e) {
      e.preventDefault();
      if (!panel || closing) return;
      panel.classList.remove("nudge");
      void panel.offsetWidth;
      panel.classList.add("nudge");
    });
    d.body.appendChild(block);
    spot = d.createElement("div");
    spot.className = "tour-spot";
    spot.setAttribute("aria-hidden", "true");
    panel = d.createElement("div");
    panel.className = "tour-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-live", "polite");
    panel.setAttribute("aria-labelledby", "tourTitle");
    d.body.appendChild(spot);
    d.body.appendChild(panel);
    panel.addEventListener("click", function (e) {
      var a = e.target.closest("[data-tour]");
      if (!a) return;
      var k = a.getAttribute("data-tour");
      if (k === "close") finish();
      else if (k === "prev") go(i - 1);
      else if (k === "next") {
        if (i < hi) go(i + 1);
        else finish();
      }
    });
    d.addEventListener("keydown", onKey, true);
    addEventListener("scroll", queue, { passive: true, capture: true });
    addEventListener("resize", queue);
  }
  function onKey(e) {
    if (!panel || closing) return;
    var t = e.target,
      typing = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    /* Tab не уводит фокус на спрятанный под слоем сайт - ходит по кнопкам окна тура */
    if (e.key === "Tab") {
      var list = [].slice.call(panel.querySelectorAll("button:not([disabled])"));
      if (!list.length) return;
      var at = list.indexOf(d.activeElement);
      e.preventDefault();
      var next = e.shiftKey ? (at <= 0 ? list.length - 1 : at - 1) : at < 0 || at === list.length - 1 ? 0 : at + 1;
      list[next].focus({ preventScroll: true });
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      finish();
    } else if (!typing && e.key === "ArrowRight") {
      e.preventDefault();
      if (i < hi) go(i + 1);
      else finish();
    } else if (!typing && e.key === "ArrowLeft" && i > 0) {
      e.preventDefault();
      go(i - 1);
    }
  }
  function queue() {
    if (!raf)
      raf = requestAnimationFrame(function () {
        raf = 0;
        place();
      });
  }
  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function findTargets(s) {
    var list = [].concat(s.sel || []);
    return list
      .map(function (q) {
        return d.querySelector(q);
      })
      .filter(function (el) {
        return el && visible(el);
      });
  }
  function union() {
    var r = null;
    targets.forEach(function (el) {
      var b = el.getBoundingClientRect();
      if (!r) r = { top: b.top, left: b.left, right: b.right, bottom: b.bottom };
      else {
        r.top = Math.min(r.top, b.top);
        r.left = Math.min(r.left, b.left);
        r.right = Math.max(r.right, b.right);
        r.bottom = Math.max(r.bottom, b.bottom);
      }
    });
    return r;
  }
  function headerH() {
    var h = d.querySelector(".site-header");
    if (!h) return 0;
    var b = h.getBoundingClientRect();
    return b.bottom > 0 ? b.bottom : 0;
  }
  function bottomBar() {
    var t = d.querySelector(".tabbar");
    return t && visible(t) ? t.getBoundingClientRect().height : 0;
  }

  function place() {
    if (!panel || closing) return;
    var r = union(),
      pad = 8,
      vw = innerWidth,
      vh = innerHeight;
    if (!r) {
      spot.classList.remove("on");
      panel.classList.add("center");
      panel.style.top = panel.style.left = "";
      return;
    }
    var s = {
      top: Math.min(Math.max(r.top - pad, 4), vh - 4),
      left: Math.max(r.left - pad, 4),
      right: Math.min(r.right + pad, vw - 4),
      bottom: Math.min(r.bottom + pad, vh - 4)
    };
    if (s.bottom <= s.top) {
      s.bottom = Math.min(s.top + 1, vh - 4);
      s.top = Math.max(4, s.bottom - 1);
    }
    spot.style.cssText =
      "top:" +
      s.top +
      "px;left:" +
      s.left +
      "px;width:" +
      (s.right - s.left) +
      "px;height:" +
      (s.bottom - s.top) +
      "px";
    spot.classList.add("on");
    panel.classList.remove("center");
    if (mobile()) {
      panel.style.top = panel.style.left = "";
      return;
    } /* на телефоне окно всегда снизу */
    var pw = panel.offsetWidth,
      ph = panel.offsetHeight,
      gap = 16,
      top;
    if (vh - s.bottom >= ph + gap + 12) top = s.bottom + gap;
    else if (s.top - headerH() >= ph + gap + 12) top = s.top - gap - ph;
    else top = vh - ph - 20;
    var left = Math.min(Math.max(s.left, 16), vw - pw - 16);
    if (top === vh - ph - 20) left = vw - pw - 20; /* нет места ни сверху, ни снизу - в правый нижний угол */
    panel.style.top = top + "px";
    panel.style.left = left + "px";
  }
  function scrollParent(el) {
    var p = el.parentElement;
    while (p && p !== d.body && p !== d.documentElement) {
      var st = getComputedStyle(p);
      if (/(auto|scroll)/.test(st.overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
      p = p.parentElement;
    }
    return null;
  }
  function fixedAncestor(el) {
    var p = el;
    while (p && p !== d.body) {
      if (getComputedStyle(p).position === "fixed") return true;
      p = p.parentElement;
    }
    return false;
  }
  function scrollToTarget() {
    var r = union();
    if (!r) return;
    /* цель внутри прокручиваемого окна (карточка игрока, жетоны): сначала прокручиваем сам контейнер */
    var fixed = false,
      seen = [];
    targets.forEach(function (el) {
      if (fixedAncestor(el)) fixed = true;
      var p = scrollParent(el);
      if (!p || seen.indexOf(p) >= 0) return;
      seen.push(p);
      var pr = p.getBoundingClientRect(),
        tr = el.getBoundingClientRect();
      if (tr.top >= pr.top + 8 && tr.bottom <= pr.bottom - 8) return;
      var top = p.scrollTop + (tr.top - pr.top) - 24;
      p.scrollTo({ top: Math.max(0, top), behavior: reduced() ? "auto" : "smooth" });
    });
    /* фиксированное окно не зависит от прокрутки страницы - её не трогаем */
    if (fixed) {
      setTimeout(place, 120);
      return;
    }
    var vh = innerHeight,
      hh = headerH(),
      y,
      h = r.bottom - r.top;
    var room = mobile() ? vh - (panel.offsetHeight + bottomBar() + 24) : vh;
    if (mobile()) y = scrollY + r.top - Math.max(hh, 12) - 12;
    else if (h > room * 0.5) y = scrollY + r.top - hh - 24;
    else y = scrollY + r.top - (room - h) / 2;
    if (mobile() && h < room - 40) y = scrollY + r.top - Math.max(12, (room - h) / 2);
    scrollTo({ top: Math.max(0, y), behavior: reduced() ? "auto" : "smooth" });
  }

  function render() {
    /* один счётчик - внизу, по шагам текущего тура; вверху только название раздела */
    var s = STEPS[i],
      g = G[s.g],
      last = i === hi,
      k = i - lo + 1,
      total = hi - lo + 1;
    panel.style.setProperty("--tour-ac", g.color);
    spot.style.setProperty("--tour-ac", g.color);
    panel.innerHTML =
      '<div class="tp-top"><span class="tp-group"><i></i>' +
      esc(g.name) +
      "</span>" +
      '<button type="button" class="tp-close" data-tour="close" aria-label="Закрыть тур"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div>' +
      '<h2 id="tourTitle">' +
      esc(s.title) +
      "</h2>" +
      "<p>" +
      esc(s.text) +
      "</p>" +
      (s.list
        ? "<ul>" +
          s.list
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul>"
        : "") +
      '<div class="tp-bar" aria-hidden="true"><i style="width:' +
      Math.round((k / total) * 100) +
      '%"></i></div>' +
      '<div class="tp-foot"><small>Шаг ' +
      k +
      " из " +
      total +
      '</small><div class="tp-nav">' +
      '<button type="button" class="tp-btn ghost" data-tour="prev"' +
      (i === lo ? " disabled" : "") +
      ">Назад</button>" +
      '<button type="button" class="tp-btn" data-tour="next">' +
      (last ? "Готово" : STEPS[i + 1].page !== s.page ? "Далее: " + G[STEPS[i + 1].g].name : "Далее") +
      "</button></div></div>";
    panel.classList.remove("swap");
    void panel.offsetWidth;
    panel.classList.add("swap");
  }
  function waitTargets(s, cb) {
    var t0 = Date.now();
    (function tick() {
      var found = findTargets(s);
      if (found.length || !s.sel || Date.now() - t0 > 2500) return cb(found);
      setTimeout(tick, 120);
    })();
  }
  function show(n) {
    build();
    i = n;
    ss(STEP, String(i));
    var s = STEPS[i];
    d.documentElement.classList.add("tour-on");
    if (s.prep) s.prep();
    targets = [];
    render();
    place();
    waitTargets(s, function (found) {
      if (i !== n) return;
      targets = found;
      place();
      scrollToTarget();
      setTimeout(place, 450);
      var btn = panel.querySelector('[data-tour="next"]');
      if (btn) btn.focus({ preventScroll: true });
    });
  }
  function go(n) {
    if (n < lo || n > hi) return;
    if (STEPS[n].page !== here()) {
      /* шаг на другой странице: запоминаем и переходим */
      ss(STEP, String(n));
      panel && panel.classList.add("leaving");
      location.href = STEPS[n].page;
      return;
    }
    show(n);
  }
  function start() {
    setRange(0, QUICK_HI);
    if (STEPS[0].page !== here()) {
      ss(STEP, "0");
      location.href = STEPS[0].page;
      return;
    }
    show(0);
  }
  function teardown() {
    d.documentElement.classList.remove("tour-on");
    removeEventListener("scroll", queue, true);
    removeEventListener("resize", queue);
    d.removeEventListener("keydown", onKey, true);
    if (block) block.remove();
    if (spot) spot.remove();
    if (panel) panel.remove();
    block = spot = panel = null;
    targets = [];
    i = -1;
    closing = false;
  }
  /* завершение («Готово», крестик, Esc): окно сворачивается в значок «?» в шапке */
  function finish() {
    if (!panel || closing) return;
    closing = true;
    ss(STEP, null);
    setRange(0, STEPS.length - 1);
    var first = ls(SEEN) !== "1";
    ls(SEEN, "1");
    spot.classList.remove("on");
    if (startBtn) startBtn.hidden = true;
    var h = makeHelp();
    if (!h) return teardown();
    if (first) h.classList.add("pending");
    var fly = function () {
      var a = panel.getBoundingClientRect(),
        b = h.getBoundingClientRect();
      if (reduced() || b.bottom <= 0) {
        teardown();
        h.classList.remove("pending");
        h.classList.add("pop");
        return;
      }
      panel.style.transformOrigin = "0 0";
      panel.classList.add("fly");
      panel.style.transform =
        "translate(" +
        (b.left - a.left) +
        "px," +
        (b.top - a.top) +
        "px) scale(" +
        b.width / a.width +
        "," +
        b.height / a.height +
        ")";
      var done = false,
        end = function () {
          if (done) return;
          done = true;
          teardown();
          h.classList.remove("pending");
          h.classList.remove("pop");
          void h.offsetWidth;
          h.classList.add("pop");
          h.focus({ preventScroll: true });
        };
      panel.addEventListener("transitionend", end);
      setTimeout(end, 900);
    };
    /* шапка уезжает при прокрутке - сперва поднимаемся к ней */
    if (h.getBoundingClientRect().top < 0) {
      scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
      setTimeout(fly, reduced() ? 0 : 550);
    } else fly();
  }

  /* запуск */
  syncEntry();
  if (startBtn) startBtn.addEventListener("click", start);
  var saved = ss(STEP);
  if (saved !== null && saved !== undefined) {
    var n = +saved;
    if (STEPS[n] && STEPS[n].page === here())
      setTimeout(function () {
        show(n);
      }, 250);
    else ss(STEP, null); /* игрок ушёл в другой раздел сам - тур прерывается без сообщений */
  } else if (location.hash === "#tour") {
    history.replaceState(null, "", location.pathname + location.search);
    start();
  }
})();
