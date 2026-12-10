import type { Metadata } from "next";
import { RegisterClient } from "@/components/RegisterClient";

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
  const rawNext = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/app";
  return <RegisterClient nextPath={rawNext} />;
}
