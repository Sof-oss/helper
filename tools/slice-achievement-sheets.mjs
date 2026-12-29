#!/usr/bin/env node
/* Нарезка сгенерированных 3x3 листов достижений в assets/achievements/<id>.webp.
   Работает без Python: картинку режет Chrome/Edge через playwright-core (как build-previews.js).

   Использование из корня репозитория:
     node tools/slice-achievement-sheets.mjs
     node tools/slice-achievement-sheets.mjs --only sheet-01
   Флаги:
     --sheets-dir DIR   папка с листами (по умолчанию tools/sheets)
     --out-dir DIR      куда сохранять значки (по умолчанию assets/achievements)
     --size N           итоговый размер квадрата в пикселях (по умолчанию 512)
     Копия 160x160 сохраняется рядом в s/<id>.webp автоматически.
     --quality N        качество WebP 0..100 (по умолчанию 88)
     --threshold N      порог яркости чёрного фона 0..60 (по умолчанию 22)
     --keep-bg          не удалять чёрный фон вокруг медальона
     --only sheet-01    нарезать только указанный лист
*/
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { openBrowser } = require(path.join(ROOT, "build-chrome.js"));

const EXTS = [".png", ".webp", ".jpg", ".jpeg"];
const MIME = { ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const key = name.startsWith("--") ? name : "--" + name;
  const i = argv.indexOf(key);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : def;
};
const flag = name => argv.includes("--" + name);

function findSheet(sheetsDir, name) {
  for (const ext of EXTS) {
    const file = path.join(sheetsDir, name + ext);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

/* Всё резание происходит в браузере: рисуем лист на canvas, заливаем чёрный фон с края
   ячейки в прозрачность, мягко сглаживаем кромку и вписываем медальон в квадрат size×size. */
async function sliceInPage({ dataUrl, ids, cols, rows, size, quality, threshold, keepBg }) {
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
  const cw = sw / cols,
    ch = sh / rows;

  /* веса гауссова размытия маски (sigma 0.8, радиус 2) - как ImageFilter.GaussianBlur(0.8) */
  const KW = [0.02193, 0.228512, 0.499117, 0.228512, 0.02193];
  const out = [];

  for (let idx = 0; idx < ids.length; idx++) {
    const id = ids[idx];
    if (!id) continue;
    const r = Math.floor(idx / cols),
      c = idx % cols;
    /* отступ 1% по краю ячейки отсекает случайные артефакты соседних ячеек */
    const x0 = Math.round(c * cw + cw * 0.01),
      y0 = Math.round(r * ch + ch * 0.01);
    const x1 = Math.round((c + 1) * cw - cw * 0.01),
      y1 = Math.round((r + 1) * ch - ch * 0.01);
    const w = x1 - x0,
      h = y1 - y0;

    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const s = ((y0 + y) * sw + x0) * 4;
      px.set(src.subarray(s, s + w * 4), y * w * 4);
    }

    if (!keepBg) {
      /* заливка (flood-fill) от всех четырёх границ ячейки: внутренние тёмные участки медали не трогаем */
      const bg = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let qh = 0,
        qt = 0;
      const isBg = i => {
        const k = i * 4;
        return px[k + 3] < 20 || (px[k] <= threshold && px[k + 1] <= threshold && px[k + 2] <= threshold);
      };
      const push = i => {
        if (!bg[i] && isBg(i)) {
          bg[i] = 1;
          queue[qt++] = i;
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
        const i = queue[qh++];
        const x = i % w,
          y = (i / w) | 0;
        if (x > 0) push(i - 1);
        if (x < w - 1) push(i + 1);
        if (y > 0) push(i - w);
        if (y < h - 1) push(i + w);
      }

      /* мягкая альфа-кромка: гауссово размытие маски "не фон" */
      const mask = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) mask[i] = bg[i] ? 0 : 255;
      const tmp = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          let s = 0;
          for (let d = -2; d <= 2; d++) {
            const xx = Math.max(0, Math.min(w - 1, x + d));
            s += mask[row + xx] * KW[d + 2];
          }
          tmp[row + x] = s;
        }
      }
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let s = 0;
          for (let d = -2; d <= 2; d++) {
            const yy = Math.max(0, Math.min(h - 1, y + d));
            s += tmp[yy * w + x] * KW[d + 2];
          }
          const k = (y * w + x) * 4;
          px[k + 3] = Math.min(px[k + 3], Math.round(s));
        }
      }
    }

    /* обрезаем прозрачные поля и вписываем медальон в квадрат с отступом 5% */
    let minX = w,
      minY = h,
      maxX = -1,
      maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) {
      out.push({ id, error: "пустая ячейка" });
      continue;
    }
    const bw = maxX - minX + 1,
      bh = maxY - minY + 1;
    const cell = document.createElement("canvas");
    cell.width = w;
    cell.height = h;
    cell.getContext("2d").putImageData(new ImageData(px, w, h), 0, 0);

    const inner = Math.max(1, Math.round(size * 0.9));
    const scale = Math.min(inner / bw, inner / bh);
    const nw = Math.max(1, Math.round(bw * scale)),
      nh = Math.max(1, Math.round(bh * scale));
    const final = document.createElement("canvas");
    final.width = size;
    final.height = size;
    const fctx = final.getContext("2d");
    fctx.imageSmoothingEnabled = true;
    fctx.imageSmoothingQuality = "high";
    fctx.drawImage(cell, minX, minY, bw, bh, Math.floor((size - nw) / 2), Math.floor((size - nh) / 2), nw, nh);
    const small = document.createElement("canvas");
    small.width = 160;
    small.height = 160;
    const smallCtx = small.getContext("2d");
    smallCtx.imageSmoothingEnabled = true;
    smallCtx.imageSmoothingQuality = "high";
    smallCtx.drawImage(final, 0, 0, 160, 160);
    out.push({
      id,
      dataUrl: final.toDataURL("image/webp", quality),
      smallDataUrl: small.toDataURL("image/webp", 0.74)
    });
  }
  return { width: sw, height: sh, out };
}

