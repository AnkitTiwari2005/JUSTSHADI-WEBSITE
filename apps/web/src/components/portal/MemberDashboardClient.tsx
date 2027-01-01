"use client";

import { peekPortal, rememberPortal, clearPortalCache } from "@/lib/portal-cache";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Eye, Flame, SlidersHorizontal, Star, ShieldCheck, Bell, Compass, Trash2 } from "lucide-react";
import { StageCompletionModal, type StagePrefillData } from "@/components/StageCompletionModal";
import { ProfileCard } from "@/components/ProfileCard";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import type { ProfileCardData } from "@/lib/profile-cards";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";

interface MeResponse {
  ok: boolean;
  user?: { id: string; role: string; mobile: string; phoneVerified?: boolean };
  actingAsDelegate?: { primaryName: string; relationship: string; permissions?: { canEditProfile?: boolean } } | null;
  profile?: (StagePrefillData & {
    firstName: string;
    lastName: string;
    onboardingStage: number;
    profileCompletionPct: number;
    blueShieldVerified: boolean;
    communitySlug: string;
    citySlug: string;
    ownGotra?: string;
    rashi?: string;
    nakshatra?: string;
  }) | null;
  prompts?: { promptQuestion?: string; promptAnswer?: string; q?: string; a?: string }[];
  preferences?: {
    ageMin: number;
    ageMax: number;
    heightMinCm: number;
    heightMaxCm: number;
    weightMinKg?: number;
    weightMaxKg?: number;
    excludeSameGotra: boolean;
    excludeMaternalGotra: boolean;
    preferKundliGunaMin: number;
    strictDealbreakers: string[];
  } | null;
  quotas?: {
    pricingMode: "FREE_PROMO" | "PAID_ACTIVE";
    planCode: string;
    planName: string;
    dailyViewLimit: number | null;
    viewsUsedToday: number;
    monthlyInterestLimit: number | null;
    interestsUsedThisMonth: number;
    boostedUntil: string | null;
  };
  whoViewedCount?: number;
  whoViewedYou?: { userId: string; displayName: string; citySlug: string; viewedAt: string }[];
  savedKundlis?: {
    id: string;
    label: string;
    personPayload: { dob?: string; place?: string };
    computedSummary?: { rashi?: string; nakshatra?: string; manglik?: string };
  }[];
  notifications?: { id: string; title: string; body: string; href: string; readAt: string | null; createdAt: string }[];
}

const STRICT_RULES = [
  { key: "exclude_same_gotra", label: "Same Own Gotra Exclusion" },
  { key: "exclude_maternal_gotra", label: "Maternal Gotra Exclusion" },
  { key: "marital_status", label: "Exact Marital Status" },
  { key: "diet", label: "Strict Vegetarian / Diet Match" },
  { key: "community", label: "Strict Community Preference" },
];

