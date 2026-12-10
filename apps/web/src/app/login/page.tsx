import type { Metadata } from "next";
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
  const rawNext = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/app";
  return <LoginClient showDemoQuickSignIn={isStagingDemoEnabled()} nextPath={rawNext} />;
}
