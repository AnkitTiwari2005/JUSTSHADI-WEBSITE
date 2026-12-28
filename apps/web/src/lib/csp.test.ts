import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { contentSecurityPolicy, VIEWER_HINT_SHA256 } from "./csp.ts";
import { VIEWER_HINT_SCRIPT } from "./viewer-hint.ts";

const src = join(import.meta.dirname, "..");
const read = (p: string) => readFileSync(join(src, p), "utf8");
const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `))!;

test("the hash in the policy is the hash of the inline script", () => {
  assert.equal(VIEWER_HINT_SHA256, `sha256-${createHash("sha256").update(VIEWER_HINT_SCRIPT).digest("base64")}`);
});

test("pages with a nonce allow no other inline script", () => {
  const strict = directive(contentSecurityPolicy({ isProd: true, vercelToolbar: false, nonce: "abc" }), "script-src");
  assert.match(strict, /'nonce-abc'/);
  assert.doesNotMatch(strict, /'unsafe-inline'|'unsafe-eval'/);
});

test("no page allows inline event handlers", () => {
  for (const nonce of [undefined, "abc"]) {
    assert.match(contentSecurityPolicy({ isProd: true, vercelToolbar: false, nonce }), /(^|; )script-src-attr 'none'(;|$)/);
  }
});

test("every page given a nonce is rendered per request, and every signed-in page is given one", () => {
  const matcher = read("middleware.ts").match(/matcher: \[([\s\S]*?)\]/)![1]!;
  const routes = [...matcher.matchAll(/"([^"]+)"/g)].map((m) => m[1]!).filter((r) => !r.startsWith("/api/"));
  const pages = routes.flatMap((r) => {
    const group = r.match(/\(([^)]+)\)/);
    const list = group ? group[1]!.split("|").map((name) => r.replace(group[0], name)) : [r];
    return list.map((p) => p.replace(/:(\w+)/g, "[$1]"));
  });
  for (const page of pages) {
    const file = `app${page}/page.tsx`;
    assert.ok(existsSync(join(src, file)), `${file} does not exist`);
    assert.match(read(file), /export const dynamic = "force-dynamic"/, `${file} must be force-dynamic`);
  }
  const signedIn = ["/studio", "/admin", ...readdirPages("app/app", "/app")];
  for (const page of signedIn) assert.ok(pages.includes(page), `${page} is missing from the middleware matcher`);
});

function readdirPages(dir: string, route: string): string[] {
  const found = existsSync(join(src, dir, "page.tsx")) ? [route] : [];
  for (const entry of readdirSync(join(src, dir), { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...readdirPages(`${dir}/${entry.name}`, `${route}/${entry.name}`));
  }
  return found;
}

test("every file that builds a zod object loads the zod settings first", () => {
  // Without `jitless`, zod probes `new Function` and the browser reports a policy violation.
  const walk = (dir: string): string[] =>
    readdirSync(join(src, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) && !e.name.includes(".test.") ? [`${dir}/${e.name}`] : [],
    );
  for (const file of walk(".")) {
    const text = read(file);
    if (!text.includes("z.object(")) continue;
    const settings = text.indexOf('import "@justshadi/shared/schemas"');
    assert.ok(settings >= 0 && settings < text.indexOf("z.object("), `${file} must import "@justshadi/shared/schemas"`);
  }
});
