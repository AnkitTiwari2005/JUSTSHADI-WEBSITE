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

/**
 * Figma-crafted Auspicious Mangal Kalash & Lotus Crown Emblem
 * Animates its brass rim & central diamond with GPU-safe pathLength draw-on.
 */
export function MangalKalashEmblem({
  size = 32,
  animateDraw = true,
  className = "",
}: {
  size?: number;
  animateDraw?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const goldId = `js-kalash-gold-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={goldId} x1="40" y1="30" x2="216" y2="224" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F6E2AE" />
          <stop offset="52%" stopColor="#C8963E" />
          <stop offset="100%" stopColor="#8C5E14" />
        </linearGradient>
      </defs>
      {/* Mango leaves + sacred lotus crown */}
      <path d="M120 121C87 124 59 117 40 91C75 85 104 94 120 121Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M123 119C94 108 76 87 73 59C103 68 120 91 123 119Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M128 120C110 104 110 80 128 59C146 80 146 104 128 120Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M133 119C162 108 180 87 183 59C153 68 136 91 133 119Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M136 121C169 124 197 117 216 91C181 85 152 94 136 121Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M128 80C108 81 96 65 97 46C113 48 125 59 128 80Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinejoin="round" />
      <path d="M128 80C148 81 160 65 159 46C143 48 131 59 128 80Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinejoin="round" />
      <path d="M128 80C109 67 112 47 128 31C144 47 147 67 128 80Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="5" strokeLinejoin="round" />
      {/* Ceremonial brass Kalash urn */}
      <motion.path
        d="M95 127C97 142 78 148 73 168C65 195 89 219 110 221H146C167 219 191 195 183 168C178 148 159 142 161 127H95Z"
        fill="#2D0812"
        stroke={`url(#${goldId})`}
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={animateDraw ? { pathLength: 0.25 } : false}
        whileInView={animateDraw ? { pathLength: 1 } : undefined}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      />
      <path d="M80 155C106 164 150 164 176 155" stroke={`url(#${goldId})`} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M93 204C113 212 143 212 163 204" stroke={`url(#${goldId})`} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M161 119H95C91.7 119 89 121.7 89 125C89 128.3 91.7 131 95 131H161C164.3 131 167 128.3 167 125C167 121.7 164.3 119 161 119Z" fill="#2D0812" stroke={`url(#${goldId})`} strokeWidth="4.5" />
      <path d="M128 172L135 182L128 192L121 182L128 172Z" fill="#E7C983" />
    </svg>
  );
}

/**
 * Figma-crafted Brass Vedic Astrolabe & Rotating Nakshatra Compass Emblem
 */
export function NakshatraAstrolabeEmblem({
  size = 36,
  tone = "light",
  spinWheel = true,
  className = "",
}: {
  size?: number;
  tone?: "light" | "dark";
  spinWheel?: boolean;
  className?: string;
}) {
  const ringMain = tone === "dark" ? "#E7C983" : "#C8963E";
  const accentDark = tone === "dark" ? "#F8E7B9" : "#2D0812";

  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      {/* Suspension Ring */}
      <circle cx="128" cy="27" r="11" stroke={ringMain} strokeWidth="5" />
      <path d="M122 37V49M134 37V49" stroke={ringMain} strokeWidth="4.5" />
      <path d="M116 53L120 45H136L140 53H116Z" fill="#2D0812" stroke={ringMain} strokeWidth="4" strokeLinejoin="round" />
      {/* Concentric Astrolabe Rings */}
      <circle cx="128" cy="140" r="88" stroke={ringMain} strokeWidth="4.5" />
      <circle cx="128" cy="140" r="76" stroke={accentDark} strokeOpacity="0.6" strokeWidth="3.5" />
      <circle cx="128" cy="140" r="58" stroke={ringMain} strokeWidth="3" />
      {/* 8 Celestial Ticks */}
      <path
        d="M128 56V62M187.4 80.6L183 85M212 140H206M187.4 199.4L183 195M128 224V218M68.6 199.4L73 195M44 140H50M68.6 80.6L73 85"
        stroke={ringMain}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Crescent Moon & Rotating Nakshatra Core */}
      <path d="M101 98C91 95 83 103 85 112C87 122 100 126 107 118C97 121 90 107 101 98Z" stroke={ringMain} strokeWidth="3.5" strokeLinejoin="round" />
      <g className={spinWheel ? "origin-[128px_140px] animate-spin-slow" : ""}>
        <path d="M75 193L83 178L167 94L181 87L174 101L90 185L75 193Z" fill="#2D0812" stroke={ringMain} strokeWidth="3.5" strokeLinejoin="round" />
        <path
          d="M128 112L136.1 126H152.2L144.2 140L152.2 154H136.1L128 168L119.9 154H103.8L111.8 140L103.8 126H119.9L128 112Z"
          fill="#2D0812"
          stroke={ringMain}
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <circle cx="128" cy="140" r="4" fill={ringMain} />
      </g>
    </svg>
  );
}

