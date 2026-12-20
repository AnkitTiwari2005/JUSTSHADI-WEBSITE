import { NextResponse } from "next/server";
import { safeRoute } from "@/lib/api-safe";

async function handleGET() {
  return NextResponse.json({
    ok: true,
    service: "justshadi-web",
    timestamp: new Date().toISOString(),
  });
}

export const GET = safeRoute(handleGET);
