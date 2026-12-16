#!/usr/bin/env node
/* Нарезка листа с патчами (шевронами) новых группировок в assets/emblem-<ключ>.webp.
   Лист - одна картинка с пятью патчами на однотонном светлом фоне (см. tools/theme-bg-prompts.md).
   Скрипт сам находит патчи на листе (связные области, не совпадающие с цветом фона),
   вырезает фон с края, вписывает каждый патч в 160x180 (как emblem-bandits.webp) и
   складывает пробный лист preview.png для просмотра.

   Использование из корня репозитория:
     node tools/slice-patch-sheets.mjs
     node tools/slice-patch-sheets.mjs --sheet tools/bg/patches.png --out-dir tools/bg/sliced
   Флаги:
     --sheet FILE     файл листа (по умолчанию tools/bg/patches.png; .png/.webp/.jpg)
     --out-dir DIR    куда сохранять (по умолчанию tools/bg/sliced)
     --width N        ширина итогового патча (по умолчанию 160; высота = ширина * 9 / 8)
     --quality N      качество WebP 0..100 (по умолчанию 92)
     --tolerance N    допуск цвета фона 0..120 (по умолчанию 46)
*/
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { openBrowser } = require(path.join(ROOT, "build-chrome.js"));

/* порядок чтения листа: слева направо, сверху вниз (3 в верхнем ряду, 2 в нижнем) */
const KEYS = ["varta", "mercs", "mstalkers", "authority", "iig"];
const EXTS = [".png", ".webp", ".jpg", ".jpeg"];
const MIME = { ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const key = name.startsWith("--") ? name : "--" + name;
  const i = argv.indexOf(key);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : def;
};

function findSheet(file) {
  if (fs.existsSync(file)) return file;
  const base = file.replace(/\.(png|webp|jpe?g)$/i, "");
  for (const ext of EXTS) {
    if (fs.existsSync(base + ext)) return base + ext;
  }
  return null;
}

/* Всё резание происходит в браузере: рисуем лист на canvas, ищем связные области,
   не совпадающие с цветом фона, вырезаем фон заливкой от края и вписываем в 8:9. */
