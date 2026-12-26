"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useLanguage } from "@/components/LanguageContext";
import { useShortlist } from "@/components/ShortlistContext";
import { SITE_DICTIONARY } from "@/lib/i18n";
import { BRAND_INFO } from "@justshadi/shared";
import { fetchClientSession } from "@/lib/client-session";
import {
  Menu,
  X,
  ShieldCheck,
  Search,
  Heart,
  Compass,
  User,
  ChevronDown,
  PhoneCall,
  LogOut,
} from "lucide-react";

const DIRECTORY_QUICK_GROUPS = [
  {
    title: "Communities & Faiths",
    links: [
      ["Agarwal", "/matrimony/community/agarwal"],
      ["Jain", "/matrimony/religion/jain"],
      ["Brahmin", "/matrimony/community/brahmin"],
      ["Punjabi / Khatri", "/matrimony/community/punjabi"],
      ["Baniya", "/matrimony/community/baniya"],
    ],
  },
  {
    title: "NCR, States & Professions",
    links: [
      ["Delhi NCR", "/matrimony/state/delhi-ncr"],
      ["Mumbai & Maharashtra", "/matrimony/state/maharashtra"],
      ["Doctors (MBBS/MD)", "/matrimony/profession/doctors"],
      ["IT & Software", "/matrimony/profession/it-software"],
      ["Chartered Accountants", "/matrimony/profession/ca-finance"],
    ],
  },
  {
    title: "NRI & Special",
    links: [
      ["USA & Canada NRI", "/matrimony/nri/usa"],
      ["Manglik Matches", "/matrimony/special/manglik"],
      ["Pure Vegetarian", "/matrimony/special/vegetarian"],
      ["JustShadi Elite", "/elite"],
      ["Browse All 86 Portals →", "/matrimony"],
    ],
  },
] as const;

const TOOLS_QUICK_GROUPS = [
  {
    title: "Vedic Horoscope & Kundli",
    links: [
      ["Free Janam Kundli", "D1/D9/D10 · 337 Bindus", "/free-kundli"],
      ["36-Guna Ashtakoot Match", "8-Koota & 10-Porutham", "/kundli-matching"],
      ["Manglik Dosha & Parihara", "Lagna, Moon & Venus check", "/manglik-dosha"],
      ["Pt. Santosh Kumar Shastri", "Manual Vedic desk consult", "/pandit-ji"],
    ],
  },
  {
    title: "Family & Wedding Planning",
    links: [
      ["Marriage Biodata Maker", "22-field PDF & auto-draft", "/biodata-maker"],
      ["Wedding Budget Planner", "10 categories & family split", "/wedding-budget"],
      ["Match DNA Quiz (6 Qs)", "Calibrate 6-Matrix fit", "/compatibility-quiz"],
      ["View All 7 Tools Suite →", "Complete free family studio", "/tools"],
    ],
  },
] as const;

const TOOL_ROUTES = [
  "/tools",
  "/kundli-matching",
  "/free-kundli",
  "/manglik-dosha",
  "/biodata-maker",
  "/wedding-budget",
  "/compatibility-quiz",
];

export function BrandLogoMark({ size = 40 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      aria-hidden="true"
      className="js-seal-sheen relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full drop-shadow-xs transition-transform duration-300 group-hover:scale-[1.04]"
    >
      <img
        src="/images/justshadi-logo.webp"
        alt=""
        width={size}
        height={size}
        className="h-full w-full object-contain"
        decoding="async"
      />
    </span>
  );
}

