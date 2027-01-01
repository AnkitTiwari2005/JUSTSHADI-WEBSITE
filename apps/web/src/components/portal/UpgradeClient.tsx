"use client";

import { peekPortal, rememberPortal } from "@/lib/portal-cache";
import { GST_STATES } from "@/lib/gst-states";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Crown, FileText, ShieldCheck, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { BRAND_INFO, MEMBERSHIP_PLANS } from "@justshadi/shared";
import { useLanguage } from "@/components/LanguageContext";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  totalInr: number;
  issuedAt: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

type BillingStatus = {
        pricingMode: "FREE_PROMO" | "PAID_ACTIVE";
        plans?: { code: string; name?: string; monthlyInr: number; annualInr: number; features?: string[] }[];
        activeSubscription: { planCode: string; endsAt: string } | null;
        invoices: InvoiceRow[];
      };

function UpgradeInner() {
  const sp = useSearchParams();
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isHi = lang === "hi";
  const initialPlan = (sp.get("plan") ?? "gold").toUpperCase();
  const initialCycle = sp.get("cycle") === "annual" ? "annual" : "monthly";

  const [selectedPlan, setSelectedPlan] = useState(initialPlan === "FREE" ? "GOLD" : initialPlan);
  const [cycle, setCycle] = useState<"monthly" | "annual">(initialCycle);
  const [gstin, setGstin] = useState("");
  const [billingState, setBillingState] = useState("");
  const [pricingMode, setPricingMode] = useState<"FREE_PROMO" | "PAID_ACTIVE">("FREE_PROMO");
  const [livePlans, setLivePlans] = useState(MEMBERSHIP_PLANS);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [activeSub, setActiveSub] = useState<{ planCode: string; endsAt: string } | null>(null);
  const [sandboxOrder, setSandboxOrder] = useState<{ orderId: string; amountInr: number; planName: string } | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const showBilling = useCallback((j: BillingStatus) => {
    setPricingMode(j.pricingMode);
    if (Array.isArray(j.plans) && j.plans.length > 0) {
      const byCode = new Map(j.plans.map((p) => [p.code, p]));
      setLivePlans(
        MEMBERSHIP_PLANS.map((base) => {
          const dbPlan = byCode.get(base.code);
          if (!dbPlan) return base;
          return {
            ...base,
            name: dbPlan.name || base.name,
            monthlyInr: Number.isFinite(dbPlan.monthlyInr) ? dbPlan.monthlyInr : base.monthlyInr,
            annualInr: Number.isFinite(dbPlan.annualInr) ? dbPlan.annualInr : base.annualInr,
            features: Array.isArray(dbPlan.features) && dbPlan.features.length > 0 ? dbPlan.features : base.features,
          };
        })
      );
    }
    setActiveSub(j.activeSubscription);
    setInvoices(j.invoices ?? []);
  }, []);

  const loadBilling = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/status", { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      if (!res.ok) return;
      const j = (await res.json()) as BillingStatus;
      rememberPortal("/api/billing/status", j);
      showBilling(j);
    } catch {
      toast.error("Failed to load membership billing status.");
    }
  }, [toast]);

  useEffect(() => {
    const seen = peekPortal<BillingStatus>("/api/billing/status");
    if (seen) showBilling(seen);
    void loadBilling();
  }, [loadBilling, showBilling]);

  async function verifyAndActivate(payload: {
    razorpayOrderId: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  }) {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/billing/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, customerGstin: gstin }),
      });
      const j = (await res.json()) as { ok?: boolean; error?: string; invoiceNumber?: string };
      if (!res.ok) {
        const m = j.error ?? "Verification failed.";
        setErr(m);
        toast.error(m);
        return;
      }
      setSandboxOrder(null);
      const okMsg = `Membership upgraded! GST Invoice ${j.invoiceNumber} generated below.`;
      setMsg(okMsg);
      toast.success(okMsg);
      void loadBilling();
    } catch {
      toast.error("Network error verifying payment.");
    } finally {
      setBusy(false);
    }
  }

  async function startCheckout() {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch("/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode: selectedPlan, billingCycle: cycle, customerGstin: gstin, billingState: billingState || undefined }),
      });
      const j = (await res.json()) as {
        ok?: boolean;
        error?: string;
        sandboxMode?: boolean;
        keyId?: string;
        orderId?: string;
        amountInr?: number;
        amountPaise?: number;
        currency?: string;
        planName?: string;
        description?: string;
      };
      if (!res.ok) {
        const m = j.error ?? "Could not start checkout.";
        setErr(m);
        toast.error(m);
        return;
      }
      if (j.sandboxMode && j.orderId) {
        setSandboxOrder({ orderId: j.orderId, amountInr: j.amountInr ?? 1499, planName: j.planName ?? selectedPlan });
        toast.info("Sandbox payment order created for verification.");
      } else if (j.keyId && j.orderId) {
        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || !window.Razorpay) {
          const m = "Could not load Razorpay Checkout right now. Please try again or pay at our Rohini desk.";
          setErr(m);
          toast.error(m);
          return;
        }
        const rzp = new window.Razorpay({
          key: j.keyId,
          amount: j.amountPaise ?? (j.amountInr ?? 1499) * 100,
          currency: j.currency ?? "INR",
          name: "JustShadi · Bhagyodya Matrimonial",
          description: j.description ?? `${j.planName ?? selectedPlan} Membership`,
          order_id: j.orderId,
          theme: { color: "#480622" },
          handler: (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            void verifyAndActivate({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
          },
        });
        rzp.open();
      }
    } catch {
      toast.error("Network error starting checkout.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmSandboxPayment() {
    if (!sandboxOrder) return;
    await verifyAndActivate({ razorpayOrderId: sandboxOrder.orderId });
  }

  if (unauth) {
    return (
      <div className="py-16 bg-ivory min-h-[82vh] text-center space-y-4">
        <div className="max-w-md mx-auto px-4 bg-cream border border-gold/40 rounded-3xl p-8 space-y-4">
          <h1 className="font-serif text-3xl font-bold text-maroon-deep">
            {isHi ? "सदस्यता प्रबंधन के लिए लॉग इन करें" : "Sign In to Manage Membership"}
          </h1>
          <p className="text-xs text-ink-muted">
            {isHi
              ? "अपने सदस्य खाते से प्लान अपग्रेड करें और GST कर चालान डाउनलोड करें।"
              : "Upgrade plans, view GST tax invoices, or download past receipts from your member account."}
          </p>
          <Link href="/login?next=/app/upgrade" className="inline-flex min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold items-center">
            {isHi ? "आगे बढ़ने के लिए लॉग इन करें →" : "Sign In to Continue →"}
          </Link>
        </div>
      </div>
    );
  }

  const paidPlans = livePlans.filter((p) => p.monthlyInr > 0);
  const currentPlanObj = paidPlans.find((p) => p.code === selectedPlan) ?? paidPlans[1] ?? paidPlans[0]!;
  const priceInr = cycle === "annual" ? currentPlanObj.annualInr : currentPlanObj.monthlyInr;

  return (
    <div className="pb-10 bg-ivory min-h-[84vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">

        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-7 shadow-lift space-y-2">
          <div className="text-xs font-bold uppercase tracking-widest text-gold-soft inline-flex items-center gap-1.5">
            <Crown className="w-4 h-4" /> {isHi ? "सत्यापित Razorpay व GST बिलिंग" : "Server-Verified Razorpay & GST Billing"}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
            {isHi ? "सदस्यता अपग्रेड व GST चालान" : "Membership Upgrade & GST Invoices"}
          </h1>
          {activeSub && (
            <p className="text-xs text-ivory/85">
              {isHi ? "वर्तमान सक्रिय प्लान:" : "Current active tier:"}{" "}
              <strong className="text-gold-soft">{activeSub.planCode}</strong>{" "}
              ({isHi ? "वैध:" : "Valid through"} {activeSub.endsAt.slice(0, 10)})
            </p>
          )}
        </div>

        {pricingMode === "FREE_PROMO" ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 space-y-2 text-sm text-emerald-950">
            <strong className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />{" "}
              {isHi ? "पूरे मंच पर प्रारंभिक निःशुल्क ऑफर सक्रिय है" : "Promotional Free Mode is Active Site-Wide"}
            </strong>
            <p className="text-xs leading-relaxed">
              {isHi ? (
                <>JustShadi अभी <strong>प्रारंभिक निःशुल्क ऑफर</strong> के अंतर्गत चल रहा है — सत्यापित सदस्यों के लिए चैट, रुचियाँ व खोज निःशुल्क खुले हैं।</>
              ) : (
                <>JustShadi is currently operating in <strong>Promotional Free Mode</strong> — meaning all verified members enjoy chat, interests &amp; discovery free. Paid checkouts remain paused automatically while launch pricing is active.</>
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-cream border border-gold/40 rounded-3xl p-6 space-y-5 text-sm shadow-card">
              <div className="flex flex-wrap gap-2">
                {paidPlans.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => setSelectedPlan(p.code)}
                    className={`min-h-[42px] px-4 rounded-xl text-xs font-bold border ${
                      selectedPlan === p.code ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-white border-maroon/20 text-maroon-deep"
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              <div className="inline-flex bg-white p-1 rounded-full border border-maroon/15 text-xs font-bold">
                <button type="button" onClick={() => setCycle("monthly")} className={`px-4 py-1.5 rounded-full ${cycle === "monthly" ? "bg-maroon-deep text-ivory" : "text-ink-muted"}`}>
                  {isHi ? "मासिक" : "Monthly"}
                </button>
                <button type="button" onClick={() => setCycle("annual")} className={`px-4 py-1.5 rounded-full ${cycle === "annual" ? "bg-maroon-deep text-ivory" : "text-ink-muted"}`}>
                  {isHi ? "वार्षिक (30% बचत)" : "Annual (Save 30%)"}
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Optional Business / Family GSTIN (for Tax Invoice)</label>
                <input aria-label="Optional Business / Family GSTIN (for Tax Invoice)" value={gstin} onChange={(e) => setGstin(e.target.value)} placeholder="15-char GSTIN (optional)" className="w-full min-h-[42px] px-3.5 rounded-xl border border-maroon/20 bg-white text-xs" />
              </div>

              <div>
                <label htmlFor="billing-state" className="block text-xs font-semibold mb-1">Billing state (for your GST invoice)</label>
                <select id="billing-state" value={billingState} onChange={(e) => setBillingState(e.target.value)} className="w-full min-h-[42px] px-3.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="">Use the state on my profile</option>
                  {GST_STATES.map((st) => (
                    <option key={st.code} value={st.code}>{st.name}</option>
                  ))}
                </select>
              </div>

              {sandboxOrder ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3 text-xs">
                  <div className="font-bold text-amber-950">Sandbox Razorpay Order Created ({sandboxOrder.orderId})</div>
                  <p className="text-amber-900">No live Razorpay keys detected in `.env` — simulate verified settlement for ₹{sandboxOrder.amountInr.toLocaleString("en-IN")}:</p>
                  <button disabled={busy} type="button" onClick={confirmSandboxPayment} className="min-h-[42px] px-5 rounded-full bg-maroon-deep text-ivory font-bold">
                    {busy ? "Verifying..." : "Simulate Successful Payment & Issue GST Invoice →"}
                  </button>
                </div>
              ) : (
                <button disabled={busy} type="button" onClick={startCheckout} className="min-h-[48px] w-full rounded-xl bg-maroon-deep text-ivory font-bold text-sm">
                  {busy ? "Creating Order..." : `Proceed to Pay ₹${priceInr.toLocaleString("en-IN")} (incl. 18% GST) →`}
                </button>
              )}

              {err && <div className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">{err}</div>}
              {msg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {msg}</div>}
            </div>

            <div className="lg:col-span-5 bg-cream border border-maroon/12 rounded-3xl p-6 space-y-3 text-xs shadow-card">
              <h2 className="font-serif text-xl font-bold text-maroon-deep">Prefer Paying at Office?</h2>
              <p className="text-ink-muted leading-relaxed">
                Visit {BRAND_INFO.officeAddress} ({BRAND_INFO.hoursIst}) for Cash/UPI payment and instant RM plan activation with a GST invoice.
              </p>
              <a href={BRAND_INFO.phoneHref} className="inline-flex min-h-[40px] px-4 rounded-full border border-maroon/20 bg-white font-bold text-maroon-deep items-center">
                Call {BRAND_INFO.phoneDisplay}
              </a>
            </div>
          </div>
        )}

        {/* GST Invoice History */}
        <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
            <FileText className="w-5 h-5 text-gold-dark" /> Your GST Tax Invoices
          </h2>
          {invoices.length === 0 ? (
            <p className="text-xs text-ink-muted">No GST invoices issued yet.</p>
          ) : (
            <div className="divide-y divide-maroon/10 text-xs">
              {invoices.map((inv) => (
                <div key={inv.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <strong className="text-maroon-deep">{inv.invoiceNumber}</strong> · ₹{inv.totalInr.toLocaleString("en-IN")} · {inv.issuedAt.slice(0, 10)}
                  </div>
                  <a href={`/api/billing/invoice/${inv.id}`} target="_blank" rel="noreferrer" className="px-4 py-1.5 rounded-full bg-maroon-deep text-ivory font-bold">
                    View / Print GST PDF →
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function UpgradePage() {
  return (
    <Suspense
      fallback={
        <div className="pb-10 bg-ivory min-h-[84vh]" aria-busy="true" aria-label="Loading plans and invoices">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="h-[58px] rounded-2xl bg-cream border border-gold/35 animate-pulse" />
            <div className="h-44 rounded-3xl bg-cream border border-gold/35 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-56 rounded-3xl bg-cream border border-maroon/10 animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <UpgradeInner />
    </Suspense>
  );
}
