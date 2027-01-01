/**
 * Turns a phone photo or scan of a biodata into the flat, upright, evenly lit page that OCR reads best.
 * Pure functions on 8-bit grey images, so they run the same in every browser and can be tested without a canvas.
 */

export interface Gray {
  data: Uint8Array;
  width: number;
  height: number;
}

export type Point = [number, number];

export function toGray(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    data[i] = (rgba[p]! * 77 + rgba[p + 1]! * 150 + rgba[p + 2]! * 29) >> 8;
  }
  return { data, width, height };
}

/**
 * Ink-aware grayscale conversion: preserves colorful Indian wedding card headings
 * (gold, saffron, crimson, maroon, teal) as crisp dark ink against warm cream backgrounds
 * instead of washing out bright gold/orange labels to pale gray.
 */
export function toInkGray(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const r = rgba[p]!;
    const g = rgba[p + 1]!;
    const b = rgba[p + 2]!;
    const lum = (r * 77 + g * 150 + b * 29) >> 8;
    const minCh = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const maxCh = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const chroma = maxCh - minCh;
    // Saturated colored text (e.g. gold/orange/teal labels on cream paper) drops low in its darkest channel.
    if (chroma >= 40 && maxCh < 240 && minCh < 190) {
      data[i] = (lum * 45 + minCh * 55) / 100 | 0;
    } else {
      data[i] = lum;
    }
  }
  return { data, width, height };
}

/** Area-averaging shrink, used to analyse a page quickly. */
export function shrink(src: Gray, longSide: number): Gray {
  const scale = longSide / Math.max(src.width, src.height);
  if (scale >= 1) return src;
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const sum = new Float64Array(width * height);
  const count = new Uint32Array(width * height);
  for (let y = 0; y < src.height; y++) {
    const ty = Math.min(height - 1, (y * height) / src.height) | 0;
    for (let x = 0; x < src.width; x++) {
      const t = ty * width + (Math.min(width - 1, (x * width) / src.width) | 0);
      sum[t]! += src.data[y * src.width + x]!;
      count[t]!++;
    }
  }
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = count[i] ? sum[i]! / count[i]! : 255;
  return { data, width, height };
}

function percentile(hist: Uint32Array, total: number, q: number): number {
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc >= total * q) return v;
  }
  return 255;
}

function otsu(data: Uint8Array): number {
  const hist = new Uint32Array(256);
  for (const v of data) hist[v]!++;
  let all = 0;
  for (let t = 0; t < 256; t++) all += t * hist[t]!;
  let below = 0;
  let sumBelow = 0;
  let best = 127;
  let bestVar = -1;
  for (let t = 0; t < 255; t++) {
    below += hist[t]!;
    sumBelow += t * hist[t]!;
    const above = data.length - below;
    if (!below || !above) continue;
    const diff = sumBelow / below - (all - sumBelow) / above;
    const between = below * above * diff * diff;
    if (between > bestVar) {
      bestVar = between;
      best = t;
    }
  }
  return best;
}

/**
 * The four corners of a sheet of paper photographed against a darker surface, or null when the page already fills the
 * picture. It only answers when the surroundings are darker on at least three sides, so a screenshot with one coloured
 * header is never cropped.
 */
