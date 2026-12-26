import { Suspense } from "react";
import type { Metadata } from "next";
import { PortalNav } from "@/components/PortalNav";
import { getSessionContext, isStaffRole } from "@/lib/auth";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

async function MemberNav() {
  const ctx = await getSessionContext();
  if (!ctx || isStaffRole(ctx.user.role)) return null;
  return <PortalNav actingAsName={ctx.actingAsDelegate?.primaryName ?? null} />;
}

/**
 * The section menu lives here, outside the pages, so it stays on screen while you move between sections instead of
 * disappearing and being drawn again each time.
 */
export default function MemberAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-ivory">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 no-print">
        <Suspense fallback={<div className="js-skel h-[178px] lg:h-[58px] rounded-2xl mb-6" aria-hidden="true" />}>
          <MemberNav />
        </Suspense>
      </div>
      {children}
    </div>
  );
}
