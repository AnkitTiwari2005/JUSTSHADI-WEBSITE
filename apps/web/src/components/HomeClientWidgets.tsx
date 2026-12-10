"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { ChevronDown, Search, Heart, Smartphone, X } from "lucide-react";
import { TOP_GOTRAS, MATRIMONY_DIRECTORIES } from "@justshadi/shared";
import type { PublicProfileCardDTO } from "@/lib/demo-profiles";
import { ProfileCard } from "@/components/ProfileCard";
import { MagnetWrapper } from "@/components/ReactBitsMotion";
import {
  BlueShieldHeritageBadge,
  CompatibilityFitArc,
  VedicMandalaMedallion,
} from "@/components/BespokeSvgElements";

export function QuickHeroSearch() {
  const router = useRouter();
  const [gender, setGender] = useState<"bride" | "groom">("bride");
  const [ageMin, setAgeMin] = useState(21);
  const [ageMax, setAgeMax] = useState(30);
  const [community, setCommunity] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");

  function onGenderSwitch(nextGender: "bride" | "groom") {
    setGender(nextGender);
    if (nextGender === "groom" && ageMin < 21) setAgeMin(21);
    setError("");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const minAgeAllowed = gender === "groom" ? 21 : 18;
    if (ageMin < minAgeAllowed) {
      setError(`Minimum legal age for a ${gender} is ${minAgeAllowed}.`);
      return;
    }
    if (ageMin > ageMax) {
      setError("From age cannot be greater than To age.");
      return;
    }
    const qs = new URLSearchParams({
      g: gender,
      ageMin: String(ageMin),
      ageMax: String(ageMax),
    });
    if (community) qs.set("community", community);
    if (city) qs.set("city", city);
    router.push(`/search?${qs.toString()}`);
  }

  return (
    <search aria-label="Quick partner finder">
      <form
        onSubmit={onSubmit}
        data-testid="hero-quick-search"
        className="bg-cream border border-gold/45 rounded-2xl sm:rounded-3xl p-3.5 sm:px-5 sm:py-4 shadow-lift space-y-2.5"
      >
        <div className="flex flex-col lg:flex-row lg:items-end gap-3 lg:gap-4">
          {/* Gender Toggle Group with spring layoutId capsule */}
          <fieldset className="lg:border-r lg:border-maroon/12 lg:pr-4 shrink-0">
            <legend className="text-[10px] font-bold uppercase tracking-widest text-gold-dark mb-1">
              Looking for a
            </legend>
            <div className="inline-flex rounded-full bg-ivory-deep p-1 border border-maroon/10 text-xs font-bold relative">
              {(["bride", "groom"] as const).map((g) => {
                const active = gender === g;
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onGenderSwitch(g)}
                    className={`relative min-h-[38px] px-4 py-1.5 rounded-full capitalize transition-colors ${
                      active ? "text-ivory" : "text-ink-muted hover:text-maroon"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="heroGenderPill"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-maroon-deep shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{g}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Compact Filter Dropdown Grid */}
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
            <div>
              <label htmlFor="hs-amin" className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                Age from ({gender === "groom" ? "21+" : "18+"})
              </label>
              <select
                id="hs-amin"
                value={ageMin}
                onChange={(e) => setAgeMin(Number(e.target.value))}
                className="w-full min-h-[42px] py-2 rounded-xl border border-maroon/20 bg-white px-3 text-ink font-medium"
              >
                {Array.from({ length: 43 }, (_, i) => i + (gender === "groom" ? 21 : 18)).map((a) => (
                  <option key={a} value={a}>{a} yrs</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="hs-amax" className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                Age to
              </label>
              <select
                id="hs-amax"
                value={ageMax}
                onChange={(e) => setAgeMax(Number(e.target.value))}
                className="w-full min-h-[42px] py-2 rounded-xl border border-maroon/20 bg-white px-3 text-ink font-medium"
              >
                {Array.from({ length: 50 }, (_, i) => i + 20).map((a) => (
                  <option key={a} value={a}>{a} yrs</option>
                ))}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="hs-comm" className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                Community
              </label>
              <select
                id="hs-comm"
                value={community}
                onChange={(e) => setCommunity(e.target.value)}
                className="w-full min-h-[42px] py-2 rounded-xl border border-maroon/20 bg-white px-3 text-ink font-medium"
              >
                <option value="">Any community</option>
                <option value="agarwal">Agarwal / Aggarwal</option>
                <option value="jain">Jain</option>
                <option value="baniya">Baniya / Vaishya</option>
                <option value="brahmin">Brahmin</option>
                <option value="punjabi">Punjabi / Khatri / Arora</option>
                <option value="rajput">Rajput / Kshatriya</option>
                <option value="kayastha">Kayastha</option>
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="hs-city" className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                City / NCR
              </label>
              <select
                id="hs-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[42px] py-2 rounded-xl border border-maroon/20 bg-white px-3 text-ink font-medium"
              >
                <option value="">Any city</option>
                <option value="delhi-ncr">Delhi NCR</option>
                <option value="new-delhi">New Delhi</option>
                <option value="gurugram">Gurugram</option>
                <option value="noida">Noida</option>
                <option value="faridabad">Faridabad</option>
                <option value="mumbai">Mumbai</option>
                <option value="bengaluru">Bengaluru</option>
                <option value="jaipur">Jaipur</option>
              </select>
            </div>
          </div>

          <MagnetWrapper strength={4} className="lg:shrink-0">
            <button
              type="submit"
              className="btn-shimmer w-full min-h-[44px] px-6 py-2.5 rounded-xl bg-maroon-deep text-ivory font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-maroon transition-colors shadow-sm whitespace-nowrap"
            >
              <Search className="w-4 h-4 text-gold-soft" /> Show Verified Matches →
            </button>
          </MagnetWrapper>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span>Member IDs, surnames &amp; employer names stay family-gated until mutual consent.</span>
          {error && (
            <span role="alert" className="font-bold text-red-700">
              {error}
            </span>
          )}
        </div>
      </form>
    </search>
  );
}

export function FeaturedProfilesSection({
  profiles,
  signedIn = false,
}: {
  profiles: PublicProfileCardDTO[];
  signedIn?: boolean;
}) {
  const [tab, setTab] = useState<"all" | "bride" | "groom">("all");
  const [shortlisted, setShortlisted] = useState<string[]>([]);
  const [liveNote, setLiveNote] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("js_shortlist");
      if (raw) setShortlisted(JSON.parse(raw) as string[]);
    } catch {}
  }, []);

  function toggleFav(id: string) {
    setShortlisted((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem("js_shortlist", JSON.stringify(next));
      } catch {}
      setLiveNote(exists ? "Removed from guest shortlist." : `Saved to guest shortlist (${next.length} saved).`);
      return next;
    });
  }

  const visible = profiles.filter((p) => tab === "all" || p.gender === tab);

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Curated for Families</span>
          <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-maroon-deep mt-1">
            Featured Verified Profiles
          </h2>
          <p className="editorial-prose text-sm text-ink-muted mt-1.5 max-w-[64ch]">
            Illustrative preview profiles showing our watermark safeguards, Blue-Shield checks, Gotra clarity &amp; 6-Matrix fit.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {shortlisted.length > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gold/20 border border-gold/40 text-maroon-deep text-xs font-bold tabular-nums">
              <Heart className="w-3.5 h-3.5 fill-current text-maroon-deep" /> {shortlisted.length} Saved
            </span>
          )}
          <div className="inline-flex p-1 rounded-full bg-ivory-deep border border-maroon/12">
            {(["all", "bride", "groom"] as const).map((t) => {
              const active = tab === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTab(t)}
                  className={`relative min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold capitalize transition-colors ${
                    active ? "text-ivory" : "text-ink-muted hover:text-maroon"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="featuredTabPill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-maroon-deep shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{t === "all" ? "All Curated" : `${t}s`}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {liveNote && (
        <p role="status" aria-live="polite" className="sr-only">
          {liveNote}
        </p>
      )}

      <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {visible.map((p) => (
            <motion.div
              key={p.userId}
              layout
              initial={{ opacity: 0.7, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25 }}
            >
              <ProfileCard
                profile={p}
                signedIn={signedIn}
                isShortlisted={shortlisted.includes(p.userId)}
                onToggleShortlist={toggleFav}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

const DIRECTORY_TABS = [
  { key: "community", label: "Communities & Castes" },
  { key: "location", label: "NCR & States" },
  { key: "profession", label: "Professions" },
  { key: "nri", label: "NRI & Special" },
] as const;

export function GotraInteractiveFinder() {
  const [selectedGotra, setSelectedGotra] = useState("Garg");
  const [dirTab, setDirTab] = useState<(typeof DIRECTORY_TABS)[number]["key"]>("community");

  const tabItems = MATRIMONY_DIRECTORIES.filter((d) => {
    if (d.isHub) return false;
    if (dirTab === "community") return d.group === "community" || d.group === "religion" || d.group === "language";
    if (dirTab === "location") return d.group === "state";
    if (dirTab === "profession") return d.group === "profession";
    return d.group === "nri" || d.group === "special";
  });

  return (
    <div className="space-y-8">
      {/* Interactive Gotra Safety Ledger */}
      <div className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="font-dev text-xs font-bold uppercase tracking-widest text-gold-dark">गोत्र · Vedic Family Tradition</span>
            <h3 className="editorial-heading font-serif text-2xl sm:text-3xl font-semibold text-maroon-deep mt-1">
              Gotra-Aware Exclusion Finder
            </h3>
            <p className="editorial-prose text-sm text-ink-muted mt-2 leading-relaxed">
              Select your Gotra below to automatically exclude same-gotra (plus optional Maternal Mama &amp; Grandmother Gotras) across Search and Swipe decks.
            </p>
            <div className="mt-4 flex balance-wrap gap-2">
              {TOP_GOTRAS.slice(0, 12).map((g) => (
                <motion.button
                  key={g}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-pressed={selectedGotra === g}
                  onClick={() => setSelectedGotra(g)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    selectedGotra === g
                      ? "bg-maroon-deep text-ivory border-maroon-deep shadow-sm"
                      : "bg-ivory text-ink border-maroon/15 hover:border-gold"
                  }`}
                >
                  {g}
                </motion.button>
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden bg-ivory-deep border border-gold/45 rounded-2xl p-6 min-w-[265px] space-y-3">
            <VedicMandalaMedallion
              className="pointer-events-none select-none absolute -top-12 -right-12 w-40 h-40 opacity-[0.1]"
            />
            <div className="relative z-10 text-[11px] uppercase tracking-wider font-bold text-gold-dark">Active Exclusion Rule</div>
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedGotra}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 font-serif text-2xl font-bold text-maroon-deep"
              >
                {selectedGotra} Matches Hidden
              </motion.div>
            </AnimatePresence>
            <p className="relative z-10 text-xs text-ink-muted">Enforced server-side across Search, Daily Swipe Stack &amp; Curated Shortlists.</p>
            <Link
              href={`/search?excludeOwnGotra=true&gotra=${encodeURIComponent(selectedGotra)}`}
              className="relative z-10 btn-shimmer min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-maroon-deep text-ivory text-center text-xs font-bold hover:bg-maroon transition-colors flex items-center justify-center"
            >
              Search Excluding {selectedGotra} →
            </Link>
          </div>
        </div>
      </div>

      {/* Tabbed 86 Directory Explorer */}
      <div className="bg-cream border border-maroon/12 rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-maroon/10 pb-4">
          <div role="tablist" aria-label="Matrimony portal categories" className="inline-flex flex-wrap gap-1.5 bg-ivory-deep p-1.5 rounded-2xl border border-maroon/10">
            {DIRECTORY_TABS.map((t) => {
              const active = dirTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDirTab(t.key)}
                  className={`relative min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    active ? "text-ivory" : "text-ink-muted hover:text-maroon"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="dirTabPill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-maroon-deep shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>
          <Link href="/matrimony" className="text-xs font-bold text-maroon-deep underline decoration-gold shrink-0">
            Explore All {MATRIMONY_DIRECTORIES.length} Directories →
          </Link>
        </div>

        <motion.div
          key={dirTab}
          initial={{ opacity: 0.65, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs font-semibold"
        >
          {tabItems.slice(0, 18).map((item) => (
            <Link
              key={item.path}
              href={item.path}
              className="group min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-ivory border border-maroon/10 text-maroon-deep hover:border-gold hover:bg-ivory-deep transition-colors flex items-center justify-between gap-1"
            >
              <span className="truncate">{item.label.replace(" Matrimony", "")}</span>
              <span className="text-gold-dark shrink-0 transition-transform duration-200 group-hover:translate-x-1">→</span>
            </Link>
          ))}
        </motion.div>
      </div>
    </div>
  );
}

export function FaqAccordion({ faqs }: { faqs: { q: string; a: string }[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="divide-y divide-maroon/12 border-y border-maroon/12">
      {faqs.map((item, idx) => {
        const isOpen = openIdx === idx;
        const panelId = `faq-panel-${idx}`;
        return (
          <div key={item.q} className="py-4 sm:py-5">
            <h3 className="m-0">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left font-serif text-lg sm:text-xl font-semibold text-maroon-deep hover:text-gold-dark transition-colors"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-5 h-5 shrink-0 transition-transform duration-300 ${isOpen ? "rotate-180 text-gold-dark" : ""}`}
                />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={panelId}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="editorial-prose pt-2.5 text-sm text-ink-muted leading-relaxed pr-6 max-w-[70ch]">
                    {item.a}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

const APP_MINI_CARDS = [
  {
    initial: "A",
    name: "Anika G., 26",
    meta: "5'5\" · New Delhi · Gotra Cleared",
    gunas: 30,
    fitPct: 94,
    fit: "94% Fit",
  },
  {
    initial: "R",
    name: "Dr. Rashi M., 27",
    meta: "5'4\" · Gurugram · MD Medicine",
    gunas: 29,
    fitPct: 91,
    fit: "91% Fit",
  },
  {
    initial: "N",
    name: "Niharika J., 26",
    meta: "5'6\" · Jaipur · Pure Veg · Jain",
    gunas: 28,
    fitPct: 89,
    fit: "89% Fit",
  },
] as const;

export function PocketCompanionPreview() {
  const [idx, setIdx] = useState(0);
  const [actionMsg, setActionMsg] = useState("Ready · Family Mode Co-Synced");
  const current = APP_MINI_CARDS[idx % APP_MINI_CARDS.length] ?? APP_MINI_CARDS[0];

  function act(kind: "pass" | "shortlist") {
    setActionMsg(
      kind === "shortlist"
        ? `Shortlisted ${current.name.split(",")[0]} · Parent alerted`
        : `Next profile loaded cleanly`
    );
    setIdx((prev) => (prev + 1) % APP_MINI_CARDS.length);
  }

  return (
    <div className="rounded-3xl bg-maroon-deep text-ivory p-4 sm:p-5 border border-gold/40 shadow-lift flex flex-col sm:flex-row items-center gap-4">
      <div className="w-[186px] shrink-0 rounded-[26px] bg-ivory text-ink border-[3px] border-gold/65 p-2.5 shadow-card">
        <div className="flex items-center justify-between px-1 pb-2 text-[9px] font-bold uppercase tracking-wider text-maroon-deep">
          <span>JustShadi App</span>
          <span className="inline-flex items-center gap-1 text-gold-dark">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> Live
          </span>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={current.name}
            initial={{ opacity: 0.5, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.4, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="space-y-2 rounded-2xl bg-cream border border-gold/35 p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="w-9 h-9 rounded-full bg-maroon-deep text-gold-soft border border-gold/60 flex items-center justify-center font-serif font-bold text-sm shrink-0">
                {current.initial}
              </div>
              <CompatibilityFitArc value={current.fitPct} max={100} label="Fit" size={44} />
            </div>
            <div>
              <div className="flex items-center justify-between gap-1">
                <span className="font-serif text-xs font-bold text-maroon-deep truncate">{current.name}</span>
                <BlueShieldHeritageBadge size={12} />
              </div>
              <div className="text-[9px] text-ink-muted truncate mt-0.5">{current.meta}</div>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-maroon/10 text-[9px] font-semibold text-maroon-deep">
              <span>Ashtakoot</span>
              <span className="tabular-nums text-gold-dark">{current.gunas} / 36</span>
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="mt-2.5 flex items-center justify-between gap-1.5 px-0.5">
          <button
            type="button"
            aria-label="Preview pass action on app"
            onClick={() => act("pass")}
            className="w-8 h-8 rounded-full border border-maroon/20 bg-cream text-maroon-deep flex items-center justify-center hover:border-gold active:scale-90 transition-all"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 py-0.5 rounded-full bg-ivory-deep border border-gold/40 text-[9px] font-bold text-maroon-deep tabular-nums">
            {current.fit}
          </span>
          <button
            type="button"
            aria-label="Preview shortlist action on app"
            onClick={() => act("shortlist")}
            className="w-8 h-8 rounded-full bg-maroon-deep text-gold-soft flex items-center justify-center hover:bg-maroon active:scale-90 transition-all"
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 text-xs">
        <div className="inline-flex items-center gap-2 font-bold text-gold-soft">
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Android (.aab) &amp; iOS (.ipa) Companion Apps</span>
        </div>
        <p className="text-ivory/85 leading-relaxed">
          Swipe decks, real-time Push alerts, shared Family Mode shortlists &amp; one-tap WhatsApp Biodata PDF export.
        </p>
        <div className="inline-block px-3 py-1 rounded-full bg-white/10 border border-gold/30 text-[11px] font-medium text-gold-soft">
          {actionMsg}
        </div>
      </div>
    </div>
  );
}
