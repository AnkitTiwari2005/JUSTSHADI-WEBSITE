"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ScrollText,
  Briefcase,
  Command,
  Compass,
  CreditCard,
  FilePlus2,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { MandapCrestLogo } from "@/components/BespokeSvgElements";
import {
  canAccessTab,
  STUDIO_NAV_GROUPS,
  type StaffUserSession,
  type StudioTabId,
} from "./studioTypes";

interface StudioShellProps {
  staffUser: StaffUserSession | null;
  pricingMode?: "FREE_PROMO" | "PAID_ACTIVE";
  defaultPhotoVisibility?: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
  activeTab: StudioTabId;
  onSelectTab: (tab: StudioTabId) => void;
  badges?: Partial<Record<StudioTabId, number>>;
  onQuickMemberSearch?: (query: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const TAB_ICONS: Record<StudioTabId, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  members: Users,
  intake: FilePlus2,
  moderation: ShieldCheck,
  consultations: Compass,
  leads: Briefcase,
  billing: CreditCard,
  cms: Activity,
  audit: ScrollText,
};

export function StudioShell({
  staffUser,
  pricingMode = "FREE_PROMO",
  defaultPhotoVisibility = "ALL_SIGNED_IN",
  activeTab,
  onSelectTab,
  badges = {},
  onQuickMemberSearch,
  onLogout,
  children,
}: StudioShellProps) {
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const cmdDialogRef = useRef<HTMLDialogElement>(null);
  const [cmdQuery, setCmdQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [railToggledManually, setRailToggledManually] = useState(false);
  const isIntakeMode = activeTab === "intake";

  useEffect(() => {
    if (railToggledManually) return;
    setRailCollapsed(activeTab === "intake");
  }, [activeTab, railToggledManually]);

  const openMobileNav = () => {
    setMobileOpen(true);
    if (mobileDialogRef.current && !mobileDialogRef.current.open) {
      mobileDialogRef.current.showModal();
    }
  };
  const closeMobileNav = () => {
    setMobileOpen(false);
    if (mobileDialogRef.current?.open) mobileDialogRef.current.close();
  };

  const openCmdPalette = () => {
    if (cmdDialogRef.current && !cmdDialogRef.current.open) {
      cmdDialogRef.current.showModal();
    }
  };
  const closeCmdPalette = () => {
    if (cmdDialogRef.current?.open) cmdDialogRef.current.close();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCmdPalette();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentTabMeta =
    STUDIO_NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeTab) ?? STUDIO_NAV_GROUPS[0]!.items[0]!;

  const renderRailContent = (isMobile = false) => {
    const slim = !isMobile && railCollapsed;
    return (
      <div className="flex flex-col h-full bg-[#2D0812] text-[#FAF6EF] select-none">
        <div
          className={`border-b border-[#F3E5AB]/15 flex items-center gap-2 ${
            slim ? "px-2.5 py-3.5 justify-center" : "px-4 py-4 justify-between"
          }`}
        >
          <div className={`flex items-center gap-2.5 min-w-0 ${slim ? "justify-center" : ""}`}>
            <div className="w-9 h-9 rounded-xl bg-[#3D0D1A] border border-[#E2B45C]/35 flex items-center justify-center shrink-0">
              <MandapCrestLogo className="w-5 h-5" />
            </div>
            {!slim && (
              <div className="min-w-0">
                <div className="font-serif text-base font-bold tracking-tight text-[#FAF6EF] truncate">
                  JustShadi Studio
                </div>
                <div className="text-[11px] text-[#E2B45C] tracking-wide truncate">
                  Sector 15 Rohini · Est. 2005
                </div>
              </div>
            )}
          </div>
          {!isMobile && !slim && (
            <button
              type="button"
              onClick={() => {
                setRailCollapsed(true);
                setRailToggledManually(true);
              }}
              title="Collapse sidebar for wider workspace"
              aria-label="Collapse sidebar"
              className="w-8 h-8 rounded-lg bg-[#3D0D1A] hover:bg-[#4F1324] text-[#FAF6EF]/80 hover:text-[#FAF6EF] flex items-center justify-center shrink-0 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={closeMobileNav}
              aria-label="Close Studio menu"
              className="min-h-[44px] min-w-[44px] rounded-full bg-[#3D0D1A] text-[#FAF6EF] flex items-center justify-center hover:bg-[#4F1324]"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div
          className={`flex-1 overflow-y-auto px-2.5 ${
            slim ? "py-3 space-y-2" : "py-3 space-y-4"
          }`}
        >
          {slim && (
            <button
              type="button"
              onClick={() => {
                setRailCollapsed(false);
                setRailToggledManually(true);
              }}
              title="Expand sidebar labels"
              aria-label="Expand sidebar"
              className="w-full min-h-[38px] rounded-xl bg-[#3D0D1A] hover:bg-[#4F1324] text-[#E2B45C] flex items-center justify-center transition-colors mb-1"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}
          {STUDIO_NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => canAccessTab(staffUser?.role, item.minRole));
            if (!visibleItems.length) return null;
            return (
              <div key={group.heading} className="space-y-0.5">
                {!slim && (
                  <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#E2B45C]/80">
                    {group.heading}
                  </div>
                )}
                <div role="tablist" aria-label={group.heading} className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = TAB_ICONS[item.id];
                    const isActive = activeTab === item.id;
                    const badge = badges[item.id] ?? 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        title={slim ? `${item.label}${badge > 0 ? ` (${badge})` : ""}` : undefined}
                        aria-label={slim ? item.label : undefined}
                        onClick={() => {
                          onSelectTab(item.id);
                          if (isMobile) closeMobileNav();
                        }}
                        className={`relative w-full text-left rounded-xl flex items-center transition-colors ${
                          slim
                            ? "justify-center px-2 py-2.5 min-h-[42px]"
                            : "justify-between gap-2 px-3 py-2 min-h-[40px]"
                        } ${
                          isActive
                            ? "bg-[#FAF6EF] text-[#2D0812] shadow-sm font-semibold"
                            : "text-[#FAF6EF]/85 hover:bg-[#3E0F1C] hover:text-[#FAF6EF]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#2D0812]" : "text-[#E2B45C]"}`} />
                          {!slim && <span className="text-[13px] truncate">{item.label}</span>}
                        </span>
                        {!slim && badge > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${
                              isActive ? "bg-[#2D0812] text-[#FAF6EF]" : "bg-[#E2B45C] text-[#2D0812]"
                            }`}
                          >
                            {badge > 99 ? "99+" : badge}
                          </span>
                        )}
                        {slim && badge > 0 && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E2B45C]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className={`border-t border-[#F3E5AB]/15 bg-[#24060E] ${slim ? "p-2 space-y-1.5" : "p-3.5 space-y-2.5"}`}>
          {!slim && staffUser && (
            <div className="rounded-xl bg-[#380B17] border border-[#E2B45C]/25 px-3 py-2 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#F3D283]">{staffUser.role.replace("_", " ")}</span>
                <span className="text-[11px] font-mono text-[#FAF6EF]/75">{staffUser.memberCode}</span>
              </div>
              <div className="text-[11px] text-[#FAF6EF]/80 truncate">{staffUser.email ?? "Rohini Desk Account"}</div>
            </div>
          )}
          <div className={`flex items-center gap-1.5 ${slim ? "flex-col" : ""}`}>
            <Link
              href="/"
              title="Public Site"
              aria-label={slim ? "Public Site" : undefined}
              className={`${
                slim ? "w-full min-h-[36px]" : "flex-1 min-h-[38px]"
              } inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#380B17] hover:bg-[#4B1221] text-xs font-semibold text-[#FAF6EF] border border-[#F3E5AB]/15`}
            >
              <Home className="w-3.5 h-3.5" />
              {!slim && <span>Public Site</span>}
            </Link>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              aria-label={slim ? "Sign Out" : undefined}
              className={`${
                slim ? "w-full min-h-[36px]" : "flex-1 min-h-[38px]"
              } inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FAF6EF]/10 hover:bg-red-900/60 text-xs font-semibold text-[#FAF6EF] border border-[#F3E5AB]/20`}
            >
              <LogOut className="w-3.5 h-3.5" />
              {!slim && <span>Sign Out</span>}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const cmdTargets = STUDIO_NAV_GROUPS.flatMap((g) => g.items).filter(
    (item) =>
      canAccessTab(staffUser?.role, item.minRole) &&
      (!cmdQuery.trim() ||
        item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()) ||
        item.shortDesc.toLowerCase().includes(cmdQuery.trim().toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-[#FAF6EF] text-ink flex flex-col lg:flex-row">
      {/* Desktop Left Rail */}
      <aside
        className={`hidden lg:block shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-maroon/20 transition-[width] duration-200 ${
          railCollapsed ? "w-[72px]" : "w-[256px]"
        }`}
      >
        {renderRailContent(false)}
      </aside>

      {/* Mobile Native <dialog> Navigation Drawer */}
      <dialog
        ref={mobileDialogRef}
        aria-label="Studio Mobile Navigation"
        onClose={() => setMobileOpen(false)}
        onClick={(e) => {
          if (e.target === mobileDialogRef.current) closeMobileNav();
        }}
        className="m-0 p-0 h-full max-h-none w-[290px] max-w-[85vw] bg-[#2D0812] border-r border-[#E2B45C]/30 backdrop:bg-maroon-deep/65 open:block"
      >
        {mobileOpen && renderRailContent(true)}
      </dialog>

      {/* Cmd/Ctrl+K Quick Jump Palette */}
      <dialog
        ref={cmdDialogRef}
        aria-label="Studio Quick Jump"
        onClick={(e) => {
          if (e.target === cmdDialogRef.current) closeCmdPalette();
        }}
        className="m-auto p-0 rounded-2xl w-[92vw] max-w-lg bg-cream border border-maroon/20 shadow-2xl backdrop:bg-maroon-deep/55"
      >
        <div className="p-4 border-b border-maroon/10 flex items-center gap-2">
          <Search className="w-4 h-4 text-maroon-deep shrink-0" />
          <input aria-label="Jump to workspace or search a member by code / mobile / name"
            type="search"
            value={cmdQuery}
            onChange={(e) => setCmdQuery(e.target.value)}
            placeholder="Jump to workspace or search a member by code / mobile / name..."
            className="w-full text-base sm:text-sm bg-transparent outline-none text-ink"
            autoFocus
          />
          <button
            type="button"
            onClick={closeCmdPalette}
            aria-label="Close quick jump"
            className="min-h-[36px] min-w-[36px] rounded-full hover:bg-parchment flex items-center justify-center text-maroon-deep"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-3 max-h-80 overflow-y-auto space-y-1.5">
          {cmdQuery.trim().length >= 2 && onQuickMemberSearch && (
            <button
              type="button"
              onClick={() => {
                onQuickMemberSearch(cmdQuery.trim());
                closeCmdPalette();
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-sm font-semibold text-maroon-deep flex items-center justify-between"
            >
              <span>Search Members for &ldquo;{cmdQuery.trim()}&rdquo;</span>
              <span className="text-xs font-bold text-[#7A5612]">Directory &rarr;</span>
            </button>
          )}
          {cmdTargets.map((item) => {
            const Icon = TAB_ICONS[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  closeCmdPalette();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-parchment/70 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-maroon-deep" />
                  <span>
                    <span className="block text-sm font-semibold text-maroon-deep">{item.label}</span>
                    <span className="block text-xs text-[#5A444B]">{item.shortDesc}</span>
                  </span>
                </span>
                <span className="text-xs text-[#5A444B]">Open</span>
              </button>
            );
          })}
        </div>
      </dialog>

      {/* Main Editorial Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className={`sticky top-0 z-20 bg-[#FAF6EF]/95 backdrop-blur border-b border-maroon/12 px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 ${
            isIntakeMode ? "py-2" : "py-3.5 lg:px-8"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={openMobileNav}
              aria-label="Open Studio menu"
              className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl border border-maroon/20 bg-cream text-maroon-deep flex items-center justify-center shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              {!isIntakeMode && (
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5612] truncate">
                  Rohini Studio Desk · {currentTabMeta.label}
                </div>
              )}
              <h1
                className={`font-serif font-bold text-maroon-deep truncate ${
                  isIntakeMode ? "text-base sm:text-lg" : "text-xl sm:text-2xl"
                }`}
              >
                {isIntakeMode ? "Rohini Desk · Biodata Workspace" : currentTabMeta.shortDesc}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCmdPalette}
              className="inline-flex items-center gap-2 min-h-[36px] px-3 rounded-full bg-cream border border-maroon/20 text-xs font-semibold text-maroon-deep hover:border-maroon/40"
            >
              <Command className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Quick Jump / Search</span>
              <span className="px-1.5 py-0.5 rounded bg-parchment text-[10px] font-mono">Ctrl K</span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                pricingMode === "PAID_ACTIVE"
                  ? "bg-maroon-deep text-ivory border-maroon-deep"
                  : "bg-emerald-50 text-emerald-900 border-emerald-300"
              }`}
            >
              {pricingMode === "PAID_ACTIVE" ? "Paid Active" : "Free Promo"}
            </span>

            <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-cream border border-maroon/15 text-[#4E3B41]">
              Photos: {defaultPhotoVisibility.replace(/_/g, " ")}
            </span>
          </div>
        </header>

        <main
          className={`flex-1 w-full mx-auto ${
            isIntakeMode ? "px-3 sm:px-5 py-2.5 max-w-[1680px]" : "px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px]"
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
