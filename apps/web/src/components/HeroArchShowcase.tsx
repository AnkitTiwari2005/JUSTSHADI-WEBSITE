"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { ArrowRight, Heart, Pause, Play } from "lucide-react";
import { BlueShieldHeritageBadge } from "@/components/BespokeSvgElements";

interface TraditionSlide {
  id: string;
  src: string;
  alt: string;
  tradition: string;
  blessing: string;
  objectPos: string;
}

const FIRST_SLIDE: TraditionSlide = {
  id: "north-mandap",
  src: "/images/hero-mandap.webp",
  alt: "North Indian Hindu couple smiling beneath a sunlit marigold and jasmine mandap arch",
  tradition: "North Indian",
  blessing: "सा वरदा · सः पत्नी",
  objectPos: "object-top",
};

const TRADITION_SLIDES: readonly [TraditionSlide, ...TraditionSlide[]] = [
  FIRST_SLIDE,
  {
    id: "sikh-anand-karaj",
    src: "/images/hero-tradition-sikh.webp",
    alt: "Sikh bride in peach phulkari lehenga and groom in crimson dastar inside a white marble Gurdwara verandah",
    tradition: "Sikh · Anand Karaj",
    blessing: "सतनाम · लावां",
    objectPos: "object-[50%_26%]",
  },
  {
    id: "south-muhurtham",
    src: "/images/hero-tradition-south.webp",
    alt: "South Indian couple in ivory Kanjeevaram silk and veshti standing inside a carved heritage temple mandapam",
    tradition: "South Indian",
    blessing: "शुभ मङ्गलम्",
    objectPos: "object-[50%_30%]",
  },
  {
    id: "maratha-lagna",
    src: "/images/hero-tradition-maratha.webp",
    alt: "Maharashtrian couple wearing pearl mundavalya forehead strands and Paithani silk inside a heritage Wada courtyard",
    tradition: "Maratha · Wada",
    blessing: "शुभमंगल सावधान",
    objectPos: "object-[50%_26%]",
  },
  {
    id: "jain-panetar",
    src: "/images/hero-tradition-jain.webp",
    alt: "Gujarati and Jain bride in ivory-crimson Panetar saree and groom in embroidered bandhgala inside a sandstone jharokha courtyard",
    tradition: "Jain · Gujarati",
    blessing: "सप्तपदी · परिणय",
    objectPos: "object-[50%_26%]",
  },
];

const SLIDE_DURATION_MS = 4800;

/**
 * Creative heritage Tradition Photo Carousel inside the Hero arch showcase:
 * - Main arch smoothly transitions across Indian matrimonial traditions via arched iris + zoom ease
 * - Bottom-left tilted cameo stack previews the NEXT upcoming tradition and flips forward on click
 * - Bottom frost seal shows current community + Sanskrit/heritage phrase + silk progress indicators
 */
