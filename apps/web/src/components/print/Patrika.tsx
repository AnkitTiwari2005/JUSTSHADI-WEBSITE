"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
export * from "./Patrika.shared";

/**
 * Shrinks a page's content only if it would not fit its sheet (long names, unusual fonts, a browser with
 * wider glyphs), so nothing is ever cut off. Normal content is left at full size.
 *
 * Every page is measured again after each render, so text typed later (family names, Pandit Ji details,
 * another birth place) is fitted too. Each page box is also watched, because the PDF capture swaps fonts.
 */
export function PatrikaFitScope({ children }: { children: React.ReactNode }) {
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
    const fit = (box: Element) => {
      const content = box.querySelector<HTMLElement>(".js-page-content");
      if (!content) return;
      const room = box.clientHeight;
      if (!room) return;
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
    };
    const boxes = Array.from(scope.querySelectorAll(".js-page-body"));
    boxes.forEach(fit);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => entries.forEach((entry) => fit(entry.target)));
    boxes.forEach((box) => ro.observe(box));
    return () => ro.disconnect();
  }, [children, fontLoads]);

  return <div ref={scopeRef}>{children}</div>;
}
