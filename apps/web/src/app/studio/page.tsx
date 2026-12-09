"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Upload,
  ShieldAlert,
  Inbox,
  ToggleRight,
  FileText,
  CheckCircle2,
  Lock,
  Activity,
  Trash2,
} from "lucide-react";

const TABS = [
  { key: "overview", label: "Overview & Logs" },
  { key: "importer", label: "Biodata Importer" },
  { key: "verification", label: "Moderation & ID" },
  { key: "safety", label: "Safety & DPDP Desk" },
  { key: "leads", label: "Leads CRM & HR" },
  { key: "billing", label: "Free/Paid & GST" },
  { key: "cms", label: "Stories, Blog & SEO CMS" },
] as const;

export default function StudioAdminPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("overview");
  const [authError, setAuthError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [overview, setOverview] = useState<{
    staffUser?: { role: string; email?: string };
    settings?: { pricingMode: "FREE_PROMO" | "PAID_ACTIVE"; announcementText: string; siteSeoTitle: string; siteSeoDescription: string };
    kpis?: Record<string, number>;
    auditLogs?: { id: string; action: string; targetTable: string; createdAt: string }[];
  } | null>(null);

  // Module datasets
  const [csvText, setCsvText] = useState("first_name,last_name,gender,dob,mobile,community_slug,own_gotra,city_slug,height_cm,education,occupation\nKavya,Agarwal,bride,1999-08-12,9111111111,agarwal,Goyal,new-delhi,162,MBA,Finance Analyst");
  const [importLinks, setImportLinks] = useState<{ firstName: string; mobile: string; memberCode: string; activationUrl: string }[]>([]);
  const [modData, setModData] = useState<{ profiles: Record<string, unknown>[]; mediaQueue: Record<string, unknown>[] }>({ profiles: [], mediaQueue: [] });
  const [safetyData, setSafetyData] = useState<{ reports: Record<string, unknown>[]; deletionRequests: Record<string, unknown>[] }>({ reports: [], deletionRequests: [] });
  const [leads, setLeads] = useState<Record<string, unknown>[]>([]);
  const [billingData, setBillingData] = useState<{ invoices: Record<string, unknown>[]; plans: Record<string, unknown>[] }>({ invoices: [], plans: [] });
  const [cmsData, setCmsData] = useState<{
    stories: Record<string, unknown>[];
    posts: Record<string, unknown>[];
    jobs: Record<string, unknown>[];
    applications: Record<string, unknown>[];
    faqs: Record<string, unknown>[];
    services: Record<string, unknown>[];
    directories: Record<string, unknown>[];
  }>({ stories: [], posts: [], jobs: [], applications: [], faqs: [], services: [], directories: [] });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/studio/overview", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setAuthError(true);
        setLoading(false);
        return;
      }
      setAuthError(false);
      const j = await res.json();
      setOverview(j);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadModule = useCallback(async (targetTab: (typeof TABS)[number]["key"]) => {
    if (targetTab === "verification") {
      const r = await fetch("/api/studio/moderation", { cache: "no-store" });
      if (r.ok) setModData(await r.json());
    } else if (targetTab === "safety") {
      const r = await fetch("/api/studio/safety", { cache: "no-store" });
      if (r.ok) setSafetyData(await r.json());
    } else if (targetTab === "leads") {
      const [lr, cr] = await Promise.all([
        fetch("/api/studio/leads", { cache: "no-store" }),
        fetch("/api/studio/cms", { cache: "no-store" }),
      ]);
      if (lr.ok) {
        const lj = await lr.json();
        setLeads(lj.leads ?? []);
      }
      if (cr.ok) setCmsData(await cr.json());
    } else if (targetTab === "billing") {
      const r = await fetch("/api/studio/billing", { cache: "no-store" });
      if (r.ok) setBillingData(await r.json());
    } else if (targetTab === "cms") {
      const r = await fetch("/api/studio/cms", { cache: "no-store" });
      if (r.ok) setCmsData(await r.json());
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!authError && tab !== "overview") loadModule(tab);
  }, [tab, authError, loadModule]);

  async function importCsv() {
    const res = await fetch("/api/studio/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "csv", csvText }),
    });
    const j = await res.json();
    if (!res.ok) {
      setToast(j.error ?? "Import failed");
      return;
    }
    setImportLinks(j.createdLinks ?? []);
    setToast(`Imported ${j.importedCount} office profiles cleanly with 48h 1-time activation links.`);
    loadOverview();
  }

  async function singleImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/studio/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "single",
        row: {
          firstName: String(fd.get("firstName")),
          lastName: String(fd.get("lastName")),
          gender: fd.get("gender") === "groom" ? "groom" : "bride",
          dob: String(fd.get("dob")),
          mobile: String(fd.get("mobile")),
          communitySlug: String(fd.get("community")),
          ownGotra: String(fd.get("gotra")),
          citySlug: String(fd.get("city")),
          heightCm: Number(fd.get("heightCm")),
          educationDetail: String(fd.get("education")),
          occupationTitle: String(fd.get("occupation")),
        },
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      setToast(j.error ?? "Error importing biodata");
      return;
    }
    setImportLinks(j.createdLinks ?? []);
    setToast("Single office biodata imported + activation link generated!");
    e.currentTarget.reset();
    loadOverview();
  }

  if (loading) {
    return <div className="py-16 max-w-7xl mx-auto px-4 text-sm text-ink-muted">Loading Rohini Studio Admin RBAC...</div>;
  }

  if (authError) {
    return (
      <div className="py-16 bg-ivory min-h-[82vh]">
        <div className="max-w-lg mx-auto px-4 bg-cream border border-gold/45 rounded-3xl p-8 text-center space-y-4 shadow-card">
          <Lock className="w-8 h-8 text-gold-dark mx-auto" />
          <h1 className="font-serif text-3xl font-bold text-maroon-deep">Authorized Rohini Staff Sign-In Required</h1>
          <p className="text-sm text-ink-muted">
            Studio Admin &amp; CMS enforces Super Admin, Relationship Manager &amp; Moderator roles with audit logging. Use the Staging Admin quick login on `/login` to evaluate.
          </p>
          <Link href="/login" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
            Go to Staff Sign In →
          </Link>
        </div>
      </div>
    );
  }

  const paidActive = overview?.settings?.pricingMode === "PAID_ACTIVE";

  return (
    <div className="py-10 bg-ivory min-h-[85vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lift">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">
              Live RBAC Back-Office · Role: {overview?.staffUser?.role}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-1 text-white">JustShadi Studio Admin &amp; CMS</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3.5 py-1.5 rounded-full bg-gold/20 border border-gold text-gold-soft font-bold">
              Mode: {paidActive ? "PAID ACTIVE" : "FREE PROMO"}
            </span>
            <Link href="/app" className="px-4 py-1.5 rounded-full bg-white/15 text-ivory font-semibold">
              Member Portal
            </Link>
          </div>
        </div>

        {toast && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex justify-between">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast("")} className="underline">Dismiss</button>
          </div>
        )}

        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
                tab === t.key ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-cream border-maroon/15 text-ink hover:border-gold"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
              {[
                ["Profiles", overview?.kpis?.totalProfiles ?? 0, Users],
                ["Pending Media/IDs", overview?.kpis?.pendingMedia ?? 0, Upload],
                ["Open Reports", overview?.kpis?.openReports ?? 0, ShieldAlert],
                ["New Leads", overview?.kpis?.newLeads ?? 0, Inbox],
                ["GST Invoices", overview?.kpis?.totalInvoices ?? 0, ToggleRight],
                ["Job Applicants", overview?.kpis?.jobApplications ?? 0, FileText],
              ].map(([lbl, val, Icon]) => {
                const IconComp = Icon as typeof Users;
                return (
                  <div key={String(lbl)} className="bg-cream border border-gold/35 rounded-2xl p-4 space-y-1 shadow-sm">
                    <IconComp className="w-4 h-4 text-gold-dark" />
                    <div className="font-serif text-3xl font-bold text-maroon-deep tabular-nums">{String(val)}</div>
                    <div className="text-ink-muted font-medium">{String(lbl)}</div>
                  </div>
                );
              })}
            </div>

            <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
                <Activity className="w-5 h-5 text-gold-dark" /> Recent Immutable Audit Trail
              </h2>
              <div className="divide-y divide-maroon/10 text-xs max-h-80 overflow-y-auto">
                {overview?.auditLogs?.map((l) => (
                  <div key={l.id} className="py-2.5 flex justify-between gap-4">
                    <span><strong className="text-maroon-deep">{l.action}</strong> · {l.targetTable}</span>
                    <span className="text-ink-muted tabular-nums">{l.createdAt.slice(0, 19).replace("T", " ")}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "importer" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={singleImport} className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3 text-xs shadow-card">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Single Office Biodata Entry</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <input name="firstName" required placeholder="First Name *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="lastName" required placeholder="Surname *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <select name="gender" className="min-h-[40px] px-3 rounded-xl border bg-white"><option value="bride">Bride</option><option value="groom">Groom</option></select>
                <input name="dob" type="date" required defaultValue="1999-05-15" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="mobile" required placeholder="10-digit Mobile *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="community" defaultValue="agarwal" placeholder="Community *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="gotra" placeholder="Own Gotra" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="city" defaultValue="new-delhi" placeholder="City *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="heightCm" type="number" defaultValue={164} placeholder="Height cm" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="education" placeholder="Education" className="min-h-[40px] px-3 rounded-xl border bg-white" />
              </div>
              <input name="occupation" placeholder="Occupation / Profession" className="w-full min-h-[40px] px-3 rounded-xl border bg-white" />
              <button type="submit" className="min-h-[42px] px-5 rounded-full bg-maroon-deep text-ivory font-bold">
                Create Profile &amp; Generate 1-Time Link →
              </button>
            </form>

            <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3 text-xs shadow-card">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Batch CSV Biodata Importer</h2>
              <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full p-3 rounded-xl border bg-white font-mono text-[11px]" />
              <button type="button" onClick={importCsv} className="min-h-[42px] px-5 rounded-full bg-maroon-deep text-ivory font-bold">
                Run CSV Import &amp; Generate Activation Links →
              </button>

              {importLinks.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <strong className="text-emerald-900 block">48-Hour Single-Use Activation Links (Zero WhatsApp Passwords):</strong>
                  {importLinks.map((l) => (
                    <div key={l.memberCode} className="text-[11px] break-all">
                      <strong>{l.firstName} ({l.memberCode}):</strong> {l.activationUrl}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "verification" && (
          <div className="space-y-6">
            <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Media &amp; Blue-Shield Govt ID Queue</h2>
              <div className="divide-y divide-maroon/10 text-xs">
                {modData.mediaQueue.map((m) => (
                  <div key={String(m.id)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <strong className="text-maroon-deep">{String(m.firstName)}</strong> · {String(m.mediaType)} · Status: <strong>{String(m.approvalStatus)}</strong>{" "}
                      <a href={String(m.previewUrl)} target="_blank" rel="noreferrer" className="underline text-gold-dark ml-2">Inspect Securely</a>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/studio/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "approve_media", mediaId: m.id }) });
                          loadModule("verification");
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-emerald-700 text-white font-bold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/studio/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reject_media", mediaId: m.id }) });
                          loadModule("verification");
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-rose-100 text-rose-800 font-bold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Member Verification &amp; Data Quality ({modData.profiles.length})</h2>
              <div className="divide-y divide-maroon/10 text-xs">
                {modData.profiles.map((p) => (
                  <div key={String(p.userId)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <strong className="text-maroon-deep">{String(p.firstName)} {String(p.lastName)}</strong> ({String(p.memberCode)}) · {String(p.communitySlug)} · {String(p.citySlug)}
                    </div>
                    {p.blueShieldVerified ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Blue-Shield Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/studio/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "approve_blue_shield", userId: p.userId }) });
                          loadModule("verification");
                        }}
                        className="px-4 py-1.5 rounded-full bg-maroon-deep text-ivory font-bold"
                      >
                        Grant Blue-Shield ID
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "safety" && (
          <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-5 text-xs">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">Safety Reports &amp; DPDP Erasure Desk</h2>
            <div className="divide-y divide-maroon/10">
              {safetyData.reports.length === 0 ? (
                <p className="text-ink-muted py-2">No active safety reports.</p>
              ) : (
                safetyData.reports.map((r) => (
                  <div key={String(r.id)} className="py-3 flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <strong className="text-maroon-deep">{String(r.reason)}</strong> · Status: {String(r.status)}
                    </div>
                    {r.status === "OPEN" && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch("/api/studio/safety", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "resolve_report", reportId: r.id }) });
                            loadModule("safety");
                          }}
                          className="px-3 py-1.5 rounded-full bg-emerald-700 text-white font-bold"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch("/api/studio/safety", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "suspend_user", reportId: r.id, targetUserId: r.reportedUserId }) });
                            loadModule("safety");
                          }}
                          className="px-3 py-1.5 rounded-full bg-rose-700 text-white font-bold"
                        >
                          Suspend User
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {safetyData.deletionRequests.length > 0 && (
              <div className="pt-4 border-t border-maroon/10 space-y-2">
                <h3 className="font-bold text-rose-800">Pending Permanent DPDP Deletions</h3>
                {safetyData.deletionRequests.map((u) => (
                  <div key={String(u.id)} className="flex justify-between items-center p-2.5 rounded-xl bg-rose-50">
                    <span>Member Ref: {String(u.memberCode)}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/studio/safety", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "purge_deleted_user", targetUserId: u.id }) });
                        loadModule("safety");
                      }}
                      className="px-3 py-1 rounded-full bg-rose-700 text-white font-bold"
                    >
                      Purge Permanently
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "leads" && (
          <div className="space-y-6 text-xs">
            <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Unified Leads Pipeline ({leads.length})</h2>
              <div className="divide-y divide-maroon/10">
                {leads.map((l) => (
                  <div key={String(l.id)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="px-2 py-0.5 rounded bg-ivory-deep font-bold uppercase text-[10px] text-maroon-deep mr-2">{String(l.source)}</span>
                      <strong>{String(l.name || l.email || "Anonymous")}</strong> {l.mobile ? `· ${String(l.mobile)}` : ""} {l.serviceSlug ? `· ${String(l.serviceSlug)}` : ""}
                      {Boolean(l.message) && <div className="text-ink-muted">{String(l.message)}</div>}
                    </div>
                    <select
                      defaultValue={String(l.status)}
                      onChange={async (e) => {
                        await fetch("/api/studio/leads", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId: l.id, status: e.target.value }) });
                        setToast("Lead status updated.");
                      }}
                      className="min-h-[36px] px-3 rounded-full border bg-white font-bold text-maroon-deep"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CALLED">CALLED</option>
                      <option value="SHORTLISTED">SHORTLISTED</option>
                      <option value="CONVERTED">CONVERTED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Careers Applicant Inbox ({cmsData.applications.length})</h2>
              {cmsData.applications.map((a) => (
                <div key={String(a.id)} className="p-3 rounded-xl bg-white border border-maroon/10">
                  <strong>{String(a.applicantName)}</strong> · {String(a.mobile)} · {String(a.email)}
                  {Boolean(a.note) && <p className="text-ink-muted mt-1">{String(a.note)}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "billing" && (
          <div className="space-y-6 text-xs">
            <div className="bg-cream border border-gold/35 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-maroon-deep">Master Free Promo vs Paid Mode Switch</h2>
                <p className="text-ink-muted mt-1">Updates global plan checkout, monthly quota locks &amp; website status immediately.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const nextMode = paidActive ? "FREE_PROMO" : "PAID_ACTIVE";
                  await fetch("/api/studio/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle_pricing_mode", pricingMode: nextMode }) });
                  setToast(`Switched platform pricing to ${nextMode}`);
                  loadOverview();
                  loadModule("billing");
                }}
                className={`min-h-[44px] px-6 rounded-full font-bold ${paidActive ? "bg-maroon-deep text-ivory" : "bg-emerald-700 text-white"}`}
              >
                Active: {paidActive ? "Paid Plans Enforced (Click for Free Promo)" : "Free Launch Mode (Click to Enable Paid)"}
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const r = await fetch("/api/studio/billing", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "manual_activate",
                    mobile: fd.get("mobile"),
                    planCode: fd.get("planCode"),
                    durationDays: Number(fd.get("days")),
                    amountInr: Number(fd.get("amount")),
                    paymentReference: fd.get("ref"),
                  }),
                });
                const j = await r.json();
                setToast(r.ok ? `Activated! Invoice ${j.invoiceNumber} issued.` : (j.error ?? "Activation error"));
                loadModule("billing");
              }}
              className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3"
            >
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Manual Cash / UPI Office Plan Activator</h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <input name="mobile" required placeholder="Member Mobile *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <select name="planCode" defaultValue="GOLD" className="min-h-[40px] px-3 rounded-xl border bg-white">
                  <option value="SILVER">Silver</option>
                  <option value="GOLD">Gold</option>
                  <option value="PLATINUM">Platinum</option>
                  <option value="ELITE">Elite</option>
                </select>
                <input name="days" type="number" defaultValue={90} placeholder="Days" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="amount" type="number" defaultValue={3897} placeholder="Total ₹ (incl GST)" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="ref" defaultValue="ROHINI-UPI" placeholder="Ref / Receipt" className="min-h-[40px] px-3 rounded-xl border bg-white" />
              </div>
              <button type="submit" className="min-h-[42px] px-5 rounded-full bg-maroon-deep text-ivory font-bold">
                Activate &amp; Generate GST Invoice →
              </button>
            </form>

            <div className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">GST Tax Invoice Ledger ({billingData.invoices.length})</h2>
              {billingData.invoices.map((inv) => (
                <div key={String(inv.id)} className="py-2.5 border-b border-maroon/10 flex justify-between items-center">
                  <span>
                    <strong>{String(inv.invoiceNumber)}</strong> · {String(inv.firstName || inv.memberCode)} · ₹{Number(inv.totalInr).toLocaleString("en-IN")} (GST ₹{Number(inv.gstAmountInr)})
                  </span>
                  <a href={`/api/billing/invoice/${String(inv.id)}`} target="_blank" rel="noreferrer" className="underline font-bold text-maroon-deep">
                    Print GST PDF →
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "cms" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const r = await fetch("/api/studio/cms", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    entity: "story",
                    payload: {
                      coupleNames: fd.get("couple"),
                      cityLabel: fd.get("city"),
                      marriedDateLabel: fd.get("date"),
                      consentDocumentKey: fd.get("consent"),
                      quote: fd.get("quote"),
                    },
                  }),
                });
                const j = await r.json();
                setToast(r.ok ? "Success Story published to Homepage & /success-stories!" : (j.error ?? "Failed"));
                if (r.ok) {
                  e.currentTarget.reset();
                  loadModule("cms");
                }
              }}
              className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3"
            >
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Add Consented Success Story</h2>
              <div className="grid grid-cols-2 gap-2">
                <input name="couple" required placeholder="Couple Names *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="city" required placeholder="Cities *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="date" required placeholder="Married Dec 2026 *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input name="consent" required placeholder="Written Consent Ref *" className="min-h-[40px] px-3 rounded-xl border bg-white" />
              </div>
              <textarea name="quote" required rows={2} placeholder="Testimonial quote..." className="w-full p-3 rounded-xl border bg-white" />
              <button type="submit" className="min-h-[40px] px-5 rounded-full bg-maroon-deep text-ivory font-bold">Publish Story →</button>
              <div className="pt-2 space-y-1.5">
                {cmsData.stories.map((s) => (
                  <div key={String(s.id)} className="flex justify-between items-center p-2 rounded-lg bg-white border">
                    <span>{String(s.coupleNames)} ({String(s.marriedDateLabel)})</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/studio/cms?entity=story&id=${String(s.id)}`, { method: "DELETE" });
                        loadModule("cms");
                      }}
                      className="text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                await fetch("/api/studio/cms", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    entity: "blog",
                    payload: {
                      title: fd.get("title"),
                      excerpt: fd.get("excerpt"),
                      bodyMarkdown: fd.get("body"),
                    },
                  }),
                });
                setToast("Blog post published live at /blog!");
                e.currentTarget.reset();
                loadModule("cms");
              }}
              className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-3"
            >
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">Publish Blog Article</h2>
              <input name="title" required placeholder="Article Title *" className="w-full min-h-[40px] px-3 rounded-xl border bg-white" />
              <input name="excerpt" required placeholder="Short Summary *" className="w-full min-h-[40px] px-3 rounded-xl border bg-white" />
              <textarea name="body" required rows={3} placeholder="Article text..." className="w-full p-3 rounded-xl border bg-white" />
              <button type="submit" className="min-h-[40px] px-5 rounded-full bg-maroon-deep text-ivory font-bold">Publish Blog Post →</button>
              <div className="pt-2 space-y-1.5">
                {cmsData.posts.map((p) => (
                  <div key={String(p.id)} className="flex justify-between items-center p-2 rounded-lg bg-white border">
                    <span className="truncate">{String(p.title)}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/studio/cms?entity=blog&id=${String(p.id)}`, { method: "DELETE" });
                        loadModule("cms");
                      }}
                      className="text-rose-700 ml-2 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </form>

            <div className="lg:col-span-2 bg-cream border border-gold/35 rounded-3xl p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">86 SEO Directories &amp; Service Prices ({cmsData.directories.length} SEO routes)</h2>
              <p className="text-ink-muted">Every `/matrimony/*` directory route, `/services/*` pricing label, and global metadata syncs live from PostgreSQL (`cms_seo_directories`, `cms_services`).</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
