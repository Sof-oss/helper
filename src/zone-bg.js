/* Фон не перехватывает жесты. Один контроллер камеры и один кадр cover для CSS и WebGL. */
import { readTheme } from "./zone-theme.js";
import { getScene, packSceneUniforms } from "./zone-scenes.js";

const clamp = v => Math.max(-1, Math.min(1, v));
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

/* В лёгком режиме огни закреплены на фото, а слой тумана движется независимо. */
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

/* Наклон - дополнительный канал: не запрашиваем разрешение на iOS и не ждём датчика.
   Поворот телефона меняет оси и сбрасывает нулевую точку. */
function camera(listen) {
  let px = 0,
    py = 0,
    tx = 0,
    ty = 0,
    x = 0,
    y = 0,
    scroll = 0,
    zero,
    drag;
  let lastY = scrollY,
    lastInput = -Infinity;
  function point(cx, cy) {
    px = clamp((cx / innerWidth) * 2 - 1);
    py = clamp((cy / innerHeight) * 2 - 1);
    lastInput = performance.now();
  }
  listen(window, "pointermove", e => {
    if (e.pointerType !== "touch") point(e.clientX, e.clientY);
  });
  listen(window, "pointerout", e => {
    if (!e.relatedTarget && e.pointerType === "mouse") px = py = 0;
  });
  listen(window, "touchstart", e => {
    drag = e.touches.length === 1 ? e.touches[0] : null;
    if (drag) point(drag.clientX, drag.clientY);
  });
  listen(window, "touchend", () => {
    drag = null;
  });
  listen(window, "touchcancel", () => {
    drag = null;
  });
  listen(window, "touchmove", e => {
    if (!drag || e.touches.length !== 1) return;
    const p = e.touches[0];
    point(p.clientX, p.clientY);
    px = clamp(px + (p.clientX - drag.clientX) / innerWidth);
    py = clamp(py + (p.clientY - drag.clientY) / innerHeight);
  });
  listen(window, "scroll", () => {
    scroll = clamp(scroll + (scrollY - lastY) / Math.max(160, innerHeight * 0.36));
    lastY = scrollY;
  });
  listen(window, "orientationchange", () => {
    zero = null;
    tx = ty = 0;
  });
  listen(window, "deviceorientation", e => {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    const angle = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180;
    if (!zero || angle !== zero.angle || Math.abs(e.beta - zero.b) > 60 || Math.abs(e.gamma - zero.g) > 60) {
      zero = { angle, b: e.beta, g: e.gamma };
    }
    const dx = (e.gamma - zero.g) / 17,
      dy = (e.beta - zero.b) / 18;
    tx = clamp(dx * Math.cos(angle) + dy * Math.sin(angle));
    ty = clamp(dy * Math.cos(angle) - dx * Math.sin(angle));
  });
  return (now, dt, t) => {
    const age = drag ? 0 : (now - lastInput) / 1000;
    const input = Math.exp(-Math.max(0, age - 1.6) * 1.35);
    const ease = 1 - Math.exp(-dt * 6.2);
    const pan = 0.35 * Math.sin(t * 0.54) + 0.13 * Math.sin(t * 0.21);
    const sway = 0.26 * Math.sin(t * 0.42) + 0.11 * Math.sin(t * 0.86);
    x += (clamp(pan * (1 - input * 0.72) + px * input + tx * (0.8 - 0.54 * input)) - x) * ease;
    y += (clamp(sway * (1 - input * 0.72) + py * input + ty * (0.8 - 0.54 * input) - scroll * 0.78) - y) * ease;
    scroll *= Math.exp(-dt * 2.6);
    return [x, y];
  };
}

export function startBackground({ home, save }) {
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
  const sample = camera(listen);
  const compact = matchMedia("(pointer:coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4;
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

  function fallback() {
    lightweight = true;
    loaded = false;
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
    const budget = compact ? 690000 : 1750000;
    const scale =
      quality * Math.min(devicePixelRatio || 1, compact ? 1.55 : 1.12, Math.sqrt(budget / (width * height)));
    renderer.resize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), frame);
  }
  async function switchTo(theme) {
    const id = ++revision;
    scene = theme;
    loaded = false;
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
      if (lightweight || !theme.depth) return;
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
      const depth = await loadImage(theme.depth);
      if (id !== revision || !renderer) return;
      renderer.setScene(theme, photo, depth, portrait);
      resize();
      loaded = true;
      frames = slow = 0;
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
    if (theme.bg !== scene?.bg || theme.key !== scene?.key || theme.depth !== scene?.depth) switchTo(theme);
    else if (resized) resize();
  }
  function tick(now) {
    if (stopped || hidden) return;
    raf = requestAnimationFrame(tick);
    if (now + 0.5 < next) return;
    const preview = root.classList.contains("zone-preview");
    const full = home || preview;
    const fps = loaded ? (full ? 30 : 18) : full ? 24 : 15;
    const step = 1000 / fps;
    next = Math.max(next + step, now + step * 0.6);
    const elapsed = previous ? now - previous : step;
    previous = now;
    const dt = Math.min(0.09, elapsed / 1000);
    time += dt * (full ? 1 : 0.75);
    const [px, py] = sample(now, dt, time);
    const gain = preview ? 1 : home ? 0.9 : 0.6;
    const x = px * gain * Math.min(0.034, 40 / width),
      y = py * gain * Math.min(0.026, 23 / height);
    if (!loaded || !renderer) {
      plane.style.transform = `translate3d(${-x * 65}%,${-y * 55}%,0) scale(1.055)`;
      return;
    }
    try {
      renderer.draw(time, x, -y, full ? 0.88 : 0.6);
      if (!frames) {
        canvas.hidden = false;
        canvas.classList.add("on");
      }
      if (frames === 14) plane.hidden = mist.hidden = true;
      // Долгие кадры подряд, а не один дорогой запуск компилятора, определяют качество.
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
    cancelAnimationFrame(raf);
    previous = next = 0;
    if (!hidden) {
      sync();
      raf = requestAnimationFrame(tick);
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
    cancelAnimationFrame(raf);
    observer.disconnect();
    size?.disconnect();
    off.forEach(remove => remove());
    fallback();
    layer.remove();
  };
}
