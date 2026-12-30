/* Окно тем «Жетоны»: физика цепочек и жетонов (Верле). Без DOM и three.js.
   У каждого жетона 9 точек: 0-6 - цепочка (6 держит отверстие), 7 и 8 - нижние углы. */
const STEP = 1 / 120;
const GRAVITY = 2600;
const LINKS = 6;
const POINTS = 9;
const HANG = LINKS * 3; // смещение точки отверстия в массиве координат
const LEFT = HANG + 3;
const RIGHT = HANG + 6;

/* Держит точки a и b на расстоянии len. rope - только не даёт растянуться. Вернёт true, если пришлось подвинуть. */
function constrain(p, a, b, len, massA, massB, rope) {
  const x = p[b] - p[a],
    y = p[b + 1] - p[a + 1],
    z = p[b + 2] - p[a + 2];
  const dist = Math.sqrt(x * x + y * y + z * z) || 1e-6;
  if (rope && dist <= len) return false;
  const k = (dist - len) / dist / (massA + massB),
    ka = k * massA,
    kb = k * massB;
  p[a] += x * ka;
  p[a + 1] += y * ka;
  p[a + 2] += z * ka;
  p[b] -= x * kb;
  p[b + 1] -= y * kb;
  p[b + 2] -= z * kb;
  return true;
}

export class TagSwarm {
  constructor(items) {
    this.items = items;
    this.acc = 0;
    this.time = 0;
    this.lift = 0;
    this.liftV = 0;
    this.lifting = false;
    this.wind = 1;
    for (const t of items) {
      t.p = new Float64Array(POINTS * 3);
      t.q = new Float64Array(POINTS * 3);
      t.target = t.target || 0;
      t.wait = 0;
      t.taut = false;
      t.fz = 0;
      t.fzT = 0;
      t.rise = 0;
      t.grab = null;
      this.rest(t);
    }
    this.link();
  }

  /* соседи по ряду: только они могут столкнуться */
  link() {
    this.pairs = [];
    const list = [...this.items].sort((a, b) => a.row - b.row || a.x - b.x);
    for (let i = 1; i < list.length; i++) if (list[i].row === list[i - 1].row) this.pairs.push([list[i - 1], list[i]]);
  }

  /* сразу в покое, без падения */
  rest(t) {
    const { p, q } = t,
      cos = Math.cos(t.target),
      sin = Math.sin(t.target);
    for (let i = 0; i <= LINKS; i++) {
      p[i * 3] = t.x;
      p[i * 3 + 1] = t.top + t.rise - (t.len * i) / LINKS;
      p[i * 3 + 2] = t.z;
    }
    for (const side of [0, 1]) {
      const at = LEFT + side * 3,
        half = (side ? 0.5 : -0.5) * t.w;
      p[at] = t.x + half * cos;
      p[at + 1] = t.top + t.rise - t.len - t.w;
      p[at + 2] = t.z - half * sin;
    }
    q.set(p);
    t.taut = true;
    t.wait = 0;
  }

  /* жетоны падают из-под шапки и повисают на цепочках */
  drop(rnd = Math.random) {
    this.lift = this.liftV = 0;
    this.lifting = false;
    for (const t of this.items) {
      const { p, q } = t,
        up = t.w * 1.35,
        vx = (rnd() - 0.5) * 4 * t.w,
        vz = (rnd() - 0.5) * 2.4 * t.w,
        spin = (rnd() - 0.5) * 3.4 * t.w;
      this.rest(t);
      for (let i = 0; i <= LINKS; i++) {
        const k = i / LINKS;
        p[i * 3] = t.x + (rnd() - 0.5) * 6 * k;
        p[i * 3 + 1] = t.top + up * k;
      }
      p[LEFT + 1] = p[RIGHT + 1] = t.top + up - t.w;
      q.set(p);
      for (let i = 1; i < POINTS; i++) {
        const k = Math.min(1, i / LINKS);
        q[i * 3] -= vx * k * STEP;
        q[i * 3 + 1] += 500 * k * STEP;
        q[i * 3 + 2] -= vz * k * STEP;
      }
      q[LEFT + 2] -= spin * STEP;
      q[RIGHT + 2] += spin * STEP;
      t.taut = false;
      t.wait = rnd() * 0.13 + t.row * 0.035;
    }
  }

  kick(t, vx, vy, vz, spin = 0) {
    const { q } = t;
    t.wait = 0;
    for (let at = HANG; at <= RIGHT; at += 3) {
      q[at] -= vx * STEP;
      q[at + 1] -= vy * STEP;
      q[at + 2] -= vz * STEP;
    }
    q[LEFT + 2] += spin * STEP;
    q[RIGHT + 2] -= spin * STEP;
  }

  advance(dt) {
    this.acc = Math.min(this.acc + dt, STEP * 6);
    for (; this.acc >= STEP; this.acc -= STEP) this.step();
  }

  step() {
    this.time += STEP;
    if (this.lifting) {
      this.liftV += 5200 * STEP;
      this.lift += this.liftV * STEP;
    } else if (this.lift > 0) {
      this.lift *= Math.exp(-14 * STEP);
      this.liftV = 0;
      if (this.lift < 0.3) this.lift = 0;
    }
    for (const t of this.items) this.stepTag(t, STEP);
    for (const [a, b] of this.pairs) this.collide(a, b);
  }