/**
 * 6-Matrix Weighted Compatibility Hexagon Diagram Emblem
 */
export function SixMatrixRadarSeal({ size = 56, className = "" }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `js-6m-${uid}`;

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={gradId} x1="16" y1="12" x2="104" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F6E2AE" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#C8963E" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <polygon points="60,12 102,36 102,84 60,108 18,84 18,36" stroke="#C8963E" strokeOpacity="0.45" strokeWidth="1.4" />
      <polygon points="60,28 88,44 88,76 60,92 32,76 32,44" stroke="#561326" strokeOpacity="0.22" strokeWidth="1.1" />
      <path d="M60 12V108M18 36L102 84M102 36L18 84" stroke="#C8963E" strokeOpacity="0.28" strokeWidth="1" />
      <motion.polygon
        points="60,18 96,42 90,80 60,101 25,78 28,39"
        fill={`url(#${gradId})`}
        stroke="#8C5E14"
        strokeWidth="2"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      {[
        [60, 18],
        [96, 42],
        [90, 80],
        [60, 101],
        [25, 78],
        [28, 39],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="3.2" fill="#2D0812" stroke="#E7C983" strokeWidth="1.2" />
      ))}
    </svg>
  );
}

/**
 * Miniature Architectural Medallion Icons for the 6 Free Family Tools Cards
 */
