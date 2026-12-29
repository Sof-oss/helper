/* Ядро калькулятора без DOM: данные снаряжения, формулы базового урона, уровень и ссылка на билд. */
import { TALENTS } from "../talents.js";
import { SETS, ITEMS } from "./gear-data.js";
import { BASE_DAMAGE_LEVEL0, ARENA_COEF_PERCENT, BASE_CRIT_DAMAGE } from "./arena-data.js";

export { SETS, ITEMS, BASE_CRIT_DAMAGE };

export const ALL_ITEMS = [...SETS.flatMap(s => s.items), ...ITEMS];
export const ITEM_BY_CODE = Object.fromEntries(ALL_ITEMS.map(i => [i.code, i]));
/* старые одиночные вещи: индексы прежнего ITEMS - для чтения старых ссылок и localStorage */
const LEGACY_STANDALONE = ["JACKET_003", "JACKET_008", "JACKET_009", "JACKET_011"];

export const MIN_LEVEL = 1,
  MAX_LEVEL = 100,
  MAX_RANK = 5;

/* уровень персонажа: целое 1–100; дробное округляется, мусор и пустое - 1 */
export function clampLevel(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return MIN_LEVEL;
  return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, n));
}
/* сумма характеристик арены: целое неотрицательное число, без верхнего предела */
export function clampArena(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, n);
}
/* шаг кнопок −/+ у числового поля: границы - только те, что заданы самому полю (у арены верхней нет) */
export function stepValue({ value, min, max }, dir) {
  const hi = max === "" ? Infinity : Number(max);
  return Math.min(hi, Math.max(Number(min) || 0, (Number(value) || 0) + dir));
}
/* бонусы к урону: floor(базовый урон 0 уровня × очки × 0.05 / 100) для каждого оружия */
export function arenaBonus(points) {
  const p = clampArena(points),
    share = (p * ARENA_COEF_PERCENT) / 100;
  return {
    knife: Math.floor(BASE_DAMAGE_LEVEL0.knife * share),
    pistol: Math.floor(BASE_DAMAGE_LEVEL0.pistol * share),
    auto: Math.floor(BASE_DAMAGE_LEVEL0.auto * share),
    grenade: Math.floor(BASE_DAMAGE_LEVEL0.grenade * share),
    gl: Math.floor(BASE_DAMAGE_LEVEL0.gl * share),
    gauss: Math.floor(BASE_DAMAGE_LEVEL0.gauss * share)
  };
}

/* базовый урон растёт на 2% за уровень от значения на 0 уровне, округление в конце. */
export const freeBase = (atLevel0, level) => Math.round(atLevel0 * Math.pow(1.02, level));
export function baseDamageByLevel(level) {
  const out = {};
  for (const k in BASE_DAMAGE_LEVEL0) out[k] = freeBase(BASE_DAMAGE_LEVEL0[k], level);
  return out;
}

/* ранги талантов: только известные таланты, целые 0–5, и только если требования (предки на 5/5) выполнены */
export function sanitizeTalents(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  TALENTS.forEach(t => {
    const r = Math.max(0, Math.min(MAX_RANK, Math.floor(Number(raw[t[0]]) || 0)));
    if (r && t[9].every(q => (out[q] || 0) >= MAX_RANK)) out[t[0]] = r;
  });
  return out;
}

