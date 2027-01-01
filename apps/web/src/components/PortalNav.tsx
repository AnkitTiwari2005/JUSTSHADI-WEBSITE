"use client";

import React, { useEffect, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Heart, MessageCircle, Users, Settings, Crown, LogOut, UserRound, Loader2 } from "lucide-react";
import { clearPortalCache } from "@/lib/portal-cache";
import { useToast } from "@/components/ToastProvider";
import { SwipeDeckGlyph } from "@/components/BespokeSvgElements";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";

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
  const { lang } = useLanguage();
  const pn = EXTRA_UI_DICT[lang].portalNav;
  const [detectedDelegateName, setDetectedDelegateName] = useState<string | null>(null);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  useEffect(() => {
    let active = true;
    const onUnread = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === "number" && active) setUnreadChatCount(detail);
    };
    window.addEventListener("justshadi:chat-unread", onUnread);
    fetch("/api/app/chat", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { ok?: boolean; totalUnreadCount?: number } | null) => {
        if (active && j?.ok && typeof j.totalUnreadCount === "number") {
          setUnreadChatCount(j.totalUnreadCount);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      window.removeEventListener("justshadi:chat-unread", onUnread);
    };
  }, [pathname]);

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
            <strong>{pn.familyBannerTitle}</strong> {pn.familyBannerBody} <strong>{effectiveActingAs.replace(/\.$/, "")}</strong>.
          </span>
          <button type="button" onClick={handleClear} className="underline font-bold">
            {pn.switchBack}
          </button>
        </div>
      )}

      {/* Phones get a 3x3 grid so every section (and sign out) is visible; wider screens get one row. */}
      <nav aria-label="Member portal sections" className="grid grid-cols-3 gap-1 lg:flex lg:items-center lg:justify-between bg-cream border border-gold/35 rounded-2xl p-1.5 lg:p-2 shadow-sm">
        <div className="contents lg:flex lg:min-w-0 lg:flex-1 lg:items-center lg:gap-0.5">
          {TABS.map(({ href, label, short, icon }) => {
            const active = current === href;
            const loc = pn.tabs[href];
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
                <span className="xl:hidden">{loc?.short ?? short}</span>
                <span className="hidden xl:inline">{loc?.label ?? label}</span>
                {href === "/app/chat" && unreadChatCount > 0 && (
                  <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-maroon-deep text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                    {unreadChatCount > 99 ? "99+" : unreadChatCount}
                  </span>
                )}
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
          <span>{pn.signOut}</span>
        </button>
      </nav>
    </div>
  );
}
