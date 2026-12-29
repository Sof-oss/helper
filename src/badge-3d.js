/* Награда в объёме: из плоского значка собирается медаль с металлическим кантом, ребром и гравировкой на обороте.
   Вертится пальцем, мышью и стрелками, приближается щипком, колесом и двойным нажатием.
   Свой WebGL без three.js. Грузится из achievements.js при первом открытии окна награды; если WebGL нет,
   крутится сам плоский значок. Кадры рисуются только в движении. */

const N = 256; // сетка, на которой ищем контур и рельеф
const PAD = 12; // поля вокруг картинки на этой сетке
const SPAN = N / (N - 2 * PAD);
const LEVEL = 0.5; // граница медали на размытой маске
const HALF = 0.075; // половина толщины; ширина картинки - 2
const LIP = 0.03; // ширина канта
const EYE = 5.6; // расстояние до камеры
const MAX_PITCH = 1.25;
const MAX_ZOOM = 2.8; // картинка 512 точек, ближе она мылится
const SMALL = 0.475; // радиус картинки в окне награды, доля от меньшей стороны коробки
const REST = [-0.36, 0.13]; // поза покоя: видно и рисунок, и толщину

/* ── Контур и рельеф ── */

function blur(src, r) {
  const tmp = new Float32Array(N * N),
    out = new Float32Array(N * N);
  const w = 2 * r + 1;
  for (let y = 0; y < N; y++) {
    let sum = 0;
    for (let x = -r; x < N; x++) {
      if (x + r < N) sum += src[y * N + x + r];
      if (x - r - 1 >= 0) sum -= src[y * N + x - r - 1];
      if (x >= 0) tmp[y * N + x] = sum / w;
    }
  }
  for (let x = 0; x < N; x++) {
    let sum = 0;
    for (let y = -r; y < N; y++) {
      if (y + r < N) sum += tmp[(y + r) * N + x];
      if (y - r - 1 >= 0) sum -= tmp[(y - r - 1) * N + x];
      if (y >= 0) out[y * N + x] = sum / w;
    }
  }
  return out;
}

/* расстояние до пикселей, где inside = 0, шаг 3-4; outer - что лежит за краем картинки */
function distance(inside, outer = 0) {
  const d = new Float32Array(N * N);
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? outer : d[y * N + x]);
  for (let i = 0; i < N * N; i++) d[i] = inside[i] ? 1e4 : 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
    }
  for (let y = N - 1; y >= 0; y--)
    for (let x = N - 1; x >= 0; x--) {
      const i = y * N + x;
      if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    }
  for (let i = 0; i < N * N; i++) d[i] /= 3;
  return d;
}

/* Маска медали. Фон у значков вырезан неровно: по краю остались тёмные лохмотья, а кое-где съеден сам рисунок.
   Снимаем почти чёрное с кромки, закрываем выемки и дыры, срезаем заусенцы и оставляем самый большой кусок.
   Щиты и многоугольники выпуклые: для них берём оболочку, она выпрямляет рваный край и собирает порванную рамку.
   Золотым наградам оставляем зубцы лаврового венка. */
export function medalMask(px) {
  let m = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) m[i] = px[i * 4 + 3] > 110 ? 1 : 0;
  for (let r = 0; r < 3; r++) {
    const edge = distance(m);
    m = m.map((v, i) => (v && (edge[i] > 1.4 || Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > 56) ? 1 : 0));
  }
  const grow = (a, r) => {
    const d = distance(
      a.map(v => (v ? 0 : 1)),
      1e4
    );
    return a.map((v, i) => (d[i] <= r ? 1 : 0));
  };
  const shrink = (a, r) => {
    const d = distance(a);
    return a.map((v, i) => (d[i] > r ? 1 : 0));
  };
  m = grow(shrink(m, 2), 2);
  const whole = hull(m);
  m = largest(shrink(grow(m, 10), 10), 1);
  /* дыра - пустота, которая не связана с наружным полем */
  const outer = largest(
    m.map(v => (v ? 0 : 1)),
    1,
    0
  );
  m = outer.map(v => (v ? 0 : 1));
  const area = a => a.reduce((s, v) => s + v, 0);
  let red = 0,
    blue = 0;
  for (let i = 0; i < N * N; i++) if (m[i]) ((red += px[i * 4]), (blue += px[i * 4 + 2]));
  const gold = red > blue * 2.1;
  if (!gold || area(m) < area(whole) * 0.95) m = whole;
  return blur(blur(Float32Array.from(grow(shrink(m, 4), 4)), 2), 1);
}

