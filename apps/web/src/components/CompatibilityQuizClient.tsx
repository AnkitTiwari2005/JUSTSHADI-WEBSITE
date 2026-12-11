"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/ToastProvider";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";

const QUESTIONS = [
  "1. Ideal weekend together: Quiet family brunch vs Exploring a new city?",
  "2. Family setup preference: Living with parents vs Independent home nearby?",
  "3. Financial planning style: Conservative savings-first vs Balanced lifestyle investing?",
  "4. Traditions & festivals: Observant of every ritual vs Modern selective celebrations?",
  "5. Career rhythm: Ambitious dual-career focus vs Slower family-centered pace?",
  "6. Conflict resolution: Talk it out immediately vs Cool down before speaking?",
];

export function CompatibilityQuizClient() {
  const { toast } = useToast();
  const [scores, setScores] = useState<number[]>([3, 3, 3, 3, 3, 3]);
  const [done, setDone] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const archetype = avg >= 3.8 ? "The Modern Heritage Builder" : avg >= 2.6 ? "The Balanced Harmonist" : "The Traditional Family Anchor";

  async function revealAndSave() {
    setDone(true);
    setSaveMsg("");
    try {
      window.localStorage.setItem("js_match_dna", JSON.stringify(scores));
    } catch {}
    try {
      const res = await fetch("/api/profile/match-dna", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vector: scores }),
      });
      if (res.ok) {
        const msg = "Saved directly to your JustShadi 6-Matrix profile!";
        setSaveMsg(msg);
        toast.success(msg);
      } else {
        const msg = "Saved locally — sign in or register free to bind this score permanently.";
        setSaveMsg(msg);
        toast.info(msg);
      }
    } catch {
      const msg = "Saved locally — reconnect or sign in to sync with your profile.";
      setSaveMsg(msg);
      toast.info(msg);
    }
  }

  return (
    <div className="py-12 bg-ivory min-h-[80vh]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
        <ToolsQuickSwitch currentPath="/compatibility-quiz" />

        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">6-Question Match DNA</span>
          <h1 className="font-serif text-4xl font-bold text-maroon-deep mt-1">Match DNA Compatibility Quiz</h1>
          <p className="text-sm text-ink-muted mt-1">
            Powers Matrix 6 compatibility scoring to rank matches aligned with your relationship style.
          </p>
        </div>

        <div className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 space-y-6">
          {QUESTIONS.map((q, idx) => (
            <div key={q} className="space-y-2 border-b border-maroon/10 pb-4 last:border-none">
              <div className="font-medium text-sm text-maroon-deep">{q}</div>
              <input
                type="range"
                aria-label={q}
                min={1}
                max={5}
                value={scores[idx]}
                onChange={(e) => {
                  const next = [...scores];
                  next[idx] = Number(e.target.value);
                  setScores(next);
                }}
                className="w-full accent-maroon"
              />
              <div className="flex justify-between text-[11px] text-ink-muted">
                <span>Traditional / Steady (1)</span>
                <span>Score: {scores[idx]}</span>
                <span>Modern / Adventurous (5)</span>
              </div>
            </div>
          ))}

          <button type="button" onClick={revealAndSave} className="w-full py-3.5 rounded-xl bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors">
            Reveal My Match DNA Archetype →
          </button>

          {done && (
            <div className="p-5 rounded-2xl bg-maroon-deep text-ivory space-y-2">
              <div className="text-xs text-gold-soft uppercase tracking-wider font-bold">Your Archetype</div>
              <div className="font-serif text-2xl font-bold">{archetype}</div>
              <p className="text-xs text-ivory/80">
                {saveMsg || "Powers Matrix 6 compatibility scoring for your matches."}
              </p>
              <Link href="/app" className="inline-block mt-2 px-4 py-2 rounded-full bg-gold text-maroon-deep text-xs font-bold">
                View Matches Ranked With This DNA →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