export default function MemberDashboardPage() {
  const { toast: pushToast } = useToast();
  const { lang } = useLanguage();
  const pt = EXTRA_UI_DICT[lang].portal;
  const isHi = lang === "hi";
  const [loading, setLoading] = useState(true);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [matches, setMatches] = useState<ProfileCardData[]>([]);
  const [tab, setTab] = useState<"matches" | "views" | "kundlis" | "preferences" | "notifications">("matches");
  // Lets other screens link straight to a section, e.g. /app?tab=preferences.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab");
    if (wanted === "views" || wanted === "kundlis" || wanted === "preferences" || wanted === "notifications") setTab(wanted);
  }, []);
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [confirmDeleteKundliId, setConfirmDeleteKundliId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [verifyOtpSent, setVerifyOtpSent] = useState(false);
  const [verifyOtpCode, setVerifyOtpCode] = useState("");
  const [verifyOtpBusy, setVerifyOtpBusy] = useState(false);
  const [strictList, setStrictList] = useState<string[]>([]);
  const [prefForm, setPrefForm] = useState({
    ageMin: 22,
    ageMax: 32,
    heightMinCm: 152,
    heightMaxCm: 188,
    weightMinKg: 45,
    weightMaxKg: 88,
    excludeSameGotra: true,
    excludeMaternalGotra: false,
    preferKundliGunaMin: 18,
  });

  const showMe = useCallback((data: MeResponse) => {
    setMe(data);
    if (data.preferences) {
      setStrictList(data.preferences.strictDealbreakers ?? []);
      setPrefForm({
        ageMin: data.preferences.ageMin,
        ageMax: data.preferences.ageMax,
        heightMinCm: data.preferences.heightMinCm,
        heightMaxCm: data.preferences.heightMaxCm,
        weightMinKg: data.preferences.weightMinKg ?? 45,
        weightMaxKg: data.preferences.weightMaxKg ?? 88,
        excludeSameGotra: data.preferences.excludeSameGotra,
        excludeMaternalGotra: data.preferences.excludeMaternalGotra,
        preferKundliGunaMin: data.preferences.preferKundliGunaMin,
      });
    }
    setLoading(false);
  }, []);

  const loadDashboard = useCallback(async () => {
    // Show what was on screen last time straight away; the fresh copy replaces it when it arrives.
    const seenMe = peekPortal<MeResponse>("/api/profile/me");
    const seenMatches = peekPortal<ProfileCardData[]>("dashboard:matches");
    if (seenMe) showMe(seenMe);
    else setLoading(true);
    if (seenMatches) setMatches(seenMatches);
    setMatchesLoading(!seenMatches);
    const profilesPromise = fetch("/api/profiles?sort=fit&limit=12", { cache: "no-store" });
    try {
      const res = await fetch("/api/profile/me", { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        setLoading(false);
        setMatchesLoading(false);
        clearPortalCache();
        return;
      }
      const data = (await res.json()) as MeResponse;
      if (res.ok) rememberPortal("/api/profile/me", data);
      showMe(data);

      const pRes = await profilesPromise;
      if (pRes.ok) {
        const pJson = (await pRes.json()) as { profiles?: ProfileCardData[] };
        rememberPortal("dashboard:matches", pJson.profiles ?? []);
        setMatches(pJson.profiles ?? []);
      }
    } finally {
      setLoading(false);
      setMatchesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function activateBoost() {
    try {
      const res = await fetch("/api/app/boost", { method: "POST" });
      const j = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      const msg = j.message ?? j.error ?? "Updated boost.";
      setToast(msg);
      if (res.ok && j.ok) pushToast.success(msg);
      else pushToast.error(msg);
      loadDashboard();
    } catch {
      pushToast.error("Network error activating spotlight boost.");
    }
  }

  async function savePreferences(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/profile/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...prefForm, strictDealbreakers: strictList }),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      const msg = j.message ?? j.error ?? "Saved preferences.";
      setToast(msg);
      if (res.ok && j.ok) pushToast.success(msg);
      else pushToast.error(msg);
      loadDashboard();
    } catch {
      pushToast.error("Network error saving preferences.");
    }
  }

  async function deleteSavedKundli(id: string) {
    try {
      const res = await fetch(`/api/kundli/saved?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) pushToast.info("Saved Kundli deleted.");
      else pushToast.error("Could not delete saved Kundli.");
      setConfirmDeleteKundliId(null);
      loadDashboard();
    } catch {
      pushToast.error("Network error deleting Kundli.");
    }
  }


  async function sendPhoneVerifyOtp() {
    if (!me?.user?.mobile) return;
    setVerifyOtpBusy(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: me.user.mobile, purpose: "verify" }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string; otpPreviewCode?: string };
      if (!res.ok) {
        pushToast.error(j.error ?? "Unable to send verification OTP.");
        return;
      }
      setVerifyOtpSent(true);
      if (j.otpPreviewCode) setVerifyOtpCode(j.otpPreviewCode);
      pushToast.success(j.message ?? "Verification OTP sent to your mobile.");
    } catch {
      pushToast.error("Network error sending verification OTP.");
    } finally {
      setVerifyOtpBusy(false);
    }
  }

  async function confirmPhoneVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!me?.user?.mobile) return;
    setVerifyOtpBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: me.user.mobile, code: verifyOtpCode, purpose: "verify" }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !j.ok) {
        pushToast.error(j.error ?? "Invalid or expired OTP code.");
        return;
      }
      pushToast.success(j.message ?? "Mobile verified! Interests, uploads & chat are unlocked.");
      setVerifyOtpSent(false);
      setVerifyOtpCode("");
      await loadDashboard();
    } catch {
      pushToast.error("Network error verifying OTP.");
    } finally {
      setVerifyOtpBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="pb-10 bg-ivory min-h-[84vh]" aria-busy="true" aria-label="Loading member dashboard">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="bg-maroon-deep/90 jali rounded-3xl p-6 sm:p-8 shadow-lift min-h-[168px] animate-pulse" />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 w-32 rounded-full bg-cream border border-maroon/12 animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[340px] rounded-2xl bg-cream border border-maroon/10 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (unauth || !me) {
    return (
      <div className="py-16 bg-ivory min-h-[82vh]">
        <div className="max-w-lg mx-auto px-4 bg-cream border border-gold/45 rounded-3xl p-8 text-center space-y-4 shadow-card">
          <h1 className="font-serif text-3xl font-bold text-maroon-deep">{pt.dashUnauthTitle}</h1>
          <p className="text-sm text-ink-muted">
            {pt.dashUnauthBody}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/login" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory font-bold text-xs inline-flex items-center">
              {pt.dashSignIn}
            </Link>
            <Link href="/register" className="min-h-[44px] px-5 rounded-full border border-maroon/25 text-maroon-deep font-bold text-xs inline-flex items-center">
              {pt.dashRegister}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pct = me.profile?.profileCompletionPct ?? 25;
  const stage = me.profile?.onboardingStage ?? 0;
  // A family member sees only what the account holder allowed; the APIs enforce the same rules.
  const isFamily = Boolean(me.actingAsDelegate);
  const canEdit = !isFamily || me.actingAsDelegate?.permissions?.canEditProfile === true;

  return (
    <div className="pb-10 bg-ivory min-h-[84vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">

        {/* Member Summary & Quota Cards */}
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-6 sm:p-8 shadow-lift mb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-gold/25 border border-gold text-gold-soft font-bold">
                {me.quotas?.pricingMode === "FREE_PROMO"
                  ? isHi
                    ? "निःशुल्क लॉन्च ऑफर सक्रिय"
                    : "PROMOTIONAL FREE LAUNCH MODE"
                  : `${me.quotas?.planName} ${isHi ? "प्लान" : "PLAN"}`}
              </span>
              {me.profile?.blueShieldVerified ? (
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 font-semibold inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> {pt.blueShieldVerified}
                </span>
              ) : isFamily ? null : (
                <Link href="/app/settings" className="px-3 py-1 rounded-full bg-white/10 text-ivory underline font-semibold">
                  {pt.uploadIdBtn}
                </Link>
              )}
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              {pt.namaste} {me.profile?.firstName ?? (isHi ? "सदस्य" : "Member")}
            </h1>
            <p className="text-xs sm:text-sm text-ivory/80">
              {me.profile?.communitySlug} · {me.profile?.citySlug} · {isHi ? "स्वयं गोत्र:" : "Own Gotra:"}{" "}
              {me.profile?.ownGotra || (isHi ? "लंबित" : "Pending")}
              {me.profile?.rashi ? ` · ${isHi ? "राशि:" : "Rashi:"} ${me.profile.rashi} (${me.profile.nakshatra})` : ""}
            </p>

            {/* Progressive Completion Meter */}
            <div className="max-w-md space-y-1.5 pt-1">
              <div className="flex justify-between text-xs font-semibold">
                <span>
                  {pt.completeness} ({isHi ? "चरण" : "Stage"} {stage}/5)
                </span>
                <span className="text-gold-soft">{pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div className="h-full bg-gold rounded-full transition-all" style={{ width: `${pct}%` }} />
              </div>
              {stage < 5 && canEdit && (
                <button
                  type="button"
                  onClick={() => setStageModalOpen(true)}
                  className="text-xs font-bold text-gold-soft underline inline-flex items-center gap-1 pt-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {pt.completeNextStage} ({stage + 1}/5)
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-ivory/75">{isHi ? "आज देखे गए प्रोफ़ाइल" : "Profile Views Today"}</div>
              <div className="font-serif text-2xl font-bold text-white mt-1 tabular-nums">
                {me.quotas?.viewsUsedToday ?? 0} / {me.quotas?.dailyViewLimit ?? "∞"}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-ivory/75">{isHi ? "इस माह भेजी गई रुचियाँ" : "Interests This Month"}</div>
              <div className="font-serif text-2xl font-bold text-white mt-1 tabular-nums">
                {me.quotas?.interestsUsedThisMonth ?? 0} / {me.quotas?.monthlyInterestLimit ?? "∞"}
              </div>
            </div>
            {!isFamily && (
              <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-black/25 border border-gold/30">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-gold-soft" />
                  <span>
                    {me.quotas?.boostedUntil
                      ? `${isHi ? "बूस्ट सक्रिय:" : "Boost active until"} ${me.quotas.boostedUntil.slice(0, 10)}`
                      : isHi
                        ? "7 दिनों के लिए प्रोफ़ाइल शीर्ष पर लाएँ"
                        : "Push profile to top for 7 days"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={activateBoost}
                  className="px-3.5 py-1.5 rounded-full bg-gold text-maroon-deep font-bold"
                >
                  {isHi ? "बूस्ट सक्रिय करें" : "Boost Now"}
                </button>
              </div>
            )}
          </div>
        </div>

        {me.user?.phoneVerified === false && (
          <div className="mb-6 p-5 rounded-3xl bg-cream border border-gold/60 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-maroon-deep text-sm">
                Verify Mobile +91 {me.user.mobile} to Unlock Interests, Uploads &amp; Chat
              </div>
              <p className="text-ink-muted">
                You skipped OTP during sign-up. Confirm your number once to express interest, request photos, upload Blue-Shield ID, or start family chat.
              </p>
            </div>
            {!verifyOtpSent ? (
              <button
                type="button"
                disabled={verifyOtpBusy}
                onClick={sendPhoneVerifyOtp}
                className="min-h-[42px] px-5 rounded-full bg-maroon-deep text-ivory font-bold shrink-0"
              >
                {verifyOtpBusy ? "Sending OTP..." : "Send Verification OTP →"}
              </button>
            ) : (
              <form onSubmit={confirmPhoneVerifyOtp} className="flex flex-wrap items-center gap-2 shrink-0">
                <input aria-label="6-digit OTP"
                  value={verifyOtpCode}
                  onChange={(e) => setVerifyOtpCode(e.target.value)}
                  maxLength={6}
                  required
                  placeholder="6-digit OTP"
                  className="w-32 min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white font-bold tracking-widest text-sm"
                />
                <button
                  type="submit"
                  disabled={verifyOtpBusy}
                  className="min-h-[42px] px-5 rounded-full bg-maroon-deep text-ivory font-bold"
                >
                  {verifyOtpBusy ? "Verifying..." : "Verify Mobile"}
                </button>
              </form>
            )}
          </div>
        )}

        {toast && (
          <div className="mb-6 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex justify-between">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast("")} className="underline">Dismiss</button>
          </div>
        )}

        {/* Section Tabs */}
        <div role="tablist" className="flex flex-wrap gap-2 mb-6">
          {[
            { k: "matches", l: `${isHi ? "प्रमुख मिलान" : "Top Matches"} (${matches.length})`, i: Star },
            { k: "views", l: `${isHi ? "प्रोफ़ाइल दर्शक" : "Who Viewed You"} (${me.whoViewedCount ?? 0})`, i: Eye },
            { k: "kundlis", l: `${isHi ? "सहेजी गई कुंडलियाँ" : "Saved Kundlis"} (${me.savedKundlis?.length ?? 0})`, i: Compass },
            { k: "preferences", l: isHi ? "अनिवार्य व लचीली प्राथमिकताएँ" : "Must-Have / Flexible Preferences", i: SlidersHorizontal },
            { k: "notifications", l: `${isHi ? "सूचनाएँ" : "Alerts"} (${me.notifications?.filter((n) => !n.readAt).length ?? 0})`, i: Bell },
          ].map(({ k, l, i: Icon }) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k as typeof tab)}
              className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border ${
                tab === k ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-cream border-maroon/15 text-ink hover:border-gold"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {l}
            </button>
          ))}
        </div>

        {tab === "matches" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchesLoading && matches.length === 0
              ? Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-96 rounded-3xl border border-gold/25 bg-cream/60 animate-pulse p-6" />
                ))
              : matches.map((p) => <ProfileCard key={p.userId} profile={p} signedIn />)}
          </div>
        )}

        {tab === "views" && (
          <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">Members Who Viewed Your Profile</h2>
            {me.whoViewedYou && me.whoViewedYou.length > 0 ? (
              <div className="divide-y divide-maroon/10 text-sm">
                {me.whoViewedYou.map((v) => (
                  <div key={`${v.userId}-${v.viewedAt}`} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <strong className="text-maroon-deep">{v.displayName}</strong>
                      <span className="text-xs text-ink-muted ml-2">({v.citySlug} · {v.viewedAt.slice(0, 10)})</span>
                    </div>
                    <Link href={`/app/profile/${v.userId}`} className="px-4 py-1.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
                      View Profile →
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                {me.whoViewedCount ? `${me.whoViewedCount} members viewed your profile. Upgrade to Gold/Platinum to unlock viewer names.` : "No recent profile views yet — try boosting your profile!"}
              </p>
            )}
          </div>
        )}

        {tab === "kundlis" && (
          <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Saved Family Horoscopes</h2>
              <Link href="/free-kundli" className="px-4 py-2 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
                + Add / Compute New Kundli
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {me.savedKundlis?.map((k) => (
                <div key={k.id} className="p-4 rounded-2xl bg-white border border-maroon/12 flex items-center justify-between gap-3">
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-maroon-deep text-sm">{k.label}</div>
                    <div className="text-ink-muted">
                      DOB: {k.personPayload.dob ?? "—"} · {k.personPayload.place ?? "Delhi"}
                    </div>
                    {k.computedSummary && (
                      <div className="text-gold-dark font-semibold">
                        Rashi: {k.computedSummary.rashi} · Nakshatra: {k.computedSummary.nakshatra} · {k.computedSummary.manglik}
                      </div>
                    )}
                  </div>
                  {!isFamily && (
                    <button
                      type="button"
                      aria-label="Delete saved kundli"
                      onClick={() => setConfirmDeleteKundliId(k.id)}
                      className="p-2 text-rose-700 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "preferences" && (
          <form onSubmit={savePreferences} className="bg-cream border border-gold/35 rounded-3xl p-6 sm:p-8 space-y-6 text-sm">
            <div>
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">6-Matrix Partner Criteria &amp; Strictness Switches</h2>
              <p className="text-xs text-ink-muted mt-1">
                Toggle whether criteria act as strict <strong>Must-Have</strong> filters or soft <strong>Flexible</strong> ranking preferences.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Min Age</label>
                <input aria-label="Min Age" type="number" min={18} max={70} value={prefForm.ageMin} onChange={(e) => setPrefForm({ ...prefForm, ageMin: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block font-bold mb-1">Max Age</label>
                <input aria-label="Max Age" type="number" min={18} max={75} value={prefForm.ageMax} onChange={(e) => setPrefForm({ ...prefForm, ageMax: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block font-bold mb-1">Height Min (cm)</label>
                <input aria-label="Height Min (cm)" type="number" min={120} max={220} value={prefForm.heightMinCm} onChange={(e) => setPrefForm({ ...prefForm, heightMinCm: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block font-bold mb-1">Height Max (cm)</label>
                <input aria-label="Height Max (cm)" type="number" min={130} max={225} value={prefForm.heightMaxCm} onChange={(e) => setPrefForm({ ...prefForm, heightMaxCm: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block font-bold mb-1">Weight Min (kg)</label>
                <input aria-label="Weight Min (kg)" type="number" min={35} max={150} value={prefForm.weightMinKg} onChange={(e) => setPrefForm({ ...prefForm, weightMinKg: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block font-bold mb-1">Min Gunas (/36)</label>
                <input aria-label="Min Gunas (/36)" type="number" min={0} max={36} value={prefForm.preferKundliGunaMin} onChange={(e) => setPrefForm({ ...prefForm, preferKundliGunaMin: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-gold-dark">Must-Have vs Flexible Switches</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {STRICT_RULES.map((r) => {
                  const isStrict = strictList.includes(r.key);
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() =>
                        setStrictList((prev) =>
                          prev.includes(r.key) ? prev.filter((k) => k !== r.key) : [...prev, r.key]
                        )
                      }
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 ${
                        isStrict ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-white border-maroon/15 text-ink"
                      }`}
                    >
                      <span className="font-semibold">{r.label}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isStrict ? "bg-gold text-maroon-deep" : "bg-ivory text-ink-muted"}`}>
                        {isStrict ? "MUST-HAVE" : "FLEXIBLE"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {canEdit ? (
              <button type="submit" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
                Save Match Preferences →
              </button>
            ) : (
              <p className="text-xs text-ink-muted">You can view these preferences. Only the member, or a family member they allow to edit, can change them.</p>
            )}
          </form>
        )}

        {tab === "notifications" && (
          <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Activity Alerts</h2>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/profile/me", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "mark_notifications_read" }),
                  });
                  loadDashboard();
                }}
                className="text-xs underline font-bold text-maroon-deep"
              >
                Mark all read
              </button>
            </div>
            <div className="divide-y divide-maroon/10 text-xs">
              {me.notifications?.length ? (
                me.notifications.map((n) => (
                  <Link key={n.id} href={n.href} className="block py-3 hover:bg-ivory rounded-xl px-2">
                    <div className="font-bold text-maroon-deep">{n.title}</div>
                    <div className="text-ink-muted mt-0.5">{n.body}</div>
                  </Link>
                ))
              ) : (
                <p className="text-ink-muted py-2">You are all caught up.</p>
              )}
            </div>
          </div>
        )}
      </div>

      <StageCompletionModal
        open={stageModalOpen}
        initialStage={(me.profile?.onboardingStage ?? 0) + 1}
        initialData={
          me.profile
            ? {
                ...me.profile,
                prompts: (me.prompts ?? []).map((pr) => ({
                  q: pr.promptQuestion ?? pr.q ?? "",
                  a: pr.promptAnswer ?? pr.a ?? "",
                })),
              }
            : undefined
        }
        onClose={() => setStageModalOpen(false)}
        onCompleted={loadDashboard}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteKundliId)}
        title="Delete Saved Kundli?"
        description="This removes the saved birth chart from your family dashboard permanently."
        confirmLabel="Delete Chart"
        tone="danger"
        onCancel={() => setConfirmDeleteKundliId(null)}
        onConfirm={() => {
          if (confirmDeleteKundliId) void deleteSavedKundli(confirmDeleteKundliId);
        }}
      />
    </div>
  );
}