/* выпуклая оболочка точек маски, мелкие крошки не в счёт */
function hull(m) {
  const pts = [];
  const rest = m.slice();
  for (let total = 0, k = 0; k < 12; k++) {
    const part = largest(rest, 1);
    let size = 0;
    for (let i = 0; i < N * N; i++) if (part[i]) ((size += 1), (rest[i] = 0));
    total = total || size;
    if (size < total * 0.004 || !size) break;
    for (let i = 0; i < N * N; i++) if (part[i]) pts.push([i % N, (i / N) | 0]);
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => {
    const h = [];
    for (const p of list) {
      for (; h.length > 1; h.pop()) {
        const a = h[h.length - 2],
          b = h[h.length - 1];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
      }
      h.push(p);
    }
    return h.slice(0, -1);
  };
  const loop = [...half(pts), ...half(pts.reverse())];
  return m.map((_, i) => {
    const x = i % N,
      y = (i / N) | 0;
    return loop.every((a, k) => {
      const b = loop[(k + 1) % loop.length];
      return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0;
    })
      ? 1
      : 0;
  });
}

/* самая большая связная область значения v; from - вернуть область вокруг этой точки */
function largest(m, v, from) {
  const mark = new Uint16Array(N * N);
  let best = 0,
    size = 0,
    id = 0;
  for (let s = from ?? 0; s < (from === undefined ? N * N : from + 1); s++) {
    if (m[s] !== v || mark[s]) continue;
    const queue = [s];
    mark[s] = ++id;
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q],
        x = i % N;
      for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N])
        if (j >= 0 && j < N * N && m[j] === v && !mark[j]) {
          mark[j] = id;
          queue.push(j);
        }
    }
    if (queue.length > size) {
      size = queue.length;
      best = id;
    }
  }
  return Uint8Array.from(mark, x => (x && x === best ? 1 : 0));
}

/* внешний контур маски: марширующие квадраты, самая длинная петля */
export function outline(mask) {
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : mask[y * N + x]);
  const next = new Map();
  const cut = (a, b) => (LEVEL - a) / (b - a || 1e-6);
  for (let y = -1; y < N; y++)
    for (let x = -1; x < N; x++) {
      const a = at(x, y),
        b = at(x + 1, y),
        c = at(x + 1, y + 1),
        d = at(x, y + 1);
      const k = (a > LEVEL ? 8 : 0) | (b > LEVEL ? 4 : 0) | (c > LEVEL ? 2 : 0) | (d > LEVEL ? 1 : 0);
      if (!k || k === 15) continue;
      const T = ["h" + x + "," + y, x + cut(a, b), y],
        R = ["v" + (x + 1) + "," + y, x + 1, y + cut(b, c)],
        B = ["h" + x + "," + (y + 1), x + cut(d, c), y + 1],
        L = ["v" + x + "," + y, x, y + cut(a, d)];
      const add = (p, q) => next.set(p[0], [p, q[0]]);
      /* медаль всегда слева по ходу */
      if (k === 1) add(B, L);
      else if (k === 2) add(R, B);
      else if (k === 3) add(R, L);
      else if (k === 4) add(T, R);
      else if (k === 5) (add(T, L), add(B, R));
      else if (k === 6) add(T, B);
      else if (k === 7) add(T, L);
      else if (k === 8) add(L, T);
      else if (k === 9) add(B, T);
      else if (k === 10) (add(L, B), add(R, T));
      else if (k === 11) add(R, T);
      else if (k === 12) add(L, R);
      else if (k === 13) add(B, R);
      else if (k === 14) add(L, B);
    }
  let best = [];
  while (next.size) {
    const loop = [];
    let key = next.keys().next().value;
    while (next.has(key)) {
      const [p, to] = next.get(key);
      next.delete(key);
      loop.push([p[1], p[2]]);
      key = to;
    }
    if (loop.length > best.length) best = loop;
  }
  return best;
}

/* равный шаг и сглаживание, затем координаты медали: x вправо, y вверх, -1..1 */
export function smoothLoop(loop) {
  const len = [0];
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i],
      b = loop[(i + 1) % loop.length];
    len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = len[loop.length],
    count = Math.max(64, Math.round(total / 1.6));
  let pts = [];
  for (let i = 0, k = 0; i < count; i++) {
    const s = (i / count) * total;
    while (len[k + 1] < s) k++;
    const a = loop[k],
      b = loop[(k + 1) % loop.length],
      t = (s - len[k]) / (len[k + 1] - len[k] || 1);
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  for (let r = 0; r < 5; r++)
    pts = pts.map((p, i) => {
      const a = pts[(i + count - 1) % count],
        b = pts[(i + 1) % count];
      return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
    });
  return pts.map(p => [(((p[0] + 0.5) / N) * 2 - 1) * SPAN, (1 - ((p[1] + 0.5) / N) * 2) * SPAN]);
}

/* ── Сетки: x y z, нормаль, u v ── */