export function Navbar({ pricingBanner }: { pricingBanner?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang } = useLanguage();
  const banner = pricingBanner ?? "Concierge 011-41424098 · WhatsApp 92502 31375 · Blue-Shield ID Verified Profiles";
  // Members have already registered: leave out any part of the announcement that invites them to.
  const memberBanner =
    banner
      .split("·")
      .filter((part) => !/regist|sign ?up|join free|पंजीकरण/i.test(part))
      .join("·")
      .trim() || "Blue-Shield verified profiles";
  const nav = SITE_DICTIONARY[lang].nav;
  const { items: shortlistedItems, openDrawer: openShortlistDrawer } = useShortlist();
  const [megaOpen, setMegaOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState<{ firstName: string; role: string } | null>(null);
  const [deskOnlineNow, setDeskOnlineNow] = useState<boolean | null>(null);
  const megaRef = useRef<HTMLDivElement>(null);
  const megaBtnRef = useRef<HTMLButtonElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  const toolsBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);

  const toolsActive = TOOL_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  useEffect(() => {
    try {
      const istParts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kolkata",
        hour: "numeric",
        hour12: false,
      }).formatToParts(new Date());
      const hour = Number(istParts.find((p) => p.type === "hour")?.value ?? 12);
      // Same hours as BRAND_INFO.hoursIst and the bookable consultation slots: every day, 10 AM to 8 PM IST.
      setDeskOnlineNow(hour >= 10 && hour < 20);
    } catch {
      setDeskOnlineNow(null);
    }
  }, []);

  const isWorkspaceRoute = Boolean(pathname?.startsWith("/studio") || pathname?.startsWith("/admin"));
  const isStaffSession = Boolean(sessionUser && ["SUPER_ADMIN", "RM", "MODERATOR"].includes(sessionUser.role));

  useEffect(() => {
    setMegaOpen(false);
    setToolsOpen(false);
    drawerRef.current?.close();
    if (isWorkspaceRoute) return;
    let cancelled = false;
    const syncSession = () => {
      void fetchClientSession().then((j) => {
        if (cancelled) return;
        setSessionUser(j?.ok && j.signedIn && j.user ? { firstName: j.user.firstName, role: j.user.role } : null);
      });
    };
    syncSession();
    window.addEventListener("justshadi:auth-changed", syncSession);
    return () => {
      cancelled = true;
      window.removeEventListener("justshadi:auth-changed", syncSession);
    };
  }, [pathname, isWorkspaceRoute]);

  async function handleNavbarLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setSessionUser(null);
    closeDrawer();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("justshadi:auth-changed"));
    }
    router.refresh();
  }

  useEffect(() => {
    if (!megaOpen && !toolsOpen) return;
    function onPointerDown(e: PointerEvent) {
      if (megaOpen && megaRef.current && !megaRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
      }
      if (toolsOpen && toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (megaOpen) {
          setMegaOpen(false);
          megaBtnRef.current?.focus();
        }
        if (toolsOpen) {
          setToolsOpen(false);
          toolsBtnRef.current?.focus();
        }
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [megaOpen, toolsOpen]);

  function openDrawer() {
    drawerRef.current?.showModal();
  }

  function closeDrawer() {
    drawerRef.current?.close();
  }

  function handleDialogBackdropClick(e: React.PointerEvent<HTMLDialogElement>) {
    const dialog = e.currentTarget;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      dialog.close();
    }
  }

  if (isWorkspaceRoute) return null;

  return (
    <>
      {/* Top Heritage Utility Strip */}
      <div className="no-print print:hidden bg-maroon-deep text-ivory/90 text-xs border-b border-gold/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 truncate min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-gold shrink-0" />
            <span className="truncate">
              {memberBanner === banner ? (
                banner
              ) : (
                <>
                  <span data-guest-only>{banner}</span>
                  <span data-member-only>{memberBanner}</span>
                </>
              )}
            </span>
          </div>
          {/* Compact Mobile Language Switcher in Top Strip (zero header overflow at 360px) */}
          <div
            role="group"
            aria-label="Language"
            className="sm:hidden inline-flex items-center rounded-full bg-white/10 border border-gold/35 p-0.5 text-[11px] font-bold shrink-0"
          >
            {(["en", "hi"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={`min-w-[28px] px-2 py-0.5 rounded-full transition-colors ${
                  lang === code ? "bg-gold text-maroon-deep" : "text-ivory/90 hover:text-white"
                }`}
              >
                {code === "en" ? "EN" : "हिं"}
              </button>
            ))}
          </div>
          <div className="hidden md:flex items-center gap-4 shrink-0 text-xs">
            <span className="inline-flex items-center gap-1.5 text-ivory/85">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                {deskOnlineNow ? (
                  <>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                  </>
                ) : (
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-gold" />
                )}
              </span>
              {deskOnlineNow ? "Matchmakers online — Rohini Desk" : `Rohini Desk · ${BRAND_INFO.hoursIst}`}
            </span>
            <Link href="/elite" className="text-gold-soft font-semibold hover:underline py-0.5">
              JustShadi Elite →
            </Link>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 sticky-header-scroll bg-ivory/95 backdrop-blur-xl border-b border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-[60px] flex items-center justify-between gap-2 sm:gap-4 relative">
          <Link href="/" className="group flex items-center gap-2 sm:gap-2.5 shrink-0">
            <BrandLogoMark />
            <div className="leading-none">
              <div className="text-xl tracking-tight text-maroon-deep">
                <span className="font-sans font-extrabold">Just</span>
                <span className="font-serif italic font-bold text-gold-dark text-[1.4rem]">Shadi</span>
              </div>
              <div className="font-dev text-[11px] tracking-[0.16em] uppercase text-ink-muted mt-0.5 hidden xl:block">
                शुभ विवाह · Est. 2005
              </div>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-3.5 xl:gap-4 2xl:gap-5 text-[12.5px] xl:text-[13px] font-semibold text-ink whitespace-nowrap min-w-0">
            <Link
              href="/search"
              className={`relative py-2 shrink-0 transition-colors hover:text-maroon ${pathname === "/search" ? "text-maroon" : ""}`}
            >
              <span>{nav.search}</span>
              {pathname === "/search" && (
                <motion.span
                  layoutId="navActiveUnderline"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gold"
                />
              )}
            </Link>
            <Link
              href="/app/swipe"
              className={`relative py-2 transition-colors hover:text-maroon hidden xl:flex items-center gap-1.5 shrink-0 ${
                pathname === "/app/swipe" ? "text-maroon" : ""
              }`}
            >
              <Heart className="w-3.5 h-3.5 text-gold-dark" />
              <span>{nav.swipe}</span>
              {pathname === "/app/swipe" && (
                <motion.span
                  layoutId="navActiveUnderline"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gold"
                />
              )}
            </Link>

            {/* Accessible Directory Menu Trigger with Outside-Click & Esc */}
            <div ref={megaRef} className="relative shrink-0">
              <button
                ref={megaBtnRef}
                type="button"
                aria-expanded={megaOpen}
                aria-controls="matrimony-mega-menu"
                onClick={() => {
                  setToolsOpen(false);
                  setMegaOpen((o) => !o);
                }}
                className={`relative py-2 inline-flex items-center gap-1 shrink-0 whitespace-nowrap hover:text-maroon transition-colors ${
                  pathname.startsWith("/matrimony") ? "text-maroon" : ""
                }`}
              >
                <span className="2xl:hidden">{nav.directoriesShort}</span>
                <span className="hidden 2xl:inline">{nav.directories}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-gold-dark transition-transform ${megaOpen ? "rotate-180" : ""}`} />
                {pathname.startsWith("/matrimony") && (
                  <motion.span
                    layoutId="navActiveUnderline"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gold"
                  />
                )}
              </button>
              {megaOpen && (
                <div
                  id="matrimony-mega-menu"
                  className="absolute left-0 top-full mt-2 w-[620px] rounded-3xl bg-cream border border-gold/40 shadow-lift p-6 grid grid-cols-3 gap-5 z-50"
                >
                  {DIRECTORY_QUICK_GROUPS.map((grp) => (
                    <div key={grp.title} className="space-y-2.5">
                      <div className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">{grp.title}</div>
                      <ul className="space-y-1.5 text-xs">
                        {grp.links.map(([lbl, href]) => (
                          <li key={href}>
                            <Link
                              href={href}
                              onClick={() => setMegaOpen(false)}
                              className="block py-1 text-ink hover:text-maroon font-medium hover:underline decoration-gold"
                            >
                              {lbl}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Link
              href="/services"
              className={`relative py-2 shrink-0 hover:text-maroon transition-colors ${
                pathname === "/services" || pathname.startsWith("/services/") ? "text-maroon" : ""
              }`}
            >
              <span>{nav.services}</span>
              {(pathname === "/services" || pathname.startsWith("/services/")) && (
                <motion.span
                  layoutId="navActiveUnderline"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gold"
                />
              )}
            </Link>

            {/* Accessible Kundli & Tools Mega Menu Trigger */}
            <div ref={toolsRef} className="relative shrink-0">
              <button
                ref={toolsBtnRef}
                type="button"
                aria-expanded={toolsOpen}
                aria-controls="kundli-tools-menu"
                onClick={() => {
                  setMegaOpen(false);
                  setToolsOpen((o) => !o);
                }}
                className={`relative py-2 inline-flex items-center gap-1 shrink-0 whitespace-nowrap hover:text-maroon transition-colors ${
                  toolsActive ? "text-maroon" : ""
                }`}
              >
                <span>{nav.tools}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-gold-dark transition-transform ${toolsOpen ? "rotate-180" : ""}`} />
                {toolsActive && (
                  <motion.span
                    layoutId="navActiveUnderline"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gold"
                  />
                )}
              </button>
              {toolsOpen && (
                <div
                  id="kundli-tools-menu"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-[540px] rounded-3xl bg-cream border border-gold/40 shadow-lift p-5 z-50 space-y-4"
                >
                  <div className="grid grid-cols-2 gap-5">
                    {TOOLS_QUICK_GROUPS.map((grp) => (
                      <div key={grp.title} className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">{grp.title}</div>
                        <ul className="space-y-1">
                          {grp.links.map(([lbl, sub, href]) => (
                            <li key={href}>
                              <Link
                                href={href}
                                onClick={() => setToolsOpen(false)}
                                className="block rounded-xl px-2.5 py-1.5 hover:bg-ivory-deep/80 transition-colors group"
                              >
                                <div className="text-xs font-bold text-maroon-deep group-hover:text-maroon group-hover:underline decoration-gold">
                                  {lbl}
                                </div>
                                <div className="text-[11px] text-ink-muted">{sub}</div>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {([
              ["/pandit-ji", nav.pandit],
              ["/membership", nav.plans],
            ] as const).map(([href, label]) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`relative py-2 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap hover:text-maroon transition-colors ${active ? "text-maroon" : ""}`}
                >
                  {href === "/pandit-ji" && (
                    <img
                      src="/images/pandit-2.webp"
                      alt=""
                      width={24}
                      height={24}
                      className="w-5 h-5 xl:w-6 xl:h-6 rounded-full object-cover object-[50%_18%] border border-gold shrink-0"
                    />
                  )}
                  <span>{label}</span>
                  {active && (
                    <motion.span
                      layoutId="navActiveUnderline"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gold"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language toggle"
              className="hidden sm:inline-flex items-center rounded-full border border-maroon/15 bg-cream p-0.5 text-[11px] font-bold"
            >
              {(["en", "hi"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                  className={`min-h-[34px] px-2.5 rounded-full transition-colors ${
                    lang === code ? "bg-maroon-deep text-gold-soft shadow-xs" : "text-ink-muted hover:text-maroon-deep"
                  }`}
                >
                  {code === "en" ? "EN" : "हिं"}
                </button>
              ))}
            </div>
            {!isStaffSession && (
              <button
                type="button"
                onClick={openShortlistDrawer}
                aria-label={`Open saved shortlist drawer (${shortlistedItems.length} saved)`}
                className={`relative inline-flex items-center justify-center min-h-[40px] px-2.5 xl:px-3 rounded-full border transition-colors text-xs font-bold shrink-0 ${
                  shortlistedItems.length > 0
                    ? "bg-gold/20 border-gold text-maroon-deep hover:bg-gold/30"
                    : "bg-cream border-maroon/15 text-maroon-deep hover:border-gold"
                }`}
              >
                <Heart className={`w-4 h-4 ${shortlistedItems.length > 0 ? "fill-current text-maroon-deep" : "text-gold-dark"}`} />
                <span className="hidden xl:inline ml-1.5 tabular-nums whitespace-nowrap">
                  {shortlistedItems.length > 0 ? `${nav.saved} (${shortlistedItems.length})` : nav.saved}
                </span>
                {shortlistedItems.length > 0 && (
                  <span className="xl:hidden ml-1 text-[11px] tabular-nums">{shortlistedItems.length}</span>
                )}
              </button>
            )}
            {sessionUser ? (
              isStaffSession ? (
                <>
                  <Link
                    href="/studio"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 rounded-full bg-maroon-deep text-gold-soft text-xs font-bold border border-gold/65 hover:bg-maroon transition-colors shadow-sm whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-gold shrink-0" />
                    <span>{nav.studioDesk} →</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleNavbarLogout()}
                    className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-full border border-maroon/20 bg-cream text-xs font-semibold text-maroon-deep hover:border-rose-400 hover:text-rose-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span>{nav.signOut}</span>
                  </button>
                </>
              ) : (
                <Link
                  href="/app"
                  className="inline-flex items-center justify-center min-h-[40px] sm:min-h-[42px] px-3 sm:px-4 rounded-full bg-maroon-deep text-ivory text-[11px] sm:text-xs xl:text-sm font-semibold border border-gold/50 hover:bg-maroon transition-all shadow-sm whitespace-nowrap shrink-0"
                >
                  <span className="truncate max-w-[96px]">{sessionUser.firstName}</span>
                  <span className="shrink-0">&nbsp;· {nav.portalSuffix} →</span>
                </Link>
              )
            ) : (
              <>
                <Link
                  data-guest-only
                  href="/login"
                  className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-semibold text-maroon-deep hover:text-gold-dark transition-colors whitespace-nowrap"
                >
                  {nav.login}
                </Link>
                <Link
                  data-guest-only
                  href="/register"
                  className="inline-flex items-center justify-center min-h-[40px] sm:min-h-[44px] px-3 sm:px-5 rounded-full bg-maroon-deep text-ivory text-[11px] sm:text-sm font-semibold border border-gold/50 hover:bg-maroon transition-all shadow-sm whitespace-nowrap"
                >
                  {nav.registerFree}
                </Link>
              </>
            )}
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={openDrawer}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-maroon/20 bg-cream text-maroon-deep shrink-0 hover:border-gold"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Native Accessible Mobile Drawer with sticky action dock */}
      <dialog
        ref={drawerRef}
        aria-labelledby="mobile-drawer-title"
        onPointerUp={handleDialogBackdropClick}
        className="m-0 mr-auto h-dvh max-h-dvh w-[88vw] max-w-sm bg-ivory text-ink p-0 shadow-2xl border-r border-gold/30 lg:hidden"
      >
        <div className="h-dvh max-h-dvh flex flex-col">
          <div className="px-4 py-3.5 border-b border-maroon/10 flex items-center justify-between shrink-0 bg-ivory">
            <div className="flex items-center gap-2.5">
              <BrandLogoMark size={30} />
              <h2 id="mobile-drawer-title" className="font-serif font-bold text-xl text-maroon-deep">
                JustShadi Menu
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={closeDrawer}
              className="w-10 h-10 rounded-full bg-cream border border-maroon/15 flex items-center justify-center text-maroon-deep"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4 py-3 border-b border-maroon/10 bg-ivory-deep/60 flex items-center justify-between shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
              {lang === "hi" ? "भाषा चुनें" : "Language"}
            </span>
            <div role="group" aria-label="Mobile menu language toggle" className="inline-flex rounded-full bg-cream border border-maroon/15 p-0.5 text-xs font-bold">
              {(["en", "hi"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                  className={`px-3 py-1 rounded-full transition-colors ${
                    lang === code ? "bg-maroon-deep text-gold-soft" : "text-ink-muted hover:text-maroon-deep"
                  }`}
                >
                  {code === "en" ? "English" : "हिन्दी"}
                </button>
              ))}
            </div>
          </div>

          <nav aria-label="Mobile menu links" className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-1 text-sm font-medium">
            {([
              ["Search Profiles", "/search"],
              ["Swipe Discovery Deck", "/app/swipe"],
              ["86 Community & City Portals", "/matrimony"],
              ["All Kundli & Marriage Tools", "/tools"],
              ["36-Guna Kundli Matching", "/kundli-matching"],
              ["Free Janam Kundli", "/free-kundli"],
              ["Manglik Dosha Check", "/manglik-dosha"],
              ["Marriage Biodata Maker", "/biodata-maker"],
              ["Wedding Budget Planner", "/wedding-budget"],
              ["Match DNA Quiz (6 Qs)", "/compatibility-quiz"],
              ["Pt. Santosh Kumar Shastri", "/pandit-ji"],
              ["Concierge Services", "/services"],
              ["JustShadi Elite", "/elite"],
              ["Membership Plans", "/membership"],
              ...(isStaffSession
                ? ([["Studio Desk", "/studio"]] as const)
                : []),
            ] as readonly (readonly [string, string])[]).map(([label, href]) => (
              <Link
                key={href}
                href={href}
                onClick={closeDrawer}
                className={`min-h-[42px] py-2 px-3 rounded-xl flex items-center justify-between transition-colors ${
                  pathname === href ? "bg-maroon-deep text-ivory" : "hover:bg-ivory-deep text-ink"
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {href === "/pandit-ji" && (
                    <img
                      src="/images/pandit-2.webp"
                      alt=""
                      width={28}
                      height={28}
                      className="w-7 h-7 rounded-full object-cover object-[50%_18%] border border-gold shrink-0"
                    />
                  )}
                  <span>{label}</span>
                </span>
                <span className={pathname === href ? "text-gold-soft" : "text-gold-dark"}>→</span>
              </Link>
            ))}
          </nav>

          <div className="px-4 py-3.5 border-t border-maroon/10 bg-ivory flex flex-col gap-2 shrink-0">
            <a
              href="tel:01141424098"
              className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-ivory-deep text-maroon-deep text-xs font-bold flex items-center justify-center gap-2"
            >
              <PhoneCall className="w-3.5 h-3.5 text-gold-dark" /> Rohini Desk · 011-41424098
            </a>
            {sessionUser ? (
              isStaffSession ? (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/studio"
                    onClick={closeDrawer}
                    className="min-h-[44px] py-2 rounded-xl bg-maroon-deep text-gold-soft text-center text-xs font-bold border border-gold/40 flex items-center justify-center"
                  >
                    Open Studio Desk →
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleNavbarLogout()}
                    className="min-h-[44px] py-2 rounded-xl border border-maroon/25 text-center text-xs font-bold text-maroon-deep flex items-center justify-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  href="/app"
                  onClick={closeDrawer}
                  className="w-full min-h-[44px] py-2 rounded-xl bg-maroon-deep text-ivory text-center text-xs font-bold border border-gold/40 flex items-center justify-center"
                >
                  Open Member Portal ({sessionUser.firstName}) →
                </Link>
              )
            ) : (
              <div data-guest-only className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={closeDrawer}
                  className="min-h-[44px] py-2 rounded-xl border border-maroon/25 text-center text-xs font-bold text-maroon-deep flex items-center justify-center"
                >
                  Member Login
                </Link>
                <Link
                  href="/register"
                  onClick={closeDrawer}
                  className="min-h-[44px] py-2 rounded-xl bg-maroon-deep text-ivory text-center text-xs font-bold border border-gold/40 flex items-center justify-center"
                >
                  Register Free
                </Link>
              </div>
            )}
          </div>
        </div>
      </dialog>

      {/* Thumb-Friendly Sticky Bottom Navigation on Mobile */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-ivory/95 backdrop-blur-xl border-t border-maroon/15 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] flex items-center justify-around text-[11px] font-semibold text-ink-muted shadow-[0_-6px_24px_-12px_rgba(45,8,18,0.25)]"
      >
        {[
          { label: lang === "hi" ? "होम" : "Home", href: "/", Icon: Compass },
          { label: nav.search, href: "/search", Icon: Search },
          { label: lang === "hi" ? "स्वाइप" : "Swipe", href: "/app/swipe", Icon: Heart, highlight: true },
          { label: lang === "hi" ? "टूल्स" : "Tools", href: "/tools", Icon: ShieldCheck },
          {
            label: isStaffSession ? nav.studioDesk : sessionUser ? nav.portalSuffix : lang === "hi" ? "जुड़ें" : "Join",
            href: isStaffSession ? "/studio" : sessionUser ? "/app" : "/register",
            Icon: isStaffSession ? ShieldCheck : User,
          },
        ].map(({ label, href, Icon, highlight }) => {
          const active = pathname === href || (href === "/tools" && toolsActive);
          return (
            <Link
              key={href}
              href={href}
              className={`min-h-[46px] min-w-[54px] flex flex-col items-center justify-center gap-0.5 px-2 rounded-xl transition-colors ${
                active ? "text-maroon-deep font-bold" : "text-ink-muted hover:text-maroon-deep"
              }`}
            >
              <Icon className={`w-4 h-4 ${highlight || active ? "text-gold-dark" : ""}`} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
