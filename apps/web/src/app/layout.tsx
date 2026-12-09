import type { Metadata, Viewport } from "next";
import { Fraunces, DM_Sans, Noto_Serif_Devanagari } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { MotionRoot } from "@/components/ReactBitsMotion";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
});

const devanagari = Noto_Serif_Devanagari({
  subsets: ["devanagari"],
  weight: ["500", "700"],
  variable: "--font-devanagari",
});

export const viewport: Viewport = {
  themeColor: "#2D0812",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: {
    default: "JustShadi | Trusted Family-First Hindu Matrimony & Kundli",
    template: "%s | JustShadi",
  },
  description:
    "India's family-first luxury matrimony house with Blue-Shield ID verified profiles, bilingual 36-Guna Kundli matching, Gotra exclusion & Family Mode. Est. 2005.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${fraunces.variable} ${dmSans.variable} ${devanagari.variable}`}>
      <body className="font-sans bg-ivory text-ink antialiased min-h-screen flex flex-col leading-[1.5]">
        <MotionRoot>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:bg-maroon-deep focus:text-gold-soft focus:font-semibold focus:rounded-xl focus:shadow-lg"
          >
            Skip to main content
          </a>
          <Navbar />
          <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
            {children}
          </main>
          <Footer />
        </MotionRoot>
      </body>
    </html>
  );
}