/* кант и ребро: профиль, протянутый вдоль контура */
const PROFILE = [
  [-LIP, HALF - 0.016, -0.8, 0.6],
  [-LIP * 0.72, HALF + 0.006, -0.45, 0.9],
  [-LIP * 0.4, HALF + 0.012, 0, 1],
  [-LIP * 0.12, HALF + 0.004, 0.6, 0.8],
  [0, HALF - 0.012, 1, 0.15],
  [0, HALF - 0.02, 1, 0]
];
function edgeMesh(pts) {
  const rings = [...PROFILE, ...PROFILE.map(([o, z, a, b]) => [o, -z, a, -b]).reverse()];
  const v = [],
    idx = [],
    n = pts.length,
    m = rings.length;
  let along = 0;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n],
      a = pts[(i + n - 2) % n],
      b = pts[(i + 2) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    /* медаль слева по ходу, наружу - вправо */
    const nx = (b[1] - a[1]) / l,
      ny = -(b[0] - a[0]) / l;
    if (i) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    rings.forEach(([o, z, out, up], k) => {
      v.push(p[0] + nx * o, p[1] + ny * o, z, nx * out, ny * out, up, along, k === 5 || k === 6 ? 1 : 0);
      if (i < n && k < m - 1) {
        const q = i * m + k;
        idx.push(q, q + 1, q + m, q + 1, q + m + 1, q + m);
      }
    });
  }
  return { v: new Float32Array(v), idx: new Uint16Array(idx) };
}

/* лицо и оборот: сетка по картинке, лишнее вне контура отрежет шейдер */
function faceMesh(mask, height) {
  const G = 72,
    v = [],
    idx = [];
  const cell = (N - 2 * PAD) / G; // точек маски на клетку
  const side = height ? 1 : -1;
  for (let y = 0; y <= G; y++)
    for (let x = 0; x <= G; x++) {
      const i = Math.round(PAD + y * cell) * N + Math.round(PAD + x * cell);
      const z = height ? HALF - 0.014 + height[i] : -(HALF - 0.01);
      v.push((x / G) * 2 - 1, 1 - (y / G) * 2, z, 0, 0, side, x / G, y / G);
    }
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      let on = false;
      for (let b = 0; b <= cell + 1 && !on; b++)
        for (let a = 0; a <= cell + 1 && !on; a++)
          on = mask[Math.round(PAD + y * cell + b) * N + Math.round(PAD + x * cell + a)] > 0.3;
      if (!on) continue;
      const q = y * (G + 1) + x,
        r = q + G + 1;
      if (side > 0) idx.push(q, r, q + 1, q + 1, r, r + 1);
      else idx.push(q, q + 1, r, q + 1, r + 1, r);
    }
  return { v: new Float32Array(v), idx: new Uint16Array(idx) };
}

const canvasOf = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* всё, что получаем из картинки значка */
function readBadge(img) {
  const small = canvasOf(N, N).getContext("2d", { willReadFrequently: true });
  small.drawImage(img, PAD, PAD, N - 2 * PAD, N - 2 * PAD);
  const px = small.getImageData(0, 0, N, N).data;
  const mask = medalMask(px);
  const inside = mask.map(v => (v > LEVEL ? 1 : 0));
  const dist = distance(inside);

  /* металл канта и оборота берём с рамки значка: светлая половина её точек */
  const rim = [];
  const lum = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const a = px[i * 4 + 3] / 255;
    lum[i] = ((px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255) * a;
    if (dist[i] > 3 && dist[i] < 14) rim.push(i);
  }
  rim.sort((a, b) => lum[b] - lum[a]);
  const light = rim.slice(rim.length >> 5, rim.length >> 1);
  const metal = [0, 1, 2].map(c => light.reduce((s, i) => s + px[i * 4 + c], 0) / (light.length || 1) / 255);
  const top = Math.max(...metal, 0.01),
    mean = (metal[0] + metal[1] + metal[2]) / 3;
  /* золото держим сочным, остальное приглушаем: сталь серее, эмаль и медь темнее */
  const sat = 1 - Math.min(...metal) / top,
    [shine, tone] = sat > 0.6 && metal[0] > metal[2] ? [0.8, 1.1] : sat < 0.36 ? [0.64, 0.55] : [0.6, 0.85];
  const metalColor = metal.map(c => (shine * (mean + (c - mean) * tone)) / top);

  /* рисунок лежит чуть глубже рамки, светлое выступает: при повороте детали смещаются */
  const soft = blur(blur(lum, 3), 3);
  const height = new Float32Array(N * N);
  const map = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const inner = step(12, 30, dist[i]);
    height[i] = step(4, 9, dist[i]) * (soft[i] * 0.05 - inner * 0.035);
    map[i * 4] = soft[i] * 255;
    map[i * 4 + 1] = Math.min(255, dist[i] * 4);
    map[i * 4 + 2] = (1 - inner * 0.62) * 255;
    map[i * 4 + 3] = mask[i] * 255;
  }
  /* под прозрачными местами рисунка - тёмный металл */
  const face = canvasOf(512, 512),
    g = face.getContext("2d");
  g.fillStyle = "rgb(" + metalColor.map(c => Math.round(c * 90)).join(",") + ")";
  g.fillRect(0, 0, 512, 512);
  g.drawImage(img, 0, 0, 512, 512);
  const pts = smoothLoop(outline(mask));
  return { face, map, metalColor, pts, edge: edgeMesh(pts), front: faceMesh(mask, height), back: faceMesh(mask) };
}

