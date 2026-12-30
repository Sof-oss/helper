/* Общая точка входа: сначала CSS-фото, затем движение. Движок не нужен при статичном фоне. */
import { MOBILE_BG_QUERY, backgroundProfile, shouldEnableLiveBackground } from "./zone-motion.js";

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const mobile = matchMedia(MOBILE_BG_QUERY);
const save = navigator.connection?.saveData === true;
const key = "zoneBackgroundMotion";
let pref = null;
function readPref() {
  try {
    const v = localStorage.getItem(key);
    return v === "on" || v === "off" ? v : null;
  } catch {
    return null;
  }
}
pref = readPref();
const home = !!document.querySelector(".home-content");

let ready = false,
  pending = false,
  stop;

function isEnabled() {
  return shouldEnableLiveBackground({
    storedPref: pref,
    reducedMotion: reduce.matches,
    saveData: save,
    isMobile: mobile.matches,
    deviceMemory: navigator.deviceMemory || null,
    hardwareConcurrency: navigator.hardwareConcurrency || null
  });
}

function update() {
  const active = isEnabled();
  dispatchEvent(new Event("zone-background"));
  if (!active) {
    stop?.();
    stop = null;
    return;
  }
  if (!ready || pending || stop || document.hidden || root.classList.contains("intro")) return;
  pending = true;
  import("./zone-bg.js")
    .then(({ startBackground }) => {
      if (isEnabled() && !document.hidden) stop = startBackground({ home, save, profile: backgroundProfile });
    })
    .catch(() => {
      // Нет сети и этот чанк ещё не закэширован: оставляем статичное фото без движения камеры.
      stop = null;
    })
    .finally(() => {
      pending = false;
    });
}

function toggle() {
  pref = isEnabled() ? "off" : "on";
  try {
    localStorage.setItem(key, pref);
  } catch {}
  update();
}

/* Дать рассмотреть сцену даже за таблицами и сезонным оформлением, не теряя позицию в документе. */
function view() {
  const restoreY = scrollY;
  const dialog = document.createElement("dialog");
  dialog.className = "zone-view";
  dialog.setAttribute("aria-label", "Просмотр фона");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "×";
  close.setAttribute("aria-label", "Вернуться на страницу");
  close.addEventListener("click", () => dialog.close());
  dialog.append(close);
  dialog.addEventListener(
    "close",
    () => {
      root.classList.remove("zone-preview");
      dialog.remove();
      document.getElementById("themeToggle")?.focus({ preventScroll: true });
      if (scrollY !== restoreY) window.scrollTo(0, restoreY);
    },
    { once: true }
  );
  document.body.append(dialog);
  dialog.showModal();
  root.classList.add("zone-preview");
}

/* кнопки «Живой фон» и «Смотреть фон» рисует окно тем (theme-tags.js), о переменах сообщает событие zone-background */
window.__zoneBackground = {
  toggle,
  view,
  state() {
    const on = isEnabled();
    return {
      on,
      disabled: reduce.matches,
      title: reduce.matches
        ? "Анимация отключена в настройках устройства"
        : !on && pref === null && mobile.matches
          ? "Живой фон отключён на мобильном по умолчанию для плавности и экономии заряда. Нажмите, чтобы включить"
          : "Включить или отключить движение фона"
    };
  }
};
function init() {
  ready = true;
  update();
}
function defer() {
  if (window.requestIdleCallback) requestIdleCallback(init, { timeout: 1000 });
  else setTimeout(init, 120);
}
if (document.readyState === "complete") defer();
else addEventListener("load", defer, { once: true });
addEventListener("zone-intro-done", update);
document.addEventListener("visibilitychange", update);
addEventListener("pageshow", update);
addEventListener("storage", e => {
  if (e.key === key) {
    pref = e.newValue === "on" || e.newValue === "off" ? e.newValue : null;
    update();
  }
});
if (reduce.addEventListener) reduce.addEventListener("change", update);
else reduce.addListener(update);
if (mobile.addEventListener) mobile.addEventListener("change", update);
else mobile.addListener(update);
update();
