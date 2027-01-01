"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  useMotionValue,
  useTransform,
  useInView,
  animate,
} from "motion/react";
import { Pause, Play } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

/**
 * Global Motion Provider with reduced-motion awareness and top scroll hairline.
 */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 280, damping: 32, restDelta: 0.001 });

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        aria-hidden="true"
        style={{ scaleX, transformOrigin: "0% 50%" }}
        className="no-print fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-maroon via-gold to-maroon-deep z-[60] pointer-events-none"
      />
      {children}
    </MotionConfig>
  );
}

/**
 * React Bits Blur/Stagger headline reveal without hiding LCP behind opacity: 0.
 */
export function HeroAnimatedEntrance({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ y: 8, opacity: 1 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.38, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Compositor-only scroll parallax layer for decorative crests and heritage silhouettes.
 */
export function ScrollParallaxLayer({
  children,
  offsetPx = 18,
  rotateDeg = 0,
  fromZero = false,
  className = "",
}: {
  children: React.ReactNode;
  offsetPx?: number;
  rotateDeg?: number;
  fromZero?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: fromZero ? ["start start", "end start"] : ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], fromZero ? [0, offsetPx] : [-offsetPx, offsetPx]);
  const rotate = useTransform(scrollYProgress, [0, 1], fromZero ? [0, rotateDeg] : [-rotateDeg, rotateDeg]);

  return (
    <motion.div
      ref={ref}
      style={rotateDeg !== 0 ? { y, rotate } : { y }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Calibrated Architectural Gold Hairline Reveal on scroll entrance.
 */
export function ArchitecturalHairline({ className = "" }: { className?: string }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0, opacity: 0.35 }}
      whileInView={{ scaleX: 1, opacity: 1 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: "left" }}
      className={`h-px bg-gradient-to-r from-gold/80 via-maroon/20 to-transparent ${className}`}
    />
  );
}

/**
 * React Bits SpotlightCard pattern: warm Antique-Gold cursor glow across card surfaces.
 */
export function SpotlightCard({
  children,
  className = "",
  contentClassName = "h-full",
  spotlightColor = "rgba(200, 150, 62, 0.16)",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  spotlightColor?: string;
  delay?: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.36, delay, ease: [0.23, 1, 0.32, 1] }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.995 }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        cardRef.current.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        cardRef.current.style.setProperty("--my", `${e.clientY - rect.top}px`);
      }}
      className={`group/spot relative overflow-hidden transition-[border-color,box-shadow] duration-300 ${className}`}
    >
      <div
        aria-hidden="true"
        className="js-spotlight-glow pointer-events-none absolute inset-0 opacity-0"
        style={{
          background: `radial-gradient(360px circle at var(--mx, -220px) var(--my, -220px), ${spotlightColor}, transparent 68%)`,
        }}
      />
      <div className={`relative z-10 ${contentClassName}`}>{children}</div>
    </motion.div>
  );
}

/**
 * Tactile 3D perspective card tilt on desktop mouse pointers with hardware acceleration.
 */
export function TiltedCard({
  children,
  className = "",
  maxTilt = 4.5,
}: {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-maxTilt, maxTilt]), { stiffness: 280, damping: 24 });
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [maxTilt, -maxTilt]), { stiffness: 280, damping: 24 });
  const liftY = useSpring(useTransform(y, [-0.5, 0.5], [-2, 2]), { stiffness: 280, damping: 24 });

  return (
    <motion.div
      style={{
        transformPerspective: 950,
        rotateX,
        rotateY,
        y: liftY,
      }}
      whileHover={{ scale: 1.014 }}
      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const rect = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - rect.left) / rect.width - 0.5);
        y.set((e.clientY - rect.top) / rect.height - 0.5);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * React Bits Magnet micro-pull wrapper on desktop hover for signature CTAs.
 */
export function MagnetWrapper({
  children,
  strength = 6,
  className = "",
}: {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}) {
  const pullX = useMotionValue(0);
  const pullY = useMotionValue(0);
  const x = useSpring(pullX, { stiffness: 320, damping: 20 });
  const y = useSpring(pullY, { stiffness: 320, damping: 20 });

  return (
    <motion.div
      style={{ x, y }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const rect = e.currentTarget.getBoundingClientRect();
        const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 2 * strength;
        const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 2 * strength;
        pullX.set(dx);
        pullY.set(dy);
      }}
      onPointerLeave={() => {
        pullX.set(0);
        pullY.set(0);
      }}
      className={/\b(block|flex|inline-flex|grid)\b/.test(className) ? className : `inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * React Bits CountUp number animator triggered smoothly on scroll visibility.
 */
export function CountUpMetric({
  target,
  prefix = "",
  suffix = "",
}: {
  target: number;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (!inView) return;
    const ctrl = animate(0, target, {
      duration: 1.15,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => ctrl.stop();
  }, [inView, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/**
 * Scroll-triggered stagger item container for clean section entrances.
 */
export function RevealInView({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Continuous Marquee Strip with WCAG 2.2.2 Pause / Play control.
 */
export function MarqueeStrip({
  items,
  hiItems,
}: {
  items: { en: string; dev: string }[];
  hiItems?: readonly { en: string; dev: string }[];
}) {
  const { lang } = useLanguage();
  const resolvedItems = lang === "hi" && hiItems ? hiItems : items;
  const [paused, setPaused] = useState(false);

  return (
    <section
      aria-label="JustShadi hallmarks"
      className="bg-maroon-deep border-y border-gold/30 py-3.5 overflow-hidden relative"
    >
      <div className="pr-14">
        <div className={`mask-fade-x flex w-max animate-marquee ${paused ? "is-paused" : ""}`}>
          {[0, 1].map((loop) => (
            <div key={loop} aria-hidden={loop === 1} className="flex shrink-0 items-center">
              {resolvedItems.map((item) => (
                <div key={`${loop}-${item.en}`} className="flex items-center">
                  <span className="whitespace-nowrap px-6 sm:px-8 font-serif text-lg sm:text-xl italic text-gold-soft">
                    {item.en}{" "}
                    <span className="font-dev not-italic text-ivory/75 text-base">· {item.dev}</span>
                  </span>
                  <span
                    className="inline-block w-1.5 h-1.5 rotate-45 bg-gold/75 shrink-0"
                    aria-hidden="true"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Play scrolling highlights" : "Pause scrolling highlights"}
        title={paused ? "Play marquee" : "Pause marquee"}
        className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-maroon-deep/90 border border-gold/45 text-gold-soft flex items-center justify-center hover:bg-maroon shadow-md"
      >
        {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
      </button>
    </section>
  );
}
