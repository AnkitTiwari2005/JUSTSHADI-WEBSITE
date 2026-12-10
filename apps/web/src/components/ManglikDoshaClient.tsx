"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { computePersonChart } from "@justshadi/kundli";
import { CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";

const CITIES = [
  { label: "New Delhi / NCR (IST)", lat: 28.6139, lng: 77.209, tz: 5.5 },
  { label: "Mumbai, Maharashtra (IST)", lat: 19.076, lng: 72.8777, tz: 5.5 },
  { label: "Bengaluru, Karnataka (IST)", lat: 12.9716, lng: 77.5946, tz: 5.5 },
  { label: "Jaipur, Rajasthan (IST)", lat: 26.9124, lng: 75.7873, tz: 5.5 },
  { label: "London, UK (GMT)", lat: 51.5072, lng: -0.1276, tz: 0 },
  { label: "New York, USA (EST)", lat: 40.7128, lng: -74.006, tz: -5 },
] as const;

export function ManglikDoshaClient() {
  const [dob, setDob] = useState("1994-11-12");
  const [time, setTime] = useState("18:45");
  const [cityIdx, setCityIdx] = useState(0);
  const city = CITIES[cityIdx] ?? CITIES[0];

  const computed = useMemo(() => {
    try {
      const chart = computePersonChart({
        name: "Check",
        mode: "birth",
        dob,
        time,
        lat: city.lat,
        lng: city.lng,
        tzOffsetHours: city.tz,
      });
      return { chart, error: "" };
    } catch (err) {
      return { chart: null, error: err instanceof Error ? err.message : "Enter a valid birth date and time." };
    }
  }, [dob, time, city]);

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Vedic Astrological Clarity</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-1">Interactive Manglik Dosha Checker</h1>
          <p className="text-sm sm:text-base text-ink-muted mt-1.5 max-w-2xl leading-relaxed">
            Manglik (Kuja) placement occurs when Mars occupies houses 1, 2, 4, 7, 8, or 12—yet traditional Parashari texts recognise natural cancellations without fear or superstition.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-5 bg-cream border border-gold/40 rounded-3xl p-6 shadow-card space-y-4 text-sm">
            <div>
              <label htmlFor="md-dob" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Birth Date</label>
              <input id="md-dob" type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={dob} onChange={(e) => setDob(e.target.value)} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="md-time" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Birth Time (Local 24h)</label>
              <input id="md-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="md-city" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Birth City / Timezone</label>
              <select id="md-city" value={cityIdx} onChange={(e) => setCityIdx(Number(e.target.value))} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white text-xs">
                {CITIES.map((c, idx) => (
                  <option key={c.label} value={idx}>{c.label}</option>
                ))}
              </select>
            </div>
            {computed.error ? (
              <p role="alert" className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">{computed.error}</p>
            ) : computed.chart ? (
              <div className="p-3.5 rounded-2xl bg-ivory border border-maroon/10 text-xs text-ink-muted space-y-1">
                <div><strong>Moon Rashi:</strong> {computed.chart.rashi.en}</div>
                <div><strong>Nakshatra:</strong> {computed.chart.nakshatra.en} ({computed.chart.charan})</div>
                <div><strong>Ascendant:</strong> {computed.chart.lagna.en}</div>
              </div>
            ) : null}
          </div>

          <div className="md:col-span-7 space-y-5">
            {computed.chart && (
              <div
                className={`rounded-3xl p-6 sm:p-8 border shadow-card ${
                  computed.chart.isManglik ? "bg-maroon-deep text-ivory border-gold" : "bg-cream text-maroon-deep border-emerald-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  {computed.chart.isManglik ? (
                    <AlertTriangle className="w-7 h-7 text-gold-soft shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className={`text-xs font-bold uppercase tracking-wider ${computed.chart.isManglik ? "text-gold-soft" : "text-emerald-700"}`}>
                      Mars placed in Bhava (House) {computed.chart.marsHouse}
                    </div>
                    <h2 className="font-serif text-3xl font-bold mt-1">
                      {computed.chart.isManglik
                        ? computed.chart.manglikCancelled
                          ? "Manglik Placement (Natural Cancellation Active)"
                          : "Manglik Placement Detected"
                        : "Non-Manglik Chart"}
                    </h2>
                    <p className={`text-sm mt-2 leading-relaxed ${computed.chart.isManglik ? "text-ivory/85" : "text-ink-muted"}`}>
                      {computed.chart.isManglik
                        ? "Mars occupies a Manglik house from Ascendant. Classical cancellation rules (such as Mars in own/exalted sign or mutual Manglik partner matching) frequently neutralise this safely."
                        : "Mars does not sit in houses 1, 2, 4, 7, 8, or 12 from Lagna. Compatible seamlessly with Non-Manglik and exempted charts."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-cream border border-maroon/12 rounded-3xl p-6 space-y-3 text-xs text-ink-muted">
              <div className="font-bold text-maroon-deep flex items-center gap-1.5 text-sm">
                <ShieldCheck className="w-4 h-4 text-gold-dark" /> Next Recommended Steps
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/kundli-matching" className="min-h-[42px] px-5 py-2 rounded-full bg-maroon-deep text-ivory font-bold inline-flex items-center">
                  Compare 36-Guna Match →
                </Link>
                <Link href="/matrimony/special/manglik" className="min-h-[42px] px-5 py-2 rounded-full border border-maroon/20 text-maroon-deep font-bold inline-flex items-center">
                  Browse Manglik Matches →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
