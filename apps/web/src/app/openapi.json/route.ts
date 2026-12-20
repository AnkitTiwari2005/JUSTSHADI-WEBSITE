import { NextResponse } from "next/server";
import { BRAND_INFO } from "@justshadi/shared";
import { safeRoute } from "@/lib/api-safe";

async function handleGET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: `${BRAND_INFO.brandName} Public Matrimony & Vedic Kundli API`,
      version: "1.0.0",
      description:
        "Public, privacy-redacted matrimonial search and Vedic 36-Guna Ashtakoot Kundli compatibility APIs operated by Bhagyodya Matrimonial & Astrology Centre.",
      contact: {
        name: BRAND_INFO.brandName,
        email: BRAND_INFO.supportEmail,
        url: BRAND_INFO.siteUrl,
      },
    },
    servers: [{ url: BRAND_INFO.siteUrl, description: "Production Web Origin" }],
    paths: {
      "/api/profiles": {
        get: {
          operationId: "searchProfiles",
          summary: "Search privacy-redacted verified matrimonial profiles",
          parameters: [
            { name: "gender", in: "query", schema: { type: "string", enum: ["bride", "groom"] } },
            { name: "ageMin", in: "query", schema: { type: "integer", minimum: 18, maximum: 70 } },
            { name: "ageMax", in: "query", schema: { type: "integer", minimum: 18, maximum: 75 } },
            { name: "community", in: "query", schema: { type: "string" } },
            { name: "religion", in: "query", schema: { type: "string" } },
            { name: "city", in: "query", schema: { type: "string" } },
            { name: "educationTier", in: "query", schema: { type: "string" } },
            { name: "maritalStatus", in: "query", schema: { type: "string" } },
            { name: "verifiedOnly", in: "query", schema: { type: "boolean" } },
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 48 } },
          ],
          responses: {
            "200": { description: "Paginated array of safe redacted public profile summaries." },
          },
        },
      },
      "/api/kundli": {
        post: {
          operationId: "computeKundliMilan",
          summary: "Compute 36-Guna Ashtakoot compatibility or single birth chart",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    mode: { type: "string", enum: ["match", "single", "profile_pair"] },
                    bride: {
                      type: "object",
                      properties: {
                        name: { type: "string" },
                        dob: { type: "string", format: "date" },
                        tob: { type: "string", example: "10:30" },
                        lat: { type: "number" },
                        lon: { type: "number" },
                        tzOffsetMinutes: { type: "number", default: 330 },
                      },
                    },
                    groom: {
                      type: "object",
                      properties: {
                        name: { type: "string" },
                        dob: { type: "string", format: "date" },
                        tob: { type: "string", example: "14:15" },
                        lat: { type: "number" },
                        lon: { type: "number" },
                        tzOffsetMinutes: { type: "number", default: 330 },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "36-Guna Ashtakoot breakdown, Nadi/Bhakoot/Manglik findings, and bilingual verdict." },
            "400": { description: "Invalid date/time or missing parameters." },
          },
        },
      },
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Check web & database readiness",
          responses: {
            "200": { description: "Service operational status." },
          },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: {
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

export const GET = safeRoute(handleGET);