async function sliceInPage({ dataUrl, keys, width, quality, tolerance }) {
  const height = Math.round((width * 9) / 8);
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const sw = img.naturalWidth,
    sh = img.naturalHeight;
  const sheet = document.createElement("canvas");
  sheet.width = sw;
  sheet.height = sh;
  const sctx = sheet.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(img, 0, 0);
  const src = sctx.getImageData(0, 0, sw, sh).data;

  /* цвет фона - среднее по четырём углам */
  const at = (x, y) => {
    const k = (y * sw + x) * 4;
    return [src[k], src[k + 1], src[k + 2], src[k + 3]];
  };
  const corners = [at(0, 0), at(sw - 1, 0), at(0, sh - 1), at(sw - 1, sh - 1)];
  const bgCol = [0, 1, 2].map(i => corners.reduce((s, c) => s + c[i], 0) / corners.length);
  const bgAlpha = corners.reduce((s, c) => s + c[3], 0) / corners.length;
  const tol2 = tolerance * tolerance;
  const isBgPixel = i => {
    const k = i * 4;
    if (src[k + 3] < 20 || bgAlpha < 20) return true;
    const dr = src[k] - bgCol[0],
      dg = src[k + 1] - bgCol[1],
      db = src[k + 2] - bgCol[2];
    return dr * dr + dg * dg + db * db <= tol2;
  };

  /* маска "не фон" + связные области (4 соседства) */
  const total = sw * sh;
  const seen = new Uint8Array(total);
  const labels = new Int32Array(total).fill(-1);
  const comps = [];
  const queue = new Int32Array(total);
  for (let start = 0; start < total; start++) {
    if (seen[start] || isBgPixel(start)) continue;
    const id = comps.length;
    let qh = 0,
      qt = 0;
    queue[qt++] = start;
    seen[start] = 1;
    let minX = sw,
      minY = sh,
      maxX = -1,
      maxY = -1,
      area = 0;
    while (qh < qt) {
      const i = queue[qh++];
      labels[i] = id;
      area++;
      const x = i % sw,
        y = (i / sw) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && !seen[i - 1] && !isBgPixel(i - 1)) {
        seen[i - 1] = 1;
        queue[qt++] = i - 1;
      }
      if (x < sw - 1 && !seen[i + 1] && !isBgPixel(i + 1)) {
        seen[i + 1] = 1;
        queue[qt++] = i + 1;
      }
      if (y > 0 && !seen[i - sw] && !isBgPixel(i - sw)) {
        seen[i - sw] = 1;
        queue[qt++] = i - sw;
      }
      if (y < sh - 1 && !seen[i + sw] && !isBgPixel(i + sw)) {
        seen[i + sw] = 1;
        queue[qt++] = i + sw;
      }
    }
    comps.push({ id, minX, minY, maxX, maxY, area });
  }

  /* отбрасываем мелкий мусор (пылинки, блики), берём 5 самых крупных пятен */
  const minArea = Math.max(400, total * 0.004);
  const big = comps.filter(c => c.area >= minArea).sort((a, b) => b.area - a.area);
  const picked = big.slice(0, keys.length);
  /* порядок чтения: верхний ряд слева направо, затем нижний ряд слева направо */
  picked.sort((a, b) => {
    const acy = (a.minY + a.maxY) / 2,
      bcy = (b.minY + b.maxY) / 2;
    const ah = a.maxY - a.minY,
      bh = b.maxY - b.minY;
    const sameRow = Math.abs(acy - bcy) < Math.min(ah, bh) * 0.5;
    if (sameRow) return (a.minX + a.maxX) / 2 - (b.minX + b.maxX) / 2;
    return acy - bcy;
  });

  const KW = [0.02193, 0.228512, 0.499117, 0.228512, 0.02193];
  const out = [];
  for (let n = 0; n < keys.length; n++) {
    const key = keys[n];
    const comp = picked[n];
    if (!comp) {
      out.push({ key, error: "не найден патч на листе" });
      continue;
    }
    const pad = 6;
    const x0 = Math.max(0, comp.minX - pad),
      y0 = Math.max(0, comp.minY - pad);
    const x1 = Math.min(sw - 1, comp.maxX + pad),
      y1 = Math.min(sh - 1, comp.maxY + pad);
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1;

    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const s = ((y0 + y) * sw + x0) * 4;
      px.set(src.subarray(s, s + w * 4), y * w * 4);
    }
    /* прозрачность у пикселей, не попавших в пятно (плюс заливка от края ячейки) */
    const bg = new Uint8Array(w * h);
    const q = new Int32Array(w * h);
    let qh = 0,
      qt = 0;
    const isBgLocal = i => {
      if (labels[(y0 + ((i / w) | 0)) * sw + (x0 + (i % w))] !== comp.id) return true;
      const k = i * 4;
      const dr = px[k] - bgCol[0],
        dg = px[k + 1] - bgCol[1],
        db = px[k + 2] - bgCol[2];
      return dr * dr + dg * dg + db * db <= tol2;
    };
    const push = i => {
      if (!bg[i] && isBgLocal(i)) {
        bg[i] = 1;
        q[qt++] = i;
      }
    };
    for (let x = 0; x < w; x++) {
      push(x);
      push((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      push(y * w);
      push(y * w + w - 1);
    }
    while (qh < qt) {
      const i = q[qh++];
      const x = i % w,
        y = (i / w) | 0;
      if (x > 0) push(i - 1);
      if (x < w - 1) push(i + 1);
      if (y > 0) push(i - w);
      if (y < h - 1) push(i + w);
    }
    /* мягкая альфа-кромка */
    const mask = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = bg[i] ? 0 : 255;
    const tmp = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let d = -2; d <= 2; d++) s += mask[row + Math.max(0, Math.min(w - 1, x + d))] * KW[d + 2];
        tmp[row + x] = s;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let d = -2; d <= 2; d++) s += tmp[Math.max(0, Math.min(h - 1, y + d)) * w + x] * KW[d + 2];
        px[(y * w + x) * 4 + 3] = Math.min(px[(y * w + x) * 4 + 3], Math.round(s));
      }
    }

    /* обрезаем прозрачные поля */
    let minX = w,
      minY = h,
      maxX = -1,
      maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) {
      out.push({ key, error: "пустой патч после вырезания фона" });
      continue;
    }
    const bw = maxX - minX + 1,
      bh = maxY - minY + 1;
    const cell = document.createElement("canvas");
    cell.width = w;
    cell.height = h;
    cell.getContext("2d").putImageData(new ImageData(px, w, h), 0, 0);

    const innerW = Math.round(width * 0.98),
      innerH = Math.round(height * 0.98);
    const scale = Math.min(innerW / bw, innerH / bh);
    const nw = Math.max(1, Math.round(bw * scale)),
      nh = Math.max(1, Math.round(bh * scale));
    const final = document.createElement("canvas");
    final.width = width;
    final.height = height;
    const fctx = final.getContext("2d");
    fctx.imageSmoothingEnabled = true;
    fctx.imageSmoothingQuality = "high";
    fctx.drawImage(cell, minX, minY, bw, bh, Math.floor((width - nw) / 2), Math.floor((height - nh) / 2), nw, nh);
    out.push({ key, dataUrl: final.toDataURL("image/webp", quality), canvas: final });
  }

  /* пробный лист на тёмном фоне, как в списке тем сайта */
  const gap = 14;
  const pv = document.createElement("canvas");
  pv.width = keys.length * width + (keys.length + 1) * gap;
  pv.height = height + gap * 2 + 18;
  const pctx = pv.getContext("2d");
  pctx.fillStyle = "#14181c";
  pctx.fillRect(0, 0, pv.width, pv.height);
  pctx.font = "13px sans-serif";
  pctx.textAlign = "center";
  pctx.fillStyle = "#cfd6dd";
  out.forEach((item, i) => {
    const x = gap + i * (width + gap);
    if (item.canvas) pctx.drawImage(item.canvas, x, gap);
    pctx.fillText(item.key, x + width / 2, gap + height + 16);
  });
  return { width: sw, height: sh, out, preview: pv.toDataURL("image/png") };
}