async function main() {
  const manifestPath = opt("--manifest", path.join(ROOT, "tools", "achievement-sheets.json"));
  const sheetsDir = path.resolve(opt("--sheets-dir", path.join(ROOT, "tools", "sheets")));
  const outDir = path.resolve(opt("--out-dir", path.join(ROOT, "assets", "achievements")));
  const size = Math.max(16, parseInt(opt("--size", "512"), 10) || 512);
  const quality = Math.min(100, Math.max(1, parseInt(opt("--quality", "88"), 10) || 88)) / 100;
  const threshold = Math.min(60, Math.max(0, parseInt(opt("--threshold", "22"), 10) || 22));
  const keepBg = flag("keep-bg");
  const only = opt("--only", "");

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const [cols, rows] = manifest.grid || [3, 3];
  const sheets = manifest.sheets || {};
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.join(outDir, "s"), { recursive: true });

  if (!fs.existsSync(sheetsDir)) {
    fs.mkdirSync(sheetsDir, { recursive: true });
    console.log(`Создана папка ${sheetsDir}. Положите туда sheet-01.png .. sheet-25.png и запустите скрипт снова.`);
    return 0;
  }

  const { browser, why } = await openBrowser();
  if (!browser) {
    console.error("Не удалось запустить браузер: " + why);
    return 1;
  }
  let processedSheets = 0,
    processedBadges = 0;
  const missing = [];
  try {
    const page = await browser.newPage();
    const blank = "data:text/html;charset=utf-8,<title>slice</title>";
    await page.goto(blank);
    for (const [sheetName, ids] of Object.entries(sheets)) {
      if (only && sheetName !== only) continue;
      const file = findSheet(sheetsDir, sheetName);
      if (!file) {
        missing.push(sheetName);
        continue;
      }
      const ext = path.extname(file).toLowerCase();
      const dataUrl = `data:${MIME[ext] || "image/png"};base64,` + fs.readFileSync(file).toString("base64");
      const res = await page.evaluate(sliceInPage, {
        dataUrl,
        ids,
        cols,
        rows,
        size,
        quality,
        threshold,
        keepBg
      });
      let count = 0;
      for (const item of res.out) {
        if (item.error) {
          console.warn(`  ${sheetName}: ${item.id} - ${item.error}`);
          continue;
        }
        const b64 = item.dataUrl.slice(item.dataUrl.indexOf(",") + 1);
        fs.writeFileSync(path.join(outDir, item.id + ".webp"), Buffer.from(b64, "base64"));
        const smallB64 = item.smallDataUrl.slice(item.smallDataUrl.indexOf(",") + 1);
        fs.writeFileSync(path.join(outDir, "s", item.id + ".webp"), Buffer.from(smallB64, "base64"));
        count++;
      }
      processedSheets++;
      processedBadges += count;
      console.log(`OK ${path.basename(file)} (${res.width}x${res.height}) -> ${count} значков`);
    }
  } finally {
    await browser.close();
  }
  console.log(`\nИтого: обработано листов ${processedSheets}, сохранено значков ${processedBadges}.`);
  if (missing.length) console.log(`Ещё не добавлены (${missing.length}): ${missing.join(", ")}`);
  return 0;
}

main().then(
  code => process.exit(code),
  err => {
    console.error(err);
    process.exit(1);
  }
);
