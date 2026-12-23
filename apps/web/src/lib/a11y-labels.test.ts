/**
 * Every form control needs an accessible name (WCAG 4.1.2): a wrapping <label>, a <label htmlFor> pointing at its id, or
 * aria-label / aria-labelledby. A page scan only sees what is rendered by default, so this reads the source instead and
 * also covers modals, tabs and alternative form modes. Placeholders do not count.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import ts from "typescript";

const SRC = join(import.meta.dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : path.endsWith(".tsx") ? [path] : [];
  });
}

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function attribute(el: Opening, name: string, source: ts.SourceFile): string | null {
  for (const a of el.attributes.properties) {
    if (ts.isJsxAttribute(a) && a.name.getText(source) === name) return a.initializer ? a.initializer.getText(source).replace(/^\{([\s\S]*)\}$/, "$1") : "true";
  }
  return null;
}

function unnamedControls(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const labelTargets = new Set<string>();
  const controls: Array<{ el: Opening; insideLabel: boolean }> = [];
  const visit = (node: ts.Node, insideLabel: boolean) => {
    let inside = insideLabel;
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
    if (opening) {
      const tag = opening.tagName.getText(source);
      if (tag === "label") {
        const target = attribute(opening, "htmlFor", source);
        if (target) labelTargets.add(target);
        inside = true;
      }
      if (tag === "input" || tag === "select" || tag === "textarea") controls.push({ el: opening, insideLabel });
    }
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(source, false);

  return controls
    .filter(({ el, insideLabel }) => {
      const type = attribute(el, "type", source)?.replace(/["']/g, "");
      if (type && ["hidden", "submit", "button", "reset", "image"].includes(type)) return false;
      if (insideLabel) return false;
      if (attribute(el, "aria-label", source) || attribute(el, "aria-labelledby", source)) return false;
      const id = attribute(el, "id", source);
      return !(id && labelTargets.has(id));
    })
    .map(({ el }) => `${relative(SRC, path)}:${source.getLineAndCharacterOfPosition(el.getStart()).line + 1}`);
}

test("every input, select and textarea has an accessible name", () => {
  assert.deepEqual(files(SRC).flatMap(unnamedControls), []);
});
