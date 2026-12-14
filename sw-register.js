/* Регистрация service worker в простое после загрузки, чтобы фоновый precache не мешал первому рендеру на телефоне. */
(function () {
  "use strict";
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !window.isSecureContext) return;
  const register = () => navigator.serviceWorker.register("/sw.js").catch(() => {});
  const defer = () => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(register, { timeout: 3500 });
    else setTimeout(register, 1500);
  };
  if (document.readyState === "complete") defer();
  else window.addEventListener("load", defer, { once: true });
})();
