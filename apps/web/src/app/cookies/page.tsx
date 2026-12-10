import type { Metadata } from "next";
import { CookiesClient } from "@/components/CookiesClient";

export const metadata: Metadata = {
  title: "Cookie Preferences & Session Controls",
  description: "Review JustShadi essential authentication cookies and manage optional analytics preferences.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return <CookiesClient />;
}
