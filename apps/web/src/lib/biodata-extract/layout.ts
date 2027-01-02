/** Rebuilds reading order from OCR word positions, so that two columns are read one after the other. */

export interface Word {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  confidence: number;
}

/** Something that reads like "Label: value" or starts a known biodata label. */
const LABEL_START_RE =
  /^(?:[^:]{2,30}:|(?:name|full\s+name|candidate|education|college|occupation|company|profession|annual|income|salary|father|mother|siblings?|brothers?|sisters?|address|contact|mobile|phone|height|weight|caste|sub\s*-?\s*caste|gotra|gothra|date|dob|birth|manglik|rashi|nakshatra|diet|religion|complexion|native|शिक्षा|व्यवसाय|पिता|माता|पता|मोबाइल|नाम|जन्म|गोत्र)\b)/i;

/** Bits of borders and ornaments. A single "-", "/" or "(" is not one: it separates a label from its value. */
const NOISE_ONLY_GLYPH_RE = /^(?:[\s|¦<>~`^_=*·•\\[\]]+|[-–—.+]{3,})$/;
const SEPARATOR_RE = /^[-–—/:()]{1,2}$/;

function cleanLayoutToken(raw: string): string {
  return raw
    .trim()
    .replace(/^[|¦]{1,2}(?=[A-Za-z0-9\u0900-\u097F])/, "")
    .replace(/(?<=[A-Za-z0-9\u0900-\u097F])[|¦]{1,2}$/, "");
}

const median = (values: number[]) => values.slice().sort((a, b) => a - b)[values.length >> 1] ?? 0;

function groupRows(words: Word[], height: number): Word[][] {
  const rows: Array<{ mid: number; words: Word[] }> = [];
  for (const word of [...words].sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1))) {
    const mid = (word.y0 + word.y1) / 2;
    const row = rows[rows.length - 1];
    if (row && mid - row.mid < height * 0.6) {
      row.words.push(word);
      row.mid += (mid - row.mid) / row.words.length;
    } else rows.push({ mid, words: [word] });
  }
  return rows.map((r) => r.words.sort((a, b) => a.x0 - b.x0));
}

function joinRow(words: Word[], height: number): string {
  let out = "";
  let end = 0;
  for (const word of words) {
    if (out) out += word.x0 - end > height * 1.5 ? "\t" : " ";
    out += word.text;
    end = word.x1;
  }
  return out;
}

/** The x position of a gutter that splits the page into two columns of labelled text, or null. */
function findGutter(rows: Word[][], height: number): number | null {
  const all = rows.flat();
  const left = Math.min(...all.map((w) => w.x0));
  const right = Math.max(...all.map((w) => w.x1));
  const width = right - left;
  if (width <= 0 || rows.length < 4) return null;
  let best: { x: number; labelled: number } | null = null;
  for (let x = left + width * 0.3; x <= left + width * 0.72; x += height / 2) {
    let crossing = 0;
    let leftLabels = 0;
    let rightLabels = 0;
    for (const row of rows) {
      if (row.some((w) => w.x0 < x && w.x1 > x)) {
        crossing++;
        continue;
      }
      const l = row.filter((w) => w.x1 <= x);
      const r = row.filter((w) => w.x0 >= x);
      if (l.length && LABEL_START_RE.test(joinRow(l, height))) leftLabels++;
      // The right-hand part must follow a real gap, and be a label of its own rather than a value.
      if (r.length && (!l.length || r[0]!.x0 - l[l.length - 1]!.x1 > height * 1.2) && LABEL_START_RE.test(joinRow(r, height))) rightLabels++;
    }
    const labelled = Math.min(leftLabels, rightLabels);
    if (crossing <= Math.max(2, rows.length * 0.14) && labelled >= 3 && (!best || labelled > best.labelled)) best = { x, labelled };
  }
  return best?.x ?? null;
}

export function textFromWords(words: Word[]): string {
  const real = words
    .map((w) => ({ ...w, text: cleanLayoutToken(w.text) }))
    .filter((w) => {
      if (!w.text || NOISE_ONLY_GLYPH_RE.test(w.text)) return false;
      if (SEPARATOR_RE.test(w.text)) return w.confidence >= 25;
      // "D.O.B" and "T.O.B" are read with very low confidence, and are the only label on their line.
      const hasContent = /[A-Za-z0-9\u0900-\u097F]{2}|^(?:[A-Za-z]\.){2}[A-Za-z]/.test(w.text);
      if (w.confidence < 24 && !hasContent) return false;
      if (w.confidence < 38 && w.text.length <= 2 && !/[0-9:\u0900-\u097F]/.test(w.text)) return false;
      return true;
    });
  if (real.length === 0) return "";
  const height = median(real.map((w) => w.y1 - w.y0)) || 1;
  const rows = groupRows(real, height);
  const gutter = findGutter(rows, height);
  if (gutter === null) return rows.map((r) => joinRow(r, height)).join("\n");

  const head: string[] = [];
  const leftColumn: string[] = [];
  const rightColumn: string[] = [];
  let split = false;
  for (const row of rows) {
    if (row.some((w) => w.x0 < gutter && w.x1 > gutter)) {
      (split ? leftColumn : head).push(joinRow(row, height));
      continue;
    }
    const l = row.filter((w) => w.x1 <= gutter);
    const r = row.filter((w) => w.x0 >= gutter);
    if (l.length && r.length) split = true;
    if (l.length) leftColumn.push(joinRow(l, height));
    if (r.length) rightColumn.push(joinRow(r, height));
  }
  return [...head, ...leftColumn, ...rightColumn].join("\n");
}
