"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
export * from "./Patrika.shared";

/**
 * Client-side fit controller preserving automatic zoom scaling for `.js-page-body > .js-page-content`
 * whenever fonts load or window/container resizes on the website.
 */
export function PatrikaFitScope({ depKey, children }: { depKey?: string; children: React.ReactNode }) {
  const scopeRef = useRef<HTMLDivElement>(null);
  const [fontLoads, setFontLoads] = useState(0);

  useLayoutEffect(() => {
    const fonts = document.fonts;
    if (!fonts || fonts.status === "loaded") return;
    let raf = 0;
    let active = true;
    const remeasure = () => {
      if (!active || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (active) setFontLoads((n) => n + 1);
      });
    };
    fonts.addEventListener("loadingdone", remeasure);
    void fonts.ready.then(remeasure);
    return () => {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      fonts.removeEventListener("loadingdone", remeasure);
    };
  }, []);

  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;
    const fitAll = () => {
      const bodies = scope.querySelectorAll<HTMLElement>(".js-page-body");
      for (const box of bodies) {
        const content = box.querySelector<HTMLElement>(".js-page-content");
        if (!content) continue;
        const room = box.clientHeight;
        if (!room) continue;
        if (content.style.zoom) content.style.zoom = "";
        let zoom = 1;
        let needed = content.getBoundingClientRect().height;
        if (needed > room + 0.5) {
          for (let pass = 0; pass < 5; pass++) {
            zoom = Math.max(0.7, zoom * (room / needed) * 0.995);
            content.style.zoom = String(zoom);
            needed = content.getBoundingClientRect().height;
            if (needed <= room + 0.5) break;
          }
        }
        content.dataset.fit = zoom.toFixed(3);
      }
    };
    fitAll();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fitAll) : null;
    ro?.observe(scope);
    return () => ro?.disconnect();
  }, [depKey, fontLoads]);

  return <div ref={scopeRef}>{children}</div>;
}
