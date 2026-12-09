"use client";

import React, { useState } from "react";
import Link from "next/link";
import { computePersonChart } from "@justshadi/kundli";

const HOUSES = [
  { n: 1, x: 140, y: 72 },
  { n: 2, x: 80, y: 40 },
  { n: 3, x: 38, y: 72 },
  { n: 4, x: 80, y: 140 },
  { n: 5, x: 38, y: 208 },
  { n: 6, x: 80, y: 242 },
  { n: 7, x: 140, y: 208 },
  { n: 8, x: 200, y: 242 },
  { n: 9, x: 242, y: 208 },
  { n: 10, x: 200, y: 140 },
  { n: 11, x: 242, y: 72 },
  { n: 12, x: 200, y: 40 },
];

export default function FreeKundliPage() {
  const [name, setName] = useState("AaravTest");
  const [dob, setDob] = useState("1995-05-15");
  const [time, setTime] = useState("10:30");
  const [saveMsg, setSaveMsg] = useState("");

  const sample = computePersonChart({
    name,
    mode: "birth",
    dob,
    time,
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });

  async function saveToAccount() {
    setSaveMsg("");
    const res = await fetch("/api/kundli/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: `${name || "Janam Kundli"} (${dob})`,
        name: name || "Member",
        dob,
        time,
        place: "New Delhi, India",
        lat: 28.6139,
        lng: 77.209,
        tz: 5.5,
      }),
    });
    const j = (await res.json()) as { ok?: boolean; error?: string };
    setSaveMsg(j.ok ? "Horoscope saved inside your Account → Saved Kundlis!" : (j.error ?? "Sign in first to save horoscopes."));
  }

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Free Vedic Horoscope Tool</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-1">Interactive Janam Kundli</h1>
          <p className="text-sm sm:text-base text-ink-muted mt-1.5 max-w-2xl">
            Enter birth details below to compute live Sidereal Moon Rashi, Nakshatra Pada, Lagna Ascendant &amp; North-Indian Bhava chart.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-cream border border-gold/40 rounded-3xl p-6 shadow-card space-y-4 text-sm">
            <div>
              <label htmlFor="fk-name" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Name</label>
              <input id="fk-name" value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="fk-dob" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Birth Date</label>
              <input id="fk-dob" type="date" max={new Date().toISOString().slice(0, 10)} value={dob} onChange={(e) => setDob(e.target.value)} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="fk-time" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Birth Time (IST)</label>
              <input id="fk-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <button
              type="button"
              onClick={saveToAccount}
              className="min-h-[44px] w-full py-2.5 rounded-full border border-maroon/25 bg-white text-maroon-deep text-xs font-bold hover:border-gold"
            >
              Save to My Horoscopes
            </button>
            {saveMsg && <div className="text-xs font-semibold text-maroon-deep bg-white p-2.5 rounded-xl border border-gold/40">{saveMsg}</div>}
            <Link href="/kundli-matching" className="min-h-[46px] w-full py-3 rounded-full bg-maroon-deep text-ivory text-xs font-bold flex items-center justify-center hover:bg-maroon">
              Compare Two Charts (36-Guna Match) →
            </Link>
          </div>

          <div className="lg:col-span-7 bg-maroon-deep jali text-ivory rounded-3xl p-6 sm:p-8 shadow-lift space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white/10 border border-gold/30">
                <div className="text-gold-soft font-bold uppercase text-[10px]">Moon Rashi</div>
                <div className="font-serif text-xl font-bold mt-0.5">{sample.rashi.en}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-gold/30">
                <div className="text-gold-soft font-bold uppercase text-[10px]">Nakshatra</div>
                <div className="font-serif text-xl font-bold mt-0.5">{sample.nakshatra.en} ({sample.charan})</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-gold/30">
                <div className="text-gold-soft font-bold uppercase text-[10px]">Ascendant (Lagna)</div>
                <div className="font-serif text-xl font-bold mt-0.5">{sample.lagna.en}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-gold/30">
                <div className="text-gold-soft font-bold uppercase text-[10px]">Mars House</div>
                <div className="font-serif text-xl font-bold mt-0.5">House {sample.marsHouse}</div>
              </div>
            </div>

            {/* Clean North-Indian Diamond Chart SVG */}
            <div className="bg-cream text-maroon-deep rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-6">
              <svg
                role="img"
                aria-label="North Indian Janam Kundli chart"
                viewBox="0 0 280 280"
                className="w-56 h-56 shrink-0 border-2 border-gold rounded-xl bg-ivory"
              >
                <line x1="0" y1="0" x2="280" y2="280" stroke="#8C5E14" strokeWidth="1.5" />
                <line x1="280" y1="0" x2="0" y2="280" stroke="#8C5E14" strokeWidth="1.5" />
                <polygon points="140,0 280,140 140,280 0,140" fill="none" stroke="#4A0E1C" strokeWidth="2" />
                {HOUSES.map((h) => {
                  const hasMars = h.n === sample.marsHouse;
                  return (
                    <g key={h.n}>
                      <text
                        x={h.x}
                        y={h.y}
                        textAnchor="middle"
                        className="text-[11px] font-bold"
                        fill={hasMars ? "#B91C1C" : "#59464B"}
                      >
                        {h.n === 1 ? "Lagna" : `H${h.n}`}
                        {hasMars ? " ♂" : ""}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="space-y-2 text-xs text-ink">
                <div className="font-serif text-xl font-bold text-maroon-deep">North-Indian Lagna Chart</div>
                <p className="text-ink-muted leading-relaxed">
                  <strong>Mars (Kuja):</strong> Placed in House {sample.marsHouse} ({sample.isManglik ? "Classical Manglik check triggers — review exceptions with Pt. Santosh Kumar Shastri" : "Non-Manglik placement"}).
                </p>
                <Link href="/manglik-dosha" className="inline-block font-bold text-gold-dark underline pt-1">
                  Check Manglik Exceptions →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
