"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

const STORAGE_KEY = "js_cookie_pref";

function isAnalyticsAllowed(raw: string | null): boolean {
  // Consent must be opt-IN (DPDP / GDPR): until the visitor chooses, analytics stay off.
  if (raw === null) return false;
  if (raw === "necessary" || raw === "essential") return false;
  if (raw === "all" || raw === "analytics") return true;
  try {
    const parsed = JSON.parse(raw) as { analytics?: boolean; all?: boolean };
    if (typeof parsed.analytics === "boolean") return parsed.analytics;
    if (typeof parsed.all === "boolean") return parsed.all;
  } catch {
    // Unknown string defaults to disabled unless explicitly enabled
  }
  return false;
}

export function AnalyticsLoader({ gaIdOverride }: { gaIdOverride?: string | null }) {
  const candidate = (gaIdOverride ?? process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "").trim();
  const gaId = /^G-[A-Z0-9]{6,16}$/i.test(candidate) ? candidate : "";
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!gaId) return;

    const evaluate = (overridePref?: string | null) => {
      let raw: string | null = null;
      if (typeof overridePref === "string") {
        raw = overridePref;
      } else {
        try {
          raw = window.localStorage.getItem(STORAGE_KEY);
        } catch {
          raw = null;
        }
      }
      const allowed = isAnalyticsAllowed(raw);
      (window as unknown as Record<string, unknown>)[`ga-disable-${gaId}`] = !allowed;
      setEnabled(allowed);
    };

    evaluate();

    const onCookiePref = (evt: Event) => {
      const custom = evt as CustomEvent<unknown>;
      if (typeof custom.detail === "string") {
        evaluate(custom.detail);
      } else if (custom.detail && typeof custom.detail === "object") {
        evaluate(JSON.stringify(custom.detail));
      } else {
        evaluate();
      }
    };

    const onStorage = (evt: StorageEvent) => {
      if (evt.key === STORAGE_KEY) {
        evaluate(evt.newValue);
      }
    };

    window.addEventListener("justshadi:cookie-pref", onCookiePref);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("justshadi:cookie-pref", onCookiePref);
      window.removeEventListener("storage", onStorage);
    };
  }, [gaId]);

  // Set up the GA queue from code, not from an inline <script>, which a strict policy would refuse.
  useEffect(() => {
    if (!gaId || !enabled) return;
    const w = window as unknown as { dataLayer?: unknown[]; jsGaConfigured?: string };
    if (w.jsGaConfigured === gaId) return;
    w.jsGaConfigured = gaId;
    w.dataLayer = w.dataLayer || [];
    // gtag.js expects the `arguments` object itself on the queue, not an array of the values.
    const gtag: (...args: unknown[]) => void = function () {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    gtag("js", new Date());
    gtag("config", gaId, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
  }, [gaId, enabled]);

  if (!gaId || !enabled) return null;

  return <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`} strategy="afterInteractive" />;
}