/* ── Оборот: карта высот (светлее - выше) с гравировкой ── */

function wrap(g, text, max, size, weight) {
  for (; size > 40; size -= 4) {
    g.font = weight + " " + size + 'px "Oswald", sans-serif';
    const lines = [];
    for (const word of text.split(" ")) {
      const last = lines[lines.length - 1];
      if (last && g.measureText(last + " " + word).width <= max) lines[lines.length - 1] = last + " " + word;
      else lines.push(word);
    }
    if (lines.length <= 3 && lines.every(l => g.measureText(l).width <= max)) return { lines, size };
  }
  return { lines: [text], size };
}

function backTexture(pts, info) {
  const S = 1024,
    c = canvasOf(S, S),
    g = c.getContext("2d");
  g.fillStyle = "#a8a8a8";
  g.fillRect(0, 0, S, S);
  /* следы шлифовки. Случайность своя, чтобы оборот не менялся от открытия к открытию */
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < S; y += 1 + rnd() * 2) {
    g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.07)";
    g.fillRect(0, y, S, 0.8 + rnd() * 1.6);
  }
  /* оборот видят сзади: рисуем зеркально */
  g.translate(S, 0);
  g.scale(-1, 1);
  const line = (k, width, color) => {
    let cx = 0,
      cy = 0;
    for (const p of pts) ((cx += p[0] / pts.length), (cy += p[1] / pts.length));
    g.beginPath();
    pts.forEach((p, i) => {
      const x = ((cx + (p[0] - cx) * k + 1) / 2) * S,
        y = ((1 - (cy + (p[1] - cy) * k)) / 2) * S;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.closePath();
    g.lineWidth = width;
    g.lineJoin = "round";
    g.strokeStyle = color;
    g.stroke();
  };
  line(0.87, 9, "#5c5c5c");
  line(0.835, 3, "#6a6a6a");

  const ys = pts.map(p => p[1]),
    mid = ((1 - (Math.max(...ys) + Math.min(...ys)) / 2) / 2) * S;
  const ink = "#343434";
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.textAlign = "center";
  g.textBaseline = "middle";

  /* знак радиации над названием */
  const ey = mid - 226;
  g.beginPath();
  g.arc(S / 2, ey, 13, 0, 7);
  g.fill();
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / 3 + Math.PI;
    g.beginPath();
    g.arc(S / 2, ey, 66, a - Math.PI / 6, a + Math.PI / 6);
    g.arc(S / 2, ey, 22, a + Math.PI / 6, a - Math.PI / 6, true);
    g.fill();
  }
  g.lineWidth = 5;
  g.beginPath();
  g.arc(S / 2, ey, 80, 0, 7);
  g.stroke();

  const { lines, size } = wrap(g, info.name.toUpperCase(), 620, 84, 600);
  let y = mid - 40 - ((lines.length - 1) * size * 1.12) / 2 + (lines.length > 2 ? 26 : 0);
  for (const l of lines) {
    g.fillText(l, S / 2, y);
    y += size * 1.12;
  }
  y += 6 - size * 0.3;
  g.fillRect(S / 2 - 90, y, 180, 4);
  g.font = '500 44px "Oswald", sans-serif';
  y += 48;
  for (const l of info.lines) {
    let s = 44;
    while (s > 26 && g.measureText(l).width > 470) g.font = "500 " + --s + 'px "Oswald", sans-serif';
    g.fillText(l, S / 2, y);
    y += 58;
    g.font = '500 40px "Oswald", sans-serif';
  }
  return c;
}

/* ── Шейдеры ── */

