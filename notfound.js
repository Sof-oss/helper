/* «Нет связи»: кнопка «Проверить связь» перезагружает страницу, а при вернувшейся сети подсказывает, что можно обновить. */
(function () {
  "use strict";
  var btn = document.getElementById("nfRetry");
  if (!btn) return;
  var label = btn.querySelector("span");
  btn.addEventListener("click", function () {
    btn.classList.add("is-busy");
    if (label) label.textContent = "Проверяем...";
    location.reload();
  });
  window.addEventListener("online", function () {
    btn.classList.remove("is-busy");
    btn.classList.add("is-on");
    if (label) label.textContent = "Связь есть - обновить";
  });
  window.addEventListener("offline", function () {
    btn.classList.remove("is-on");
    if (label) label.textContent = "Проверить связь";
  });
})();
