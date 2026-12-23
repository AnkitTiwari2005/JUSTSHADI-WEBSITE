"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldCheck, KeyRound, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request_otp", mobile }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; message?: string; otpPreviewCode?: string };
      if (!res.ok) {
        const m = json.error ?? "Unable to send reset code.";
        setErr(m);
        toast.error(m);
        return;
      }
      if (json.otpPreviewCode) setCode(json.otpPreviewCode);
      const okMsg = json.message ?? "Reset OTP generated.";
      setMsg(okMsg);
      toast.info(okMsg);
      setStep("reset");
    } catch {
      const m = "Network error requesting password reset code.";
      setErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_password", mobile, code, newPassword }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok) {
        const m = json.error ?? "Could not reset password.";
        setErr(m);
        toast.error(m);
        return;
      }
      const okMsg = json.message ?? "Password updated cleanly.";
      setMsg(okMsg);
      toast.success(okMsg);
      setStep("done");
    } catch {
      const m = "Network error resetting password.";
      setErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="py-14 bg-ivory min-h-[82vh]">
      <div className="max-w-md mx-auto px-4">
        <div className="bg-cream border border-gold/45 rounded-3xl p-7 sm:p-8 shadow-card space-y-5 text-sm">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Account Recovery
            </span>
            <h1 className="font-serif text-3xl font-bold text-maroon-deep">Reset Password Safely</h1>
            <p className="text-xs text-ink-muted">
              Single-use 6-digit OTP reset. Passwords are strictly hashed and never sent over WhatsApp. Resetting signs out all prior devices.
            </p>
          </div>

          {step === "request" && (
            <form onSubmit={requestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Registered 10-digit Mobile (+91)</label>
                <input aria-label="Registered 10-digit Mobile (+91)"
                  required
                  type="tel"
                  inputMode="numeric"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="e.g. 9000000001"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white"
                />
              </div>
              <button disabled={busy} type="submit" className="min-h-[46px] w-full rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
                {busy ? "Sending Code..." : "Send Password Reset OTP →"}
              </button>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={submitReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">6-digit Reset OTP</label>
                <input aria-label="6-digit Reset OTP"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white font-bold tracking-widest"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">New Password (min 8 chars)</label>
                <div className="relative">
                  <input aria-label="New Password (min 8 chars)"
                    required
                    minLength={8}
                    type={showPw ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 pr-12 rounded-xl border border-maroon/20 bg-white"
                  />
                  <button
                    type="button"
                    aria-pressed={showPw}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-ink-muted"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button disabled={busy} type="submit" className="min-h-[46px] w-full rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
                {busy ? "Updating..." : "Update Password & Revoke Old Sessions →"}
              </button>
            </form>
          )}

          {step === "done" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <KeyRound className="w-4 h-4 shrink-0" /> {msg}
              </div>
              <Link href="/login" className="min-h-[46px] w-full rounded-xl bg-maroon-deep text-ivory font-bold text-xs flex items-center justify-center">
                Sign In With New Password →
              </Link>
            </div>
          )}

          {err && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">{err}</div>}
          {msg && step === "reset" && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

          <div className="text-center text-xs text-ink-muted pt-2 border-t border-maroon/10">
            <Link href="/login" className="underline text-maroon-deep font-semibold">← Back to Sign In</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
