"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ShieldCheck, Lock, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

// Rendered per request so the middleware nonce reaches its scripts.
export const dynamic = "force-dynamic";
export default function ActivateOfficeProfilePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const token = params?.token ?? "";

  const [info, setInfo] = useState<{ firstName: string; communitySlug: string; maskedMobile: string } | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [c1, setC1] = useState(false);
  const [c2, setC2] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState("");

  useEffect(() => {
    if (!token) return;
    fetch(`/api/auth/activate?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((j: { ok?: boolean; error?: string; firstName?: string; communitySlug?: string; maskedMobile?: string }) => {
        if (!j.ok) setLoadErr(j.error ?? "Invalid activation link.");
        else setInfo({ firstName: j.firstName ?? "Member", communitySlug: j.communitySlug ?? "", maskedMobile: j.maskedMobile ?? "" });
      })
      .catch(() => setLoadErr("Could not verify activation token."));
  }, [token]);

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSubmitErr("");
    try {
      const res = await fetch("/api/auth/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password,
          acceptedTermsPrivacy: c1,
          acceptedOfficeBiodata: c2,
        }),
      });
      const j = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        const m = j.error ?? "Activation failed.";
        setSubmitErr(m);
        toast.error(m);
        return;
      }
      toast.success("Profile activated cleanly! Welcome to JustShadi.");
      router.push("/app");
      router.refresh();
    } catch {
      const m = "Network error activating profile.";
      setSubmitErr(m);
      toast.error(m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="py-14 bg-ivory min-h-[82vh]">
      <div className="max-w-lg mx-auto px-4">
        <div className="bg-cream border border-gold/45 rounded-3xl p-8 shadow-card space-y-5 text-sm">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-dark">
            <ShieldCheck className="w-4 h-4" /> Rohini Office Biodata Activation
          </div>
          {loadErr ? (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl font-bold text-maroon-deep">Activation Link Expired</h1>
              <p className="text-xs text-rose-800 bg-rose-50 p-4 rounded-xl border border-rose-200">{loadErr}</p>
              <Link href="/contact" className="inline-flex min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold items-center">
                Request New Link From Rohini Desk →
              </Link>
            </div>
          ) : !info ? (
            <p className="text-xs text-ink-muted">Validating one-time secure link...</p>
          ) : (
            <form onSubmit={handleActivate} className="space-y-4">
              <h1 className="font-serif text-3xl font-bold text-maroon-deep">
                Welcome, {info.firstName}
              </h1>
              <p className="text-xs text-ink-muted leading-relaxed">
                Your family biodata ({info.communitySlug} · {info.maskedMobile}) was prepared at our Rohini desk. Set your own private password below — JustShadi never sends passwords over WhatsApp.
              </p>

              <div>
                <label className="block text-xs font-semibold mb-1">Choose Private Password (min 8 characters) *</label>
                <div className="relative">
                  <input aria-label="Choose Private Password (min 8 characters)"
                    type={showPw ? "text" : "password"}
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 pr-12 rounded-xl border border-maroon/20 bg-white"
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

              <label className="flex items-start gap-2 text-xs text-ink-muted">
                <input type="checkbox" checked={c1} onChange={(e) => setC1(e.target.checked)} required className="mt-0.5 accent-maroon" />
                <span>I confirm my explicit DPDP Act 2023 consent to JustShadi&apos;s <Link href="/privacy" className="underline text-maroon-deep">Privacy Policy</Link> &amp; <Link href="/terms" className="underline text-maroon-deep">Terms</Link>.</span>
              </label>

              <label className="flex items-start gap-2 text-xs text-ink-muted">
                <input type="checkbox" checked={c2} onChange={(e) => setC2(e.target.checked)} required className="mt-0.5 accent-maroon" />
                <span>I confirm accuracy of the biodata submitted by my family to Bhagyodya Matrimonial Centre.</span>
              </label>

              {submitErr && <div className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs">{submitErr}</div>}

              <button disabled={busy} type="submit" className="w-full min-h-[48px] rounded-xl bg-maroon-deep text-ivory font-bold text-sm flex items-center justify-center gap-2">
                <Lock className="w-4 h-4 text-gold-soft" />
                {busy ? "Activating..." : "Activate Account & Review Matches →"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
