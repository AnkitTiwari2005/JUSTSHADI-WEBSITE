"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MandapCrestLogo, VedicMandalaMedallion } from "@/components/BespokeSvgElements";
import { useToast } from "@/components/ToastProvider";
import { MemberInspectorDrawer } from "@/components/studio/MemberInspectorDrawer";
import { StudioBillingTab } from "@/components/studio/StudioBillingTab";
import { StudioCmsTeamTab } from "@/components/studio/StudioCmsTeamTab";
import { StudioIntakeTab } from "@/components/studio/StudioIntakeTab";
import { StudioKundliTab } from "@/components/studio/StudioKundliTab";
import { StudioLeadsTab } from "@/components/studio/StudioLeadsTab";
import { StudioMembersTab } from "@/components/studio/StudioMembersTab";
import { StudioModerationSafetyTab } from "@/components/studio/StudioModerationSafetyTab";
import { StudioOverviewTab } from "@/components/studio/StudioOverviewTab";
import { StudioShell } from "@/components/studio/StudioShell";
import { StudioOverviewSkeleton } from "@/components/studio/StudioSkeletons";
import {
  canAccessTab,
  type IntakeDraftPrefill,
  type OverviewResponse,
  type StudioTabId,
} from "@/components/studio/studioTypes";

export default function StudioAdminPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTabId>("overview");
  const [memberSearchSeed, setMemberSearchSeed] = useState("");
  const [intakeDraft, setIntakeDraft] = useState<IntakeDraftPrefill | null>(null);
  const [globalInspectId, setGlobalInspectId] = useState<string | null>(null);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/studio/overview", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setUnauthorized(true);
        setOverview(null);
        return;
      }
      const data = (await res.json()) as OverviewResponse;
      if (data.ok) {
        setOverview(data);
        setUnauthorized(false);
      } else {
        setUnauthorized(true);
      }
    } catch {
      toast.error("Unable to reach Rohini Studio Desk.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setOverview(null);
      setUnauthorized(true);
      toast.info("Signed out of Studio Desk.");
    } catch {
      toast.error("Error signing out.");
    }
  };

  if (loading && !overview) {
    return (
      <div className="min-h-screen bg-[#FAF6EF] flex flex-col lg:flex-row">
        <div className="hidden lg:block w-[272px] bg-[#2D0812] shrink-0 p-6 space-y-4">
          <div className="h-10 w-44 rounded-xl bg-white/10 animate-pulse" />
          <div className="space-y-2 pt-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-10 rounded-xl bg-white/10 animate-pulse" />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6 sm:p-8 max-w-[1440px] mx-auto w-full space-y-6">
          <div className="h-12 w-72 rounded-xl bg-maroon/10 animate-pulse" />
          <StudioOverviewSkeleton />
        </div>
      </div>
    );
  }

  const handleStaffSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: loginIdentifier.trim(), password: loginPassword }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setLoginError(j.error ?? "Invalid staff credentials.");
        return;
      }
      setLoading(true);
      await loadOverview();
      toast.success("Welcome back to Rohini Studio Desk.");
    } catch {
      setLoginError("Unable to reach authentication server.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleDevAdminQuickLogin = async () => {
    setLoginBusy(true);
    setLoginError("");
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset: "admin" }),
      });
      if (!res.ok) {
        setLoginError("Dev quick login unavailable.");
        return;
      }
      setLoading(true);
      await loadOverview();
    } catch {
      setLoginError("Network error on dev quick login.");
    } finally {
      setLoginBusy(false);
    }
  };

  if (unauthorized || !overview) {
    return (
      <div className="min-h-screen bg-[#FAF6EF] flex flex-col justify-center px-4 py-12">
        <div className="max-w-md w-full mx-auto space-y-6">
          <div className="text-center space-y-3">
            <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#2D0812] border border-[#E2B45C]/40 shadow-lg">
              <MandapCrestLogo className="w-9 h-9" />
              <span className="sr-only">JustShadi Studio</span>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7A5612]">
                Rohini Office Portal · Authorized Access Only
              </p>
              <h1 className="font-serif text-3xl font-bold text-maroon-deep mt-1">JustShadi Studio 2.0</h1>
              <p className="text-xs text-[#5A444B] mt-1">
                Sign in with your Super Admin, Relationship Manager, or Moderator credentials.
              </p>
            </div>
          </div>

          <div className="bg-cream border border-maroon/20 rounded-3xl p-5 sm:p-6 shadow-sm relative overflow-hidden space-y-4">
            <div className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 opacity-10">
              <VedicMandalaMedallion className="w-full h-full" />
            </div>

            <form onSubmit={handleStaffSignIn} className="space-y-3.5 relative z-10">
              {loginError && (
                <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-900">
                  {loginError}
                </div>
              )}

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-maroon-deep">Staff Email or 10-Digit Mobile</span>
                <input
                  required
                  type="text"
                  autoComplete="username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="studio@justshadi.in or 9250231375"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-maroon/25 bg-ivory text-base sm:text-sm"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-maroon-deep">Password</span>
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter Studio password"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-maroon/25 bg-ivory text-base sm:text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full min-h-[46px] rounded-full bg-maroon-deep text-ivory text-sm font-semibold hover:bg-maroon-deep/90 disabled:opacity-60"
              >
                {loginBusy ? "Verifying Staff Session..." : "Sign In to Studio Desk"}
              </button>
            </form>

            {process.env.NODE_ENV === "development" && (
              <div className="pt-2 border-t border-maroon/10 text-center">
                <button
                  type="button"
                  disabled={loginBusy}
                  onClick={() => void handleDevAdminQuickLogin()}
                  className="text-xs font-semibold underline text-[#7A5612] hover:text-maroon-deep"
                >
                  Dev Environment: Quick Sign In as Seeded Super Admin
                </button>
              </div>
            )}
          </div>

          <div className="text-center text-xs text-[#5A444B] flex flex-wrap justify-center gap-4">
            <Link href="/" className="underline font-semibold text-maroon-deep">
              &larr; Return to JustShadi Home
            </Link>
            <Link href="/login?next=/studio" className="underline font-semibold text-maroon-deep">
              Use OTP / Family Portal Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const staffRole = overview.staffUser.role;
  const effectiveTab: StudioTabId = (() => {
    if (activeTab === "intake" || activeTab === "consultations" || activeTab === "leads" || activeTab === "billing") {
      return canAccessTab(staffRole, "RM") ? activeTab : "overview";
    }
    return activeTab;
  })();

  const badges: Partial<Record<StudioTabId, number>> = {
    moderation: overview.kpis.pendingMedia + overview.kpis.openReports,
    leads: overview.kpis.newLeads,
    consultations: overview.kpis.upcomingConsults,
  };

  return (
    <StudioShell
      staffUser={overview.staffUser}
      pricingMode={overview.settings?.pricingMode}
      defaultPhotoVisibility={overview.settings?.defaultPhotoVisibility ?? "ALL_SIGNED_IN"}
      activeTab={effectiveTab}
      onSelectTab={(tab) => setActiveTab(tab)}
      badges={badges}
      onQuickMemberSearch={(query) => {
        setMemberSearchSeed(query);
        setActiveTab("members");
      }}
      onLogout={() => void handleLogout()}
    >
      {effectiveTab === "overview" && (
        <StudioOverviewTab data={overview} onNavigateTab={(tab) => setActiveTab(tab)} />
      )}

      {effectiveTab === "members" && (
        <StudioMembersTab staffRole={staffRole} initialQuery={memberSearchSeed} />
      )}

      {effectiveTab === "intake" && <StudioIntakeTab prefill={intakeDraft} />}

      {effectiveTab === "moderation" && (
        <StudioModerationSafetyTab
          staffRole={staffRole}
          onOpenMember={(userId) => setGlobalInspectId(userId)}
          onQueueChanged={() => void loadOverview()}
        />
      )}

      {effectiveTab === "consultations" && (
        <StudioKundliTab
          staffRole={staffRole}
          settings={overview.settings}
          onOpenMember={(userId) => setGlobalInspectId(userId)}
          onSettingsUpdated={() => void loadOverview()}
        />
      )}

      {effectiveTab === "leads" && (
        <StudioLeadsTab
          staffRole={staffRole}
          onConvertLeadToIntake={(draft) => {
            setIntakeDraft(draft);
            setActiveTab("intake");
          }}
          onLeadsChanged={() => void loadOverview()}
        />
      )}

      {effectiveTab === "billing" && (
        <StudioBillingTab staffRole={staffRole} onSettingsUpdated={() => void loadOverview()} />
      )}

      {effectiveTab === "cms" && (
        <StudioCmsTeamTab staffRole={staffRole} onSettingsUpdated={() => void loadOverview()} />
      )}

      <MemberInspectorDrawer
        memberId={globalInspectId}
        staffRole={staffRole}
        onClose={() => setGlobalInspectId(null)}
        onMemberChanged={() => void loadOverview()}
      />
    </StudioShell>
  );
}
