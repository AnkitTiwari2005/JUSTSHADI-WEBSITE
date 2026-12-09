import { NextResponse } from "next/server";
import { calculateAshtakootMatch, type KundliPersonInput } from "@justshadi/kundli";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      groom: KundliPersonInput;
      bride: KundliPersonInput;
      lang?: "en" | "hi";
    };
    const result = calculateAshtakootMatch(body.groom, body.bride, body.lang ?? "en");
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not calculate Kundli match.";
    return NextResponse.json({ ok: false, error: msg }, { status: 422 });
  }
}
