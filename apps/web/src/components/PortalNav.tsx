"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Heart, MessageCircle, Users, Settings, Crown, LogOut } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { SwipeDeckGlyph } from "@/components/BespokeSvgElements";

const TABS = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/swipe", label: "Swipe Deck", icon: SwipeDeckGlyph },
  { href: "/app/interests", label: "Interests & Shortlist", icon: Heart },
  { href: "/app/chat", label: "Safe Chat", icon: MessageCircle },
  { href: "/app/family", label: "Family Mode", icon: Users },
  { href: "/app/settings", label: "Privacy & ID", icon: Settings },
  { href: "/app/upgrade", label: "Plans & GST", icon: Crown },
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

      {/* One swipeable row on phones (it used to wrap into six rows and push the swipe card below the fold); wraps on tablets and up. */}
      <nav aria-label="Member portal sections" className="flex items-center gap-2 md:flex-wrap md:justify-between bg-cream border border-gold/35 rounded-2xl p-2 shadow-sm">
        {/* The fade on the right edge shows phone users that the row scrolls; the right padding keeps the last tab clear of it. */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto max-md:pr-8 max-md:[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] md:flex-wrap md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`min-h-[38px] shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  active ? "bg-maroon-deep text-ivory shadow-sm" : "text-ink-muted hover:text-maroon-deep hover:bg-ivory"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={logout}
          aria-label="Sign out"
          className="min-h-[38px] shrink-0 px-3 md:px-3.5 py-1.5 rounded-xl text-xs font-semibold text-rose-800 hover:bg-rose-50 inline-flex items-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Sign Out</span>
        </button>
      </nav>
    </div>
  );
}
