import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionContext, isStaffRole } from "@/lib/auth";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

/**
 * The check sits in the layout, above the loading skeleton, so a signed-out visitor gets a real HTTP redirect
 * instead of a 200 page that redirects in the browser.
 */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getSessionContext();
  if (!ctx || !isStaffRole(ctx.user.role)) redirect("/admin");
  return children;
}
