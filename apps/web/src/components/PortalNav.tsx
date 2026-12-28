"use client";

import React, { useEffect, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Heart, MessageCircle, Users, Settings, Crown, LogOut, UserRound, Loader2 } from "lucide-react";
import { clearPortalCache } from "@/lib/portal-cache";
import { useToast } from "@/components/ToastProvider";
import { SwipeDeckGlyph } from "@/components/BespokeSvgElements";

const TABS = [
  { href: "/app", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/app/profile", label: "My Profile", short: "My Profile", icon: UserRound },
  { href: "/app/swipe", label: "Swipe Deck", short: "Swipe", icon: SwipeDeckGlyph },
  { href: "/app/interests", label: "Interests & Shortlist", short: "Interests", icon: Heart },
  { href: "/app/chat", label: "Safe Chat", short: "Chat", icon: MessageCircle },
  { href: "/app/family", label: "Family Mode", short: "Family", icon: Users },
  { href: "/app/settings", label: "Privacy & ID", short: "Privacy", icon: Settings },
  { href: "/app/upgrade", label: "Plans & GST", short: "Plans", icon: Crown },
];

/** The tab's icon turns into a spinner from the tap until the section arrives. */
function TabIcon({ icon: Icon }: { icon: (typeof TABS)[number]["icon"] }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-label="Opening" />
  ) : (
    <Icon className="w-4 h-4" />
  );
}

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

  // Highlight the tapped tab immediately, not when the server answers.
  const [tapped, setTapped] = useState<string | null>(null);
  useEffect(() => setTapped(null), [pathname]);
  const current = tapped ?? pathname;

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
      // Every section on screen belongs to the other account: start them all afresh.
      clearPortalCache();
      window.location.reload();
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
            <strong>Family Mode Active:</strong> Managing profile &amp; shortlists for <strong>{effectiveActingAs.replace(/\.$/, "")}</strong>.
          </span>
          <button type="button" onClick={handleClear} className="underline font-bold">
            Switch back to own account
          </button>
        </div>
      )}

      {/* Phones get a 3x3 grid so every section (and sign out) is visible; wider screens get one row. */}
      <nav aria-label="Member portal sections" className="grid grid-cols-3 gap-1 lg:flex lg:items-center lg:justify-between bg-cream border border-gold/35 rounded-2xl p-1.5 lg:p-2 shadow-sm">
        <div className="contents lg:flex lg:min-w-0 lg:flex-1 lg:items-center lg:gap-0.5">
          {TABS.map(({ href, label, short, icon }) => {
            const active = current === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setTapped(href);
                }}
                aria-current={pathname === href ? "page" : undefined}
                className={`min-h-[50px] lg:min-h-[40px] whitespace-nowrap px-1 lg:px-2.5 py-1.5 rounded-xl text-[12px] lg:text-xs font-bold flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-colors active:scale-[0.97] ${
                  active ? "bg-maroon-deep text-ivory shadow-sm" : "text-ink-muted hover:text-maroon-deep hover:bg-ivory"
                }`}
              >
                <TabIcon icon={icon} />
                <span className="xl:hidden">{short}</span>
                <span className="hidden xl:inline">{label}</span>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={logout}
          className="min-h-[50px] lg:min-h-[40px] whitespace-nowrap px-1 lg:px-2.5 py-1.5 rounded-xl text-[12px] lg:text-xs font-semibold text-rose-800 hover:bg-rose-50 flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </nav>
    </div>
  );
}