export function FreeToolMedallionIcon({
  tool,
  className = "",
}: {
  tool: "kundli" | "janam" | "manglik" | "biodata" | "dna" | "budget";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`w-10 h-10 rounded-2xl bg-ivory-deep border border-gold/45 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:border-gold ${className}`}
    >
      <svg viewBox="0 0 32 32" className="w-5 h-5 text-maroon-deep" fill="none">
        {tool === "kundli" && (
          <>
            <rect x="4" y="4" width="24" height="24" rx="3" stroke="#8C5E14" strokeWidth="1.6" />
            <path d="M4 4L28 28M28 4L4 28M16 4L28 16L16 28L4 16L16 4Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </>
        )}
        {tool === "janam" && (
          <>
            <circle cx="16" cy="16" r="10.5" stroke="#8C5E14" strokeWidth="1.6" />
            <circle cx="16" cy="16" r="6" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2.5 2.5" />
            <path d="M16 3.5V7M16 25V28.5M3.5 16H7M25 16H28.5" stroke="#8C5E14" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="16" cy="16" r="2.2" fill="#2D0812" />
          </>
        )}
        {tool === "manglik" && (
          <>
            <path d="M16 5L26 24H6L16 5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="16" cy="18" r="4" stroke="#B91C1C" strokeWidth="1.6" />
            <circle cx="16" cy="18" r="1.4" fill="#B91C1C" />
          </>
        )}
        {tool === "biodata" && (
          <>
            <path d="M9 5H21L25 9V26C25 26.8 24.3 27.5 23.5 27.5H9C8.2 27.5 7.5 26.8 7.5 26V6.5C7.5 5.7 8.2 5 9 5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M12 12H20.5M12 16.5H20.5M12 21H17" stroke="#8C5E14" strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}
        {tool === "dna" && (
          <>
            <polygon points="16,4 26,10 26,22 16,28 6,22 6,10" stroke="#8C5E14" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M16 9V23M9.5 12.5L22.5 19.5M22.5 12.5L9.5 19.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
            <circle cx="16" cy="16" r="2.3" fill="#C8963E" />
          </>
        )}
        {tool === "budget" && (
          <>
            <rect x="6" y="7" width="20" height="18" rx="4" stroke="currentColor" strokeWidth="1.6" />
            <path d="M11 12H20.5M11 15.5H19.5M13.5 12C17.5 12 17.5 17 13 17L19 21.5" stroke="#8C5E14" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </span>
  );
}

/**
 * Gold Line-Art Pillars for the Dark Silk Safety & DPDP Cards
 */
export function PrivacyPillarGlyph({
  kind,
  className = "",
}: {
  kind: "progressive" | "shield" | "watermark" | "family";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`w-9 h-9 rounded-xl bg-white/10 border border-gold/40 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${className}`}
    >
      <svg viewBox="0 0 28 28" className="w-5 h-5 text-gold-soft" fill="none">
        {kind === "progressive" && (
          <>
            <circle cx="14" cy="14" r="9.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
            <path d="M14 4.5A9.5 9.5 0 0 1 23.5 14" stroke="#E7C983" strokeWidth="2" strokeLinecap="round" />
            <circle cx="14" cy="14" r="3" fill="#E7C983" />
          </>
        )}
        {kind === "shield" && (
          <>
            <path d="M14 3.5L22 6.8V13.5C22 18.7 18.6 22.8 14 24.6C9.4 22.8 6 18.7 6 13.5V6.8L14 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M10.5 14L13 16.5L18 11.5" stroke="#E7C983" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === "watermark" && (
          <>
            <rect x="4.5" y="6.5" width="19" height="15" rx="3" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="14" cy="14" r="3.5" stroke="#E7C983" strokeWidth="1.5" />
            <path d="M5.5 20.5L10.5 15.5M17.5 12.5L22.5 7.5" stroke="#E7C983" strokeOpacity="0.65" strokeWidth="1.3" strokeLinecap="round" />
          </>
        )}
        {kind === "family" && (
          <>
            <path d="M7.5 22V14.5C7.5 10.9 10.4 8 14 8C17.6 8 20.5 10.9 20.5 14.5V22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="11.2" cy="13.5" r="2" fill="#E7C983" />
            <circle cx="16.8" cy="13.5" r="2" fill="#E7C983" />
            <path d="M9 22C9 19 19 19 19 22" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
      </svg>
    </span>
  );
}

/**
 * Ritual Step Triptych Medallions for How It Works (01 / 02 / 03)
 */
export function StepTriptychEmblem({ step }: { step: "01" | "02" | "03" }) {
  return (
    <span
      aria-hidden="true"
      className="w-10 h-10 rounded-full bg-cream border border-gold/50 shadow-sm flex items-center justify-center shrink-0"
    >
      <svg viewBox="0 0 28 28" className="w-5 h-5 text-maroon-deep" fill="none">
        {step === "01" && (
          <>
            <path d="M14 5C10 9.5 9.5 14 14 19.5C18.5 14 18 9.5 14 5Z" fill="#C8963E" fillOpacity="0.25" stroke="#8C5E14" strokeWidth="1.5" />
            <path d="M7.5 16C9.5 12.5 12.5 13 14 17.5C15.5 13 18.5 12.5 20.5 16C18.5 20.5 16 21.5 14 20.5C12 21.5 9.5 20.5 7.5 16Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </>
        )}
        {step === "02" && (
          <>
            <path d="M14 4.5L21 7.5V13.5C21 18.2 18 21.8 14 23.5C10 21.8 7 18.2 7 13.5V7.5L14 4.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M11 14L13.2 16.2L17.5 11.8" stroke="#8C5E14" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {step === "03" && (
          <>
            <circle cx="11.2" cy="14" r="5" stroke="#8C5E14" strokeWidth="1.6" />
            <circle cx="16.8" cy="14" r="5" stroke="currentColor" strokeWidth="1.6" />
          </>
        )}
      </svg>
    </span>
  );
}

/**
 * Small 4-Point Brass Tilak Diamond Bullet for Pricing & Feature Lists
 */
export function DiamondLotusTick({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 14" aria-hidden="true" className={`w-3.5 h-3.5 text-gold shrink-0 mt-0.5 ${className}`} fill="none">
      <path d="M7 1.5L9.1 4.9L12.5 7L9.1 9.1L7 12.5L4.9 9.1L1.5 7L4.9 4.9L7 1.5Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Custom Fanned Swipe Cards Icon for Swipe Deck CTAs and Navigation
 */
export function SwipeDeckGlyph({ className = "w-4 h-4 text-gold-dark shrink-0" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect
        x="3.5"
        y="5.5"
        width="10.5"
        height="13.5"
        rx="2.6"
        transform="rotate(-11 3.5 5.5)"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <rect
        x="8.5"
        y="4"
        width="11.5"
        height="15"
        rx="2.8"
        fill="#FFFDF9"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M14.25 13.7C13 12.6 11.75 11.55 11.75 10.3C11.75 9.5 12.35 8.95 13.05 8.95C13.55 8.95 14 9.25 14.25 9.65C14.5 9.25 14.95 8.95 15.45 8.95C16.15 8.95 16.75 9.5 16.75 10.3C16.75 11.55 15.5 12.6 14.25 13.7Z"
        fill="#C8963E"
        stroke="#8C5E14"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Figma-crafted Sacred Wedding Rings & Lotus Wreath Emblem
 */
export function SacredWeddingRingsEmblem({
  size = 44,
  tone = "light",
  className = "",
}: {
  size?: number;
  tone?: "light" | "dark";
  className?: string;
}) {
  const goldStroke = tone === "dark" ? "#E7C983" : "#C8963E";
  const ringContrast = tone === "dark" ? "#F8E7B9" : "#2D0812";

  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M128 221C69 216 25 168 28 94C53 116 67 144 70 171C85 194 105 210 128 221Z" stroke={goldStroke} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M128 221C187 216 231 168 228 94C203 116 189 144 186 171C171 194 151 210 128 221Z" stroke={goldStroke} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M128 221C87 212 67 184 68 140C102 154 122 182 128 221Z" stroke={ringContrast} strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M128 221C169 212 189 184 188 140C154 154 134 182 128 221Z" stroke={ringContrast} strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M128 221C104 202 105 179 128 155C151 179 152 202 128 221Z" stroke={goldStroke} strokeWidth="4.5" strokeLinejoin="round" />
      <motion.circle
        cx="105"
        cy="108"
        r="36"
        stroke={goldStroke}
        strokeWidth="6"
        initial={{ pathLength: 0.35 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.circle
        cx="151"
        cy="108"
        r="36"
        stroke={ringContrast}
        strokeWidth="6"
        initial={{ pathLength: 0.35 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.8, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
      />
      <path d="M128 27L135 38L128 49L121 38L128 27Z" fill={goldStroke} />
    </svg>
  );
}

/**
 * Figma-crafted Royal Bridal Toran Arch Garland Ornament (Scroll Draw-On)
 */
export function RoyalToranArchBanner({ className = "w-64 sm:w-80 h-auto shrink-0" }: { className?: string }) {
  return (
    <div aria-hidden="true" className="w-full flex items-center gap-4">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/35 to-gold/65" />
      <svg viewBox="8 8 496 108" fill="none" className={className}>
        <motion.path
          d="M12 34C78 8 154 12 222 31C244.7 37.7 267.3 37.7 290 31C358 12 434 8 500 34"
          stroke="#C8963E"
          strokeWidth="1.6"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
        <path
          d="M29 29C53 51 76.3 48 99 20C123 47.3 146.3 48 169 22C188.3 51.3 209 55.3 231 34M281 34C303 55.3 323.7 51.3 343 22C365.7 48 389 47.3 413 20C435.7 48 459 51 483 29"
          stroke="#C8963E"
          strokeOpacity="0.7"
          strokeWidth="1.15"
        />
        {[
          "M34 28C21 39 23 53 32 65C31 49 45 42 34 28Z",
          "M76 20C63 30 64 45 72 59C73 44 87 34 76 20Z",
          "M121 18C108 29 111 45 120 58C119 41 132 31 121 18Z",
          "M166 23C156 35 161 51 173 62C168 46 179 34 166 23Z",
          "M207 31C198 44 205 61 218 71C212 55 220 41 207 31Z",
          "M478 28C491 39 489 53 480 65C481 49 467 42 478 28Z",
          "M436 20C449 30 448 45 440 59C439 44 425 34 436 20Z",
          "M391 18C404 29 401 45 392 58C393 41 380 31 391 18Z",
          "M346 23C356 35 351 51 339 62C344 46 333 34 346 23Z",
          "M305 31C314 44 307 61 294 71C300 55 292 41 305 31Z",
        ].map((d, i) => (
          <path key={i} d={d} fill="#2D0812" stroke="#C8963E" strokeWidth="1.2" />
        ))}
        {/* Hanging Brass Temple Bells */}
        <path d="M53 35V62M143 20V58M231 36V75M459 35V62M369 20V58M281 36V75" stroke="#C8963E" strokeWidth="1.15" />
        {(
          [
            [53, 77],
            [143, 73],
            [231, 90],
            [281, 90],
            [369, 73],
            [459, 77],
          ] as const
        ).map(([bx, by]) => (
          <g key={bx}>
            <path d={`M${bx - 7} ${by}C${bx - 5} ${by - 2} ${bx - 4} ${by - 4} ${bx - 4} ${by - 7}C${bx - 4} ${by - 12} ${bx + 4} ${by - 12} ${bx + 4} ${by - 7}C${bx + 4} ${by - 4} ${bx + 5} ${by - 2} ${bx + 7} ${by}H${bx - 7}Z`} fill="#C8963E" stroke="#8C5E14" strokeWidth="0.8" />
            <circle cx={bx} cy={by + 3} r="1.8" fill="#C8963E" />
          </g>
        ))}
        {/* Center Kalash Crown */}
        <path d="M247 72C247 78 240 80 242 89C244 101 268 101 270 89C272 80 265 78 265 72H247Z" fill="#2D0812" stroke="#C8963E" strokeWidth="1.35" />
        <rect x="245" y="68" width="22" height="4" rx="2" fill="#C8963E" />
        <path d="M256 48C244 56 247 63 256 67C265 63 268 56 256 48Z" fill="#2D0812" stroke="#C8963E" strokeWidth="1.2" />
        <path d="M256 113C247 107 250 100 256 95C262 100 265 107 256 113Z" fill="#2D0812" stroke="#C8963E" strokeWidth="1.1" />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-gold/35 to-gold/65" />
    </div>
  );
}

/**
 * Tailored Vector & Micro-UI Graphics Matching Each "How It Works" Step
 */
export function StepWorkflowGraphic({ step }: { step: "01" | "02" | "03" }) {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-gold/45 bg-cream jali-dark p-4 flex flex-col justify-between shadow-sm transition-colors duration-300 group-hover:border-gold"
    >
      {step === "01" && (
        <>
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-gold-dark">
            <span>Stage 0 · 7 Basics</span>
            <span className="px-2 py-0.5 rounded-full bg-maroon-deep text-gold-soft tabular-nums">45 sec</span>
          </div>
          <div className="space-y-2 my-auto py-1">
            <div className="h-1.5 w-full rounded-full bg-ivory-deep overflow-hidden">
              <motion.div
                initial={{ scaleX: 0.15 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: "left" }}
                className="h-full w-full rounded-full bg-gradient-to-r from-maroon to-gold"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold text-maroon-deep">
              {["Profile For ✓", "Age & City ✓", "Community ✓", "Password ✓"].map((chip) => (
                <span key={chip} className="px-2 py-1 rounded-lg bg-ivory-deep border border-gold/30 truncate">
                  {chip}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-medium text-ink-muted pt-1.5 border-t border-maroon/10">
            <span>Gotra · Kundli · Chat</span>
            <span className="text-gold-dark font-semibold">Opens on demand</span>
          </div>
        </>
      )}

      {step === "02" && (
        <>
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-gold-dark">
            <span>Auto-Gate Filters</span>
            <span className="text-emerald-800 font-bold">OTP + ID</span>
          </div>
          <div className="flex items-center gap-3 my-auto py-1">
            <div className="relative w-14 h-14 rounded-2xl bg-maroon-deep border border-gold/55 flex items-center justify-center shrink-0 shadow-sm">
              <BlueShieldHeritageBadge size={30} />
            </div>
            <div className="flex-1 flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">
                ✓ Mobile OTP
              </span>
              <span className="px-2 py-0.5 rounded-full bg-ivory-deep border border-maroon/15 text-maroon-deep">
                × Own Gotra
              </span>
              <span className="px-2 py-0.5 rounded-full bg-ivory-deep border border-maroon/15 text-maroon-deep">
                × Mama Gotra
              </span>
              <span className="px-2 py-0.5 rounded-full bg-ivory-deep border border-gold/40 text-gold-dark">
                Pure Veg Guard
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-medium text-ink-muted pt-1.5 border-t border-maroon/10">
            <span>Rohini Verification Desk</span>
            <span className="text-maroon-deep font-semibold">EXIF Stripped</span>
          </div>
        </>
      )}

      {step === "03" && (
        <>
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-gold-dark">
            <span>6-Matrix &amp; Jyotish</span>
            <span className="font-dev text-maroon-deep">EN · हिंदी</span>
          </div>
          <div className="flex items-center justify-around gap-2 my-auto py-1">
            <div className="flex flex-col items-center gap-1">
              <SixMatrixRadarSeal size={54} />
              <span className="text-[9px] font-semibold text-ink-muted">100-Pt Fit</span>
            </div>
            <div className="h-10 w-px bg-maroon/12" />
            <div className="flex flex-col items-center gap-1">
              <CompatibilityFitArc value={29} max={36} label="Gunas" size={54} />
              <span className="text-[9px] font-semibold text-ink-muted">36 Ashtakoot</span>
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-semibold text-maroon-deep pt-1.5 border-t border-maroon/10">
            <span>Candidate ↔ Guardian</span>
            <span className="text-gold-dark">Family Mode Synced</span>
          </div>
        </>
      )}
    </div>
  );
}
