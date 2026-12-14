/* Живой фон без параллакса и карт глубины: только движение и мигание объектов сцены. */
import { readTheme } from "./zone-theme.js";
import { getScene, packSceneUniforms } from "./zone-scenes.js";

const element = (name, parent, tag = "div") => {
  const el = document.createElement(tag);
  el.className = name;
  parent.append(el);
  return el;
};
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

/* xy - начало видимой части фотографии, zw - её размер, всё в долях текстуры. */
export function cover(width, height, aspect, x) {
  const ratio = width / height / aspect;
  const w = Math.min(1, ratio),
    h = Math.min(1, 1 / ratio);
  return [(1 - w) * x, (1 - h) * 0.5, w, h];
}

/* В лёгком режиме огни закреплены на фото, а слой тумана движется независимо - без JS-цикла и параллакса. */
function decorate(land, key, portrait) {
  land.replaceChildren();
  const scene = getScene(key);
  const [left, span] = packSceneUniforms(key, portrait).crop;
  const lights = ["#ff913b", "#ffcb79", "#ff4c27", "#7feaff", "#ffdf95"];
  for (const p of [...scene.fires, ...scene.lights]) {
    const x = (p.x - left) / span;
    if (x < 0 || x > 1) continue;
    const spot = element("zone-glow", land);
    spot.style.left = x * 100 + "%";
    spot.style.top = p.y * 100 + "%";
    spot.style.width = (p.r * 200) / span + "%";
    spot.style.setProperty("--glow", lights[p.mode || 0]);
    spot.style.animationDuration = (p.mode ? 1.6 + x * 2 : 0.34 + x * 0.25) + "s";
    spot.style.animationDelay = -p.y * 5 + "s";
  }
}

