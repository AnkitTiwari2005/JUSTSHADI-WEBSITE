"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck, CheckCircle2 } from "lucide-react";
import { COMMUNITY_OPTIONS, Stage0RegisterSchema } from "@justshadi/shared";
import { useLanguage } from "@/components/LanguageContext";
import { safeRedirectPath } from "@justshadi/shared/utils";
import { useToast } from "@/components/ToastProvider";
import { SITE_DICTIONARY } from "@/lib/i18n";

export function RegisterClient({ nextPath = "/app" }: { nextPath?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { lang } = useLanguage();
  const tr = SITE_DICTIONARY[lang].register;
  const [createdFor, setCreatedFor] = useState("myself");
  const [gender, setGender] = useState<"bride" | "groom">("bride");
  const [mobileVal, setMobileVal] = useState("");
  const [pwVal, setPwVal] = useState("");
  const [showPw, setShowPw] = useState(false);

  function selectCreatedFor(val: string) {
    setCreatedFor(val);
    if (val === "son" || val === "brother") setGender("groom");
    else if (val === "daughter" || val === "sister") setGender("bride");
  }

  function handleMobileInput(raw: string) {
    let digits = raw.replace(/\D+/g, "");
    if (digits.length > 10 && /^(91|0)/.test(digits)) {
      digits = digits.replace(/^(91|0)+/, "");
    }
    setMobileVal(digits.slice(0, 10));
  }

  const pwScore =
    (pwVal.length >= 8 ? 1 : 0) +
    (pwVal.length >= 10 ? 1 : 0) +
    (/\d/.test(pwVal) && /[a-z]/i.test(pwVal) ? 1 : 0) +
    (/[^a-z0-9]/i.test(pwVal) || (/[A-Z]/.test(pwVal) && /[a-z]/.test(pwVal)) ? 1 : 0);
  const pwLabel = !pwVal
    ? "Use at least 8 characters (letters + numbers)"
    : pwVal.length < 8
    ? "Too short (minimum 8 characters)"
    : ["Weak", "Fair", "Good", "Strong", "Very Strong"][pwScore] + " password";
  const [statusMsg, setStatusMsg] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [otpStep, setOtpStep] = useState<{ mobile: string; preview?: string } | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpErr, setOtpErr] = useState("");

  const safeDest = safeRedirectPath(nextPath, "/app");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      createdFor,
      gender,
      firstName: String(fd.get("firstName") ?? ""),
      lastName: String(fd.get("lastName") ?? ""),
      dob: String(fd.get("dob") ?? ""),
      community: String(fd.get("community") ?? ""),
      city: String(fd.get("city") ?? ""),
      mobile: String(fd.get("mobile") ?? ""),
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
      acceptedTermsPrivacy: fd.get("acceptedTermsPrivacy") === "on",
    };

    const parsed = Stage0RegisterSchema.safeParse(payload);
    if (!parsed.success) {
      const m = parsed.error.issues[0]?.message ?? "Please review your registration details.";
      setIsError(true);
      setStatusMsg(m);
      toast.error(m);
      return;
    }

    setBusy(true);
    setIsError(false);
    setStatusMsg("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        otpPreviewCode?: string;
        user?: { mobile: string };
      };
      if (!res.ok) {
        const m = json.error ?? "Could not create account.";
        setIsError(true);
        setStatusMsg(m);
        toast.error(m);
        return;
      }

      try {
        const savedDna = window.localStorage.getItem("js_match_dna");
        if (savedDna) {
          const vector = JSON.parse(savedDna) as number[];
          await fetch("/api/profile/match-dna", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ vector }),
          });
        }
      } catch {}

      setOtpStep({ mobile: json.user?.mobile ?? payload.mobile, preview: json.otpPreviewCode });
      if (json.otpPreviewCode) setOtpCode(json.otpPreviewCode);
      const okMsg = json.message ?? "Account registered cleanly!";
      setStatusMsg(okMsg);
      toast.success(okMsg);
    } catch {
      const m = "Connection error during registration.";
      setIsError(true);
      setStatusMsg(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  async function handleOtpConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!otpStep) return;
    setBusy(true);
    setOtpErr("");
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: otpStep.mobile, code: otpCode, purpose: "register" }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        const m = json.error ?? "Incorrect OTP code. Try again or skip for now.";
        setOtpErr(m);
        toast.error(m);
        return;
      }
      toast.success("Mobile verified! Entering your matches.");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("justshadi:auth-changed"));
      }
      router.push(safeDest);
      router.push(safeDest);
      router.refresh();
    } catch {
      const m = "Network error verifying OTP.";
      setOtpErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="py-10 sm:py-16 bg-ivory min-h-[85vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-maroon-deep jali text-ivory rounded-3xl p-7 sm:p-8 space-y-5 shadow-lift">
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-gold/40">
            <Image
              src="/images/hero-story-couple.webp"
              alt="Smiling engaged couple representing verified family matchmaking"
              fill
              sizes="(max-width: 1024px) 90vw, 380px"
              className="object-cover object-top"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-soft uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" /> {tr.kicker}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold leading-tight text-white">
            {tr.title}
          </h1>
          <p className="text-sm text-ivory/85 leading-relaxed">
            {tr.subtitle}
          </p>
          <ul className="text-xs text-ivory/85 space-y-2 pt-3 border-t border-gold/25">
            <li>✓ {lang === "hi" ? "पासवर्ड डिफ़ॉल्ट रूप से सुरक्षित छिपा रहता है" : "Passwords hidden safely by default"}</li>
            <li>✓ {lang === "hi" ? "सख्त 18+ वधू / 21+ वर कानूनी आयु जांच" : "Strict 18+ Bride / 21+ Groom legal check"}</li>
            <li>✓ {lang === "hi" ? "स्पष्ट DPDP अधिनियम 2023 सहमति" : "Explicit DPDP Act 2023 affirmative consent"}</li>
            <li>✓ {lang === "hi" ? "फ़ोटो EXIF-मुक्त व वॉटरमार्क द्वारा सुरक्षित" : "Private photos stripped of EXIF & watermarked"}</li>
          </ul>
        </div>

        {otpStep ? (
          <form onSubmit={handleOtpConfirm} className="lg:col-span-7 bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card space-y-5 text-sm">
            <div className="inline-flex items-center gap-2 text-emerald-800 font-bold text-xs uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4" /> {lang === "hi" ? "प्रोफ़ाइल बन गई!" : "Profile Created!"}
            </div>
            <h2 className="font-serif text-3xl font-bold text-maroon-deep">
              {lang === "hi" ? `मोबाइल +91 ${otpStep.mobile} सत्यापित करें` : `Verify Mobile +91 ${otpStep.mobile}`}
            </h2>
            <p className="text-xs text-ink-muted leading-relaxed">
              {otpStep.preview
                ? `Staging Console OTP: ${otpStep.preview} (pre-filled cleanly below)`
                : lang === "hi"
                  ? "अपने मोबाइल पर प्राप्त 6-अंकीय OTP कोड दर्ज करें।"
                  : "Enter the 6-digit SMS code sent to confirm your mobile number."}
            </p>
            <input aria-label={lang === "hi" ? "6-अंकीय OTP" : "6-digit OTP"}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              maxLength={6}
              required
              placeholder={lang === "hi" ? "6-अंकीय OTP" : "6-digit OTP"}
              className="w-full min-h-[48px] px-4 rounded-xl border border-maroon/20 bg-white font-bold tracking-widest text-base"
            />
            {otpErr && (
              <p role="alert" className="p-3 rounded-xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                {otpErr}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button disabled={busy} type="submit" className="min-h-[48px] px-7 rounded-xl bg-maroon-deep text-ivory font-bold text-sm">
                {busy
                  ? lang === "hi"
                    ? "सत्यापन जारी..."
                    : "Verifying..."
                  : lang === "hi"
                    ? "OTP पुष्टि करें व आगे बढ़ें →"
                    : "Confirm OTP & Enter Matches →"}
              </button>
              <button
                type="button"
                onClick={() => {
                  router.push(safeDest);
                  router.refresh();
                }}
                className="min-h-[48px] px-5 rounded-xl border border-maroon/20 text-xs font-bold text-maroon-deep"
              >
                {lang === "hi" ? "अभी छोड़ें →" : "Skip for Now →"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="lg:col-span-7 bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card space-y-5 text-sm">
            <div className="flex items-center justify-between border-b border-maroon/10 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-gold-dark">
                {lang === "hi" ? "चरण 1 ऑफ़ 1 · त्वरित शुरुआत" : "Step 1 of 1 · Quick Sign-Up"}
              </span>
              <span className="text-xs text-ink-muted">{lang === "hi" ? "~45 सेकंड" : "~45 sec"}</span>
            </div>

            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">{tr.profileForLabel}</legend>
              <div className="flex flex-wrap gap-2">
                {[
                  ["myself", lang === "hi" ? "स्वयं" : "Myself"],
                  ["son", lang === "hi" ? "पुत्र" : "My Son"],
                  ["daughter", lang === "hi" ? "पुत्री" : "My Daughter"],
                  ["brother", lang === "hi" ? "भाई" : "Brother"],
                  ["sister", lang === "hi" ? "बहन" : "Sister"],
                  ["relative_friend", lang === "hi" ? "परिजन" : "Relative"],
                ].map(([val, lbl]) => (
                  <button
                    key={val!}
                    type="button"
                    aria-pressed={createdFor === val}
                    onClick={() => selectCreatedFor(val!)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      createdFor === val ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-white border-maroon/20 text-ink hover:border-gold"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">{tr.lookingAsLabel}</legend>
              <div className="grid grid-cols-2 gap-2.5">
                {(["bride", "groom"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={gender === g}
                    onClick={() => setGender(g)}
                    className={`min-h-[44px] py-2.5 rounded-xl font-bold text-xs capitalize border transition-colors ${
                      gender === g ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-white border-maroon/20 text-ink hover:border-gold"
                    }`}
                  >
                    {lang === "hi" ? (g === "bride" ? "वधू (18+)" : "वर (21+)") : `${g} (${g === "bride" ? "18+" : "21+"})`}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-fn" className="block text-xs font-semibold mb-1">{tr.firstName} *</label>
                <input id="reg-fn" name="firstName" autoComplete="given-name" required placeholder={tr.firstName} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="reg-ln" className="block text-xs font-semibold mb-1">{tr.lastName} *</label>
                <input id="reg-ln" name="lastName" autoComplete="family-name" required placeholder={lang === "hi" ? "उपनाम" : "Surname"} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="reg-dob" className="block text-xs font-semibold mb-1">{tr.dob} *</label>
                <input id="reg-dob" name="dob" type="date" autoComplete="bday" required max={new Date().toISOString().slice(0, 10)} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="reg-comm" className="block text-xs font-semibold mb-1">{tr.community} *</label>
                <input
                  id="reg-comm"
                  name="community"
                  list="js-reg-community-list"
                  required
                  placeholder="e.g. Agarwal, Jain Digambar, Brahmin"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white"
                />
                <datalist id="js-reg-community-list">
                  {COMMUNITY_OPTIONS.map((c) => (
                    <option key={c.slug} value={c.label} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="reg-city" className="block text-xs font-semibold mb-1">{tr.city} *</label>
                <input id="reg-city" name="city" autoComplete="address-level2" required placeholder="e.g. New Delhi" className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-mob" className="block text-xs font-semibold mb-1">{tr.mobile} *</label>
                <input
                  id="reg-mob"
                  name="mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                  value={mobileVal}
                  onChange={(e) => handleMobileInput(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="reg-em" className="block text-xs font-semibold mb-1">{tr.email}</label>
                <input id="reg-em" name="email" type="email" autoComplete="email" placeholder="you@example.com" className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div>
              <label htmlFor="reg-pw" className="block text-xs font-semibold mb-1">{tr.password} (8+ chars) *</label>
              <div className="relative">
                <input
                  id="reg-pw"
                  name="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={pwVal}
                  onChange={(e) => setPwVal(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 pr-12 rounded-xl border border-maroon/20 bg-white"
                />
                <button
                  type="button"
                  aria-pressed={showPw}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-ink-muted hover:text-maroon-deep"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-1.5 space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-maroon/10">
                  <div
                    className={`h-full transition-all duration-300 ${
                      pwVal.length < 8
                        ? "bg-rose-500"
                        : pwScore >= 4
                        ? "bg-emerald-700"
                        : pwScore >= 3
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                    style={{ width: pwVal ? `${Math.max(15, pwScore * 25)}%` : "0%" }}
                  />
                </div>
                <p className="text-[11px] font-medium text-ink-muted">{pwLabel}</p>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
              <input type="checkbox" name="acceptedTermsPrivacy" required className="mt-0.5 accent-maroon" />
              <span>
                {tr.consentPrefix}{" "}
                <Link href="/terms" className="underline text-maroon-deep font-semibold">Terms</Link> &amp;{" "}
                <Link href="/privacy" className="underline text-maroon-deep font-semibold">DPDP 2023</Link>.
              </span>
            </label>

            {statusMsg && (
              <div
                role="status"
                aria-live="polite"
                className={`p-3 rounded-xl text-xs font-semibold ${
                  isError ? "bg-rose-50 text-rose-800 border border-rose-200" : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                }`}
              >
                {statusMsg}
              </div>
            )}

            <button
              disabled={busy}
              type="submit"
              className="min-h-[48px] w-full py-3 rounded-xl bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors shadow-lift"
            >
              {busy ? tr.submitting : tr.submit}
            </button>

            <div className="text-center text-xs text-ink-muted">
              {tr.alreadyHaveAccount}{" "}
              <Link href={safeDest !== "/app" ? `/login?next=${encodeURIComponent(safeDest)}` : "/login"} className="underline font-bold text-maroon-deep">
                {tr.signIn}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
