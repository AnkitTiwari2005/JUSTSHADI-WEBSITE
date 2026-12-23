"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { MemberInspectorDrawer } from "@/components/studio/MemberInspectorDrawer";
import { StudioAuditTab } from "@/components/studio/StudioAuditTab";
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

export function StudioWorkspace({ onSignedOut }: { onSignedOut?: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTabId>("overview");
  const [memberSearchSeed, setMemberSearchSeed] = useState("");
  const [memberSearchNonce, setMemberSearchNonce] = useState(0);
  const [intakeDraft, setIntakeDraft] = useState<IntakeDraftPrefill | null>(null);
  const [globalInspectId, setGlobalInspectId] = useState<string | null>(null);
  const onSignedOutRef = useRef(onSignedOut);
  onSignedOutRef.current = onSignedOut;

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/studio/overview", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setOverview(null);
        if (onSignedOutRef.current) {
          onSignedOutRef.current();
        } else {
          router.replace("/admin");
          router.refresh();
        }
        return;
      }
      const data = (await res.json().catch(() => ({}))) as OverviewResponse;
      if (data.ok) {
        setOverview(data);
      } else if (onSignedOutRef.current) {
        onSignedOutRef.current();
      } else {
        router.replace("/admin");
      }
    } catch {
      toast.error("Unable to reach Rohini Studio Desk.");
    } finally {
      setLoading(false);
    }
  }, [router, toast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleLogout = async () => {
    try {
      try {
        sessionStorage.removeItem("js_studio_biodata_tabs_v2");
      } catch {}
      await fetch("/api/auth/logout", { method: "POST" });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("justshadi:auth-changed"));
      }
      setOverview(null);
      toast.info("Signed out of Studio Desk.");
      if (onSignedOutRef.current) {
        onSignedOutRef.current();
      } else {
        router.replace("/admin");
      }
      router.refresh();
    } catch {
      toast.error("Error signing out.");
    }
  };

  if (loading || !overview) {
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

  const staffRole = overview.staffUser.role;
  const effectiveTab: StudioTabId = (() => {
    if (activeTab === "intake" || activeTab === "consultations" || activeTab === "leads" || activeTab === "billing") {
      return canAccessTab(staffRole, "RM") ? activeTab : "overview";
    }
    if (activeTab === "audit") return staffRole === "SUPER_ADMIN" ? activeTab : "overview";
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
      onSelectTab={(tab) => {
        if (tab !== "members") setMemberSearchSeed("");
        setActiveTab(tab);
      }}
      badges={badges}
      onQuickMemberSearch={(query) => {
        setMemberSearchSeed(query);
        setMemberSearchNonce((n) => n + 1);
        setActiveTab("members");
      }}
      onLogout={() => void handleLogout()}
    >
      {effectiveTab === "overview" && (
        <StudioOverviewTab data={overview} onNavigateTab={(tab) => setActiveTab(tab)} />
      )}

      {effectiveTab === "members" && (
        <StudioMembersTab staffRole={staffRole} initialQuery={memberSearchSeed} searchNonce={memberSearchNonce} />
      )}

      {effectiveTab === "intake" && (
        <StudioIntakeTab
          prefill={intakeDraft}
          staffRole={staffRole}
          staffUserId={overview.staffUser.id}
          onOpenMember={(userId) => setGlobalInspectId(userId)}
          onProfileCreated={() => void loadOverview()}
        />
      )}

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
            setIntakeDraft({ ...draft, nonce: Date.now() });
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

      {effectiveTab === "audit" && <StudioAuditTab />}

      <MemberInspectorDrawer
        memberId={globalInspectId}
        staffRole={staffRole}
        onClose={() => setGlobalInspectId(null)}
        onMemberChanged={() => void loadOverview()}
      />
    </StudioShell>
  );
}
