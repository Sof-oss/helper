/* Карточки ведущих новостей: Маяк («Новости Зоны») и Линза («Новости сайта»).
   Любая кнопка с data-character="mayak|linza" открывает карточку поверх страницы или открытой новости:
   портрет и имя в шапке листа, имя в шапке блока на главной (news.js, changelog.js). Стили - home.css (.character).
   Тексты держим в согласии со скиллами zone-radio (Маяк) и site-mechanic (Линза). */
(function () {
  const PEOPLE = {
    mayak: {
      name: "Маяк",
      role: "Ведущий «Радио Зоны»",
      img: "/assets/avatar-mayak.webp",
      quote: "Голос из вашего радиоприёмника, который старается держать вас в курсе всех событий Зоны",
      about: [
        "Когда-то Маяк сам ходил за периметр, причём дальше многих. Теперь он обосновался на старой радиовышке и рассказывает сталкерам, чем живёт Зона: кто забрал точку, кто поставил рекорд и что готовят разработчики.",
        "Эфир он ведёт один. Говорят, «Радио Зоны» - единственная волна, которую Зона не глушит. Настоящее имя Маяк не называет, да это и неважно."
      ]
    },
    linza: {
      name: "Линза",
      role: "Механик сайта «Сердце Зоны»",
      img: "/assets/avatar-linza.webp",
      quote: "Если что-то скрипнет - несите, починим",
      about: [
        "Линза собирает и чинит всё, чем вы пользуетесь на этом сайте: ставит новые детали, подтягивает старые и следит, чтобы механизм работал ровно. Позывной ему подходит: он замечает мельчайшую соринку.",
        "Его мастерская прямо за стеной сайта. Там верстак, паяльник, ящик с болтами и кружка чая на подоконнике."
      ]
    }
  };
  if (!document.createElement || !document.addEventListener) return;
  let card = null,
    from = null,
    locked = false,
    padBefore = "";
  const html = p =>
    '<button type="button" class="character-close" aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
    '<div class="character-head"><img src="' +
    p.img +
    '" alt="" width="128" height="128" decoding="async"><div><h2 id="characterName">' +
    p.name +
    "</h2><p>" +
    p.role +
    "</p></div></div><blockquote>" +
    p.quote +
    "</blockquote>" +
    p.about.map(t => "<p>" + t + "</p>").join("");
  /* под открытой новостью страница уже закреплена листом (news-sheet.js) - второй раз не трогаем */
  const lock = () => {
    const de = document.documentElement;
    if (de.classList.contains("news-sheet-open")) return;
    const sb = window.innerWidth - de.clientWidth;
    padBefore = de.style.paddingRight;
    if (sb > 0) de.style.paddingRight = sb + "px";
    de.classList.add("news-sheet-open");
    locked = true;
  };
  const make = () => {
    card = document.createElement("dialog");
    card.setAttribute("aria-labelledby", "characterName");
    document.body.appendChild(card);
    card.addEventListener("click", ev => {
      if (ev.target === card || ev.target.closest(".character-close")) card.close();
    });
    card.addEventListener("close", () => {
      if (locked) {
        document.documentElement.classList.remove("news-sheet-open");
        document.documentElement.style.paddingRight = padBefore;
        locked = false;
      }
      if (from && from.isConnected) from.focus({ preventScroll: true });
      from = null;
    });
  };
  document.addEventListener("click", ev => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("[data-character]") : null;
    const id = btn ? btn.getAttribute("data-character") : "";
    if (!Object.hasOwn(PEOPLE, id)) return;
    if (!card) make();
    if (card.open || !card.showModal) return;
    from = btn;
    card.className = "character character-" + id;
    card.innerHTML = '<div class="character-body">' + html(PEOPLE[id]) + "</div>";
    lock();
    card.showModal();
    card.scrollTop = 0;
  });
})();
