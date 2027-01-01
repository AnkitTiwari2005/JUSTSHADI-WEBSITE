"use client";

import React from "react";
import { useLanguage } from "@/components/LanguageContext";

/**
 * Lightweight inline translator for Server Components that keeps SSR markup static/CDN-cacheable
 * and flips to Hindi instantaneously on client language toggle without layout jitter.
 */
export function Bi({
  en,
  hi,
  hiClassName,
}: {
  en: React.ReactNode;
  hi: React.ReactNode;
  hiClassName?: string;
}) {
  const { lang } = useLanguage();
  if (lang === "hi") {
    return hiClassName ? <span className={hiClassName}>{hi}</span> : <>{hi}</>;
  }
  return <>{en}</>;
}

/**
 * Hook returning `(en, hi) => ...` for concise client component translations.
 */
export function useBi() {
  const { lang } = useLanguage();
  return <T = string>(en: T, hi: T): T => (lang === "hi" ? hi : en);
}