const VERT = `
attribute vec3 aP; attribute vec3 aN; attribute vec2 aU;
uniform mat3 uR; uniform vec4 uView;
varying vec3 vP; varying vec3 vN; varying vec3 vO; varying vec2 vU;
void main(){
  vec3 p=uR*aP; float w=${EYE.toFixed(1)}-p.z;
  vP=p; vN=uR*aN; vO=aN; vU=aU;
  gl_Position=vec4(p.xy*uView.xy+uView.zw*w,(w-${EYE.toFixed(1)})*.5,w);
}`;
const FRAG = `
precision highp float;
uniform sampler2D uImg,uMap,uBack; uniform mat3 uR; uniform vec3 uMetal; uniform float uKind,uMute; uniform vec2 uLight;
varying vec3 vP; varying vec3 vN; varying vec3 vO; varying vec2 vU;
/* студия вокруг медали: тёмный зал, большой софтбокс сверху слева, холодная полоса справа, тёплый отсвет снизу */
vec3 studio(vec3 d){
  d=normalize(d+vec3(uLight,0.));
  float up=d.y*.5+.5;
  vec3 c=mix(vec3(.07,.075,.09),vec3(.4,.45,.52),up*up)+vec3(.24,.23,.21)*smoothstep(.3,1.,d.z);
  c+=vec3(2.3,2.15,1.9)*smoothstep(.78,.97,dot(d,vec3(-.46,.62,.635)));
  c+=vec3(.6,.8,1.05)*smoothstep(.2,.04,abs(d.x-.66))*smoothstep(-.75,.2,d.y);
  c+=vec3(.75,.48,.24)*smoothstep(.3,.02,abs(d.y+.62))*.8;
  return c;
}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){
  vec3 V=normalize(vec3(0.,0.,${EYE.toFixed(1)})-vP),N,alb; float metal,ao=1.;
  vec2 q=(vU-.5)/${SPAN.toFixed(5)}+.5; // место на карте рельефа: она шире картинки на поля
  if(uKind<.5){
    vec4 m=texture2D(uMap,q);
    if(m.a<${(LEVEL + 0.06).toFixed(2)})discard;
    vec3 t=texture2D(uImg,vU).rgb; alb=t*t; metal=m.b;
    vec2 e=vec2(1./400.,0.),f=vec2(1./${N}.,0.);
    vec2 g=vec2(lum(texture2D(uImg,vU+e.xy).rgb)-lum(texture2D(uImg,vU-e.xy).rgb),
                lum(texture2D(uImg,vU+e.yx).rgb)-lum(texture2D(uImg,vU-e.yx).rgb))*.55
          +vec2(texture2D(uMap,q+f.xy).r-texture2D(uMap,q-f.xy).r,
                texture2D(uMap,q+f.yx).r-texture2D(uMap,q-f.yx).r)*2.6;
    N=uR*normalize(vec3(-g.x,g.y,1.));
    alb=mix(alb*.35,alb,smoothstep(6.,26.,m.g*255.));
  }else if(uKind<1.5){
    N=vN; alb=uMetal*uMetal; metal=1.;
    /* рубчатое ребро, как у монеты */
    if(vU.y>.5){vec3 s=uR*normalize(cross(vec3(0.,0.,1.),vO));float r=sin(vU.x*130.);N+=s*r*.42;ao=.72+.28*r;}
  }else{
    if(texture2D(uMap,q).a<${(LEVEL + 0.06).toFixed(2)})discard;
    vec2 e=vec2(1./900.,0.);
    float h=texture2D(uBack,vU).r;
    vec2 g=vec2(texture2D(uBack,vU+e.xy).r-texture2D(uBack,vU-e.xy).r,texture2D(uBack,vU+e.yx).r-texture2D(uBack,vU-e.yx).r)*1.5;
    N=uR*normalize(vec3(-g.x,g.y,-1.));
    alb=uMetal*uMetal*.8; metal=.92; ao=smoothstep(.12,.66,h)*.9+.1;
  }
  N=normalize(N);
  float nv=max(dot(N,V),0.),fr=pow(1.-nv,5.);
  float key=max(dot(N,normalize(vec3(-.38,.5,.78))),0.);
  vec3 spec=studio(reflect(-V,N));
  vec3 tint=mix(vec3(.05),alb*1.25+.03,metal);
  vec3 c;
  if(uKind<.5) c=alb*(.5+.66*key)+spec*(tint*.5+fr*.35);
  else c=alb*(.16+.3*key)+spec*(tint+fr*.5);
  c*=ao;
  c=mix(c,vec3(lum(c))*.6,uMute);
  c=c/(1.+max(c-.75,0.)*.55);
  gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),1.);
}`;