export function HeroArchShowcase() {
  // The server cannot know the visitor's motion setting. Read it only after hydration so the first
  // client render matches the server HTML, otherwise React keeps the server's styles on the page.
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const reduceMotion = mounted && Boolean(prefersReducedMotion);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  const active = TRADITION_SLIDES[activeIdx] ?? FIRST_SLIDE;
  const nextIdx = (activeIdx + 1) % TRADITION_SLIDES.length;
  const upcoming = TRADITION_SLIDES[nextIdx] ?? FIRST_SLIDE;

  const isAutoPlaying = !reduceMotion && !paused && pageVisible;

  useEffect(() => {
    function handleVisibility() {
      setPageVisible(document.visibilityState !== "hidden");
    }
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = window.setTimeout(() => {
      setActiveIdx((i) => (i + 1) % TRADITION_SLIDES.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [activeIdx, isAutoPlaying]);

  function handleAdvance() {
    setActiveIdx((i) => (i + 1) % TRADITION_SLIDES.length);
  }

  return (
    <div className="relative w-full max-w-[308px] sm:max-w-[336px] lg:max-w-[298px] xl:max-w-[336px] select-none">
      {/* Background Dotted Orbital Mandala Ring */}
      <svg
        aria-hidden="true"
        viewBox="0 0 200 200"
        className="pointer-events-none absolute -right-8 -top-8 w-44 h-44 text-gold/55 animate-spin-slow"
      >
        <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 7" />
        <circle cx="100" cy="100" r="68" fill="none" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.5" />
      </svg>

      {/* Ambient Warm Saffron & Gold Halo Behind Arch for 3D Depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle_at_55%_45%,rgba(201,106,16,0.16),rgba(158,27,50,0.1)_48%,transparent_72%)] blur-2xl"
      />

      {/* Main Hero Arch Canvas with Layered 3D Heirloom Card Stack */}
      <div className="relative z-10">
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-2 translate-y-2.5 rotate-[1.8deg] arch border border-gold/55 bg-cream/90 shadow-card pointer-events-none"
        />
        <div className="js-hero-arch-rim absolute -inset-2.5 arch border-2 border-gold/55 pointer-events-none" aria-hidden="true" />

        <div
          className="js-vt-hero-arch arch relative aspect-[4/5] overflow-hidden shadow-lift border-4 border-cream bg-ivory-deep"
          role="region"
          aria-roledescription="carousel"
          aria-label="Indian wedding traditions showcase"
        >
          {/* Cross-dissolving & arch-iris blooming photos */}
          <AnimatePresence initial={false} mode="sync">
            <motion.div
              key={active.id}
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      scale: 1.07,
                      clipPath: "inset(0% 0% 14% 0% round 999px 999px 0px 0px)",
                    }
              }
              animate={
                reduceMotion
                  ? { opacity: 1 }
                  : {
                      opacity: 1,
                      scale: 1.0,
                      clipPath: "inset(0% 0% 0% 0% round 0px)",
                    }
              }
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      scale: 0.985,
                    }
              }
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 will-change-transform"
            >
              <Image
                src={active.src}
                alt={active.alt}
                fill
                priority={activeIdx === 0}
                loading="eager"
                sizes="(max-width: 768px) 88vw, 370px"
                className={`object-cover ${active.objectPos}`}
              />
            </motion.div>
          </AnimatePresence>

          {/* Bottom Scrim & Frosted Heritage Tradition Bar */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-maroon-deep/80 via-maroon-deep/25 to-transparent" />

          <div className="absolute inset-x-3 bottom-3 z-20 flex flex-col items-center gap-1.5">
            {/* Active Tradition Pill */}
            <div className="inline-flex items-center gap-2 max-w-full px-3 py-1 rounded-full bg-ivory/95 text-maroon-deep shadow-card backdrop-blur-md border border-gold/35">
              <motion.span
                key={active.id}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide truncate"
              >
                <span className="text-maroon-deep">{active.tradition}</span>
                <span className="text-gold-dark" aria-hidden="true">·</span>
                <span className="font-dev font-semibold text-gold-dark leading-none">{active.blessing}</span>
              </motion.span>

              <span className="h-3.5 w-px bg-maroon/15 shrink-0 self-center" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Play tradition carousel" : "Pause tradition carousel"}
                className="inline-flex items-center justify-center w-6 h-6 rounded-full text-maroon-deep/85 hover:text-maroon-deep hover:bg-maroon/10 transition-colors shrink-0"
              >
                {paused ? <Play className="w-2.5 h-2.5 fill-current" /> : <Pause className="w-2.5 h-2.5 fill-current" />}
              </button>
            </div>

            {/* 5 Silk Progress Stepper Dashes with 24px accessible hit targets */}
            <div className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-maroon-deep/60 backdrop-blur-sm">
              {TRADITION_SLIDES.map((s, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Show ${s.tradition} wedding tradition`}
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => setActiveIdx(idx)}
                    className="relative min-w-[24px] min-h-[24px] px-1 flex items-center justify-center rounded-full"
                  >
                    <span
                      className={`relative block h-1.5 rounded-full overflow-hidden transition-all duration-300 ${
                        isActive ? "w-5 bg-white/35" : "w-2 bg-white/45 hover:bg-white/80"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          key={`${active.id}-${isAutoPlaying ? "run" : "stop"}`}
                          initial={{ scaleX: isAutoPlaying ? 0 : 1 }}
                          animate={{ scaleX: 1 }}
                          transition={
                            isAutoPlaying
                              ? { duration: SLIDE_DURATION_MS / 1000, ease: "linear" }
                              : { duration: 0.2 }
                          }
                          style={{ transformOrigin: "left" }}
                          className="absolute inset-0 bg-gold-soft rounded-full"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Creative Next-Tradition Cameo Card Deck (Tilted Miniature Arch Bottom-Left) */}
      <div className="hidden sm:block absolute -left-11 bottom-8 z-20">
        {/* Stacked shadow invitation card behind cameo */}
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-1.5 translate-y-1.5 rotate-[3deg] arch border border-gold/60 bg-ivory-deep shadow-card"
        />
        <motion.button
          type="button"
          onClick={handleAdvance}
          whileHover={reduceMotion ? undefined : { scale: 1.05, rotate: -2 }}
          whileTap={reduceMotion ? undefined : { scale: 0.94 }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          aria-label={`Next tradition preview: ${upcoming.tradition}`}
          className="group relative block w-[102px] aspect-[3/4] arch overflow-hidden border-4 border-cream shadow-lift -rotate-6 bg-ivory-deep cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
        >
          <motion.div
            key={upcoming.id}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            <Image
              src={upcoming.src}
              alt=""
              loading="eager"
              fill
              sizes="115px"
              className={`object-cover ${upcoming.objectPos}`}
            />
          </motion.div>
          <div className="absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-maroon-deep/85 via-maroon-deep/35 to-transparent" />
          <span className="absolute inset-x-1.5 bottom-1.5 inline-flex items-center justify-center gap-1 rounded-full bg-cream/95 border border-gold/45 px-2 py-0.5 text-[10px] font-bold text-maroon shadow-sm">
            <span>Next</span>
            <ArrowRight className="w-2.5 h-2.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </motion.button>
      </div>

      {/* Top-Right Credential Badge */}
      <div className="absolute z-20 -right-2 sm:-right-6 top-8 animate-floaty">
        <div className="flex items-center gap-2 rounded-full bg-cream px-3.5 py-1.5 shadow-lift border border-gold/40">
          <Heart className="w-4 h-4 fill-gold text-gold shrink-0" />
          <div>
            <div className="font-serif text-base font-bold leading-none text-maroon-deep tabular-nums">94%</div>
            <div className="text-[11px] font-bold tracking-wide text-ink-muted leading-tight">6-Matrix Fit</div>
          </div>
        </div>
      </div>

      {/* Bottom-Right Blue-Shield Verification Badge */}
      <div className="js-seal-sheen hidden sm:flex absolute z-20 -right-4 bottom-20 items-center gap-2 rounded-full bg-cream px-3.5 py-1.5 shadow-lift border border-maroon/12 overflow-hidden">
        <BlueShieldHeritageBadge size={15} />
        <span className="text-[11px] font-bold text-maroon-deep">Blue-Shield ID</span>
      </div>
    </div>
  );
}
