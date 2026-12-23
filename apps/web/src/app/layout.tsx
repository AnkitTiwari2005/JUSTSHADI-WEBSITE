import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans, Noto_Serif_Devanagari } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { MotionRoot } from "@/components/ReactBitsMotion";
import { LanguageProvider } from "@/components/LanguageContext";
import { ShortlistProvider } from "@/components/ShortlistContext";
import { ToastProvider } from "@/components/ToastProvider";
import { BrandSignatureEffects } from "@/components/BrandSignatureEffects";
import { AnalyticsLoader } from "@/components/AnalyticsLoader";
import { JsonLd } from "@/components/JsonLd";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { BRAND_INFO } from "@justshadi/shared";
import "./globals.css";

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif-display",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const devanagari = Noto_Serif_Devanagari({
  subsets: ["devanagari", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2D0812",
};

export const metadata: Metadata = {
  metadataBase: new URL(BRAND_INFO.siteUrl),
  title: {
    default: "JustShadi | Trusted Family-First Hindu Matrimony & Kundli",
    template: "%s | JustShadi",
  },
  description:
    "India's family-first luxury matrimony house with Blue-Shield ID verified profiles, bilingual 36-Guna Kundli matching, Gotra exclusion & Family Mode. Est. 2005.",
  keywords: [
    "Hindu matrimony",
    "verified Indian matrimony",
    "36 Guna Kundli matching",
    "family matrimony Delhi NCR",
    "JustShadi",
    "Gotra exclusion matrimony",
    "Family Mode matchmaking",
    "Bhagyodya Matrimonial",
  ],
  authors: [{ name: BRAND_INFO.legalEntity, url: BRAND_INFO.siteUrl }],
  creator: BRAND_INFO.brandName,
  publisher: BRAND_INFO.legalEntity,
  // No site-wide canonical here: it used to make every page that does not set its own declare the HOMEPAGE as canonical.
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: BRAND_INFO.siteUrl,
    siteName: BRAND_INFO.brandName,
    title: "JustShadi | Trusted Family-First Hindu Matrimony & Kundli",
    description:
      "Blue-Shield ID verified matrimony profiles, bilingual 36-Guna Kundli Milan, Gotra exclusion & Family Mode. Operated by Bhagyodya Matrimonial & Astrology Centre (Est. 2005).",
  },
  twitter: {
    card: "summary_large_image",
    title: "JustShadi | Trusted Family-First Hindu Matrimony & Kundli",
    description:
      "Verified Hindu matrimony with bilingual 36-Guna Kundli matching, Gotra protection, watermarked photos & Family Mode.",
  },
  // Indexing is the default, so it is not stated here: a site-wide "index, follow" also landed on 404 pages next to their
  // own "noindex". Only the preview-size hints for Google remain.
  robots: {
    googleBot: {
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSiteRuntimeData();

  const globalJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${BRAND_INFO.siteUrl}/#organization`,
        name: BRAND_INFO.brandName,
        legalName: BRAND_INFO.legalEntity,
        url: BRAND_INFO.siteUrl,
        logo: `${BRAND_INFO.siteUrl}/images/justshadi-logo-full.webp`,
        foundingDate: "2005",
        email: BRAND_INFO.supportEmail,
        telephone: "+91-11-41424098",
        address: {
          "@type": "PostalAddress",
          streetAddress: "Office A7/14, Sector 15, Rohini",
          addressLocality: "New Delhi",
          addressRegion: "DL",
          postalCode: "110089",
          addressCountry: "IN",
        },
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            telephone: "+91-11-41424098",
            email: BRAND_INFO.supportEmail,
            areaServed: "IN",
            availableLanguage: ["English", "Hindi"],
          },
          {
            "@type": "ContactPoint",
            contactType: "grievance officer",
            email: BRAND_INFO.grievanceEmail,
            areaServed: "IN",
            availableLanguage: ["English", "Hindi"],
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${BRAND_INFO.siteUrl}/#website`,
        name: BRAND_INFO.brandName,
        url: BRAND_INFO.siteUrl,
        publisher: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
        inLanguage: ["en-IN", "hi-IN"],
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${BRAND_INFO.siteUrl}/search?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="en-IN" className={`${cormorantGaramond.variable} ${dmSans.variable} ${devanagari.variable}`}>
      <body className="font-sans bg-ivory text-ink antialiased min-h-screen flex flex-col leading-[1.5]">
        <JsonLd data={globalJsonLd} />
        <MotionRoot>
          <LanguageProvider>
            <ToastProvider>
              <ShortlistProvider>
                <a
                  href="#main"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:bg-maroon-deep focus:text-gold-soft focus:font-semibold focus:rounded-xl focus:shadow-lg"
                >
                  Skip to main content
                </a>
                <Navbar pricingBanner={site.announcementText} />
                <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
                  {children}
                </main>
                <Footer />
                <BrandSignatureEffects />
              </ShortlistProvider>
            </ToastProvider>
          </LanguageProvider>
        </MotionRoot>
        <AnalyticsLoader gaIdOverride={site.deskConfig?.ga4MeasurementId} />
      </body>
    </html>
  );
}
