"use client";

import React, { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Longest the bar stays up if a navigation is abandoned (for example a link whose click was cancelled). */
const GIVE_UP_MS = 12_000;

function isPageNavigation(anchor: HTMLAnchorElement): boolean {
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  // Files and API downloads do not replace the page.
  if (url.pathname.startsWith("/api/") || /\.[a-z0-9]{2,5}$/i.test(url.pathname)) return false;
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [busy, setBusy] = useState(false);

  // Arriving (or restoring a page from the back/forward cache) ends the wait.
  useEffect(() => setBusy(false), [pathname, search]);

  useEffect(() => {
    // Capture phase: this must run before <Link> cancels the browser's own navigation.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (anchor && isPageNavigation(anchor)) setBusy(true);
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      // Only plain GET forms (search filters) leave the page; forms handled by scripts cancel the event.
      if (form.method !== "get") return;
      window.setTimeout(() => {
        if (!e.defaultPrevented) setBusy(true);
      }, 0);
    };
    const onShow = () => setBusy(false);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("popstate", onShow);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("popstate", onShow);
    };
  }, []);

  useEffect(() => {
    if (!busy) return;
    const id = window.setTimeout(() => setBusy(false), GIVE_UP_MS);
    return () => window.clearTimeout(id);
  }, [busy]);

  if (!busy) return null;
  return (
    <div className="js-nav-progress no-print" role="progressbar" aria-label="Loading page">
      <span />
    </div>
  );
}

/** Instant feedback for every link tap, however long the next page takes. */
export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