function makeGl(canvas) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG]
  ]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    gl.attachShader(prog, sh);
  }
  ["aP", "aN", "aU"].forEach((name, i) => gl.bindAttribLocation(prog, i, name));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const u = {};
  for (const name of ["uR", "uView", "uImg", "uMap", "uBack", "uMetal", "uKind", "uMute", "uLight"])
    u[name] = gl.getUniformLocation(prog, name);
  gl.uniform1i(u.uImg, 0);
  gl.uniform1i(u.uMap, 1);
  gl.uniform1i(u.uBack, 2);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const tex = [0, 1, 2].map(unit => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit === 1 ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    if (aniso && unit !== 1) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  });
  const mesh = ["front", "edge", "back"].map(() => ({ v: gl.createBuffer(), i: gl.createBuffer(), n: 0 }));

  return {
    load(b, back) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex[0]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, b.face);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, b.map);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, back);
      gl.generateMipmap(gl.TEXTURE_2D);
      [b.front, b.edge, b.back].forEach((m, k) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh[k].v);
        gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh[k].i);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
        mesh[k].n = m.idx.length;
      });
      gl.uniform3fv(u.uMetal, b.metalColor);
    },
    /* s - точек экрана на единицу медали, ox, oy - сдвиг центра в точках */
    draw(w, h, dpr, yaw, pitch, s, ox, oy, mute, light) {
      const W = Math.round(w * dpr),
        H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const a = Math.cos(yaw),
        b = Math.sin(yaw),
        c = Math.cos(pitch),
        d = Math.sin(pitch);
      gl.uniformMatrix3fv(u.uR, false, [a, d * b, -c * b, 0, c, d, b, -d * a, c * a]);
      gl.uniform4f(u.uView, (2 * s * EYE) / w, (2 * s * EYE) / h, (2 * ox) / w, (-2 * oy) / h);
      gl.uniform1f(u.uMute, mute);
      gl.uniform2f(u.uLight, light[0], light[1]);
      mesh.forEach((m, k) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
        for (const [i, size, at] of [
          [0, 3, 0],
          [1, 3, 12],
          [2, 2, 24]
        ]) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, at);
        }
        gl.uniform1f(u.uKind, k);
        gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
      });
    }
  };
}

/* ── Управление ── */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 4);

/* stage - коробка со значком <img>. Возвращает:
   show({ img, name, lines, mute }) - показать награду, img уже загружен;
   resize(from) - коробка сменила размер, from - прежний getBoundingClientRect: медаль плавно перелетает на новое место;
   flip(), reset(), key(event) -> true, если клавиша пригодилась; stop() - окно закрыли. */
