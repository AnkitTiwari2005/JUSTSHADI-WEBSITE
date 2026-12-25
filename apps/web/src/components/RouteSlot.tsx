"use client";

import type { ReactNode } from "react";

/**
 * Passes the page through unchanged. It exists so that the page is not a direct child of <main>.
 *
 * The React build bundled with Next 15 has a hydration bug (facebook/react#35494, fixed in React 19.3 and
 * bundled from Next 16.4): if the page's streamed data arrives just as React is attaching to a DOM element
 * that directly holds it, React retries from the wrong position, throws error #418 and redraws the whole
 * page in the browser. With a component in between, the retry lands on that component, which owns no DOM.
 * This can be removed after upgrading to Next 16.4 or later.
 */
export function RouteSlot({ children }: { children: ReactNode }) {
  return children;
}
