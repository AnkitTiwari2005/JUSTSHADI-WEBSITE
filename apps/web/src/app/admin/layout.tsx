import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rohini Studio Admin Portal",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
