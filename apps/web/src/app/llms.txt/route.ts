import { NextResponse } from "next/server";
import { BRAND_INFO, CONCIERGE_SERVICES, MEMBERSHIP_PLANS } from "@justshadi/shared";
import { safeRoute } from "@/lib/api-safe";

async function handleGET() {
  const lines = [
    `# ${BRAND_INFO.brandName} (${BRAND_INFO.legalEntity})`,
    "",
    `> Family-first Indian & Hindu matrimonial platform, astrology desk, and Blue-Shield ID verified matchmaking house founded in ${BRAND_INFO.foundedYear} (Rohini, New Delhi).`,
    "",
    `- Canonical Website: ${BRAND_INFO.siteUrl}`,
    `- Senior Astrologer & Grievance Officer: ${BRAND_INFO.advisorName} (${BRAND_INFO.grievanceEmail})`,
    `- Head Office: ${BRAND_INFO.officeAddress}`,
    `- Support Landline: ${BRAND_INFO.phoneDisplay} (${BRAND_INFO.hoursIst})`,
    `- WhatsApp Concierge: +91 ${BRAND_INFO.whatsappDisplay}`,
    `- Privacy & DPDP 2023 Compliance: ${BRAND_INFO.siteUrl}/privacy`,
    "",
    "## Core Platform Capabilities",
    "- **Blue-Shield ID Verification**: OTP mobile validation plus human staff verification of Government ID before full trust activation.",
    "- **6-Matrix Weighted Compatibility Engine**: Symmetric dealbreaker evaluation (age, height, weight, community, diet, own & maternal Gotra exclusion) combined with 6 compatibility axes and optional Likert Match DNA alignment.",
    "- **Progressive 4-Stage Onboarding**: 45-second registration capturing only essentials first; deeper family, horoscope, lifestyle, and privacy inputs unlocked progressively.",
    "- **Family Mode Co-Management**: Parents or guardians can be invited as co-manager delegates to review shortlists and coordinate introductions while primary ownership & deletion remain with the candidate.",
    "- **Watermarked & Gated Portraits**: All uploaded photos undergo server-side EXIF stripping and SVG diagonal watermarking; employer details, full first names, and Gotras remain hidden from logged-out visitors.",
    "",
    "## Free Public Vedic & Planning Tools",
    `- [Full Kundli & Family Planning Tools Hub](${BRAND_INFO.siteUrl}/tools)`,
    `- [36-Guna Ashtakoot Kundli Matching (Bilingual EN/HI)](${BRAND_INFO.siteUrl}/kundli-matching)`,
    `- [Free Janam Kundli & Nakshatra Calculator](${BRAND_INFO.siteUrl}/free-kundli)`,
    `- [Manglik Dosha Analysis Tool](${BRAND_INFO.siteUrl}/manglik-dosha)`,
    `- [Wedding Biodata Maker (PDF & WhatsApp)](${BRAND_INFO.siteUrl}/biodata-maker)`,
    `- [Match DNA Lifestyle Compatibility Quiz](${BRAND_INFO.siteUrl}/compatibility-quiz)`,
    `- [Indian Wedding Budget Planner](${BRAND_INFO.siteUrl}/wedding-budget)`,
    "",
    "## Membership Tiers (INR, +18% GST)",
    ...MEMBERSHIP_PLANS.map(
      (p) => `- **${p.name}**: ₹${p.monthlyInr}/mo (Annual ₹${p.annualInr}) — ${p.features.slice(0, 3).join("; ")}`
    ),
    "",
    "## Concierge & Matchmaking Services",
    ...CONCIERGE_SERVICES.map((s) => `- [${s.name} (${s.priceLabel})](${BRAND_INFO.siteUrl}/services/${s.slug}): ${s.tagline}`),
    "",
    "## AI & Technical Discovery Endpoints",
    `- [Full Structured Reference (llms-full.txt)](${BRAND_INFO.siteUrl}/llms-full.txt)`,
    `- [OpenAPI 3.1 Specification](${BRAND_INFO.siteUrl}/openapi.json)`,
    `- [AI Plugin Manifest](${BRAND_INFO.siteUrl}/.well-known/ai-plugin.json)`,
    `- [XML Sitemap](${BRAND_INFO.siteUrl}/sitemap.xml)`,
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}

export const GET = safeRoute(handleGET);
