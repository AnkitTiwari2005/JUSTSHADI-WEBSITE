"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Smartphone, KeyRound, ShieldCheck } from "lucide-react";
import { safeRedirectPath } from "@justshadi/shared/utils";
import { useToast } from "@/components/ToastProvider";

export function LoginClient({
  showDemoQuickSignIn = false,
  nextPath = "/app",
}: {
  showDemoQuickSignIn?: boolean;
  nextPath?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = useState<"otp" | "password">("otp");
  const [mobile, setMobile] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  function resolveDestination(role?: string) {
    if (role && !["MEMBER", "PARENT_DELEGATE"].includes(role)) return "/studio";
    return safeRedirectPath(nextPath, "/app");
  }

  async function handleOtpSend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, purpose: "login" }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; message?: string; otpPreviewCode?: string };
      if (!res.ok) {
        const m = json.error ?? "Unable to send OTP.";
        setErr(m);
        toast.error(m);
        return;
      }
      setOtpSent(true);
      if (json.otpPreviewCode) setOtpCode(json.otpPreviewCode);
      const okMsg = json.message ?? "OTP sent to your mobile.";
      setMsg(okMsg);
      toast.success(okMsg);
    } catch {
      const m = "Network error sending OTP.";
      setErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  async function handleOtpVerify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, code: otpCode, purpose: "login" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        credentialsReset?: boolean;
        notice?: string;
        user?: { role: string };
      };
      if (!res.ok) {
        const m = json.error ?? "Incorrect OTP.";
        setErr(m);
        toast.error(m);
        return;
      }
      if (json.credentialsReset && json.notice) {
        toast.warning(json.notice);
      } else {
        toast.success("Signed in successfully.");
      }
      router.push(resolveDestination(json.user?.role));
      router.refresh();
    } catch {
      const m = "Connection error verifying OTP.";
      setErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; user?: { role: string } };
      if (!res.ok) {
        const m = json.error ?? "Sign-in failed.";
        setErr(m);
        toast.error(m);
        return;
      }
      toast.success("Signed in successfully.");
      router.push(resolveDestination(json.user?.role));
      router.refresh();
    } catch {
      const m = "Connection error signing in.";
      setErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  async function demoSignIn(preset: "groom" | "bride" | "admin", dest: string) {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset }),
      });
      if (res.ok) {
        toast.success(`Signed in with staging ${preset} profile.`);
        router.push(dest);
        router.refresh();
      } else {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        const m = j.error ?? "Demo login failed.";
        setErr(m);
        toast.error(m);
      }
    } catch {
      const m = "Network error during demo login.";
      setErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
          <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 flex flex-col justify-between space-y-6 shadow-lift">
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">Welcome Back</span>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">Sign in safely to JustShadi</h1>
              <p className="text-sm text-ivory/85 leading-relaxed">
                Your photos, family details and chats remain strictly gated. Sign in with registered Mobile OTP or Email/Mobile &amp; Password — never public Member IDs.
              </p>
            </div>
            <div className="text-xs text-gold-soft flex items-center gap-2">
              <Smartphone className="w-4 h-4 shrink-0" /> One account syncs across Web, Studio Admin &amp; Mobile Apps.
            </div>
          </div>

          <div className="bg-cream border border-gold/40 rounded-3xl p-8 space-y-5 shadow-card text-sm">
            <div role="group" aria-label="Sign in method" className="inline-flex bg-ivory-deep p-1 rounded-full border border-maroon/10 text-xs font-bold">
              <button
                type="button"
                aria-pressed={mode === "otp"}
                onClick={() => {
                  setMode("otp");
                  setErr("");
                  setMsg("");
                }}
                className={`min-h-[38px] px-4 py-1.5 rounded-full transition-colors ${mode === "otp" ? "bg-maroon-deep text-ivory" : "text-ink-muted"}`}
              >
                Mobile OTP Login
              </button>
              <button
                type="button"
                aria-pressed={mode === "password"}
                onClick={() => {
                  setMode("password");
                  setErr("");
                  setMsg("");
                }}
                className={`min-h-[38px] px-4 py-1.5 rounded-full transition-colors ${mode === "password" ? "bg-maroon-deep text-ivory" : "text-ink-muted"}`}
              >
                Email &amp; Password
              </button>
            </div>

            {mode === "otp" ? (
              !otpSent ? (
                <form onSubmit={handleOtpSend} className="space-y-4">
                  <div>
                    <label htmlFor="lg-mob" className="block text-xs font-semibold mb-1">Registered 10-digit Mobile (+91)</label>
                    <input
                      id="lg-mob"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="e.g. 9000000001"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white"
                    />
                  </div>
                  <button disabled={busy} type="submit" className="min-h-[48px] w-full py-3 rounded-xl bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors">
                    {busy ? "Sending OTP..." : "Send Secure OTP →"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleOtpVerify} className="space-y-4">
                  <div>
                    <label htmlFor="lg-otp" className="block text-xs font-semibold mb-1">Enter 6-digit OTP for +91 {mobile}</label>
                    <input
                      id="lg-otp"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white tracking-widest font-bold"
                    />
                  </div>
                  <button disabled={busy} type="submit" className="min-h-[48px] w-full py-3 rounded-xl bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors">
                    {busy ? "Verifying..." : "Verify & Sign In →"}
                  </button>
                  <button type="button" onClick={() => setOtpSent(false)} className="text-xs underline text-ink-muted">
                    Change mobile number
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handlePasswordLogin} className="space-y-3.5">
                <div>
                  <label htmlFor="lg-id" className="block text-xs font-semibold mb-1">Mobile Number or Email</label>
                  <input
                    id="lg-id"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or 10-digit mobile"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="lg-pw" className="block text-xs font-semibold mb-1">Password</label>
                  <div className="relative">
                    <input
                      id="lg-pw"
                      type={showPw ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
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
                </div>
                <button disabled={busy} type="submit" className="min-h-[48px] w-full py-3 rounded-xl bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors">
                  {busy ? "Signing in..." : "Sign In →"}
                </button>
              </form>
            )}

            {err && <p role="alert" className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 p-3 rounded-xl">{err}</p>}
            {msg && <p role="status" className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded-xl">{msg}</p>}

            <div className="flex justify-between text-xs text-ink-muted pt-3 border-t border-maroon/10">
              <Link
                href={nextPath !== "/app" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
                className="underline text-maroon-deep font-semibold"
              >
                New? Register Free in 45s
              </Link>
              <Link href="/forgot-password" className="underline">Reset Password</Link>
            </div>
          </div>
        </div>

        {showDemoQuickSignIn && (
          <div className="bg-cream border border-gold/40 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-gold-dark shrink-0 mt-0.5" />
              <div>
                <strong className="text-maroon-deep block">Staging Demo Access (Synthetic Accounts Only)</strong>
                <span className="text-ink-muted">Test Member Dashboard, Swipe, Chat, Upgrade &amp; Rohini Studio Admin immediately:</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => demoSignIn("groom", nextPath !== "/app" ? nextPath : "/app")}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-maroon-deep text-ivory font-bold inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-gold-soft" /> Demo Groom (Rohan)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => demoSignIn("bride", nextPath !== "/app" ? nextPath : "/app")}
                className="min-h-[38px] px-4 py-1.5 rounded-full border border-maroon/25 bg-white text-maroon-deep font-bold"
              >
                Demo Bride (Anika)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => demoSignIn("admin", "/studio")}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-gold text-maroon-deep font-bold"
              >
                Rohini Studio Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
