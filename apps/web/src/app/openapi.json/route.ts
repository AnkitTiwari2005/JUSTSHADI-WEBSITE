import { NextResponse } from "next/server";
import { BRAND_INFO } from "@justshadi/shared";
import { safeRoute } from "@/lib/api-safe";

async function handleGET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: `${BRAND_INFO.brandName} Public Vedic Kundli API`,
      version: "1.0.0",
      description:
        "Vedic birth chart and 36-Guna Ashtakoot Kundli compatibility API operated by Bhagyodya Matrimonial & Astrology Centre. Member search is for people using the website and is not offered to automated clients.",
      contact: {
        name: BRAND_INFO.brandName,
        email: BRAND_INFO.supportEmail,
        url: BRAND_INFO.siteUrl,
      },
    },
    servers: [{ url: BRAND_INFO.siteUrl, description: "Production Web Origin" }],
    paths: {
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
