import React from "react";
import Link from "next/link";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { getDirectoryProfiles } from "@/lib/profile-service";
import { toGuestCard, toMemberCard } from "@/lib/profile-cards";
import { SwipeDeck } from "@/components/SwipeDeck";
import { PortalNav } from "@/components/PortalNav";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Swipe Discovery",
  description: "Swipe right to express interest or shortlist, swipe left to pass — ranked by the 6-Matrix Match Engine.",
};

export default async function SwipePage() {
  const ctx = await getSessionContext();
  const isStaffViewer = Boolean(ctx && isStaffRole(ctx.user.role));
  const rawProfiles = await getDirectoryProfiles({
    viewerUserId: isStaffViewer ? null : (ctx?.effectiveUserId ?? null),
    seekerGenderView: "groom",
    excludeSwiped: Boolean(ctx && !isStaffViewer),
  });
  const profiles = ctx && !isStaffViewer ? rawProfiles.slice(0, 48).map(toMemberCard) : rawProfiles.slice(0, 12).map(toGuestCard);

  return (
    <div className="py-10 sm:py-14 bg-ivory min-h-[80vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        {ctx && !isStaffViewer && <PortalNav actingAsName={ctx.actingAsDelegate?.primaryName} />}
        {isStaffViewer && (
          <div className="rounded-2xl bg-cream border border-gold/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-maroon-deep">
            <span><strong>Staff Preview Mode:</strong> Browsing curated discovery stack cleanly without member shortlist state.</span>
            <Link href="/studio" className="font-bold underline">Open Studio Desk →</Link>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Interactive Discovery</span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-deep mt-1">
              Left / Right Match Swipe
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              Right to Interest/Shortlist · Left to Pass · Ranked across Culture, Physical, Geography, Career, Lifestyle &amp; Kundli.
            </p>
          </div>
          <Link
            href="/search"
            className="px-4 py-2.5 rounded-full bg-cream border border-maroon/20 text-xs font-bold text-maroon-deep hover:border-gold self-start"
          >
            Switch to Filter List →
          </Link>
        </div>

        <SwipeDeck profiles={profiles} signedIn={Boolean(ctx) && !isStaffViewer} isStaff={isStaffViewer} />
      </div>
    </div>
  );
}
