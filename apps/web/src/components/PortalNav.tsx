"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Heart, MessageCircle, Users, Settings, Crown, LogOut, Sparkles } from "lucide-react";

const TABS = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/swipe", label: "Swipe Deck", icon: Sparkles },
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

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-3 mb-6">
      {actingAsName && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Family Mode Active:</strong> Managing profile &amp; shortlists for <strong>{actingAsName}</strong>.
          </span>
          {onClearDelegate && (
            <button type="button" onClick={onClearDelegate} className="underline font-bold">
              Switch back to own account
            </button>
          )}
        </div>
      )}

      <nav aria-label="Member portal sections" className="flex flex-wrap items-center justify-between gap-2 bg-cream border border-gold/35 rounded-2xl p-2 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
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
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-rose-800 hover:bg-rose-50 inline-flex items-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </nav>
    </div>
  );
}
