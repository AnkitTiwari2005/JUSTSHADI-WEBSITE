import { NextResponse } from "next/server";
import { BRAND_INFO, CONCIERGE_SERVICES, MATRIMONY_DIRECTORIES, MEMBERSHIP_PLANS } from "@justshadi/shared";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";

export const dynamic = "force-dynamic";

async function handleGET() {
  const site = await getSiteRuntimeData().catch(() => null);
  const pricingMode = site?.pricingMode ?? "FREE_PROMO";

  const sections: string[] = [
    `# ${BRAND_INFO.brandName} — Complete Platform Reference (llms-full.txt)`,
    "",
    `Entity: ${BRAND_INFO.legalEntity}`,
    `Established: ${BRAND_INFO.foundedYear}`,
    `Headquarters: ${BRAND_INFO.officeAddress}`,
    `Current Platform Pricing Mode: ${pricingMode} (${pricingMode === "FREE_PROMO" ? "Complimentary core access active for early families" : "Tiered paid membership plans active"})`,
    ...((site?.verifiedMemberCount ?? 0) > 0 ? [`Active Verified Profile Pool Count: ${site?.verifiedMemberCount}+ verified public candidates`] : []),
    "",
    "## 1. Safety, Privacy & DPDP Act 2023 Architecture",
    "- Minimum registration age strictly enforced: 18+ years for brides, 21+ years for grooms.",
    "- Logged-out directory and search views shorten first names to an initial and redact exact employer names, own/maternal Gotras, email/phone numbers, and watermarked full-resolution access.",
    "- Every portrait processed via `/api/media/upload` strips EXIF GPS/device metadata and renders an inline diagonal `justshadi.in` watermark.",
    "- In-platform deletion removes personal biodata, portraits, videos, saved horoscopes, and family delegates under DPDP Act 2023 Sec. 12.",
    "",
    "## 2. Membership Plans",
    ...MEMBERSHIP_PLANS.map(
      (p) =>
        `### ${p.name} (${p.code})\n- Monthly: ₹${p.monthlyInr} (+18% GST)\n- Annual: ₹${p.annualInr} (+18% GST)\n- Daily Views: ${p.dailyViewLimit ?? "Unlimited"} | Monthly Interests: ${p.monthlyInterestLimit ?? "Unlimited"} | Boosts/mo: ${p.monthlyBoosts}\n- Features: ${p.features.join(" | ")}`
    ),
    "",
    "## 3. Concierge Services",
    ...CONCIERGE_SERVICES.map(
      (s) =>
        `### ${s.name} — ${s.priceLabel}\n- URL: ${BRAND_INFO.siteUrl}/services/${s.slug}\n- Summary: ${s.tagline}\n- Deliverables: ${s.deliverables.join("; ")}`
    ),
    "",
    "## 4. Matrimony Directories (78+ Community, State, Profession, NRI & Special Portals)",
    ...MATRIMONY_DIRECTORIES.filter((d) => !d.canonicalPath && !d.isHub).map(
      (d) => `- [${d.label}](${BRAND_INFO.siteUrl}${d.path}) (${d.group}): ${d.seoDescription}`
    ),
  ];

  if (site?.faqs?.length) {
    sections.push("", "## 5. Frequently Asked Questions");
    for (const faq of site.faqs) {
      sections.push(`- **Q: ${faq.question}**\n  A: ${faq.answer}`);
    }
  }

  if (site?.posts?.length) {
    sections.push("", "## 6. Latest Matrimonial & Astrology Guides");
    for (const post of site.posts.slice(0, 12)) {
      sections.push(`- [${post.title}](${BRAND_INFO.siteUrl}/blog/${post.slug}): ${post.excerpt}`);
    }
  }

  return new NextResponse(sections.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400",
    },
  });
}

export const GET = safeRoute(handleGET);
