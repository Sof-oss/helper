/* Окно тем «Жетоны»: жетоны группировок висят на цепочках поверх фона сайта.
   ui.js грузит файл через import() при наведении на кнопку темы или по нажатию. Объёмная сцена (three.js) - отдельный
   кусок: пока он грузится, список уже работает; нет WebGL или сети - остаются плоские жетоны на CSS. */
import { HOLE, TAG_H, cameraDistance, isCompact, keepPair, layoutRows, orderThemes } from "./theme-tags-layout.js";
import { TagSwarm } from "./theme-tags-physics.js";

/* девизы из factions-info.json, подставляет build.js: { название группировки: девиз } */
/* global __THEME_MOTTOS__ */
const MOTTOS = typeof __THEME_MOTTOS__ === "undefined" ? {} : __THEME_MOTTOS__;

const HANG = 18; // точка отверстия в координатах физики
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const EYE_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
const CHECK_ICON =
  '<svg class="tags-check" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const root = document.documentElement;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function hasWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/* фон страницы ровно так, как он нарисован сейчас: снимок гаснет поверх нового при смене темы */
function pageBackground() {
  const cs = getComputedStyle(document.body, "::before");
  return { image: cs.backgroundImage, position: cs.backgroundPosition, size: cs.backgroundSize };
}

