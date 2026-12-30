/* Окно тем «Жетоны»: порядок жетонов и раскладка по рядам. Чистые функции, проверяются в test/theme-tags.test.mjs. */
export const TAG_H = 1.26; // высота жетона в долях ширины
export const HOLE = 0.1; // центр отверстия от верхнего края, в долях ширины

/* камера стоит так, чтобы единица сцены была равна CSS-пикселю */
export const cameraDistance = h => Math.max(1100, h * 1.75);

/* второй состав группировки висит сразу за первым */
export function orderThemes(themes) {
  const list = themes.filter(t => !t.pair);
  for (const t of themes) if (t.pair) list.splice(list.findIndex(x => x.key === t.pair) + 1, 0, t);
  return list;
}

export const isCompact = (w, h) => w < 600 || h < 420;

/* Число рядов подбирается так, чтобы жетон вышел самым крупным. Неполные ряды - со сдвигом от середины. */
export function layoutRows(count, w, h) {
  const compact = isCompact(w, h);
  const labelH = compact ? (h < 420 ? 40 : 32) : 43;
  const gap = compact ? 13 : 20;
  const side = compact ? 3 : Math.max(24, w * 0.035);
  let best = null;
  for (let rows = 1; rows <= 6; rows++) {
    const base = Math.floor(count / rows),
      extra = count - base * rows;
    const counts = Array(rows).fill(base);
    if (extra === rows - 1) counts.fill(base + 1, 0, rows - 1);
    else for (let i = 0; i < extra; i++) counts[(Math.floor(rows / 2) + i) % rows]++;
    const stepX = Math.min((w - side * 2) / (base + (extra ? 1 : 0)), compact ? 999 : 236);
    const stepY = h / rows;
    const tagW = Math.min(stepX * (compact ? 0.75 : 0.66), (stepY - labelH - gap) / TAG_H);
    if (!best || tagW > best.tagW) best = { tagW, stepX, stepY, counts, labelH, gap };
  }
  return best;
}

/* оба состава одной группировки не должны разойтись по разным рядам: at - номер второго состава в общем порядке */
export function keepPair(counts, at) {
  const breaks = list => {
    let n = 0;
    return list.some(c => (n += c) === at);
  };
  const out = [...counts];
  for (let i = 0; i < counts.length && breaks(out); i++) out.push(out.shift());
  return out;
}
