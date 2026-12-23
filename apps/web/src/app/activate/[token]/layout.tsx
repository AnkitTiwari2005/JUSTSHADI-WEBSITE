import type { Metadata } from "next";

// The address contains a one-time activation token: it must never be listed by a search engine.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ActivateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
