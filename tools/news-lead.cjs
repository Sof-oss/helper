"use strict";
/* Ритуал эфира Маяка: приветствие с представлением и прощание. Общее для build-previews.js (описание ссылки
   начинается с новости, а не со «здравствуйте») и tools/news-check.mjs (ритуал может повторяться, остальное - нет). */
const HELLO =
  /^(?:доброго\s+(?:времени|дня|вечера|утра)|добр(?:ый|ое|ой)\s+(?:день|вечер|утро|ночи)|здравствуй|приветству|привет|внимание,\s+дорогие|в\s+эфире|радио\s+зоны|на\s+связи|(?:и\s+)?с\s+вами|маяк\s+у\s+микрофона|у\s+микрофона)/iu;
const BYE =
  /(?:с\s+вами\s+был|на\s+связи\s+был|до\s+(?:новых\s+)?встреч|до\s+скор|оставайтесь\s+(?:на\s+волне|с\s+нами)|услышимся|прощаюсь|(?:ваш|всегда\s+ваш)\s+маяк$)/iu;

const sentences = s =>
  String(s || "")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?…])\s+/u)
    .filter(Boolean);
const MIN_LEAD = 40;

/* текст без вступительного ритуала; если после него почти ничего не остаётся - текст целиком */
function skipHello(text) {
  const all = sentences(text);
  let i = 0;
  /* предложение с цифрой несёт новость, даже если начинается с приветствия */
  while (i < all.length && HELLO.test(all[i]) && !/\d/.test(all[i])) i++;
  const rest = all.slice(i).join(" ");
  return rest.length >= MIN_LEAD ? rest : all.join(" ");
}

/* последнее предложение перед прощанием; если всё прощание - последнее предложение как есть */
function beforeBye(text) {
  const all = sentences(text);
  let i = all.length - 1;
  while (i > 0 && BYE.test(all[i])) i--;
  return all[BYE.test(all[i] || "") ? all.length - 1 : i] || "";
}

module.exports = { HELLO, BYE, sentences, skipHello, beforeBye };
