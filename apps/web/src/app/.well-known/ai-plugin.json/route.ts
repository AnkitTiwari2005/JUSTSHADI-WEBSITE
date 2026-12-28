import { NextResponse } from "next/server";
import { BRAND_INFO } from "@justshadi/shared";
import { safeRoute } from "@/lib/api-safe";

async function handleGET() {
  const manifest = {
    schema_version: "v1",
    name_for_human: `${BRAND_INFO.brandName} Kundli`,
    name_for_model: "justshadi_kundli",
    description_for_human:
      "Compute a Vedic birth chart or 36-Guna Ashtakoot Kundli Milan compatibility.",
    description_for_model:
      "Use the public JustShadi endpoint to compute a Vedic birth chart or a 36-Guna Ashtakoot compatibility score between two birth charts. Member profiles are not available to automated clients.",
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
