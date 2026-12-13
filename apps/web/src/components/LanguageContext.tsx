"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type SiteLang = "en" | "hi";

const LANG_STORAGE_KEY = "justshadi_lang_v1";

interface LanguageContextValue {
  lang: SiteLang;
  setLang: (next: SiteLang) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
});

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

/**
 * Lightweight client-hydrated site language switcher (keeps SSR 100% CDN-cacheable).
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SiteLang>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "hi" || saved === "en") {
        setLangState(saved);
        document.documentElement.lang = saved === "hi" ? "hi-IN" : "en-IN";
      }
    } catch {}
  }, []);

  const setLang = useCallback((next: SiteLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
      document.documentElement.lang = next === "hi" ? "hi-IN" : "en-IN";
      window.dispatchEvent(new CustomEvent("justshadi:lang-change", { detail: next }));
    } catch {}
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "hi" : "en");
  }, [lang, setLang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}
