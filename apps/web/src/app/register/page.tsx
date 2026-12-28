import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { safeRedirectPath } from "@justshadi/shared/utils";
import { RegisterClient } from "@/components/RegisterClient";

// Rendered per request so the middleware nonce reaches its scripts.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Register Free in 45 Seconds",
  description: "Create your verified JustShadi profile in 45 seconds with explicit DPDP 2023 privacy consent.",
  robots: { index: false, follow: false },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const rawNext = safeRedirectPath(sp.next, "/app");
  // Someone part-way through sign-up (account made, mobile not yet confirmed) must stay here to enter the code.
  const ctx = await getSessionContext();
  if (ctx?.phoneVerified) redirect(rawNext);
  return <RegisterClient nextPath={rawNext} />;
}