export function findPageQuad(src: Gray): [Point, Point, Point, Point] | null {
  const small = shrink(src, 400);
  const { data, width: w, height: h } = small;
  if (w < 80 || h < 80) return null;
  const cut = otsu(data);

  // Largest connected bright region.
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  let best = 0;
  let bestSize = 0;
  for (let start = 0, next = 1; start < data.length; start++) {
    if (label[start] || data[start]! <= cut) continue;
    let top = 0;
    let size = 0;
    stack[top++] = start;
    label[start] = next;
    while (top) {
      const i = stack[--top]!;
      size++;
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < data.length && !label[j] && data[j]! > cut) {
          label[j] = next;
          stack[top++] = j;
        }
      }
    }
    if (size > bestSize) {
      best = next;
      bestSize = size;
    }
    next++;
  }
  if (bestSize < w * h * 0.25) return null;

  const corners: Point[] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const score = [Infinity, -Infinity, -Infinity, Infinity];
  for (let i = 0; i < data.length; i++) {
    if (label[i] !== best) continue;
    const x = i % w;
    const y = (i / w) | 0;
    const reach = [x + y, x - y, x + y, x - y] as const;
    for (let c = 0; c < 4; c++) {
      // Top-left and bottom-left are minima, the other two maxima.
      if (c === 0 || c === 3 ? reach[c]! < score[c]! : reach[c]! > score[c]!) {
        score[c] = reach[c]!;
        corners[c] = [x, y];
      }
    }
  }
  const [tl, tr, br, bl] = corners as [Point, Point, Point, Point];
  const area =
    Math.abs(
      tl[0] * tr[1] - tr[0] * tl[1] + tr[0] * br[1] - br[0] * tr[1] + br[0] * bl[1] - bl[0] * br[1] + bl[0] * tl[1] - tl[0] * bl[1],
    ) / 2;
  if (area < w * h * 0.25 || area > w * h * 0.93) return null;

  // Is what lies outside the sheet darker, side by side? Compare a strip just inside the frame with the paper.
  const paper: number[] = [];
  for (let i = 0; i < data.length; i += 7) if (label[i] === best) paper.push(data[i]!);
  paper.sort((a, b) => a - b);
  const paperLevel = paper[paper.length >> 1] ?? 255;
  const band = Math.max(2, Math.round(Math.min(w, h) * 0.02));
  const sides = [
    (_x: number, y: number) => y < band,
    (x: number) => x >= w - band,
    (_x: number, y: number) => y >= h - band,
    (x: number) => x < band,
  ];
  let darkSides = 0;
  for (const inSide of sides) {
    let dark = 0;
    let total = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!inSide(x, y)) continue;
        total++;
        if (data[y * w + x]! < paperLevel - 45) dark++;
      }
    }
    if (dark > total * 0.6) darkSides++;
  }
  if (darkSides < 3) return null;

  const k = src.width / w;
  return corners.map(([x, y]) => [x * k, y * k]) as [Point, Point, Point, Point];
}

/** Solves the 3×3 perspective transform that maps each `from` point onto its `to` point. */
function homography(from: Point[], to: Point[]): number[] {
  const m: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i]!;
    const [u, v] = to[i]!;
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r;
    [m[col], m[pivot]] = [m[pivot]!, m[col]!];
    for (let r = 0; r < 8; r++) {
      if (r === col || !m[col]![col]) continue;
      const f = m[r]![col]! / m[col]![col]!;
      for (let c = col; c < 9; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  return [...m.map((row, i) => row[8]! / row[i]!), 1];
}

function sample(src: Gray, x: number, y: number): number {
  if (x < 0 || y < 0 || x > src.width - 1 || y > src.height - 1) return 255;
  const x0 = x | 0;
  const y0 = y | 0;
  const x1 = Math.min(src.width - 1, x0 + 1);
  const y1 = Math.min(src.height - 1, y0 + 1);
  const fx = x - x0;
  const fy = y - y0;
  const top = src.data[y0 * src.width + x0]! * (1 - fx) + src.data[y0 * src.width + x1]! * fx;
  const bottom = src.data[y1 * src.width + x0]! * (1 - fx) + src.data[y1 * src.width + x1]! * fx;
  return top * (1 - fy) + bottom * fy;
}

/** Flattens the quadrilateral into a rectangle. */
export function warp(src: Gray, quad: [Point, Point, Point, Point]): Gray {
  const [tl, tr, br, bl] = quad;
  const len = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const width = Math.max(1, Math.round(Math.max(len(tl, tr), len(bl, br))));
  const height = Math.max(1, Math.round(Math.max(len(tl, bl), len(tr, br))));
  const h = homography([[0, 0], [width - 1, 0], [width - 1, height - 1], [0, height - 1]], quad);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = h[6]! * x + h[7]! * y + 1;
      data[y * width + x] = sample(src, (h[0]! * x + h[1]! * y + h[2]!) / d, (h[3]! * x + h[4]! * y + h[5]!) / d);
    }
  }
  return { data, width, height };
}

/**
 * Evens out the lighting: the paper's own brightness is estimated tile by tile and divided away, which removes shadows,
 * folds, coloured card stock and faded ink's grey cast. Light-on-dark artwork is inverted first.
 */
