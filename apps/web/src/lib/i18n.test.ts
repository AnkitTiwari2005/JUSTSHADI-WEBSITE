import assert from "node:assert/strict";
import { test } from "node:test";
import { SITE_DICTIONARY } from "./i18n.ts";
import { EXTRA_UI_DICT, HOME_EXTRA_DICT, NAV_FOOTER_DICT } from "./i18n-extended.ts";

function collectLeafKeys(obj: unknown, prefix = ""): string[] {
  if (obj === null || typeof obj !== "object") return [prefix];
  if (Array.isArray(obj)) {
    return [`${prefix}[len=${obj.length}]`];
  }
  return Object.keys(obj as Record<string, unknown>)
    .sort()
    .flatMap((k) => collectLeafKeys((obj as Record<string, unknown>)[k], prefix ? `${prefix}.${k}` : k));
}

test("EN and HI dictionaries have matching schemas across navbar, footer, home, tools and portal", () => {
  assert.deepEqual(collectLeafKeys(SITE_DICTIONARY.en), collectLeafKeys(SITE_DICTIONARY.hi));
  assert.deepEqual(collectLeafKeys(NAV_FOOTER_DICT.en), collectLeafKeys(NAV_FOOTER_DICT.hi));
  assert.deepEqual(collectLeafKeys(HOME_EXTRA_DICT.en), collectLeafKeys(HOME_EXTRA_DICT.hi));
  assert.deepEqual(collectLeafKeys(EXTRA_UI_DICT.en), collectLeafKeys(EXTRA_UI_DICT.hi));
});

test("Hindi dictionary namespaces include genuine Devanagari script content", () => {
  const devRe = /[\u0900-\u097F]/;
  assert.match(JSON.stringify(SITE_DICTIONARY.hi), devRe);
  assert.match(JSON.stringify(NAV_FOOTER_DICT.hi), devRe);
  assert.match(JSON.stringify(HOME_EXTRA_DICT.hi), devRe);
  assert.match(JSON.stringify(EXTRA_UI_DICT.hi), devRe);
});
