"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { fetchClientSession } from "@/lib/client-session";
import { VIEWER_HINT_KEY } from "@/lib/viewer-hint";

/**
 * Marks <html data-viewer="guest|member|staff">. Anything tagged data-guest-only (registration prompts) is hidden from
 * signed-in people, and data-member-only replacements are shown to them instead. See globals.css.
 */
export function ViewerSync() {
  const pathname = usePathname();
  useEffect(() => {
    let alive = true;
    const sync = () => {
      void fetchClientSession().then((s) => {
        if (!alive || !s) return;
        const role = s.signedIn ? (s.user?.role ?? "MEMBER") : null;
        const viewer = role === null ? "guest" : role === "MEMBER" ? "member" : "staff";
        document.documentElement.setAttribute("data-viewer", viewer);
        try {
          window.localStorage.setItem(VIEWER_HINT_KEY, viewer);
        } catch {}
      });
    };
    sync();
    window.addEventListener("justshadi:auth-changed", sync);
    return () => {
      alive = false;
      window.removeEventListener("justshadi:auth-changed", sync);
    };
  }, [pathname]);
  return null;
}
