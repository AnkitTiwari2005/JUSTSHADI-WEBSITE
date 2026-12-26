/**
 * Black & white printing. Marks the document so the print stylesheet (see "BLACK & WHITE PRINT" in
 * globals.css) prints pure black on white. The colour print is untouched: without the mark, none of those
 * rules apply.
 */
const ATTRIBUTE = "data-ink";
let release: (() => void) | null = null;

export function printBlackAndWhite(): void {
  release?.();
  const root = document.documentElement;
  // The mark stays until the person next touches the page, not on a timer: phone browsers return from
  // print() at once and may redraw the preview later, which would otherwise come out in colour.
  const events = ["pointerdown", "keydown", "click"] as const;
  const clear = () => {
    root.removeAttribute(ATTRIBUTE);
    events.forEach((name) => window.removeEventListener(name, clear, true));
    window.removeEventListener("afterprint", clear);
    release = null;
  };
  release = clear;
  root.setAttribute(ATTRIBUTE, "bw");
  // On a computer "afterprint" means the print window has really closed.
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) window.addEventListener("afterprint", clear);
  window.print();
  events.forEach((name) => window.addEventListener(name, clear, true));
}
