#!/usr/bin/env python3
"""Автоматическая нарезка сгенерированных 3x3 листов достижений в assets/achievements/<id>.webp.

Использование:
  1. Положите сгенерированные картинки в tools/sheets/ с именами sheet-01.png .. sheet-25.png
     (поддерживаются форматы .png, .webp, .jpg, .jpeg).
  2. Запустите из корня репозитория:
       python3 tools/slice-achievement-sheets.py
  Если Python не установлен (или в Windows команда python открывает Microsoft Store),
  используйте Node-версию с тем же результатом:
       node tools/slice-achievement-sheets.mjs
  Дополнительные флаги:
    --sheets-dir DIR   папка с листами (по умолчанию tools/sheets)
    --out-dir DIR      куда сохранять значки (по умолчанию assets/achievements)
    --size N           итоговый размер квадрата в пикселях (по умолчанию 512)
    Копия 160x160 сохраняется рядом в s/<id>.webp автоматически.
    --keep-bg          не удалять чёрный фон вокруг медальона
    --threshold N      порог яркости чёрного фона 0..60 (по умолчанию 22)
    --only sheet-01    нарезать только указанный лист
"""
from __future__ import annotations

import argparse
from collections import deque
import json
import os
from pathlib import Path
import sys

try:
    from PIL import Image, ImageFilter
except ImportError:
    sys.exit("Нужен Pillow: установите командой `pip install pillow`")


EXTS = (".png", ".webp", ".jpg", ".jpeg")


def remove_outer_black_bg(cell: Image.Image, threshold: int = 22) -> Image.Image:
    """Заливка (flood-fill) чисто чёрного фона с границ ячейки в прозрачность.
    Внутренние тёмные участки медали не затрагиваются, кромка мягко сглаживается."""
    rgba = cell.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = bytearray(w * h)
    bg_mask = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def is_bg(x: int, y: int) -> bool:
        r, g, b, a = px[x, y]
        return a < 20 or (r <= threshold and g <= threshold and b <= threshold)

    # Стартуем от всех 4 границ ячейки
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx] and is_bg(x, y):
                visited[idx] = 1
                q.append((x, y))
    for y in range(1, h - 1):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx] and is_bg(x, y):
                visited[idx] = 1
                q.append((x, y))

    while q:
        x, y = q.popleft()
        bg_mask[y * w + x] = 255
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx] and is_bg(nx, ny):
                    visited[nidx] = 1
                    q.append((nx, ny))

    # Мягкий антиалиасинг границы (1px размытие альфа-маски)
    mask_img = Image.frombytes("L", (w, h), bytes(255 - v for v in bg_mask))
    soft_mask = mask_img.filter(ImageFilter.GaussianBlur(radius=0.8))
    alpha = rgba.getchannel("A")
    # Объединяем исходную альфу и новую маску
    apx = alpha.load()
    mpx = soft_mask.load()
    for y in range(h):
        for x in range(w):
            a_val = min(apx[x, y], mpx[x, y])
            if bg_mask[y * w + x]:
                a_val = min(a_val, mpx[x, y])
            px[x, y] = (px[x, y][0], px[x, y][1], px[x, y][2], a_val)

    return rgba


def fit_square(img: Image.Image, size: int, pad_ratio: float = 0.05) -> Image.Image:
    """Обрезает прозрачные поля и центрирует медальон на квадрате size x size."""
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    w, h = img.size
    if w == 0 or h == 0:
        return Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inner = max(1, int(round(size * (1.0 - 2.0 * pad_ratio))))
    scale = min(inner / w, inner / h)
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    # Без маски: исходная альфа уже есть в resized, повторная маска затемняет полупрозрачный край.
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def find_sheet_file(sheets_dir: Path, sheet_name: str) -> Path | None:
    for ext in EXTS:
        p = sheets_dir / f"{sheet_name}{ext}"
        if p.is_file():
            return p
    return None


def main() -> int:
    script_dir = Path(__file__).resolve().parent
    repo_root = script_dir.parent

    parser = argparse.ArgumentParser(description="Нарезка 3x3 листов достижений в WebP-значки.")
    parser.add_argument("--manifest", default=str(script_dir / "achievement-sheets.json"))
    parser.add_argument("--sheets-dir", default=str(script_dir / "sheets"))
    parser.add_argument("--out-dir", default=str(repo_root / "assets" / "achievements"))
    parser.add_argument("--size", type=int, default=512)
    parser.add_argument("--quality", type=int, default=88)
    parser.add_argument("--threshold", type=int, default=22)
    parser.add_argument("--keep-bg", action="store_true")
    parser.add_argument("--only", default="", help="Обработать только один лист, например sheet-01")
    args = parser.parse_args()

    manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    cols, rows = manifest.get("grid", [3, 3])
    sheets: dict[str, list[str | None]] = manifest["sheets"]

    sheets_dir = Path(args.sheets_dir)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    small_dir = out_dir / "s"
    small_dir.mkdir(parents=True, exist_ok=True)

    if not sheets_dir.exists():
        sheets_dir.mkdir(parents=True, exist_ok=True)
        print(f"Создана папка {sheets_dir}. Положите туда sheet-01.png .. sheet-25.png и запустите скрипт снова.")
        return 0

    processed_sheets = 0
    processed_badges = 0
    missing_sheets: list[str] = []

    for sheet_name, ids in sheets.items():
        if args.only and sheet_name != args.only:
            continue
        sheet_path = find_sheet_file(sheets_dir, sheet_name)
        if not sheet_path:
            missing_sheets.append(sheet_name)
            continue

        img = Image.open(sheet_path).convert("RGBA")
        sw, sh = img.size
        cw = sw / cols
        ch = sh / rows
        count_here = 0

        for idx, ach_id in enumerate(ids):
            if not ach_id:
                continue
            r = idx // cols
            c = idx % cols
            # Небольшой внутренний отступ 1% по краю ячейки отсекает случайные артефакты соседних ячеек
            mx = cw * 0.01
            my = ch * 0.01
            box = (
                int(round(c * cw + mx)),
                int(round(r * ch + my)),
                int(round((c + 1) * cw - mx)),
                int(round((r + 1) * ch - my)),
            )
            cell = img.crop(box)
            if not args.keep_bg:
                cell = remove_outer_black_bg(cell, threshold=args.threshold)
            final = fit_square(cell, args.size)
            out_path = out_dir / f"{ach_id}.webp"
            final.save(out_path, "WEBP", quality=args.quality, method=6)
            final.resize((160, 160), Image.Resampling.LANCZOS).save(
                small_dir / f"{ach_id}.webp", "WEBP", quality=74, method=6
            )
            count_here += 1
            processed_badges += 1

        processed_sheets += 1
        print(f"OK {sheet_path.name} ({sw}x{sh}) -> {count_here} значков в {out_dir}")

    print(f"\nИтого: обработано листов {processed_sheets}, сохранено значков {processed_badges}.")
    if missing_sheets:
        print(f"Ещё не добавлены ({len(missing_sheets)}): {', '.join(missing_sheets)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
