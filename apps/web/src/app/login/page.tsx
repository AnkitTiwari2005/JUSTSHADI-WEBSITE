import type { Metadata } from "next";
import { safeRedirectPath } from "@justshadi/shared/utils";
import { LoginClient } from "@/components/LoginClient";
import { isStagingDemoEnabled } from "@/lib/auth";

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
  return <LoginClient showDemoQuickSignIn={isStagingDemoEnabled()} nextPath={rawNext} />;
}