/* фиксированный порядок битов маски g в ссылке на билд и слотах: старые 39 вещей не сдвигаются, новые - только в конец */
export const ITEM_BIT_ORDER = [
  "HEAD_001",
  "JACKET_001",
  "PANTS_001",
  "HEAD_002",
  "JACKET_002",
  "PANTS_002",
  "JACKET_004",
  "PANTS_003",
  "HEAD_005",
  "PANTS_004",
  "JACKET_005",
  "HEAD_003",
  "JACKET_007",
  "PANTS_005",
  "HEAD_004",
  "JACKET_006",
  "HEAD_006",
  "JACKET_010",
  "HEAD_007",
  "JACKET_012",
  "PANTS_006",
  "HEAD_008",
  "JACKET_013",
  "HEAD_009",
  "JACKET_014",
  "PANTS_007",
  "HEAD_010",
  "JACKET_015",
  "PANTS_008",
  "HEAD_011",
  "JACKET_016",
  "PANTS_009",
  "JACKET_003",
  "JACKET_008",
  "JACKET_009",
  "JACKET_011",
  "WEAPON_001",
  "WEAPON_002",
  "WEAPON_003",
  "HEAD_012",
  "JACKET_017",
  "PANTS_010",
  "HEAD_013",
  "JACKET_018",
  "PANTS_011"
];
/* индекс вещи -> бит в маске. */
const itemIndex = new Map(ITEM_BIT_ORDER.map((code, i) => [code, i]));
export function gearToMask(gear) {
  let mask = 0;
  for (const code of gear || []) {
    const i = itemIndex.get(code);
    if (i != null) mask += 2 ** i;
  }
  return mask;
}
export function gearFromMask(mask) {
  const out = [];
  const n = Number(mask) || 0;
  for (let i = 0; i < ITEM_BIT_ORDER.length; i++) if (Math.floor(n / 2 ** i) % 2) out.push(ITEM_BIT_ORDER[i]);
  return out;
}
export const toBits = s => [...s].reduce((a, i) => a | (1 << i), 0);

