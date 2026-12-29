/* Сцены живого 3D-фона для всех 19 тем: точные координаты костров, флагов, прожекторов,
   фонарей, маячков, воды, облаков и уникальных эффектов каждой локации.
   Координаты заданы в интуитивном пространстве десктопного фото (x: 0..1 слева направо,
   y: 0..1 сверху вниз); packSceneUniforms() переводит их в WebGL UV (y снизу вверх) и
   учитывает горизонтальный кроп мобильной версии (-m.webp). */

/* Ширина вертикального кадра в пикселях оригинала 1920x1072. */
const MOBILE_CROP_W = 912 / 1920;

/* Режимы источников света (uLights[i].w):
   1 = тёплый мерцающий фонарь/лампа с мягким бликом
   2 = мигающий красный авиационный/сигнальный маячок
   3 = мерцающий холодный люминесцентный светильник
   4 = мягкое сияние солнца/луны */

/* Уникальные эффекты темы (uSpecial.w):
   0 = нет
   1 = вертолёт Ми-24 (вращающиеся главный и хвостовой винты + строб)
   2 = аномалия «Электра» (трещащие разряды и пульсирующая плазма)
   3 = выброс над ЧАЭС (пульсация ядра + вспышки молний в штормовых тучах)
   4 = дым из заводских труб на фоне заката
   5 = зелёная болотная аномалия с отблеском в воде
   6 = рассветные птицы в небе и солнечная дорожка
   7 = водосброс плотины (падающая вода, водяная пыль) и винт вертолёта над гребнем */

