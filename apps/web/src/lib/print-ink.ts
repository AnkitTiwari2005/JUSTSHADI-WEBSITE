/**
 * Black & white printing. Marks the document so the print stylesheet (see "BLACK & WHITE PRINT" in
 * globals.css) prints pure black on white. The colour print is untouched: without the mark, none of those
 * rules apply.
 */
const ATTRIBUTE = "data-ink";
let release: (() => void) | null = null;

/**
 * Prints, then undoes a print-only mark on the document. The mark stays until the person next touches the
 * page, not on a timer: phone browsers return from print() at once and may redraw the preview later.
 * Returns a function that undoes it early.
 */
export function printThenRelease(undo: () => void): () => void {
  const events = ["pointerdown", "keydown", "click"] as const;
  let done = false;
  const clear = () => {
    // Once only: a later print must not have its mark removed by this one's leftover.
    if (done) return;
    done = true;
    events.forEach((name) => window.removeEventListener(name, clear, true));
    window.removeEventListener("afterprint", clear);
    undo();
  };
  // On a computer "afterprint" means the print window has really closed.
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) window.addEventListener("afterprint", clear);
  window.print();
  events.forEach((name) => window.addEventListener(name, clear, true));
  return clear;
}

export function printBlackAndWhite(): void {
  printBlackAndWhiteThen(() => undefined);
}

/** The same, for a print that has a mark of its own to undo afterwards. */
export function printBlackAndWhiteThen(alsoRelease: () => unknown): void {
  release?.();
  const root = document.documentElement;
  root.setAttribute(ATTRIBUTE, "bw");
  release = printThenRelease(() => {
    root.removeAttribute(ATTRIBUTE);
    alsoRelease();
    release = null;
  });
}
