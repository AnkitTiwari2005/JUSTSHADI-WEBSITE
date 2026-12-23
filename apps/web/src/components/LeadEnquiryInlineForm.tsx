"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, PhoneCall } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { useToast } from "@/components/ToastProvider";

export function LeadEnquiryInlineForm({
  source,
  serviceSlug,
  heading = "Request a Confidential Callback",
  buttonLabel = "Submit Request →",
}: {
  source: "service" | "elite" | "pandit_ji" | "contact";
  serviceSlug?: string;
  heading?: string;
  buttonLabel?: string;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [okMsg, setOkMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    setOkMsg("");
    setErrMsg("");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          serviceSlug,
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          city: fd.get("city"),
          profileFor: fd.get("profileFor"),
          message: fd.get("message"),
          acceptedPrivacy: fd.get("acceptedPrivacy") === "on",
          website: "",
        }),
      });
      const j = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok) {
        const err = j.error ?? "Please verify all fields.";
        setErrMsg(err);
        toast.error(err);
        return;
      }
      const msg = j.message ?? "Submitted cleanly! Our Rohini desk will call you shortly.";
      setOkMsg(msg);
      toast.success(msg);
      form.reset();
    } catch {
      const err = `Connection error — please call ${BRAND_INFO.phoneDisplay}.`;
      setErrMsg(err);
      toast.error(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-2xl font-bold text-maroon-deep">{heading}</h3>
        <a href={BRAND_INFO.phoneHref} className="text-xs font-bold text-gold-dark inline-flex items-center gap-1">
          <PhoneCall className="w-3.5 h-3.5" /> {BRAND_INFO.phoneDisplay}
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <input aria-label="Your Name" name="name" required placeholder="Your Name *" className="min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white" />
        <input aria-label="10-digit Mobile (+91)" name="mobile" type="tel" inputMode="numeric" required placeholder="10-digit Mobile (+91) *" className="min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <input aria-label="City / NCR Location" name="city" placeholder="City / NCR Location" className="min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white" />
        <select aria-label="Profile is for" name="profileFor" defaultValue="son" className="min-h-[44px] px-3.5 rounded-xl border border-maroon/20 bg-white">
          <option value="son">Enquiring for Son</option>
          <option value="daughter">Enquiring for Daughter</option>
          <option value="myself">Enquiring for Self</option>
          <option value="sibling">Sibling / Family</option>
        </select>
      </div>
      <textarea aria-label="Preferred communities, Gotra, budget or timeline notes" name="message" rows={3} placeholder="Preferred communities, Gotra, budget or timeline notes..." className="w-full p-3.5 rounded-xl border border-maroon/20 bg-white" />
      <label className="flex items-start gap-2 text-xs text-ink-muted">
        <input type="checkbox" name="acceptedPrivacy" required className="mt-0.5 accent-maroon" />
        <span>I consent under JustShadi&apos;s <Link href="/privacy" className="underline text-maroon-deep font-semibold">DPDP Privacy Notice</Link>.</span>
      </label>

      {errMsg && <div role="alert" className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">{errMsg}</div>}
      {okMsg && (
        <div role="status" className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {okMsg}
        </div>
      )}

      <button disabled={busy} type="submit" className="min-h-[46px] px-7 rounded-full bg-maroon-deep text-ivory font-bold text-xs hover:bg-maroon transition-colors">
        {busy ? "Recording Request..." : buttonLabel}
      </button>
    </form>
  );
}
