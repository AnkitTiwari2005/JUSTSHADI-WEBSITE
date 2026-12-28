import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { safeRedirectPath } from "@justshadi/shared/utils";
import { LoginClient } from "@/components/LoginClient";

// Rendered per request so the middleware nonce reaches its scripts.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sign In — Member Portal",
  description: "Sign in securely to JustShadi via Mobile OTP or Email & Password.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const rawNext = safeRedirectPath(sp.next, "/app");
  if (await getSessionContext()) redirect(rawNext);
  return <LoginClient nextPath={rawNext} />;
}
