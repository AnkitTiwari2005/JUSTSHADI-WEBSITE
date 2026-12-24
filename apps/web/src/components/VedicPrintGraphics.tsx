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

export function PanchangSkyGraphic({ className = "w-28 h-28" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 140 140" className={className} role="img" aria-label="Panchang Solar & Lunar Dial">
      <title>Vedic Astronomical Panchang Seal</title>
      <defs>
        <radialGradient id={`${uid}-bg`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="68%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#F5D692" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C96A10" />
          <stop offset="50%" stopColor="#9E1B32" />
          <stop offset="100%" stopColor="#0F6B5C" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="70" r="64" fill={`url(#${uid}-bg)`} stroke={`url(#${uid}-rim)`} strokeWidth="2.4" />
      <circle cx="70" cy="70" r="56" fill="none" stroke="#8B1D24" strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.55" />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="70"
          y1="10"
          x2="70"
          y2="18"
          stroke="#85560F"
          strokeWidth="1.6"
          transform={`rotate(${i * 30} 70 70)`}
        />
      ))}
      <circle cx="54" cy="58" r="16" fill="#EA580C" fillOpacity="0.88" stroke="#9A3412" strokeWidth="1.2" />
      {Array.from({ length: 8 }, (_, i) => (
        <line
          key={i}
          x1="54"
          y1="36"
          x2="54"
          y2="40"
          stroke="#C2410C"
          strokeWidth="1.6"
          strokeLinecap="round"
          transform={`rotate(${i * 45} 54 58)`}
        />
      ))}
      <path d="M90 54a16 16 0 1 0 9 29 13 13 0 0 1-9-29Z" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="1.2" />
      <circle cx="70" cy="100" r="3" fill="#047857" />
      <text x="70" y="114" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#2D0812" fontFamily="serif">
        PANCHANG
      </text>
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

export function ManglikHouseWheel({
  marsHouseLagna,
  isManglik,
}: {
  marsHouseLagna: number;
  isManglik: boolean;
}) {
  const MANGLIK_SET = new Set([1, 2, 4, 7, 8, 12]);
  return (
    <svg viewBox="0 0 180 180" className="w-32 h-32 shrink-0" role="img" aria-label="12-House Mars Wheel">
      <title>12-House Kuja / Mars Chakra</title>
      <circle cx="90" cy="90" r="82" fill="#FFFDF9" stroke="#C8963E" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, idx) => {
        const h = idx + 1;
        const angleStart = (-90 - idx * 30 - 15) * (Math.PI / 180);
        const angleEnd = (-90 - idx * 30 + 15) * (Math.PI / 180);
        const angleMid = (-90 - idx * 30) * (Math.PI / 180);
        const rIn = 34;
        const rOut = 78;
        const x1 = 90 + rOut * Math.cos(angleStart);
        const y1 = 90 + rOut * Math.sin(angleStart);
        const x2 = 90 + rOut * Math.cos(angleEnd);
        const y2 = 90 + rOut * Math.sin(angleEnd);
        const x3 = 90 + rIn * Math.cos(angleEnd);
        const y3 = 90 + rIn * Math.sin(angleEnd);
        const x4 = 90 + rIn * Math.cos(angleStart);
        const y4 = 90 + rIn * Math.sin(angleStart);
        const isHot = MANGLIK_SET.has(h);
        const hasMars = marsHouseLagna === h;
        const tx = 90 + 57 * Math.cos(angleMid);
        const ty = 90 + 57 * Math.sin(angleMid);
        return (
          <g key={h}>
            <path
              d={`M ${x1} ${y1} A ${rOut} ${rOut} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${rIn} ${rIn} 0 0 0 ${x4} ${y4} Z`}
              fill={hasMars ? (isManglik ? "#DC2626" : "#047857") : isHot ? "#FEE2E2" : "#ECFDF5"}
              stroke="#C8963E"
              strokeWidth="0.9"
            />
            <text
              x={tx}
              y={ty}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="9"
              fontWeight="800"
              fill={hasMars ? "#FFFFFF" : isHot ? "#991B1B" : "#065F46"}
            >
              {hasMars ? `Ma·${h}` : `H${h}`}
            </text>
          </g>
        );
      })}
      <circle cx="90" cy="90" r="32" fill="#2D0812" stroke="#F5D692" strokeWidth="1.5" />
      <text x="90" y="86" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#F5D692">
        MARS
      </text>
      <text x="90" y="100" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
        H{marsHouseLagna}
      </text>
    </svg>
  );
}

export function ShubhVivahBannerOrnament() {
  return (
    <svg viewBox="0 0 420 28" className="w-full max-w-[340px] h-7 mx-auto" aria-hidden="true">
      <line x1="8" y1="14" x2="178" y2="14" stroke="#C8963E" strokeWidth="1.2" />
      <line x1="242" y1="14" x2="412" y2="14" stroke="#C8963E" strokeWidth="1.2" />
      <circle cx="178" cy="14" r="3" fill="#9E1B32" />
      <circle cx="242" cy="14" r="3" fill="#9E1B32" />
      <path d="M196 18c6-10 10-12 14-14 4 2 8 4 14 14-7 2-21 2-28 0Z" fill="#C96A10" fillOpacity="0.22" stroke="#8B1D24" strokeWidth="1.4" />
      <circle cx="210" cy="13" r="4" fill="#F59E0B" stroke="#8B1D24" strokeWidth="1.1" />
    </svg>
  );
}
