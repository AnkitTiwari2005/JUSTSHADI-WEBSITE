"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { MandapCrestLogo } from "@/components/BespokeSvgElements";

interface Petal {
  id: number;
  x: number;
  y: number;
  angle: number;
  dist: number;
  rot: number;
  size: number;
  gold: boolean;
  star: boolean;
}

interface HaloRing {
  id: number;
  x: number;
  y: number;
}

const ARCHIVAL_CURTAIN_SESSION_KEY = "js_archival_unveil_v1";

/**
 * Permanent JustShadi Brand Signature Effects (Selected: A, D, E, F, G, H, I, J, K)
 * - D: Candlelight gold dust motes in dark maroon bands
 * - E: Pointer-reactive conic metallic border glint coordinates
 * - F: Archival wax-seal entrance curtain (once per browser session, non-blocking)
 * - G: Silk, lotus & jasmine petal celebration burst on match shortlisting
 * - I: Interactive scrollytelling step spotlight across Steps 01 -> 02 -> 03
 * - J: Desktop brass quill cursor halo with calibrated spring physics
 * - K: Native document.startViewTransition synced cleanly with Next.js App Router navigation
 * (Effects A & H execute purely via compositor CSS & SVG stroke animations in globals.css)
 */
export function BrandSignatureEffects() {
  const router = useRouter();
  const pathname = usePathname();
  const isStudioRoute = Boolean(pathname?.startsWith("/studio") || pathname?.startsWith("/admin"));
  const [reducedMotion, setReducedMotion] = useState(false);
  const [fxReady, setFxReady] = useState(false);

  // Defer DOM decorators cleanly past React selective hydration so SSR trees never clash
  useEffect(() => {
    let raf = 0;
    const id = window.setTimeout(() => {
      raf = window.requestAnimationFrame(() => setFxReady(true));
    }, 350);
    return () => {
      window.clearTimeout(id);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // Effect F: Session archival veil
  const [showCurtain, setShowCurtain] = useState(false);

  // Effect G: Celebration petals & radial gold halo
  const [petals, setPetals] = useState<Petal[]>([]);
  const [haloRings, setHaloRings] = useState<HaloRing[]>([]);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  // Effect I: Step spotlight index (0..2)
  const [stepFocus, setStepFocus] = useState(0);

  // Effect J: Desktop cursor halo springs (visible only after real mouse movement)
  const rawX = useMotionValue(-120);
  const rawY = useMotionValue(-120);
  const haloX = useSpring(rawX, { stiffness: 360, damping: 28, mass: 0.45 });
  const haloY = useSpring(rawY, { stiffness: 360, damping: 28, mass: 0.45 });
  const [haloVisible, setHaloVisible] = useState(false);
  const [haloHot, setHaloHot] = useState(false);
  const visibleRef = useRef(false);
  const hotRef = useRef(false);

  // Effect K: View Transition async Next.js App Router synchronization refs
  const vtResolveRef = useRef<(() => void) | null>(null);
  const vtTimeoutRef = useRef<number | null>(null);

  // Sync OS prefers-reduced-motion cleanly
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Effect F: Archival Wax-Seal Entrance Curtain (plays once per browser session, never blocks SSR)
  useEffect(() => {
    if (typeof window === "undefined" || reducedMotion || isStudioRoute) return;
    // `reducedMotion` is still false on the very first pass, so ask the browser directly as well.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (window.sessionStorage.getItem(ARCHIVAL_CURTAIN_SESSION_KEY)) return;
      window.sessionStorage.setItem(ARCHIVAL_CURTAIN_SESSION_KEY, "1");
    } catch {
      return;
    }
    setShowCurtain(true);
    const hideTimer = window.setTimeout(() => setShowCurtain(false), 160);
    // If this effect is torn down before the timer fires, the curtain must not stay over the page.
    return () => {
      window.clearTimeout(hideTimer);
      setShowCurtain(false);
    };
  }, [reducedMotion, isStudioRoute]);

  // Effect D: Inject crisp lightweight CSS dust motes inside [data-fx-dark="true"] sections safely after hydration
  useEffect(() => {
    if (typeof window === "undefined" || reducedMotion || isStudioRoute) {
      document.querySelectorAll(".js-fx-dust-layer").forEach((el) => el.remove());
      return;
    }
    if (!fxReady) return;

    const syncDust = () => {
      const hosts = document.querySelectorAll<HTMLElement>("[data-fx-dark]");
      hosts.forEach((host) => {
        if (host.querySelector(".js-fx-dust-layer")) return;
        const layer = document.createElement("div");
        layer.className = "js-fx-dust-layer pointer-events-none select-none";
        layer.setAttribute("aria-hidden", "true");
        for (let i = 0; i < 12; i++) {
          const dot = document.createElement("span");
          dot.className = "js-fx-dust-mote";
          dot.style.left = `${(i * 8.3 + 5) % 94}%`;
          dot.style.animationDelay = `${(i * 0.7).toFixed(1)}s`;
          dot.style.animationDuration = `${6.5 + (i % 4) * 1.4}s`;
          layer.appendChild(dot);
        }
        if (getComputedStyle(host).position === "static") host.style.position = "relative";
        host.appendChild(layer);
      });
    };

    syncDust();
    const timer = window.setTimeout(syncDust, 180);
    return () => {
      window.clearTimeout(timer);
    };
  }, [pathname, reducedMotion, fxReady, isStudioRoute]);

  // Track pointer origin for Celebration bursts (Effect G)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPointerDown = (e: PointerEvent) => {
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  // Effect G: Silk, Lotus & Jasmine Celebration Burst + Radial Gold Halo
  const triggerLotusBurst = useCallback(
    (origin?: { x?: number; y?: number }) => {
      if (reducedMotion || typeof window === "undefined") return;
      const cx = origin?.x ?? lastPointerRef.current?.x ?? window.innerWidth * 0.5;
      const cy = origin?.y ?? lastPointerRef.current?.y ?? window.innerHeight * 0.42;
      const batch = Date.now();
      const list: Petal[] = Array.from({ length: 20 }, (_, i) => ({
        id: batch + i,
        x: cx,
        y: cy,
        angle: (i / 20) * Math.PI * 2 + (i % 2) * 0.14,
        dist: 84 + (i % 4) * 44,
        rot: i * 32,
        size: 11 + (i % 3) * 4.5,
        gold: i % 2 === 0,
        star: i % 3 === 0,
      }));
      setPetals(list);
      setHaloRings([{ id: batch, x: cx, y: cy }]);
      window.setTimeout(() => {
        setPetals([]);
        setHaloRings([]);
      }, 1250);
    },
    [reducedMotion]
  );

  useEffect(() => {
    const onCelebrate = (e: Event) => {
      const detail = (e as CustomEvent<{ x?: number; y?: number } | undefined>).detail;
      triggerLotusBurst(detail);
    };
    window.addEventListener("justshadi:celebrate", onCelebrate);
    return () => window.removeEventListener("justshadi:celebrate", onCelebrate);
  }, [triggerLotusBurst]);

  // Effect J: Desktop pointer coordinates for brass cursor halo (ref-guarded to avoid per-pixel state updates)
  useEffect(() => {
    if (typeof window === "undefined" || isStudioRoute) {
      if (visibleRef.current) {
        visibleRef.current = false;
        setHaloVisible(false);
      }
      return;
    }

    function onMove(e: PointerEvent) {
      if (e.pointerType !== "mouse") {
        if (visibleRef.current) {
          visibleRef.current = false;
          setHaloVisible(false);
        }
        return;
      }
      if (!reducedMotion) {
        rawX.set(e.clientX);
        rawY.set(e.clientY);
        if (!visibleRef.current) {
          visibleRef.current = true;
          setHaloVisible(true);
        }
        const target = e.target as HTMLElement | null;
        const nextHot = Boolean(target?.closest("a, button, summary, [role='button']"));
        if (nextHot !== hotRef.current) {
          hotRef.current = nextHot;
          setHaloHot(nextHot);
        }
      }
    }

    function onLeave() {
      if (visibleRef.current) {
        visibleRef.current = false;
        setHaloVisible(false);
      }
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [rawX, rawY, reducedMotion, isStudioRoute]);

  // Effect I: Interactive Scrollytelling Step Spotlight (Steps 01 -> 02 -> 03, hydration-safe)
  const [stepsEpoch, setStepsEpoch] = useState(0);
  useEffect(() => {
    if (typeof window === "undefined" || !fxReady) return;
    let bound = false;
    const check = () => {
      const count = document.querySelectorAll("[data-fx-step-idx]").length;
      if (count > 0 && !bound) {
        bound = true;
        setStepsEpoch((n) => n + 1);
      }
    };
    check();
    const timer = window.setTimeout(check, 160);
    return () => {
      window.clearTimeout(timer);
    };
  }, [pathname, fxReady]);

  // Effect I (Part A): Sync active step data attribute without restarting listeners/timers
  useEffect(() => {
    if (typeof window === "undefined" || !fxReady) return;
    const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-fx-step-idx]"));
    if (cards.length === 0) return;
    const activeIdx = stepFocus % cards.length;
    cards.forEach((c, i) => {
      c.dataset.fxStepActive = i === activeIdx ? "1" : "0";
    });
  }, [pathname, stepFocus, stepsEpoch, fxReady]);

  // Effect I (Part B): Bind hover/focus/mobile-scroll & idle cadence once per route mount
  useEffect(() => {
    if (typeof window === "undefined" || !fxReady) return;
    const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-fx-step-idx]"));
    if (cards.length === 0) return;

    let pausedByHover = false;
    const cleanups: Array<() => void> = [];

    cards.forEach((card, idx) => {
      const onEnter = () => {
        pausedByHover = true;
        setStepFocus(idx);
      };
      const onLeave = () => {
        pausedByHover = false;
      };
      const onFocus = () => setStepFocus(idx);
      card.addEventListener("mouseenter", onEnter);
      card.addEventListener("mouseleave", onLeave);
      card.addEventListener("focusin", onFocus);
      cleanups.push(() => {
        card.removeEventListener("mouseenter", onEnter);
        card.removeEventListener("mouseleave", onLeave);
        card.removeEventListener("focusin", onFocus);
      });
    });

    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(
        (entries) => {
          if (pausedByHover || cards.length < 2) return;
          // Only drive step focus from scroll on stacked mobile layout where cards sit vertically
          const isStackedVertical =
            Math.abs(cards[0]!.getBoundingClientRect().top - cards[1]!.getBoundingClientRect().top) > 40;
          if (!isStackedVertical) return;

          const topVisible = entries
            .filter((en) => en.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (topVisible) {
            const idxAttr = Number((topVisible.target as HTMLElement).dataset.fxStepIdx ?? 0);
            if (!Number.isNaN(idxAttr)) setStepFocus(idxAttr);
          }
        },
        { threshold: [0.55, 0.8], rootMargin: "-20% 0px -20% 0px" }
      );
      cards.forEach((c) => io.observe(c));
      cleanups.push(() => io.disconnect());
    }

    const timer = reducedMotion
      ? undefined
      : window.setInterval(() => {
          if (!pausedByHover) {
            setStepFocus((s) => (s + 1) % cards.length);
          }
        }, 2600);

    return () => {
      if (timer) window.clearInterval(timer);
      cleanups.forEach((fn) => fn());
      cards.forEach((c) => {
        delete c.dataset.fxStepActive;
      });
    };
  }, [pathname, stepsEpoch, reducedMotion, fxReady]);

  // Effect K: Resolve active View Transition once Next.js App Router commits the new pathname
  useEffect(() => {
    if (!vtResolveRef.current) return;
    const resolveNow = vtResolveRef.current;
    vtResolveRef.current = null;
    if (vtTimeoutRef.current) {
      window.clearTimeout(vtTimeoutRef.current);
      vtTimeoutRef.current = null;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolveNow());
    });
  }, [pathname]);

  // Effect K: Intercept cross-page internal <Link> clicks with native View Transitions API
  useEffect(() => {
    if (typeof window === "undefined" || reducedMotion || isStudioRoute) return;

    function onDocClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href") || "";
      if (!href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return;
      const targetPath = href.split("?")[0]?.split("#")[0] || "/";
      // Never hijack API endpoints, downloads or static files (invoices, openapi.json, llms.txt, sitemap...): they are not App Router pages.
      if (targetPath.startsWith("/api/") || /\.[a-z0-9]{2,5}$/i.test(targetPath)) return;
      if (targetPath === pathname) return;

      const doc = document as Document & { startViewTransition?: (cb: () => Promise<void> | void) => void };
      if (typeof doc.startViewTransition === "function") {
        e.preventDefault();
        if (vtResolveRef.current) {
          vtResolveRef.current();
          vtResolveRef.current = null;
        }
        doc.startViewTransition(
          () =>
            new Promise<void>((resolve) => {
              vtResolveRef.current = resolve;
              vtTimeoutRef.current = window.setTimeout(() => {
                if (vtResolveRef.current) {
                  vtResolveRef.current();
                  vtResolveRef.current = null;
                }
                vtTimeoutRef.current = null;
              }, 650);
              router.push(href);
            })
        );
      }
    }

    document.addEventListener("click", onDocClick);
    return () => {
      document.removeEventListener("click", onDocClick);
      if (vtTimeoutRef.current) {
        window.clearTimeout(vtTimeoutRef.current);
        vtTimeoutRef.current = null;
      }
      if (vtResolveRef.current) {
        vtResolveRef.current();
        vtResolveRef.current = null;
      }
    };
  }, [pathname, reducedMotion, router, isStudioRoute]);

  if (isStudioRoute) return null;

  return (
    <>
      {/* Effect F: Archival Wax-Seal Entrance Curtain (once per browser session) */}
      <AnimatePresence>
        {showCurtain && (
          <motion.div
            data-fx-curtain="1"
            aria-hidden="true"
            initial={{ opacity: 1, clipPath: "inset(0% 0% 0% 0%)" }}
            animate={{ opacity: 1, clipPath: "inset(0% 0% 0% 0%)" }}
            exit={{ opacity: 0, clipPath: "inset(0% 0% 100% 0%)" }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="no-print fixed inset-0 z-[90] bg-maroon-deep jali flex flex-col items-center justify-center text-ivory pointer-events-none"
          >
            <motion.div
              initial={{ scale: 0.85, rotate: -10, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center gap-3"
            >
              <MandapCrestLogo size={68} />
              <div className="font-dev text-gold-soft text-sm tracking-[0.25em] uppercase">
                शुभ विवाह · Est. 2005
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Effect G: Silk, Lotus & Jasmine Celebration Burst */}
      {(petals.length > 0 || haloRings.length > 0) && (
        <div
          data-fx-lotus-layer="1"
          aria-hidden="true"
          className="no-print fixed inset-0 z-[85] pointer-events-none overflow-hidden"
        >
          {haloRings.map((ring) => (
            <motion.div
              key={ring.id}
              style={{
                position: "fixed",
                left: ring.x - 42,
                top: ring.y - 42,
                width: 84,
                height: 84,
              }}
              initial={{ scale: 0.25, opacity: 0.72 }}
              animate={{ scale: 2.1, opacity: 0 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-full border-2 border-gold shadow-[0_0_24px_rgba(200,150,62,0.55)]"
            />
          ))}
          {petals.map((p) => (
            <motion.svg
              key={p.id}
              viewBox="0 0 24 24"
              style={{
                position: "fixed",
                left: p.x,
                top: p.y,
                width: p.size,
                height: p.size,
                marginLeft: -p.size / 2,
                marginTop: -p.size / 2,
              }}
              initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: p.rot }}
              animate={{
                x: Math.cos(p.angle) * p.dist,
                y: Math.sin(p.angle) * p.dist - 24,
                scale: 1.08,
                opacity: 0,
                rotate: p.rot + 95,
              }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            >
              {p.star ? (
                <path
                  d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                  fill={p.gold ? "#E7C983" : "#FFFDF9"}
                  stroke="#C8963E"
                  strokeWidth="0.9"
                />
              ) : (
                <path
                  d="M12 2C15.5 7 18 11 12 22C6 11 8.5 7 12 2Z"
                  fill={p.gold ? "#C8963E" : "#FAF6EF"}
                  stroke="#2D0812"
                  strokeWidth="0.9"
                />
              )}
            </motion.svg>
          ))}
        </div>
      )}

      {/* Effect J: Translucent Brass Quill Cursor Halo (desktop pointer only) */}
      {!reducedMotion && haloVisible && (
        <motion.div
          aria-hidden="true"
          style={{
            x: haloX,
            y: haloY,
            translateX: "-50%",
            translateY: "-50%",
          }}
          animate={{
            width: haloHot ? 40 : 22,
            height: haloHot ? 40 : 22,
            borderColor: haloHot ? "rgba(200, 150, 62, 0.9)" : "rgba(200, 150, 62, 0.55)",
            backgroundColor: haloHot ? "rgba(200, 150, 62, 0.12)" : "rgba(200, 150, 62, 0.03)",
          }}
          transition={{ duration: 0.18 }}
          className="no-print hidden md:block fixed top-0 left-0 z-[75] pointer-events-none rounded-full border-[1.5px]"
        />
      )}
    </>
  );
}
