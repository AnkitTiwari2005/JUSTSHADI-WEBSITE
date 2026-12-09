import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "justshadi-web",
    timestamp: new Date().toISOString(),
  });
}
