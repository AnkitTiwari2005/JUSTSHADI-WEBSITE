"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Heart, MessageCircle, Users, Settings, Crown, LogOut } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { SwipeDeckGlyph } from "@/components/BespokeSvgElements";

const TABS = [
  { href: "/app", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/app/swipe", label: "Swipe Deck", short: "Swipe", icon: SwipeDeckGlyph },
  { href: "/app/interests", label: "Interests & Shortlist", short: "Interests", icon: Heart },
  { href: "/app/chat", label: "Safe Chat", short: "Chat", icon: MessageCircle },
  { href: "/app/family", label: "Family Mode", short: "Family", icon: Users },
  { href: "/app/settings", label: "Privacy & ID", short: "Privacy", icon: Settings },
  { href: "/app/upgrade", label: "Plans & GST", short: "Plans", icon: Crown },
];

export function PortalNav({
  actingAsName,
  onClearDelegate,
}: {
  actingAsName?: string | null;
  onClearDelegate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [detectedDelegateName, setDetectedDelegateName] = useState<string | null>(null);

  useEffect(() => {
    if (actingAsName !== undefined) return;
    let cancelled = false;
    fetch("/api/app/family", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: {
        ok?: boolean;
        actingAsPrimaryId?: string | null;
        managingProfiles?: { primaryUserId: string; displayName: string }[];
      } | null) => {
        if (cancelled || !j?.ok || !j.actingAsPrimaryId) return;
        const match = j.managingProfiles?.find((m) => m.primaryUserId === j.actingAsPrimaryId);
        if (match) setDetectedDelegateName(match.displayName);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [actingAsName, pathname]);

  const effectiveActingAs = actingAsName !== undefined ? actingAsName : detectedDelegateName;

  async function handleClear() {
    if (onClearDelegate) {
      onClearDelegate();
      return;
    }
    const res = await fetch("/api/app/family", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "switch_profile", primaryUserId: null }),
    });
    if (res.ok) {
      setDetectedDelegateName(null);
      toast.info("Switched back to your own account.");
      router.refresh();
    } else {
      toast.error("Could not switch back right now.");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("justshadi:auth-changed"));
    }
    toast.success("Signed out safely.");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-3 mb-6">
      {effectiveActingAs && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Family Mode Active:</strong> Managing profile &amp; shortlists for <strong>{effectiveActingAs}</strong>.
          </span>
          <button type="button" onClick={handleClear} className="underline font-bold">
            Switch back to own account
          </button>
        </div>
      )}

      {/* Phones get a 4x2 grid so every section (and sign out) is visible; tablets and up get one wrapping row. */}
      <nav aria-label="Member portal sections" className="grid grid-cols-4 gap-1 md:flex md:flex-wrap md:items-center md:justify-between bg-cream border border-gold/35 rounded-2xl p-1.5 md:p-2 shadow-sm">
        <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-wrap md:items-center md:gap-1.5">
          {TABS.map(({ href, label, short, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`min-h-[52px] md:min-h-[38px] whitespace-nowrap px-1 md:px-3.5 py-1.5 rounded-xl text-[11px] md:text-xs font-bold flex flex-col md:flex-row items-center justify-center gap-1 md:gap-1.5 transition-colors ${
                  active ? "bg-maroon-deep text-ivory shadow-sm" : "text-ink-muted hover:text-maroon-deep hover:bg-ivory"
                }`}
              >
                <Icon className="w-4 h-4 md:w-3.5 md:h-3.5" />
                <span className="md:hidden">{short}</span>
                <span className="hidden md:inline">{label}</span>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={logout}
          className="min-h-[52px] md:min-h-[38px] px-1 md:px-3.5 py-1.5 rounded-xl text-[11px] md:text-xs font-semibold text-rose-800 hover:bg-rose-50 flex flex-col md:flex-row items-center justify-center gap-1 md:gap-1.5"
        >
          <LogOut className="w-4 h-4 md:w-3.5 md:h-3.5" />
          <span>Sign Out</span>
        </button>
      </nav>
    </div>
  );
}
