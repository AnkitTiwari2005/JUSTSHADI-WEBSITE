"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Eye, EyeOff, KeyRound, Lock, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import { MandapCrestLogo, VedicMandalaMedallion } from "@/components/BespokeSvgElements";
import { useToast } from "@/components/ToastProvider";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import type { AdminOtpChannelStatus } from "@/lib/admin-auth";

export type AdminPortalInitialMode = "login" | "member_conflict" | "studio";

export function AdminPortalClient({
  initialMode,
  deliveryMode,
  memberDisplayName,
}: {
  initialMode: AdminPortalInitialMode;
  deliveryMode: AdminOtpChannelStatus["deliveryMode"];
  memberDisplayName?: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [portalMode, setPortalMode] = useState<AdminPortalInitialMode>(initialMode);
  const [authTab, setAuthTab] = useState<"password" | "otp">("password");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const [otpIdentifier, setOtpIdentifier] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  if (portalMode === "studio") {
    return (
      <StudioWorkspace
        onSignedOut={() => {
          setPortalMode("login");
          setPassword("");
          setOtpCode("");
          setOtpSent(false);
          setErrorMsg("");
          setStatusMsg("");
        }}
      />
    );
  }

  async function handleMemberSignOut() {
    setBusy(true);
    setErrorMsg("");
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("justshadi:auth-changed"));
      }
      setPortalMode("login");
      toast.info("Member session signed out cleanly.");
      router.refresh();
    } catch {
      toast.error("Unable to sign out right now.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error ?? "Invalid staff credentials.");
        return;
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("justshadi:auth-changed"));
      }
      toast.success("Welcome back to Rohini Studio Desk.");
      setPortalMode("studio");
      router.refresh();
    } catch {
      setErrorMsg("Unable to reach authentication server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleOtpSend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: otpIdentifier.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error ?? "Unable to dispatch Admin OTP.");
        return;
      }
      setOtpSent(true);
      const okMsg = json.message ?? "If this staff account exists, a verification code has been dispatched.";
      setStatusMsg(okMsg);
      toast.success("Admin verification code dispatched.");
    } catch {
      setErrorMsg("Network error dispatching Admin OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleOtpVerify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: otpIdentifier.trim(), code: otpCode.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error ?? "Invalid or expired Admin OTP code.");
        return;
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("justshadi:auth-changed"));
      }
      toast.success("Staff OTP verified. Opening Studio Desk.");
      setPortalMode("studio");
      router.refresh();
    } catch {
      setErrorMsg("Connection error verifying Admin OTP.");
    } finally {
      setBusy(false);
    }
  }

  const deliveryNote =
    deliveryMode === "email_and_sms"
      ? "6-digit Admin code is sent to both your registered staff email and mobile SMS."
      : deliveryMode === "email"
      ? "6-digit Admin code is sent to your registered staff email address."
      : deliveryMode === "sms"
      ? "6-digit Admin code is sent via SMS to your registered staff mobile number."
      : deliveryMode === "server_log"
      ? "Preview console mode active: code is written to deployment server logs until Resend Email or MSG91 SMS keys are configured."
      : "Admin OTP delivery is disabled in production until Email or SMS provider keys are configured. Sign in with Staff ID & Password.";

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col justify-center px-4 py-10 sm:py-14">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Executive Brand Panel */}
        <section className="lg:col-span-5 bg-[#2D0812] text-[#FAF6EF] rounded-3xl p-7 sm:p-9 flex flex-col justify-between gap-8 shadow-lift relative overflow-hidden border border-[#C89B3C]/35">
          <div className="pointer-events-none absolute -bottom-16 -right-16 w-52 h-52 opacity-10">
            <VedicMandalaMedallion className="w-full h-full" />
          </div>

          <div className="space-y-4 relative z-10">
            <div className="inline-flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-[#3D0D1A] border border-[#E2B45C]/45 flex items-center justify-center shadow-lg shrink-0">
                <MandapCrestLogo className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E2B45C]">
                  Sector 15 Rohini · Est. 2005
                </p>
                <div className="font-serif text-2xl font-bold tracking-tight text-white">JustShadi Studio</div>
              </div>
            </div>

            <div className="h-px w-full bg-gradient-to-r from-[#E2B45C]/60 via-[#E2B45C]/20 to-transparent" />

            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-[1.15]">
              Executive Admin &amp; Matchmaker Desk
            </h1>
            <p className="text-sm text-[#FAF6EF]/85 leading-relaxed">
              Dedicated staff access for Super Admin, Relationship Managers, and KYC Moderators. Completely isolated from public member accounts and matchmaking portals.
            </p>
          </div>

          <div className="space-y-2.5 text-xs text-[#F3E5AB] relative z-10 pt-4 border-t border-[#F3E5AB]/15">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E2B45C] shrink-0" />
              <span>Supports Staff ID (<code className="font-mono text-white">JS-STAFF-01</code>), Email, or Mobile</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#E2B45C] shrink-0" />
              <span>Zero indexing · Full RBAC audit logging enabled</span>
            </div>
          </div>
        </section>

        {/* Form Card */}
        <section className="lg:col-span-7 bg-[#FFFDF9] border border-maroon/20 rounded-3xl p-6 sm:p-9 shadow-card flex flex-col justify-between gap-6 relative overflow-hidden">
          {portalMode === "member_conflict" ? (
            <div className="my-auto space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950">
                <ShieldCheck className="w-4 h-4 text-amber-800" /> Member Session Isolated
              </div>
              <h2 className="font-serif text-3xl font-bold text-maroon-deep">
                Signed in as {memberDisplayName || "Member"}
              </h2>
              <p className="text-sm text-[#5A444B] leading-relaxed">
                Public member sessions cannot enter Studio Desk. Sign out of the active member session first to authenticate with authorized Staff credentials.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleMemberSignOut()}
                  className="min-h-[46px] px-6 rounded-full bg-maroon-deep text-ivory text-xs sm:text-sm font-bold inline-flex items-center gap-2 hover:bg-maroon transition-colors disabled:opacity-60"
                >
                  <LogOut className="w-4 h-4" />
                  {busy ? "Signing out..." : "Sign Out Member & Continue to Admin"}
                </button>
                <Link
                  href="/app"
                  className="min-h-[46px] px-5 rounded-full border border-maroon/25 text-maroon-deep text-xs sm:text-sm font-semibold inline-flex items-center hover:border-gold"
                >
                  Return to Member Portal →
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#7A5612]">
                    Authorized Personnel Only
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep mt-0.5">
                    Sign In to Studio Desk
                  </h2>
                </div>

                {/* Method Switcher */}
                <div
                  role="group"
                  aria-label="Admin authentication method"
                  className="inline-flex bg-[#FAF6EF] p-1 rounded-full border border-maroon/15 text-xs font-bold"
                >
                  {([
                    ["password", "ID & Password", KeyRound],
                    ["otp", "Staff OTP", Smartphone],
                  ] as const).map(([key, label, Icon]) => {
                    const active = authTab === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setAuthTab(key);
                          setErrorMsg("");
                          setStatusMsg("");
                        }}
                        className={`relative min-h-[38px] px-3.5 sm:px-4 rounded-full inline-flex items-center gap-1.5 transition-colors ${
                          active ? "text-ivory" : "text-[#5A444B] hover:text-maroon-deep"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="adminAuthTabPill"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full bg-maroon-deep"
                          />
                        )}
                        <Icon className="w-3.5 h-3.5 relative z-10" />
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {errorMsg && (
                <div role="alert" className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-900">
                  {errorMsg}
                </div>
              )}

              {statusMsg && (
                <div role="status" className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                  {statusMsg}
                </div>
              )}

              {authTab === "password" ? (
                <form onSubmit={handlePasswordLogin} className="space-y-4">
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-bold text-maroon-deep">Staff ID, Official Email, or Registered Mobile</span>
                    <input
                      required
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="JS-STAFF-01, studio@justshadi.in, or 9250231375"
                      className="w-full min-h-[46px] px-4 rounded-xl border border-maroon/25 bg-white text-base sm:text-sm text-ink focus:outline-none focus:border-maroon"
                    />
                  </label>

                  <label className="block space-y-1.5 text-xs">
                    <span className="font-bold text-maroon-deep">Staff Password</span>
                    <div className="relative">
                      <input
                        required
                        type={showPw ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter Studio password"
                        className="w-full min-h-[46px] px-4 pr-12 rounded-xl border border-maroon/25 bg-white text-base sm:text-sm text-ink focus:outline-none focus:border-maroon"
                      />
                      <button
                        type="button"
                        aria-pressed={showPw}
                        aria-label={showPw ? "Hide password" : "Show password"}
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#5A444B] hover:text-maroon-deep"
                      >
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] rounded-full bg-maroon-deep text-ivory text-sm font-bold hover:bg-maroon transition-colors disabled:opacity-60 shadow-sm"
                  >
                    {busy ? "Verifying Staff Session..." : "Sign In to Studio Desk →"}
                  </button>
                </form>
              ) : !otpSent ? (
                <form onSubmit={handleOtpSend} className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-[#FAF6EF] border border-gold/40 text-xs text-[#5A444B] leading-relaxed">
                    {deliveryNote}
                  </div>
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-bold text-maroon-deep">Staff ID, Registered Email, or 10-Digit Mobile</span>
                    <input
                      required
                      type="text"
                      autoComplete="username"
                      value={otpIdentifier}
                      onChange={(e) => setOtpIdentifier(e.target.value)}
                      placeholder="JS-STAFF-01, studio@justshadi.in, or 9250231375"
                      className="w-full min-h-[46px] px-4 rounded-xl border border-maroon/25 bg-white text-base sm:text-sm text-ink focus:outline-none focus:border-maroon"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy || deliveryMode === "unconfigured"}
                    className="w-full min-h-[48px] rounded-full bg-maroon-deep text-ivory text-sm font-bold hover:bg-maroon transition-colors disabled:opacity-50 shadow-sm"
                  >
                    {busy ? "Dispatching Admin OTP..." : "Send 6-Digit Staff OTP →"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleOtpVerify} className="space-y-4">
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-bold text-maroon-deep">Enter 6-Digit Admin Code ({otpIdentifier})</span>
                    <input
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="6-digit OTP"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-maroon/25 bg-white text-base font-bold tracking-[0.35em] text-center text-maroon-deep focus:outline-none focus:border-maroon"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy || otpCode.length !== 6}
                    className="w-full min-h-[48px] rounded-full bg-maroon-deep text-ivory text-sm font-bold hover:bg-maroon transition-colors disabled:opacity-50 shadow-sm"
                  >
                    {busy ? "Verifying Code..." : "Verify & Enter Studio Desk →"}
                  </button>
                  <div className="flex items-center justify-between text-xs text-[#5A444B]">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setErrorMsg("");
                        setStatusMsg("");
                      }}
                      className="underline font-semibold hover:text-maroon-deep"
                    >
                      Change Staff Identifier
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(e) => void handleOtpSend(e)}
                      className="underline font-semibold text-maroon-deep"
                    >
                      Resend OTP
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-maroon/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5A444B]">
            <Link href="/" className="font-semibold text-maroon-deep hover:underline">
              &larr; Return to JustShadi Home
            </Link>
            <span>Need a password reset? Contact Super Admin.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
