"use client";

import React, { useId, useMemo, useState } from "react";

interface SeriesPoint {
  d: string;
  members: number;
  leads: number;
  bookings: number;
}

export function StudioMiniCharts({ series }: { series: SeriesPoint[] }) {
  const uid = useId().replace(/:/g, "");
  const gradMembersId = `js-m-grad-${uid}`;
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Memoised so the derived values below are not recomputed on every render when the series is empty.
  const safeSeries = useMemo<SeriesPoint[]>(
    () => (series.length ? series : [{ d: new Date().toISOString().slice(0, 10), members: 0, leads: 0, bookings: 0 }]),
    [series]
  );
  const maxVal = useMemo(() => {
    let m = 4;
    for (const p of safeSeries) {
      m = Math.max(m, p.members, p.leads, p.bookings);
    }
    return m;
  }, [safeSeries]);

  const W = 680;
  const H = 200;
  const padL = 32;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const toX = (idx: number) =>
    safeSeries.length <= 1 ? padL + innerW / 2 : padL + (idx / (safeSeries.length - 1)) * innerW;
  const toY = (val: number) => padT + innerH - (val / maxVal) * innerH;

  const buildPath = (key: "members" | "leads" | "bookings") =>
    safeSeries
      .map((p, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(p[key]).toFixed(1)}`)
      .join(" ");

  const membersArea = `${buildPath("members")} L${toX(safeSeries.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${toX(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const totals = useMemo(
    () =>
      safeSeries.reduce(
        (acc, p) => ({
          members: acc.members + p.members,
          leads: acc.leads + p.leads,
          bookings: acc.bookings + p.bookings,
        }),
        { members: 0, leads: 0, bookings: 0 }
      ),
    [safeSeries]
  );

  const activeIdx = hoverIdx !== null && safeSeries[hoverIdx] ? hoverIdx : safeSeries.length - 1;
  const active = safeSeries[activeIdx]!;

  return (
    <div className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5612]">30-Day Rohini Activity Pulse</p>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-maroon-deep">
            Registrations, Leads & Pandit Consultations
          </h3>
        </div>
        <div className="flex flex-wrap gap-3 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-semibold text-maroon-deep">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2D0812]" aria-hidden="true" />
            Profiles ({totals.members})
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#7A5612]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C8963E]" aria-hidden="true" />
            Leads ({totals.leads})
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E6A52]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1E6A52]" aria-hidden="true" />
            Consults ({totals.bookings})
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-48 overflow-visible"
          role="img"
          aria-label="30-day activity line chart showing new profiles, leads, and bookings"
        >
          <title>30-Day Studio Activity Metrics</title>
          <defs>
            <linearGradient id={gradMembersId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2D0812" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#2D0812" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio) => {
            const y = padT + innerH * (1 - ratio);
            const val = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#2D0812" strokeOpacity="0.1" strokeDasharray="3 4" />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#5A444B" className="tabular-nums">
                  {val}
                </text>
              </g>
            );
          })}

          <path d={membersArea} fill={`url(#${gradMembersId})`} />
          <path d={buildPath("members")} fill="none" stroke="#2D0812" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          <path d={buildPath("leads")} fill="none" stroke="#C8963E" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="4 3" />
          <path d={buildPath("bookings")} fill="none" stroke="#1E6A52" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

          <line
            x1={toX(activeIdx)}
            y1={padT}
            x2={toX(activeIdx)}
            y2={padT + innerH}
            stroke="#9A6E1C"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <circle cx={toX(activeIdx)} cy={toY(active.members)} r="4" fill="#2D0812" stroke="#FAF6EF" strokeWidth="1.5" />
          <circle cx={toX(activeIdx)} cy={toY(active.leads)} r="3.5" fill="#C8963E" stroke="#FAF6EF" strokeWidth="1.5" />
          <circle cx={toX(activeIdx)} cy={toY(active.bookings)} r="3.5" fill="#1E6A52" stroke="#FAF6EF" strokeWidth="1.5" />

          {safeSeries.map((pt, i) => {
            const bandW = innerW / Math.max(1, safeSeries.length);
            const showDate = i === 0 || i === Math.floor(safeSeries.length / 2) || i === safeSeries.length - 1;
            return (
              <g key={pt.d}>
                {showDate && (
                  <text x={toX(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="#5A444B" className="tabular-nums">
                    {pt.d.slice(5)}
                  </text>
                )}
                <rect
                  x={toX(i) - bandW / 2}
                  y={padT}
                  width={bandW}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onFocus={() => setHoverIdx(i)}
                  tabIndex={-1}
                />
              </g>
            );
          })}
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-ivory border border-maroon/12 tabular-nums">
          <span className="font-bold text-maroon-deep">IST Date: {active.d}</span>
          <div className="flex flex-wrap gap-4 text-[#4E3B41]">
            <span>
              New Profiles: <strong className="text-maroon-deep">{active.members}</strong>
            </span>
            <span>
              Enquiries: <strong className="text-[#7A5612]">{active.leads}</strong>
            </span>
            <span>
              Pandit Bookings: <strong className="text-[#1E6A52]">{active.bookings}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