export function mountBadge(stage, { onTap } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.className = "achm-gl";
  canvas.setAttribute("aria-hidden", "true");
  let gl = null;
  try {
    gl = makeGl(canvas);
  } catch {
    gl = null;
  }
  if (gl) stage.prepend(canvas); // под подписью и кнопками

  let img = null,
    mute = 0,
    box = null,
    raf = 0,
    last = 0,
    first = true,
    shown = 0,
    idle = 0; // секунд покачивания осталось
  let yaw = 0,
    pitch = 0,
    vy = 0,
    vp = 0,
    zoom = 1,
    panX = 0,
    panY = 0;
  let move = null; // { t, dur, from: [...], to: [...] } - плавный переход к позе
  let fly = null; // { t, s, x, y } - перелёт при смене размера коробки
  const light = [0, 0],
    aim = [0, 0];

  const big = () => stage.classList.contains("is-big");
  const fit = b => (big() ? Math.min(b.width * 0.54, b.height * 0.42) : Math.min(b.width, b.height) * SMALL);
  /* в окне под медалью стоят подсказка и кнопки, в крупном виде - название: центр чуть выше середины */
  const lift = b => -b.height * (big() ? 0.035 : 0.05);
  const measure = () => (box = stage.getBoundingClientRect());

  function paint(sway) {
    let s = fit(box) * zoom,
      ox = panX,
      oy = panY + lift(box);
    if (fly) {
      const k = 1 - ease(fly.t);
      s *= 1 + (fly.s - 1) * k;
      ox += fly.x * k;
      oy += fly.y * k;
    }
    const y = yaw + sway;
    if (gl) gl.draw(box.width, box.height, Math.min(devicePixelRatio || 1, 2), y, pitch, s, ox, oy, mute, light);
    else if (img) {
      const k = (s * 2) / (img.offsetWidth || 1);
      img.style.transform = `translate(${ox}px,${oy}px) perspective(900px) scale(${k}) rotateX(${-pitch}rad) rotateY(${y}rad)`;
      img.style.filter = Math.cos(y) < 0 ? "brightness(.3) saturate(.6)" : "";
    }
  }

  function tick(now) {
    raf = 0;
    if (!box || !box.width) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    let busy = drag.size > 0;
    if (move) {
      move.t = Math.min(1, move.t + dt / move.dur);
      const k = ease(move.t),
        at = i => move.from[i] + (move.to[i] - move.from[i]) * k;
      yaw = at(0);
      pitch = at(1);
      zoom = at(2);
      panX = at(3);
      panY = at(4);
      if (move.t === 1) move = null;
      busy = true;
    } else if (!drag.size && Math.abs(vy) + Math.abs(vp) > 0.02) {
      yaw += vy * dt;
      pitch = clamp(pitch + vp * dt, -MAX_PITCH, MAX_PITCH);
      const k = Math.exp(-dt * 2.4);
      vy *= k;
      vp *= k;
      busy = true;
    }
    if (fly) {
      fly.t += dt / 0.55;
      if (fly.t >= 1) fly = null;
      busy = true;
    }
    for (const i of [0, 1])
      if (Math.abs(aim[i] - light[i]) > 0.002) {
        light[i] += (aim[i] - light[i]) * Math.min(1, dt * 7);
        busy = true;
      }
    let sway = 0;
    if (idle > 0 && !move) {
      idle -= dt;
      sway = Math.sin((IDLE - idle) * 0.9) * 0.16 * Math.min(1, idle / 2);
      busy = true;
    }
    paint(sway);
    if (busy) raf = requestAnimationFrame(tick);
    else last = 0;
  }
  const IDLE = 14;
  const wake = () => {
    if (!raf && img) raf = requestAnimationFrame(tick);
  };
  /* человек взялся сам: покачивание прекращаем с того же места */
  function takeOver() {
    if (idle > 0 && !move) yaw += Math.sin((IDLE - idle) * 0.9) * 0.16 * Math.min(1, idle / 2);
    idle = 0;
    move = null;
    vy = vp = 0;
    stage.classList.add("is-touched");
  }
  function go(to, dur) {
    vy = vp = 0;
    if (reduce.matches) {
      [yaw, pitch, zoom, panX, panY] = to;
      move = null;
    } else move = { t: 0, dur, from: [yaw, pitch, zoom, panX, panY], to };
    wake();
  }
  /* ближайший к текущему поворот на ту же сторону */
  const near = angle => angle + Math.round((yaw - angle) / (2 * Math.PI)) * 2 * Math.PI;
  function limitPan() {
    const m = fit(box) * Math.max(0, zoom - 1);
    panX = clamp(panX, -m, m);
    panY = clamp(panY, -m, m);
  }
  /* приблизить так, чтобы точка под пальцем осталась на месте */
  function zoomAt(z, x, y) {
    z = clamp(z, 1, MAX_ZOOM);
    const cx = x - box.left - box.width / 2,
      cy = y - box.top - box.height / 2 - lift(box),
      k = z / zoom;
    panX = cx - (cx - panX) * k;
    panY = cy - (cy - panY) * k;
    zoom = z;
    limitPan();
  }

  /* пальцы: один вертит, два приближают и двигают */
  const drag = new Map();
  let path = 0,
    downAt = 0,
    tapAt = 0,
    lastMove = 0;
  const pair = () => {
    const [a, b] = [...drag.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  stage.addEventListener("pointerdown", e => {
    if (e.target.closest("button") || (e.pointerType === "mouse" && e.button) || drag.size > 1 || !img) return;
    takeOver();
    measure();
    if (!drag.size) {
      path = 0;
      downAt = e.timeStamp;
    } else path = 99;
    drag.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("is-held");
    wake();
  });
  stage.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse" && box && !reduce.matches) {
      aim[0] = ((e.clientX - box.left) / box.width - 0.5) * -0.5;
      aim[1] = ((e.clientY - box.top) / box.height - 0.5) * 0.4;
      wake();
    }
    const p = drag.get(e.pointerId);
    if (!p) return;
    const before = drag.size > 1 ? pair() : null;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (before) {
      const after = pair();
      zoomAt((zoom * after.d) / before.d, after.x, after.y);
      panX += after.x - before.x;
      panY += after.y - before.y;
      limitPan();
      return;
    }
    path += Math.abs(dx) + Math.abs(dy);
    /* палец прошёл радиус медали - она повернулась примерно на четверть оборота */
    const k = 1.35 / (fit(box) * Math.sqrt(zoom)),
      dt = Math.max(0.008, (e.timeStamp - lastMove) / 1000);
    lastMove = e.timeStamp;
    yaw += dx * k;
    pitch = clamp(pitch + dy * k, -MAX_PITCH, MAX_PITCH);
    vy = vy * 0.6 + clamp((dx * k) / dt, -14, 14) * 0.4;
    vp = vp * 0.6 + clamp((dy * k) / dt, -9, 9) * 0.4;
  });
  function release(e) {
    if (!drag.delete(e.pointerId)) return;
    if (!drag.size) stage.classList.remove("is-held");
    if (reduce.matches || e.timeStamp - lastMove > 90) vy = vp = 0;
    if (e.type === "pointerup" && !drag.size && path < 8 && e.timeStamp - downAt < 350) {
      vy = vp = 0;
      const twice = e.timeStamp - tapAt < 320;
      tapAt = twice ? 0 : e.timeStamp;
      if (!big()) onTap?.();
      else if (twice) {
        const at = [zoom, panX, panY];
        if (zoom < 1.2) zoomAt(2.4, e.clientX, e.clientY);
        else [zoom, panX, panY] = [1, 0, 0];
        const to = [yaw, pitch, zoom, panX, panY];
        [zoom, panX, panY] = at;
        go(to, 0.45);
      }
    }
    wake();
  }
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("pointerleave", () => {
    aim[0] = aim[1] = 0;
    wake();
  });
  /* колесо приближает только в большом виде: в окне награды оно листает окно */
  stage.addEventListener(
    "wheel",
    e => {
      if (!img || (!big() && !e.ctrlKey)) return;
      e.preventDefault();
      takeOver();
      measure();
      zoomAt(zoom * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * 0.0032), e.clientX, e.clientY);
      wake();
    },
    { passive: false }
  );
  if (gl)
    canvas.addEventListener("webglcontextlost", () => {
      gl = null;
      canvas.remove();
      stage.classList.remove("is-live");
      wake();
    });
  const watch = new ResizeObserver(() => {
    if (!img) return;
    measure();
    limitPan();
    if (box.width) paint(0);
    wake();
  });
  watch.observe(stage);

  return {
    async show(next) {
      const turn = ++shown;
      await Promise.all([
        next.img.decode(),
        gl && document.fonts?.load('600 40px "Oswald"', next.name).catch(() => {})
      ]);
      if (turn !== shown || !next.img.isConnected) return; // успели перелистнуть или закрыть
      if (img && !gl) img.style.transform = img.style.filter = "";
      if (gl) {
        const b = readBadge(next.img);
        gl.load(b, backTexture(b.pts, next));
      }
      img = next.img;
      mute = next.mute ? 0.72 : 0;
      measure();
      zoom = 1;
      panX = panY = vy = vp = 0;
      fly = null;
      drag.clear();
      /* при первом открытии - полный оборот, чтобы было видно и оборот, дальше - короткий поворот */
      yaw = first ? 0.001 - 2 * Math.PI : REST[0] - 1.1;
      pitch = first ? 0 : REST[1];
      idle = reduce.matches ? 0 : IDLE;
      go([REST[0], REST[1], 1, 0, 0], first ? 1.7 : 0.9);
      first = false;
      paint(0);
      stage.classList.add(gl ? "is-live" : "is-flat");
    },
    resize(from) {
      const to = measure();
      if (!img || !to.width) return;
      if (zoom !== 1 || panX || panY) go([yaw, pitch, 1, 0, 0], 0.4);
      /* обратно в окно медаль просто садится на место: за краями маленького холста перелёта не видно */
      if (from && from.width > to.width) fly = reduce.matches ? null : { t: 0, s: 1.14, x: 0, y: 0 };
      else if (from && !reduce.matches) {
        const now = fit(to);
        fly = {
          t: 0,
          s: (Math.min(from.width, from.height) * SMALL) / now,
          x: from.left + from.width / 2 - to.left - to.width / 2,
          y: from.top + from.height * 0.45 - to.top - to.height / 2 - lift(to)
        };
      }
      paint(0);
      wake();
    },
    flip() {
      takeOver();
      const back = Math.cos(yaw) < 0;
      go([near(back ? REST[0] : Math.PI + 0.3), REST[1], zoom, panX, panY], 0.9);
    },
    reset() {
      takeOver();
      go([near(REST[0]), REST[1], 1, 0, 0], 0.6);
    },
    key(e) {
      const turn = { ArrowLeft: [-0.45, 0], ArrowRight: [0.45, 0], ArrowUp: [0, -0.3], ArrowDown: [0, 0.3] }[e.key];
      const scale = { "+": 1.35, "=": 1.35, "-": 1 / 1.35, _: 1 / 1.35 }[e.key];
      if (!img || (!turn && !scale && e.key !== "0")) return false;
      if (e.key === "0") {
        this.reset();
        return true;
      }
      const to = move ? move.to : [yaw, pitch, zoom, panX, panY];
      takeOver();
      if (turn) go([to[0] + turn[0], clamp(to[1] + turn[1], -MAX_PITCH, MAX_PITCH), to[2], to[3], to[4]], 0.45);
      else {
        const z = clamp(to[2] * scale, 1, MAX_ZOOM);
        go([to[0], to[1], z, (to[3] * z) / to[2], (to[4] * z) / to[2]], 0.35);
      }
      return true;
    },
    stop() {
      shown++;
      cancelAnimationFrame(raf);
      raf = last = 0;
      drag.clear();
      move = fly = null;
      idle = 0;
      if (img) img.style.transform = img.style.filter = "";
      img = null;
      stage.classList.remove("is-live", "is-flat", "is-held", "is-touched");
    }
  };
}
