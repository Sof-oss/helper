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

const motion = document.createElement("button");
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
  motion.disabled = reduce.matches;
  motion.setAttribute("aria-pressed", String(active));
  motion.title = reduce.matches
    ? "Анимация отключена в настройках устройства"
    : !active && pref === null && mobile.matches
      ? "Живой фон отключён на мобильном по умолчанию для плавности и экономии заряда. Нажмите, чтобы включить"
      : "Включить или отключить движение фона";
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

function attachMenu() {
  const menu = document.getElementById("themeList");
  if (!menu) return;
  const bar = document.createElement("div");
  bar.className = "zone-tools";
  motion.type = "button";
  motion.textContent = "Живой фон";
  motion.addEventListener("click", () => {
    const next = !isEnabled();
    pref = next ? "on" : "off";
    try {
      localStorage.setItem(key, pref);
    } catch {}
    update();
  });
  bar.append(motion);
  // Дать рассмотреть сцену даже за таблицами и сезонным оформлением, не теряя позицию в документе.
  if (typeof HTMLDialogElement !== "undefined" && HTMLDialogElement.prototype.showModal) {
    const view = document.createElement("button");
    view.type = "button";
    view.textContent = "Смотреть фон";
    view.setAttribute("aria-haspopup", "dialog");
    bar.append(view);
    view.addEventListener("click", () => {
      const toggle = document.querySelector(".theme-pick-toggle");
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
          toggle?.focus({ preventScroll: true });
          if (scrollY !== restoreY) window.scrollTo(0, restoreY);
        },
        { once: true }
      );
      if (menu.closest(".theme-pick.open")) toggle?.click();
      document.body.append(dialog);
      dialog.showModal();
      root.classList.add("zone-preview");
    });
  }
  menu.querySelector(".tl-head")?.after(bar);
}
if (document.readyState === "loading" || !document.getElementById("themeList"))
  document.addEventListener("DOMContentLoaded", attachMenu, { once: true });
else attachMenu();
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