export const SCENES = {
  merc: {
    mobileCropX: 12 / 1920,
    sky: { strength: 0.85, wind: 0.028, horizonY: 0.48, swirl: 0 },
    water: { topY: 0.68, strength: 0.55, full: 0, sunX: -1 },
    atmos: { fog: 0.85, ash: 0.85, indoor: 0 },
    fires: [{ x: 0.089, y: 0.651, r: 0.048, power: 1.0 }],
    flags: [{ x: 0.228, y: 0.115, hw: 0.046, hh: 0.095, anchor: -1, amp: 0.009, freq: 18, speed: 3.4 }],
    beams: [{ x: 0.138, y: 0.139, angle: -0.68, len: 0.24, spread: 0.19, sweep: 0.12, power: 0.52, tint: 0 }],
    lights: [
      { x: 0.097, y: 0.478, r: 0.045, mode: 1 },
      { x: 0.163, y: 0.478, r: 0.045, mode: 1 },
      { x: 0.747, y: 0.533, r: 0.045, mode: 1 },
      { x: 0.822, y: 0.378, r: 0.04, mode: 1 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  dolg: {
    mobileCropX: 296 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.9, wind: 0.032, horizonY: 0.5, swirl: 0 },
    water: { topY: 0.72, strength: 0.48, full: 0, sunX: 0.44 },
    atmos: { fog: 0.9, ash: 1.0, indoor: 0 },
    fires: [{ x: 0.972, y: 0.678, r: 0.052, power: 1.05 }],
    flags: [
      { x: 0.13, y: 0.16, hw: 0.036, hh: 0.145, anchor: 2, amp: 0.0065, freq: 14, speed: 2.6 },
      { x: 0.93, y: 0.27, hw: 0.036, hh: 0.135, anchor: 2, amp: 0.0055, freq: 15, speed: 2.3 }
    ],
    beams: [
      { x: 0.245, y: 0.334, angle: -0.78, len: 0.26, spread: 0.2, sweep: 0.1, power: 0.55, tint: 0 },
      { x: 0.725, y: 0.433, angle: -2.02, len: 0.34, spread: 0.18, sweep: 0.13, power: 0.58, tint: 0 },
      { x: 0.85, y: 0.139, angle: -2.42, len: 0.26, spread: 0.18, sweep: 0.09, power: 0.45, tint: 0 }
    ],
    lights: [
      { x: 0.245, y: 0.334, r: 0.04, mode: 1 },
      { x: 0.725, y: 0.433, r: 0.042, mode: 1 },
      { x: 0.85, y: 0.139, r: 0.038, mode: 1 },
      { x: 0.438, y: 0.495, r: 0.09, mode: 4 }
    ],
    special: { type: 4, x: 0.355, y: 0.35, r: 0.16 }
  },

  svoboda: {
    mobileCropX: 156 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.75, wind: 0.022, horizonY: 0.42, swirl: 0 },
    water: { topY: 0.68, strength: 0.35, full: 0, sunX: -1 },
    atmos: { fog: 0.55, ash: 0.9, indoor: 0 },
    fires: [
      { x: 0.194, y: 0.712, r: 0.068, power: 1.2 },
      { x: 0.656, y: 0.522, r: 0.03, power: 0.65 },
      { x: 0.959, y: 0.572, r: 0.038, power: 0.8 }
    ],
    flags: [
      { x: 0.235, y: 0.118, hw: 0.068, hh: 0.115, anchor: -1, amp: 0.0105, freq: 16, speed: 3.1 },
      { x: 0.912, y: 0.23, hw: 0.018, hh: 0.024, anchor: 1, amp: 0.005, freq: 24, speed: 3.8 }
    ],
    beams: [],
    lights: [
      { x: 0.016, y: 0.4, r: 0.055, mode: 1 },
      { x: 0.9, y: 0.312, r: 0.11, mode: 4 },
      { x: 0.484, y: 0.485, r: 0.032, mode: 1 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  science: {
    mobileCropX: 96 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.55, wind: 0.018, horizonY: 0.45, swirl: 0 },
    water: { topY: 0.62, strength: 0.85, full: 1, sunX: 0.241 },
    atmos: { fog: 1.15, ash: 0.45, indoor: 0 },
    fires: [],
    flags: [],
    beams: [
      { x: 0.65, y: 0.356, angle: -2.42, len: 0.24, spread: 0.24, sweep: 0.05, power: 0.52, tint: 2 },
      { x: 0.844, y: 0.322, angle: -1.45, len: 0.22, spread: 0.28, sweep: 0.04, power: 0.42, tint: 2 }
    ],
    lights: [
      { x: 0.241, y: 0.46, r: 0.1, mode: 3 },
      { x: 0.733, y: 0.459, r: 0.034, mode: 2 },
      { x: 0.65, y: 0.356, r: 0.045, mode: 3 },
      { x: 0.844, y: 0.322, r: 0.055, mode: 3 }
    ],
    special: { type: 2, x: 0.241, y: 0.46, r: 0.135 }
  },

  monolith: {
    mobileCropX: 508 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 1.0, wind: 0.042, horizonY: 0.54, swirl: 1 },
    water: { topY: 0.99, strength: 0.0, full: 0, sunX: -1 },
    atmos: { fog: 0.95, ash: 1.15, indoor: 0 },
    fires: [],
    flags: [],
    beams: [],
    lights: [{ x: 0.5, y: 0.555, r: 0.14, mode: 4 }],
    special: { type: 3, x: 0.5, y: 0.555, r: 0.28 }
  },

  rassvet: {
    mobileCropX: 1000 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.8, wind: 0.02, horizonY: 0.52, swirl: 0 },
    water: { topY: 0.58, strength: 0.78, full: 1, sunX: 0.858 },
    atmos: { fog: 0.75, ash: 0.45, indoor: 0 },
    fires: [],
    flags: [],
    beams: [],
    lights: [
      { x: 0.856, y: 0.526, r: 0.13, mode: 4 },
      { x: 0.053, y: 0.539, r: 0.042, mode: 1 },
      { x: 0.747, y: 0.562, r: 0.05, mode: 3 }
    ],
    special: { type: 6, x: 0.78, y: 0.25, r: 0.15 }
  },

  loners: {
    mobileCropX: 666 / 1920,
    sky: { strength: 0.85, wind: 0.022, horizonY: 0.35, swirl: 0 },
    water: { topY: 0.72, strength: 0.32, full: 0, sunX: -1 },
    atmos: { fog: 0.65, ash: 0.95, indoor: 0 },
    fires: [{ x: 0.725, y: 0.766, r: 0.072, power: 1.25 }],
    flags: [],
    beams: [],
    lights: [
      { x: 0.191, y: 0.483, r: 0.055, mode: 1 },
      { x: 0.633, y: 0.248, r: 0.11, mode: 4 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  traders: {
    mobileCropX: 1008 / 1920,
    sky: { strength: 0.9, wind: 0.026, horizonY: 0.45, swirl: 0 },
    water: { topY: 0.72, strength: 0.45, full: 0, sunX: 0.27 },
    atmos: { fog: 0.75, ash: 0.6, indoor: 0 },
    fires: [],
    flags: [],
    beams: [],
    lights: [
      { x: 0.842, y: 0.482, r: 0.055, mode: 1 },
      { x: 0.834, y: 0.582, r: 0.05, mode: 1 },
      { x: 0.245, y: 0.39, r: 0.11, mode: 4 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  renegades: {
    mobileCropX: 104 / 1920,
    sky: { strength: 0.85, wind: 0.028, horizonY: 0.45, swirl: 0 },
    water: { topY: 0.6, strength: 0.82, full: 1, sunX: 0.628 },
    atmos: { fog: 1.05, ash: 0.85, indoor: 0 },
    fires: [{ x: 0.255, y: 0.598, r: 0.058, power: 1.15 }],
    flags: [{ x: 0.142, y: 0.235, hw: 0.044, hh: 0.14, anchor: -1, amp: 0.009, freq: 16, speed: 3.2 }],
    beams: [],
    lights: [
      { x: 0.105, y: 0.535, r: 0.045, mode: 1 },
      { x: 0.235, y: 0.452, r: 0.036, mode: 1 },
      { x: 0.9, y: 0.261, r: 0.042, mode: 1 },
      { x: 0.703, y: 0.158, r: 0.085, mode: 4 }
    ],
    special: { type: 5, x: 0.628, y: 0.489, r: 0.12 }
  },

  clearsky: {
    mobileCropX: 0 / 1920,
    sky: { strength: 0.82, wind: 0.02, horizonY: 0.5, swirl: 0 },
    water: { topY: 0.6, strength: 0.82, full: 1, sunX: 0.724 },
    atmos: { fog: 0.85, ash: 0.45, indoor: 0 },
    fires: [{ x: 0.394, y: 0.578, r: 0.028, power: 0.7 }],
    flags: [{ x: 0.223, y: 0.355, hw: 0.015, hh: 0.036, anchor: 1, amp: 0.0055, freq: 24, speed: 3.6 }],
    beams: [],
    lights: [
      { x: 0.152, y: 0.056, r: 0.028, mode: 2 },
      { x: 0.094, y: 0.589, r: 0.038, mode: 1 },
      { x: 0.219, y: 0.522, r: 0.038, mode: 1 },
      { x: 0.724, y: 0.535, r: 0.11, mode: 4 }
    ],
    special: { type: 6, x: 0.29, y: 0.29, r: 0.18 }
  },

  bandits: {
    mobileCropX: 1016 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.0, wind: 0.0, horizonY: 0.1, swirl: 0 },
    water: { topY: 0.76, strength: 0.38, full: 0, sunX: -1 },
    atmos: { fog: 0.95, ash: 0.9, indoor: 1 },
    fires: [{ x: 0.789, y: 0.551, r: 0.068, power: 1.25 }],
    flags: [],
    beams: [{ x: 0.958, y: 0.124, angle: -2.4, len: 0.3, spread: 0.24, sweep: 0.03, power: 0.36, tint: 2 }],
    lights: [
      { x: 0.125, y: 0.562, r: 0.052, mode: 1 },
      { x: 0.958, y: 0.124, r: 0.058, mode: 3 },
      { x: 0.28, y: 0.473, r: 0.04, mode: 3 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  military: {
    mobileCropX: 476 / 1920,
    sky: { strength: 0.88, wind: 0.03, horizonY: 0.48, swirl: 0 },
    water: { topY: 0.66, strength: 0.55, full: 0, sunX: -1 },
    atmos: { fog: 0.95, ash: 0.75, indoor: 0 },
    fires: [],
    flags: [],
    beams: [{ x: 0.41, y: 0.165, angle: -0.34, len: 0.38, spread: 0.16, sweep: 0.17, power: 0.78, tint: 1 }],
    lights: [
      { x: 0.326, y: 0.032, r: 0.028, mode: 2 },
      { x: 0.41, y: 0.427, r: 0.052, mode: 1 },
      { x: 0.559, y: 0.467, r: 0.048, mode: 1 },
      { x: 0.716, y: 0.433, r: 0.038, mode: 1 }
    ],
    special: { type: 1, x: 0.68, y: 0.173, r: 0.062 }
  },

  /* Варта: ночная база у химзавода, прожекторы вышек, красные маячки труб, дым из труб */
  varta: {
    mobileCropX: 508 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.85, wind: 0.03, horizonY: 0.46, swirl: 0 },
    water: { topY: 0.62, strength: 0.55, full: 0, sunX: -1 },
    atmos: { fog: 0.9, ash: 0.8, indoor: 0 },
    fires: [],
    flags: [
      { x: 0.072, y: 0.178, hw: 0.044, hh: 0.108, anchor: 2, amp: 0.007, freq: 15, speed: 2.8 },
      { x: 0.948, y: 0.382, hw: 0.038, hh: 0.102, anchor: 2, amp: 0.0065, freq: 16, speed: 2.6 }
    ],
    beams: [
      { x: 0.187, y: 0.06, angle: -0.5, len: 0.3, spread: 0.17, sweep: 0.12, power: 0.6, tint: 0 },
      { x: 0.855, y: 0.065, angle: -2.6, len: 0.3, spread: 0.17, sweep: 0.12, power: 0.6, tint: 0 }
    ],
    lights: [
      { x: 0.083, y: 0.44, r: 0.048, mode: 1 },
      { x: 0.465, y: 0.115, r: 0.02, mode: 2 },
      { x: 0.615, y: 0.068, r: 0.02, mode: 2 },
      { x: 0.52, y: 0.6, r: 0.05, mode: 1 }
    ],
    special: { type: 4, x: 0.465, y: 0.1, r: 0.16 }
  },

  /* Mercs: академия наёмников в сумерках, прожектор над строем, золото знамён и окон */
  mercs: {
    mobileCropX: 508 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.9, wind: 0.028, horizonY: 0.44, swirl: 0 },
    water: { topY: 0.6, strength: 0.6, full: 0, sunX: -1 },
    atmos: { fog: 0.85, ash: 0.8, indoor: 0 },
    fires: [],
    flags: [
      { x: 0.217, y: 0.235, hw: 0.06, hh: 0.165, anchor: 2, amp: 0.008, freq: 14, speed: 2.7 },
      { x: 0.965, y: 0.32, hw: 0.028, hh: 0.1, anchor: 2, amp: 0.0055, freq: 17, speed: 3.0 }
    ],
    beams: [{ x: 0.852, y: 0.175, angle: -1.72, len: 0.36, spread: 0.2, sweep: 0.06, power: 0.5, tint: 1 }],
    lights: [
      { x: 0.852, y: 0.175, r: 0.055, mode: 1 },
      { x: 0.103, y: 0.345, r: 0.045, mode: 1 },
      { x: 0.285, y: 0.36, r: 0.032, mode: 1 },
      { x: 0.345, y: 0.335, r: 0.028, mode: 1 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  /* Военные Сталкеры: рассветный блокпост, прожектор вышки, солнечная дорожка на мокром асфальте */
  mstalkers: {
    mobileCropX: 508 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.85, wind: 0.026, horizonY: 0.42, swirl: 0 },
    water: { topY: 0.62, strength: 0.62, full: 0, sunX: 0.53 },
    atmos: { fog: 1.0, ash: 0.7, indoor: 0 },
    fires: [],
    flags: [
      { x: 0.25, y: 0.372, hw: 0.037, hh: 0.078, anchor: 2, amp: 0.005, freq: 17, speed: 2.8 },
      { x: 0.928, y: 0.252, hw: 0.05, hh: 0.188, anchor: 2, amp: 0.0085, freq: 14, speed: 2.6 }
    ],
    beams: [{ x: 0.775, y: 0.245, angle: -2.63, len: 0.3, spread: 0.17, sweep: 0.13, power: 0.6, tint: 1 }],
    lights: [
      { x: 0.775, y: 0.245, r: 0.04, mode: 1 },
      { x: 0.355, y: 0.45, r: 0.04, mode: 1 },
      { x: 0.26, y: 0.515, r: 0.028, mode: 1 },
      { x: 0.53, y: 0.365, r: 0.11, mode: 4 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  /* Авторитеты: ночной двор-клуб, бордовое знамя с короной, красный фонарь и маячок трубы */
  authority: {
    mobileCropX: 508 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.8, wind: 0.026, horizonY: 0.36, swirl: 0 },
    water: { topY: 0.68, strength: 0.6, full: 0, sunX: -1 },
    atmos: { fog: 0.9, ash: 0.8, indoor: 0 },
    fires: [],
    flags: [
      { x: 0.845, y: 0.43, hw: 0.07, hh: 0.132, anchor: 2, amp: 0.006, freq: 15, speed: 2.6 },
      { x: 0.365, y: 0.435, hw: 0.021, hh: 0.065, anchor: 2, amp: 0.004, freq: 18, speed: 2.9 }
    ],
    beams: [{ x: 0.212, y: 0.102, angle: -0.32, len: 0.24, spread: 0.15, sweep: 0.1, power: 0.4, tint: 0 }],
    lights: [
      { x: 0.235, y: 0.35, r: 0.048, mode: 1 },
      { x: 0.42, y: 0.38, r: 0.04, mode: 1 },
      { x: 0.765, y: 0.475, r: 0.05, mode: 1 },
      { x: 0.64, y: 0.09, r: 0.02, mode: 2 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  /* ИИГ: бункер-штаб, экраны и фиолетовые лампы, влажный бетон с отблесками */
  iig: {
    mobileCropX: 508 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.55, wind: 0.018, horizonY: 0.32, swirl: 0 },
    water: { topY: 0.62, strength: 0.5, full: 0, sunX: -1 },
    atmos: { fog: 0.6, ash: 0.55, indoor: 1 },
    fires: [],
    flags: [
      { x: 0.115, y: 0.145, hw: 0.055, hh: 0.115, anchor: 2, amp: 0.005, freq: 15, speed: 2.6 },
      { x: 0.755, y: 0.385, hw: 0.04, hh: 0.086, anchor: 2, amp: 0.0055, freq: 16, speed: 2.7 }
    ],
    beams: [],
    lights: [
      { x: 0.565, y: 0.075, r: 0.045, mode: 3 },
      { x: 0.075, y: 0.36, r: 0.1, mode: 4 },
      { x: 0.865, y: 0.15, r: 0.045, mode: 4 },
      { x: 0.325, y: 0.45, r: 0.05, mode: 3 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  /* Каратели: улица мёртвого города перед выбросом, бочка с огнём, знамёна с черепом, маячок трубы ЧАЭС */
  karateli: {
    mobileCropX: 100 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 1.0, wind: 0.036, horizonY: 0.45, swirl: 0 },
    water: { topY: 0.61, strength: 0.6, full: 0, sunX: -1 },
    atmos: { fog: 0.95, ash: 1.1, indoor: 0 },
    fires: [{ x: 0.084, y: 0.595, r: 0.044, power: 1.0 }],
    flags: [
      { x: 0.226, y: 0.24, hw: 0.05, hh: 0.2, anchor: 2, amp: 0.0065, freq: 14, speed: 2.6 },
      { x: 0.884, y: 0.26, hw: 0.026, hh: 0.105, anchor: 2, amp: 0.005, freq: 17, speed: 2.9 }
    ],
    beams: [{ x: 0.921, y: 0.118, angle: -2.2, len: 0.26, spread: 0.2, sweep: 0.05, power: 0.36, tint: 1 }],
    lights: [
      { x: 0.094, y: 0.37, r: 0.04, mode: 1 },
      { x: 0.921, y: 0.118, r: 0.04, mode: 1 },
      { x: 0.687, y: 0.155, r: 0.02, mode: 2 }
    ],
    special: { type: 0, x: 0.5, y: 0.5, r: 0.1 }
  },

  /* Варта, второй состав: плотина на закате - водосброс, знамя на стене, солнце над гребнем, вертолёт */
  vartaii: {
    mobileCropX: 621 / 1920,
    mobileCropW: 904 / 1920,
    sky: { strength: 0.85, wind: 0.024, horizonY: 0.13, swirl: 0 },
    water: { topY: 0.43, strength: 0.32, full: 0, sunX: -1 },
    atmos: { fog: 0.85, ash: 0.45, indoor: 0 },
    fires: [],
    flags: [{ x: 0.334, y: 0.228, hw: 0.036, hh: 0.112, anchor: 2, amp: 0.005, freq: 14, speed: 2.2 }],
    beams: [],
    lights: [
      { x: 0.601, y: 0.13, r: 0.1, mode: 4 },
      { x: 0.261, y: 0.071, r: 0.016, mode: 2 },
      { x: 0.127, y: 0.043, r: 0.014, mode: 2 },
      { x: 0.577, y: 0.334, r: 0.016, mode: 1 }
    ],
    special: { type: 7, x: 0.445, y: 0.28, r: 0.058 }
  }
};

export function getScene(key) {
  return SCENES[key] || SCENES.merc;
}

const glY = y => 1 - y;

/* Упаковка параметров темы в плоские Float32Array для uniforms WebGL 1 */
export function packSceneUniforms(key, isMobileImg = false) {
  const s = getScene(key);
  const crop = new Float32Array(isMobileImg ? [s.mobileCropX, s.mobileCropW || MOBILE_CROP_W] : [0, 1]);
  const sky = new Float32Array([s.sky.strength, s.sky.wind, glY(s.sky.horizonY), s.sky.swirl]);
  const water = new Float32Array([glY(s.water.topY), s.water.strength, s.water.full, s.water.sunX]);
  const atmos = new Float32Array([s.atmos.fog, s.atmos.ash, s.atmos.indoor, 0]);

  const fires = new Float32Array(12);
  for (let i = 0; i < 3; i++) {
    const f = s.fires[i];
    if (!f) continue;
    fires[i * 4] = f.x;
    fires[i * 4 + 1] = glY(f.y);
    fires[i * 4 + 2] = f.r;
    fires[i * 4 + 3] = f.power;
  }

  const flags = new Float32Array(8);
  const flagDir = new Float32Array(8);
  for (let i = 0; i < 2; i++) {
    const fl = s.flags[i];
    if (!fl) continue;
    flags[i * 4] = fl.x;
    flags[i * 4 + 1] = glY(fl.y);
    flags[i * 4 + 2] = fl.hw;
    flags[i * 4 + 3] = fl.hh;
    flagDir[i * 4] = fl.anchor;
    flagDir[i * 4 + 1] = fl.amp;
    flagDir[i * 4 + 2] = fl.freq;
    flagDir[i * 4 + 3] = fl.speed;
  }

  const beams = new Float32Array(12);
  const beamOpt = new Float32Array(12);
  for (let i = 0; i < 3; i++) {
    const b = s.beams[i];
    if (!b) continue;
    beams[i * 4] = b.x;
    beams[i * 4 + 1] = glY(b.y);
    beams[i * 4 + 2] = b.angle;
    beams[i * 4 + 3] = b.len;
    beamOpt[i * 4] = b.spread;
    beamOpt[i * 4 + 1] = b.sweep;
    beamOpt[i * 4 + 2] = b.power;
    beamOpt[i * 4 + 3] = b.tint;
  }

  const lights = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    const l = s.lights[i];
    if (!l) continue;
    lights[i * 4] = l.x;
    lights[i * 4 + 1] = glY(l.y);
    lights[i * 4 + 2] = l.r;
    lights[i * 4 + 3] = l.mode;
  }

  const special = new Float32Array([s.special.x, glY(s.special.y), s.special.r, s.special.type]);

  return { crop, sky, water, atmos, fires, flags, flagDir, beams, beamOpt, lights, special };
}