export function flattenLighting(src: Gray): Gray {
  const { width: w, height: h } = src;
  let data = src.data;
  const centre = new Uint32Array(256);
  let n = 0;
  for (let y = h >> 3; y < h - (h >> 3); y += 3) {
    for (let x = w >> 3; x < w - (w >> 3); x += 3) {
      centre[data[y * w + x]!]!++;
      n++;
    }
  }
  if (n && percentile(centre, n, 0.5) < 100) {
    data = data.map((v) => 255 - v);
  } else if (w >= 48 && h >= 48) {
    // Mixed cards (e.g. dark maroon/navy top header banner with white name text + light cream body):
    // find contiguous horizontal dark runs whose interior strip is dark (< 88 median) and carries bright text,
    // inverting the whole banner run (including its dark top/bottom padding) to light-paper ink.
    const bandH = Math.max(4, Math.min(16, Math.round(h / 45)));
    const xStart = Math.floor(w * 0.16);
    const xEnd = Math.ceil(w * 0.84);
    const bands = Math.ceil(h / bandH);
    const rowDark = new Uint8Array(bands);
    const bandBright = new Uint32Array(bands);
    const bandTotal = new Uint32Array(bands);
    const bandHist = new Uint32Array(256);
    let anyDarkBand = false;
    for (let b = 0; b < bands; b++) {
      bandHist.fill(0);
      let bCount = 0;
      let brightInk = 0;
      const y0 = b * bandH;
      const y1 = Math.min(h, y0 + bandH);
      for (let y = y0; y < y1; y++) {
        for (let x = xStart; x < xEnd; x += 2) {
          const px = data[y * w + x]!;
          bandHist[px]!++;
          if (px > 165) brightInk++;
          bCount++;
        }
      }
      bandBright[b] = brightInk;
      bandTotal[b] = bCount;
      if (bCount >= 16 && percentile(bandHist, bCount, 0.5) < 88) {
        rowDark[b] = 1;
        anyDarkBand = true;
      }
    }
    if (anyDarkBand) {
      const mutable = new Uint8Array(data);
      let runStart = -1;
      for (let b = 0; b <= bands; b++) {
        if (b < bands && rowDark[b]) {
          if (runStart < 0) runStart = b;
        } else if (runStart >= 0) {
          let runBright = 0;
          let runTotal = 0;
          for (let k = runStart; k < b; k++) {
            runBright += bandBright[k]!;
            runTotal += bandTotal[k]!;
          }
          const runShare = runTotal ? runBright / runTotal : 0;
          if (b - runStart >= 2 && runShare >= 0.006 && runShare <= 0.45) {
            const y0 = runStart * bandH;
            const y1 = Math.min(h, b * bandH);
            for (let y = y0; y < y1; y++) {
              const rOff = y * w;
              for (let x = 0; x < w; x++) mutable[rOff + x] = 255 - mutable[rOff + x]!;
            }
          }
          runStart = -1;
        }
      }
      data = mutable;
    }
  }

  const tile = Math.max(16, Math.round(Math.max(w, h) / 60));
  const cols = Math.ceil(w / tile);
  const rows = Math.ceil(h / tile);
  const level = new Float32Array(cols * rows);
  const hist = new Uint32Array(256);
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      hist.fill(0);
      let count = 0;
      for (let y = ty * tile; y < Math.min(h, (ty + 1) * tile); y += 2) {
        for (let x = tx * tile; x < Math.min(w, (tx + 1) * tile); x += 2) {
          hist[data[y * w + x]!]!++;
          count++;
        }
      }
      level[ty * cols + tx] = Math.max(40, percentile(hist, count, 0.85));
    }
  }
  const smooth = new Float32Array(cols * rows);
  const near: number[] = [];
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      near.length = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = Math.min(rows - 1, Math.max(0, ty + dy));
          near.push(level[yy * cols + Math.min(cols - 1, Math.max(0, tx + dx))]!);
        }
      }
      near.sort((a, b) => a - b);
      smooth[ty * cols + tx] = near[5]!;
    }
  }

  const out = new Uint8Array(w * h);
  const result = new Uint32Array(256);
  for (let y = 0; y < h; y++) {
    const gy = Math.min(rows - 1, Math.max(0, y / tile - 0.5));
    const y0 = gy | 0;
    const y1 = Math.min(rows - 1, y0 + 1);
    for (let x = 0; x < w; x++) {
      const gx = Math.min(cols - 1, Math.max(0, x / tile - 0.5));
      const x0 = gx | 0;
      const x1 = Math.min(cols - 1, x0 + 1);
      const top = smooth[y0 * cols + x0]! * (1 - (gx - x0)) + smooth[y0 * cols + x1]! * (gx - x0);
      const bottom = smooth[y1 * cols + x0]! * (1 - (gx - x0)) + smooth[y1 * cols + x1]! * (gx - x0);
      const bg = top * (1 - (gy - y0)) + bottom * (gy - y0);
      const v = Math.min(255, (data[y * w + x]! * 255) / bg) | 0;
      out[y * w + x] = v;
      result[v]!++;
    }
  }
  // Pull the darkest ink to black so that faded prints keep their thin strokes.
  const black = Math.min(150, percentile(result, out.length, 0.01));
  if (black > 20) {
    const lut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) lut[v] = Math.max(0, Math.min(255, ((v - black) * 255) / (255 - black)));
    for (let i = 0; i < out.length; i++) out[i] = lut[out[i]!]!;
  }
  return { data: out, width: w, height: h };
}

