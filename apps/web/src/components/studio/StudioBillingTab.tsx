"use client";

import { GST_STATES } from "@/lib/gst-states";
import React, { useCallback, useEffect, useState } from "react";
import { Download, Search, ShieldCheck, ToggleLeft, ToggleRight } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { StudioTableSkeleton } from "./StudioSkeletons";
import { formatInr, formatIstDateTime, type StaffRole, type StudioBillingResponse } from "./studioTypes";

interface MemberSuggestion {
  userId: string;
  memberCode: string;
  phoneE164: string;
  firstName: string;
  lastName: string;
  citySlug: string;
}

export function StudioBillingTab({
  staffRole,
  onSettingsUpdated,
}: {
  staffRole: StaffRole;
  onSettingsUpdated: () => void;
}) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StudioBillingResponse | null>(null);
  const [ledgerTab, setLedgerTab] = useState<"invoices" | "orders">("invoices");

  const [announcementDraft, setAnnouncementDraft] = useState("");
  const [photoPolicy, setPhotoPolicy] = useState<"ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST">("ALL_SIGNED_IN");
  const [applyRetroactive, setApplyRetroactive] = useState(false);

  const [planDrafts, setPlanDrafts] = useState<
    Record<
      string,
      { monthlyInr: string; annualInr: string; dailyViewLimit: string; monthlyInterestLimit: string; monthlyBoosts: string }
    >
  >({});

  const [memberSearch, setMemberSearch] = useState("");
  const [suggestions, setSuggestions] = useState<MemberSuggestion[]>([]);
  const [activateForm, setActivateForm] = useState({
    mobile: "",
    planCode: "GOLD",
    durationDays: "90",
    amountInr: "3500",
    paymentReference: "ROHINI-DESK-UPI",
    customerGstin: "",
    billingState: "",
  });
  const [issuedReceipt, setIssuedReceipt] = useState<{ invoiceNumber: string; invoiceId: string; planCode: string } | null>(null);

  const [confirmMode, setConfirmMode] = useState<"FREE_PROMO" | "PAID_ACTIVE" | null>(null);
  const isSuperAdmin = staffRole === "SUPER_ADMIN";

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/studio/billing", { cache: "no-store" });
      const j = (await res.json().catch(() => ({}))) as StudioBillingResponse;
      if (res.ok && j.ok) {
        setData(j);
        setAnnouncementDraft(j.settings?.announcementText ?? "");
        setPhotoPolicy(j.settings?.defaultPhotoVisibility ?? "ALL_SIGNED_IN");
        const nextDrafts: typeof planDrafts = {};
        for (const p of j.plans) {
          nextDrafts[p.code] = {
            monthlyInr: String(p.monthlyInr),
            annualInr: String(p.annualInr),
            dailyViewLimit: p.dailyViewLimit === null ? "" : String(p.dailyViewLimit),
            monthlyInterestLimit: p.monthlyInterestLimit === null ? "" : String(p.monthlyInterestLimit),
            monthlyBoosts: String(p.monthlyBoosts),
          };
        }
        setPlanDrafts(nextDrafts);
      }
    } catch {
      toast.error("Failed to fetch billing ledger.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  useEffect(() => {
    if (memberSearch.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/studio/billing?memberQ=${encodeURIComponent(memberSearch.trim())}`, { cache: "no-store" });
        const j = (await res.json().catch(() => ({}))) as { memberSuggestions?: MemberSuggestion[] };
        if (res.ok) setSuggestions(j.memberSuggestions ?? []);
      } catch {
        // ignore autocomplete errors
      }
    }, 220);
    return () => clearTimeout(t);
  }, [memberSearch]);

  const togglePricingMode = async (pricingMode: "FREE_PROMO" | "PAID_ACTIVE") => {
    const res = await fetch("/api/studio/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_pricing_mode", pricingMode, announcementText: announcementDraft }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Mode switch denied.");
      return;
    }
    toast.success(`Global pricing switched to ${pricingMode}.`);
    setConfirmMode(null);
    await loadBilling();
    onSettingsUpdated();
  };

  const savePhotoPolicy = async () => {
    const res = await fetch("/api/studio/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_photo_policy",
        defaultPhotoVisibility: photoPolicy,
        applyToExistingPhotos: applyRetroactive,
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Failed to update photo policy.");
      return;
    }
    toast.success("Platform photo privacy policy saved.");
    setApplyRetroactive(false);
    await loadBilling();
    onSettingsUpdated();
  };

  const savePlan = async (planCode: string) => {
    const d = planDrafts[planCode];
    if (!d) return;
    const res = await fetch("/api/studio/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_plan_price",
        planCode,
        monthlyInr: Number(d.monthlyInr),
        annualInr: Number(d.annualInr),
        dailyViewLimit: d.dailyViewLimit.trim() === "" ? null : Number(d.dailyViewLimit),
        monthlyInterestLimit: d.monthlyInterestLimit.trim() === "" ? null : Number(d.monthlyInterestLimit),
        monthlyBoosts: Number(d.monthlyBoosts),
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? `Failed updating ${planCode}.`);
      return;
    }
    toast.success(`${planCode} tier pricing & limits updated.`);
    await loadBilling();
  };

  const handleManualActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuedReceipt(null);
    const res = await fetch("/api/studio/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "manual_activate",
        mobile: activateForm.mobile,
        planCode: activateForm.planCode,
        durationDays: Number(activateForm.durationDays),
        amountInr: Number(activateForm.amountInr),
        paymentReference: activateForm.paymentReference,
        customerGstin: activateForm.customerGstin || undefined,
        billingState: activateForm.billingState || undefined,
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { invoiceNumber?: string; invoiceId?: string; error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Manual activation failed.");
      return;
    }
    toast.success(`Activated ${activateForm.planCode} & issued GST Invoice ${j.invoiceNumber ?? ""}`);
    if (j.invoiceId && j.invoiceNumber) {
      setIssuedReceipt({
        invoiceNumber: j.invoiceNumber,
        invoiceId: j.invoiceId,
        planCode: activateForm.planCode,
      });
    }
    await loadBilling();
    onSettingsUpdated();
  };

  if (loading && !data) return <StudioTableSkeleton rows={6} />;

  const currentMode = data?.settings?.pricingMode ?? "FREE_PROMO";
  const gross = Math.max(0, Math.round(Number(activateForm.amountInr || 0)));
  const gstBase = Math.round(gross / 1.18);
  const gstTax = gross - gstBase;

  return (
    <div className="space-y-6">
      {/* Master Switches */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A5612]">Global Monetization Switch</p>
              <h2 className="font-serif text-lg font-bold text-maroon-deep">
                {currentMode === "PAID_ACTIVE" ? "Paid Active Subscriptions" : "Launch Free Promo Mode"}
              </h2>
            </div>
            {currentMode === "PAID_ACTIVE" ? (
              <ToggleRight className="w-8 h-8 text-maroon-deep shrink-0" />
            ) : (
              <ToggleLeft className="w-8 h-8 text-emerald-700 shrink-0" />
            )}
          </div>
          <input aria-label="Announcement bar banner text"
            disabled={!isSuperAdmin}
            value={announcementDraft}
            onChange={(e) => setAnnouncementDraft(e.target.value)}
            placeholder="Announcement bar banner text..."
            className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
          />
          {isSuperAdmin ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setConfirmMode("FREE_PROMO")}
                className={`min-h-[38px] px-4 rounded-full font-semibold ${
                  currentMode === "FREE_PROMO" ? "bg-emerald-800 text-white" : "bg-ivory border border-maroon/20 text-maroon-deep"
                }`}
              >
                Enable Free Promo
              </button>
              <button
                type="button"
                onClick={() => setConfirmMode("PAID_ACTIVE")}
                className={`min-h-[38px] px-4 rounded-full font-semibold ${
                  currentMode === "PAID_ACTIVE" ? "bg-maroon-deep text-ivory" : "bg-ivory border border-maroon/20 text-maroon-deep"
                }`}
              >
                Activate Paid Gate
              </button>
            </div>
          ) : (
            <p className="text-[#5A444B]">Only Super Admin can toggle global pricing mode.</p>
          )}
        </section>

        <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A5612]">Public Gallery Privacy Guard</p>
            <h2 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#9A6E1C]" /> Default New-Upload Photo Policy
            </h2>
          </div>
          <select
            disabled={!isSuperAdmin}
            aria-label="Default photo visibility"
            value={photoPolicy}
            onChange={(e) =>
              setPhotoPolicy(e.target.value as "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST")
            }
            className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs font-semibold"
          >
            <option value="ALL_SIGNED_IN">All Signed-In Members (Watermarked)</option>
            <option value="ACCEPTED_ONLY">Mutual Accepted Interest Only</option>
            <option value="ON_REQUEST">Strict On Request Approval Only</option>
          </select>
          <label className="inline-flex items-center gap-2 font-medium text-[#4E3B41]">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={applyRetroactive}
              onChange={(e) => setApplyRetroactive(e.target.checked)}
            />
            Also tighten existing photos to this level (photos members set to a stricter level are never loosened)
          </label>
          {isSuperAdmin && (
            <div>
              <button
                type="button"
                onClick={() => void savePhotoPolicy()}
                className="min-h-[38px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold"
              >
                Save Photo Privacy Policy
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Membership Plan Pricing & Quota Matrix */}
      <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h3 className="font-serif text-lg font-bold text-maroon-deep">Membership Tiers, Pricing & Quotas</h3>
          <span className="text-xs font-semibold text-[#7A5612] tabular-nums">
            {data?.activeSubscriptionsCount ?? 0} Active Subscriptions
          </span>
        </div>
        <div role="region" tabIndex={0} aria-label="Membership plan matrix" className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
              <tr>
                <th className="py-2.5 px-3 font-bold uppercase">Plan</th>
                <th className="py-2.5 px-3 font-bold uppercase">Monthly (₹)</th>
                <th className="py-2.5 px-3 font-bold uppercase">Annual (₹)</th>
                <th className="py-2.5 px-3 font-bold uppercase">Daily Views</th>
                <th className="py-2.5 px-3 font-bold uppercase">Monthly Interests</th>
                <th className="py-2.5 px-3 font-bold uppercase">Boosts/Mo</th>
                <th className="py-2.5 px-3 text-right font-bold uppercase">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-maroon/10 tabular-nums">
              {(data?.plans ?? []).map((p) => {
                const d = planDrafts[p.code];
                if (!d) return null;
                return (
                  <tr key={p.code}>
                    <td className="py-2.5 px-3 font-bold text-maroon-deep">{p.code}</td>
                    <td className="py-2 px-3">
                      <input aria-label="Monthly price in rupees"
                        disabled={!isSuperAdmin}
                        type="number"
                        value={d.monthlyInr}
                        onChange={(e) => setPlanDrafts({ ...planDrafts, [p.code]: { ...d, monthlyInr: e.target.value } })}
                        className="w-24 px-2 py-1.5 rounded-lg border border-maroon/20 bg-ivory"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input aria-label="Annual price in rupees"
                        disabled={!isSuperAdmin}
                        type="number"
                        value={d.annualInr}
                        onChange={(e) => setPlanDrafts({ ...planDrafts, [p.code]: { ...d, annualInr: e.target.value } })}
                        className="w-24 px-2 py-1.5 rounded-lg border border-maroon/20 bg-ivory"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input aria-label="Daily profile view limit"
                        disabled={!isSuperAdmin}
                        type="number"
                        placeholder="Unlimited"
                        value={d.dailyViewLimit}
                        onChange={(e) => setPlanDrafts({ ...planDrafts, [p.code]: { ...d, dailyViewLimit: e.target.value } })}
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-ivory"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input aria-label="Monthly interest limit"
                        disabled={!isSuperAdmin}
                        type="number"
                        placeholder="Unlimited"
                        value={d.monthlyInterestLimit}
                        onChange={(e) =>
                          setPlanDrafts({ ...planDrafts, [p.code]: { ...d, monthlyInterestLimit: e.target.value } })
                        }
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-ivory"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input aria-label="Monthly boosts"
                        disabled={!isSuperAdmin}
                        type="number"
                        value={d.monthlyBoosts}
                        onChange={(e) => setPlanDrafts({ ...planDrafts, [p.code]: { ...d, monthlyBoosts: e.target.value } })}
                        className="w-20 px-2 py-1.5 rounded-lg border border-maroon/20 bg-ivory"
                      />
                    </td>
                    <td className="py-2 px-3 text-right">
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => void savePlan(p.code)}
                          className="px-3 py-1.5 rounded-full bg-maroon-deep text-ivory font-semibold"
                        >
                          Update
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Manual Office Plan Activator w/ Autocomplete & 18% GST Math */}
      <form onSubmit={handleManualActivate} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-bold text-maroon-deep">Rohini Desk Manual Plan Activation & GST Receipt</h3>
            <p className="text-[#5A444B]">
              {isSuperAdmin ? "Super Admin: unlimited grants." : "RM limit: max 365 days & ₹25,000 per activation."}
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-ivory border border-maroon/15 tabular-nums text-[#4E3B41]">
            18% GST Breakdown: Taxable <strong>{formatInr(gstBase)}</strong> + GST <strong>{formatInr(gstTax)}</strong> ={" "}
            <strong className="text-maroon-deep">{formatInr(gross)}</strong>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#5A444B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input aria-label="Search member by name / code / mobile to auto-fill"
            type="search"
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
            placeholder="Search member by name / code / mobile to auto-fill..."
            className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
          />
          {suggestions.length > 0 && (
            <div className="mt-1 rounded-xl border border-maroon/20 bg-white divide-y divide-maroon/10 shadow-md max-h-48 overflow-y-auto">
              {suggestions.map((s) => (
                <button
                  key={s.userId}
                  type="button"
                  onClick={() => {
                    setActivateForm({ ...activateForm, mobile: s.phoneE164 });
                    setMemberSearch(`${s.firstName} ${s.lastName} (${s.memberCode})`);
                    setSuggestions([]);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-parchment flex justify-between items-center"
                >
                  <span className="font-semibold text-maroon-deep">
                    {s.firstName} {s.lastName} ({s.memberCode})
                  </span>
                  <span className="font-mono text-[#5A444B]">{s.phoneE164}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="font-semibold text-maroon-deep">Member 10-Digit Mobile *</span>
            <input
              required
              placeholder="e.g. 9811200011"
              value={activateForm.mobile}
              onChange={(e) => setActivateForm({ ...activateForm, mobile: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-maroon-deep">Membership Plan *</span>
            <select
              aria-label="Select membership tier"
              value={activateForm.planCode}
              onChange={(e) => {
                const code = e.target.value;
                const matched = (data?.plans ?? []).find((p) => p.code === code);
                setActivateForm({
                  ...activateForm,
                  planCode: code,
                  ...(matched ? { amountInr: String(matched.monthlyInr) } : {}),
                });
              }}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            >
              {(data?.plans ?? []).filter((p) => p.code !== "FREE").map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code} (₹{p.monthlyInr}/mo)
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-maroon-deep">Duration (Days) *</span>
            <input
              required
              type="number"
              min={15}
              max={1825}
              placeholder="90"
              value={activateForm.durationDays}
              onChange={(e) => setActivateForm({ ...activateForm, durationDays: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-maroon-deep">Total Collected (₹ incl. 18% GST) *</span>
            <input
              required
              type="number"
              min={0}
              placeholder="3500"
              value={activateForm.amountInr}
              onChange={(e) => setActivateForm({ ...activateForm, amountInr: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-maroon-deep">Payment Reference</span>
            <input
              placeholder="ROHINI-DESK-UPI"
              value={activateForm.paymentReference}
              onChange={(e) => setActivateForm({ ...activateForm, paymentReference: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-maroon-deep">Customer GSTIN (Optional)</span>
            <input
              placeholder="Optional 15-char GSTIN"
              value={activateForm.customerGstin}
              onChange={(e) => setActivateForm({ ...activateForm, customerGstin: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-maroon-deep">Billing State (for GST)</span>
            <select
              value={activateForm.billingState}
              onChange={(e) => setActivateForm({ ...activateForm, billingState: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            >
              <option value="">From the member's profile</option>
              {GST_STATES.map((s) => (
                <option key={s.code} value={s.code}>{s.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="min-h-[42px] px-6 rounded-full bg-maroon-deep text-ivory font-semibold">
            Activate Plan & Issue Tax Receipt
          </button>
          {issuedReceipt && (
            <a
              href={`/api/billing/invoice/${issuedReceipt.invoiceId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-full bg-emerald-800 text-white font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> Open {issuedReceipt.invoiceNumber} PDF
            </a>
          )}
        </div>
      </form>

      {/* Invoices & Razorpay Orders Ledger */}
      <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-maroon/10 flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" className="flex gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={ledgerTab === "invoices"}
              onClick={() => setLedgerTab("invoices")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                ledgerTab === "invoices" ? "bg-maroon-deep text-ivory" : "bg-ivory text-maroon-deep border border-maroon/15"
              }`}
            >
              GST Invoices ({data?.invoices.length ?? 0})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={ledgerTab === "orders"}
              onClick={() => setLedgerTab("orders")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                ledgerTab === "orders" ? "bg-maroon-deep text-ivory" : "bg-ivory text-maroon-deep border border-maroon/15"
              }`}
            >
              Razorpay Orders ({data?.orders.length ?? 0})
            </button>
          </div>
        </div>

        <div role="region" tabIndex={0} aria-label="Billing ledger" className="overflow-x-auto max-h-[380px]">
          {ledgerTab === "invoices" ? (
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead className="sticky top-0 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                <tr>
                  <th className="py-2.5 px-4 font-bold uppercase">Invoice #</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Member</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Subtotal</th>
                  <th className="py-2.5 px-3 font-bold uppercase">GST (18%)</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Total</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Issued IST</th>
                  <th className="py-2.5 px-4 text-right font-bold uppercase">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon/10">
                {(data?.invoices ?? []).map((inv) => (
                  <tr key={inv.id} className="hover:bg-ivory">
                    <td className="py-2.5 px-4 font-mono font-bold text-maroon-deep">{inv.invoiceNumber}</td>
                    <td className="py-2.5 px-3">
                      {inv.bookingRef
                        ? `Consultation ${inv.bookingRef}`
                        : `${inv.firstName ?? "Member"} ${inv.lastName ?? ""} (${inv.memberCode ?? "—"})`}
                    </td>
                    <td className="py-2.5 px-3">{formatInr(inv.subtotalInr)}</td>
                    <td className="py-2.5 px-3">{formatInr(inv.gstAmountInr)}</td>
                    <td className="py-2.5 px-3 font-bold text-maroon-deep">{formatInr(inv.totalInr)}</td>
                    <td className="py-2.5 px-3 text-[#5A444B]">{formatIstDateTime(inv.issuedAt)}</td>
                    <td className="py-2.5 px-4 text-right">
                      <a
                        href={`/api/billing/invoice/${inv.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep"
                      >
                        <Download className="w-3 h-3" /> PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead className="sticky top-0 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                <tr>
                  <th className="py-2.5 px-4 font-bold uppercase">Razorpay Order</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Kind / Plan</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Member</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Amount</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Status</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Created IST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon/10">
                {(data?.orders ?? []).map((o) => (
                  <tr key={o.id} className="hover:bg-ivory">
                    <td className="py-2.5 px-4 font-mono text-[11px]">{o.razorpayOrderId}</td>
                    <td className="py-2.5 px-3 font-semibold text-maroon-deep">
                      {o.kind} {o.planCode ? `· ${o.planCode}` : ""} {o.bookingRef ? `· ${o.bookingRef}` : ""}
                    </td>
                    <td className="py-2.5 px-3">{o.firstName ?? o.memberCode ?? "Guest"}</td>
                    <td className="py-2.5 px-3 font-bold">{formatInr(o.amountPaise / 100)}</td>
                    <td className="py-2.5 px-3 font-bold">{o.status}</td>
                    <td className="py-2.5 px-3 text-[#5A444B]">{formatIstDateTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(confirmMode)}
        title={`Switch Platform to ${confirmMode ?? ""}?`}
        description={
          confirmMode === "PAID_ACTIVE"
            ? "Families on the FREE tier will begin seeing membership plan quotas and Razorpay checkout prompts."
            : "All members immediately enjoy promotional complimentary access across JustShadi."
        }
        confirmLabel={`Confirm ${confirmMode ?? ""}`}
        onCancel={() => setConfirmMode(null)}
        onConfirm={() => {
          if (confirmMode) void togglePricingMode(confirmMode);
        }}
      />
    </div>
  );
}
