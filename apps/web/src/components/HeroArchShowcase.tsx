"use client";

import React, { useRef } from "react";
import Image from "next/image";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useScroll,
  useReducedMotion,
} from "motion/react";
import { Heart } from "lucide-react";
import { BlueShieldHeritageBadge } from "@/components/BespokeSvgElements";

/**
 * Interactive 4-plane 3D motion showcase for the Hero arched portrait assembly:
 * - Plane 1 (Background): Counter-drifting gold dotted mandala + hairline outer arch
 * - Plane 2 (Portrait): Pointer-driven 3D perspective tilt + calm Ken-Burns breath + subtle gold sheen
 * - Plane 3 (Cameo): Scroll + cursor parallax on the tilted secondary couple arch
 * - Plane 4 (Badges): Asynchronous calm float + deeper foreground parallax on credential badges
 */
export function HeroArchShowcase() {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  // Pointer-driven normalized coordinates (-0.5 .. +0.5)
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const px = useSpring(rawX, { stiffness: 120, damping: 22, mass: 0.6 });
  const py = useSpring(rawY, { stiffness: 120, damping: 22, mass: 0.6 });

  // Scroll parallax for the foreground miniature cameo arch
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });
  const cameoScrollY = useTransform(scrollYProgress, [0, 1], [0, -14]);

  // Layer depth transforms
  const rotateY = useTransform(px, [-0.5, 0.5], [-5.5, 5.5]);
  const rotateX = useTransform(py, [-0.5, 0.5], [4.5, -4.5]);
  const backFrameX = useTransform(px, [-0.5, 0.5], [7, -7]);
  const backFrameY = useTransform(py, [-0.5, 0.5], [6, -6]);
  const cameoX = useTransform(px, [-0.5, 0.5], [-11, 11]);
  const cameoY = useTransform(py, [-0.5, 0.5], [-9, 9]);
  const badgeX = useTransform(px, [-0.5, 0.5], [-16, 16]);
  const badgeY = useTransform(py, [-0.5, 0.5], [-13, 13]);
  const sloganX = useTransform(px, [-0.5, 0.5], [-8, 8]);

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    rawX.set((e.clientX - rect.left) / rect.width - 0.5);
    rawY.set((e.clientY - rect.top) / rect.height - 0.5);
  }

  function onPointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative w-full max-w-[336px] sm:max-w-[360px] lg:max-w-[348px] xl:max-w-[368px] select-none"
      style={{ perspective: "1100px" }}
    >
      {/* Plane 1A: Orbital Dotted Gold Mandala Ring */}
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 200 200"
        style={reduceMotion ? undefined : { x: backFrameX, y: backFrameY }}
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={reduceMotion ? undefined : { duration: 42, repeat: Infinity, ease: "linear" }}
        className="pointer-events-none absolute -right-8 -top-8 w-44 h-44 text-gold/60"
      >
        <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="4 7" />
        <circle cx="100" cy="100" r="68" fill="none" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.55" />
        <circle cx="100" cy="12" r="2.5" fill="currentColor" fillOpacity="0.85" />
      </motion.svg>

      {/* Plane 2: 3D Tilting Main Arch Portrait Container */}
      <motion.div
        style={
          reduceMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        className="relative z-10 will-change-transform"
      >
        {/* Plane 1B: Outer Floating Gold Arch Wireframe */}
        <motion.div
          aria-hidden="true"
          style={reduceMotion ? undefined : { x: backFrameX, y: backFrameY }}
          className="absolute -inset-2.5 arch border border-gold/50 pointer-events-none"
        />

        <div className="arch relative aspect-[4/5] overflow-hidden shadow-lift border-4 border-cream bg-ivory-deep">
          {/* Calm Ken-Burns Living Breath inside clipped arch (keeps opacity: 1 for LCP) */}
          <motion.div
            animate={
              reduceMotion
                ? undefined
                : {
                    scale: [1, 1.045, 1],
                    y: [0, -4, 0],
                  }
            }
            transition={
              reduceMotion
                ? undefined
                : { duration: 14, repeat: Infinity, ease: "easeInOut" }
            }
            className="absolute inset-0 will-change-transform"
          >
            <Image
              src="/images/hero-mandap.jpg"
              alt="Indian bride and groom smiling beneath a sunlit floral mandap arch"
              fill
              priority
              sizes="(max-width: 768px) 88vw, 370px"
              className="object-cover object-top"
            />
          </motion.div>

          {/* Subtle Periodic Gold Foil Glint Sweep */}
          {!reduceMotion && (
            <motion.div
              aria-hidden="true"
              animate={{ x: ["-130%", "230%"] }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                repeatDelay: 7.5,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-gold-soft/20 to-transparent"
            />
          )}

          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-maroon-deep/75 via-transparent to-transparent pointer-events-none" />

          {/* Anchored Sanskrit Blessing Seal */}
          <motion.div
            style={reduceMotion ? undefined : { x: sloganX }}
            className="font-dev absolute bottom-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-3.5 py-1 rounded-full bg-ivory/95 text-maroon-deep text-xs font-semibold shadow-card backdrop-blur"
          >
            सा वरदा · सः पत्नी · सौभाग्यम्
          </motion.div>
        </div>
      </motion.div>

      {/* Plane 3: Suspended Miniature Cameo Arch (Scroll + Cursor + Gentle Levitation) */}
      <motion.div
        style={
          reduceMotion
            ? undefined
            : {
                y: cameoScrollY,
                x: cameoX,
              }
        }
        className="hidden sm:block absolute -left-11 bottom-8 z-20 will-change-transform"
      >
        <motion.div
          style={reduceMotion ? undefined : { y: cameoY }}
          animate={
            reduceMotion
              ? undefined
              : {
                  y: [0, -6, 0],
                  rotate: [-6, -4, -6],
                }
          }
          whileHover={reduceMotion ? undefined : { scale: 1.06, rotate: -1.5 }}
          transition={
            reduceMotion
              ? undefined
              : {
                  y: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
                  rotate: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
                  scale: { type: "spring", stiffness: 280, damping: 20 },
                }
          }
          className="w-[102px] aspect-[3/4] arch overflow-hidden border-4 border-cream shadow-lift -rotate-6 cursor-pointer"
        >
          <Image
            src="/images/hero-story-couple.jpg"
            alt="Happy engaged couple in sunlit sandstone courtyard"
            loading="lazy"
            fill
            sizes="115px"
            className="object-cover object-top"
          />
        </motion.div>
      </motion.div>

      {/* Plane 4A: Top-Right 94% 6-Matrix Fit Badge */}
      <motion.div
        style={reduceMotion ? undefined : { x: badgeX, y: badgeY }}
        className="absolute z-20 -right-2 sm:-right-6 top-10 will-change-transform"
      >
        <motion.div
          animate={reduceMotion ? undefined : { y: [0, -7, 0] }}
          whileHover={reduceMotion ? undefined : { scale: 1.06, y: -9 }}
          transition={
            reduceMotion
              ? undefined
              : {
                  y: { duration: 5.4, repeat: Infinity, ease: "easeInOut" },
                  scale: { type: "spring", stiffness: 320, damping: 20 },
                }
          }
          className="flex items-center gap-2 rounded-full bg-cream px-3.5 py-1.5 shadow-lift border border-gold/45 cursor-default"
        >
          <motion.span
            animate={reduceMotion ? undefined : { scale: [1, 1.15, 1] }}
            transition={reduceMotion ? undefined : { duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            className="inline-flex shrink-0"
          >
            <Heart className="w-4 h-4 fill-gold text-gold" />
          </motion.span>
          <div>
            <div className="font-serif text-base font-bold leading-none text-maroon-deep tabular-nums">94%</div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-ink-muted">6-Matrix Fit</div>
          </div>
        </motion.div>
      </motion.div>

      {/* Plane 4B: Bottom-Right Blue-Shield Verification Badge (Counter-Phase Float) */}
      <motion.div
        style={reduceMotion ? undefined : { x: badgeX, y: badgeY }}
        className="hidden sm:block absolute z-20 -right-4 bottom-20 will-change-transform"
      >
        <motion.div
          animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
          whileHover={reduceMotion ? undefined : { scale: 1.06 }}
          transition={
            reduceMotion
              ? undefined
              : {
                  y: { duration: 6.2, delay: 0.9, repeat: Infinity, ease: "easeInOut" },
                  scale: { type: "spring", stiffness: 320, damping: 20 },
                }
          }
          className="flex items-center gap-2 rounded-full bg-cream px-3.5 py-1.5 shadow-lift border border-maroon/12 cursor-default"
        >
          <BlueShieldHeritageBadge size={15} />
          <span className="text-[11px] font-bold text-maroon-deep">Blue-Shield ID</span>
        </motion.div>
      </motion.div>
    </div>
  );
}
