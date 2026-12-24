"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PhoneCall, Check, SlidersHorizontal, X, Lock, ArrowUp } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { BrandLogoMark } from "@/components/Navbar";
import { useToast } from "@/components/ToastProvider";
import { VedicMandalaMedallion } from "@/components/BespokeSvgElements";

export function Footer({
  deskConfig,
}: {
  deskConfig?: { supportPhone?: string; whatsappDisplay?: string; deskHours?: string };
} = {}) {
  const phoneDisplay = deskConfig?.supportPhone?.trim() || BRAND_INFO.phoneDisplay;
  const phoneDigits = phoneDisplay.replace(/[^\d+]/g, "");
  const phoneHref = phoneDigits ? `tel:${phoneDigits.startsWith("+") ? phoneDigits : `+91${phoneDigits.replace(/^0+/, "")}`}` : BRAND_INFO.phoneHref;
  const whatsappDisplay = deskConfig?.whatsappDisplay?.trim() || BRAND_INFO.whatsappDisplay;
  const waDigits = whatsappDisplay.replace(/\D/g, "");
  const whatsappHref = waDigits.length >= 10
    ? `https://wa.me/${waDigits.startsWith("91") && waDigits.length > 10 ? waDigits : `91${waDigits.slice(-10)}`}`
    : BRAND_INFO.whatsappHref;
  const hoursIst = deskConfig?.deskHours?.trim() || BRAND_INFO.hoursIst;
  const pathname = usePathname();
  const inMemberPortal = pathname === "/app" || Boolean(pathname?.startsWith("/app/"));
  // On phones the floating button sat on top of the portal's bottom bar, and on sign-up and sign-in screens over the
  // consent text and submit button.
  const hideFloatingButtonOnMobile = inMemberPortal || ["/register", "/login", "/forgot-password", "/activate"].some((p) => pathname?.startsWith(p));
  const isStudioRoute = Boolean(pathname?.startsWith("/studio") || pathname?.startsWith("/admin"));
  const { toast } = useToast();
  const [nlEmail, setNlEmail] = useState("");
  const [nlState, setNlState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [nlMsg, setNlMsg] = useState("");
  const [showCookieBanner, setShowCookieBanner] = useState(false);
  const [analyticsCookie, setAnalyticsCookie] = useState(true);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [cbStatus, setCbStatus] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [cbMsg, setCbMsg] = useState("");

  const cookieDialogRef = useRef<HTMLDialogElement>(null);
  const callbackDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("js_cookie_pref");
      if (!saved) {
        setShowCookieBanner(true);
      } else {
        setAnalyticsCookie(saved === "all");
      }
    } catch {
      setShowCookieBanner(true);
    }
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 420;
      setShowScrollTop((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function scrollToTop() {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }

  function closeOnBackdrop(e: React.PointerEvent<HTMLDialogElement>) {
    const d = e.currentTarget;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      d.close();
    }
  }

  async function handleNewsletter(e: React.FormEvent) {
    e.preventDefault();
    setNlState("sending");
    setNlMsg("");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "newsletter",
          email: nlEmail,
          acceptedPrivacy: true,
          website: "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error ?? "Please enter a valid email address.";
        setNlState("error");
        setNlMsg(msg);
        toast.error(msg);
        return;
      }
      setNlState("done");
      setNlMsg("Subscribed to monthly family insights.");
      toast.success("Subscribed to monthly family insights.");
      setNlEmail("");
    } catch {
      const msg = "Could not subscribe right now. Please try again.";
      setNlState("error");
      setNlMsg(msg);
      toast.error(msg);
    }
  }

  async function handleCallback(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    setCbStatus("sending");
    setCbMsg("");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "callback",
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          profileFor: fd.get("profileFor"),
          city: fd.get("city"),
          serviceSlug: fd.get("serviceSlug"),
          acceptedPrivacy: fd.get("acceptedPrivacy") === "on",
          website: "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error ?? "Please check your name, mobile and privacy consent.";
        setCbStatus("err");
        setCbMsg(msg);
        toast.error(msg);
        return;
      }
      const okMsg = "Request received. Our Rohini advisor desk will call within 2 working hours.";
      setCbStatus("ok");
      setCbMsg(okMsg);
      toast.success(okMsg);
      formEl.reset();
    } catch {
      const msg = "Connection error. Please try again or call 011-41424098.";
      setCbStatus("err");
      setCbMsg(msg);
      toast.error(msg);
    }
  }

  function saveCookies(mode: "all" | "necessary" | "custom") {
    const val = mode === "all" ? "all" : mode === "necessary" ? "necessary" : analyticsCookie ? "all" : "necessary";
    if (mode === "all") setAnalyticsCookie(true);
    if (mode === "necessary") setAnalyticsCookie(false);
    try {
      window.localStorage.setItem("js_cookie_pref", val);
      window.dispatchEvent(new CustomEvent("justshadi:cookie-pref", { detail: val }));
    } catch {}
    setShowCookieBanner(false);
    cookieDialogRef.current?.close();
    toast.info(val === "all" ? "Analytics & essential cookies enabled." : "Saved: essential security cookies only.");
  }

  if (isStudioRoute) return null;

  return (
    <>
      <footer data-fx-dark="true" className="relative overflow-hidden bg-maroon-deep jali text-ivory border-t-4 border-gold pt-16 pb-32 md:pb-24">
        <VedicMandalaMedallion
          tone="dark"
          className="pointer-events-none select-none absolute -top-28 -right-24 w-96 h-96 opacity-[0.07]"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <BrandLogoMark size={40} />
              <div>
                <div className="text-2xl leading-none">
                  <span className="font-sans font-extrabold text-ivory">Just</span>
                  <span className="font-serif italic font-bold text-gold-soft">Shadi</span>
                </div>
                <span className="text-[11px] font-sans uppercase tracking-[0.2em] text-gold-soft/85">
                  Est. {BRAND_INFO.foundedYear} · New Delhi
                </span>
              </div>
            </Link>

            <p className="text-sm text-ivory/80 leading-relaxed max-w-sm">
              Operated by {BRAND_INFO.legalEntity}. Blue-Shield ID verified profiles, bilingual 36-Guna Kundli matching,
              Gotra-aware search, and private family controls built with dignity.
            </p>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-gold/30 text-[11px] text-gold-soft">
              <Lock className="w-3.5 h-3.5" /> DPDP Act 2023 Compliant Architecture
            </div>

            <form onSubmit={handleNewsletter} className="max-w-sm space-y-2 pt-1">
              <label htmlFor="footer-nl-email" className="block text-xs uppercase tracking-wider text-gold-soft font-semibold">
                Family matchmaking &amp; wedding digest
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-nl-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={nlEmail}
                  onChange={(e) => setNlEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-white/10 border border-gold/35 px-3.5 py-2 text-base sm:text-sm text-white placeholder:text-ivory/65 focus:outline-none focus:border-gold"
                />
                <button
                  type="submit"
                  disabled={nlState === "sending"}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-gold text-maroon-deep font-bold text-sm hover:bg-gold-soft transition-colors disabled:opacity-60 shrink-0"
                >
                  {nlState === "sending" ? "Joining..." : "Join"}
                </button>
              </div>
              {nlMsg && (
                <p role="status" aria-live="polite" className={`text-xs ${nlState === "error" ? "text-red-300" : "text-emerald-300"}`}>
                  {nlMsg}
                </p>
              )}
              <span className="text-[11px] text-ivory/60 block">
                By joining, you accept our{" "}
                <Link href="/privacy" className="underline text-gold-soft/85 hover:text-gold-soft">
                  Privacy Policy (DPDP 2023)
                </Link>
                .
              </span>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3 text-sm">
            <h2 className="font-semibold text-gold-soft uppercase tracking-wider text-xs">Explore &amp; Tools</h2>
            <ul className="space-y-2 text-ivory/80">
              <li><Link href="/search" className="hover:text-gold-soft">Search Profiles</Link></li>
              <li><Link href="/app/swipe" className="hover:text-gold-soft">Swipe Discovery</Link></li>
              <li><Link href="/matrimony" className="hover:text-gold-soft">86 Directory Portals</Link></li>
              <li><Link href="/tools" className="hover:text-gold-soft">All Kundli &amp; Tools</Link></li>
              <li><Link href="/kundli-matching" className="hover:text-gold-soft">36-Guna Kundli Match</Link></li>
              <li><Link href="/free-kundli" className="hover:text-gold-soft">Free Janam Kundli</Link></li>
              <li><Link href="/manglik-dosha" className="hover:text-gold-soft">Manglik Dosha Check</Link></li>
              <li><Link href="/biodata-maker" className="hover:text-gold-soft">Biodata Maker (PDF)</Link></li>
              <li><Link href="/compatibility-quiz" className="hover:text-gold-soft">Match DNA Quiz</Link></li>
              <li><Link href="/wedding-budget" className="hover:text-gold-soft">Wedding Budget Planner</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3 text-sm">
            <h2 className="font-semibold text-gold-soft uppercase tracking-wider text-xs">Concierge &amp; Trust</h2>
            <ul className="space-y-2 text-ivory/80">
              <li><Link href="/services/personalised-matchmaking" className="hover:text-gold-soft">Personalised Matchmaking</Link></li>
              <li><Link href="/elite" className="hover:text-gold-soft">JustShadi Elite</Link></li>
              <li><Link href="/services/nri-matchmaking" className="hover:text-gold-soft">NRI Matchmaking</Link></li>
              <li><Link href="/pandit-ji" className="hover:text-gold-soft">Pt. Santosh Kumar Shastri</Link></li>
              <li><Link href="/membership" className="hover:text-gold-soft">Membership Plans</Link></li>
              <li><Link href="/success-stories" className="hover:text-gold-soft">Couple Stories</Link></li>
              <li><Link href="/blog" className="hover:text-gold-soft">Guidance &amp; Blog</Link></li>
              <li><Link href="/careers" className="hover:text-gold-soft">Careers</Link></li>
              <li><Link href="/contact" className="hover:text-gold-soft">Rohini Desk &amp; Support</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3 text-sm">
            <h2 className="font-semibold text-gold-soft uppercase tracking-wider text-xs">Rohini Desk &amp; Legal</h2>
            <p className="text-ivory/80 leading-relaxed">{BRAND_INFO.officeAddress.replace(/ 110089$/, "\u00A0110089")}</p>
            <p className="text-ivory/90 font-medium">
              <a href={phoneHref} className="hover:text-gold-soft">{phoneDisplay}</a> ·{" "}
              <a href={whatsappHref} className="hover:text-gold-soft">WhatsApp {whatsappDisplay}</a>
            </p>
            <p className="text-xs text-ivory/65">{hoursIst}</p>
            <p className="text-xs text-ivory/80">
              <a href={`mailto:${BRAND_INFO.supportEmail}`} className="hover:text-gold-soft">{BRAND_INFO.supportEmail}</a>
            </p>
            <div className="pt-2 flex flex-wrap gap-x-3 gap-y-2 text-xs text-ivory/75">
              <Link href="/legal" className="hover:text-gold-soft underline">Legal Centre</Link>
              <Link href="/privacy" className="hover:text-gold-soft underline">Privacy (DPDP)</Link>
              <Link href="/terms" className="hover:text-gold-soft underline">Terms (18+/21+)</Link>
              <Link href="/refunds" className="hover:text-gold-soft underline">Refund Policy</Link>
              <button
                type="button"
                onClick={() => cookieDialogRef.current?.showModal()}
                className="hover:text-gold-soft underline"
              >
                Cookie Settings
              </button>
              <Link href="/legal#grievance" className="hover:text-gold-soft underline">Grievance Officer</Link>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 pt-6 border-t border-gold/20 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-ivory/65">
          <span>© 2005–2027 {BRAND_INFO.brandName} · {BRAND_INFO.legalEntity}. All rights reserved.</span>
          <span>Marriage-only platform · Legal age 18 (Bride) / 21 (Groom) · Zero Dowry Policy</span>
        </div>
      </footer>

      {/* Scroll Back to Top Floating Tactile Button (appears only after scrolling down; zero initial fold impact) */}
      <button
        type="button"
        aria-label="Scroll back to top"
        title="Back to top"
        onClick={scrollToTop}
        className={`no-print fixed right-4 z-30 w-11 h-11 rounded-full bg-cream text-maroon-deep border border-gold/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_0_rgba(140,94,20,0.28),0_12px_22px_-6px_rgba(45,8,18,0.22)] hover:bg-ivory hover:border-maroon/40 active:translate-y-[1px] inline-flex items-center justify-center transition-[opacity,transform] duration-200 bottom-[68px] ${
          hideFloatingButtonOnMobile || showCookieBanner ? "max-md:bottom-[120px]" : "max-md:bottom-[122px]"
        } ${
          showScrollTop ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-3 pointer-events-none"
        }`}
      >
        <ArrowUp className="w-4 h-4 text-maroon-deep" />
      </button>

      {/* Floating Compact Matchmaker Dock — permanently anchored bottom-4 right-4 on desktop so cookie notice never shifts it */}
      <button
        type="button"
        aria-label="Talk to a matchmaker"
        onClick={() => callbackDialogRef.current?.showModal()}
        className={`spring-lift active:scale-95 no-print fixed right-4 bottom-4 max-md:bottom-[68px] z-30 min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-maroon-deep text-ivory text-xs font-semibold border border-gold/60 ring-1 ring-inset ring-white/10 shadow-lift hover:bg-maroon hover:border-gold ${
          hideFloatingButtonOnMobile || showCookieBanner ? "max-md:hidden" : ""
        }`}
      >
        <PhoneCall className="w-3.5 h-3.5 text-gold-soft shrink-0" />
        <span className="h-3.5 w-px bg-gold/35 shrink-0" aria-hidden="true" />
        <span className="tracking-wide">Matchmaker</span>
        <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-gold-soft opacity-65" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-gold" />
        </span>
      </button>

      {/* Non-Overlapping Slim Bottom-Left Single-Row Cookie Pill on Desktop, Slim Bar on Mobile */}
      {showCookieBanner && (
        <div
          role="region"
          aria-label="Cookie consent"
          className="no-print fixed bottom-[58px] inset-x-0 md:bottom-3 md:left-4 md:right-auto z-30 bg-maroon-deep/95 text-ivory border-t md:border border-gold/40 md:rounded-full px-3.5 py-1.5 md:px-3.5 md:py-1.5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-1.5 md:gap-2.5">
            <p className="text-[11px] sm:text-xs leading-snug text-ivory/90 md:whitespace-nowrap">
              <span className="md:hidden">Essential cookies keep sessions secure; optional analytics tune matches. </span>
              <span className="hidden md:inline">Cookies keep sessions secure · </span>
              <Link href="/cookies" className="underline text-gold-soft">Cookie Policy</Link>
            </p>
            <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
              <button
                type="button"
                onClick={() => saveCookies("all")}
                className="min-h-[30px] px-2.5 py-0.5 rounded-full bg-gold text-maroon-deep text-[11px] font-bold hover:bg-gold-soft whitespace-nowrap"
              >
                Accept all
              </button>
              <button
                type="button"
                onClick={() => saveCookies("necessary")}
                className="min-h-[30px] px-2.5 py-0.5 rounded-full border border-ivory/35 text-ivory text-[11px] font-semibold hover:border-gold whitespace-nowrap"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={() => cookieDialogRef.current?.showModal()}
                className="min-h-[30px] px-1.5 text-gold-soft text-[11px] underline whitespace-nowrap"
              >
                Preferences
              </button>
              <button
                type="button"
                aria-label="Dismiss cookie notice"
                onClick={() => saveCookies("necessary")}
                className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-ivory/80 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Native Accessible <dialog> for Cookie Preferences */}
      <dialog
        ref={cookieDialogRef}
        aria-labelledby="cookie-dialog-title"
        onPointerUp={closeOnBackdrop}
        className="m-auto w-[92vw] max-w-md rounded-3xl bg-ivory text-ink p-6 shadow-2xl border border-gold/40"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="cookie-dialog-title" className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-gold-dark" /> Cookie Preferences
          </h2>
          <button
            type="button"
            onClick={() => cookieDialogRef.current?.close()}
            aria-label="Close cookie preferences"
            className="w-10 h-10 rounded-full bg-cream border border-maroon/15 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3 text-sm">
          <div className="p-3.5 rounded-2xl bg-cream border border-maroon/10 flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold">Essential Session Cookies</div>
              <div className="text-xs text-ink-muted">Required for login, CSRF &amp; security.</div>
            </div>
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 shrink-0">
              <Check className="w-3.5 h-3.5" /> Always On
            </span>
          </div>
          <label className="p-3.5 rounded-2xl bg-cream border border-maroon/10 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-semibold">Analytics &amp; Match Tuning</div>
              <div className="text-xs text-ink-muted">Helps measure site speed and search accuracy.</div>
            </div>
            <input
              type="checkbox"
              checked={analyticsCookie}
              onChange={(e) => setAnalyticsCookie(e.target.checked)}
              className="w-5 h-5 accent-maroon shrink-0"
            />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => cookieDialogRef.current?.close()}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-maroon/20 text-sm font-semibold text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => saveCookies("custom")}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-maroon-deep text-ivory text-sm font-semibold"
          >
            Save Preferences
          </button>
        </div>
      </dialog>

      {/* Native Accessible <dialog> for Matchmaker Callback */}
      <dialog
        ref={callbackDialogRef}
        aria-labelledby="cb-dialog-title"
        onPointerUp={closeOnBackdrop}
        className="m-auto w-[92vw] max-w-md rounded-3xl bg-ivory text-ink p-6 shadow-2xl border border-gold/45"
      >
        <div className="flex items-center justify-between mb-1.5">
          <h2 id="cb-dialog-title" className="font-serif text-2xl font-bold text-maroon-deep">
            Request Advisor Callback
          </h2>
          <button
            type="button"
            onClick={() => callbackDialogRef.current?.close()}
            aria-label="Close callback request modal"
            className="w-10 h-10 rounded-full bg-cream border border-maroon/15 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-ink-muted mb-4">Speak confidentially with our senior Rohini matchmaking desk.</p>
        <form onSubmit={handleCallback} className="space-y-3.5 text-sm">
          <div>
            <label htmlFor="cb-name" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
              Full name *
            </label>
            <input
              id="cb-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              placeholder="Your full name"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white"
            />
          </div>
          <div>
            <label htmlFor="cb-mobile" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
              Mobile number *
            </label>
            <input
              id="cb-mobile"
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              required
              placeholder="10-digit mobile number"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cb-for" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
                Enquiry for
              </label>
              <select id="cb-for" name="profileFor" className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white">
                <option value="son">For Son</option>
                <option value="daughter">For Daughter</option>
                <option value="myself">Myself</option>
                <option value="sibling">Brother / Sister</option>
              </select>
            </div>
            <div>
              <label htmlFor="cb-city" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
                City
              </label>
              <input
                id="cb-city"
                name="city"
                type="text"
                autoComplete="address-level2"
                placeholder="e.g. Delhi"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white"
              />
            </div>
          </div>
          <div>
            <label htmlFor="cb-svc" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
              Preferred service
            </label>
            <select id="cb-svc" name="serviceSlug" className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white">
              <option value="personalised-matchmaking">Personalised Matchmaking (From ₹24,999)</option>
              <option value="elite-matchmaking">JustShadi Elite (Invite-only)</option>
              <option value="nri-matchmaking">NRI Matchmaking (From ₹34,999)</option>
              <option value="kundli-matching">Pandit Ji Kundli Consultation</option>
              <option value="general">General Account Help</option>
            </select>
          </div>
          <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
            <input type="checkbox" name="acceptedPrivacy" required className="mt-0.5 w-4 h-4 accent-maroon shrink-0" />
            <span>
              I agree to the{" "}
              <Link href="/privacy" onClick={() => callbackDialogRef.current?.close()} className="underline text-maroon">
                Privacy Policy
              </Link>{" "}
              and consent to a callback.
            </span>
          </label>
          {cbMsg && (
            <p
              role="status"
              aria-live="polite"
              className={`text-xs font-medium p-2.5 rounded-xl ${
                cbStatus === "err" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"
              }`}
            >
              {cbMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={cbStatus === "sending"}
            className="w-full min-h-[48px] py-3 rounded-xl bg-maroon-deep text-ivory font-semibold hover:bg-maroon transition-colors disabled:opacity-60"
          >
            {cbStatus === "sending" ? "Submitting..." : "Request Free Call Back →"}
          </button>
        </form>
      </dialog>
    </>
  );
}