/* билд в ссылке: уровень, вещи (маска в base36), характеристики арены и таланты после # */
export function buildHashOf(b) {
  const p = new URLSearchParams();
  p.set("l", String(clampLevel(b.level)));
  p.set("g", gearToMask(b.gear).toString(36));
  p.set("a", String(clampArena(b.arena)));
  p.set("t", TALENTS.map(t => b.talents[t[0]] || 0).join(""));
  return p.toString();
}
/* разбор билда: новый формат g/a и старые ссылки s/i (комплекты/одиночные вещи) */
export function parseBuild(raw) {
  const p = new URLSearchParams(String(raw || "").replace(/^[^#]*#/, ""));
  if (!["l", "g", "a", "s", "i", "t"].some(k => p.has(k))) return null;
  let gear = [];
  if (p.has("g")) gear = gearFromMask(parseInt(p.get("g"), 36));
  else {
    const sm = parseInt(p.get("s"), 10) || 0,
      im = parseInt(p.get("i"), 10) || 0;
    SETS.forEach((s, i) => {
      if ((sm >> i) & 1) gear.push(...s.items.map(x => x.code));
    });
    LEGACY_STANDALONE.forEach((code, i) => {
      if ((im >> i) & 1) gear.push(code);
    });
  }
  const ts = p.get("t") || "";
  return {
    level: clampLevel(parseInt(p.get("l"), 10) || 1),
    gear: [...new Set(gear)].filter(code => ITEM_BY_CODE[code]),
    arena: clampArena(parseInt(p.get("a"), 10) || 0),
    talents: sanitizeTalents(Object.fromEntries(TALENTS.map((t, i) => [t[0], parseInt(ts[i], 10) || 0])))
  };
}

/* оружие калькулятора: бесплатные удары и оружие за жетоны */
export const DAMAGE_KEYS = ["knife", "pistol", "auto", "grenade", "gl", "gauss"];
const zeroDamage = () => Object.fromEntries(DAMAGE_KEYS.map(k => [k, 0]));

/* бонусы талантов по рангам: урон каждого оружия, крит, откат и первый бесплатный удар */
export function talentTotals(ranks) {
  const total = zeroDamage(),
    critDamageByWeapon = { grenade: 0, gl: 0, gauss: 0 };
  let critChance = 0,
    noCooldown = 0,
    cooldown = 0,
    firstFreeHit = 0;
  TALENTS.forEach(t => {
    const rank = (ranks && ranks[t[0]]) || 0;
    if (!rank) return;
    const stat = t[7],
      target = Array.isArray(t[8]) ? t[8][0] : t[8],
      value = t[6][rank - 1];
    if (stat === "free_boss_damage_flat") ["knife", "pistol", "auto"].forEach(k => (total[k] += value));
    if (stat === "free_hit_damage_flat") total[target === "rifle" ? "auto" : target] += value;
    if (stat === "paid_hit_damage_flat") total[target === "ubgl" ? "gl" : target] += value;
    if (stat === "paid_hit_crit_damage_flat") critDamageByWeapon[target === "ubgl" ? "gl" : target] += value;
    if (stat === "paid_hit_crit_chance_pct") critChance += value / 100;
    if (stat === "first_free_hit_damage_bonus_pct") firstFreeHit += value / 100;
    if (stat === "free_hit_cooldown_reduction_pct") cooldown += value / 100;
    if (stat === "free_hit_cooldown_dodge_chance_pct") noCooldown += value / 100;
  });
  return { total, critChance, critDamageByWeapon, noCooldown, cooldown, firstFreeHit };
}

/* суммарные бонусы билда { gear, arena, talents }: снаряжение, арена и таланты по отдельности и вместе */
export function buildTotals(b) {
  const total = zeroDamage(),
    gearTotal = zeroDamage();
  const ex = {
    critChance: 0,
    critDamage: 0,
    critGaussChance: 0,
    critGrenadeChance: 0,
    critGaussDamage: 0,
    critGrenadeDamage: 0,
    freeNoCooldown: 0,
    cooldown: 0
  };
  for (const code of (b && b.gear) || []) {
    const x = ITEM_BY_CODE[code];
    if (!x) continue;
    DAMAGE_KEYS.forEach(k => {
      const v = x.bonuses[k] || 0;
      gearTotal[k] += v;
      total[k] += v;
    });
    const e = x.extras || {};
    for (const k in ex) ex[k] += e[k] || 0;
  }
  const arena = arenaBonus(b && b.arena);
  DAMAGE_KEYS.forEach(k => (total[k] += arena[k]));
  const t = talentTotals(b && b.talents);
  DAMAGE_KEYS.forEach(k => (total[k] += t.total[k]));
  return {
    total,
    gearTotal,
    arena,
    critChance: ex.critChance + t.critChance,
    critDamage: ex.critDamage,
    critGaussChance: ex.critGaussChance,
    critGrenadeChance: ex.critGrenadeChance,
    critGaussDamage: ex.critGaussDamage + t.critDamageByWeapon.gauss,
    critGrenadeDamage: ex.critGrenadeDamage + t.critDamageByWeapon.grenade,
    critGlDamageTal: t.critDamageByWeapon.gl,
    noCooldown: ex.freeNoCooldown + t.noCooldown,
    cooldown: ex.cooldown + t.cooldown,
    firstFreeHit: t.firstFreeHit,
    talentTotal: t.total
  };
}

/* урон за удар, шанс и урон крита, откат на уровне level; T - buildTotals() */
export function buildResults(level, T) {
  const base = baseDamageByLevel(clampLevel(level)),
    r = {};
  DAMAGE_KEYS.forEach(k => (r[k] = base[k] + T.total[k]));
  r.critGrenade = T.critChance + T.critGrenadeChance;
  r.critGl = T.critChance;
  r.critGauss = T.critChance + T.critGaussChance;
  /* урон крита = базовая прибавка оружия + снаряжение + таланты */
  r.critDmgGrenade = BASE_CRIT_DAMAGE.grenade + T.critDamage + T.critGrenadeDamage;
  r.critDmgGl = BASE_CRIT_DAMAGE.gl + T.critDamage + T.critGlDamageTal;
  r.critDmgGauss = BASE_CRIT_DAMAGE.gauss + T.critDamage + T.critGaussDamage;
  r.noCooldown = T.noCooldown;
  r.cooldown = T.cooldown;
  r.firstFreeHit = T.firstFreeHit;
  return r;
}
/* первый бесплатный удар: итоговый урон плюс процентный бонус таланта */
export const firstFreeHitDamage = (damage, bonus) => damage * (1 + bonus);
