import { NextResponse } from "next/server";
import { BRAND_INFO } from "@justshadi/shared";
import { safeRoute } from "@/lib/api-safe";

async function handleGET() {
  const manifest = {
    schema_version: "v1",
    name_for_human: `${BRAND_INFO.brandName} Matrimony & Kundli`,
    name_for_model: "justshadi_matrimony_and_kundli",
    description_for_human:
      "Search Blue-Shield verified Hindu matrimonial profiles by age, community, Gotra exclusion, profession, and city, or compute 36-Guna Ashtakoot Kundli Milan compatibility.",
    description_for_model:
      "Use read-only public endpoints on JustShadi to search privacy-redacted matrimonial candidate summaries or compute authentic 36-Guna Ashtakoot Vedic Kundli compatibility scores between two birth charts.",
    auth: {
      type: "none",
    },
    api: {
      type: "openapi",
      url: `${BRAND_INFO.siteUrl}/openapi.json`,
      is_user_authenticated: false,
    },
    logo_url: `${BRAND_INFO.siteUrl}/icon-512.png`,
    contact_email: BRAND_INFO.supportEmail,
    legal_info_url: `${BRAND_INFO.siteUrl}/legal`,
  };

  return NextResponse.json(manifest, {
    headers: {
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

export const GET = safeRoute(handleGET);