/** How sharply the ink falls into separate rows (or columns) when sheared by `slope`: text lines make this spike. */
function lineSharpness(ink: Int32Array, width: number, size: number, slope: number, vertical: boolean): number {
  const bins = new Float64Array(size * 2);
  for (const i of ink) {
    const x = i % width;
    const y = (i / width) | 0;
    const at = vertical ? x - y * slope : y - x * slope;
    bins[Math.max(0, Math.min(bins.length - 1, Math.round(at) + (size >> 1)))]!++;
  }
  let total = 0;
  for (let i = 1; i < bins.length; i++) total += (bins[i]! - bins[i - 1]!) ** 2;
  return ink.length ? total / ink.length : 0;
}

/**
 * The tilt of the text in degrees (positive means lines fall towards the right) and whether the lines run up the page,
 * meaning the picture is lying on its side.
 */
export function detectSkew(flat: Gray): { degrees: number; sideways: boolean } {
  const small = shrink(flat, 900);
  const { width: w, height: h } = small;
  const marks: number[] = [];
  // Thin strokes only: photographs and solid bands would otherwise outweigh the text.
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (small.data[i]! >= 170) continue;
      const solid = small.data[i - 2]! < 170 && small.data[i + 2]! < 170 && small.data[i - 2 * w]! < 170 && small.data[i + 2 * w]! < 170;
      if (!solid) marks.push(i);
    }
  }
  const step = Math.max(1, Math.floor(marks.length / 40_000));
  const ink = Int32Array.from(marks.filter((_, i) => i % step === 0));
  if (ink.length < 200) return { degrees: 0, sideways: false };

  const search = (vertical: boolean) => {
    const size = Math.max(w, h);
    const at = (deg: number) => lineSharpness(ink, w, size, Math.tan((deg * Math.PI) / 180), vertical);
    let deg = 0;
    let score = at(0);
    for (let a = -15; a <= 15; a++) {
      const s = at(a);
      if (s > score) {
        score = s;
        deg = a;
      }
    }
    for (let a = deg - 0.8; a <= deg + 0.8; a += 0.2) {
      const s = at(a);
      if (s > score) {
        score = s;
        deg = a;
      }
    }
    return { deg, score };
  };
  const rows = search(false);
  const columns = search(true);
  const sideways = columns.score > rows.score * 1.25;
  const degrees = sideways ? columns.deg : rows.deg;
  return { degrees: Math.abs(degrees) < 0.3 ? 0 : Math.round(degrees * 10) / 10, sideways };
}

