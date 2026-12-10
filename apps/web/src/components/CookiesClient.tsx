"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, SlidersHorizontal } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export function CookiesClient() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState(true);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    try {
      const pref = window.localStorage.getItem("js_cookie_pref");
      setAnalytics(pref !== "necessary");
    } catch {}
  }, []);

  function save(enableAnalytics: boolean) {
    const val = enableAnalytics ? "all" : "necessary";
    setAnalytics(enableAnalytics);
    try {
      window.localStorage.setItem("js_cookie_pref", val);
      window.dispatchEvent(new CustomEvent("justshadi:cookie-pref", { detail: val }));
    } catch {}
    const msg = enableAnalytics
      ? "Saved: Necessary + Performance Telemetry enabled."
      : "Saved: Strictly Necessary Session Cookies only.";
    setSavedMsg(msg);
    toast.success(msg);
  }

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
        <span className="text-xs font-bold uppercase tracking-widest text-gold-dark inline-flex items-center gap-1.5">
          <SlidersHorizontal className="w-4 h-4" /> Consent Controls
        </span>
        <h1 className="font-serif text-4xl font-bold text-maroon-deep">Cookie Notice &amp; Preferences</h1>

        <div className="bg-cream border border-gold/40 rounded-3xl p-7 space-y-5 shadow-card text-sm">
          <div className="p-4 rounded-2xl bg-white border border-maroon/10 flex items-center justify-between gap-4">
            <div>
              <strong className="text-maroon-deep block">Strictly Necessary Security &amp; Session Cookies</strong>
              <span className="text-xs text-ink-muted">HttpOnly login sessions (`js_session`), Family Mode toggle &amp; CSRF safety. Always active.</span>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold shrink-0">Always Active</span>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-maroon/10 flex items-center justify-between gap-4">
            <div>
              <strong className="text-maroon-deep block">Optional Speed &amp; Search Diagnostics</strong>
              <span className="text-xs text-ink-muted">First-party telemetry to improve page loading &amp; directory quality (no third-party ad networks).</span>
            </div>
            <input
              type="checkbox"
              aria-label="Toggle optional analytics cookies"
              checked={analytics}
              onChange={(e) => save(e.target.checked)}
              className="w-5 h-5 accent-maroon shrink-0"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick={() => save(false)} className="min-h-[42px] px-5 rounded-full border border-maroon/25 bg-white text-xs font-bold text-maroon-deep">
              Necessary Only
            </button>
            <button type="button" onClick={() => save(true)} className="min-h-[42px] px-5 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
              Accept &amp; Save Preferences
            </button>
          </div>

          {savedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> {savedMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
