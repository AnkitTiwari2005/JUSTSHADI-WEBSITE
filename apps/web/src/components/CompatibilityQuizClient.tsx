"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/ToastProvider";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";

export function CompatibilityQuizClient() {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const qt = EXTRA_UI_DICT[lang].quiz;
  const [scores, setScores] = useState<number[]>([3, 3, 3, 3, 3, 3]);
  const [done, setDone] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const archetype = avg >= 3.8 ? qt.archetypes[0] : avg >= 2.6 ? qt.archetypes[1] : qt.archetypes[2];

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
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">{qt.kicker}</span>
          <h1 className="font-serif text-4xl font-bold text-maroon-deep mt-1">{qt.title}</h1>
          <p className="text-sm text-ink-muted mt-1">
            {qt.subtitle}
          </p>
        </div>

        <div className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 space-y-6">
          {qt.questions.map((q, idx) => (
            <div key={idx} className="space-y-2 border-b border-maroon/10 pb-4 last:border-none">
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
                <span>{qt.leftScale}</span>
                <span>{qt.scoreLabel}: {scores[idx]}</span>
                <span>{qt.rightScale}</span>
              </div>
            </div>
          ))}

          <button type="button" onClick={revealAndSave} className="w-full py-3.5 rounded-xl bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors">
            {qt.submit}
          </button>

          {done && (
            <div className="p-5 rounded-2xl bg-maroon-deep text-ivory space-y-2">
              <div className="text-xs text-gold-soft uppercase tracking-wider font-bold">{qt.resultKicker}</div>
              <div className="font-serif text-2xl font-bold">{archetype}</div>
              <p className="text-xs text-ivory/80">
                {saveMsg || qt.subtitle}
              </p>
              <Link href="/app" className="inline-block mt-2 px-4 py-2 rounded-full bg-gold text-maroon-deep text-xs font-bold">
                {qt.browseMatches}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