export function startBackground({ home, save, profile }) {
  const root = document.documentElement;
  const layer = element("zone-bg", document.body);
  layer.setAttribute("aria-hidden", "true");
  const plane = element("zone-plane", layer);
  const land = element("zone-land", plane);
  const mist = element("zone-mist", layer);
  const off = [];
  function listen(target, type, fn) {
    target.addEventListener(type, fn, { passive: true });
    off.push(() => target.removeEventListener(type, fn));
  }
  const compact =
    matchMedia("(pointer:coarse), (max-width: 760px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  const getProfile =
    typeof profile === "function"
      ? profile
      : ({ compact: c, full: f, loaded: l }) => ({
          budget: c ? 450000 : 1750000,
          maxDpr: c ? 1.25 : 1.12,
          fps: l ? (f ? (c ? 24 : 30) : c ? 15 : 18) : f ? (c ? 18 : 24) : c ? 12 : 15
        });
  let scrolling = false,
    scrollPause = 0;
  if (compact) {
    listen(window, "scroll", () => {
      scrolling = true;
      clearTimeout(scrollPause);
      scrollPause = setTimeout(() => {
        scrolling = false;
      }, 150);
    });
  }
  let lightweight = save || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  let renderer,
    canvas,
    scene,
    loaded = false,
    revision = 0,
    stopped = false;
  let width = 0,
    height = 0,
    aspect = 1,
    quality = 1,
    slow = 0,
    frames = 0;
  let raf = 0,
    previous = 0,
    next = 0,
    time = 0,
    hidden = document.hidden;

  function stopLoop() {
    cancelAnimationFrame(raf);
    raf = previous = next = 0;
  }
  function startLoop() {
    if (stopped || hidden || !loaded || !renderer || raf) return;
    raf = requestAnimationFrame(tick);
  }
  function fallback() {
    lightweight = true;
    loaded = false;
    stopLoop();
    plane.hidden = false;
    mist.hidden = !!getScene(scene?.key).atmos.indoor;
    canvas?.remove();
    canvas = null;
    renderer?.dispose();
    renderer = null;
  }
  function resize() {
    const frame = cover(width, height, aspect, scene.x);
    const [x, y, w, h] = frame;
    Object.assign(land.style, {
      width: 100 / w + "%",
      height: 100 / h + "%",
      left: (-100 * x) / w + "%",
      top: (-100 * y) / h + "%"
    });
    if (!renderer) return;
    const { budget, maxDpr } = getProfile({ compact, full: home, loaded });
    const scale = quality * Math.min(devicePixelRatio || 1, maxDpr, Math.sqrt(budget / (width * height)));
    renderer.resize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), frame);
  }
  async function switchTo(theme) {
    const id = ++revision;
    scene = theme;
    loaded = false;
    stopLoop();
    plane.hidden = mist.hidden = false;
    if (canvas) {
      canvas.hidden = true;
      canvas.classList.remove("on");
    }
    const portrait = /-m\.webp(?:\?|$)/.test(theme.bg);
    aspect = portrait ? 800 / 948 : 1920 / 1072;
    decorate(land, theme.key, portrait);
    mist.hidden = !!getScene(theme.key).atmos.indoor;
    resize();
    if (!theme.bg) return;
    try {
      const photo = await loadImage(theme.bg);
      if (id !== revision) return;
      aspect = photo.naturalWidth / photo.naturalHeight;
      resize();
      layer.classList.add("on");
      if (lightweight) return;
      if (!renderer) {
        const { createRenderer } = await import("./zone-render.js");
        if (id !== revision) return;
        canvas = element("zone-canvas", layer, "canvas");
        canvas.addEventListener(
          "webglcontextlost",
          () => {
            if (!stopped && canvas) fallback();
          },
          { once: true }
        );
        renderer = createRenderer(canvas);
        if (!renderer) return fallback();
      }
      if (id !== revision || !renderer) return;
      renderer.setScene(theme, photo, portrait);
      resize();
      loaded = true;
      frames = slow = 0;
      startLoop();
    } catch {
      if (id === revision) fallback();
    }
  }
  function sync() {
    const theme = readTheme();
    const w = layer.clientWidth || innerWidth,
      h = layer.clientHeight || innerHeight;
    const resized = width !== w || height !== h;
    width = w;
    height = h;
    if (theme.bg !== scene?.bg || theme.key !== scene?.key) switchTo(theme);
    else if (resized) resize();
  }
  function tick(now) {
    raf = 0;
    if (stopped || hidden || !loaded || !renderer) return;
    raf = requestAnimationFrame(tick);
    if (scrolling || now + 0.5 < next) return;
    const preview = root.classList.contains("zone-preview");
    const full = home || preview;
    const { fps } = getProfile({ compact, full, loaded });
    const step = 1000 / fps;
    next = Math.max(next + step, now + step * 0.6);
    const elapsed = previous ? now - previous : step;
    previous = now;
    const dt = Math.min(0.09, elapsed / 1000);
    time += dt * (full ? 1 : 0.75);
    try {
      renderer.draw(time, full ? 0.88 : 0.6);
      if (!frames) {
        canvas.hidden = false;
        canvas.classList.add("on");
      }
      if (frames === 14) plane.hidden = mist.hidden = true;
      /* Долгие кадры подряд, а не один дорогой запуск компилятора, определяют качество. */
      if (frames > 8 && elapsed > step * 1.65) slow++;
      if (++frames >= 52) {
        if (slow >= 21) {
          if (quality < 0.76) return fallback();
          quality = 0.72;
          resize();
        }
        frames = 1;
        slow = 0;
      }
    } catch {
      fallback();
    }
  }
  function visibility() {
    hidden = document.hidden;
    stopLoop();
    if (!hidden) {
      sync();
      startLoop();
    }
  }
  listen(window, "resize", sync);
  listen(window, "pageshow", visibility);
  listen(document, "visibilitychange", visibility);
  const observer = new MutationObserver(sync);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  const size = window.ResizeObserver ? new ResizeObserver(sync) : null;
  size?.observe(layer);
  visibility();
  return () => {
    stopped = true;
    revision++;
    clearTimeout(scrollPause);
    stopLoop();
    observer.disconnect();
    size?.disconnect();
    off.forEach(remove => remove());
    fallback();
    layer.remove();
  };
}
