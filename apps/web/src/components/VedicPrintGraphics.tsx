"use client";

import React, { useId } from "react";
import { getPlanetColor } from "./planetColors";

export function PlanetGlyphIcon({ planetKey, size = 16 }: { planetKey: string; size?: number }) {
  const c = getPlanetColor(planetKey);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="10.5" fill={c.bg} stroke={c.border} strokeWidth="1.4" />
      {planetKey === "Sun" && (
        <>
          <circle cx="12" cy="12" r="4.2" fill={c.ink} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="12"
              y1="3.8"
              x2="12"
              y2="5.8"
              stroke={c.ink}
              strokeWidth="1.5"
              strokeLinecap="round"
              transform={`rotate(${deg} 12 12)`}
            />
          ))}
        </>
      )}
      {planetKey === "Moon" && (
        <path
          d="M14.5 6.8a5.8 5.8 0 1 0 2.9 10.6A4.7 4.7 0 0 1 14.5 6.8Z"
          fill={c.ink}
        />
      )}
      {planetKey === "Mars" && (
        <>
          <circle cx="10.5" cy="13.5" r="3.6" fill="none" stroke={c.ink} strokeWidth="1.8" />
          <path d="M13.2 10.8L17.5 6.5M14 6.5h3.5V10" fill="none" stroke={c.ink} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {planetKey === "Mercury" && (
        <>
          <circle cx="12" cy="12.5" r="3.4" fill="none" stroke={c.ink} strokeWidth="1.7" />
          <path d="M9 7.2c1.2 1.8 4.8 1.8 6 0M12 15.9V19.5M9.8 18h4.4" fill="none" stroke={c.ink} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {planetKey === "Jupiter" && (
        <path
          d="M9 8.2c2.5-1.6 5.2 0 4.5 3-.4 1.6-2.5 2.8-5.2 4.3h8.2M14.8 7v11"
          fill="none"
          stroke={c.ink}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {planetKey === "Venus" && (
        <>
          <circle cx="12" cy="10" r="3.5" fill="none" stroke={c.ink} strokeWidth="1.8" />
          <path d="M12 13.5V19M9.5 16.5h5" fill="none" stroke={c.ink} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {planetKey === "Saturn" && (
        <path
          d="M8.5 7v10M8.5 11.2c3-1.6 6.8-.5 6.5 2.7-.2 1.7-1.6 2.8-3 3.5l4.2 1M6.5 9h4.2"
          fill="none"
          stroke={c.ink}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {planetKey === "Rahu" && (
        <path
          d="M7.8 16.5V12a4.2 4.2 0 1 1 8.4 0v4.5M7.2 16.5h2M14.8 16.5h2"
          fill="none"
          stroke={c.ink}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
      {planetKey === "Ketu" && (
        <path
          d="M7.8 7.5V12a4.2 4.2 0 0 0 8.4 0V7.5M12 16.2v3"
          fill="none"
          stroke={c.ink}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function RatnaGemstoneGraphic({ className = "w-20 h-20" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Vedic Ratna Jewel">
      <title>Navaratna Gemstone Seal</title>
      <defs>
        <linearGradient id={`${uid}-gem`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="45%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill="#FFFDF9" stroke="#C8963E" strokeWidth="2" />
      <polygon points="50,12 78,34 68,78 32,78 22,34" fill={`url(#${uid}-gem)`} stroke="#8B1D24" strokeWidth="1.6" />
      <polygon points="50,24 66,38 60,66 40,66 34,38" fill="#FEF3C7" fillOpacity="0.45" stroke="#FFFDF9" strokeWidth="1" />
      <line x1="50" y1="12" x2="50" y2="24" stroke="#FFFDF9" strokeWidth="1.1" />
      <line x1="22" y1="34" x2="34" y2="38" stroke="#FFFDF9" strokeWidth="1.1" />
      <line x1="78" y1="34" x2="66" y2="38" stroke="#FFFDF9" strokeWidth="1.1" />
    </svg>
  );
}