  stepTag(t, dt) {
    if (t.wait > 0) {
      t.wait -= dt;
      return;
    }
    const { p, q } = t,
      w = t.w;
    const damp = Math.exp(-(t.grab ? 3 : 0.78) * dt);
    t.fz += (t.fzT - t.fz) * (1 - Math.exp(-7 * dt));
    const fall = GRAVITY * dt * dt;
    const windX = Math.sin(this.time * 0.9 + t.seed * 9) * 26 * this.wind * dt * dt;
    const windZ = Math.sin(this.time * 1.27 + t.seed * 23) * 34 * this.wind * dt * dt;
    for (let i = 1; i < POINTS; i++) {
      const at = i * 3,
        k = i > LINKS ? 1 : 0.3;
      const vx = (p[at] - q[at]) * damp,
        vy = (p[at + 1] - q[at + 1]) * damp,
        vz = (p[at + 2] - q[at + 2]) * damp;
      q[at] = p[at];
      q[at + 1] = p[at + 1];
      q[at + 2] = p[at + 2];
      p[at] += vx + windX * k;
      p[at + 1] += vy - fall;
      p[at + 2] += vz + windZ * k;
    }

    /* жетон сам доворачивается к нужной стороне: лицом или оборотом */
    const dx = p[RIGHT] - p[LEFT],
      dz = p[RIGHT + 2] - p[LEFT + 2],
      d = Math.hypot(dx, dz) || 1;
    const nx = -dz / d,
      nz = dx / d;
    let turn = t.target - Math.atan2(-dz, dx);
    turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
    if (Math.abs(turn) > 3) turn = Math.abs(turn);
    const spin =
      (p[RIGHT] - q[RIGHT] - (p[LEFT] - q[LEFT])) * nx +
      (p[RIGHT + 2] - q[RIGHT + 2] - (p[LEFT + 2] - q[LEFT + 2])) * nz;
    const twist =
      (-46 * Math.sin(Math.max(-1.5, Math.min(1.5, turn * 0.75))) * w * 1.3 * dt * dt - spin * 3.1 * dt) * 0.5;
    p[RIGHT] += nx * twist;
    p[RIGHT + 2] += nz * twist;
    p[LEFT] -= nx * twist;
    p[LEFT + 2] -= nz * twist;

    if (t.grab) this.pull(t);
    p[0] = q[0] = t.x;
    p[1] = q[1] = t.top + this.lift + t.rise;
    p[2] = q[2] = t.z + t.fz;

    const link = t.len / LINKS,
      side = Math.hypot(1, 0.5) * w;
    for (let n = 0; n < 7; n++) {
      for (let i = 1; i <= LINKS; i++)
        constrain(p, (i - 1) * 3, i * 3, link, i === 1 ? 0 : 1, i === LINKS ? 0.12 : 1, true);
      if (constrain(p, 0, HANG, t.len, 0, 1, true)) t.taut = true;
      constrain(p, HANG, LEFT, side, 1, 1);
      constrain(p, HANG, RIGHT, side, 1, 1);
      constrain(p, LEFT, RIGHT, w, 1, 1);
    }
  }

  /* тянем жетон за точку, за которую его взяли */
  pull({ p, grab }) {
    for (let i = 0; i < 3; i++) {
      const now = p[HANG + i] * grab.wa + p[LEFT + i] * grab.wb + p[RIGHT + i] * grab.wc;
      const move = (grab.to[i] - now) * 0.16;
      p[HANG + i] += move;
      p[LEFT + i] += move;
      p[RIGHT + i] += move;
    }
  }

  collide(ta, tb) {
    if (ta.wait > 0 || tb.wait > 0) return;
    const a = ta.p,
      b = tb.p;
    const depth = (a[HANG + 2] + a[LEFT + 2] + a[RIGHT + 2] - b[HANG + 2] - b[LEFT + 2] - b[RIGHT + 2]) / 3;
    if (Math.abs(depth) > ta.w * 0.34) return;
    const along = (p, k, axis) => p[HANG + axis] * (1 - k) + ((p[LEFT + axis] + p[RIGHT + axis]) * k) / 2;
    for (const ka of [0.38, 0.74])
      for (const kb of [0.38, 0.74]) {
        const dx = along(b, kb, 0) - along(a, ka, 0),
          dy = along(b, kb, 1) - along(a, ka, 1);
        const dist = Math.hypot(dx, dy) || 1,
          over = ta.w - dist;
        if (over <= 0) continue;
        const mx = (dx / dist) * over * 0.5,
          my = (dy / dist) * over * 0.5,
          spin = Math.min(over, 6) * 0.16;
        for (let at = HANG; at <= RIGHT; at += 3) {
          a[at] -= mx;
          a[at + 1] -= my;
          b[at] += mx;
          b[at + 1] += my;
        }
        a[RIGHT + 2] -= spin;
        a[LEFT + 2] += spin;
        b[LEFT + 2] -= spin;
        b[RIGHT + 2] += spin;
      }
  }
}
