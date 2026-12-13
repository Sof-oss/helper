/* Общая точка входа: сначала CSS-фото, затем движение. Движок не нужен при статичном фоне. */
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const save = navigator.connection?.saveData === true;
const key = "zoneBackgroundMotion";
let enabled = true;
try {
  enabled = localStorage.getItem(key) !== "off";
} catch {}
const home = !!document.querySelector(".home-content");

const motion = document.createElement("button");
let ready = false,
  pending = false,
  stop;

function update() {
  const active = enabled && !reduce.matches;
  motion.disabled = reduce.matches;
  motion.setAttribute("aria-pressed", String(active));
  motion.title = reduce.matches ? "Анимация отключена в настройках устройства" : "Включить или отключить движение фона";
  if (!active) {
    stop?.();
    stop = null;
    return;
  }
  if (!ready || pending || stop || document.hidden || root.classList.contains("intro")) return;
  pending = true;
  import("./zone-bg.js")
    .then(({ startBackground }) => {
      if (enabled && !reduce.matches && !document.hidden) stop = startBackground({ home, save });
    })
    .catch(() => {
      // Нет сети и этот чанк ещё не закэширован: оставляем анимированное CSS-фото.
      root.classList.add("zone-drift");
      stop = () => root.classList.remove("zone-drift");
      if (!enabled || reduce.matches) update();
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
    enabled = !enabled;
    try {
      localStorage.setItem(key, enabled ? "on" : "off");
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
    enabled = e.newValue !== "off";
    update();
  }
});
if (reduce.addEventListener) reduce.addEventListener("change", update);
else reduce.addListener(update);
update();