/* api - из ui.js: themes, button, current(), apply(key), onTheme(fn) */
export function createThemeTags(api) {
  const themes = orderThemes(api.themes);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = Math.min(innerWidth, innerHeight) < 600;
  const webgl = hasWebGL();
  const items = themes.map((theme, i) => ({
    theme,
    i,
    seed: ((i * 7919) % 97) / 97,
    target: 0,
    lit: 0,
    glow: 1,
    dim: 1,
    scale: 1,
    w: 1,
    len: 1,
    x: 0,
    top: 0,
    z: 0,
    row: 0
  }));
  const live = () => window.__zoneBackground;

  let state = "closed"; // closed, open, closing
  let calm = reduce.matches;
  let flat = !webgl;
  let assets = null; // сцена и атлас: грузятся один раз
  let dlg = null,
    el = {};
  let scene = null,
    swarm = null;
  let raf = 0,
    last = 0,
    opened = 0;
  let active = -1, // выбран клавиатурой
    hot = -1; // под курсором
  let dark = 0,
    box = null,
    top = 0;
  let envKey = "",
    shot = null;
  let frameMs = 0,
    frames = 0;
  const lamp = { x: 0, y: 0, tx: 0, ty: 0, t: 0 };
  const ptr = { x: 0, y: 0, vx: 0, vy: 0, t: 0, id: null, item: null, hit: null, sx: 0, sy: 0, drag: false };

  const currentIndex = () => items.findIndex(t => t.theme.key === api.current());
  const loadAssets = () =>
    (assets ||= import("./theme-tags-scene.js")
      .then(async m => ({ TagScene: m.TagScene, atlas: await m.drawAtlas(themes, small ? 256 : 384, !small) }))
      .catch(e => {
        assets = null;
        throw e;
      }));

  /* ---------- разметка ---------- */
  function build() {
    dlg = document.createElement("div");
    dlg.className = "tags-dlg";
    dlg.setAttribute("role", "dialog");
    dlg.setAttribute("aria-modal", "true");
    dlg.setAttribute("aria-label", "Выбор темы сайта");
    const option = ({ theme }, i) => {
      const note = theme.squad || theme.note;
      return (
        `<div class="tags-item" role="option" id="tags-o${i}" data-i="${i}" style="--tags-c:${theme.color}">` +
        '<span class="tags-hang" aria-hidden="true"></span><span class="tags-label">' +
        `<span class="tags-name${theme.name.length > 12 ? " tags-long" : ""}">${CHECK_ICON}${theme.name.replace(" II", "\u00a0II")}</span>` +
        (note ? `<small${theme.squad ? ' class="tags-one"' : ""}>${note}</small>` : "") +
        "</span></div>"
      );
    };
    dlg.innerHTML =
      '<div class="tags-prev"></div><div class="tags-room"><div class="tags-veil"></div>' +
      '<canvas class="tags-gl" aria-hidden="true"></canvas>' +
      `<div class="tags-list" role="listbox" tabindex="0" aria-label="Темы сайта">${items.map(option).join("")}</div>` +
      '<div class="tags-bar"><div class="tags-now" aria-live="polite"><strong></strong><p></p></div>' +
      '<button type="button" class="tags-ctl tags-live" role="switch"><span class="tags-sw" aria-hidden="true"></span>Живой фон</button>' +
      `<button type="button" class="tags-ctl tags-eye">${EYE_ICON}Смотреть фон</button></div>` +
      `<button type="button" class="tags-x" aria-label="Закрыть">${CLOSE_ICON}</button></div>`;
    const $ = s => dlg.querySelector(s);
    el = {
      prev: $(".tags-prev"),
      room: $(".tags-room"),
      gl: $(".tags-gl"),
      list: $(".tags-list"),
      opts: [...dlg.querySelectorAll(".tags-item")],
      bar: $(".tags-bar"),
      name: $(".tags-now strong"),
      motto: $(".tags-now p"),
      live: $(".tags-live"),
      eye: $(".tags-eye"),
      close: $(".tags-x")
    };
    if (flat) showFlat();
    document.body.append(dlg);
    el.close.onclick = () => close();
    el.eye.onclick = () => {
      close(true);
      live()?.view();
    };
    el.live.onclick = () => live()?.toggle();
    showLive();
    showCurrent();
    dlg.addEventListener("keydown", onKey);
    dlg.addEventListener("wheel", onWheel, { passive: false });
    dlg.addEventListener("pointerdown", e => {
      if (e.target !== dlg) return;
      e.preventDefault();
      close();
    });
    const { list } = el;
    list.addEventListener("pointerdown", onDown);
    list.addEventListener("pointermove", onMove);
    list.addEventListener("pointerup", onUp);
    list.addEventListener("pointercancel", onCancel);
    list.addEventListener("pointerleave", () => ptr.item || setHot(-1));
    /* нажатие от экранного диктора приходит без указателя */
    list.addEventListener("click", e => {
      const item = e.target.closest(".tags-item");
      if (item && e.detail === 0) choose(+item.dataset.i);
    });
  }

  function showFlat() {
    flat = true;
    dlg.classList.add("tags-flat");
    el.opts.forEach((o, i) => {
      o.querySelector(".tags-hang").innerHTML =
        `<span class="tags-plate"><svg viewBox="0 0 64 72" aria-hidden="true">${items[i].theme.emblem}</svg></span>`;
    });
  }

  function showLive() {
    if (!dlg) return;
    const bg = live()?.state();
    el.live.hidden = el.eye.hidden = !bg;
    if (!bg) return;
    el.live.setAttribute("aria-checked", String(bg.on));
    el.live.disabled = bg.disabled;
    el.live.title = bg.title;
  }

  function showCurrent() {
    const at = currentIndex(),
      theme = items[at].theme,
      motto = MOTTOS[theme.label];
    el.name.textContent = theme.name;
    el.motto.textContent = motto ? `«${motto}»` : theme.squad || theme.note || "";
    dlg.style.setProperty("--tags-now", theme.color);
    el.opts.forEach((o, i) => {
      o.setAttribute("aria-selected", String(i === at));
      o.classList.toggle("is-on", i === at);
    });
  }

  /* ---------- раскладка ---------- */
  function measure() {
    const header = document.querySelector(".site-header");
    top = header ? Math.round(header.getBoundingClientRect().bottom) : 0;
    if (top < 0 || top > innerHeight * 0.4) top = 0;
    const w = root.clientWidth,
      h = innerHeight - top,
      compact = isCompact(w, h);
    el.room.style.top = top + "px";
    el.room.style.width = w + "px";
    dlg.classList.toggle("tags-compact", compact);
    /* новогодняя гирлянда свисает с шапки: первый ряд и крестик - ниже неё */
    const lamps = document.querySelector(".site-header .ny-garland");
    const garland = lamps ? Math.max(0, Math.round(lamps.getBoundingClientRect().bottom - top)) : 0;
    dlg.style.setProperty("--tags-garland", garland + "px");
    const pad = Math.max(w < 600 ? 10 : 26, garland + (w < 600 ? 4 : 8));
    const rows = layoutRows(items.length, w, h - el.bar.offsetHeight - pad);
    const counts = keepPair(
      rows.counts,
      items.findIndex(t => t.theme.pair)
    );
    dlg.classList.toggle("tags-tight", rows.stepX < 160);
    box = { ...rows, counts, w, h };

    const { tagW, stepX, stepY, labelH, gap } = rows,
      depth = tagW * 0.52, // нижние ряды висят глубже
      dist = cameraDistance(h),
      widest = Math.max(...counts);
    let i = 0;
    counts.forEach((count, row) => {
      const shift = compact || count === widest ? 0 : (row % 2 ? 0.12 : -0.12) * stepX;
      for (let n = 0; n < count; n++, i++) {
        const t = items[i],
          sx = w / 2 + (n - (count - 1) / 2) * stepX + shift,
          sy = pad + row * stepY + gap - (w < 600 ? 4 : 0),
          z = -row * depth,
          k = (dist - z) / dist; // поправка на перспективу: подпись и жетон совпадают на экране
        Object.assign(t, {
          row,
          z,
          sx,
          sy,
          w: tagW,
          x: (sx - w / 2) * k,
          top: (h / 2 + 12) * k,
          dim0: 1 - row * (counts.length > 3 ? 0.05 : 0.09)
        });
        t.len = t.top - (h / 2 - sy - tagW * HOLE) * k;
        const o = el.opts[i].style,
          width = Math.min(stepX, tagW * 1.75) - 2;
        o.left = sx - width / 2 + "px";
        o.top = sy + "px";
        o.width = width + "px";
        o.height = (tagW * TAG_H) / (flat ? 1 : k) + labelH + 6 + "px"; // у плоских жетонов перспективы нет
        o.zIndex = 9 - row;
        o.setProperty("--tags-w", tagW + "px");
        o.setProperty("--tags-lh", labelH + "px");
        o.setProperty("--tags-up", sy + "px");
      }
    });
    scene?.resize(w, h, -depth * (counts.length - 1) - tagW * 0.75);
    swarm?.link();
  }

  function onResize() {
    if (state === "closed" || !dlg) return;
    measure();
    if (swarm) for (const t of items) swarm.rest(t);
    aimAtActive();
  }

  /* ---------- открыть и закрыть ---------- */
  function open() {
    if (state === "open") return;
    const back = state === "closing";
    state = "open";
    opened++;
    root.classList.add("tags-on");
    api.button.setAttribute("aria-expanded", "true");
    if (back) {
      dlg.classList.remove("tags-out");
      if (swarm) swarm.lifting = false;
      el.list.focus({ preventScroll: true });
      return;
    }
    calm = reduce.matches;
    flat = !webgl;
    hot = -1;
    dark = 0;
    build();
    measure();
    active = currentIndex();
    items.forEach((t, i) => {
      t.target = i === active ? Math.PI : 0;
      t.lit = 0;
      t.at = 0;
      t.scale = 1;
      t.dim = t.dim0;
    });
    el.list.setAttribute("aria-activedescendant", "tags-o" + active);
    lamp.x = 0;
    lamp.y = box.h * 0.3;
    aimAtActive();
    void dlg.offsetWidth; // чтобы появление сыграло
    dlg.classList.add("tags-in");
    el.list.focus({ preventScroll: true });
    addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    if (flat) return;
    const id = opened;
    loadAssets()
      .then(ready => requestAnimationFrame(() => setTimeout(() => id === opened && startScene(ready))))
      .catch(() => id === opened && dropScene());
  }

  async function startScene({ TagScene, atlas }) {
    if (scene || !dlg || state !== "open") return;
    const owner = dlg;
    try {
      const mine = (scene = new TagScene(el.gl, items, {
        atlas,
        dpr: Math.min(devicePixelRatio || 1, 1.75),
        shadow: small ? 768 : 1024
      }));
      el.gl.addEventListener("webglcontextlost", onLost);
      measure();
      mine.setEnv(null);
      envKey = "";
      swarm = new TagSwarm(items);
      swarm.wind = calm ? 0 : 1;
      if (!calm) swarm.drop();
      mine.sync(pitch());
      await mine.compile();
      if (scene !== mine || dlg !== owner) return;
      mine.sync(pitch());
      mine.render(0, 0, 0);
      if (mine.broken) throw new Error(mine.broken);
      loadEnv();
      owner.classList.add("tags-ready");
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    } catch {
      dropScene();
    }
  }

  function freeScene() {
    cancelAnimationFrame(raf);
    raf = 0;
    el.gl?.removeEventListener("webglcontextlost", onLost);
    try {
      scene?.dispose();
    } catch {}
    scene = swarm = null;
  }

  /* видеокарта не справилась - плоские жетоны */
  function dropScene() {
    freeScene();
    if (!dlg || flat) return;
    showFlat();
    measure();
    dlg.classList.remove("tags-ready");
  }

  function onLost(e) {
    e.preventDefault();
    if (state === "open") dropScene();
  }

  function close(now) {
    if (state === "closed") return;
    if (state === "closing") {
      if (now) finish();
      return;
    }
    state = "closing";
    release();
    root.classList.remove("tags-on");
    api.button.setAttribute("aria-expanded", "false");
    dlg.classList.add("tags-out");
    api.button.focus({ preventScroll: true });
    if (now) return finish();
    if (swarm && !calm && dlg.classList.contains("tags-ready")) {
      if (document.hidden) return finish();
      swarm.lifting = true; // цепочки втягиваются вверх, окно снимет tick()
      swarm.liftV = 120;
      return;
    }
    const id = opened;
    setTimeout(() => state === "closing" && id === opened && finish(), 260);
  }

  function finish() {
    state = "closed";
    opened++;
    freeScene();
    removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    dlg?.remove();
    dlg = null;
  }

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      if (state === "closing") finish();
    } else if (scene && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  /* отражения в металле - из фото темы */
  function loadEnv() {
    const key = api.current();
    if (!scene || envKey === key) return;
    envKey = key;
    fetch(`/assets/bg-${key}-card.webp`)
      .then(r => (r.ok ? r.blob() : Promise.reject(new Error(r.status))))
      .then(createImageBitmap)
      .then(photo => {
        if (scene && envKey === key) scene.setEnv(photo);
        photo.close();
      })
      .catch(() => {});
  }

  /* ---------- кадр ---------- */
  const pitch = () => Math.max(7.5, box.tagW * 0.078); // размер звена цепочки

  function tick(now) {
    raf = 0;
    if (!scene || !swarm) return;
    const ms = now - last,
      dt = clamp(ms / 1000, 0.001, 0.05);
    last = now;
    if (calm)
      for (const t of items) {
        t.fz = t.fzT;
        swarm.rest(t);
      }
    else swarm.advance(dt);
    const ease = speed => 1 - Math.exp(-speed * dt);
    const chosen = currentIndex(),
      keyboard = dlg.classList.contains("tags-kb");
    if (ptr.drag === true && ptr.item?.grab)
      ptr.item.grab.to = toScene(ptr.x, ptr.y, ptr.item.z + ptr.item.fz + ptr.item.w * 0.3);
    lamp.t += dt;
    const sway = calm ? 0 : 1,
      follow = ease(calm ? 30 : 7);
    lamp.x += (lamp.tx + Math.sin(lamp.t * 0.7) * 26 * sway - lamp.x) * follow;
    lamp.y += (lamp.ty + Math.sin(lamp.t * 1.1) * 9 * sway - lamp.y) * follow;
    dark += ((state === "open" ? 1 : 0) - dark) * ease(state === "open" ? 9 : 7);
    let lowest = Infinity;
    items.forEach((t, i) => {
      const on = i === chosen,
        near = i === hot || (i === active && keyboard);
      t.lit += ((on ? 1 : 0) - t.lit) * ease(on ? 5 : 9);
      t.dim += ((on || near ? 1.06 : t.dim0) - t.dim) * ease(8);
      t.scale += ((on ? 1.07 : near ? 1.04 : 1) - t.scale) * ease(7);
      t.fzT = on ? t.w * 0.2 : near ? t.w * 0.1 : 0;
      t.glow = 1.15 + (t.at ? Math.exp(-Math.max(0, now - t.at) / 260) * 1.8 : 0);
      t.rise = t.w * 1.17 * (t.scale * (1 + t.fz / scene.dist) - 1);
      lowest = Math.min(lowest, t.p[HANG + 1] - t.w * 1.2);
    });
    const c = items[chosen];
    scene.sync(pitch());
    scene.render(lamp.x, lamp.y, dark, {
      x: c.p[HANG],
      y: c.p[HANG + 1] - c.w * 0.6,
      r: c.w * 1.9,
      color: c.theme.color,
      power: c.lit * 0.8 * Math.min(1.5, c.glow)
    });
    /* не успевает за 45 кадров в секунду - рисуем чуть мельче; ровные 30 - это ограничение браузера, не нагрузка */
    if (++frames > 30 && ms < 400) {
      frameMs = frameMs * 0.95 + ms * 0.05;
      if (frameMs > 22 && !(frameMs > 32.5 && frameMs < 34.2) && scene.dpr > 1) {
        scene.setDpr(Math.max(1, scene.dpr - 0.25));
        frameMs = 16;
        frames = 0;
      }
    }
    if (state === "closing" && (lowest > box.h / 2 + 20 || swarm.lift > box.h * 1.6)) return finish();
    if (!document.hidden) raf = requestAnimationFrame(tick);
  }

  /* ---------- указатель ---------- */
  const local = e => {
    const r = el.room.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const toScene = (x, y, z) => {
    const k = (scene.dist - z) / scene.dist;
    return [(x - box.w / 2) * k, (box.h / 2 - y) * k, z];
  };
  const aim = (x, y) => {
    lamp.tx = x - box.w / 2;
    lamp.ty = box.h / 2 - y;
  };
  function aimAtActive() {
    const t = items[active < 0 ? currentIndex() : active];
    if (t && box) aim(box.w / 2 + (t.sx - box.w / 2) * 0.8, t.sy + box.tagW * 0.5);
  }

  /* что под курсором: сам жетон (где бы он ни качался) или место с подписью */
  function pick(x, y) {
    if (swarm)
      for (const t of [...items].sort((a, b) => b.fz + b.z - a.fz - a.z)) {
        const p = t.p,
          h = HANG,
          [px, py] = toScene(x, y, p[h + 2]);
        const ux = p[h] - (p[h + 3] + p[h + 6]) / 2,
          uy = p[h + 1] - (p[h + 4] + p[h + 7]) / 2,
          len = Math.hypot(ux, uy) || 1;
        const dx = px - p[h],
          dy = py - p[h + 1];
        const down = -(dx * ux + dy * uy) / len / t.w,
          across = (dx * uy - dy * ux) / len / t.w;
        if (Math.abs(across) < 0.55 && down > -0.12 && down < 1.2) return { t, across, down };
      }
    const t = items.find((_, i) => {
      const o = el.opts[i];
      return (
        x >= o.offsetLeft && x <= o.offsetLeft + o.offsetWidth && y >= o.offsetTop && y <= o.offsetTop + o.offsetHeight
      );
    });
    return t ? { t, label: true } : null;
  }

  function setHot(i) {
    if (i === hot) return;
    el.opts[hot]?.classList.remove("is-hot");
    hot = i;
    el.opts[i]?.classList.add("is-hot");
    el.list.style.cursor = i < 0 ? "" : "pointer";
  }

  function onDown(e) {
    if (e.button || ptr.id !== null) return;
    const [x, y] = local(e);
    dlg.classList.remove("tags-kb");
    el.list.focus({ preventScroll: true });
    Object.assign(ptr, {
      id: e.pointerId,
      x,
      y,
      sx: x,
      sy: y,
      vx: 0,
      vy: 0,
      t: performance.now(),
      drag: false,
      item: null
    });
    aim(x, y);
    try {
      el.list.setPointerCapture(e.pointerId);
    } catch {}
    const hit = pick(x, y);
    if (!hit) return;
    ptr.item = hit.t;
    ptr.hit = hit;
    setHot(hit.t.i);
    if (swarm && !calm && !hit.label) swarm.kick(hit.t, 0, 0, -70, hit.across * 200);
  }

  function onMove(e) {
    if (ptr.id !== null && e.pointerId !== ptr.id) return;
    const [x, y] = local(e),
      now = performance.now(),
      sec = Math.max(4, now - ptr.t) / 1000,
      dx = x - ptr.x,
      dy = y - ptr.y;
    ptr.vx = clamp(dx / sec, -2600, 2600);
    ptr.vy = clamp(dy / sec, -2600, 2600);
    ptr.x = x;
    ptr.y = y;
    ptr.t = now;
    aim(x, y);
    if (ptr.item && !ptr.drag && Math.hypot(x - ptr.sx, y - ptr.sy) > 8) {
      if (swarm && !calm && !ptr.hit.label) {
        ptr.drag = true;
        el.list.classList.add("is-drag");
        const { across, down } = ptr.hit,
          k = clamp(down, 0, 1),
          back = Math.cos(ptr.item.target) < 0 ? -1 : 1; // повёрнут оборотом - углы меняются местами
        ptr.item.grab = {
          wa: 1 - k,
          wb: k * (0.5 - across * back),
          wc: k * (0.5 + across * back),
          to: toScene(x, y, ptr.item.z)
        };
      } else {
        ptr.drag = "no"; // тянуть нечего: просто отменяем нажатие
        ptr.item = null;
      }
    }
    if (ptr.drag === true) return;
    const hit = pick(x, y);
    if (e.pointerType !== "touch" || ptr.drag) setHot(hit ? hit.t.i : -1);
    if (hit && !hit.label && swarm && !calm && !ptr.item && Math.hypot(dx, dy) > 1.5) {
      const px = ptr.vx * 0.085,
        py = -ptr.vy * 0.085,
        power = Math.hypot(px, py);
      swarm.kick(hit.t, px, py * 0.6, -power * 0.35, hit.across * power * 1.3);
    }
  }

  function onUp(e) {
    if (e.pointerId !== ptr.id) return;
    const picked = !ptr.drag && ptr.item;
    release();
    if (picked) choose(picked.i);
    if (e.pointerType === "touch") setHot(-1);
  }
  function onCancel(e) {
    if (e.pointerId !== ptr.id) return;
    release();
    setHot(-1);
  }
  function release() {
    if (ptr.item) ptr.item.grab = null;
    ptr.item = ptr.id = null;
    ptr.drag = false;
    el.list?.classList.remove("is-drag");
  }

  /* ---------- клавиатура и колесо ---------- */
  function setActive(i, quiet) {
    active = i;
    el.list.setAttribute("aria-activedescendant", "tags-o" + i);
    el.opts.forEach((o, n) => o.classList.toggle("is-act", n === i));
    aimAtActive();
    if (quiet) return;
    dlg.classList.add("tags-kb");
    setHot(-1);
    if (swarm && !calm) swarm.kick(items[i], (items[i].seed - 0.5) * 260, 0, -110, 190);
  }

  function rowStep(by) {
    const from = items[active],
      row = from.row + by;
    if (row < 0 || row >= box.counts.length) return active;
    return items.filter(t => t.row === row).sort((a, b) => Math.abs(a.sx - from.sx) - Math.abs(b.sx - from.sx))[0].i;
  }

  function onKey(e) {
    const n = items.length,
      button = e.target.closest("button");
    if (active < 0) active = currentIndex();
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      return close();
    }
    if (e.key === "Tab") {
      const stops = [el.list, ...dlg.querySelectorAll("button:not([hidden], :disabled)")],
        at = stops.indexOf(document.activeElement);
      e.preventDefault();
      stops[(at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && !button) {
      e.preventDefault();
      if (!e.repeat) choose(active);
      return;
    }
    const next = {
      ArrowRight: () => (active + 1) % n,
      ArrowLeft: () => (active - 1 + n) % n,
      ArrowDown: () => rowStep(1),
      ArrowUp: () => rowStep(-1),
      Home: () => 0,
      End: () => n - 1
    }[e.key];
    if (!next) {
      if (e.key === "PageDown" || e.key === "PageUp") e.preventDefault(); // страница под окном не листается
      return;
    }
    e.preventDefault();
    if (button) el.list.focus();
    setActive(next());
  }

  let wheel = 0,
    wheelAt = 0;
  function onWheel(e) {
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt > 250) wheel = 0;
    wheelAt = now;
    wheel += (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 30 : 1);
    if (Math.abs(wheel) < 50) return;
    const by = Math.sign(wheel);
    wheel = 0;
    setActive(((active < 0 ? currentIndex() : active) + by + items.length) % items.length);
  }

  /* ---------- выбор ---------- */
  function choose(i) {
    if (state !== "open") return;
    setActive(i, true);
    const t = items[i];
    if (t.theme.key !== api.current()) {
      shot = pageBackground();
      api.apply(t.theme.key);
    } else if (swarm && !calm) swarm.kick(t, 0, 60, -160, 260);
  }

  api.onTheme((key, prev) => {
    if (!dlg || state === "closed") return;
    showCurrent();
    loadEnv();
    if (shot && !calm) {
      el.prev.style.backgroundImage = shot.image;
      el.prev.style.backgroundPosition = shot.position;
      el.prev.style.backgroundSize = shot.size;
      el.prev.getAnimations().forEach(a => a.cancel());
      el.prev.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "cubic-bezier(.4,0,.3,1)" });
      shot = null;
    }
    const from = items.find(t => t.theme.key === prev),
      to = items.find(t => t.theme.key === key);
    if (from) from.target = 0;
    if (!to) return;
    to.target = Math.PI; // выбранный жетон поворачивается оборотом - там эмаль целая
    to.at = performance.now() + 240;
    if (swarm && !calm) swarm.kick(to, (to.seed - 0.5) * 160, 130, 260, -620);
  });
  addEventListener("zone-background", showLive);

  return {
    open,
    close,
    toggle: () => (state === "open" ? close() : open()),
    preload: () => webgl && loadAssets().catch(() => {})
  };
}
