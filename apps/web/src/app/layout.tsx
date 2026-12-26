import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans, Noto_Serif_Devanagari } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { RouteSlot } from "@/components/RouteSlot";
import { NavigationProgress } from "@/components/NavigationProgress";
import { ViewerSync } from "@/components/ViewerSync";
import { VIEWER_HINT_SCRIPT } from "@/lib/viewer-hint";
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
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2D0812",
};

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteRuntimeData();
  const titleDefault =
    site.siteSeoTitle?.trim() || "JustShadi | Trusted Family-First Hindu Matrimony & Kundli";
  const description =
    site.siteSeoDescription?.trim() ||
    "India's family-first luxury matrimony house with Blue-Shield ID verified profiles, bilingual 36-Guna Kundli matching, Gotra exclusion & Family Mode. Est. 2005.";
  const gsc = site.deskConfig?.gscVerification?.trim();

  return {
    metadataBase: new URL(BRAND_INFO.siteUrl),
    title: {
      default: titleDefault,
      template: "%s | JustShadi",
    },
    description,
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
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: BRAND_INFO.siteUrl,
      siteName: BRAND_INFO.brandName,
      title: titleDefault,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: titleDefault,
      description,
    },
    robots: {
      googleBot: {
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    ...(gsc ? { verification: { google: gsc } } : {}),
  };
}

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
        telephone: site.deskConfig?.supportPhone?.trim() || "+91-11-41424098",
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
            telephone: site.deskConfig?.supportPhone?.trim() || "+91-11-41424098",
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
    <html lang="en-IN" className={`${cormorantGaramond.variable} ${dmSans.variable} ${devanagari.variable}`} suppressHydrationWarning>
      <body className="font-sans bg-ivory text-ink antialiased min-h-screen flex flex-col leading-[1.5]">
        <script dangerouslySetInnerHTML={{ __html: VIEWER_HINT_SCRIPT }} />
        <JsonLd data={globalJsonLd} />
        <MotionRoot>
          <LanguageProvider>
            <ToastProvider>
              <ShortlistProvider>
                <a
                  href="#main"
                  className="fixed top-3 left-3 z-[100] px-4 py-2.5 rounded-xl bg-maroon-deep text-gold-soft font-semibold shadow-lg -translate-y-24 opacity-0 pointer-events-none focus:translate-y-0 focus:opacity-100 focus:pointer-events-auto transition-[transform,opacity] duration-150"
                >
                  Skip to main content
                </a>
                <NavigationProgress />
                <ViewerSync />
                <Navbar pricingBanner={site.announcementText} />
                <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
                  <RouteSlot>{children}</RouteSlot>
                </main>
                <Footer deskConfig={site.deskConfig} />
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