/** Rotates by `degrees` clockwise about the centre, growing the canvas so nothing is cut off. */
export function rotate(src: Gray, degrees: number): Gray {
  if (!degrees) return src;
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const width = Math.ceil(Math.abs(src.width * cos) + Math.abs(src.height * sin) - 1e-6);
  const height = Math.ceil(Math.abs(src.width * sin) + Math.abs(src.height * cos) - 1e-6);
  const data = new Uint8Array(width * height);
  const cx = (src.width - 1) / 2;
  const cy = (src.height - 1) / 2;
  const ox = (width - 1) / 2;
  const oy = (height - 1) / 2;
  const quarter = degrees % 90 === 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sx = cx + (x - ox) * cos + (y - oy) * sin;
      let sy = cy - (x - ox) * sin + (y - oy) * cos;
      if (quarter) {
        sx = Math.round(sx);
        sy = Math.round(sy);
      }
      data[y * width + x] = sample(src, sx, sy);
    }
  }
  return { data, width, height };
}

/**
 * Removes table borders, underlines and dotted form lines, which OCR otherwise reads as letters or lets glue to them.
 * Devanagari's head line survives: it never runs longer than one word.
 */
export function removeRules(src: Gray): Gray {
  const { width: w, height: h } = src;
  const out = src.data.slice();
  const ink = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src.data[y * w + x]! < 180;
  const erase = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = 255;
  };
  const longRow = Math.max(60, Math.round(w * 0.16));
  const longColumn = Math.max(60, Math.round(h * 0.06));
  const dot = Math.max(3, Math.round(w / 350));
  // A ruled line is thin. A filled header band or the head line of a large title has more ink just beside it.
  const reach = Math.max(6, Math.round(w / 220));
  const sparse = (from: number, to: number, at: (i: number) => boolean) => {
    let filled = 0;
    for (let i = from; i <= to; i++) if (at(i)) filled++;
    return filled <= (to - from + 1) * 0.15;
  };

  for (let y = 0; y < h; y++) {
    let chain: Array<[number, number]> = [];
    const flush = () => {
      // Many small, separate, evenly spaced marks across a wide stretch: a dotted line to write on.
      if (chain.length >= 15 && chain[chain.length - 1]![1] - chain[0]![0] >= w * 0.1) {
        for (const [a, b] of chain) for (let x = a - 1; x <= b + 1; x++) for (let d = -1; d <= 1; d++) erase(x, y + d);
      }
      chain = [];
    };
    for (let x = 0; x < w; x++) {
      if (!ink(x, y)) continue;
      const from = x;
      while (ink(x + 1, y)) x++;
      const length = x - from + 1;
      if (length >= longRow && sparse(from, x, (i) => ink(i, y - reach)) && sparse(from, x, (i) => ink(i, y + reach))) {
        for (let i = from; i <= x; i++) for (let d = -1; d <= 1; d++) erase(i, y + d);
        continue;
      }
      const mid = (from + x) >> 1;
      const isolated = length <= dot + 1 && !ink(mid, y - dot - 1) && !ink(mid, y + dot + 1);
      if (isolated) {
        if (chain.length && from - chain[chain.length - 1]![1] > dot * 5) flush();
        chain.push([from, x]);
      }
    }
    flush();
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (!ink(x, y)) continue;
      const from = y;
      while (ink(x, y + 1)) y++;
      if (y - from + 1 >= longColumn && sparse(from, y, (i) => ink(x - reach, i)) && sparse(from, y, (i) => ink(x + reach, i)))
        for (let i = from; i <= y; i++) for (let d = -1; d <= 1; d++) erase(x + d, i);
    }
  }
  return { data: out, width: w, height: h };
}

/** The whole clean-up: cut out the sheet, even the light, stand it upright, take out the rules. */
export function prepareDocument(source: Gray): { page: Gray; sideways: boolean; cropped: boolean; degrees: number } {
  const quad = findPageQuad(source);
  const sheet = quad ? warp(source, quad) : source;
  let page = flattenLighting(sheet);
  const skew = detectSkew(page);
  if (skew.sideways) page = rotate(page, 90);
  // After a quarter turn the remaining tilt is measured afresh.
  const degrees = skew.sideways ? detectSkew(page).degrees : skew.degrees;
  if (degrees) page = rotate(page, -degrees);
  return { page: removeRules(page), sideways: skew.sideways, cropped: Boolean(quad), degrees };
}