async function main() {
  const sheetArg = path.resolve(opt("--sheet", path.join(ROOT, "tools", "bg", "patches.png")));
  const outDir = path.resolve(opt("--out-dir", path.join(ROOT, "tools", "bg", "sliced")));
  const width = Math.max(32, parseInt(opt("--width", "160"), 10) || 160);
  const quality = Math.min(100, Math.max(1, parseInt(opt("--quality", "92"), 10) || 92)) / 100;
  const tolerance = Math.min(120, Math.max(4, parseInt(opt("--tolerance", "46"), 10) || 46));

  const file = findSheet(sheetArg);
  if (!file) {
    console.error(`Лист не найден: ${sheetArg}. Положите картинку с патчами туда и запустите скрипт снова.`);
    return 1;
  }
  fs.mkdirSync(outDir, { recursive: true });

  const { browser, why } = await openBrowser();
  if (!browser) {
    console.error("Не удалось запустить браузер: " + why);
    return 1;
  }
  try {
    const page = await browser.newPage();
    await page.goto("data:text/html;charset=utf-8,<title>slice</title>");
    const ext = path.extname(file).toLowerCase();
    const dataUrl = `data:${MIME[ext] || "image/png"};base64,` + fs.readFileSync(file).toString("base64");
    const res = await page.evaluate(sliceInPage, { dataUrl, keys: KEYS, width, quality, tolerance });
    let ok = 0;
    for (const item of res.out) {
      if (item.error) {
        console.warn(`  ${item.key}: ${item.error}`);
        continue;
      }
      const b64 = item.dataUrl.slice(item.dataUrl.indexOf(",") + 1);
      fs.writeFileSync(path.join(outDir, `emblem-${item.key}.webp`), Buffer.from(b64, "base64"));
      ok++;
    }
    fs.writeFileSync(
      path.join(outDir, "preview.png"),
      Buffer.from(res.preview.slice(res.preview.indexOf(",") + 1), "base64")
    );
    console.log(`Лист ${path.basename(file)} (${res.width}x${res.height}): сохранено патчей ${ok} из ${KEYS.length}`);
    console.log(`Результат: ${outDir} (emblem-<ключ>.webp ${width}x${Math.round((width * 9) / 8)} и preview.png)`);
  } finally {
    await browser.close();
  }
  return 0;
}

main().then(
  code => process.exit(code),
  err => {
    console.error(err);
    process.exit(1);
  }
);
