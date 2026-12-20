"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Download, Filter, ShieldAlert, UserCheck } from "lucide-react";
import { StudioMiniCharts } from "./StudioMiniCharts";
import {
  canAccessTab,
  formatInr,
  formatIstDateTime,
  type OverviewResponse,
  type StudioTabId,
} from "./studioTypes";

interface StudioOverviewTabProps {
  data: OverviewResponse;
  onNavigateTab: (tab: StudioTabId) => void;
}

export function StudioOverviewTab({ data, onNavigateTab }: StudioOverviewTabProps) {
  const [auditFilter, setAuditFilter] = useState("");
  const role = data.staffUser.role;
  const k = data.kpis;

  const filteredLogs = useMemo(() => {
    const q = auditFilter.trim().toLowerCase();
    if (!q) return data.auditLogs;
    return data.auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actorLabel.toLowerCase().includes(q) ||
        l.targetTable.toLowerCase().includes(q) ||
        (l.targetId ?? "").toLowerCase().includes(q)
    );
  }, [data.auditLogs, auditFilter]);

  const exportAuditCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Time (IST)", "Action", "Table", "Target ID", "Actor"].map(esc).join(","),
      ...filteredLogs.map((l) =>
        [formatIstDateTime(l.createdAt), l.action, l.targetTable, l.targetId ?? "", l.actorLabel].map(esc).join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `justshadi-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const attentionItems: { label: string; count: number; tab: StudioTabId; tone: string }[] = [
    { label: "Pending Media / IDs", count: k.pendingMedia, tab: "moderation", tone: "bg-amber-50 border-amber-300 text-amber-950" },
    { label: "Open Safety Reports", count: k.openReports, tab: "moderation", tone: "bg-red-50 border-red-300 text-red-950" },
    ...(canAccessTab(role, "RM")
      ? [
          { label: "New Family Leads", count: k.newLeads, tab: "leads" as StudioTabId, tone: "bg-cream border-maroon/20 text-maroon-deep" },
          {
            label: "Reserved Pandit Slots",
            count: k.upcomingConsults,
            tab: "consultations" as StudioTabId,
            tone: "bg-emerald-50 border-emerald-300 text-emerald-950",
          },
        ]
      : []),
    ...(role === "SUPER_ADMIN" && k.deletionQueue > 0
      ? [
          {
            label: "DPDP Purge Queue",
            count: k.deletionQueue,
            tab: "moderation" as StudioTabId,
            tone: "bg-red-50 border-red-400 text-red-950",
          },
        ]
      : []),
  ];

  const kpiCards = [
    {
      label: "Total Profiles",
      value: k.totalProfiles.toLocaleString("en-IN"),
      sub: `+${k.newMembers7d} joined last 7d`,
      onClick: () => onNavigateTab("members"),
    },
    {
      label: "Blue-Shield Verified",
      value: k.blueShieldCount.toLocaleString("en-IN"),
      sub: k.totalProfiles > 0 ? `${Math.round((k.blueShieldCount / k.totalProfiles) * 100)}% of directory` : "0%",
      onClick: () => onNavigateTab("moderation"),
    },
    {
      label: "Active Paid Members",
      value: k.activePaidSubs.toLocaleString("en-IN"),
      sub: "Live paid plans",
      onClick: () => (canAccessTab(role, "RM") ? onNavigateTab("billing") : onNavigateTab("members")),
    },
    {
      label: "Pending Verification",
      value: (k.pendingMedia + k.openReports).toLocaleString("en-IN"),
      sub: `${k.pendingMedia} media · ${k.openReports} safety`,
      onClick: () => onNavigateTab("moderation"),
    },
    {
      label: "GST Revenue Ledger",
      value: formatInr(k.totalGstRevenueInr),
      sub: `${k.totalInvoices} issued GST invoices`,
      onClick: () => (canAccessTab(role, "RM") ? onNavigateTab("billing") : onNavigateTab("overview")),
    },
    {
      label: "Pandit Slots & Leads",
      value: (k.upcomingConsults + k.newLeads).toLocaleString("en-IN"),
      sub: `${k.upcomingConsults} slots · ${k.newLeads} new leads`,
      onClick: () => (canAccessTab(role, "RM") ? onNavigateTab("consultations") : onNavigateTab("overview")),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Attention Needed Action Strip */}
      <section aria-label="Attention required queue" className="bg-cream border border-maroon/15 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-maroon-deep">
            <ShieldAlert className="w-4 h-4 text-[#9A6E1C]" />
            Attention Desk Queue
          </div>
          <span className="text-xs text-[#5A444B]">
            Signed in as <strong className="text-maroon-deep">{data.staffUser.role}</strong>
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {attentionItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-transform hover:-translate-y-0.5 min-h-[40px] ${item.tone}`}
            >
              <span>{item.label}</span>
              <span className="px-2 py-0.5 rounded-full bg-white/80 font-bold tabular-nums">{item.count}</span>
              <ArrowRight className="w-3.5 h-3.5 opacity-70" />
            </button>
          ))}
        </div>
      </section>

      {/* 6 Executive KPIs */}
      <section aria-label="Studio metrics" className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="text-left bg-cream border border-maroon/15 hover:border-maroon/40 rounded-2xl p-4 transition-colors space-y-1.5"
          >
            <div className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#5A444B]">{card.label}</div>
            <div className="font-serif text-2xl sm:text-[26px] font-bold text-maroon-deep tabular-nums">{card.value}</div>
            <div className="text-xs font-medium text-[#7A5612] tabular-nums">{card.sub}</div>
          </button>
        ))}
      </section>

      {/* Chart + Desk Snapshot */}
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <StudioMiniCharts series={data.series ?? []} />
        </div>

        <div className="lg:col-span-2 bg-cream border border-maroon/15 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5612]">Platform Posture</p>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-maroon-deep">Rohini Controls at a Glance</h3>

            <dl className="divide-y divide-maroon/10 text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#5A444B]">Monetization Mode</dt>
                <dd className="font-bold text-maroon-deep">{data.settings?.pricingMode ?? "FREE_PROMO"}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#5A444B]">Default Photo Visibility</dt>
                <dd className="font-bold text-maroon-deep">
                  {data.settings?.defaultPhotoVisibility ?? "ALL_SIGNED_IN"}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#5A444B]">Priority Pandit Token</dt>
                <dd className="font-bold text-maroon-deep tabular-nums">
                  {formatInr(data.settings?.deskConfig?.priorityTokenInr ?? 251)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#5A444B]">Careers Applicant Inbox</dt>
                <dd className="font-bold text-maroon-deep tabular-nums">{k.jobApplications}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#5A444B]">GA4 Analytics Status</dt>
                <dd className="font-bold text-maroon-deep">
                  {data.settings?.deskConfig?.ga4MeasurementId || "Not Configured"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-maroon/10">
            <button
              type="button"
              onClick={() => onNavigateTab("members")}
              className="min-h-[42px] px-3 rounded-xl bg-maroon-deep text-ivory text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" /> Browse Members
            </button>
            {canAccessTab(role, "RM") && (
              <button
                type="button"
                onClick={() => onNavigateTab("intake")}
                className="min-h-[42px] px-3 rounded-xl bg-ivory border border-maroon/25 text-maroon-deep text-xs font-semibold hover:bg-parchment/70"
              >
                + Office Biodata
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Immutable Audit Trail */}
      <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="studio-audit-heading" className="font-serif text-lg sm:text-xl font-bold text-maroon-deep">
              Immutable Studio Audit Trail (Last 40 Events)
            </h3>
            <p className="text-xs text-[#5A444B]">Every sensitive staff action records actor identity and timestamp.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-[#5A444B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Filter actions or staff..."
                aria-label="Filter audit logs"
                className="pl-8 pr-3 py-2 min-h-[40px] rounded-xl bg-ivory border border-maroon/20 text-base sm:text-xs"
              />
            </div>
            <button
              type="button"
              onClick={exportAuditCsv}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-maroon/25 bg-ivory text-xs font-semibold text-maroon-deep hover:bg-parchment"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        </div>

        <div
          role="region"
          tabIndex={0}
          aria-labelledby="studio-audit-heading"
          className="overflow-x-auto max-h-[340px] rounded-xl border border-maroon/12 bg-ivory"
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
              <tr>
                <th className="py-2.5 px-3 font-bold uppercase tracking-wider">Time (IST)</th>
                <th className="py-2.5 px-3 font-bold uppercase tracking-wider">Actor</th>
                <th className="py-2.5 px-3 font-bold uppercase tracking-wider">Action</th>
                <th className="py-2.5 px-3 font-bold uppercase tracking-wider">Table</th>
                <th className="py-2.5 px-3 font-bold uppercase tracking-wider">Target Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-maroon/10 tabular-nums">
              {filteredLogs.map((l) => (
                <tr key={l.id} className="hover:bg-parchment/40">
                  <td className="py-2.5 px-3 whitespace-nowrap text-[#5A444B]">{formatIstDateTime(l.createdAt)}</td>
                  <td className="py-2.5 px-3 font-semibold text-maroon-deep max-w-[200px] truncate">{l.actorLabel}</td>
                  <td className="py-2.5 px-3">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-cream border border-maroon/15 font-mono text-[11px] font-semibold text-maroon-deep">
                      {l.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#4E3B41]">{l.targetTable}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#5A444B] max-w-[160px] truncate">
                    {l.targetId ?? "—"}
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#5A444B]">
                    No audit records match &ldquo;{auditFilter}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
