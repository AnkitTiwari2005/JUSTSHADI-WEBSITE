/**
 * Packs a rendered report page as a palette ("indexed colour") image for the PDF.
 * Report pages are flat artwork and text, so a few dozen colours reproduce them exactly to the eye,
 * stay sharp (no JPEG blur around letters) and take much less space than JPEG at the same resolution.
 */
export interface PaletteImage {
  /** RGB triples. */
  palette: Uint8Array;
  /** One palette index per pixel. */
  indices: Uint8Array;
  colors: number;
  /** Mean squared colour error per pixel: high for photographs and wide gradients, which are better kept as JPEG. */
  error: number;
}

const BINS = 1 << 15; // 5 bits per channel

export function toPaletteImage(rgba: Uint8ClampedArray | Uint8Array, maxColors: number): PaletteImage {
  const pixels = rgba.length / 4;
  const count = new Uint32Array(BINS);
  const sumR = new Float64Array(BINS);
  const sumG = new Float64Array(BINS);
  const sumB = new Float64Array(BINS);
  const binOf = new Uint16Array(pixels);
  for (let p = 0, i = 0; p < pixels; p++, i += 4) {
    const r = rgba[i]!, g = rgba[i + 1]!, b = rgba[i + 2]!;
    const bin = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    binOf[p] = bin;
    count[bin]!++;
    sumR[bin]! += r;
    sumG[bin]! += g;
    sumB[bin]! += b;
  }
  const used: number[] = [];
  for (let bin = 0; bin < BINS; bin++) if (count[bin]) used.push(bin);
  const mean = (bin: number): [number, number, number] => [sumR[bin]! / count[bin]!, sumG[bin]! / count[bin]!, sumB[bin]! / count[bin]!];
  const means = new Map(used.map((bin) => [bin, mean(bin)]));

  interface Box { bins: number[]; sse: number; axis: 0 | 1 | 2; centre: [number, number, number] }
  const box = (bins: number[]): Box => {
    let n = 0;
    const total = [0, 0, 0], squares = [0, 0, 0];
    for (const bin of bins) {
      const c = count[bin]!, m = means.get(bin)!;
      n += c;
      for (let k = 0; k < 3; k++) {
        total[k]! += m[k]! * c;
        squares[k]! += m[k]! * m[k]! * c;
      }
    }
    const spread = total.map((t, k) => squares[k]! - (t * t) / n);
    const axis = (spread[0]! >= spread[1]! && spread[0]! >= spread[2]! ? 0 : spread[1]! >= spread[2]! ? 1 : 2) as 0 | 1 | 2;
    return { bins, sse: bins.length > 1 ? spread[0]! + spread[1]! + spread[2]! : 0, axis, centre: [total[0]! / n, total[1]! / n, total[2]! / n] };
  };

  // The paper colour gets a palette entry of its own so the background stays exactly as designed.
  let paper = used[0]!;
  for (const bin of used) if (count[bin]! > count[paper]!) paper = bin;
  const boxes: Box[] = count[paper]! * 5 > pixels && used.length > 1 ? [box([paper]), box(used.filter((b) => b !== paper))] : [box(used)];

  while (boxes.length < maxColors) {
    let worst = -1;
    for (let i = 0; i < boxes.length; i++) if (boxes[i]!.sse > 0 && (worst < 0 || boxes[i]!.sse > boxes[worst]!.sse)) worst = i;
    if (worst < 0) break;
    const b = boxes[worst]!;
    const cut = b.centre[b.axis];
    let low = b.bins.filter((bin) => means.get(bin)![b.axis]! <= cut);
    let high = b.bins.filter((bin) => means.get(bin)![b.axis]! > cut);
    if (!low.length || !high.length) {
      const sorted = [...b.bins].sort((x, y) => means.get(x)![b.axis]! - means.get(y)![b.axis]!);
      low = sorted.slice(0, sorted.length >> 1);
      high = sorted.slice(sorted.length >> 1);
    }
    boxes.splice(worst, 1, box(low), box(high));
  }

  const colors = boxes.length;
  const palette = new Uint8Array(colors * 3);
  boxes.forEach((b, i) => b.centre.forEach((v, k) => (palette[i * 3 + k] = Math.round(v))));

  const nearest = new Uint8Array(BINS);
  let squared = 0;
  for (const bin of used) {
    const m = means.get(bin)!;
    let best = 0, bestDist = Infinity;
    for (let i = 0; i < colors; i++) {
      const dr = m[0] - palette[i * 3]!, dg = m[1] - palette[i * 3 + 1]!, db = m[2] - palette[i * 3 + 2]!;
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) { bestDist = dist; best = i; }
    }
    nearest[bin] = best;
    squared += bestDist * count[bin]!;
  }
  const indices = new Uint8Array(pixels);
  for (let p = 0; p < pixels; p++) indices[p] = nearest[binOf[p]!]!;
  return { palette, indices, colors, error: squared / pixels };
}

/** PDF rows for 4 bits per pixel: two pixels to a byte, each row padded to a whole byte. */
export function packNibbles(indices: Uint8Array, width: number, height: number): Uint8Array {
  const stride = (width + 1) >> 1;
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      out[y * stride + (x >> 1)]! |= indices[y * width + x]! << (x & 1 ? 0 : 4);
    }
  }
  return out;
}

/** zlib stream, which is what PDF's FlateDecode reads. */
export async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
