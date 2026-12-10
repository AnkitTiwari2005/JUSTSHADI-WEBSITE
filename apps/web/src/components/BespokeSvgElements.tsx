"use client";

import React, { useId } from "react";
import { motion } from "motion/react";

/**
 * Figma-crafted Mandap Arch, Ceremonial Diya & Sacred Lotus Crest Logo
 * Uses instance-scoped gradient IDs to prevent multi-mount <defs> collisions.
 */
export function MandapCrestLogo({ size = 40, className = "" }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `js-crest-bg-${uid}`;
  const goldId = `js-crest-gold-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-300 group-hover:scale-[1.04] ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="20" y1="16" x2="236" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3F0C1B" />
          <stop offset="100%" stopColor="#1E040B" />
        </linearGradient>
        <linearGradient id={goldId} x1="40" y1="24" x2="216" y2="224" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8E7B9" />
          <stop offset="50%" stopColor="#C8963E" />
          <stop offset="100%" stopColor="#9B6F22" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="240" height="240" rx="58" fill={`url(#${bgId})`} stroke={`url(#${goldId})`} strokeWidth="5.5" />
      <rect x="20" y="20" width="216" height="216" rx="48" stroke={`url(#${goldId})`} strokeOpacity="0.28" strokeWidth="1.5" />
      {/* Bespoke Figma Mandap Archway */}
      <path
        d="M52 206V102C52 84 64 71 81 70C83 53 101 44 113 43C120 42 125 35 128 29C131 35 136 42 143 43C155 44 173 53 175 70C192 71 204 84 204 102V206"
        stroke={`url(#${goldId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M65 206V110C65 98 71 91 80 89C75 78 86 69 97 72C98 58 115 60 128 47C141 60 158 58 159 72C170 69 181 78 176 89C185 91 191 98 191 110V206"
        stroke={`url(#${goldId})`}
        strokeOpacity="0.72"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M44 206H212" stroke={`url(#${goldId})`} strokeWidth="4.5" strokeLinecap="round" />
      {/* Ceremonial Diya Flame */}
      <path
        d="M128 134C115 128 120 117 131 105C127 117 140 126 128 134Z"
        fill={`url(#${goldId})`}
      />
      <path
        d="M108 140H148C144 149 138 153 128 153C118 153 112 149 108 140Z"
        stroke={`url(#${goldId})`}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Sacred Lotus Petals */}
      <path
        d="M128 193C108 193 93 183 89 169C106 168 120 177 128 193ZM128 193C136 177 150 168 167 169C163 183 148 193 128 193Z"
        stroke={`url(#${goldId})`}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M128 193C113 186 111 174 128 160C145 174 143 186 128 193Z"
        fill={`url(#${goldId})`}
        fillOpacity="0.28"
        stroke={`url(#${goldId})`}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Figma-crafted Celestial Vedic Mandala & Sri-Yantra Medallion
 * Ideal as ambient backdrop behind Hero arch or focal centerpiece for Kundli views.
 */
export function VedicMandalaMedallion({
  className = "w-72 h-72",
  tone = "light",
  animateSpin = true,
}: {
  className?: string;
  tone?: "light" | "dark";
  animateSpin?: boolean;
}) {
  const strokePrimary = tone === "dark" ? "#E7C983" : "#C8963E";
  const strokeSecondary = tone === "dark" ? "#F8E7B9" : "#561326";
  const fillAccent = tone === "dark" ? "#7C1F38" : "#561326";

  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={`${animateSpin ? "animate-spin-slow" : ""} ${className}`}
    >
      <circle cx="256" cy="256" r="226" stroke={strokePrimary} strokeWidth="2" />
      <circle cx="256" cy="256" r="219" stroke={strokeSecondary} strokeOpacity="0.45" strokeWidth="1.2" />
      <circle cx="256" cy="256" r="210" stroke={strokePrimary} strokeWidth="2" strokeDasharray="8 6" />
      <circle cx="256" cy="256" r="179" stroke={strokePrimary} strokeWidth="1.8" />
      <circle cx="256" cy="256" r="165" stroke={strokePrimary} strokeOpacity="0.7" strokeWidth="1.4" />
      {/* 4 Cardinal Crescents */}
      <path d="M244 48C232 58 240 76 254 76C265 76 272 67 270 57C266 67 255 70 248 64C244 60 242 54 244 48Z" fill={fillAccent} stroke={strokePrimary} strokeWidth="1.5" />
      <path d="M464 244C454 232 436 240 436 254C436 265 445 272 455 270C445 266 442 255 448 248C452 244 458 242 464 244Z" fill={fillAccent} stroke={strokePrimary} strokeWidth="1.5" />
      <path d="M268 464C280 454 272 436 258 436C247 436 240 445 242 455C246 445 257 442 264 448C268 452 270 458 268 464Z" fill={fillAccent} stroke={strokePrimary} strokeWidth="1.5" />
      <path d="M48 268C58 280 76 272 76 258C76 247 67 240 57 242C67 246 70 257 64 264C60 268 54 270 48 268Z" fill={fillAccent} stroke={strokePrimary} strokeWidth="1.5" />
      {/* Sacred Yantra Enclosure */}
      <path d="M256 93L371 141L419 256L371 371L256 419L141 371L93 256L141 141L256 93Z" stroke={strokePrimary} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M256 104L408 256L256 408L104 256L256 104Z" stroke={strokeSecondary} strokeOpacity="0.65" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="149" y="149" width="214" height="214" stroke={strokePrimary} strokeOpacity="0.7" strokeWidth="1.4" />
      {/* Interlocking Triangles */}
      <path d="M256 114L379 327H133L256 114Z" stroke={strokePrimary} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M256 398L133 185H379L256 398Z" stroke={strokeSecondary} strokeOpacity="0.85" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="256" cy="256" r="104" stroke={strokePrimary} strokeWidth="1.5" />
      {/* 8-Petal Lotus Heart */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 256 256)`}>
          <path d="M256 256C228 238 220 194 256 165C292 194 284 238 256 256Z" fill={fillAccent} fillOpacity="0.88" stroke={strokePrimary} strokeWidth="1.8" />
          <path d="M256 180C241 201 242 222 256 242C270 222 271 201 256 180Z" stroke={strokePrimary} strokeWidth="1.1" />
        </g>
      ))}
      <circle cx="256" cy="256" r="36" fill={fillAccent} stroke={strokePrimary} strokeWidth="2" />
      <circle cx="256" cy="256" r="19" fill={strokePrimary} />
      <circle cx="256" cy="256" r="4" fill={fillAccent} />
    </svg>
  );
}

/**
 * Figma-crafted Royal Blue-Shield Heritage Verification Crest
 */
export function BlueShieldHeritageBadge({ size = 20, className = "" }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `js-bs-${uid}`;

  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={gradId} x1="45" y1="22" x2="211" y2="234" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <path
        d="M128 22C105 38 77 45 45 45V119C45 171 78 209 128 234C178 209 211 171 211 119V45C179 45 151 38 128 22Z"
        fill={`url(#${gradId})`}
        stroke="#C8963E"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <path
        d="M128 40C106 53 84 60 61 61V119C61 161 86 193 128 215C170 193 195 161 195 119V61C172 60 150 53 128 40Z"
        stroke="#F6E2AE"
        strokeOpacity="0.65"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M90 126L104 112L120 128L155 93L169 107L120 156L90 126Z" fill="#F8E7B9" />
    </svg>
  );
}

/**
 * Editorial Symmetric Kalash & Lotus Calligraphy Section Divider with SVG Path-Draw
 */
export function KalashCalligraphyDivider({ className = "py-4" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-4 ${className}`}>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/45 to-gold/75" />
      <svg viewBox="0 0 120 32" className="w-24 sm:w-28 h-7 shrink-0 text-gold-dark" fill="none">
        <motion.path
          d="M8 16H40M80 16H112"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.25"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.path
          d="M60 4C54 11 52 16 60 24C68 16 66 11 60 4Z"
          fill="#C8963E"
          fillOpacity="0.22"
          stroke="#9A6D22"
          strokeWidth="1.4"
          initial={{ pathLength: 0, opacity: 0.4 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
        <path
          d="M44 16C48 11 54 12 60 19C66 12 72 11 76 16C72 23 65 25 60 22C55 25 48 23 44 16Z"
          stroke="#9A6D22"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <circle cx="40" cy="16" r="2" fill="#C8963E" />
        <circle cx="80" cy="16" r="2" fill="#C8963E" />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-gold/45 to-gold/75" />
    </div>
  );
}

/**
 * Animated Radial Compatibility & 36-Guna Fit Score Ring
 */
export function CompatibilityFitArc({
  value,
  max = 100,
  label = "% Fit",
  size = 64,
  tone = "light",
}: {
  value: number;
  max?: number;
  label?: string;
  size?: number;
  tone?: "light" | "dark";
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `js-arc-${uid}`;
  const pct = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const r = 24;
  const circumference = 2 * Math.PI * r;
  const strokeDashoffset = circumference * (1 - pct);

  return (
    <div
      role="img"
      aria-label={`${value} out of ${max} ${label}`}
      style={{ width: size, height: size }}
      className="relative inline-flex items-center justify-center shrink-0"
    >
      <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F6E2AE" />
            <stop offset="55%" stopColor="#C8963E" />
            <stop offset="100%" stopColor={tone === "dark" ? "#E7C983" : "#561326"} />
          </linearGradient>
        </defs>
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={tone === "dark" ? "rgba(255,255,255,0.16)" : "rgba(86,19,38,0.12)"}
          strokeWidth="5"
        />
        <motion.circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          whileInView={{ strokeDashoffset }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className={`font-serif font-bold tabular-nums ${size >= 76 ? "text-lg" : "text-sm"} ${tone === "dark" ? "text-gold-soft" : "text-maroon-deep"}`}>
          {max === 100 ? `${Math.round(value)}%` : value}
        </span>
        {label && (
          <span className={`text-[9px] font-bold uppercase tracking-wider mt-0.5 ${tone === "dark" ? "text-ivory/75" : "text-ink-muted"}`}>
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

const NORTH_HOUSES = [
  { n: 1, x: 140, y: 72 },
  { n: 2, x: 76, y: 38 },
  { n: 3, x: 42, y: 74 },
  { n: 4, x: 76, y: 140 },
  { n: 5, x: 42, y: 206 },
  { n: 6, x: 76, y: 242 },
  { n: 7, x: 140, y: 206 },
  { n: 8, x: 204, y: 242 },
  { n: 9, x: 238, y: 206 },
  { n: 10, x: 204, y: 140 },
  { n: 11, x: 238, y: 74 },
  { n: 12, x: 204, y: 38 },
] as const;

/**
 * Interactive North-Indian 12-Bhava Diamond Kundli SVG
 * Shows dynamic Lagna Rashi numbering, Mars (Kuja ♂) placement, and Moon (☽) house.
 */
export function NorthIndianKundliSvg({
  title,
  lagnaIndex = 0,
  rashiIndex = 0,
  marsHouse = 1,
  className = "w-56 h-56",
}: {
  title: string;
  lagnaIndex?: number;
  rashiIndex?: number;
  marsHouse?: number;
  className?: string;
}) {
  const moonHouse = (((rashiIndex - lagnaIndex + 12) % 12) + 1);

  return (
    <svg
      role="img"
      aria-label={`${title} North Indian Kundli Diamond Chart`}
      viewBox="0 0 280 280"
      className={`border-2 border-gold/80 rounded-2xl bg-ivory shadow-inner shrink-0 ${className}`}
    >
      <title>{`${title} — North Indian Bhava Kundli`}</title>
      <rect x="6" y="6" width="268" height="268" rx="10" fill="none" stroke="#C8963E" strokeOpacity="0.35" strokeWidth="1" />
      <line x1="0" y1="0" x2="280" y2="280" stroke="#9A6D22" strokeWidth="1.35" />
      <line x1="280" y1="0" x2="0" y2="280" stroke="#9A6D22" strokeWidth="1.35" />
      <polygon points="140,0 280,140 140,280 0,140" fill="none" stroke="#4A0E1C" strokeWidth="2" />
      {NORTH_HOUSES.map((h) => {
        const rashiNum = ((lagnaIndex + (h.n - 1)) % 12) + 1;
        const hasMars = h.n === marsHouse;
        const hasMoon = h.n === moonHouse;
        const labelLines = [hasMoon ? "☽ Moon" : "", hasMars ? "♂ Kuja" : ""].filter(Boolean);
        return (
          <g key={h.n}>
            <text
              x={h.x}
              y={h.y - (labelLines.length > 0 ? 7 : 0)}
              textAnchor="middle"
              className="text-[11px] font-bold"
              fill={h.n === 1 ? "#4A0E1C" : "#6B565C"}
            >
              {h.n === 1 ? `Lagna (${rashiNum})` : `${rashiNum}`}
            </text>
            {labelLines.map((line, idx) => (
              <text
                key={line}
                x={h.x}
                y={h.y + 6 + idx * 12}
                textAnchor="middle"
                className="text-[9.5px] font-extrabold"
                fill={line.includes("Kuja") ? "#B91C1C" : "#9A6D22"}
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
