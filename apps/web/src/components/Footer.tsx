"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PhoneCall, Check, SlidersHorizontal, X, Lock, ArrowUp } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { BrandLogoMark } from "@/components/Navbar";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastProvider";
import { VedicMandalaMedallion } from "@/components/BespokeSvgElements";
import { NAV_FOOTER_DICT } from "@/lib/i18n-extended";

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
  const { lang } = useLanguage();
  const f = NAV_FOOTER_DICT[lang].footer;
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
        const msg = json.error ?? f.joinInvalidEmail;
        setNlState("error");
        setNlMsg(msg);
        toast.error(msg);
        return;
      }
      setNlState("done");
      setNlMsg(f.joinSuccess);
      toast.success(f.joinSuccess);
      setNlEmail("");
    } catch {
      const msg = f.joinError;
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
        const msg = json.error ?? f.cbErr;
        setCbStatus("err");
        setCbMsg(msg);
        toast.error(msg);
        return;
      }
      const okMsg = f.cbSuccess;
      setCbStatus("ok");
      setCbMsg(okMsg);
      toast.success(okMsg);
      formEl.reset();
    } catch {
      const msg = f.cbNetErr;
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
    toast.info(val === "all" ? f.cookieToastAll : f.cookieToastNecessary);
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
                  {f.estCity}
                </span>
              </div>
            </Link>

            <p className="text-sm text-ivory/80 leading-relaxed max-w-sm">
              {f.taglinePrefix} {BRAND_INFO.legalEntity}. {f.taglineBody}
            </p>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-gold/30 text-[11px] text-gold-soft">
              <Lock className="w-3.5 h-3.5" /> {f.dpdpBadge}
            </div>

            <form onSubmit={handleNewsletter} className="max-w-sm space-y-2 pt-1">
              <label htmlFor="footer-nl-email" className="block text-xs uppercase tracking-wider text-gold-soft font-semibold">
                {f.digestLabel}
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-nl-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={nlEmail}
                  onChange={(e) => setNlEmail(e.target.value)}
                  placeholder={f.digestPlaceholder}
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-white/10 border border-gold/35 px-3.5 py-2 text-base sm:text-sm text-white placeholder:text-ivory/80 focus:outline-none focus:border-gold"
                />
                <button
                  type="submit"
                  disabled={nlState === "sending"}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-gold text-maroon-deep font-bold text-sm hover:bg-gold-soft transition-colors disabled:opacity-60 shrink-0"
                >
                  {nlState === "sending" ? f.joiningBtn : f.joinBtn}
                </button>
              </div>
              {nlMsg && (
                <p role="status" aria-live="polite" className={`text-xs ${nlState === "error" ? "text-red-300" : "text-emerald-300"}`}>
                  {nlMsg}
                </p>
              )}
              <span className="text-[11px] text-ivory/60 block">
                {f.joinAcceptPrefix}{" "}
                <Link href="/privacy" className="underline text-gold-soft/85 hover:text-gold-soft">
                  {f.privacyPolicy}
                </Link>
                .
              </span>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3 text-sm">
            <h2 className="font-semibold text-gold-soft uppercase tracking-wider text-xs">{f.colExplore}</h2>
            <ul className="space-y-2 text-ivory/80">
              {f.exploreLinks.map(([lbl, href]) => (
                <li key={href}><Link href={href} className="hover:text-gold-soft">{lbl}</Link></li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3 text-sm">
            <h2 className="font-semibold text-gold-soft uppercase tracking-wider text-xs">{f.colConcierge}</h2>
            <ul className="space-y-2 text-ivory/80">
              {f.conciergeLinks.map(([lbl, href]) => (
                <li key={href}><Link href={href} className="hover:text-gold-soft">{lbl}</Link></li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3 text-sm">
            <h2 className="font-semibold text-gold-soft uppercase tracking-wider text-xs">{f.colLegal}</h2>
            <p className="text-ivory/80 leading-relaxed">{BRAND_INFO.officeAddress.replace(/ 110089$/, "\u00A0110089")}</p>
            <p className="text-ivory/90 font-medium">
              <a href={phoneHref} className="hover:text-gold-soft">{phoneDisplay}</a> ·{" "}
              <a href={whatsappHref} className="hover:text-gold-soft">{f.whatsappPrefix} {whatsappDisplay}</a>
            </p>
            <p className="text-xs text-ivory/80">{hoursIst}</p>
            <p className="text-xs text-ivory/80">
              <a href={`mailto:${BRAND_INFO.supportEmail}`} className="hover:text-gold-soft">{BRAND_INFO.supportEmail}</a>
            </p>
            <div className="pt-2 flex flex-wrap gap-x-3 gap-y-2 text-xs text-ivory/75">
              <Link href="/legal" className="hover:text-gold-soft underline">{f.legalCentre}</Link>
              <Link href="/privacy" className="hover:text-gold-soft underline">{f.privacyShort}</Link>
              <Link href="/terms" className="hover:text-gold-soft underline">{f.termsShort}</Link>
              <Link href="/refunds" className="hover:text-gold-soft underline">{f.refundPolicy}</Link>
              <button
                type="button"
                onClick={() => cookieDialogRef.current?.showModal()}
                className="hover:text-gold-soft underline"
              >
                {f.cookieSettings}
              </button>
              <Link href="/legal#grievance" className="hover:text-gold-soft underline">{f.grievanceOfficer}</Link>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 pt-6 border-t border-gold/20 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-ivory/80">
          <span>© 2005–2027 {BRAND_INFO.brandName} · {BRAND_INFO.legalEntity}. {f.copyrightSuffix}</span>
          <span>{f.bottomNotice}</span>
        </div>
      </footer>

      {/* Scroll Back to Top Floating Tactile Button (appears only after scrolling down; zero initial fold impact) */}
      <button
        type="button"
        aria-label={f.backToTopTitle}
        title={f.backToTopTitle}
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
        aria-label={f.matchmakerDock}
        onClick={() => callbackDialogRef.current?.showModal()}
        className={`spring-lift active:scale-95 no-print fixed right-4 bottom-4 max-md:bottom-[68px] z-30 min-h-[44px] min-w-[44px] justify-center inline-flex items-center gap-2 px-3 py-2 rounded-xl max-sm:rounded-full bg-maroon-deep text-ivory text-xs font-semibold border border-gold/60 ring-1 ring-inset ring-white/10 shadow-lift hover:bg-maroon hover:border-gold ${
          hideFloatingButtonOnMobile || showCookieBanner ? "max-md:hidden" : ""
        }`}
      >
        <PhoneCall className="w-3.5 h-3.5 text-gold-soft shrink-0" />
        {/* On a phone the label would cover the page's own text, so the button is just the icon there. */}
        <span className="h-3.5 w-px bg-gold/35 shrink-0 max-sm:hidden" aria-hidden="true" />
        <span className="tracking-wide max-sm:hidden">{f.matchmakerDock}</span>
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
              <span className="md:hidden">{f.cookieMobileText}</span>
              <span className="hidden md:inline">{f.cookieDesktopText}</span>
              <Link href="/cookies" className="underline text-gold-soft">{f.cookiePolicy}</Link>
            </p>
            <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
              <button
                type="button"
                onClick={() => saveCookies("all")}
                className="min-h-[30px] px-2.5 py-0.5 rounded-full bg-gold text-maroon-deep text-[11px] font-bold hover:bg-gold-soft whitespace-nowrap"
              >
                {f.acceptAll}
              </button>
              <button
                type="button"
                onClick={() => saveCookies("necessary")}
                className="min-h-[30px] px-2.5 py-0.5 rounded-full border border-ivory/35 text-ivory text-[11px] font-semibold hover:border-gold whitespace-nowrap"
              >
                {f.essentialOnly}
              </button>
              <button
                type="button"
                onClick={() => cookieDialogRef.current?.showModal()}
                className="min-h-[30px] px-1.5 text-gold-soft text-[11px] underline whitespace-nowrap"
              >
                {f.preferences}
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
            <SlidersHorizontal className="w-5 h-5 text-gold-dark" /> {f.cookieDialogTitle}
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
              <div className="font-semibold">{f.essentialTitle}</div>
              <div className="text-xs text-ink-muted">{f.essentialDesc}</div>
            </div>
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 shrink-0">
              <Check className="w-3.5 h-3.5" /> {f.alwaysOn}
            </span>
          </div>
          <label className="p-3.5 rounded-2xl bg-cream border border-maroon/10 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-semibold">{f.analyticsTitle}</div>
              <div className="text-xs text-ink-muted">{f.analyticsDesc}</div>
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
            {f.cancel}
          </button>
          <button
            type="button"
            onClick={() => saveCookies("custom")}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-maroon-deep text-ivory text-sm font-semibold"
          >
            {f.savePreferences}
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
            {f.cbTitle}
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
        <p className="text-xs text-ink-muted mb-4">{f.cbSubtitle}</p>
        <form onSubmit={handleCallback} className="space-y-3.5 text-sm">
          <div>
            <label htmlFor="cb-name" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
              {f.cbName}
            </label>
            <input
              id="cb-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              placeholder={f.cbNamePh}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white"
            />
          </div>
          <div>
            <label htmlFor="cb-mobile" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
              {f.cbMobile}
            </label>
            <input
              id="cb-mobile"
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              required
              placeholder={f.cbMobilePh}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cb-for" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
                {f.cbFor}
              </label>
              <select id="cb-for" name="profileFor" className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white">
                {f.cbForOptions.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cb-city" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
                {f.cbCity}
              </label>
              <input
                id="cb-city"
                name="city"
                type="text"
                autoComplete="address-level2"
                placeholder={f.cbCityPh}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white"
              />
            </div>
          </div>
          <div>
            <label htmlFor="cb-svc" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">
              {f.cbSvc}
            </label>
            <select id="cb-svc" name="serviceSlug" className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white">
              {f.cbSvcOptions.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
            <input type="checkbox" name="acceptedPrivacy" required className="mt-0.5 w-4 h-4 accent-maroon shrink-0" />
            <span>
              {f.cbAgreePrefix}{" "}
              <Link href="/privacy" onClick={() => callbackDialogRef.current?.close()} className="underline text-maroon">
                {f.cbAgreePolicy}
              </Link>{" "}
              {f.cbAgreeSuffix}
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
            {cbStatus === "sending" ? f.cbSubmitting : f.cbSubmit}
          </button>
        </form>
      </dialog>
    </>
  );
}
